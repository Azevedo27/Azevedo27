{
const { EQUIPAMENTOS, GRUPOS, OBJETIVOS, NIVEIS, REGIOES, EXERCICIOS, EX } = Dados;
const $ = i => document.getElementById(i), esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const br = n => Number(n).toLocaleString('pt-BR', { maximumFractionDigits: 1 });
const num = t => { const n = parseFloat(String(t).replace(',', '.')); return isFinite(n) && n >= 0 ? n : 0; };
const copia = o => JSON.parse(JSON.stringify(o));
const VISTO = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3.5" aria-hidden="true"><path d="M4 13l5.5 5.5L20 6.5"/></svg>';
const nomeEquip = x => x.equip.length ? x.equip.map(q => EQUIPAMENTOS.find(e => e.id === q).nome).join(' + ') : 'Peso do corpo';

const CORPOS = { masculino: ['Masculino', 'modelo/corpo.bin'], feminino: ['Feminino', 'modelo/corpo-feminino.bin'] };
let boneco, form, exSel = 'agachamento', view = 'treino', fimDescanso = 0, som;
const S = () => Loja.S, dia = () => S().ficha.dias[S().dia] || S().ficha.dias[0], item = () => dia().itens[Math.min(S().ex, dia().itens.length - 1)];

function padrao() {
  const cfg = { equip: window.Conta ? [...Conta.equip] : EQUIPAMENTOS.filter(e => e.tipico).map(e => e.id), objetivo: 'hipertrofia', nivel: 1, dias: 3, minutos: 45, restricoes: [] };
  return { cfg, giro: 0, ficha: Gerador.gerar(cfg), corpo: 'masculino', dia: 0, ex: 0, rascunho: {}, inicio: 0, em: 0 };
}

// No site, os equipamentos são os que o administrador cadastrou.
function acertarEquip() { if (window.Conta) { S().cfg.equip = [...Conta.equip]; if (form) form.equip = [...Conta.equip]; } }
const fichaVelha = () => window.Conta && S().ficha.dias.some(d => d.itens.some(i => EX[i.id].equip.some(q => !Conta.equip.includes(q))));

/* ---------- boneco ---------- */
function palco(onde, id) {
  const p = $(onde);
  if (!boneco && boneco !== null) {
    try {
      boneco = new Boneco(matchMedia('(prefers-reduced-motion: reduce)').matches);
      boneco.tela.setAttribute('role', 'img');
      boneco.moldura = document.createElement('div');
      boneco.moldura.innerHTML = `<p class="legenda"><i></i><span></span></p><p class="falha" role="status">Carregando o modelo 3D…</p><p class="credito">Músculos: Z-Anatomy/BodyParts3D, CC BY-SA 4.0. Corpo: MakeHuman, CC0.</p><div class="ctrl"><button type="button" data-a="tocar"></button><button type="button" data-a="lento" aria-pressed="false">Lento</button><button type="button" data-g="10">Frente</button><button type="button" data-g="85">Lado</button><button type="button" data-g="180">Costas</button></div>`;
      boneco.moldura.prepend(boneco.tela);
      boneco.moldura.onclick = e => {
        const b = e.target.closest('button'); if (!b) return;
        if (b.dataset.g) boneco.virar(+b.dataset.g);
        if (b.dataset.a === 'tocar') boneco.tocando = !boneco.tocando;
        if (b.dataset.a === 'lento') { const l = boneco.velocidade === 1; boneco.velocidade = l ? .35 : 1; b.setAttribute('aria-pressed', l); }
        rotulo();
      };
    } catch (e) { boneco = null; }
  }
  const x = EX[id];
  if (!boneco) { p.innerHTML = '<p class="falha">Este navegador não conseguiu abrir o 3D. O passo a passo em texto continua disponível.</p>'; return; }
  if (boneco.moldura.parentNode !== p) p.append(boneco.moldura);
  if (boneco.id !== id) boneco.mostrar(id, x.musculos);
  vestirCorpo();
  boneco.medir(); rotulo();
  boneco.tela.setAttribute('aria-label', `Demonstração em 3D: ${x.nome}. Arraste para girar.`);
  boneco.moldura.querySelector('.legenda span').textContent = x.musculos.map(m => GRUPOS[m]).join(', ');
}
// Carrega o corpo escolhido no perfil; o anterior continua na tela até o novo chegar.
function vestirCorpo() {
  const c = CORPOS[S().corpo] ? S().corpo : 'masculino'; if (!boneco || boneco.corpoAtual === c) return;
  boneco.corpoAtual = c; const e = boneco.moldura.querySelector('.falha'), aqui = () => boneco.corpoAtual === c;
  e.hidden = false; e.textContent = 'Carregando o modelo 3D…';
  boneco.carregar(CORPOS[c][1], b => { if (aqui()) e.textContent = `Carregando o modelo 3D… ${br(b / 1e6)} de 2,2 MB`; })
    .then(() => { if (aqui()) e.hidden = true; }, () => { if (aqui()) { boneco.corpoAtual = null; e.textContent = 'O modelo 3D não carregou. Troque de tela para tentar de novo; o passo a passo em texto continua disponível.'; } });
}
const rotulo = () => boneco.moldura.querySelector('[data-a=tocar]').textContent = boneco.tocando ? 'Pausar' : 'Ver movimento';

/* ---------- treino ---------- */
const ultimas = id => { for (const s of Loja.H) { const i = s.itens.find(x => x.id === id); if (i) return i.series; } return null; };
const unidade = (x, i) => i.minutos ? 'min' : x.tipo === 't' ? 's' : 'reps';
function series(i) {
  const r = S().rascunho, x = EX[i.id];
  if (!r[i.id]) {
    const u = ultimas(i.id), g = Gerador.sugestao(i, u);
    r[i.id] = Array.from({ length: i.series }, () => ({ carga: g?.carga ? br(g.carga) : '', reps: String(i.minutos || (x.tipo === 't' ? i.min : i.max)), ok: false }));
  }
  return r[i.id];
}
const feito = i => { const s = S().rascunho[i.id]; return !!s && s.every(x => x.ok); };

function telaTreino() {
  const d = dia(), i = item(), x = EX[i.id], n = d.itens.indexOf(i), ss = series(i), carga = x.tipo === 'c', un = unidade(x, i);
  $('dias').innerHTML = S().ficha.dias.map((q, k) => `<button type="button" data-d="${k}" aria-pressed="${q === d}" aria-label="Treino ${esc(q.letra)}: ${esc(q.nome)}">${esc(q.letra)}</button>`).join('');
  $('dia-info').innerHTML = `<h3>${esc(d.nome)}</h3><span class="nota">Cerca de ${Gerador.minutosDia(d)} min, com 5 de aquecimento. ${OBJETIVOS[S().cfg.objetivo].nome}, ${NIVEIS[S().cfg.nivel].toLowerCase()}.</span>`;
  if (fichaVelha()) $('dia-info').innerHTML += '<p class="dica">Os equipamentos da academia mudaram e sua ficha usa algum que não está mais disponível. <a href="#montar">Montar de novo</a></p>';
  $('fila').innerHTML = d.itens.map((q, k) => `<button type="button" data-i="${k}" aria-pressed="${k === n}" class="${feito(q) ? 'feito' : ''}">${EX[q.id].nome}</button>`).join('');
  const u = ultimas(i.id), g = !i.minutos && Gerador.sugestao(i, u);
  const alvo = i.minutos ? `${i.minutos} minutos` : un === 's' ? `${i.min} a ${i.max} segundos` : `${i.min} a ${i.max} repetições`;
  $('atual').innerHTML = `<h2>${x.nome}</h2>
    <div class="dose">${i.minutos ? '' : `<span><b>${i.series}</b> séries</span>`}<span><b>${alvo.replace(/ \D+$/, '')}</b> ${alvo.match(/\D+$/)[0].trim()}</span>${i.descanso ? `<span><b>${i.descanso}</b> s de descanso</span>` : ''}<span class="nota">${nomeEquip(x)}</span></div>
    ${u ? `<p class="dica">Última vez: ${u.map(s => (s.carga ? br(s.carga) + ' kg × ' : '') + br(s.reps)).join(', ')}.${g ? ' ' + g.texto.replace(/\.$/, '') + '.' : ''}</p>` : ''}
    <table class="series"><thead><tr><th>Série</th>${carga ? '<th>Carga (kg)</th>' : ''}<th>${{ min: 'Minutos', s: 'Segundos', reps: 'Repetições' }[un]}</th><th>Feita</th></tr></thead><tbody>${ss.map((s, k) =>
      `<tr><td class="num">${k + 1}</td>${carga ? `<td><input id="kg-${k}" data-c="carga" data-k="${k}" inputmode="decimal" autocomplete="off" placeholder="0" aria-label="Carga da série ${k + 1} em kg" value="${esc(s.carga)}"></td>` : ''}<td><input id="rp-${k}" data-c="reps" data-k="${k}" inputmode="decimal" autocomplete="off" aria-label="${{ min: 'Minutos', s: 'Segundos', reps: 'Repetições' }[un]} da série ${k + 1}" value="${esc(s.reps)}"></td><td><button type="button" class="ok" data-ok="${k}" aria-pressed="${s.ok}" aria-label="Série ${k + 1} feita">${VISTO}</button></td></tr>`).join('')}</tbody></table>
    <div class="acoes">${n < d.itens.length - 1 ? '<button type="button" class="botao" data-a="prox">Próximo exercício</button>' : '<button type="button" class="botao" data-a="fim">Concluir treino</button>'}<button type="button" class="botao vazio" data-a="trocar">Trocar exercício</button>${n < d.itens.length - 1 && d.itens.some(q => S().rascunho[q.id]?.some(s => s.ok)) ? '<button type="button" class="botao vazio" data-a="fim">Concluir treino</button>' : ''}</div>
    ${comoFazer(x)}`;
  palco('palco-treino', x.id);
}
const comoFazer = x => `<h3 style="margin-top:26px">Como fazer</h3><ol class="passos">${x.passos.map(p => `<li>${p}</li>`).join('')}</ol><p class="erro"><b>Evite:</b> ${x.erro[0].toLowerCase() + x.erro.slice(1)}</p>`;

function irPara(k) {
  S().ex = k; Loja.salvar(); telaTreino();
  const b = $('fila').children[k]; if (b) $('fila').scrollTo({ left: b.offsetLeft - $('fila').offsetLeft - 16 });
  if (innerWidth < 900) scrollTo({ top: 0 });
}
function concluir() {
  const d = dia(), itens = d.itens.map(i => ({ id: i.id, un: unidade(EX[i.id], i), series: (S().rascunho[i.id] || []).filter(s => s.ok).map(s => ({ carga: EX[i.id].tipo === 'c' ? num(s.carga) : 0, reps: num(s.reps) })) })).filter(i => i.series.length);
  if (!itens.length) return avisar('Marque ao menos uma série como feita antes de concluir.');
  const antes = copia({ dia: S().dia, ex: S().ex, rascunho: S().rascunho, inicio: S().inicio }), agora = Date.now(), id = 's' + agora;
  const min = S().inicio ? Math.round((agora - S().inicio) / 60000) : 0;
  Object.assign(S(), { dia: (S().dia + 1) % S().ficha.dias.length, ex: 0, rascunho: {}, inicio: 0 });
  pararDescanso(); Loja.novaSessao({ id, quando: agora, letra: d.letra, nome: d.nome, minutos: min > 0 && min < 300 ? min : 0, itens });
  location.hash = 'historico'; mostrar();
  avisar('Treino salvo.', 'Desfazer', () => { Object.assign(S(), antes); Loja.tirarSessao(id); location.hash = 'treino'; mostrar(); });
}

$('dias').onclick = e => { const b = e.target.closest('[data-d]'); if (b) { S().dia = +b.dataset.d; irPara(0); } };
$('fila').onclick = e => { const b = e.target.closest('[data-i]'); if (b) irPara(+b.dataset.i); };
$('atual').oninput = e => { const t = e.target; if (t.dataset.c) { series(item())[t.dataset.k][t.dataset.c] = t.value; Loja.salvar(); } };
// Carga preenchida em uma série vale para as próximas que ainda estão vazias.
$('atual').onchange = e => { const t = e.target; if (t.dataset.c !== 'carga') return; series(item()).forEach((s, k) => { if (k > t.dataset.k && !s.ok && !s.carga) { s.carga = t.value; $('kg-' + k).value = t.value; } }); Loja.salvar(); };
$('atual').onclick = e => {
  const ok = e.target.closest('[data-ok]'), a = e.target.closest('[data-a]')?.dataset.a;
  if (ok) {
    const i = item(), s = series(i)[ok.dataset.ok]; s.ok = !s.ok; S().inicio = S().inicio || Date.now(); Loja.salvar();
    const k = ok.dataset.ok; telaTreino(); document.querySelector(`[data-ok="${k}"]`)?.focus({ preventScroll: true });
    if (s.ok && i.descanso && !dia().itens.every(feito)) descansar(i.descanso); else pararDescanso();
  }
  if (a === 'prox') irPara(dia().itens.indexOf(item()) + 1);
  if (a === 'fim') concluir();
  if (a === 'trocar') {
    const l = Gerador.alternativas(item().id, S().cfg, dia().itens.map(i => i.id));
    $('opcoes-troca').innerHTML = l.length ? l.map(x => `<li><button type="button" class="item" data-t="${x.id}"><span>${x.nome}</span><small>${nomeEquip(x)}</small></button></li>`).join('') : '<li>Não há outro exercício para este músculo com os equipamentos e restrições atuais.</li>';
    $('trocar').showModal();
  }
};
$('fechar-troca').onclick = () => $('trocar').close();
$('opcoes-troca').onclick = e => {
  const b = e.target.closest('[data-t]'); if (!b) return;
  const d = dia(), k = d.itens.indexOf(item()), velho = d.itens[k], novo = Gerador.prescrever(EX[b.dataset.t], S().cfg);
  if (velho.minutos) novo.minutos = velho.minutos;
  d.itens[k] = novo; $('trocar').close(); irPara(k);
  avisar('Exercício trocado.', 'Desfazer', () => { d.itens[k] = velho; irPara(k); });
};

/* ---------- descanso ---------- */
function descansar(s) {
  fimDescanso = Date.now() + s * 1000; $('descanso').hidden = false; tique();
  try { som = som || new (window.AudioContext || window.webkitAudioContext)(); som.resume(); } catch { som = null; }
}
const pararDescanso = () => { fimDescanso = 0; $('descanso').hidden = true; };
function tique() {
  if (!fimDescanso) return;
  const r = Math.ceil((fimDescanso - Date.now()) / 1000);
  if (r <= 0) {
    pararDescanso(); avisar('Descanso encerrado. Próxima série!');
    try { navigator.vibrate?.([200, 100, 200]); for (const t of [0, .25]) { const o = som.createOscillator(), g = som.createGain(); o.frequency.value = 880; g.gain.value = .15; o.connect(g).connect(som.destination); o.start(som.currentTime + t); o.stop(som.currentTime + t + .15); } } catch { /* sem som */ }
    return;
  }
  $('relogio').textContent = `${Math.floor(r / 60)}:${String(r % 60).padStart(2, '0')}`;
}
setInterval(tique, 250);
$('mais15').onclick = () => { fimDescanso += 15000; tique(); }; $('pular').onclick = pararDescanso;

let tAviso;
function avisar(texto, rot, fn) {
  const a = $('aviso'), [s, b] = a.children; s.textContent = texto; b.hidden = !rot; b.textContent = rot || ''; b.onclick = () => { a.hidden = true; fn(); };
  a.hidden = false; clearTimeout(tAviso); tAviso = setTimeout(() => a.hidden = true, rot ? 9000 : 4500);
}

/* ---------- montar ---------- */
const opcoes = (id, tipo, lista, sel) => $(id).innerHTML = lista.map(([v, t]) => `<label><input type="${tipo}" id="${id}-${v}" name="${id}" value="${v}" ${sel(v) ? 'checked' : ''}><span>${t}</span></label>`).join('');
function telaMontar() {
  form = form || copia(S().cfg);
  if (window.Conta) $('nota-equip').textContent = 'Lista cadastrada pelo administrador, igual para todos.';
  $('equip').innerHTML = window.Conta ? EQUIPAMENTOS.filter(e => form.equip.includes(e.id)).map(e => `<p>${e.nome}</p>`).join('') || '<p>Nenhum. A ficha usa só o peso do corpo.</p>' : EQUIPAMENTOS.map(e => `<label><input type="checkbox" id="eq-${e.id}" name="equip" value="${e.id}" ${form.equip.includes(e.id) ? 'checked' : ''}><span>${e.nome}<small>${e.dica}</small></span></label>`).join('');
  opcoes('corpo', 'radio', Object.entries(CORPOS).map(([k, c]) => [k, c[0]]), v => v === S().corpo);
  opcoes('objetivo', 'radio', Object.entries(OBJETIVOS).map(([k, o]) => [k, o.nome]), v => v === form.objetivo);
  opcoes('nivel', 'radio', Object.entries(NIVEIS), v => +v === form.nivel);
  opcoes('numdias', 'radio', [1, 2, 3, 4, 5, 6].map(n => [n, n]), v => v === form.dias);
  opcoes('minutos', 'radio', [30, 45, 60, 75].map(n => [n, n + ' min']), v => v === form.minutos);
  opcoes('restricoes', 'checkbox', Object.entries(REGIOES), v => form.restricoes.includes(v));
  previa();
}
const previa = () => { const n = Gerador.disponiveis(form).length; $('previa').textContent = `${n} exercícios possíveis com estas escolhas.`; };
$('form').onchange = e => {
  if (e.target.name === 'corpo') { S().corpo = e.target.value; Loja.salvar(); return avisar(`Boneco ${e.target.value} selecionado.`, 'Ver treino', () => { location.hash = 'treino'; }); }
  const f = new FormData($('form'));
  form = { equip: window.Conta ? [...Conta.equip] : f.getAll('equip'), objetivo: f.get('objetivo'), nivel: +f.get('nivel'), dias: +f.get('numdias'), minutos: +f.get('minutos'), restricoes: f.getAll('restricoes') }; previa();
};
$('form').onsubmit = e => {
  e.preventDefault();
  const antes = copia(Loja.S), igual = JSON.stringify(S().cfg) === JSON.stringify(form), giro = igual ? S().giro + 1 : 0;
  Object.assign(S(), { cfg: copia(form), giro, ficha: Gerador.gerar(form, giro), dia: 0, ex: 0, rascunho: {}, inicio: 0 }); pararDescanso();
  Loja.salvar(); location.hash = 'treino'; mostrar(); scrollTo(0, 0);
  avisar(igual ? 'Nova versão da ficha montada.' : 'Ficha montada.', 'Desfazer', () => { Loja.S = antes; form = copia(antes.cfg); Loja.salvar(); mostrar(); });
};

const ERROS = { not_granted: 'O uso do Claude não foi autorizado. Marque os equipamentos na lista abaixo.', rate_limited: 'Você atingiu o limite de uso do Claude por agora. Tente mais tarde ou marque na lista abaixo.', image_rejected: 'O Claude não aceitou uma das imagens. Tente outra foto.', session_expired: 'Sua sessão expirou. Entre de novo no Claude.' };
let ctl, urls = [];
const dizer = (html) => $('analise').innerHTML = html;
$('midia').onchange = async e => {
  const arqs = [...e.target.files]; e.target.value = ''; if (!arqs.length) return;
  ctl?.abort(); const meu = ctl = new AbortController(); urls.forEach(u => URL.revokeObjectURL(u)); urls = [];
  dizer('<p>Preparando as imagens…</p>');
  const max = await Midia.limite(); if (ctl !== meu) return;
  if (!max) return dizer('<p>O reconhecimento por imagem só funciona com o app aberto dentro do Claude, na sua conta. Marque os equipamentos na lista abaixo.</p>');
  const { imagens, falhas, fora } = await Midia.quadros(arqs, max); if (ctl !== meu) return;
  const obs = (falhas.length ? `<p>Não consegui abrir: ${falhas.map(esc).join(', ')}. Tente em JPG, PNG ou MP4.</p>` : '') + (fora > 0 ? `<p>Usei as primeiras imagens; ${fora} ${fora === 1 ? 'arquivo ficou' : 'arquivos ficaram'} de fora. Envie o restante depois.</p>` : '');
  if (!imagens.length) return dizer(obs);
  urls = imagens.map(b => URL.createObjectURL(b));
  const tira = `<div class="quadros">${urls.map((u, i) => `<img src="${u}" alt="Imagem ${i + 1} enviada">`).join('')}</div>`;
  dizer(tira + obs + '<p>Procurando equipamentos. Pode levar até um minuto…</p><button type="button" class="botao vazio" id="parar">Parar</button>');
  $('parar').onclick = () => { meu.abort(); dizer(''); };
  try {
    const r = await Midia.identificar(imagens, meu.signal); if (ctl !== meu) return;
    const outros = r.outros.length ? `<p class="nota">Também vi: ${r.outros.map(esc).join(', ')}. O app ainda não tem exercícios para isso.</p>` : '';
    if (!r.encontrados.length) return dizer(tira + obs + '<p>Não reconheci equipamentos nestas imagens. Tente mais de perto e com boa luz, ou marque na lista abaixo.</p>' + outros);
    dizer(`${tira}${obs}<h3>Encontrei ${r.encontrados.length} ${r.encontrados.length === 1 ? 'equipamento' : 'equipamentos'}</h3><ul class="achados">${r.encontrados.map(q => `<li><label><input type="checkbox" value="${q.id}" ${q.certeza !== 'baixa' ? 'checked' : ''}><span>${EQUIPAMENTOS.find(x => x.id === q.id).nome}${q.certeza === 'alta' ? '' : ' (confirme)'}<br><span class="nota">${esc(q.detalhe)}</span></span></label></li>`).join('')}</ul>${outros}<div class="acoes"><button type="button" class="botao claro" data-u="so">Usar só estes</button><button type="button" class="botao vazio" data-u="mais">Somar aos já marcados</button></div>`);
    $('analise').querySelectorAll('[data-u]').forEach(b => b.onclick = () => {
      const ids = [...$('analise').querySelectorAll('.achados input:checked')].map(i => i.value);
      form.equip = b.dataset.u === 'so' ? ids : [...new Set([...form.equip, ...ids])];
      telaMontar(); dizer('<p>Equipamentos atualizados. Confira a lista e toque em Montar treino.</p>'); $('form').scrollIntoView({ block: 'start' });
    });
  } catch (err) { if (ctl === meu && err?.code !== 'cancelled') dizer(tira + `<p>${ERROS[err?.code] || 'A identificação falhou. Tente de novo ou marque na lista abaixo.'}</p>`); }
};

/* ---------- exercícios ---------- */
const semAcento = t => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
function listaEx() {
  const b = semAcento($('busca').value.trim()), g = $('grupo').value, tem = new Set(S().cfg.equip);
  return EXERCICIOS.filter(x => (!g || x.grupo === g) && (!b || semAcento(x.nome + ' ' + nomeEquip(x)).includes(b)) && (!$('so-meus').checked || x.equip.every(q => tem.has(q))));
}
function telaExercicios() {
  if (!$('grupo').options.length) $('grupo').innerHTML = '<option value="">Todos</option>' + Object.entries(GRUPOS).map(([k, v]) => `<option value="${k}">${v}</option>`).join('');
  const l = listaEx(), x = EX[exSel];
  $('lista').innerHTML = l.map(q => `<li><button type="button" class="item" data-x="${q.id}" aria-pressed="${q.id === exSel}"><span>${q.nome}</span><small>${GRUPOS[q.grupo]}</small></button></li>`).join('') || '<li>Nenhum exercício com esse filtro.</li>';
  $('detalhe').innerHTML = `<h2>${x.nome}</h2><p class="nota">${nomeEquip(x)}. ${NIVEIS[x.nivel]}.</p>${comoFazer(x)}`;
  palco('palco-exercicios', exSel);
}
$('busca').oninput = $('grupo').onchange = $('so-meus').onchange = telaExercicios;
$('lista').onclick = e => { const b = e.target.closest('[data-x]'); if (b) { exSel = b.dataset.x; telaExercicios(); scrollTo({ top: 0 }); } };

/* ---------- histórico ---------- */
const volume = s => s.itens.reduce((t, i) => t + (i.un === 'reps' ? i.series.reduce((a, q) => a + q.carga * q.reps, 0) : 0), 0);
const segunda = t => { const d = new Date(t); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - (d.getDay() + 6) % 7); return d; };
const data = (t, o = { weekday: 'short', day: '2-digit', month: '2-digit' }) => new Date(t).toLocaleDateString('pt-BR', o);
const ONDE = { conta: 'Salvo na sua conta.', local: 'Salvo neste navegador.', falha: 'Salvo só neste navegador por enquanto; a conta não respondeu.' };
function telaHistorico() {
  const H = Loja.H;
  if (!H.length) { $('historico').innerHTML = '<h2>Histórico</h2><p>Aqui vão aparecer suas cargas, a frequência por semana e a exportação para Excel.</p><p>Marque as séries durante o treino e toque em Concluir treino.</p><a class="botao" href="#treino" style="text-decoration:none">Ir para o treino</a>'; return; }
  const sem = Array.from({ length: 8 }, (_, k) => { const d = segunda(Date.now()); d.setDate(d.getDate() - 7 * (7 - k)); const n = H.filter(s => +segunda(s.quando) === +d).length; return { d, n }; }), topo = Math.max(...sem.map(s => s.n), 1);
  const mes = H.filter(s => Date.now() - s.quando < 28 * 864e5);
  $('historico').innerHTML = `<h2>Histórico</h2>
    <div class="numeros"><div><span class="num">${mes.length}</span>treinos em 4 semanas</div><div><span class="num">${br(mes.reduce((t, s) => t + volume(s), 0) / 1000)}</span>toneladas levantadas em 4 semanas</div><div><span class="num">${sem[7].n}/${S().cfg.dias}</span>nesta semana</div></div>
    <h3>Treinos por semana</h3><div class="semanas">${sem.map(s => `<div>${s.n || ''}<i style="height:${s.n / topo * 75}%"></i>${data(s.d, { day: '2-digit', month: '2-digit' })}</div>`).join('')}</div>
    <h3>Sessões</h3>${H.map(s => `<details class="sessao"><summary><span><b>${esc(data(s.quando))}</b> ${esc(s.letra)}, ${esc(s.nome)}</span><span class="nota">${s.minutos ? br(s.minutos) + ' min' : ''}</span></summary><ul>${s.itens.map(i => `<li>${esc(EX[i.id]?.nome || i.id)}: ${i.series.map(q => (q.carga ? br(q.carga) + ' kg × ' : '') + br(q.reps) + (i.un === 'reps' ? '' : ' ' + esc(i.un))).join(', ')}</li>`).join('')}</ul><button type="button" class="botao vazio" data-del="${esc(s.id)}">Excluir sessão</button></details>`).join('')}
    <div class="acoes"><button type="button" class="botao" id="exportar">Exportar para Excel (CSV)</button><span class="nota">${ONDE[Loja.situacao]}</span></div>`;
}
// Uma linha por série: formato direto para o Power Query e o Power BI.
function csv() {
  const c = v => { const t = typeof v === 'number' ? String(v).replace('.', ',') : String(v); return /[;"\n]/.test(t) ? `"${t.replace(/"/g, '""')}"` : t; };
  const p = n => String(n).padStart(2, '0'), l = [['Sessao', 'Data', 'Treino', 'Exercicio', 'Grupo', 'Serie', 'Carga_kg', 'Repeticoes', 'Segundos', 'Minutos', 'Volume_kg']];
  for (const s of [...Loja.H].reverse()) { const d = new Date(s.quando); for (const i of s.itens) i.series.forEach((q, k) => l.push([s.id, `${p(d.getDate())}/${p(d.getMonth() + 1)}/${d.getFullYear()}`, s.letra + ' - ' + s.nome, EX[i.id]?.nome || i.id, GRUPOS[EX[i.id]?.grupo] || '', k + 1, q.carga || '', i.un === 'reps' ? q.reps : '', i.un === 's' ? q.reps : '', i.un === 'min' ? q.reps : '', i.un === 'reps' && q.carga ? q.carga * q.reps : ''])); }
  return '\ufeff' + l.map(r => r.map(c).join(';')).join('\r\n');
}
async function exportar() {
  const data = csv(), filename = 'treinos.csv';
  if (window.claude?.use) {
    const d = await claude.use('downloads');
    if (d) try { await d.save({ filename, data }); return; } catch { return avisar('O arquivo não foi salvo.', 'Copiar dados', () => copiar(data)); }
    return copiar(data);
  }
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([data], { type: 'text/csv' })); a.download = filename; a.click();
}
const copiar = t => navigator.clipboard.writeText(t.slice(1).replace(/;/g, '\t')).then(() => avisar('Dados copiados. Cole no Excel.'), () => avisar('Não foi possível copiar neste navegador.'));
$('historico').onclick = e => {
  if (e.target.id === 'exportar') exportar();
  const id = e.target.dataset.del; if (!id) return;
  const s = Loja.H.find(x => x.id === id); Loja.tirarSessao(id); telaHistorico();
  avisar('Sessão excluída.', 'Desfazer', () => { Loja.apagar = Loja.apagar.filter(x => x !== id); Loja.novaSessao(s); Loja.H.sort((a, b) => b.quando - a.quando); telaHistorico(); });
};

/* ---------- navegação ---------- */
const TELAS = { treino: telaTreino, montar: telaMontar, exercicios: telaExercicios, historico: telaHistorico };
if (window.Conta) TELAS.conta = () => Conta.tela($('v-conta'));
function mostrar() {
  if (!Loja.S) return; // ainda na tela de entrada
  const v = location.hash.slice(1), nova = TELAS[v] ? v : 'treino', mudou = nova !== view; view = nova;
  for (const k in TELAS) $('v-' + k).hidden = k !== view;
  document.querySelectorAll('.topo nav a').forEach(a => a.hash === '#' + view ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'));
  TELAS[view](); if (mudou) scrollTo(0, 0);
}
addEventListener('hashchange', mostrar);

const hot = window.claude?.hot;
const comecar = q => {
  Loja.iniciar(padrao(), q?.S ? q : null); form = q?.form; hot?.snapshot?.(() => copia({ ...Loja.foto(), form: form || null }));
  acertarEquip(); mostrar();
  Loja.conectar(() => { acertarEquip(); const a = document.activeElement; if (!(a && a.matches('input') && !['treino', 'historico'].includes(view)) && view !== 'conta') { if (view !== 'montar') mostrar(); else { form = copia(S().cfg); telaMontar(); } } });
};
window.App = { avisar, acertarEquip };
if (window.Conta) Conta.iniciar().then(() => comecar()); else hot?.ready ? hot.ready(comecar) : comecar(hot?.data);
}
