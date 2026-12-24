// Login por convite, conta e administração. Só entra na versão do site (ver ferramentas/montar_site.js).
{
const { EQUIPAMENTOS } = Dados, TERMO = '1';
const $ = i => document.getElementById(i), esc = s => String(s ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const cfg = window.CONFIG, raiz = location.origin + location.pathname;
let db, perfil, aal, fim, convite = '', recuperando = false;

const ERROS = [[/invalid login/i, 'E-mail ou senha incorretos.'], [/convite|saving new user/i, 'Convite inválido ou vencido. Peça um novo ao administrador.'], [/already registered/i, 'Este e-mail já tem conta. Entre com sua senha.'],
  [/different from the old/i, 'Use uma senha diferente da atual.'], [/password/i, 'Senha fraca. Use pelo menos 10 caracteres e evite senhas comuns.'], [/totp|mfa|code|challenge/i, 'Código incorreto ou vencido. Digite o código que aparece agora.'], [/rate|too many|seconds/i, 'Muitas tentativas. Espere um minuto e tente de novo.'], [/fetch|network|load failed/i, 'Sem conexão. Verifique a internet e tente de novo.']];
const erro = e => { const t = e?.message || ''; if (e?.code === 'P0001' || e?.code === '42501') return t; return (ERROS.find(([r]) => r.test(t)) || [0, 'Não deu certo. Tente de novo em instantes.'])[1]; };
const ok = r => { if (r.error) throw r.error; return r.data; };
const rpc = async (f, a) => ok(await db.rpc(f, a));

const TEXTO_TERMO = `<p>Este app guarda seu nome, e-mail, ficha de treino, cargas, histórico e as regiões do corpo que você pedir para poupar. Essa última informação pode revelar algo sobre sua saúde, por isso pedimos sua autorização.</p>
<ul><li><b>Para quê:</b> só para montar e acompanhar o seu treino.</li>
<li><b>Quem vê:</b> no app, só você vê seu treino. O administrador vê seu nome, seu e-mail e se a conta está ativa. Quem mantém o banco de dados tem acesso técnico a ele e se compromete a não consultar treinos.</li>
<li><b>Onde fica:</b> no Supabase, serviço que hospeda o banco e o login, em servidores em São Paulo. O site fica no GitHub.</li>
<li><b>Seus direitos:</b> em Conta, você pode baixar seus dados ou excluir tudo quando quiser.</li>
<li><b>Menores de 18 anos:</b> só com autorização e acompanhamento do responsável.</li></ul>
<p>O app não substitui a orientação de um médico ou profissional de educação física.</p>`;

// Recusa senha que já apareceu em vazamentos. Só os 5 primeiros caracteres do resumo saem do aparelho; a senha nunca.
async function conferirVazada(senha) {
  let lista = '', h;
  try {
    h = [...new Uint8Array(await crypto.subtle.digest('SHA-1', new TextEncoder().encode(senha)))].map(b => b.toString(16).padStart(2, '0')).join('').toUpperCase();
    const r = await fetch('https://api.pwnedpasswords.com/range/' + h.slice(0, 5), { headers: { 'Add-Padding': 'true' }, signal: AbortSignal.timeout(5000) }); if (r.ok) lista = await r.text();
  } catch { return; } // serviço fora do ar não impede o cadastro
  if (lista.split(/\r?\n/).some(l => { const [s, n] = l.split(':'); return s === h.slice(5) && +n > 0; })) throw { code: 'P0001', message: 'Esta senha já apareceu em vazamentos na internet. Escolha outra, por exemplo uma frase com várias palavras.' };
}

/* ---------- entrada ---------- */
const campo = (id, rot, tipo, mais = '') => `<label for="${id}">${rot}<input id="${id}" name="${id}" type="${tipo}" required ${mais}></label>`;
const SENHA = (rot, novo) => campo('senha', rot, 'password', novo ? 'minlength="10" maxlength="72" autocomplete="new-password"' : 'autocomplete="current-password"');
const CODIGO = campo('codigo', 'Código de 6 números', 'text', 'inputmode="numeric" pattern="[0-9 ]{6,7}" maxlength="7" autocomplete="one-time-code"');
function tela(html, aoEnviar) {
  const p = $('porta'); p.innerHTML = `<form class="cartao">${html}<p class="erro-form" role="alert"></p></form>`;
  const f = p.firstChild, e = f.querySelector('.erro-form');
  f.onsubmit = async ev => {
    ev.preventDefault(); const b = f.querySelector('[type=submit]'); if (!aoEnviar || b.disabled) return; b.disabled = true; e.textContent = '';
    try { await aoEnviar(new FormData(f)); } catch (x) { e.textContent = erro(x); } finally { b.disabled = false; }
  };
  p.querySelectorAll('[data-sair]').forEach(b => b.onclick = () => sair());
  p.querySelector('input:not([readonly])')?.focus({ preventScroll: true }); return f;
}
const enviar = t => `<button class="botao" type="submit">${t}</button>`, SAIR = '<button type="button" class="link" data-sair>Sair desta conta</button>';

function telaLogin(nota = '', email = '') {
  const f = tela(`<h2>Entrar</h2>${nota && `<p class="dica">${esc(nota)}</p>`}${campo('email', 'E-mail', 'email', `autocomplete="username" value="${esc(email)}"`)}${SENHA('Senha')}${enviar('Entrar')}<button type="button" class="link" id="esqueci">Esqueci minha senha</button><p class="nota">O acesso é só por convite. Para participar, peça um link ao administrador.</p>`,
    async d => { ok(await db.auth.signInWithPassword({ email: d.get('email').trim(), password: d.get('senha') })); await passo(); });
  f.querySelector('#esqueci').onclick = () => {
    tela(`<h2>Nova senha</h2><p>Enviaremos um link para o e-mail da sua conta.</p>${campo('email', 'E-mail', 'email', 'autocomplete="username"')}${enviar('Enviar link')}<button type="button" class="link" id="voltar">Voltar</button>`,
      async d => { ok(await db.auth.resetPasswordForEmail(d.get('email').trim(), { redirectTo: raiz })); telaLogin('Se houver conta com esse e-mail, o link chega em alguns minutos. Se não chegar, fale com o administrador.'); });
    $('voltar').onclick = () => telaLogin();
  };
}
async function telaConvite() {
  const c = (await rpc('ver_convite', { p_convite: convite }))[0];
  if (!c) { convite = ''; return telaLogin('Este convite já foi usado ou venceu. Se você já criou a conta, entre com sua senha.'); }
  const f = tela(`<h2>Olá, ${esc(c.nome)}!</h2><p>Você recebeu um convite. Crie sua senha para entrar.</p>${campo('email', 'E-mail', 'email', `readonly autocomplete="username" value="${esc(c.email)}"`)}${SENHA('Crie uma senha (mínimo de 10 caracteres)', true)}${enviar('Criar conta')}<button type="button" class="link" id="tenho">Já tenho conta</button>`,
    async d => {
      await conferirVazada(d.get('senha'));
      const r = ok(await db.auth.signUp({ email: c.email, password: d.get('senha'), options: { data: { convite } } })); convite = '';
      if (!r.session) return telaLogin('Conta criada. Confirme pelo link enviado ao seu e-mail e depois entre.', c.email);
      await passo();
    });
  f.querySelector('#tenho').onclick = () => { convite = ''; telaLogin('', c.email); };
}
const telaCodigo = fator => tela(`<h2>Verificação em duas etapas</h2><p>Abra o aplicativo autenticador no celular e digite o código.</p>${CODIGO}${enviar('Confirmar')}${SAIR}`,
  async d => { ok(await db.auth.mfa.challengeAndVerify({ factorId: fator.id, code: d.get('codigo').replace(/\s/g, '') })); await passo(); });
async function telaAtivar() {
  for (const f of ok(await db.auth.mfa.listFactors()).all.filter(f => f.status !== 'verified')) ok(await db.auth.mfa.unenroll({ factorId: f.id }));
  const n = ok(await db.auth.mfa.enroll({ factorType: 'totp', friendlyName: 'Celular', issuer: 'Treino no condomínio' }));
  tela(`<h2>Proteja sua conta</h2><p>${perfil.papel === 'admin' ? 'O administrador entra' : 'Você passará a entrar'} com senha e um código do celular. Leia a imagem com um aplicativo autenticador, como Google Authenticator ou Microsoft Authenticator.</p><img class="qr" alt="Código QR para o aplicativo autenticador" src="${esc(n.totp.qr_code)}"><p class="nota">Está no próprio celular? Digite esta chave no autenticador:<br><code>${esc(n.totp.secret)}</code></p>${CODIGO}${enviar('Ativar')}${perfil.papel === 'admin' ? SAIR : '<button type="button" class="link" id="agora-nao">Agora não</button>'}`,
    async d => { ok(await db.auth.mfa.challengeAndVerify({ factorId: n.id, code: d.get('codigo').replace(/\s/g, '') })); sessionStorage.removeItem('ativar2'); await passo(); });
  if ($('agora-nao')) $('agora-nao').onclick = () => { sessionStorage.removeItem('ativar2'); tentar(); };
}
const telaTermo = () => tela(`<h2>Antes de começar</h2>${TEXTO_TERMO}<label class="marca"><input type="checkbox" name="aceito" required> Li e autorizo o uso dos meus dados, inclusive os de saúde, para montar meu treino.</label>${enviar('Aceitar e continuar')}${SAIR}`,
  async () => { await rpc('aceitar_termo', { p_termo: TERMO }); await passo(); });
const telaNovaSenha = () => tela(`<h2>Crie a nova senha</h2><input type="email" autocomplete="username" value="${esc(perfil.email)}" readonly hidden>${SENHA('Nova senha (mínimo de 10 caracteres)', true)}${enviar('Salvar senha')}${SAIR}`,
  async d => { await conferirVazada(d.get('senha')); ok(await db.auth.updateUser({ password: d.get('senha') })); recuperando = false; await passo(); });

// Decide o que falta para liberar o app. O servidor confere tudo de novo a cada pedido.
async function passo() {
  const s = ok(await db.auth.getSession()).session;
  if (!s) return convite ? telaConvite() : telaLogin(recuperando ? 'O link de nova senha venceu. Peça outro.' : '');
  const u = await db.auth.getUser(); if (u.error) { if (u.error.status === 401 || u.error.status === 403) { await db.auth.signOut({ scope: 'local' }); return passo(); } throw u.error; }
  perfil = ok(await db.from('perfis').select('*').eq('id', s.user.id))[0];
  if (!perfil) { await db.auth.signOut({ scope: 'local' }); return telaLogin('Esta conta não existe mais.'); }
  if (!perfil.ativo) { tela(`<h2>Acesso bloqueado</h2><p>O administrador bloqueou o acesso de ${esc(perfil.email)}. Fale com ele para liberar.</p><p>Seus dados continuam guardados. Se preferir, você pode apagá-los.</p><button type="button" class="botao vazio" id="excluir-bloq">Excluir minha conta e meus dados</button>${SAIR}`); $('excluir-bloq').onclick = excluir; return; }
  const a = ok(await db.auth.mfa.getAuthenticatorAssuranceLevel()); aal = a.currentLevel;
  if (a.nextLevel === 'aal2' && aal !== 'aal2') return telaCodigo(ok(await db.auth.mfa.listFactors()).totp[0]);
  if (recuperando) return telaNovaSenha();
  if ((perfil.papel === 'admin' || sessionStorage.getItem('ativar2')) && aal !== 'aal2') return telaAtivar();
  if (!perfil.consentiu_em) return telaTermo();
  Conta.equip = ok(await db.from('academia').select('equip').single()).equip;
  $('porta').remove(); document.body.classList.remove('fora'); Loja.chave = 'treino-condominio-' + perfil.id; fim();
}
const tentar = () => passo().catch(e => { const f = tela(`<h2>Não consegui conectar</h2><p>${esc(erro(e))}</p>${enviar('Tentar de novo')}`); f.onsubmit = ev => { ev.preventDefault(); tentar(); }; });

async function sair() {
  if (Loja.S && !await Loja.esvaziar() && !confirm('Há treinos que ainda não foram salvos na conta. Sair mesmo assim e perder esses registros?')) return;
  if (perfil) localStorage.removeItem('treino-condominio-' + perfil.id);
  await db.auth.signOut({ scope: 'local' }); location.replace(raiz); if (!location.hash) location.reload();
}
async function excluir() {
  if (prompt('Isso apaga sua conta, ficha e histórico, sem volta. Para confirmar, digite EXCLUIR.')?.trim().toUpperCase() !== 'EXCLUIR') return;
  try { await rpc('excluir_minha_conta'); } catch (e) { return alert(erro(e)); }
  localStorage.removeItem('treino-condominio-' + perfil.id); await db.auth.signOut({ scope: 'local' }); location.replace(raiz); location.reload();
}

/* ---------- conta e administração ---------- */
const avisar = (...a) => App.avisar(...a), falhou = e => avisar(erro(e));
async function telaConta(v) {
  const adm = perfil.papel === 'admin';
  v.innerHTML = `<div class="miolo"><h2>Conta</h2><p>${esc(perfil.nome)}<br><span class="nota">${esc(perfil.email)}${adm ? '. Administrador' : ''}</span></p>
    ${adm ? `<section><h3>Convidar pessoa</h3><form id="convidar" class="linha"><label for="c-nome">Nome<input id="c-nome" name="nome" required maxlength="80" autocomplete="off"></label><label for="c-email">E-mail<input id="c-email" name="email" type="email" required maxlength="200" autocomplete="off"></label><button class="botao" type="submit">Gerar convite</button></form><div id="link" aria-live="polite"></div></section>
    <section><h3>Pessoas</h3><div id="pessoas"><p class="nota">Carregando…</p></div></section>
    <section><h3>Equipamentos da academia</h3><p class="nota">Vale para todos. Quem já tem ficha recebe o aviso para montar de novo, se precisar.</p><form id="f-equip"><div class="grade">${EQUIPAMENTOS.map(e => `<label><input type="checkbox" name="equip" value="${e.id}" ${Conta.equip.includes(e.id) ? 'checked' : ''}><span>${e.nome}<small>${e.dica}</small></span></label>`).join('')}</div><div class="acoes"><button class="botao" type="submit">Salvar equipamentos</button></div></form></section>` : ''}
    ${adm ? '' : `<section><h3>Segurança</h3><p>${aal === 'aal2' ? 'A verificação em duas etapas está ativa.' : 'Proteja sua conta com um código do celular, além da senha.'}</p><button type="button" class="botao vazio" id="duas">${aal === 'aal2' ? 'Desativar duas etapas' : 'Ativar duas etapas'}</button></section>`}
    <section><h3>Seus dados</h3><div class="acoes"><button type="button" class="botao vazio" id="baixar">Baixar meus dados</button><button type="button" class="botao vazio" id="sair">Sair</button>${adm ? '' : '<button type="button" class="botao vazio" id="excluir">Excluir minha conta</button>'}</div>
    <details><summary>Privacidade</summary>${TEXTO_TERMO}</details></section></div>`;
  $('sair').onclick = sair; if (!adm) $('excluir').onclick = excluir;
  if (!adm) $('duas').onclick = async () => {
    if (aal !== 'aal2') { sessionStorage.setItem('ativar2', '1'); return location.reload(); }
    if (!confirm('Desativar a verificação em duas etapas? Sua conta ficará protegida só pela senha.')) return;
    try { for (const f of ok(await db.auth.mfa.listFactors()).all) ok(await db.auth.mfa.unenroll({ factorId: f.id })); await db.auth.refreshSession(); location.reload(); } catch (e) { falhou(e); }
  };
  $('baixar').onclick = () => { const a = document.createElement('a'), u = a.href = URL.createObjectURL(new Blob([JSON.stringify({ perfil, preferencias: Loja.S, sessoes: Loja.H.map(({ novo, ...s }) => s) }, null, 2)], { type: 'application/json' })); a.download = 'meus-dados-de-treino.json'; a.click(); setTimeout(() => URL.revokeObjectURL(u), 1e4); };
  if (!adm) return;
  $('convidar').onsubmit = async e => {
    e.preventDefault(); const f = e.target, d = new FormData(f), b = f.querySelector('button'); b.disabled = true;
    try { mostrarLink(d.get('nome').trim(), await rpc('convidar', { p_email: d.get('email'), p_nome: d.get('nome') })); f.reset(); pessoas(); } catch (x) { falhou(x); } b.disabled = false;
  };
  $('f-equip').onsubmit = async e => {
    e.preventDefault(); const equip = new FormData(e.target).getAll('equip');
    try { ok(await db.from('academia').update({ equip }).eq('id', 1).select().single()); Conta.equip = equip; App.acertarEquip(); avisar('Equipamentos salvos para todos.'); } catch (x) { falhou(x); }
  };
  $('pessoas').onclick = async e => {
    const b = e.target.closest('[data-f]'); if (!b) return; const { f, id, nome, email } = b.dataset;
    if (f === 'remover' && !confirm(`Remover ${nome} e apagar todos os treinos dessa pessoa? Não dá para desfazer. Para só suspender o acesso, use Bloquear.`)) return;
    b.disabled = true;
    try {
      if (f === 'remover') await rpc('remover_usuario', { p_id: id });
      if (f === 'bloquear' || f === 'liberar') await rpc('definir_ativo', { p_id: id, p_ativo: f === 'liberar' });
      if (f === 'cancelar') ok(await db.from('convites').delete().eq('id', id));
      if (f === 'novo') mostrarLink(nome, await rpc('convidar', { p_email: email, p_nome: nome }));
      avisar({ remover: 'Pessoa removida.', bloquear: 'Acesso bloqueado.', liberar: 'Acesso liberado.', cancelar: 'Convite cancelado.', novo: 'Link novo gerado. O anterior deixou de valer.' }[f]); await pessoas();
    } catch (x) { falhou(x); b.disabled = false; }
  };
  pessoas();
}
function mostrarLink(nome, t) {
  const l = `${raiz}#convite=${t}`, msg = `Olá, ${nome}! Este é seu convite para o app de treino do condomínio. O link é pessoal e vale por 7 dias: ${l}`;
  $('link').innerHTML = `<div class="dica"><p><b>Convite de ${esc(nome)}.</b> Envie só para essa pessoa. O link aparece apenas agora, serve uma vez e vale por 7 dias.</p><input id="c-link" readonly aria-label="Link do convite" value="${esc(l)}"><div class="acoes"><button type="button" class="botao vazio" id="copiar">Copiar link</button><a class="botao vazio" target="_blank" rel="noopener noreferrer" href="https://wa.me/?text=${encodeURIComponent(msg)}">Enviar pelo WhatsApp</a></div></div>`;
  $('copiar').onclick = () => navigator.clipboard.writeText(l).then(() => avisar('Link copiado.'), () => $('c-link').select()); $('link').scrollIntoView({ block: 'center' });
}
async function pessoas() {
  try {
    const [p, c] = await Promise.all([db.from('perfis').select('id,nome,email,papel,ativo').order('nome'), db.from('convites').select('id,nome,email,expira_em').order('nome')]).then(l => l.map(ok));
    const bt = (f, t, x) => `<button type="button" data-f="${f}" data-id="${x.id}" data-nome="${esc(x.nome)}" data-email="${esc(x.email)}" aria-label="${t}: ${esc(x.nome)}">${t}</button>`;
    const li = (x, est, b) => `<li><span>${esc(x.nome)}<small>${esc(x.email)}. ${est}</small></span><span class="mini">${b}</span></li>`;
    if ($('pessoas')) $('pessoas').innerHTML = `<ul class="pessoas">${p.map(x => li(x, x.papel === 'admin' ? 'Administrador' : x.ativo ? 'Ativo' : 'Bloqueado', x.papel === 'admin' ? '' : (x.ativo ? bt('bloquear', 'Bloquear', x) : bt('liberar', 'Liberar', x)) + bt('remover', 'Remover', x))).join('')}${c.map(x => li(x, new Date(x.expira_em) > new Date() ? 'Convite até ' + new Date(x.expira_em).toLocaleDateString('pt-BR') : 'Convite vencido', bt('novo', 'Novo link', x) + bt('cancelar', 'Cancelar', x))).join('')}</ul>`;
  } catch (e) { if ($('pessoas')) $('pessoas').innerHTML = `<p>${esc(erro(e))}</p>`; }
}

/* ---------- gravação ---------- */
async function fonte() {
  const H = [], P = 500;
  const e = ok(await db.from('estado').select('dados').eq('user_id', perfil.id));
  for (let i = 0; ; i += P) { const l = ok(await db.from('sessoes').select('id,dados').eq('user_id', perfil.id).order('id').range(i, i + P - 1)); H.push(...l.map(s => ({ ...s.dados, id: s.id }))); if (l.length < P) break; }
  return { est: e[0]?.dados || null, H, doc: n => n === 'estado' ? { set: async dados => ok(await db.from('estado').upsert({ user_id: perfil.id, dados })) }
    : { set: async dados => ok(await db.from('sessoes').upsert({ user_id: perfil.id, id: n, dados })), delete: async () => ok(await db.from('sessoes').delete().eq('user_id', perfil.id).eq('id', n)) } };
}

window.Conta = {
  equip: [], fonte, tela: telaConta,
  iniciar() {
    document.body.classList.add('fora'); document.querySelector('main').insertAdjacentHTML('beforebegin', '<div id="porta"><p class="cartao">Abrindo…</p></div>');
    document.querySelector('.topo nav').insertAdjacentHTML('beforeend', '<a href="#conta">Conta</a>'); document.querySelector('main').insertAdjacentHTML('beforeend', '<section id="v-conta" hidden></section>'); document.querySelector('.cobalto').hidden = true;
    return new Promise(r => {
      fim = r;
      if (window.top !== window.self) { $('porta').innerHTML = `<p class="cartao">Por segurança, abra o app direto no navegador: ${esc(raiz)}</p>`; return; } // evita cópia da tela dentro de outro site
      const h = new URLSearchParams(location.hash.slice(1)); convite = h.get('convite') || ''; recuperando = h.get('type') === 'recovery' || /otp_expired|access_denied/.test(location.hash);
      if (convite) history.replaceState(null, '', raiz);
      db = supabase.createClient(cfg.url, cfg.chave);
      db.auth.onAuthStateChange(ev => { if (ev === 'SIGNED_OUT' && Loja.S) location.reload(); });
      db.auth.getSession().then(({ data }) => {
        if (recuperando || /access_token/.test(location.hash)) history.replaceState(null, '', raiz);
        if (convite && data.session) { convite = ''; setTimeout(() => alert('Você já está em uma conta neste aparelho. Para usar o convite, saia dela e abra o link de novo.'), 300); }
        tentar();
      });
    });
  },
};
}
