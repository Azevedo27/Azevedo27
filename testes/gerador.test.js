// Rode com: node --test testes/*.test.js
const test = require('node:test'), ok = require('node:assert/strict');
const D = require('../app/js/dados.js'), G = require('../app/js/gerador.js');
const base = { equip: D.EQUIPAMENTOS.filter(e => e.tipico).map(e => e.id), objetivo: 'hipertrofia', nivel: 1, dias: 3, minutos: 45, restricoes: [] };

test('todas as combinações respeitam equipamento, nível, restrição e tempo', () => {
  const kits = [[], base.equip, D.EQUIPAMENTOS.map(e => e.id), ['halteres'], ['barra', 'kettlebell']];
  for (const equip of kits) for (const objetivo in D.OBJETIVOS) for (const nivel of [1, 2, 3])
    for (const dias of [1, 2, 3, 4, 5, 6]) for (const minutos of [30, 45, 60, 75])
      for (const restricoes of [[], ['joelho'], ['ombro', 'lombar'], Object.keys(D.REGIOES)]) for (const giro of [0, 3]) {
        const cfg = { equip, objetivo, nivel, dias, minutos, restricoes }, f = G.gerar(cfg, giro), r = JSON.stringify(cfg);
        ok.equal(f.dias.length, dias);
        for (const d of f.dias) {
          ok.ok(d.itens.length >= 1, 'dia vazio ' + d.nome + r);
          ok.equal(new Set(d.itens.map(i => i.id)).size, d.itens.length, 'repetido ' + r);
          ok.ok(G.minutosDia(d) <= minutos, 'estourou o tempo ' + r);
          for (const i of d.itens) {
            const x = D.EX[i.id];
            ok.ok(x.equip.every(q => equip.includes(q)) && x.nivel <= nivel);
            ok.ok(!x.exige.some(q => restricoes.includes(q)));
          }
        }
      }
});
test('todo equipamento serve para pelo menos um exercício', () => {
  for (const q of D.EQUIPAMENTOS) if (!q.apoio) ok.ok(D.EXERCICIOS.some(x => x.equip.includes(q.id)), q.id);
});
test('trocar oferece o mesmo grupo e não repete o dia', () => {
  const a = G.alternativas('supinohalter', base, ['flexaojoelho']);
  ok.ok(a.every(x => x.grupo === 'peito' && x.id !== 'flexaojoelho'));
});
test('progressão só sobe a carga com todas as séries completas', () => {
  const i = { id: 'supinohalter', series: 3, min: 8, max: 12 };
  ok.equal(G.sugestao(i, [12, 12, 12].map(reps => ({ carga: 12, reps }))).carga, 14);
  ok.equal(G.sugestao(i, [12, 12, 10].map(reps => ({ carga: 12, reps }))).carga, 12);
  ok.equal(G.sugestao(i, [12, 12].map(reps => ({ carga: 12, reps }))).carga, 12);
  ok.equal(G.sugestao(i, []), null);
});
