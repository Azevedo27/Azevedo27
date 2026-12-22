// Regras que montam a ficha. Funções puras, sem tela: testadas em testes/gerador.test.js.
{
const D = typeof module !== 'undefined' ? require('./dados.js') : window.Dados;

const CORPO = ['quadriceps', 'peito', 'costas', 'posterior', 'ombros', 'abdomen', 'biceps', 'triceps', 'gluteos', 'panturrilha'];
const CORPO2 = ['costas', 'gluteos', 'ombros', 'quadriceps', 'peito', 'abdomen', 'triceps', 'biceps', 'posterior', 'panturrilha'];
const EMPURRAR = ['peito', 'ombros', 'triceps', 'peito', 'ombros', 'triceps', 'abdomen', 'peito'];
const PUXAR = ['costas', 'biceps', 'costas', 'abdomen', 'biceps', 'costas', 'ombros', 'biceps'];
const PERNAS = ['quadriceps', 'posterior', 'gluteos', 'panturrilha', 'quadriceps', 'abdomen', 'posterior', 'gluteos'];
const SUPERIOR = ['peito', 'costas', 'ombros', 'biceps', 'triceps', 'costas', 'peito', 'abdomen'];

function divisao(dias, nivel) {
  const c = ['Corpo inteiro', CORPO], c2 = ['Corpo inteiro', CORPO2];
  const e = ['Peito, ombros e tríceps', EMPURRAR], p = ['Costas e bíceps', PUXAR], l = ['Pernas e glúteos', PERNAS];
  const s = ['Parte de cima', SUPERIOR];
  if (dias <= 2) return [c, c2].slice(0, dias);
  if (dias === 3) return nivel === 1 ? [c, c2, c] : [e, p, l];
  if (dias === 4) return [s, l, s, l];
  if (dias === 5) return [e, p, l, s, l];
  return [e, p, l, e, p, l];
}

function disponiveis(cfg) {
  const tem = new Set(cfg.equip);
  return D.EXERCICIOS.filter(x => x.equip.every(q => tem.has(q)) && x.nivel <= cfg.nivel
    && !x.exige.some(r => cfg.restricoes.includes(r)));
}

function prescrever(x, cfg) {
  const o = D.OBJETIVOS[cfg.objetivo];
  const series = cfg.nivel === 1 ? Math.min(3, o.series) : o.series;
  if (x.grupo === 'cardio') return { id: x.id, series: 1, min: 0, max: 0, descanso: 0 };
  if (x.tipo === 't') { const s = 20 + cfg.nivel * 10; return { id: x.id, series, min: s, max: s + 15, descanso: Math.min(60, o.descanso) }; }
  const [a, b] = x.tipo === 'p' && cfg.objetivo === 'forca' ? [8, 12] : o.reps;
  return { id: x.id, series, min: a, max: b, descanso: o.descanso };
}

// Segundos por exercício: séries de ~40 s, descanso entre elas e 1 min para trocar de aparelho.
const duracao = i => i.minutos ? i.minutos * 60 + 60 : i.series * 40 + (i.series - 1) * i.descanso + 60;
const AQUECIMENTO = 300;
const minutosDia = dia => Math.round((AQUECIMENTO + dia.itens.reduce((s, i) => s + duracao(i), 0)) / 60);

function ordem(lista, cfg, usos, giro) {
  const nota = x => {
    let n = (usos[x.id] || 0) * -10;
    if (x.tipo === 'c') n += cfg.objetivo === 'forca' ? 6 : 4;
    if (x.musculos.length > 1) n += 2; // compostos antes de isolados
    if (x.nivel === cfg.nivel) n += 1;
    return n;
  };
  // "giro" muda só os empates e quase empates: é o botão "Montar outra versão".
  const sorte = x => { let h = giro * 7919; for (const c of x.id) h = (h * 31 + c.charCodeAt(0)) >>> 0; return giro ? h % 7 : 0; };
  return [...lista].sort((a, b) => nota(b) + sorte(b) - nota(a) - sorte(a));
}

function gerar(cfg, giro = 0) {
  const pool = disponiveis(cfg), usos = {}, obj = D.OBJETIVOS[cfg.objetivo];
  const usar = (x, itens, item) => { itens.push(item || prescrever(x, cfg)); usos[x.id] = (usos[x.id] || 0) + 1; };
  const dias = divisao(cfg.dias, cfg.nivel).map(([nome, grupos], n) => {
    const itens = [], limite = cfg.minutos * 60 - AQUECIMENTO - (obj.cardio ? obj.cardio * 60 + 60 : 0);
    let gasto = 0;
    for (const g of grupos) {
      const x = ordem(pool.filter(e => e.grupo === g && !itens.some(i => i.id === e.id)), cfg, usos, giro)[0];
      if (!x) continue;
      const item = prescrever(x, cfg), t = duracao(item);
      if (gasto + t > limite) break;
      gasto += t; usar(x, itens, item);
    }
    if (obj.cardio) {
      const x = ordem(pool.filter(e => e.grupo === 'cardio'), cfg, {}, 0).sort((a, b) => b.equip.length - a.equip.length)[0];
      if (x) itens.push({ ...prescrever(x, cfg), minutos: obj.cardio });
    }
    return { letra: 'ABCDEF'[n], nome, itens };
  });
  return { dias };
}

function alternativas(id, cfg, noDia = []) {
  const x = D.EX[id];
  return ordem(disponiveis(cfg).filter(e => e.grupo === x.grupo && e.id !== id && !noDia.includes(e.id)), cfg, {}, 0);
}

// Progressão dupla: chegou ao topo das repetições em todas as séries, sobe a carga.
function sugestao(item, ultimas) {
  const x = D.EX[item.id];
  if (!ultimas || !ultimas.length) return null;
  const cheias = ultimas.length >= item.series && ultimas.every(s => s.reps >= item.max);
  const carga = Math.max(...ultimas.map(s => s.carga || 0));
  if (x.tipo !== 'c') return { cheias, carga: 0, texto: cheias ? 'Você chegou ao topo. Faça mais devagar ou troque por uma variação mais difícil.' : 'Tente passar das repetições da última vez.' };
  if (!carga) return { cheias, carga: 0, texto: 'Anote a carga para o app sugerir a progressão.' };
  const passo = ['quadriceps', 'posterior', 'gluteos'].includes(x.grupo) && !x.equip.includes('halteres') ? 5 : carga < 10 ? 1 : 2;
  return cheias ? { cheias, carga: carga + passo, texto: `Suba para ${String(carga + passo).replace('.', ',')} kg` }
    : { cheias, carga, texto: `Mantenha ${String(carga).replace('.', ',')} kg e busque ${item.max} repetições` };
}

const api = { gerar, disponiveis, alternativas, prescrever, sugestao, minutosDia, divisao };
if (typeof module !== 'undefined') module.exports = api; else window.Gerador = api;
}
