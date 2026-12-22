// Servidor local que imita o endereço do Supabase e entrega o site, mais utilidades dos testes.
const http = require('http'), fs = require('fs'), path = require('path'), crypto = require('crypto'), net = require('net'), { execFileSync } = require('child_process');
const SEG = 'segredo-somente-para-teste-local-com-32-caracteres', b64 = o => Buffer.from(typeof o === 'string' ? o : JSON.stringify(o)).toString('base64url');
const jwt = c => { const p = b64({ alg: 'HS256', typ: 'JWT' }) + '.' + b64({ iat: 1e9 | 0, exp: 4e9, ...c }); return p + '.' + crypto.createHmac('sha256', SEG).update(p).digest('base64url'); };
const ANON = jwt({ role: 'anon' }), BASE = 'http://localhost:58000';
const sql = t => execFileSync('docker', ['exec', '-i', '-e', 'PGPASSWORD=teste', 'treino-db', 'psql', '-v', 'ON_ERROR_STOP=1', '-qAt', '-h', '127.0.0.1', '-p', '55432', '-U', 'postgres', '-d', 'postgres'], { input: t }).toString().trim();
function totp(seg, passo = 0) {
  let bits = ''; for (const c of seg) bits += 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567'.indexOf(c).toString(2).padStart(5, '0');
  const k = Buffer.from(bits.match(/.{8}/g).map(b => parseInt(b, 2))), m = Buffer.alloc(8); m.writeBigUInt64BE(BigInt(Math.floor(Date.now() / 30000) + passo));
  const h = crypto.createHmac('sha1', k).update(m).digest(), o = h[19] & 15; return String((h.readUInt32BE(o) & 0x7fffffff) % 1e6).padStart(6, '0');
}
const TIPOS = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2' };
function servidor(raiz) {
  return new Promise(ok => { const s = http.createServer((q, r) => {
    const cors = { 'access-control-allow-origin': '*', 'access-control-allow-headers': q.headers['access-control-request-headers'] || '*', 'access-control-allow-methods': '*', 'access-control-expose-headers': '*' };
    const m = q.url.match(/^\/(auth|rest)\/v1(\/.*)/);
    if (m) {
      if (q.method === 'OPTIONS') { r.writeHead(204, cors); return r.end(); }
      return q.pipe(http.request({ host: '127.0.0.1', port: m[1] === 'auth' ? 59999 : 53000, path: m[2], method: q.method, headers: q.headers }, x => { const h = { ...x.headers }; for (const k in h) if (k.startsWith('access-control')) delete h[k]; r.writeHead(x.statusCode, { ...h, ...cors }); x.pipe(r); }).on('error', () => { r.writeHead(502); r.end(); }));
    }
    const u = new URL(q.url, BASE).pathname, f = path.join(raiz || '/nada', u === '/' ? 'index.html' : u);
    fs.readFile(f, (e, b) => { r.writeHead(e ? 404 : 200, { 'content-type': TIPOS[path.extname(f)] || 'application/octet-stream' }); r.end(b); });
  }).listen(58000, '127.0.0.1', () => ok(s)); });
}
// Caixa de e-mail falsa: guarda as mensagens que o Auth envia.
function correio() {
  const msgs = []; const s = net.createServer(c => { let dados = false, m = ''; c.write('220 teste\r\n'); c.on('error', () => {});
    c.on('data', d => { const t = d.toString(); if (dados) { m += t; if (m.endsWith('\r\n.\r\n')) { msgs.push(m.replace(/=\r\n/g, '').replace(/=3D/g, '=').replace(/&amp;/g, '&')); m = ''; dados = false; c.write('250 ok\r\n'); } return; }
      for (const l of t.split('\r\n').filter(Boolean)) { if (/^DATA/i.test(l)) { dados = true; c.write('354 envie\r\n'); } else if (/^QUIT/i.test(l)) { c.write('221 tchau\r\n'); c.end(); } else c.write('250 ok\r\n'); } }); }).listen(52525, '127.0.0.1');
  return { msgs, fechar: () => s.close() };
}
module.exports = { ANON, BASE, sql, totp, servidor, correio, jwt };
