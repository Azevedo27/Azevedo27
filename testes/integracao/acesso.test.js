// Tenta burlar cada regra de acesso pela API, sem passar pelas telas. Precisa de ./ambiente.sh subir
const test = require('node:test'), assert = require('node:assert/strict');
const { ANON, BASE, sql, totp, servidor } = require('./comum.js');
const n = Date.now(), mail = x => `${x}${n}@teste.com`, SENHA = 'senha-de-teste-123';
const ch = async (cam, { t = ANON, m = 'POST', b, h = {} } = {}) => { const r = await fetch(BASE + cam, { method: m, headers: { apikey: ANON, authorization: 'Bearer ' + t, 'content-type': 'application/json', ...h }, body: b && JSON.stringify(b) }); const x = await r.text(); let j; try { j = JSON.parse(x); } catch { j = x; } return { s: r.status, j }; };
const rpc = (f, b, t) => ch('/rest/v1/rpc/' + f, { b: b || {}, t }), ler = (tab, t, q = '') => ch(`/rest/v1/${tab}?select=*${q}`, { m: 'GET', t });
const cadastrar = (email, data) => ch('/auth/v1/signup', { b: { email, password: SENHA, data } });
const nada = r => assert.ok(r.s >= 400 || (Array.isArray(r.j) && r.j.length === 0) || r.j === null || r.j === '', 'vazou: ' + JSON.stringify(r));
const negado = r => assert.ok(r.s >= 400, 'aceitou: ' + JSON.stringify(r));
const TABS = ['perfis', 'convites', 'academia', 'estado', 'sessoes'];
let srv, adm1, adm, ana, bia, idAna, idBia, conviteAna;

test.before(async () => { srv = await servidor(); });
test.after(() => { srv.closeAllConnections(); srv.close(); });

test('sem convite ninguém se cadastra', async () => {
  negado(await cadastrar(mail('x'))); negado(await cadastrar(mail('x'), { convite: 'inventado' })); negado(await cadastrar(mail('x'), { convite: null, papel: 'admin' }));
});
test('visitante não lê nem executa nada', async () => {
  for (const t of TABS) nada(await ler(t));
  for (const [f, b] of [['convidar', { p_email: mail('h'), p_nome: 'h' }], ['excluir_minha_conta'], ['aceitar_termo', { p_termo: '1' }], ['criar_admin', { p_email: mail('h'), p_nome: 'h' }], ['novo_convite', { p_email: mail('h'), p_nome: 'h', p_papel: 'admin' }]]) negado(await rpc(f, b));
  nada(await rpc('ver_convite', { p_convite: 'x' }));
});
test('administrador só tem poder com as duas etapas', async () => {
  const c = sql(`select privado.criar_admin('${mail('adm')}', 'Adm')`), r = await cadastrar(mail('adm'), { convite: c });
  assert.equal(r.s, 200, JSON.stringify(r.j)); adm1 = r.j.access_token;
  negado(await rpc('convidar', { p_email: mail('ana'), p_nome: 'Ana' }, adm1)); await rpc('aceitar_termo', { p_termo: '1' }, adm1);
  nada(await ler('convites', adm1)); nada(await ler('estado', adm1)); nada(await ler('academia', adm1));
  const f = await ch('/auth/v1/factors', { t: adm1, b: { factor_type: 'totp', friendly_name: 'a' } }), d = await ch(`/auth/v1/factors/${f.j.id}/challenge`, { t: adm1 });
  const v = await ch(`/auth/v1/factors/${f.j.id}/verify`, { t: adm1, b: { challenge_id: d.j.id, code: totp(f.j.totp.secret) } }); adm = v.j.access_token; assert.ok(adm, JSON.stringify(v.j));
  // Só com a senha, não dá para trocar a segunda etapa.
  const s = (await ch('/auth/v1/token?grant_type=password', { b: { email: mail('adm'), password: SENHA } })).j.access_token;
  negado(await ch('/auth/v1/factors/' + f.j.id, { m: 'DELETE', t: s })); negado(await ch('/auth/v1/factors', { t: s, b: { factor_type: 'totp', friendly_name: 'b' } })); negado(await rpc('convidar', { p_email: mail('z'), p_nome: 'z' }, s));
});
test('convite serve uma vez, só para aquele e-mail, e não dá papel de administrador', async () => {
  conviteAna = (await rpc('convidar', { p_email: mail('ANA'), p_nome: 'Ana' }, adm)).j; const cb = (await rpc('convidar', { p_email: mail('bia'), p_nome: 'Bia' }, adm)).j;
  assert.equal((await rpc('ver_convite', { p_convite: conviteAna })).j[0].nome, 'Ana');
  negado(await cadastrar(mail('outro'), { convite: conviteAna }));
  const duas = await Promise.all([1, 2].map(() => cadastrar(mail('ana'), { convite: conviteAna, papel: 'admin' }))), certo = duas.filter(r => r.s === 200); assert.equal(certo.length, 1);
  ana = certo[0].j.access_token; idAna = certo[0].j.user.id; const b = await cadastrar(mail('bia'), { convite: cb }); bia = b.j.access_token; idBia = b.j.user.id;
  negado(await cadastrar(mail('ana2'), { convite: conviteAna })); nada(await rpc('ver_convite', { p_convite: conviteAna }));
  assert.equal((await ler('perfis', ana)).j[0].papel, 'usuario');
  const v = (await rpc('convidar', { p_email: mail('velho'), p_nome: 'V' }, adm)).j; sql(`update public.convites set expira_em = now() - interval '1 minute' where email = '${mail('velho')}'`); negado(await cadastrar(mail('velho'), { convite: v }));
});
test('sem aceitar o termo, nada é gravado', async () => {
  negado(await ch('/rest/v1/estado', { t: ana, b: { dados: { a: 1 } } })); nada(await ler('academia', ana));
  for (const t of [ana, bia]) await rpc('aceitar_termo', { p_termo: '1' }, t);
  for (const t of [ana, bia]) { assert.equal((await ch('/rest/v1/estado', { t, b: { dados: { a: 1 } } })).s, 201); assert.equal((await ch('/rest/v1/sessoes', { t, b: { id: 's1', dados: { x: 1 } } })).s, 201); }
});
test('cada um só alcança o próprio treino, inclusive o administrador', async () => {
  for (const tab of ['estado', 'sessoes']) { const l = (await ler(tab, ana)).j; assert.equal(l.length, 1); assert.equal(l[0].user_id, idAna); nada(await ler(tab, adm)); nada(await ler(tab, adm, '&user_id=eq.' + idAna)); }
  negado(await ch('/rest/v1/estado', { t: ana, b: { user_id: idBia, dados: {} }, h: { prefer: 'resolution=merge-duplicates' } })); negado(await ch('/rest/v1/sessoes', { t: ana, b: { user_id: idBia, id: 's2', dados: {} } }));
  negado(await ch('/rest/v1/sessoes?id=eq.s1', { m: 'PATCH', t: ana, b: { user_id: idBia } }));
  await ch('/rest/v1/estado?user_id=eq.' + idBia, { m: 'DELETE', t: ana }); await ch('/rest/v1/estado?user_id=eq.' + idBia, { m: 'PATCH', t: ana, b: { dados: { roubo: 1 } } });
  assert.deepEqual((await ler('estado', bia)).j[0].dados, { a: 1 });
});
test('usuário comum não administra', async () => {
  assert.equal((await ler('perfis', ana)).j.length, 1); nada(await ch('/rest/v1/convites?select=id,email', { m: 'GET', t: ana }));
  negado(await ch('/rest/v1/perfis?id=eq.' + idAna, { m: 'PATCH', t: ana, b: { papel: 'admin' } })); negado(await rpc('convidar', { p_email: mail('q'), p_nome: 'q' }, ana));
  negado(await rpc('definir_ativo', { p_id: idBia, p_ativo: false }, ana)); negado(await rpc('remover_usuario', { p_id: idBia }, ana));
  await ch('/rest/v1/academia?id=eq.1', { m: 'PATCH', t: ana, b: { equip: ['invasao'] } }); assert.ok(!(await ler('academia', ana)).j[0].equip.includes('invasao'));
  negado(await ch('/auth/v1/user', { m: 'PUT', t: ana, b: { email: mail('novo') } }));
});
test('administrador gerencia pessoas, mas não vê o segredo do convite', async () => {
  assert.ok((await ler('perfis', adm)).j.length >= 3); negado(await ch('/rest/v1/convites?select=hash', { m: 'GET', t: adm }));
  assert.ok((await ch('/rest/v1/academia?id=eq.1', { m: 'PATCH', t: adm, b: { equip: ['halteres', 'banco'] } })).s < 300); assert.deepEqual((await ler('academia', bia)).j[0].equip, ['halteres', 'banco']);
  negado(await rpc('remover_usuario', { p_id: (await ch('/auth/v1/user', { m: 'GET', t: adm })).j.id }, adm)); negado(await rpc('excluir_minha_conta', {}, adm));
});
test('bloqueio vale na hora, mesmo com sessão aberta', async () => {
  await rpc('definir_ativo', { p_id: idBia, p_ativo: false }, adm); for (const t of ['estado', 'sessoes', 'academia']) nada(await ler(t, bia)); negado(await ch('/rest/v1/sessoes', { t: bia, b: { id: 's9', dados: {} } }));
  await rpc('definir_ativo', { p_id: idBia, p_ativo: true }, adm); assert.equal((await ler('estado', bia)).j.length, 1);
});
test('quem ativa duas etapas não entra só com a senha, e há teto de treinos', async () => {
  const f = await ch('/auth/v1/factors', { t: bia, b: { factor_type: 'totp', friendly_name: 'c' } }), d = await ch(`/auth/v1/factors/${f.j.id}/challenge`, { t: bia });
  const forte = (await ch(`/auth/v1/factors/${f.j.id}/verify`, { t: bia, b: { challenge_id: d.j.id, code: totp(f.j.totp.secret) } })).j.access_token; assert.ok(forte);
  const so = (await ch('/auth/v1/token?grant_type=password', { b: { email: mail('bia'), password: SENHA } })).j.access_token; assert.ok(so);
  for (const t of ['estado', 'sessoes', 'academia']) nada(await ler(t, so)); negado(await ch('/rest/v1/sessoes', { t: so, b: { id: 's5', dados: {} } })); negado(await rpc('excluir_minha_conta', {}, so));
  assert.equal((await ler('estado', forte)).j.length, 1);
  sql(`insert into public.sessoes select '${idBia}', 's' || (900000 + g), '{}' from generate_series(1, 2999) g`);
  negado(await ch('/rest/v1/sessoes', { t: forte, b: { id: 's7', dados: {} } })); assert.ok((await ch('/rest/v1/sessoes', { t: forte, b: { id: 's1', dados: { x: 2 } }, h: { prefer: 'resolution=merge-duplicates' } })).s < 300);
});
test('excluir a conta apaga os dados', async () => {
  assert.ok((await rpc('excluir_minha_conta', {}, ana)).s < 300); assert.ok((await rpc('remover_usuario', { p_id: idBia }, adm)).s < 300);
  assert.equal(sql(`select count(*) from public.estado where user_id in ('${idAna}','${idBia}')`) + sql(`select count(*) from public.sessoes where user_id in ('${idAna}','${idBia}')`) + sql(`select count(*) from auth.users where id in ('${idAna}','${idBia}')`), '000');
  negado(await ch('/rest/v1/estado', { t: ana, b: { dados: {} } }));
});
