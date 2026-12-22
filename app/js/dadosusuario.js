// Guarda o que a pessoa faz: no navegador sempre e, dentro do Claude, também na conta dela.
{
const ler = () => { try { return JSON.parse(localStorage.getItem(Loja.chave)) || {}; } catch { return {}; } };
const limpo = o => JSON.parse(JSON.stringify(o));

// Dentro do Claude, a conta é a da própria pessoa. No site, quem responde é web/conta.js.
async function fonteClaude() {
  if (!window.claude?.use) return null;
  const [db, user] = await Promise.all([claude.use('db'), claude.use('user')]);
  const id = db && user && await user.id(); if (!id) return null;
  const raiz = 'data/users/' + id, snap = await Promise.race([db.collection(raiz).get(), new Promise((_, r) => setTimeout(() => r('tempo'), 10000))]);
  if (snap.metadata?.fromCache) throw new Error('sem conexão');
  let est = null; const H = [];
  for (const d of snap.docs) { const v = limpo(d.data()); if (d.id === 'estado') est = v; else H.push({ ...v, id: d.id }); }
  return { est, H, doc: n => db.doc(raiz + '/' + n) };
}

const Loja = {
  chave: 'treino-condominio-v1',
  S: null, H: [], apagar: [], nuvem: null, pronto: false, situacao: 'local',
  iniciar(padrao, quente) {
    const l = ler(), base = quente && (quente.S?.em || 0) >= (l.S?.em || 0) ? quente : l;
    this.S = { ...padrao, ...(base.S || {}) }; this.H = base.H || []; this.apagar = base.apagar || [];
  },
  foto() { return { S: this.S, H: this.H, apagar: this.apagar }; },
  local() { try { localStorage.setItem(this.chave, JSON.stringify(this.foto())); } catch { /* navegador sem armazenamento */ } },
  salvar() { this.S.em = Date.now(); this.local(); clearTimeout(this.t); this.t = setTimeout(() => this.enviar(), 900); },
  novaSessao(s) { this.H.unshift({ ...s, novo: true }); this.salvar(); },
  tirarSessao(id) { this.H = this.H.filter(s => s.id !== id); this.apagar.push(id); this.salvar(); },
  // Uma gravação por vez; o que falhar fica marcado e volta na próxima.
  async enviar() {
    if (!this.pronto) return;
    if (this.ocupado) { this.dnv = true; return; }
    this.ocupado = true;
    try {
      if (this.S.em && this.S.em !== this.enviado) { const em = this.S.em; await this.nuvem.doc('estado').set(limpo(this.S)); this.enviado = em; }
      for (const s of this.H.filter(x => x.novo)) { const { novo, ...d } = s; await this.nuvem.doc(s.id).set(limpo(d)); delete s.novo; }
      for (const id of [...this.apagar]) { await this.nuvem.doc(id).delete(); this.apagar = this.apagar.filter(x => x !== id); }
      this.situacao = 'conta'; this.local();
    } catch { this.situacao = 'falha'; }
    this.ocupado = false; if (this.dnv) { this.dnv = false; this.enviar(); }
  },
  // Verdadeiro quando não resta nada só neste aparelho.
  async esvaziar() {
    clearTimeout(this.t); for (let i = 0; this.ocupado && i < 25; i++) await new Promise(r => setTimeout(r, 200));
    await this.enviar(); return !this.ocupado && !this.apagar.length && !this.H.some(s => s.novo) && (!this.S.em || this.S.em === this.enviado);
  },
  async conectar(aoMudar) {
    try {
      const f = await (window.Conta ? Conta.fonte() : fonteClaude()); if (!f) return;
      const { est, H: nuvemH } = f;
      if (est && (est.em || 0) > (this.S.em || 0)) { this.S = { ...this.S, ...est }; this.enviado = est.em; }
      const novas = this.H.filter(s => s.novo && !nuvemH.some(n => n.id === s.id));
      this.H = [...novas, ...nuvemH.filter(s => !this.apagar.includes(s.id))].sort((a, b) => b.quando - a.quando);
      this.nuvem = f; this.pronto = true; this.situacao = 'conta'; this.local(); aoMudar(); this.enviar();
    } catch { this.situacao = 'falha'; }
  },
};
window.Loja = Loja;
}
