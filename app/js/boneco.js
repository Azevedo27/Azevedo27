// Boneco 3D: calcula as articulações a partir das poses de movimentos.js e desenha com three.js.
{
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const v = a => V(a[0], a[1], a[2]);
const BRACO = .29, ANTE = .27, COXA = .43, CANELA = .43, TRONCO = .5, OMBRO = .19, BACIA = .1;
const EIXO_Y = V(0, 1, 0);

const num = (a, b, f) => a + (b - a) * f;
const DIRS = new Set(['b', 'bE', 'a', 'aE', 'c', 'cE', 'k', 'kE', 'dedo', 'dedoE', 'poloM', 'poloP', 'poloPE']);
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

function articular(P) {
  const J = {}, t = P.t * Math.PI / 180, esp = a => [-a[0], a[1], a[2]];
  const u = V(0, Math.cos(t), Math.sin(t)), fr = V(0, -Math.sin(t), Math.cos(t));
  J.u = u; J.fr = fr; J.q = v(P.q); J.peito = J.q.clone().addScaledVector(u, TRONCO);
  const cab = u.clone().addScaledVector(EIXO_Y, .5 * Math.max(0, Math.cos(t)) * (P.t > 0 ? 1 : 0)).normalize();
  J.cabU = cab; J.pescoco = J.peito.clone().addScaledVector(u, .03); J.cabeca = J.pescoco.clone().addScaledVector(cab, .175);
  for (const l of [1, -1]) {
    const E = l < 0 ? 'E' : '', o = J.peito.clone().add(V(l * OMBRO, 0, 0)), h = J.q.clone().add(V(l * BACIA, 0, 0));
    const pega = n => l > 0 ? P[n] : P[n + 'E'] || (P[n] && esp(P[n]));
    let mao = l > 0 ? P.mao : P.maoE || (!P.bE && P.mao && esp(P.mao)), cot, pun;
    if (mao) [cot, pun] = dobra(o, v(mao), BRACO, ANTE, v(P.maoE && l < 0 ? P.poloM : pega('poloM')));
    else { cot = o.clone().addScaledVector(v(pega('b')).normalize(), BRACO); pun = cot.clone().addScaledVector(v(pega('a')).normalize(), ANTE); }
    let pe = l > 0 ? P.pe : P.peE || (!P.cE && P.pe && esp(P.pe)), joe, tor;
    if (pe) [joe, tor] = dobra(h, v(pe), COXA, CANELA, v(pega('poloP')));
    else { joe = h.clone().addScaledVector(v(pega('c')).normalize(), COXA); tor = joe.clone().addScaledVector(v(pega('k')).normalize(), CANELA); }
    J[l] = { o, cot, pun, h, joe, tor, dedo: v(pega('dedo') || [0, -.25, 1]).normalize() };
  }
  return J;
}

function pose(m, f) {
  if (m.ciclo) return articular(m.ciclo(f));
  const p = (1 - Math.cos(f * 2 * Math.PI)) / 2;
  return articular(misturar(m.a, { ...m.a, ...m.b }, p));
}

const COR = { pele: 0xe9edf5, roupa: 0x16224a, junta: 0xc3cce0, ativo: 0xff4326, sola: 0xffffff, ferro: 0x20242e, metal: 0xaab4c8, estofado: 0x3a4358, tapete: 0x12318f, borracha: 0xffc928 };

const linear = c => new THREE.Color(c).convertSRGBToLinear();

class Boneco {
  constructor(reduzir) {
    this.velocidade = 1; this.tocando = !reduzir; this.f = reduzir ? .5 : 0; this.giro = .8; this.alt = .22; this.zoom = 1;
    const r = this.r = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    r.setPixelRatio(Math.min(2, devicePixelRatio || 1)); r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap;
    r.outputEncoding = THREE.sRGBEncoding;
    this.tela = r.domElement;
    this.cena = new THREE.Scene(); this.cam = new THREE.PerspectiveCamera(32, 1, .1, 40);
    this.cena.add(new THREE.HemisphereLight(0xffffff, 0x6f86d8, .72));
    const s = this.sol = new THREE.DirectionalLight(0xffffff, .72); s.position.set(2.2, 4.5, 2.6); s.castShadow = true;
    s.shadow.mapSize.set(1024, 1024); Object.assign(s.shadow.camera, { left: -2.2, right: 2.2, top: 2.6, bottom: -2.2, far: 12 }); s.shadow.bias = -.0008; s.shadow.normalBias = .02;
    this.cena.add(s);
    const chao = new THREE.Mesh(new THREE.CircleGeometry(7, 48), new THREE.ShadowMaterial({ opacity: .28 }));
    chao.rotation.x = -Math.PI / 2; chao.receiveShadow = true; this.cena.add(chao);
    this.corpo = new THREE.Group(); this.cena.add(this.corpo);
    this.objetos = new THREE.Group(); this.cena.add(this.objetos);
    this.mats = {}; this.musc = {};
    this.montarCorpo(); this.gestos();
    this.ro = new ResizeObserver(() => this.medir()); this.ro.observe(this.tela);
    this.passo = this.passo.bind(this); this.antes = 0; requestAnimationFrame(this.passo);
  }
  mat(c) { return this.mats[c] = this.mats[c] || new THREE.MeshStandardMaterial({ color: linear(c), roughness: .62, metalness: c === COR.metal ? .35 : 0 }); }
  malha(g, m, pai) { const x = new THREE.Mesh(g, typeof m === 'number' ? this.mat(m) : m); x.castShadow = x.receiveShadow = true; (pai || this.corpo).add(x); return x; }
  musculo(n) {
    const m = this.musc[n] = this.musc[n] || new THREE.MeshStandardMaterial({ color: linear(COR.pele), roughness: .6 });
    return this.malha(new THREE.SphereGeometry(1, 20, 14), m);
  }
  montarCorpo() {
    const tubo = (a, b, c) => this.malha(new THREE.CylinderGeometry(a, b, 1, 18), c), bola = (r, c) => this.malha(new THREE.SphereGeometry(r, 20, 14), c);
    const perfil = [[.0, 0], [.125, .0], [.145, .06], [.14, .16], [.13, .27], [.142, .4], [.163, .62], [.168, .78], [.14, .93], [.07, 1.02], [0, 1.03]].map(p => new THREE.Vector2(p[0], p[1]));
    this.tronco = this.malha(new THREE.LatheGeometry(perfil, 28), COR.pele);
    this.bacia = bola(1, COR.roupa); this.pesc = tubo(.05, .058, COR.pele); this.cab = bola(1, COR.pele);
    this.rosto = bola(1, COR.junta);
    this.m = {};
    for (const n of ['abdomen']) this.m[n] = this.musculo(n);
    this.lado = {};
    for (const l of [1, -1]) this.lado[l] = {
      peito: this.musculo('peito'), costas: this.musculo('costas'), gluteos: this.musculo('gluteos'), ombros: this.musculo('ombros'),
      biceps: this.musculo('biceps'), triceps: this.musculo('triceps'), quadriceps: this.musculo('quadriceps'), posterior: this.musculo('posterior'), panturrilha: this.musculo('panturrilha'),
      braco: tubo(.044, .036, COR.pele), ante: tubo(.037, .026, COR.pele), coxa: tubo(.07, .05, COR.pele), short: tubo(.09, .083, COR.roupa), canela: tubo(.048, .034, COR.pele),
      cot: bola(.038, COR.junta), joe: bola(.052, COR.junta), mao: bola(.042, COR.junta), pe: bola(1, COR.sola), tor: bola(.036, COR.junta) };
  }
  // y da peça aponta para "cima", z para "frente"
  orientar(o, cima, frente) {
    const y = cima.clone().normalize(), z = frente.clone().addScaledVector(y, -frente.dot(y)).normalize(), x = y.clone().cross(z);
    o.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, z));
  }
  osso(o, a, b) { const d = b.clone().sub(a); o.position.copy(a).addScaledVector(d, .5); o.scale.set(1, d.length() || .001, 1); o.quaternion.setFromUnitVectors(EIXO_Y, d.normalize()); }
  elipse(o, p, cima, frente, x, y, z) { o.position.copy(p); this.orientar(o, cima, frente); o.scale.set(x, y, z); }

  vestir(J) {
    const { u, fr, q, peito } = J, em = (a, c, f, x) => q.clone().addScaledVector(u, a).addScaledVector(fr, f).add(V(x, 0, 0));
    this.tronco.position.copy(q); this.orientar(this.tronco, u, fr); this.tronco.scale.set(1.02, TRONCO, .68);
    this.elipse(this.bacia, em(.01, 0, 0, 0), u, fr, .158, .1, .112);
    this.osso(this.pesc, peito.clone().addScaledVector(u, -.02), J.cabeca);
    this.pesc.scale.y *= .7;
    this.elipse(this.cab, J.cabeca, J.cabU, fr, .088, .118, .1);
    this.elipse(this.rosto, J.cabeca.clone().addScaledVector(fr, .035).addScaledVector(J.cabU, .012), J.cabU, fr, .07, .03, .072);
    this.elipse(this.m.abdomen, em(.2, 0, .045, 0), u, fr, .085, .13, .058);
    for (const l of [1, -1]) {
      const L = this.lado[l], S = J[l], d1 = S.cot.clone().sub(S.o).normalize(), d2 = S.pun.clone().sub(S.cot).normalize();
      const fb = d2.clone().addScaledVector(d1, -d2.dot(d1)).add(fr.clone().addScaledVector(d1, -fr.dot(d1)).multiplyScalar(.12)); if (fb.length() < .02) fb.set(.1, .2, 1); fb.normalize();
      const e1 = S.joe.clone().sub(S.h).normalize(), e2 = S.tor.clone().sub(S.joe).normalize();
      const fc = e2.clone().addScaledVector(e1, -e2.dot(e1)).multiplyScalar(-1).add(fr.clone().addScaledVector(e1, -fr.dot(e1)).multiplyScalar(.15)); if (fc.length() < .02) fc.set(0, .2, 1); fc.normalize();
      const fk = e1.clone().addScaledVector(e2, -e1.dot(e2)).add(fc.clone().addScaledVector(e2, -fc.dot(e2)).multiplyScalar(.3)); if (fk.length() < .02) fk.copy(fc); fk.normalize();
      this.elipse(L.peito, em(.385, 0, .07, l * .075), u, fr, .08, .068, .045);
      this.elipse(L.costas, em(.33, 0, -.062, l * .078), u, fr, .078, .135, .048);
      this.elipse(L.gluteos, em(-.02, 0, -.066, l * .072), u, fr, .078, .085, .066);
      this.elipse(L.ombros, S.o.clone().addScaledVector(d1, .025), d1, fb, .062, .078, .062);
      this.osso(L.braco, S.o, S.cot); this.osso(L.ante, S.cot, S.pun); L.cot.position.copy(S.cot); L.mao.position.copy(S.pun).addScaledVector(d2, .025);
      this.elipse(L.biceps, S.o.clone().addScaledVector(d1, .165).addScaledVector(fb, .019), d1, fb, .035, .083, .031);
      this.elipse(L.triceps, S.o.clone().addScaledVector(d1, .145).addScaledVector(fb, -.02), d1, fb, .036, .095, .032);
      this.osso(L.coxa, S.h, S.joe); this.osso(L.short, S.h, S.h.clone().addScaledVector(e1, .15)); this.osso(L.canela, S.joe, S.tor);
      L.joe.position.copy(S.joe); L.tor.position.copy(S.tor);
      this.elipse(L.quadriceps, S.h.clone().addScaledVector(e1, .235).addScaledVector(fc, .026), e1, fc, .061, .165, .052);
      this.elipse(L.posterior, S.h.clone().addScaledVector(e1, .24).addScaledVector(fc, -.03), e1, fc, .055, .155, .046);
      this.elipse(L.panturrilha, S.joe.clone().addScaledVector(e2, .13).addScaledVector(fk, -.022), e2, fk, .045, .108, .043);
      this.elipse(L.pe, S.tor.clone().addScaledVector(S.dedo, .062).addScaledVector(e2, .018), e2.clone().multiplyScalar(-1), S.dedo, .045, .038, .115);
    }
  }

  caixa(x, y, z, l, a, p, c, pai) { const m = this.malha(new THREE.BoxGeometry(l, a, p), c, pai || this.objetos); m.position.set(x, y, z); return m; }
  haste(a, b, r, c, pai) { const m = this.malha(new THREE.CylinderGeometry(r, r, 1, 12), c, pai || this.objetos); this.osso(m, v(a), v(b)); return m; }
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
    const palma = (J, l) => J[l].pun.clone().addScaledVector(J[l].pun.clone().sub(J[l].cot).normalize(), .03), meio = J => palma(J, 1).add(palma(J, -1)).multiplyScalar(.5);
    const fio = c => this.haste([0, 0, 0], [0, 1, 0], c === COR.borracha ? .012 : .007, c);
    const anc = m.ancora && v(m.ancora);
    if (n === 'halteres' || n === 'halteresZ') { const h = { 1: this.halter(n === 'halteresZ' ? 'z' : 'x'), '-1': this.halter(n === 'halteresZ' ? 'z' : 'x') }; return J => { for (const l of [1, -1]) h[l].position.copy(palma(J, l)); }; }
    if (n === 'halterD') { const h = this.halter('z'); return J => h.position.copy(palma(J, 1)); }
    if (n === 'haltermeio' || n === 'halterpeito') { const h = this.halter('y'); return J => { h.position.copy(meio(J)); h.position.y -= .03; }; }
    if (n === 'kettlebell') {
      const g = new THREE.Group(), b = this.malha(new THREE.SphereGeometry(.09, 20, 14), COR.ferro, g), a = this.malha(new THREE.TorusGeometry(.05, .014, 10, 20), COR.metal, g); b.position.y = -.13; a.position.y = -.03; this.objetos.add(g);
      return J => { g.position.copy(meio(J)); const d = J[1].pun.clone().sub(J[1].cot); d.x = 0; g.quaternion.setFromUnitVectors(EIXO_Y, d.y > 0 ? EIXO_Y : d.multiplyScalar(-1).normalize()); };
    }
    if (n === 'barra') { const g = this.barra(1.5, true); return J => g.position.copy(meio(J)); }
    if (n === 'barracostas') { const g = this.barra(1.7, true); return J => g.position.copy(J.peito).addScaledVector(J.fr, -.09).addScaledVector(J.u, .02); }
    if (n.startsWith('puxador')) { const g = this.barra(n === 'puxador' ? 1 : n === 'puxadormedio' ? .6 : .34), c = fio(COR.metal); return J => { g.position.copy(meio(J)); this.osso(c, meio(J), anc); }; }
    if (n === 'cabosfrente' || n === 'elastico') { const c = [fio(n === 'elastico' ? COR.borracha : COR.metal), fio(n === 'elastico' ? COR.borracha : COR.metal)]; return J => { this.osso(c[0], palma(J, 1), anc); this.osso(c[1], palma(J, -1), anc); }; }
    if (n === 'cabos') { const c = [fio(COR.metal), fio(COR.metal)]; return J => { this.osso(c[0], palma(J, 1), V(1.05, 1.5, -.25)); this.osso(c[1], palma(J, -1), V(-1.05, 1.5, -.25)); }; }
    if (n === 'elasticope') { const c = [fio(COR.borracha), fio(COR.borracha)]; return J => { for (const [i, l] of [[0, 1], [1, -1]]) this.osso(c[i], palma(J, l), V(J[l].tor.x, .02, J[l].tor.z + .06)); }; }
    if (n === 'manoplas') { const c = [fio(COR.metal), fio(COR.metal)]; for (const x of c) x.userData.g = 1; return J => { for (const [i, l] of [[0, 1], [1, -1]]) { this.osso(c[i], palma(J, l), V(l * .4, 1.1, -.42)); c[i].scale.x = c[i].scale.z = 3; } }; }
    if (n === 'caneleira') { const c = this.malha(new THREE.CylinderGeometry(.056, .056, 1, 18), COR.borracha, this.objetos); return J => { const S = J[1], d = S.joe.clone().sub(S.tor).normalize(); this.osso(c, S.tor.clone().addScaledVector(d, .03), S.tor.clone().addScaledVector(d, .13)); }; }
    if (n === 'plataforma') { const c = this.caixa(0, 0, 0, .55, .5, .05, COR.ferro); c.rotation.x = -.15; return J => c.position.set(0, J[1].tor.y + .06, J[1].tor.z + .09); }
    return null;
  }

  mostrar(id, musculos) {
    const m = this.mov = Movimentos[id]; if (!m) return;
    for (const o of [...this.objetos.children]) { o.traverse(x => x.geometry && x.geometry.dispose()); this.objetos.remove(o); }
    this.rolo = null;
    (m.solo || []).forEach(n => this.cenario(n)); this.cargaFn = m.peso ? this.carga(m.peso, m) : null;
    this.corpo.position.y = m.sobe || 0;
    for (const n in this.musc) this.musc[n].color.copy(linear(musculos.includes(n) ? COR.ativo : COR.pele));
    const caixa = new THREE.Box3();
    for (let i = 0; i < 8; i++) { const J = pose(m, i / 8); caixa.expandByPoint(J.cabeca.clone().addScaledVector(J.cabU, .12)); for (const l of [1, -1]) for (const k of ['o', 'cot', 'pun', 'h', 'joe', 'tor']) caixa.expandByPoint(J[l][k]); }
    caixa.min.y = 0; caixa.max.y += m.sobe || 0;
    this.centro = caixa.getCenter(V(0, 0, 0)); this.raio = caixa.getSize(V(0, 0, 0)).length() / 2 + .2;
    this.giro = (m.vista ?? 50) * Math.PI / 180; this.alt = .2; this.f = this.tocando ? 0 : .5; this.pintar();
  }
  virar(graus) { this.giro = graus * Math.PI / 180; this.pintar(); }
  medir() { const w = this.tela.clientWidth, h = this.tela.clientHeight; if (!w || !h) return; this.r.setSize(w, h, false); this.cam.aspect = w / h; this.cam.setViewOffset(w, h, 0, 22, w, h); /* sobe a cena: os botões ocupam a base */ this.pintar(); }
  pintar() {
    if (!this.mov) return;
    const J = pose(this.mov, this.f); this.vestir(J); if (this.cargaFn) this.cargaFn(J);
    if (this.rolo) { this.rolo.position.set(0, J[1].tor.y, J[1].tor.z).addScaledVector(J[1].dedo, .07); this.rolo.quaternion.setFromUnitVectors(EIXO_Y, V(1, 0, 0)); this.rolo.scale.y = .5; }
    const fov = this.cam.fov * Math.PI / 360, d = this.raio / Math.sin(Math.min(fov, Math.atan(Math.tan(fov) * this.cam.aspect))) * .98 * this.zoom;
    this.cam.position.set(this.centro.x + Math.sin(this.giro) * Math.cos(this.alt) * d, this.centro.y + Math.sin(this.alt) * d, this.centro.z + Math.cos(this.giro) * Math.cos(this.alt) * d);
    this.cam.lookAt(this.centro); this.r.render(this.cena, this.cam);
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
