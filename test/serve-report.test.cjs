const test = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const fs = require('node:fs/promises');
const os = require('node:os');
const path = require('node:path');
const { createReportServer } = require('../serve-report.cjs');

function request(server, target, { method = 'GET', headers = {} } = {}) {
  return new Promise((resolve, reject) => {
    const req = http.request({ hostname: '127.0.0.1', port: server.address().port, path: target, method, headers, agent: false }, res => {
      const chunks = [];
      res.on('data', chunk => chunks.push(chunk));
      res.on('end', () => resolve({ status: res.statusCode, headers: res.headers, body: Buffer.concat(chunks) }));
      res.on('error', reject);
    });
    req.on('error', reject); req.end();
  });
}
async function fixture(run) {
  const temporary = await fs.mkdtemp(path.join(os.tmpdir(), 'report-http-'));
  const resultsRoot = path.join(temporary, 'test-results'); const directory = path.join(resultsRoot, 'chosen');
  await fs.mkdir(path.join(directory, 't1'), { recursive: true });
  await fs.mkdir(path.join(resultsRoot, 'other'));
  const video = Buffer.from('0123456789abcdefghijklmnopqrstuvwxyz');
  await fs.writeFile(path.join(directory, 'index.html'), '<video src="run.webm"></video><a href="t1/result.json">JSON</a><a href="t1/result.png">截图</a>');
  await fs.writeFile(path.join(directory, 'run.webm'), video);
  await fs.writeFile(path.join(directory, 'empty.txt'), '');
  await fs.writeFile(path.join(directory, 't1/result.json'), '{"status":"PASS"}');
  await fs.writeFile(path.join(directory, 't1/result.png'), Buffer.from([137, 80, 78, 71]));
  await fs.writeFile(path.join(resultsRoot, 'other/secret.txt'), 'outside-chosen');
  const server = await createReportServer({ run: directory, resultsRoot });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  try { await run({ server, directory, resultsRoot, video, temporary }); }
  finally {
    await new Promise(resolve => server.close(resolve));
    await fs.rm(temporary, { recursive: true, force: true });
  }
}

test('报告HTTP提供HTML、相对附件和正确MIME；HEAD无正文且不启动任何业务', () => fixture(async ({ server, video }) => {
  const index = await request(server, '/'); assert.equal(index.status, 200); assert.match(index.headers['content-type'], /^text\/html/);
  assert.match(index.body.toString(), /src="run.webm"/); assert.match(index.body.toString(), /href="t1\/result.json"/);
  const json = await request(server, '/t1/result.json'); assert.equal(json.status, 200); assert.equal(JSON.parse(json.body).status, 'PASS'); assert.match(json.headers['content-type'], /^application\/json/);
  const png = await request(server, '/t1/result.png'); assert.equal(png.headers['content-type'], 'image/png'); assert.deepEqual([...png.body], [137, 80, 78, 71]);
  const head = await request(server, '/run.webm', { method: 'HEAD' });
  assert.equal(head.status, 200); assert.equal(head.headers['content-length'], String(video.length)); assert.equal(head.body.length, 0); assert.equal(head.headers['content-type'], 'video/webm'); assert.equal(head.headers['accept-ranges'], 'bytes');
  const headRange = await request(server, '/run.webm', { method: 'HEAD', headers: { Range: 'bytes=5-8' } });
  assert.equal(headRange.status, 200); assert.equal(headRange.headers['content-length'], String(video.length)); assert.equal(headRange.body.length, 0);
  const post = await request(server, '/', { method: 'POST' }); assert.equal(post.status, 405); assert.equal(post.headers.allow, 'GET, HEAD');
}));

test('视频支持连续seek的精确单Range、开放末尾、suffix与越界裁剪', () => fixture(async ({ server, video }) => {
  for (const [range, start, end] of [['bytes=0-3', 0, 3], ['bytes=10-15', 10, 15], ['bytes=30-', 30, 35], ['bytes=-5', 31, 35], ['bytes=33-9999', 33, 35], ['bytes=-9999', 0, 35]]) {
    const response = await request(server, '/run.webm', { headers: { Range: range } });
    assert.equal(response.status, 206, range); assert.equal(response.headers['content-range'], 'bytes ' + start + '-' + end + '/' + video.length);
    assert.equal(response.headers['content-length'], String(end - start + 1)); assert.equal(response.headers['accept-ranges'], 'bytes');
    assert.deepEqual(response.body, video.subarray(start, end + 1));
  }
  const full = await request(server, '/run.webm'); assert.equal(full.status, 200); assert.deepEqual(full.body, video);
}));

test('不可满足或多Range返回416，空文件也不伪造范围', () => fixture(async ({ server, video }) => {
  for (const range of ['bytes=36-', 'bytes=20-10', 'bytes=-0', 'bytes=-', 'bytes=0-1,3-4', 'items=0-1']) {
    const response = await request(server, '/run.webm', { headers: { Range: range } });
    assert.equal(response.status, 416, range); assert.equal(response.headers['content-range'], 'bytes */' + video.length); assert.equal(response.body.length, 0);
  }
  const empty = await request(server, '/empty.txt'); assert.equal(empty.status, 200); assert.equal(empty.body.length, 0);
  const range = await request(server, '/empty.txt', { headers: { Range: 'bytes=0-' } }); assert.equal(range.status, 416); assert.equal(range.headers['content-range'], 'bytes */0');
}));

test('拒绝原始/编码/双重编码穿越、越界symlink和目录列表', () => fixture(async ({ server, directory, resultsRoot }) => {
  // Raw http.request preserves dot-segments; fetch/URL would normalize them before sending.
  for (const target of ['/../other/secret.txt', '/%2e%2e/other/secret.txt', '/%2E%2E%2fother%2fsecret.txt', '/..%5cother%5csecret.txt', '/%252e%252e/secret.txt', '/t1/../index.html', '/%00', '/bad%encoding']) {
    const response = await request(server, target); assert.equal(response.status, 400, target); assert.equal(response.body.length, 0);
  }
  await fs.symlink(path.join(resultsRoot, 'other/secret.txt'), path.join(directory, 'outside.txt'));
  await fs.symlink(path.join(resultsRoot, 'other'), path.join(directory, 'outside-dir'), 'dir');
  await fs.symlink(path.join(directory, 'run.webm'), path.join(directory, 'inside.webm'));
  assert.equal((await request(server, '/outside.txt')).status, 403);
  assert.equal((await request(server, '/outside-dir/secret.txt')).status, 403);
  assert.equal((await request(server, '/inside.webm')).status, 200);
  for (const target of ['/t1/', '/other/secret.txt', '/accounts.local.json', '/missing']) assert.equal((await request(server, target)).status, 404, target);
  await assert.rejects(createReportServer({ run: resultsRoot, resultsRoot }), /one report/);
  await fs.mkdir(path.join(resultsRoot, 'no-html')); await assert.rejects(createReportServer({ run: path.join(resultsRoot, 'no-html'), resultsRoot }));
}));
