const { createRunVideo, videoPlayer, chapterButton, seekScript } = require('./run-video.cjs');
const { isReadOnlyRequest } = require('./read-only-policy.cjs');
const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const { findBrowser } = require('./browser.cjs');

function summarizeCases(results, expected) {
  const passed = results.filter(result => result.status === 'PASS').length;
  const failed = results.filter(result => result.status === 'FAIL').length;
  const skipped = results.filter(result => result.status === 'SKIP').length;
  return { status: results.length === expected && passed === expected ? 'PASS' : 'FAIL', expected, executed: passed + failed, passed, failed, skipped };
}
function cleanError(error, password) {
  return String(error?.message || error).replaceAll(password, '[REDACTED]').replace(/Bearer\s+[^\s]+/gi, 'Bearer [REDACTED]').replace(/([?&](?:token|signature|x-oss-signature)=)[^&\s]+/gi, '$1[REDACTED]');
}
function escapeHTML(value) { return String(value ?? '').replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char])); }
async function writeOverview(directory, summary) {
  const cards = summary.results.map(result => {
    const relative = path.relative(directory, result.outputDir).split(path.sep).join('/');
    return '<section><h2>' + escapeHTML(result.id + ' ' + result.title) + '</h2><p class="' + result.status + '">' + result.status + ' · ' + result.durationMs + ' ms</p>' + (result.error ? '<pre>' + escapeHTML(result.error) + '</pre>' : '<pre>' + escapeHTML(JSON.stringify(result.assertions, null, 2)) + '</pre>') + chapterButton(result) + (result.screenshot ? '<p><a href="' + relative + '/result.png">截图</a> · <a href="' + relative + '/result.json">结果</a></p>' : '') + '</section>';
  }).join('');
  await fs.writeFile(path.join(directory, 'index.html'), '<!doctype html><html lang="zh-CN"><meta charset="utf-8"><title>74 高频测试结果</title><style>body{max-width:1100px;margin:32px auto;padding:0 20px;font-family:system-ui;background:#f5f7fa;color:#17212d}section{padding:20px;background:white;margin:20px 0;border-radius:12px}video{max-width:100%;width:800px}pre{white-space:pre-wrap;word-break:break-word}.PASS{color:#087c4d}.FAIL{color:#bc2f2f}.SKIP{color:#876100}a{color:#0873bd}</style><h1>74 高频测试结果</h1><p>' + escapeHTML(summary.account) + ' · ' + escapeHTML(summary.baseURL) + '</p><p>' + summary.passed + '/' + summary.expected + ' 通过，失败 ' + summary.failed + '，未执行 ' + summary.skipped + '</p><p>App 场景验证真实员工 App 查阅接口；不代表原生 App 界面验收。</p>' + videoPlayer(directory, summary.results.find(result => result.video)?.video) + cards + seekScript + '</html>');
}
async function runSuite(suite, { params, outputDir, executablePath, actionSet, recording }) {
  assert.equal(process.platform, 'linux', '请在 WSL/Linux 运行');
  assert.ok(suite.cases.length && suite.cases[0].setup, '第一个场景必须负责一次登录');
  assert.equal(new Set(suite.cases.map(item => item.id)).size, suite.cases.length, '场景编号重复');
  const ownRecording = !recording;
  recording ||= createRunVideo(outputDir);
  await recording.checkTools();
  const browser = await chromium.launch({ executablePath: findBrowser(executablePath), headless: false, slowMo: 120 });
  let authState;
  const results = [];
  try {
    for (const scenario of suite.cases) {
      const directory = path.join(outputDir, scenario.id.toLowerCase());
      await fs.mkdir(directory, { recursive: true });
      if (!scenario.setup && !authState) {
        const result = { id: scenario.id, title: scenario.title, status: 'SKIP', error: '登录场景未通过', outputDir: directory, durationMs: 0 };
        results.push(result);
        await fs.writeFile(path.join(directory, 'result.json'), JSON.stringify(result, null, 2));
        continue;
      }
      const started = Date.now();
      const context = await browser.newContext({ baseURL: params.baseURL, viewport: { width: 1440, height: 1000 }, ...(authState ? { storageState: authState } : {}), recordVideo: { dir: directory, size: { width: 1440, height: 1000 } } });
      const blocked = [];
      const requests = [];
      await context.route('**/api/**', async route => {
        const request = route.request();
        const url = new URL(request.url());
        if (isReadOnlyRequest(request.method(), request.url())) return route.continue();
        blocked.push({ method: request.method(), path: url.pathname });
        return route.abort('blockedbyclient');
      });
      context.on('response', response => { const url = new URL(response.url()); if (url.pathname.startsWith('/api/')) requests.push({ method: response.request().method(), path: url.pathname, http: response.status() }); });
      const page = await context.newPage();
      const video = page.video();
      const result = { id: scenario.id, title: scenario.title, status: 'FAIL', outputDir: directory };
      let timer;
      try {
        const execute = async () => {
          if (!scenario.setup) {
            await page.goto('/operations/ops-settings');
            await page.getByText(params.username, { exact: true }).first().waitFor();
          }
          return scenario.run(page, { ...params, outputDir: directory });
        };
        result.assertions = await Promise.race([execute(), new Promise((_, reject) => { timer = setTimeout(() => reject(new Error('场景超时')), scenario.timeoutMs || 60000); })]);
        assert.equal(blocked.length, 0, '场景尝试修改 74 数据：' + JSON.stringify(blocked));
        if (scenario.setup) authState = await context.storageState();
        result.status = 'PASS';
      } catch (error) {
        result.error = cleanError(error, params.password);
      } finally {
        clearTimeout(timer);
        result.durationMs = Date.now() - started;
        result.requests = requests;
        result.blockedWrites = blocked;
        result.url = page.url();
        if (!page.isClosed()) {
          try { await page.screenshot({ path: path.join(directory, 'result.png') }); result.screenshot = path.join(directory, 'result.png'); } catch {}
        }
        await context.close();
        const file = path.join(directory, '.segment.webm');
        await video.saveAs(file);
        await video.delete();
        const chapter = await recording.add(file, { account: params.username, id: result.id, title: result.title, status: result.status, outputDir: directory });
        Object.assign(result, { video: chapter.video, videoStartSeconds: chapter.videoStartSeconds, videoEndSeconds: chapter.videoEndSeconds });
      }
      results.push(result);
      await fs.writeFile(path.join(directory, 'result.json'), JSON.stringify(result, null, 2) + '\n');
      console.log(scenario.id + ' ' + result.status + ' ' + scenario.title + (result.error ? '：' + result.error : ''));
    }
  } finally {
    await browser.close();
  }
  const summary = { ...summarizeCases(results, suite.cases.length), title: suite.title, actionSet, account: params.username, baseURL: params.baseURL, uid: params.uid, results };
  if (ownRecording) summary.recording = await recording.finish();
  await fs.writeFile(path.join(outputDir, 'suite.json'), JSON.stringify(summary, null, 2) + '\n');
  await writeOverview(outputDir, summary);
  console.log('场景汇总：' + summary.passed + '/' + summary.expected + ' 通过；' + path.join(outputDir, 'index.html'));
  if (summary.status !== 'PASS') throw new Error('10 场景未全部通过，结果：' + path.join(outputDir, 'suite.json'));
  return summary;
}
module.exports = { runSuite, summarizeCases };
