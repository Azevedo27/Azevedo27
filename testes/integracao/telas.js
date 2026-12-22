// Percorre o site como administrador e como convidado, no navegador. Precisa de ./ambiente.sh subir
const { chromium } = require('playwright'), fs = require('fs'), path = require('path'), os = require('os'), assert = require('node:assert/strict'), { execFileSync } = require('child_process');
const { ANON, BASE, sql, totp, servidor, correio } = require('./comum.js'), n = Date.now(), SH = 'senha-de-teste-123', FOTOS = process.argv[2];
(async () => {
  const site = fs.mkdtempSync(path.join(os.tmpdir(), 'site-')); execFileSync('node', [path.join(__dirname, '../../ferramentas/montar_site.js'), site], { env: { ...process.env, URL_API: BASE, CHAVE: ANON } });
  const srv = await servidor(site), cx = correio(), b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] }), erros = [];
  const abrir = async (w = 390) => { const c = await b.newContext({ viewport: { width: w, height: 844 } }), p = await c.newPage(); p.setDefaultTimeout(15000); p.on('pageerror', e => erros.push(e.message)); p.on('console', m => m.type() === 'error' && !/status of 4/.test(m.text()) && erros.push(m.text())); return p; };
  let k = 0; const foto = async (p, nome) => { if (FOTOS) await p.screenshot({ path: `${FOTOS}/t${++k}-${nome}.png` }); const t = await p.evaluate(() => document.documentElement.scrollWidth - innerWidth); assert.ok(t <= 0, nome + ' transborda ' + t); };
  const diz = t => console.log('ok:', t);

  const a = await abrir(360); await a.goto(BASE); await a.waitForSelector('#esqueci'); assert.ok(!await a.isVisible('main')); await foto(a, 'login');
  const ma = `adm${n}@teste.com`, c = sql(`select privado.criar_admin('${ma}', 'Adm Teste')`);
  await a.goto(BASE + '/#convite=' + c); await a.reload(); await a.waitForSelector('#tenho'); assert.ok(!a.url().includes(c)); await foto(a, 'convite');
  await a.fill('#senha', SH); await a.click('[type=submit]'); await a.waitForSelector('.qr'); await a.waitForFunction(() => document.querySelector('.qr').naturalWidth > 0); await foto(a, 'duas-etapas');
  const seg = await a.textContent('code'); await a.fill('#codigo', '000000'); await a.click('[type=submit]'); await a.waitForFunction(() => /incorreto/.test(document.querySelector('.erro-form').textContent)); await a.fill('#codigo', totp(seg)); await a.click('[type=submit]');
  await a.waitForSelector('[name=aceito]'); await foto(a, 'termo'); await a.check('[name=aceito]'); await a.click('[type=submit]'); await a.waitForSelector('#v-treino'); diz('administrador entrou com duas etapas');
  await a.click('a[href="#conta"]'); await a.fill('#c-nome', 'Ana <b>'); await a.fill('#c-email', `ana${n}@teste.com`); await a.click('#convidar button'); const link = await a.inputValue('#c-link'); await foto(a, 'administracao');

  const u = await abrir(390); await u.goto(link); await u.fill('#senha', SH); await u.click('[type=submit]'); await u.check('[name=aceito]'); await u.click('[type=submit]'); await u.waitForSelector('#kg-0, #rp-0');
  await u.waitForFunction(() => document.querySelector('.palco .falha')?.hidden); await u.click('[data-ok="0"]'); await u.click('[data-a=fim]'); await u.waitForSelector('.sessao'); await u.waitForTimeout(1500); await foto(u, 'historico');
  await u.click('a[href="#montar"]'); assert.equal(await u.locator('#equip input').count(), 0); assert.ok(!await u.isVisible('.cobalto')); await foto(u, 'montar'); await u.click('a[href="#conta"]'); assert.equal(await u.locator('#convidar').count(), 0); await foto(u, 'conta'); diz('convidada treinou; não vê administração');
  await u.click('#sair'); await u.waitForSelector('#esqueci'); assert.equal(await u.evaluate(() => Object.keys(localStorage).length), 0); await u.goto(link); await u.reload(); await u.waitForFunction(() => /já foi usado/.test(document.querySelector('.dica')?.textContent)); diz('saída limpa o aparelho; convite não serve de novo');
  await u.fill('#email', `ana${n}@teste.com`); await u.fill('#senha', 'errada-mesmo'); await u.click('[type=submit]'); await u.waitForFunction(() => /incorretos/.test(document.querySelector('.erro-form').textContent)); await u.fill('#senha', SH); await u.click('[type=submit]'); await u.waitForSelector('#v-treino'); await u.click('a[href="#historico"]'); await u.waitForSelector('.sessao'); diz('histórico voltou da conta');

  await a.reload(); await a.waitForSelector('#f-equip'); await a.evaluate(() => document.querySelectorAll('#f-equip input').forEach(i => i.checked = false)); await a.click('#f-equip [type=submit]'); await a.waitForFunction(() => /salvos/.test(document.querySelector('#aviso').textContent));
  await u.goto(BASE + '/#treino'); await u.reload(); await u.waitForSelector('#dia-info .dica'); await u.click('#dia-info a'); await u.click('#form [type=submit]'); await u.waitForFunction(() => !document.querySelector('#dia-info .dica')); diz('mudança de equipamentos avisada e ficha refeita');
  await a.click('[data-f=bloquear]'); await a.waitForSelector('[data-f=liberar]'); await foto(a, 'pessoas'); await u.reload(); await u.waitForSelector('#excluir-bloq'); assert.ok(!await u.isVisible('main')); await foto(u, 'bloqueado'); await a.click('[data-f=liberar]'); await a.waitForSelector('[data-f=bloquear]'); diz('bloqueio e liberação');

  await u.click('[data-sair]'); await u.waitForSelector('#esqueci'); await u.click('#esqueci'); await u.fill('#email', `ana${n}@teste.com`); await u.click('[type=submit]'); await u.waitForSelector('#senha'); for (let i = 0; !cx.msgs.length && i < 20; i++) await u.waitForTimeout(200);
  const lk = cx.msgs.at(-1).match(/https?:\/\/[^"\s>]+verify[^"\s>]+/)[0]; await u.goto(lk.includes('/auth/v1') ? lk : lk.replace(/https?:\/\/[^/]+/, BASE + '/auth/v1')); await u.waitForSelector('h2:text("Crie a nova senha")'); await u.fill('#senha', 'outra-senha-456'); await u.click('[type=submit]'); await u.waitForSelector('#v-treino'); assert.ok(!u.url().includes('token')); diz('nova senha por e-mail');
  u.on('dialog', d => d.accept('EXCLUIR')); await u.click('a[href="#conta"]'); await u.click('#excluir'); await u.waitForSelector('#esqueci'); assert.equal(sql(`select count(*) from auth.users where email = 'ana${n}@teste.com'`), '0'); diz('conta excluída');
  a.on('dialog', d => d.accept()); await a.click('#sair'); await a.waitForSelector('#esqueci'); await a.fill('#email', ma); await a.fill('#senha', SH); await a.click('[type=submit]'); await a.waitForSelector('#codigo'); assert.ok(!await a.isVisible('main')); diz('novo login do administrador pede o código');
  assert.deepEqual(erros, []); await b.close(); srv.closeAllConnections(); srv.close(); cx.fechar(); fs.rmSync(site, { recursive: true });
})().catch(e => { console.error(e); process.exit(1); });
