const http = require('node:http');
const fs = require('node:fs/promises');
const { constants } = require('node:fs');
const path = require('node:path');
const { pipeline } = require('node:stream/promises');
const { parseArgs } = require('node:util');

const MIME = { '.html': 'text/html; charset=utf-8', '.webm': 'video/webm', '.mp4': 'video/mp4', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.json': 'application/json; charset=utf-8', '.txt': 'text/plain; charset=utf-8', '.pdf': 'application/pdf', '.zip': 'application/zip' };
function within(root, file) {
  const relative = path.relative(root, file);
  return relative === '' || (!relative.startsWith('..' + path.sep) && relative !== '..' && !path.isAbsolute(relative));
}
function requestPath(target) {
  const raw = target.split(/[?#]/, 1)[0];
  if (!raw.startsWith('/')) throw Object.assign(new Error('Invalid path'), { status: 400 });
  let decoded;
  try { decoded = decodeURIComponent(raw); } catch { throw Object.assign(new Error('Invalid encoding'), { status: 400 }); }
  if (decoded.includes('\\') || decoded.includes('\0') || /%[0-9a-f]{2}/i.test(decoded) || decoded.split('/').some(part => part === '..' || part === '.')) throw Object.assign(new Error('Invalid path'), { status: 400 });
  return decoded === '/' ? 'index.html' : decoded.replace(/^\/+/, '');
}
function byteRange(header, size) {
  if (header === undefined) return null;
  const match = /^bytes=(\d*)-(\d*)$/i.exec(header.trim());
  if (!match || (!match[1] && !match[2]) || size === 0) return false;
  let start; let end;
  if (!match[1]) {
    const suffix = Number(match[2]); if (!(suffix > 0)) return false;
    start = Math.max(0, size - suffix); end = size - 1;
  } else {
    start = Number(match[1]); end = match[2] ? Math.min(Number(match[2]), size - 1) : size - 1;
  }
  return Number.isSafeInteger(start) && Number.isSafeInteger(end) && start >= 0 && start < size && end >= start ? { start, end } : false;
}
async function createReportServer({ run, resultsRoot = path.join(__dirname, 'test-results') }) {
  const base = await fs.realpath(resultsRoot);
  const root = await fs.realpath(run);
  if (root === base || !within(base, root) || !(await fs.stat(root)).isDirectory()) throw new Error('Run must be one report directory inside test-results');
  const index = await fs.realpath(path.join(root, 'index.html'));
  if (!within(root, index) || !(await fs.stat(index)).isFile()) throw new Error('Run needs its own index.html');
  return http.createServer(async (req, res) => {
    let file;
    try {
      if (!['GET', 'HEAD'].includes(req.method)) { res.writeHead(405, { Allow: 'GET, HEAD' }); res.end(); return; }
      const name = requestPath(req.url);
      const resolved = await fs.realpath(path.join(root, name));
      if (!within(root, resolved)) throw Object.assign(new Error('Outside report'), { status: 403 });
      file = await fs.open(resolved, constants.O_RDONLY | (constants.O_NOFOLLOW || 0));
      const stat = await file.stat();
      if (!stat.isFile()) throw Object.assign(new Error('Not a file'), { status: 404 });
      const headers = { 'Content-Type': MIME[path.extname(resolved).toLowerCase()] || 'application/octet-stream', 'Accept-Ranges': 'bytes', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' };
      // HEAD reports the full representation; byte ranges apply to GET.
      const range = req.method === 'GET' ? byteRange(req.headers.range, stat.size) : null;
      if (range === false) { res.writeHead(416, { ...headers, 'Content-Range': 'bytes */' + stat.size, 'Content-Length': 0 }); res.end(); return; }
      const start = range?.start ?? 0; const end = range?.end ?? stat.size - 1;
      headers['Content-Length'] = range ? end - start + 1 : stat.size;
      if (range) headers['Content-Range'] = 'bytes ' + start + '-' + end + '/' + stat.size;
      res.writeHead(range ? 206 : 200, headers);
      if (req.method === 'HEAD' || stat.size === 0) { res.end(); return; }
      await pipeline(file.createReadStream({ start, end, autoClose: false }), res);
    } catch (error) {
      if (res.headersSent) res.destroy();
      else { res.writeHead(error.status || (['ENOENT', 'ENOTDIR'].includes(error.code) ? 404 : 500), { 'Content-Length': 0 }); res.end(); }
    } finally { if (file) await file.close().catch(() => {}); }
  });
}
async function main(args = process.argv.slice(2)) {
  const { values } = parseArgs({ args, options: { run: { type: 'string' }, port: { type: 'string', default: '9325' }, help: { type: 'boolean' } } });
  if (values.help) { console.log('node serve-report.cjs --run test-results/<run> [--port 9325|0]'); return; }
  if (!values.run) throw new Error('Specify --run test-results/<run>');
  const port = Number(values.port);
  if (!/^\d+$/.test(values.port) || !Number.isInteger(port) || port > 65535) throw new Error('Invalid port');
  const server = await createReportServer({ run: path.resolve(__dirname, values.run) });
  await new Promise((resolve, reject) => { server.once('error', reject); server.listen(port, '127.0.0.1', resolve); });
  console.log('REPORT_URL=http://127.0.0.1:' + server.address().port + '/');
  return server;
}
if (require.main === module) main().catch(error => { console.error(error.message); process.exitCode = 1; });
module.exports = { createReportServer, byteRange, requestPath, main };
