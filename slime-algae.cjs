const { parseArgs } = require('node:util');
const fs = require('node:fs/promises');
const path = require('node:path');
const assert = require('node:assert/strict');
const { chromium } = require('playwright');
const { login } = require('./steps/login.cjs');
const { loadAccounts, validateAccounts } = require('./lib/accounts.cjs');
const { findBrowser } = require('./lib/browser.cjs');
const { createRunVideo, chapterButton, seekScript } = require('./lib/run-video.cjs');
const { isReadOnlyRequest } = require('./lib/read-only-policy.cjs');
const { cases, configFor } = require('./scenarios/slime-algae.cjs');
const { BlockedError, summarize, assertWriteTarget } = require('./lib/slime-algae-assertions.cjs');

function allowedRequest(method, rawURL, params, scenario, body) {
  const url = new URL(rawURL);
  if (!url.pathname.startsWith('/api/')) return true;
  if (url.origin !== new URL(params.baseURL).origin) return ['GET', 'HEAD', 'OPTIONS'].includes(method) && isReadOnlyRequest(method, rawURL);
  if (isReadOnlyRequest(method, rawURL)) return true;
  if (method === 'POST' && url.pathname === '/api/cloud/v1/app/backend/photo-library-download/photo-status' && ['T23', 'T24'].includes(scenario?.id)) {
    const sameTarget = params.currentJobId && params.currentJobUid && body &&
      (body.mobi_id !== undefined || body.uid !== undefined) &&
      (body.mobi_id === undefined || String(body.mobi_id) === params.currentJobId) &&
      (body.uid === undefined || body.uid === params.currentJobUid);
    return !!(sameTarget && params.currentPhotoId && Array.isArray(body.photo_ids) && body.photo_ids.length > 0 && body.photo_ids.every(id => String(id) === params.currentPhotoId));
  }
  if (!scenario?.writes || !params.allowWrites || url.hostname !== '192.168.2.102') return false;
  if (!params.currentJobId || !params.currentJobUid) return false;
  if (['PUT', 'POST'].includes(method)) {
    if (!body || typeof body !== 'object') return false;
    const hasId = body.mobi_id !== undefined;
    const hasUid = body.uid !== undefined;
    if (!hasId && !hasUid) return false;
    if (hasId && String(body.mobi_id?.value ?? body.mobi_id) !== params.currentJobId) return false;
    if (hasUid && body.uid !== params.currentJobUid) return false;
    if (method === 'PUT' && !hasId) return false;
  }
  if (scenario.id === 'T19' && method === 'PUT' && url.pathname === '/api/cloud/v1/app/backend/preview-report') {
    const logs = body.photo_redo_logs;
    return Object.keys(body).every(key => ['mobi_id', 'photo_redo_logs'].includes(key)) && params.currentPhotoId && Array.isArray(logs) && logs.length === 1 && logs.every(log => log.action === 4 && log.vessel_part_id === '2' && log.line === 0 && log.index === -1 && log.is_partitioned === false && log.mobi_photo_id?.length === 1 && String(log.mobi_photo_id[0]) === params.currentPhotoId);
  }
  if (scenario.id === 'T27' && params.notificationIsolated === true && /^QX4[56]$/.test(params.currentJobUid)) {
    if (method === 'PUT' && url.pathname === '/api/cloud/v1/app/backend/inspection-report') return Object.keys(body).length === 2 && typeof body.is_published?.value === 'boolean';
    if ((method === 'PUT' && url.pathname === '/api/cloud/v1/app/backend/inspection-report/audit') || (method === 'POST' && url.pathname === '/api/cloud/v1/app/backend/inspection-report-rejections/' + params.currentJobId)) {
      return Object.keys(body).every(key => ['mobi_id', 'audit_items'].includes(key)) && body.audit_items?.length === 1 && body.audit_items[0].vessel_part_id === '2' && (body.audit_items[0].line?.value ?? body.audit_items[0].line) === 2 && Object.keys(body.audit_items[0]).every(key => ['vessel_part_id', 'line'].includes(key));
    }
  }
  if (method === 'PUT' && url.pathname === '/api/cloud/v1/app/backend/inspection-report/summary-batch') return ['T7', 'T10', 'T11', 'T15'].includes(scenario.id);
  if (method === 'POST' && url.pathname === '/api/cloud/v1/app/backend/report-tools/media-download-tasks') return scenario.id === 'T23';
  if (method === 'POST' && url.pathname === '/api/cloud/v1/app/backend/photo-library-download/photo-receipts') return scenario.id === 'T23' && params.currentPhotoId && String(body.photo_id) === params.currentPhotoId;
  return method === 'GET' && url.pathname === '/api/cloud/v1/app/backend/inspection-report' && url.searchParams.get('re_build') === 'true' && url.searchParams.get('mobi_id') === params.currentJobId && [...url.searchParams.keys()].every(key => ['mobi_id', 're_build'].includes(key)) && scenario.id === 'T20';
}
function cleanError(error, secrets = []) {
  let message = String(error?.message || error);
  for (const secret of secrets) if (secret) message = message.replaceAll(secret, '[REDACTED]');
  return message.replace(/Bearer\s+[^\s]+/gi, 'Bearer [REDACTED]').replace(/([?&](?:token|signature|x-oss-signature)=)[^&\s]+/gi, '$1[REDACTED]');
}
function selectCases(raw) {
  if (!raw) return cases;
  const ids = raw.split(','); assert.equal(new Set(ids).size, ids.length, '用例编号重复');
  for (const id of ids) assert.ok(cases.some(item => item.id === id), '未知用例：' + id);
  return cases.filter(item => ids.includes(item.id));
}
async function writeResults(directory, results, selected, meta) {
  const summary = { ...summarize(results, selected.length), ...meta, coverage: (selected.length === cases.length ? '完整执行全部30条' : '执行子集 ' + selected.map(item => item.id).join(',')) + '；PASS仅代表记录的自动化范围，详见docs/slime-algae.md', results };
  if (meta.recording?.status === 'FAIL') summary.status = 'FAIL';
  await fs.writeFile(path.join(directory, 'suite.json'), JSON.stringify(summary, null, 2) + '\n');
  const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  await fs.writeFile(path.join(directory, 'index.html'), '<!doctype html><meta charset="utf-8"><title>Slime-Algae 测试结果</title><style>body{font:16px system-ui;max-width:1100px;margin:32px auto}td,th{padding:10px;border:1px solid #ddd}pre{white-space:pre-wrap}.PASS{color:green}.FAIL{color:red}.BLOCKED{color:#995800}</style><h1>Slime-Algae 系统用例自动化</h1><p>' + esc(summary.status) + ' · PASS ' + summary.passed + ' / FAIL ' + summary.failed + ' / BLOCKED ' + summary.blocked + '</p><p>' + esc(summary.coverage) + '</p>' + (meta.recording?.video ? '<video id="run-video" controls width="1000" src="run.webm"></video>' : '') + '<table><tr><th>用例</th><th>结果</th><th>证据/范围</th></tr>' + results.map(result => '<tr><td>' + esc(result.id + ' ' + result.title) + '</td><td class="' + result.status + '">' + result.status + '</td><td><pre>' + esc(result.error || JSON.stringify(result.assertions, null, 2)) + '</pre>' + chapterButton(result) + (result.screenshot ? '<a href="' + result.id.toLowerCase() + '/result.png">截图</a> · ' : '') + '<a href="' + result.id.toLowerCase() + '/result.json">JSON</a></td></tr>').join('') + '</table>' + seekScript);
  return summary;
}
async function main(args = process.argv.slice(2)) {
  const { values } = parseArgs({ args, options: { fixtures: { type: 'string' }, cases: { type: 'string' }, accounts: { type: 'string' }, 'allow-writes': { type: 'boolean', default: false }, headed: { type: 'boolean', default: false }, 'no-video': { type: 'boolean', default: false }, plan: { type: 'boolean', default: false }, list: { type: 'boolean', default: false }, help: { type: 'boolean', default: false }, 'base-url': { type: 'string' } } });
  if (values.help) { console.log('node slime-algae.cjs --fixtures fixtures/slime-algae.local.json [--cases T1,T6] [--allow-writes] [--headed] [--no-video] [--plan]'); return; }
  if (values.list) { for (const item of cases) console.log(item.id + ' ' + item.title + (item.writes ? ' [102写场景]' : '')); return; }
  const selected = selectCases(values.cases);
  const fixturePath = path.resolve(values.fixtures || path.join(__dirname, 'fixtures/slime-algae.local.json'));
  const fixtures = JSON.parse(await fs.readFile(fixturePath, 'utf8'));
  const baseURL = values['base-url'] || process.env.BASE_URL || 'http://192.168.2.102';
  assert.ok(['http:', 'https:'].includes(new URL(baseURL).protocol));
  if (values['allow-writes']) assertWriteTarget(baseURL, true);
  if (values.plan) {
    const plan = selected.map(item => { const conf = configFor(fixtures, item.id); return { id: item.id, title: item.title, target: conf.targetName, uid: conf.target?.uid || null, writes: item.writes, status: 'NOT_RUN', needs: !conf.target?.uid ? '需要配置样本；T27/T29为外部验收' : item.writes && !values['allow-writes'] ? '需要 --allow-writes' : '可尝试执行，仍会检查具体样本前置' }; });
    console.log(JSON.stringify({ baseURL, status: 'NOT_RUN', plan }, null, 2)); return { plan };
  }
  assert.equal(process.platform, 'linux', '请从 Git Bash 经 WSL 运行（仓库依赖和浏览器在 Linux）');
  const accounts = process.env.LOGIN_USER || process.env.LOGIN_PASSWORD ? validateAccounts([{ username: process.env.LOGIN_USER || 'Luna-am-qx', password: process.env.LOGIN_PASSWORD }]) : await loadAccounts(path.resolve(values.accounts || path.join(__dirname, 'accounts.local.json')));
  assert.equal(accounts.length, 1, '写场景不能被多个账户重复执行；请提供单账户文件');
  const account = accounts[0];
  const outputDir = path.join(__dirname, 'test-results', 'slime-algae-' + new Date().toISOString().replace(/[:.]/g, '-'));
  await fs.mkdir(outputDir, { recursive: true });
  let recording;
  if (!values['no-video']) { recording = createRunVideo(outputDir); await recording.checkTools(); }
  const browser = await chromium.launch({ executablePath: findBrowser(process.env.BROWSER_PATH), headless: !values.headed, slowMo: values.headed ? 80 : 0 });
  const results = [];
  let state; let loginError;
  try {
    const context = await browser.newContext({ baseURL });
    await context.route('**/api/**', route => allowedRequest(route.request().method(), route.request().url(), { baseURL }, null) ? route.continue() : route.abort());
    const page = await context.newPage();
    try { await login(page, account); state = await context.storageState(); } catch (error) { loginError = cleanError(error, [account.password, process.env.SLIME_CLIENT_APP_TOKEN, process.env.SLIME_SECONDARY_CLOUD_TOKEN]); }
    await context.close();
    for (const scenario of selected) {
      const directory = path.join(outputDir, scenario.id.toLowerCase()); await fs.mkdir(directory, { recursive: true });
      const result = { id: scenario.id, title: scenario.title, status: 'BLOCKED', outputDir: directory };
      const conf = { ...configFor(fixtures, scenario.id), id: scenario.id };
      if (loginError) result.error = '登录前置失败：' + loginError;
      else if (!conf.target?.uid && !['T27', 'T29'].includes(scenario.id)) result.error = '缺少 fixture target: ' + conf.targetName;
      else {
        const context = await browser.newContext({ baseURL, storageState: state, viewport: { width: 1440, height: 1000 }, ...(recording ? { recordVideo: { dir: directory, size: { width: 1440, height: 1000 } } } : {}) });
        const blocked = [];
        const params = { baseURL, allowWrites: values['allow-writes'], fixtures, fixtureDir: path.dirname(fixturePath), outputDir: directory };
        params.redactError = error => cleanError(error, [account.password, process.env.SLIME_CLIENT_APP_TOKEN, process.env.SLIME_SECONDARY_CLOUD_TOKEN]);
        params.requestAllowed = (method, url, body) => allowedRequest(method, url, params, scenario, body);
        await context.route('**/api/**', async route => {
          const request = route.request();
          let body; try { body = request.postDataJSON(); } catch {}
          if (allowedRequest(request.method(), request.url(), params, scenario, body)) return route.continue();
          blocked.push({ method: request.method(), path: new URL(request.url()).pathname }); return route.abort('blockedbyclient');
        });
        const page = await context.newPage(); const video = page.video(); const started = Date.now(); let timer;
        try {
          if (scenario.writes) assertWriteTarget(baseURL, params.allowWrites);
          result.assertions = await Promise.race([scenario.run(page, params, conf), new Promise((_, reject) => { timer = setTimeout(() => reject(new Error('场景超时')), scenario.id === 'T23' ? 420000 : scenario.id === 'T26' ? 360000 : scenario.id === 'T3' ? 180000 : 90000); })]);
          assert.equal(blocked.length, 0, '场景触发未授权写请求：' + JSON.stringify(blocked)); result.status = 'PASS';
        } catch (error) { result.status = error instanceof BlockedError ? 'BLOCKED' : 'FAIL'; result.error = cleanError(error, [account.password, process.env.SLIME_CLIENT_APP_TOKEN, process.env.SLIME_SECONDARY_CLOUD_TOKEN]); result.errorStack = cleanError(error.stack || error, [account.password, process.env.SLIME_CLIENT_APP_TOKEN, process.env.SLIME_SECONDARY_CLOUD_TOKEN]); }
        finally {
          clearTimeout(timer); result.durationMs = Date.now() - started; result.blockedWrites = blocked;
          if (!page.isClosed()) {
            try { await page.screenshot({ path: path.join(directory, 'result.png'), fullPage: true }); result.screenshot = path.join(directory, 'result.png'); } catch {}
            try { await fs.writeFile(path.join(directory, 'page-text.txt'), cleanError(await page.locator('body').innerText(), [account.password, process.env.SLIME_CLIENT_APP_TOKEN, process.env.SLIME_SECONDARY_CLOUD_TOKEN])); } catch {}
          }
          await context.close();
          if (recording && video) { const file = path.join(directory, '.segment.webm'); await video.saveAs(file); await video.delete(); const chapter = await recording.add(file, { account: account.username, id: scenario.id, title: scenario.title, status: result.status, outputDir: directory }); Object.assign(result, { video: chapter.video, videoStartSeconds: chapter.videoStartSeconds, videoEndSeconds: chapter.videoEndSeconds }); }
        }
      }
      await fs.writeFile(path.join(directory, 'result.json'), JSON.stringify(result, null, 2)); results.push(result);
      console.log(result.id + ' ' + result.status + ' ' + result.title + (result.error ? '：' + result.error : ''));
    }
  } finally { await browser.close(); }
  let recorded;
  if (recording) { try { recorded = await recording.finish(); } catch (error) { recorded = { status: 'FAIL', error: cleanError(error) }; } }
  const summary = await writeResults(outputDir, results, selected, { baseURL, account: account.username, totalSourceCases: 30, selectedCases: selected.length, recording: recorded, syntheticFixtures: fixtures.synthetic === true });
  if (recorded?.status === 'FAIL') { summary.status = 'FAIL'; await fs.writeFile(path.join(outputDir, 'suite.json'), JSON.stringify(summary, null, 2)); }
  console.log('结果：' + path.join(outputDir, 'index.html'));
  if (summary.status !== 'PASS') process.exitCode = 1;
  return summary;
}
if (require.main === module) main().catch(error => { console.error(cleanError(error, [process.env.LOGIN_PASSWORD, process.env.SLIME_CLIENT_APP_TOKEN, process.env.SLIME_SECONDARY_CLOUD_TOKEN])); process.exitCode = 1; });
module.exports = { main, allowedRequest, selectCases, cleanError };
