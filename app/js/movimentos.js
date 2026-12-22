// Movimento de cada exercício: pose inicial (a) e final (b), em metros.
// Eixos: x = lado direito do boneco, y = altura, z = frente.
// q quadril | t inclinação do tronco em graus (90 = de bruços, -90 = de costas)
// olhar: inclina só a cabeça, em graus (positivo = para a frente)
// mao / pe: ponto que a mão ou o tornozelo alcança (o cotovelo ou joelho é calculado)
// palma: direção dos dedos quando a mão está apoiada; normal: para onde a palma olha
// pega (no movimento): prona, supina ou neutra | b, a: direção do braço e do antebraço | c, k: direção da coxa e da canela
// poloM, poloP: para onde aponta o cotovelo / joelho | dedo: direção do pé
// Sufixo E = lado esquerdo; sem ele, o esquerdo espelha o direito.
{
const rad = Math.PI / 180;
const EMPE = { q: [0, .94, 0], t: 0, pe: [.13, .075, 0], b: [.12, -1, 0], a: [.02, -1, .12], poloP: [.15, 0, 1], poloM: [.3, 0, -1], dedo: [.12, 0, 1] };

// Corpo reto apoiado nos pés (ou joelhos), com o ombro na altura pedida.
function reto(ombroY, apoio, comp) { // comp: do apoio até o quadril
  const sen = (ombroY - apoio[1]) / (comp + .454), cos = Math.sqrt(1 - sen * sen);
  return { q: [0, apoio[1] + comp * sen, apoio[2] + comp * cos], t: 90 - Math.asin(sen) / rad, dir: [0, -sen, -cos] };
}
function flexao(mx, polo) {
  const pose = y => { const r = reto(y, [0, .15, -.8], .872); return { q: r.q, t: r.t, c: r.dir, k: r.dir, mao: [mx, .055, .43], palma: [-.1, 0, 1], poloM: polo, dedo: [0, -1, .25] }; };
  return { a: pose(.56), b: pose(.23), solo: ['tapete'], vista: 60 };
}
const pj = y => { const r = reto(y, [0, .075, -.45], .434); return { q: r.q, t: r.t, c: r.dir, k: [0, .35, -1], mao: [.3, .055, .43], palma: [-.1, 0, 1], poloM: [1, .5, -.5], dedo: [0, .2, -1] }; };
const DEITADO = { q: [0, .13, 0], t: -90, olhar: 0, pe: [.12, .08, .42], poloP: [.1, 1, 0], mao: [.36, .05, .0], palma: [0, 0, 1], poloM: [1, 0, 0] };
const BANCO = { q: [0, .54, 0], t: -90, pe: [.22, .08, .38], poloP: [.2, 1, .5] };
const SENTADO = { q: [0, .56, 0], t: -4, pe: [.14, .08, .42], poloP: [.1, 1, .6] };
const QUATRO = { q: [0, .52, 0], t: 86, c: [0, -1, 0], k: [0, 0, -1], mao: [.22, .055, .46], palma: [0, 0, 1], poloM: [1, 0, -.3], dedo: [0, -.1, -1] };
const CURVADO = { q: [0, .86, -.17], t: 58, b: [0, -1, 0], a: [0, -1, 0] };
const GOBLET = { b: [-.15, -1, .3], a: [-.45, .75, .55] };
const AGACHADO = { q: [0, .47, -.27], t: 36 };

// Pernas e braços alternados para caminhada e corrida (f vai de 0 a 1).
function passada(alt, f) {
  const s = Math.sin(f * 2 * Math.PI), c = Math.cos(f * 2 * Math.PI);
  const pe = (s, c, l) => [l * .09, .1 + Math.max(0, c) * alt, s * .27 + .02];
  return { q: [0, .94, 0], t: 5, pe: pe(s, c, 1), peE: pe(-s, -c, -1), poloP: [0, 0, 1], b: [.12, -1, -s * .6], bE: [-.12, -1, s * .6], a: [-.1, -.1 - s * .2, 1], aE: [.1, -.1 + s * .2, 1], dedo: [0, -.05, 1] };
}
function corrida(f) {
  const s = Math.sin(f * 2 * Math.PI), sobe = x => Math.max(0, x);
  return { q: [0, .95, 0], t: 3, c: [.05, -1 + sobe(s) * .85, sobe(s)], k: [0, -1, -sobe(s) * .5], cE: [-.05, -1 + sobe(-s) * .85, sobe(-s)], kE: [0, -1, -sobe(-s) * .5],
    b: [.12, -1, -s * .7], bE: [-.12, -1, s * .7], a: [-.1, .2, 1], aE: [.1, .2, 1], dedo: [0, -.3, 1] };
}
function pedal(f) {
  const g = f * 2 * Math.PI, p = (g, l) => [l * .1, .32 + Math.cos(g) * .15, .3 + Math.sin(g) * .15];
  return { q: [0, 1.0, -.05], t: 28, pe: p(g, 1), peE: p(g + Math.PI, -1), poloP: [.1, .4, 1], mao: [.2, 1.12, .52], poloM: [.6, -1, 0], dedo: [0, -.15, 1] };
}
function escalada(f) {
  const r = reto(.56, [0, .15, -.8], .872), s = Math.sin(f * 2 * Math.PI), m = (x, i) => r.dir[i] * (1 - x) + [0, -.2, .98][i] * x, n = (x, i) => r.dir[i] * (1 - x) + [0, -.12, -.99][i] * x + (i === 1 ? x * (1 - x) * 1.1 : 0);
  const d = Math.max(0, s), e = Math.max(0, -s), v = (fn, x) => [0, fn(x, 1), fn(x, 2)];
  return { q: r.q, t: r.t, c: v(m, d), k: v(n, d), cE: v(m, e), kE: v(n, e), mao: [.24, .055, .43], palma: [0, 0, 1], poloM: [1, .3, -.5], dedo: [0, -1, .25] };
}

const M = {
  flexao: flexao(.32, [1, .5, -.6]),
  flexaofechada: flexao(.08, [.6, .4, -1]),
  flexaojoelho: { a: pj(.55), b: pj(.23), solo: ['tapete'], vista: 60 },
  supinohalter: { pega: 'prona', a: { ...BANCO, mao: [.4, .68, -.42], poloM: [1, -.7, .3] }, b: { mao: [.24, 1.13, -.48] }, solo: ['banco:0,-.28'], peso: 'halteres', vista: 50 },
  crucifixo: { a: { ...BANCO, b: [1, -.05, .1], a: [.75, .65, 0] }, b: { b: [.12, 1, 0], a: [-.15, 1, 0] }, solo: ['banco:0,-.28'], peso: 'halteresZ', vista: 30 },
  supinomaquina: { pega: 'prona', a: { ...SENTADO, mao: [.3, .95, .24], poloM: [1, -.3, -.3] }, b: { mao: [.22, .95, .52] }, solo: ['cadeira', 'torre:-.5'], peso: 'manoplas', vista: 50 },
  crossover: { pega: 'neutra', a: { ...EMPE, t: 12, pe: [.1, .08, .22], peE: [-.1, .1, -.25], b: [1, -.12, .05], a: [.95, 0, .45] }, b: { b: [.35, -.45, 1], a: [-.5, -.2, 1] }, solo: ['colunas'], peso: 'cabos', vista: 25 },

  puxada: { pega: 'prona', a: { ...SENTADO, t: -6, mao: [.36, 1.56, .1], poloM: [1, -1, -.2] }, b: { t: -14, mao: [.36, 1.16, .1] }, solo: ['assento', 'torre:.75'], peso: 'puxador', ancora: [0, 2.2, .3], vista: 40 },
  remadabaixa: { a: { q: [0, .36, 0], t: 8, pe: [.12, .28, .76], poloP: [.1, 1, 0], mao: [.06, .66, .58], poloM: [.4, -.2, -1], dedo: [0, 1, .2] }, b: { t: -6, mao: [.07, .58, .16] }, solo: ['assentobaixo', 'torre:1.15', 'apoiope'], peso: 'puxadorcurto', ancora: [0, .5, 1.1], vista: 70 },
  remadaunilateral: { a: { q: [0, .9, 0], t: 80, pe: [.2, .08, -.1], peE: null, cE: [0, -1, 0], kE: [0, 0, -1], maoE: [-.2, .5, .5], palmaE: [0, 0, 1], poloM: [-1, 0, 0], b: [0, -1, 0], a: [0, -1, 0], poloP: [.1, 0, 1] }, b: { b: [.12, .2, -1], a: [0, -1, .15] }, solo: ['banco:-.17,.12'], peso: 'halterD', vista: 60 },
  remadacurvada: { a: { ...EMPE, ...CURVADO }, b: { b: [.15, .1, -1], a: [0, -1, .1] }, peso: 'halteres', vista: 65 },
  remadabarra: { pega: 'prona', a: { ...EMPE, ...CURVADO }, b: { b: [.25, -.1, -1], a: [0, -1, .25] }, peso: 'barra', vista: 65 },
  barrafixa: { pega: 'prona', a: { q: [0, 1.12, 0], t: 0, c: [.05, -1, .15], k: [0, -.6, -1], mao: [.33, 2.14, .05], poloM: [1, -1, -.2], dedo: [0, -.6, -1] }, b: { q: [0, 1.45, -.03], t: -6 }, solo: ['barrafixa'], vista: 35 },
  remadaelastico: { a: { ...EMPE, b: [0, -.45, 1], a: [-.1, 0, 1] }, b: { b: [.15, -.75, -.8], a: [-.1, .05, 1] }, solo: ['poste'], peso: 'elastico', ancora: [0, 1.1, 1.25], vista: 65 },
  superman: { a: { q: [0, .12, 0], t: 89, c: [.12, 0, -1], k: [.05, 0, -1], b: [.25, 0, 1], a: [.05, 0, 1], dedo: [0, -.1, -1] }, b: { t: 74, c: [.12, .25, -1], k: [.05, .28, -1], b: [.25, .4, 1], a: [.05, .4, 1] }, solo: ['tapete'], vista: 70 },

  desenvolvimento: { pega: 'prona', a: { ...EMPE, b: [1, -.5, .15], a: [.02, 1, .05] }, b: { b: [.4, 1, .05], a: [-.15, 1, 0] }, peso: 'halteres', vista: 20 },
  elevacaolateral: { a: EMPE, b: { b: [1, -.08, .12], a: [1, -.12, .25] }, peso: 'halteresZ', vista: 20 },
  lateralelastico: { a: EMPE, b: { b: [1, -.08, .12], a: [1, -.12, .25] }, peso: 'elasticope', vista: 20 },
  facepull: { pega: 'prona', a: { ...EMPE, b: [.05, .15, 1], a: [-.25, .1, 1] }, b: { b: [1, .1, -.15], a: [-.55, .5, .75] }, solo: ['torre:1.2'], peso: 'cabosfrente', ancora: [0, 1.65, 1.1], vista: 50 },
  flexaopike: { a: { q: [0, .9, 0], t: 145, pe: [.1, .13, -.36], poloP: [.1, 0, 1], mao: [.24, .055, .55], palma: [0, 0, 1], poloM: [1, .3, .2], dedo: [0, -.8, .5] }, b: { q: [0, .82, .08], t: 150 }, solo: ['tapete'], vista: 70 },

  roscahalter: { pega: 'supina', a: { ...EMPE, a: [.16, -1, .34] }, b: { a: [-.03, .85, .6] }, peso: 'halteres', vista: 40 },
  roscabarra: { pega: 'supina', a: { ...EMPE, a: [.02, -1, .15] }, b: { a: [-.03, .85, .6] }, peso: 'barra', vista: 40 },
  roscapolia: { pega: 'supina', a: { ...EMPE, a: [.02, -1, .3] }, b: { a: [-.03, .85, .6] }, solo: ['torre:.85'], peso: 'puxadormedio', ancora: [0, .15, .75], vista: 55 },
  roscaelastico: { pega: 'supina', a: { ...EMPE, a: [.02, -1, .15] }, b: { a: [-.03, .85, .6] }, peso: 'elasticope', vista: 40 },

  tricepspolia: { pega: 'prona', a: { ...EMPE, t: 8, b: [.1, -1, .05], a: [-.18, .35, 1] }, b: { a: [-.05, -1, .22] }, solo: ['torre:.75'], peso: 'puxadorcurto', ancora: [0, 2.15, .45], vista: 55 },
  tricepsfrances: { a: { ...EMPE, b: [0, 1, .1], a: [-.55, -.55, -.9] }, b: { a: [-.55, 1, .05] }, peso: 'haltermeio', vista: 60 },
  mergulho: { a: { q: [0, .52, .14], t: 0, pe: [.1, .1, .85], poloP: [0, 1, .2], mao: [.26, .5, -.14], palma: [0, -.25, 1], poloM: [.1, .2, -1], dedo: [0, .8, .5] }, b: { q: [0, .27, .16] }, solo: ['bancolado:-.2'], vista: 60 },

  agachamento: { a: { ...EMPE, pe: [.17, .08, 0], b: [.05, -.3, 1], a: [-.1, 0, 1], poloP: [.35, 0, 1] }, b: { ...AGACHADO, b: [.05, .05, 1] }, vista: 50 },
  goblet: { a: { ...EMPE, ...GOBLET, pe: [.17, .08, 0], poloP: [.35, 0, 1] }, b: { ...AGACHADO, t: 28 }, peso: 'halterpeito', vista: 50 },
  gobletkettle: { a: { ...EMPE, ...GOBLET, pe: [.17, .08, 0], poloP: [.35, 0, 1] }, b: { ...AGACHADO, t: 28 }, peso: 'kettlebell', vista: 50 },
  agachamentobarra: { pega: 'prona', a: { ...EMPE, pe: [.17, .08, 0], b: [.75, -.8, -.25], a: [.1, 1, -.05], poloP: [.35, 0, 1] }, b: { ...AGACHADO, b: [.75, -.7, -.5], a: [.1, 1, .1] }, peso: 'barracostas', vista: 50 },
  afundo: { a: { ...EMPE, q: [0, .86, 0], pe: [.1, .08, .32], peE: [-.1, .15, -.36], poloPE: [0, -.2, 1], dedoE: [0, -.9, .6] }, b: { q: [0, .5, 0], peE: [-.1, .2, -.4], poloPE: [0, -1, .6] }, vista: 70 },
  extensora: { a: { ...SENTADO, q: [0, .62, 0], t: -10, pe: null, c: [.05, .02, 1], k: [0, -1, -.05], b: [.2, -1, .1], a: [0, -1, .3], dedo: [0, 0, 1] }, b: { k: [0, .02, 1], dedo: [0, 1, .3] }, solo: ['cadeira', 'rolo'], vista: 65 },
  legpress: { pega: 'neutra', a: { q: [0, .42, 0], t: -38, pe: [.15, .72, .4], poloP: [.35, 1, -.1], mao: [.27, .34, .02], poloM: [1, 0, -.4], dedo: [0, 1, .15] }, b: { pe: [.15, .8, .74] }, solo: ['legpress'], peso: 'plataforma', vista: 65 },
  paredinha: { a: { ...EMPE, q: [0, .5, 0], pe: [.13, .08, .43], poloP: [.05, 1, 1] }, b: { q: [0, .49, 0] }, solo: ['parede'], vista: 60 },
  subidabanco: { a: { ...EMPE, q: [0, .92, 0], t: 10, pe: [.1, .56, .38], peE: [-.1, .08, -.02] }, b: { q: [0, 1.38, .34], t: 3, pe: [.1, .56, .38], peE: [-.1, .56, .3] }, solo: ['bancolado:.42'], vista: 60 },

  stiff: { pega: 'prona', a: EMPE, b: { q: [0, .9, -.18], t: 74, b: [0, -1, .05], a: [0, -1, 0] }, peso: 'halteres', vista: 70 },
  stiffbarra: { pega: 'prona', a: { ...EMPE, a: [0, -1, .2] }, b: { q: [0, .9, -.18], t: 74, b: [0, -1, 0], a: [0, -1, -.02] }, peso: 'barra', vista: 70 },
  flexorape: { a: { ...EMPE, c: [.05, -1, .02], k: [0, -1, -.05], pe: null, peE: [-.1, .075, 0], dedoE: [-.12, 0, 1], mao: [.22, 1.25, .46], palma: [0, 1, .1], normal: [0, 0, 1], poloM: [.5, -1, 0] }, b: { k: [0, .1, -1], dedo: [0, -.9, -.4] }, solo: ['paredefrente'], peso: 'caneleira', vista: 65 },
  ponte: { a: DEITADO, b: { q: [0, .4, -.1], t: -124, olhar: 34 }, solo: ['tapete'], vista: 70 },
  ponteunilateral: { a: { ...DEITADO, pe: null, c: [.05, .5, 1], k: [0, .45, 1], peE: [-.12, .08, .42], dedo: [0, 1, .3], dedoE: [0, 0, 1] }, b: { q: [0, .4, -.1], t: -124, olhar: 34 }, solo: ['tapete'], vista: 70 },
  coice: { a: { ...QUATRO, cE: [0, -1, 0], kE: [0, 0, -1], dedoE: [0, -.1, -1] }, b: { c: [0, .1, -1], k: [0, 1, -.15], dedo: [0, .3, 1] }, solo: ['tapete'], vista: 70 },
  swing: { pega: 'prona', a: { ...EMPE, q: [0, .78, -.28], t: 58, pe: [.2, .08, 0], b: [-.25, -.85, -.6], a: [-.4, -.7, -.7], poloP: [.3, 0, 1] }, b: { q: [0, .92, 0], t: -2, b: [-.25, -.05, 1], a: [-.42, 0, 1] }, peso: 'kettlebell', vista: 65 },

  panturrilha: { a: EMPE, b: { q: [0, 1.01, .02], pe: [.1, .16, 0], dedo: [.12, -.7, 1] }, vista: 60 },
  panturrilhahalter: { a: EMPE, b: { q: [0, 1.01, .02], pe: [.1, .16, 0], dedo: [.12, -.7, 1] }, peso: 'halteresZ', vista: 60 },
  prancha: (() => { const p = y => { const r = reto(y, [0, .15, -.8], .872); return { q: r.q, t: r.t, c: r.dir, k: r.dir, b: [0, -1, 0], a: [-.15, 0, 1], dedo: [0, -1, .25] }; }; return { a: p(.3), b: p(.31), solo: ['tapete'], vista: 65 }; })(),
  abdominal: { a: { ...DEITADO, mao: null, b: [1, .35, -.45], a: [-1, .15, -.6] }, b: { t: -58, b: [1, .55, -.1], a: [-1, .4, -.35] }, solo: ['tapete'], vista: 65 },
  elevacaopernas: { a: { ...DEITADO, pe: null, c: [.05, .06, 1], k: [0, .06, 1], dedo: [0, 1, .4] }, b: { c: [.05, 1, .15], k: [0, 1, .12], dedo: [0, .6, -.8] }, solo: ['tapete'], vista: 70 },
  escalador: { ciclo: escalada, seg: 1.3, solo: ['tapete'], vista: 65 },

  caminhada: { ciclo: f => passada(.1, f), seg: 1.2, solo: ['esteira'], sobe: .16, vista: 60 },
  corridaparada: { ciclo: corrida, seg: .9, vista: 50 },
  pedalada: { ciclo: pedal, seg: 1.4, pega: 'prona', solo: ['bike'], vista: 70 },
  polichinelo: { a: EMPE, b: { q: [0, .88, 0], pe: [.38, .08, 0], b: [.7, 1, 0], a: [.15, 1, 0] }, seg: 1.2, vista: 15 },
};
for (const n in M) if ((M[n].peso && !['caneleira', 'plataforma'].includes(M[n].peso)) || ['barrafixa', 'pedalada', 'legpress'].includes(n)) M[n].fecha = true;
M.afundohalter = { ...M.afundo, peso: 'halteresZ', fecha: true };
M.coicecaneleira = { ...M.coice, peso: 'caneleira' };

if (typeof module !== 'undefined') module.exports = M; else window.Movimentos = M;
}
