// Monta a versão com login em site/. Uso: node ferramentas/montar_site.js [saida] (URL e CHAVE por ambiente substituem web/config.json)
const fs = require('fs'), path = require('path'), crypto = require('crypto'), R = path.join(__dirname, '..');
const cfg = { ...JSON.parse(fs.readFileSync(R + '/web/config.json', 'utf8')) }; if (process.env.URL_API) Object.assign(cfg, { url: process.env.URL_API, chave: process.env.CHAVE });
const morrer = t => { console.error(t); process.exit(1); };
if (!cfg.url || !cfg.chave) morrer('Preencha url e chave em web/config.json.');
const papel = cfg.chave.startsWith('sb_') ? cfg.chave : JSON.parse(Buffer.from(cfg.chave.split('.')[1] || 'e30', 'base64url').toString()).role;
if (!/^sb_publishable_|^anon$/.test(papel || '')) morrer('A chave precisa ser a pública (sb_publishable_... ou anon). Nunca use a secreta aqui.');
const origem = new URL(cfg.url).origin, S = path.resolve(process.argv[2] || R + '/site');
fs.rmSync(S, { recursive: true, force: true }); fs.cpSync(R + '/app', S, { recursive: true });
for (const f of ['conta.js', 'conta.css', 'supabase.js', 'supabase-LICENSE.txt']) fs.copyFileSync(`${R}/web/${f}`, `${S}/${f}`);
fs.writeFileSync(S + '/config.js', `window.CONFIG = ${JSON.stringify({ url: origem, chave: cfg.chave })};\n`); fs.writeFileSync(S + '/.nojekyll', '');
const csp = `default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; font-src 'self'; img-src 'self' data: blob:; connect-src 'self' ${origem} https://api.pwnedpasswords.com; base-uri 'none'; form-action 'none'`;
let h = fs.readFileSync(S + '/index.html', 'utf8');
h = h.replace(/<meta name="claude:search"[^>]*>\n/, '').replace('<meta charset="utf-8">', `<meta charset="utf-8">\n<meta http-equiv="Content-Security-Policy" content="${csp}">\n<meta name="referrer" content="no-referrer">\n<meta name="robots" content="noindex">`)
  .replace('</head>', '<link rel="stylesheet" href="conta.css">\n</head>').replace('<script src="js/app.js">', '<script src="supabase.js"></script>\n<script src="config.js"></script>\n<script src="conta.js"></script>\n<script src="js/app.js">');
// Versão no endereço de cada arquivo: quem já abriu o app recebe a atualização inteira.
h = h.replace(/(src|href)="([\w/.-]+\.(?:js|css))"/g, (m, a, f) => `${a}="${f}?v=${crypto.createHash('sha256').update(fs.readFileSync(S + '/' + f)).digest('hex').slice(0, 10)}"`);
fs.writeFileSync(S + '/index.html', h); console.log('Site pronto em', S);
