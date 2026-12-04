const { chromium } = require('playwright');
const { findBrowser } = require('./browser.cjs');
const fs = require('node:fs/promises');
const path = require('node:path');

async function runFlow(flow, { params, keepOpen = true, executablePath, outputDir, actionSet, recording } = {}) {
  if (process.platform !== 'linux') throw new Error('请在 WSL/Linux 运行；Windows 请双击 run.cmd');
  const directory = outputDir || path.join(__dirname, '..', 'test-results', new Date().toISOString().replace(/[:.]/g, '-'));
  await fs.mkdir(directory, { recursive: true });
  const browserPath = findBrowser(executablePath);
  if (!browserPath) throw new Error('没有可用浏览器，请通过 scripts/run.sh 安装运行组件');
  const browser = await chromium.launch({ headless: false, slowMo: 150, ...(browserPath ? { executablePath: browserPath } : {}) });
  let context;
  let page;
  let video;
  let state;
  let result;
  let failure;
  try {
    try {
      context = await browser.newContext({ baseURL: params.baseURL || 'http://192.168.2.102', viewport: { width: 1440, height: 900 }, recordVideo: { dir: directory, size: { width: 1440, height: 900 } } });
      page = await context.newPage();
      video = page.video();
      result = await flow(page, params);
      if (keepOpen) state = await context.storageState();
    } catch (error) {
      failure = error;
      const message = params?.password ? error.message.replaceAll(params.password, '[REDACTED]') : error.message;
      result = { url: page?.url(), error: message };
    } finally {
      if (page && !page.isClosed()) await page.screenshot({ path: path.join(directory, 'result.png'), fullPage: true }).catch(() => {});
      if (context) await context.close();
    }
    let chapter;
    if (video) {
      const file = path.join(directory, recording ? '.segment.webm' : 'run.webm');
      await video.saveAs(file);
      await video.delete();
      if (recording) chapter = await recording.add(file, { account: params.username, id: actionSet, title: actionSet, status: failure ? 'FAIL' : 'PASS', outputDir: directory });
    }
    const report = { status: failure ? 'FAIL' : 'PASS', actionSet, ...result, ...(chapter ? { video: chapter.video, videoStartSeconds: chapter.videoStartSeconds, videoEndSeconds: chapter.videoEndSeconds } : { video: path.join(directory, 'run.webm') }), screenshot: path.join(directory, 'result.png') };
    await fs.writeFile(path.join(directory, 'result.json'), JSON.stringify(report, null, 2) + '\n');
    console.log(JSON.stringify(report, null, 2));
    if (failure) throw new Error(result.error);
    if (keepOpen) {
      // 录像先落盘；登录态只保留在内存，另开窗口停留在最终页面。
      const reviewContext = await browser.newContext({ storageState: state, viewport: { width: 1440, height: 900 } });
      const reviewPage = await reviewContext.newPage();
      await reviewPage.goto(result.url);
      console.log('录像已保存。关闭浏览器窗口后脚本退出。');
      await new Promise(resolve => browser.once('disconnected', resolve));
    }
    return report;
  } finally {
    await browser.close();
  }
}
module.exports = { runFlow };
