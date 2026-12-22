// Boneco 3D: move o corpo de modelo/corpo.bin. Calcula as articulações a partir das poses de movimentos.js e desenha com three.js.
{
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const v = a => V(a[0], a[1], a[2]);
// Articulações do modelo em repouso (metros). Lado +x; o outro é espelhado. Trocadas pelas do arquivo ao carregar um corpo.
let REP = { q: [0, .947, -.002], lomb: [0, 1.092, -.015], torax: [0, 1.149, -.024], pesc: [0, 1.504, .015], cab: [0, 1.601, .047],
  clav: [.023, 1.429, .027], o: [.209, 1.401, .022], cot: [.382, 1.21, .019], pun: [.515, 1.084, .207], prox: [.565, 1.031, .294], dist: [.572, 1.002, .318], pol: [.517, 1.078, .256],
  h: [.108, .947, -.002], joe: [.143, .515, .031], tor: [.196, .072, .019] };
// Posição de cada articulação na lista de ossos do arquivo do modelo.
const OSSO = { 1: { clav: 15, h: 16, joe: 17, tor: 18, o: 19, cot: 20, pun: 21, prox: 22, dist: 23, pol: 24 }, '-1': { clav: 5, h: 6, joe: 7, tor: 8, o: 9, cot: 10, pun: 11, prox: 12, dist: 13, pol: 14 } };
const PALMA = .085;
const EIXO_Y = V(0, 1, 0);

const num = (a, b, f) => a + (b - a) * f;
const DIRS = new Set(['b', 'bE', 'a', 'aE', 'c', 'cE', 'k', 'kE', 'dedo', 'dedoE', 'poloM', 'poloP', 'poloPE', 'palma', 'palmaE', 'normal']);
function misturar(A, B, f) {
  const r = {};
  for (const n in A) {
    const x = A[n], y = B[n];
    if (x == null || y == null) r[n] = null;
    else if (typeof x === 'number') r[n] = num(x, y, f);
    else if (DIRS.has(n)) r[n] = v(x).normalize().lerp(v(y).normalize(), f).normalize().toArray();
    else r[n] = x.map((q, i) => num(q, y[i], f));
  }
  return r;
}

// Cotovelo ou joelho que liga dois pontos com ossos de comprimento fixo.
function dobra(o, alvo, l1, l2, polo) {
  const d = alvo.clone().sub(o), dist = Math.min(d.length(), (l1 + l2) * .999), u = d.normalize();
  const a = (l1 * l1 - l2 * l2 + dist * dist) / (2 * dist), h = Math.sqrt(Math.max(0, l1 * l1 - a * a));
  const p = polo.clone().addScaledVector(u, -polo.dot(u)).normalize();
  return [o.clone().addScaledVector(u, a).addScaledVector(p, h), o.clone().addScaledVector(u, dist)];
}

const perp = (x, eixo) => x.clone().addScaledVector(eixo, -x.dot(eixo));
const base = (y, z) => { const Y = y.clone().normalize(), Z = perp(z, Y).normalize(), X = Y.clone().cross(Z); return new THREE.Matrix4().makeBasis(X, Y, Z); };
const girar = (y0, z0, y1, z1) => base(y1, z1).multiply(base(y0, z0).transpose());
const eixoAng = (e, a) => new THREE.Matrix4().makeRotationAxis(e, a);
const rx = a => new THREE.Matrix4().makeRotationX(a * Math.PI / 180);
const levar = (o, R, de, para) => o.clone().add(v(para).sub(v(de)).applyMatrix4(R));

// Lado de dentro da dobra (bíceps) e frente da perna, estáveis mesmo com o membro esticado.
const dobraBraco = (d1, d2, reserva) => perp(d2, d1).add(perp(reserva, d1).normalize().multiplyScalar(.12)).normalize();
const frenteCoxa = (e1, e2, reserva) => perp(e2, e1).multiplyScalar(-1).add(perp(reserva, e1).normalize().multiplyScalar(.12)).normalize();
const frenteCanela = (e1, e2, fc) => perp(e1, e2).add(perp(fc, e2).multiplyScalar(.3)).normalize();
const frenteAnte = (d1, d2, fb) => perp(d1, d2).multiplyScalar(-1).add(perp(fb, d2).multiplyScalar(.3)).normalize();

const R0 = {};
function usarEsqueleto(rep) {
  REP = rep;
  for (const l of [1, -1]) {
  const p = {}; for (const n in REP) p[n] = [REP[n][0] * l, REP[n][1], REP[n][2]];
  const d = (a, b) => v(p[b]).sub(v(p[a])).normalize(), Z = V(0, 0, 1);
  const r = R0[l] = { p, d1: d('o', 'cot'), d2: d('cot', 'pun'), e1: d('h', 'joe'), e2: d('joe', 'tor'), mao: d('pun', 'prox'), pe: V(l * .12, 0, 1).normalize() };
  r.fb = dobraBraco(r.d1, r.d2, Z); r.fa = frenteAnte(r.d1, r.d2, r.fb); r.fc = frenteCoxa(r.e1, r.e2, Z); r.fk = frenteCanela(r.e1, r.e2, r.fc);
  const pol = perp(v(p.pol).sub(v(p.pun)), r.mao).normalize(); r.N = l > 0 ? r.mao.clone().cross(pol) : pol.clone().cross(r.mao);
  const L = (a, b) => v(p[a]).distanceTo(v(p[b])); r.braco = L('o', 'cot'); r.ante = L('cot', 'pun'); r.coxa = L('h', 'joe'); r.canela = L('joe', 'tor');
}
}
usarEsqueleto(REP);

// Devolve as posições (J) e, para cada osso, a rotação em relação ao repouso.
function articular(P, m) {
  const J = {}, esp = a => [-a[0], a[1], a[2]], qt = P.qt ?? P.t, B = J.ossos = {};
  const Rt = rx(P.t), Rq = rx(qt), Rm = rx((P.t + qt) / 2), u = J.u = V(0, 1, 0).applyMatrix4(Rt), fr = J.fr = V(0, 0, 1).applyMatrix4(Rt);
  J.q = v(P.q); const lomb = levar(J.q, Rq, REP.q, REP.lomb), torax = levar(lomb, Rm, REP.lomb, REP.torax), pesc = levar(torax, Rt, REP.torax, REP.pesc);
  const olha = u.clone().addScaledVector(EIXO_Y, .55 * Math.max(0, Math.cos(P.t * Math.PI / 180)) * (P.t > 0 ? 1 : 0)), tc = Math.atan2(olha.z, olha.y) * 180 / Math.PI + (P.olhar || 0);
  const tn = (Math.abs(tc - P.t) > 180 ? P.t : (tc + P.t) / 2), Rn = rx(tn), Rc = rx(tc), cab = levar(pesc, Rn, REP.pesc, REP.cab);
  Object.assign(B, { 0: [J.q, Rq, REP.q], 1: [lomb, Rm, REP.lomb], 2: [torax, Rt, REP.torax], 3: [pesc, Rn, REP.pesc], 4: [cab, Rc, REP.cab] });
  J.cabeca = cab.clone().add(V(0, .08, 0).applyMatrix4(Rc)); J.topo = cab.clone().add(V(0, .16, 0).applyMatrix4(Rc));
  J.nuca = pesc.clone().add(V(0, -.029, -.11).applyMatrix4(Rt));
  for (const l of [1, -1]) {
    const r = R0[l], p = r.p, id = OSSO[l];
    const pega = n => l > 0 ? P[n] : P[n + 'E'] || (P[n] && esp(P[n]));
    /* braço: a clavícula sobe junto quando o braço passa da horizontal */
    const mao = l > 0 ? P.mao : P.maoE || (!P.bE && P.mao && esp(P.mao)), clav = levar(torax, Rt, REP.torax, p.clav);
    const base0 = levar(clav, Rt, p.clav, p.o), rumo = mao ? v(mao).sub(base0).normalize() : v(pega('b')).normalize();
    const sobe = Math.min(1, Math.max(0, (rumo.dot(u) + .15) / 1.1)), Rcl = eixoAng(fr, l * sobe * .42).multiply(Rt), o = levar(clav, Rcl, p.clav, p.o);
    const plana = l < 0 && P.maoE ? P.palmaE : pega('palma') && !(l > 0 && P.maoE) ? pega('palma') : null;
    let cot, d1, d2, reserva;
    if (mao) {
      const polo = v(P.maoE && l < 0 ? P.poloM : pega('poloM')); cot = dobra(o, v(mao), r.braco, r.ante + (plana ? 0 : PALMA), polo)[0];
      d1 = cot.clone().sub(o).normalize(); d2 = v(mao).sub(cot).normalize(); reserva = polo.multiplyScalar(-1);
    } else {
      d1 = v(pega('b')).normalize(); d2 = v(pega('a')).normalize(); cot = o.clone().addScaledVector(d1, r.braco);
      reserva = fr.clone().applyQuaternion(new THREE.Quaternion().setFromUnitVectors(u.clone().multiplyScalar(-1), d1));
    }
    const pun = cot.clone().addScaledVector(d2, r.ante), fb = dobraBraco(d1, d2, reserva), fa = frenteAnte(d1, d2, fb);
    const f = plana ? v(plana).normalize() : d2.clone();
    let N;
    if (plana) N = v(P.normal || [0, -1, 0]);
    else if (m.pega === 'prona' || m.pega === 'supina') { const T = perp(V(m.pega === 'prona' ? -l : l, 0, 0), f).normalize(); N = l > 0 ? f.clone().cross(T) : T.cross(f); }
    else N = V(-l, -.5, 0);
    N = perp(N, f).normalize();
    const Rh = girar(r.mao, r.N, f, N), Q = M => new THREE.Quaternion().setFromRotationMatrix(M);
    /* metade da rotação do punho acontece no antebraço, como no corpo real */
    const Na = perp(N, d2), Ra = Na.length() < .2 ? girar(r.d2, r.fa, d2, fa) : new THREE.Matrix4().makeRotationFromQuaternion(Q(girar(r.d2, r.fa, d2, fa)).slerp(Q(girar(r.d2, r.N, d2, Na)), .5));
    const fecha = m.fecha ? 1 : 0, ex = f.clone().cross(N).normalize(), Rp = eixoAng(ex, fecha * 1.0).multiply(Rh), prox = levar(pun, Rh, p.pun, p.prox), Rd = eixoAng(ex, fecha * 1.25).multiply(Rp);
    B[id.clav] = [clav, Rcl, p.clav]; B[id.o] = [o, girar(r.d1, r.fb, d1, fb), p.o]; B[id.cot] = [cot, Ra, p.cot]; B[id.pun] = [pun, Rh, p.pun];
    B[id.prox] = [prox, Rp, p.prox]; B[id.dist] = [levar(prox, Rp, p.prox, p.dist), Rd, p.dist]; B[id.pol] = [levar(pun, Rh, p.pun, p.pol), eixoAng(ex, fecha * .5).multiply(Rh), p.pol];
    /* perna */
    const h = levar(J.q, Rq, REP.q, p.h), pe = l > 0 ? P.pe : P.peE || (!P.cE && P.pe && esp(P.pe));
    let joe, e1, e2, res;
    if (pe) { const polo = v(pega('poloP')); joe = dobra(h, v(pe), r.coxa, r.canela, polo)[0]; e1 = joe.clone().sub(h).normalize(); e2 = v(pe).sub(joe).normalize(); res = polo; }
    else { e1 = v(pega('c')).normalize(); e2 = v(pega('k')).normalize(); joe = h.clone().addScaledVector(e1, r.coxa); const f0 = V(0, 0, 1).applyMatrix4(Rq); res = f0.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0, -1, 0).applyMatrix4(Rq), e1)); }
    const tor = joe.clone().addScaledVector(e2, r.canela), fc = frenteCoxa(e1, e2, res), fk = frenteCanela(e1, e2, fc), dedo = v(pega('dedo') || [l * .12, 0, 1]).normalize();
    const dorso = e2.clone().multiplyScalar(-dedo.dot(fk)).addScaledVector(fk, dedo.dot(e2)); if (dorso.length() < .2) dorso.copy(fk);
    B[id.h] = [h, girar(r.e1, r.fc, e1, fc), p.h]; B[id.joe] = [joe, girar(r.e2, r.fk, e2, fk), p.joe]; B[id.tor] = [tor, girar(r.pe, V(0, 1, 0), dedo, dorso), p.tor];
    J[l] = { o, cot, pun, h, joe, tor, dedo, palma: pun.clone().addScaledVector(f, PALMA).addScaledVector(N, .032), pega: ex };
  }
  return J;
}

function pose(m, f) {
  if (m.ciclo) return articular(m.ciclo(f), m);
  const p = (1 - Math.cos(f * 2 * Math.PI)) / 2;
  return articular(misturar(m.a, { ...m.a, ...m.b }, p), m);
}

const COR = { junta: 0xc9cdd6, ativo: 0xff4326, ferro: 0x20242e, metal: 0xaab4c8, estofado: 0x3a4358, tapete: 0x1f47c9, borracha: 0xffc928 };

const linear = c => new THREE.Color(c).convertSRGBToLinear();

// Fibras musculares desenhadas a partir da posição em repouso: ao longo dos membros e em leque no peito e nas costas.
const FIBRAS = `#include <common>
varying float vSom; varying float vAtivo; varying vec3 vR;
float volta(vec3 p, vec3 a, vec3 b, float n) { vec3 e = normalize(b - a), d = p - a; d -= e * dot(d, e); vec3 x = normalize(cross(e, vec3(0., 0., 1.))), y = cross(e, x); return atan(dot(d, y), dot(d, x)) * n + dot(p, e) * 14.; }
float risco(float f) { float w = fwidth(f); return pow(.5 + .5 * sin(f), 3.) * (1. - smoothstep(.7, 2.2, w)); }
uniform float uCab; uniform vec3 uH, uJ, uT, uO, uC, uP;
float fibras(vec3 p) {
  p.x = abs(p.x); float r = 0.;
  if (p.y < uH.y - .047 && p.x < .3) { float j = smoothstep(uJ.y - .025, uJ.y + .025, p.y); r = mix(risco(volta(p, uJ, uT, 26.)), risco(volta(p, uH, uJ, 40.)), j) * smoothstep(.1, .2, p.y) * (1. - .8 * smoothstep(.05, .0, abs(p.y - uJ.y))); }
  else if (p.x > uO.x + .026) { float c = smoothstep(uC.x - .022, uC.x + .018, p.x); r = mix(risco(volta(p, uO, uC, 26.)), risco(volta(p, uC, uP, 22.)), c) * (1. - smoothstep(uP.x - .035, uP.x + .005, p.x)); }
  else if (p.y < uO.y + .06) { vec2 d = p.xy - vec2(uO.x + .06, uO.y - (p.z > 0. ? .07 : .04)); float leque = risco(atan(d.y, -d.x) * 70.), reto = risco(p.x * 330. + p.y * 60.); r = mix(reto, leque, smoothstep(1.12, 1.2, p.y)) * smoothstep(.9, .98, p.y) * .8; }
  return r * .2;
}`;

class Boneco {
  constructor(reduzir) {
    this.velocidade = 1; this.tocando = !reduzir; this.f = reduzir ? .5 : 0; this.giro = .8; this.alt = .22; this.zoom = 1;
    const r = this.r = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    r.setPixelRatio(Math.min(2, devicePixelRatio || 1)); r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap;
    r.outputEncoding = THREE.sRGBEncoding;
    this.tela = r.domElement;
    this.cena = new THREE.Scene(); this.cam = new THREE.PerspectiveCamera(32, 1, .1, 40);
    this.cena.add(new THREE.HemisphereLight(0xffffff, 0x8a8f9c, .62));
    const s = this.sol = new THREE.DirectionalLight(0xffffff, .85); s.position.set(2.2, 4.5, 2.6); s.castShadow = true;
    s.shadow.mapSize.set(1024, 1024); Object.assign(s.shadow.camera, { left: -2.2, right: 2.2, top: 2.6, bottom: -2.2, far: 12 }); s.shadow.bias = -.0008; s.shadow.normalBias = .02;
    this.cena.add(s);
    // Luz que acompanha a câmera: as costas também ficam visíveis ao girar.
    this.frente = new THREE.DirectionalLight(0xffffff, .38); this.cena.add(this.frente);
    const chao = new THREE.Mesh(new THREE.CircleGeometry(7, 48), new THREE.ShadowMaterial({ opacity: .28 }));
    chao.rotation.x = -Math.PI / 2; chao.receiveShadow = true; this.cena.add(chao);
    this.corpo = new THREE.Group(); this.cena.add(this.corpo);
    this.objetos = new THREE.Group(); this.cena.add(this.objetos);
    this.mats = {};
    this.gestos();
    this.ro = new ResizeObserver(() => this.medir()); this.ro.observe(this.tela);
    this.passo = this.passo.bind(this); this.antes = 0; requestAnimationFrame(this.passo);
  }
  mat(c) { return this.mats[c] = this.mats[c] || new THREE.MeshStandardMaterial({ color: linear(c), roughness: .62, metalness: c === COR.metal ? .35 : 0 }); }
  malha(g, m, pai) { const x = new THREE.Mesh(g, typeof m === 'number' ? this.mat(m) : m); x.castShadow = x.receiveShadow = true; (pai || this.corpo).add(x); return x; }
  // Lê corpo.bin (gerado por ferramentas/converter_modelo.py) e cria a malha com esqueleto.
  montarCorpo(buf) {
    const n = new DataView(buf).getUint32(0, true), c = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, n))); let o = 4 + n;
    const nv = c.v, ler = (T, q) => { const r = new T(buf.slice(o, o + q * T.BYTES_PER_ELEMENT)); o += q * T.BYTES_PER_ELEMENT; return r; };
    const pq = ler(Uint16Array, nv * 3), idx = ler(Uint16Array, c.f * 3), nor = ler(Int8Array, nv * 3), ju = ler(Uint8Array, nv * 4), pe = ler(Uint8Array, nv * 4), som = ler(Uint8Array, nv);
    this.masc = ler(Uint8Array, nv * c.grupos.length); this.grupos = c.grupos;
    const pos = new Float32Array(nv * 3); for (let i = 0; i < pos.length; i++) { const k = i % 3; pos[i] = c.min[k] + pq[i] / 65535 * (c.max[k] - c.min[k]); }
    const g = new THREE.BufferGeometry(), A = (nome, arr, q, nm) => g.setAttribute(nome, new THREE.BufferAttribute(arr, q, nm));
    A('position', pos, 3); A('normal', nor, 3, true); A('skinIndex', ju, 4); A('skinWeight', pe, 4, true); A('som', som, 1, true); this.ativo = A('ativo', new Uint8Array(nv), 1, true).getAttribute('ativo');
    g.setIndex(new THREE.BufferAttribute(idx, 1));
    const mat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: .5, metalness: 0, skinning: true });
    const rep = c.rep;
    mat.onBeforeCompile = s => {
      for (const [u, n] of [['uH', 'h'], ['uJ', 'joe'], ['uT', 'tor'], ['uO', 'o'], ['uC', 'cot'], ['uP', 'pun']]) s.uniforms[u] = { value: v(rep[n]) }; s.uniforms.uCab = { value: rep.cab[1] };
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float som; attribute float ativo; varying float vSom; varying float vAtivo; varying vec3 vR;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvSom = som; vAtivo = ativo; vR = position;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', FIBRAS).replace('#include <color_fragment>', `
        float fb = fibras(vR); float ao = pow(clamp(mix(vSom, max(vSom, .74), smoothstep(uCab, uCab + .04, vR.y)) * 1.16, 0., 1.), 1.45);
        vec3 cinza = vec3(.47, .485, .51) * ao, quente = mix(vec3(.95, .13, .035), vec3(1., .3, .1), ao) * mix(.6, 1.05, ao);
        diffuseColor.rgb = mix(cinza, quente, clamp(vAtivo, 0., 1.)) * (1. - fb);`);
    };
    if (this.pele) { this.corpo.remove(this.pele); this.pele.geometry.dispose(); this.pele.material.dispose(); this.pele.skeleton.dispose(); }
    usarEsqueleto(rep);
    const m = this.pele = new THREE.SkinnedMesh(g, mat); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; m.bindMode = 'detached';
    this.ossos = Array.from({ length: 25 }, () => { const b = new THREE.Bone(); b.matrixAutoUpdate = false; return b; });
    m.bind(new THREE.Skeleton(this.ossos, this.ossos.map(() => new THREE.Matrix4())), new THREE.Matrix4()); this.corpo.add(m);
  }
  async carregar(url, aoAndar) {
    const vez = this.vez = (this.vez || 0) + 1; this.arquivos = this.arquivos || {};
    const buf = this.arquivos[url] || await this.baixar(url, aoAndar); this.arquivos[url] = buf;
    if (vez !== this.vez) return; // outra escolha chegou antes de terminar
    this.montarCorpo(buf); if (this.id) this.mostrar(this.id, this.destaque);
  }
  async baixar(url, aoAndar) {
    const r = await fetch(url); if (!r.ok) throw new Error('modelo ' + r.status);
    const partes = []; let lido = 0; const l = r.body.getReader();
    for (;;) { const { done, value } = await l.read(); if (done) break; partes.push(value); lido += value.length; aoAndar(lido); }
    return new Blob(partes).arrayBuffer();
  }
  destacar(musculos) {
    // O músculo principal fica laranja forte; os que ajudam, mais claros.
    const q = this.grupos.length, w = this.grupos.map(n => { const i = musculos.indexOf(n); return i < 0 ? 0 : i ? .5 : 1; }), a = this.ativo.array;
    for (let i = 0; i < a.length; i++) { let s = 0; for (let k = 0; k < q; k++) if (w[k]) s += w[k] * this.masc[i * q + k]; a[i] = Math.min(255, s); }
    this.ativo.needsUpdate = true;
  }
  osso(o, a, b) { const d = b.clone().sub(a); o.position.copy(a).addScaledVector(d, .5); o.scale.set(1, d.length() || .001, 1); o.quaternion.setFromUnitVectors(EIXO_Y, d.normalize()); }
  vestir(J) {
    for (const i in J.ossos) { const [p, R, r] = J.ossos[i]; this.ossos[i].matrixWorld.makeTranslation(p.x, p.y, p.z).multiply(R).multiply(new THREE.Matrix4().makeTranslation(-r[0], -r[1], -r[2])); }
  }

  caixa(x, y, z, l, a, p, c, pai) { const m = this.malha(new THREE.BoxGeometry(l, a, p), c, pai || this.objetos); m.position.set(x, y, z); return m; }
  haste(a, b, r, c, pai) { const m = this.malha(new THREE.CylinderGeometry(r, r, 1, r > .04 ? 32 : 12), c, pai || this.objetos); this.osso(m, v(a), v(b)); return m; }
  cenario(nome) {
    const [n, arg] = nome.split(':'), [p, q] = (arg || '').split(',').map(Number), F = COR.ferro, E = COR.estofado, M = COR.metal;
    const torre = z => { this.caixa(0, 1.12, z + .16, .34, 2.24, .16, F); this.caixa(0, .55, z + .07, .2, .8, .04, M); this.caixa(0, 2.2, z - .1, .08, .07, .5, F); };
    ({
      tapete: () => this.caixa(0, .01, -.1, .75, .02, 2.1, COR.tapete),
      banco: () => { this.caixa(p, .4, q, .3, .08, 1.25, E); for (const z of [-.45, .45]) this.caixa(p, .18, q + z, .3, .36, .06, F); },
      bancolado: () => { this.caixa(0, .43, p, 1.15, .08, .32, E); for (const x of [-.45, .45]) this.caixa(x, .2, p, .06, .4, .3, F); },
      assento: () => { this.caixa(0, .42, 0, .36, .08, .36, E); this.caixa(0, .19, 0, .1, .38, .1, F); },
      assentobaixo: () => { this.caixa(0, .22, -.02, .36, .08, .5, E); this.caixa(0, .09, 0, .2, .18, .4, F); },
      apoiope: () => this.caixa(0, .3, .9, .5, .3, .05, F),
      cadeira: () => { this.caixa(0, .44, .08, .42, .08, .5, E); this.caixa(0, .2, .05, .3, .4, .3, F); const e = this.caixa(0, .86, -.2, .38, .75, .08, E); e.rotation.x = -.1; },
      rolo: () => { const r = this.rolo = this.haste([-.25, 0, 0], [.25, 0, 0], .045, E); r.userData.livre = 1; },
      torre: () => p < 0 ? this.caixa(0, .85, p, .5, 1.7, .22, F) : torre(p),
      colunas: () => { for (const l of [1, -1]) { this.caixa(l * 1.15, 1.1, -.25, .18, 2.2, .24, F); this.caixa(l * 1.05, .7, -.25, .04, .9, .12, M); } this.caixa(0, 2.22, -.25, 2.4, .08, .1, F); },
      poste: () => this.caixa(0, .95, 1.32, .1, 1.9, .1, F),
      parede: () => this.caixa(0, 1, -.2, 1.7, 2, .08, COR.junta),
      paredefrente: () => this.caixa(0, 1, .56, 1.4, 2, .08, COR.junta),
      barrafixa: () => { this.haste([-.65, 2.14, .05], [.65, 2.14, .05], .018, M); for (const l of [1, -1]) this.caixa(l * .65, 1.1, .05, .07, 2.2, .07, F); },
      legpress: () => { const e = this.caixa(0, .56, -.3, .42, .85, .09, E); e.rotation.x = -.66; this.caixa(0, .27, .0, .42, .09, .36, E); this.caixa(0, .11, .15, .5, .22, 1.3, F); for (const l of [1, -1]) this.haste([l * .3, .15, .2], [l * .3, .85, 1.15], .025, M); },
      esteira: () => { this.caixa(0, .08, .05, .7, .16, 1.6, F); this.caixa(0, .165, .0, .5, .01, 1.45, E); for (const l of [1, -1]) this.haste([l * .33, .1, .72], [l * .33, 1.25, .82], .025, M); this.caixa(0, 1.27, .82, .74, .2, .08, F); },
      bike: () => { this.caixa(0, .04, .15, .4, .08, 1.0, F); this.haste([0, .06, .3], [0, .84, -.08], .035, F); this.caixa(0, .88, -.08, .22, .06, .26, E); this.haste([0, .06, .55], [0, 1.1, .5], .03, F); this.haste([-.24, 1.1, .5], [.24, 1.1, .5], .02, M);
        const d = this.haste([-.02, .32, .3], [.02, .32, .3], .11, M); d.userData.f = 1; },
    })[n]();
  }
  halter(eixo) {
    const g = new THREE.Group(), r = this.haste([-.09, 0, 0], [.09, 0, 0], .014, COR.metal, g);
    for (const l of [1, -1]) this.haste([l * .06, 0, 0], [l * .135, 0, 0], .052, COR.ferro, g);
    if (eixo === 'z') g.rotation.y = Math.PI / 2; if (eixo === 'y') g.rotation.z = Math.PI / 2;
    this.objetos.add(g); return g;
  }
  barra(comp, disco) {
    const g = new THREE.Group(); this.haste([-comp / 2, 0, 0], [comp / 2, 0, 0], .015, COR.metal, g);
    if (disco) for (const l of [1, -1]) { this.haste([l * (comp / 2 - .16), 0, 0], [l * (comp / 2 - .1), 0, 0], .19, COR.ferro, g); this.haste([l * (comp / 2 - .1), 0, 0], [l * (comp / 2 - .06), 0, 0], .13, COR.ativo, g); }
    this.objetos.add(g); return g;
  }
  // Devolve a função que posiciona a carga a cada quadro.
  carga(n, m) {
    const palma = (J, l) => J[l].palma.clone(), meio = J => palma(J, 1).add(palma(J, -1)).multiplyScalar(.5);
    const fio = c => this.haste([0, 0, 0], [0, 1, 0], c === COR.borracha ? .012 : .007, c);
    const anc = m.ancora && v(m.ancora);
    if (n === 'halteres' || n === 'halteresZ') { const h = { 1: this.halter(), '-1': this.halter() }; return J => { for (const l of [1, -1]) { h[l].position.copy(J[l].palma); h[l].quaternion.setFromUnitVectors(V(1, 0, 0), J[l].pega); } }; }
    if (n === 'halterD') { const h = this.halter(); return J => { h.position.copy(J[1].palma); h.quaternion.setFromUnitVectors(V(1, 0, 0), J[1].pega); }; }
    if (n === 'haltermeio' || n === 'halterpeito') { const h = this.halter('y'); return J => { h.position.copy(meio(J)); h.position.y -= .03; }; }
    if (n === 'kettlebell') {
      const g = new THREE.Group(), b = this.malha(new THREE.SphereGeometry(.09, 20, 14), COR.ferro, g), a = this.malha(new THREE.TorusGeometry(.05, .014, 10, 20), COR.metal, g); b.position.y = -.13; a.position.y = -.03; this.objetos.add(g);
      return J => { g.position.copy(meio(J)); const d = J[1].pun.clone().sub(J[1].cot); d.x = 0; g.quaternion.setFromUnitVectors(EIXO_Y, d.y > 0 ? EIXO_Y : d.multiplyScalar(-1).normalize()); };
    }
    if (n === 'barra') { const g = this.barra(1.5, true); return J => g.position.copy(meio(J)); }
    if (n === 'barracostas') { const g = this.barra(1.7, true); return J => g.position.copy(J.nuca); }
    if (n.startsWith('puxador')) { const g = this.barra(n === 'puxador' ? 1 : n === 'puxadormedio' ? .6 : .34), c = fio(COR.metal); return J => { g.position.copy(meio(J)); this.osso(c, meio(J), anc); }; }
    if (n === 'cabosfrente' || n === 'elastico') { const c = [fio(n === 'elastico' ? COR.borracha : COR.metal), fio(n === 'elastico' ? COR.borracha : COR.metal)]; return J => { this.osso(c[0], palma(J, 1), anc); this.osso(c[1], palma(J, -1), anc); }; }
    if (n === 'cabos') { const c = [fio(COR.metal), fio(COR.metal)]; return J => { this.osso(c[0], palma(J, 1), V(1.05, 1.5, -.25)); this.osso(c[1], palma(J, -1), V(-1.05, 1.5, -.25)); }; }
    if (n === 'elasticope') { const c = [fio(COR.borracha), fio(COR.borracha)]; return J => { for (const [i, l] of [[0, 1], [1, -1]]) this.osso(c[i], palma(J, l), V(J[l].tor.x, .02, J[l].tor.z + .06)); }; }
    if (n === 'manoplas') { const c = [fio(COR.metal), fio(COR.metal)]; for (const x of c) x.userData.g = 1; return J => { for (const [i, l] of [[0, 1], [1, -1]]) { this.osso(c[i], palma(J, l), V(l * .4, 1.1, -.42)); c[i].scale.x = c[i].scale.z = 3; } }; }
    if (n === 'caneleira') { const c = this.malha(new THREE.CylinderGeometry(.062, .052, 1, 24), COR.borracha, this.objetos); return J => { const S = J[1], d = S.joe.clone().sub(S.tor).normalize(); this.osso(c, S.tor.clone().addScaledVector(d, .03), S.tor.clone().addScaledVector(d, .13)); }; }
    if (n === 'plataforma') { const c = this.caixa(0, 0, 0, .55, .5, .05, COR.ferro); c.rotation.x = -.15; return J => c.position.set(0, J[1].tor.y + .06, J[1].tor.z + .09); }
    return null;
  }

  mostrar(id, musculos) {
    const m = this.mov = Movimentos[id]; if (!m) return; this.id = id; this.destaque = musculos;
    for (const o of [...this.objetos.children]) { o.traverse(x => x.geometry && x.geometry.dispose()); this.objetos.remove(o); }
    this.rolo = null;
    (m.solo || []).forEach(n => this.cenario(n)); this.cargaFn = m.peso ? this.carga(m.peso, m) : null;
    this.corpo.position.y = m.sobe || 0;
    if (this.pele) this.destacar(musculos);
    const caixa = new THREE.Box3();
    for (let i = 0; i < 8; i++) { const J = pose(m, i / 8); caixa.expandByPoint(J.topo); for (const l of [1, -1]) for (const k of ['o', 'cot', 'pun', 'palma', 'h', 'joe', 'tor']) caixa.expandByPoint(J[l][k]); }
    caixa.min.y = 0; caixa.max.y += m.sobe || 0;
    this.centro = caixa.getCenter(V(0, 0, 0)); this.raio = caixa.getSize(V(0, 0, 0)).length() / 2 + .24;
    this.giro = (m.vista ?? 50) * Math.PI / 180; this.alt = .2; this.f = this.tocando ? 0 : .5; this.pintar();
  }
  virar(graus) { this.giro = graus * Math.PI / 180; this.pintar(); }
  medir() { const w = this.tela.clientWidth, h = this.tela.clientHeight; if (!w || !h) return; this.r.setSize(w, h, false); this.cam.aspect = w / h; this.cam.setViewOffset(w, h, 0, 34, w, h); /* sobe a cena: os botões ocupam a base */ this.pintar(); }
  pintar() {
    if (!this.mov || !this.pele) return;
    const J = pose(this.mov, this.f); this.vestir(J); if (this.cargaFn) this.cargaFn(J);
    if (this.rolo) { this.rolo.position.set(0, J[1].tor.y, J[1].tor.z).addScaledVector(J[1].dedo, .07); this.rolo.quaternion.setFromUnitVectors(EIXO_Y, V(1, 0, 0)); this.rolo.scale.y = .5; }
    const fov = this.cam.fov * Math.PI / 360, d = this.raio / Math.sin(Math.min(fov, Math.atan(Math.tan(fov) * this.cam.aspect))) * .98 * this.zoom;
    this.cam.position.set(this.centro.x + Math.sin(this.giro) * Math.cos(this.alt) * d, this.centro.y + Math.sin(this.alt) * d, this.centro.z + Math.cos(this.giro) * Math.cos(this.alt) * d);
    this.cam.lookAt(this.centro); this.frente.position.copy(this.cam.position).sub(this.centro).setLength(4); this.r.render(this.cena, this.cam);
  }
  passo(t) {
    requestAnimationFrame(this.passo);
    const dt = Math.min(.05, (t - this.antes) / 1000); this.antes = t;
    if (!this.tocando || !this.mov || !this.tela.isConnected || !this.tela.offsetParent || document.hidden) return;
    this.f = (this.f + dt * this.velocidade / (this.mov.seg || 3.4)) % 1; this.pintar();
  }
  gestos() {
    const c = this.tela; let x, y, ativo = false; c.style.touchAction = 'pan-y';
    c.addEventListener('pointerdown', e => { ativo = true; x = e.clientX; y = e.clientY; c.setPointerCapture(e.pointerId); });
    c.addEventListener('pointermove', e => { if (!ativo) return; this.giro -= (e.clientX - x) * .01; if (e.pointerType === 'mouse') this.alt = Math.max(.02, Math.min(1.35, this.alt + (e.clientY - y) * .008)); x = e.clientX; y = e.clientY; this.pintar(); });
    for (const n of ['pointerup', 'pointercancel']) c.addEventListener(n, () => ativo = false);
  }
}
Boneco.pose = pose;
window.Boneco = Boneco;
}
