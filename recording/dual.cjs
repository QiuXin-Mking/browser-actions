const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const { spawn, execFile } = require('node:child_process');
const { promisify } = require('node:util');
const { setTimeout: pause } = require('node:timers/promises');
const { chromium } = require('playwright');
const { openRole } = require('../steps/auth/index.cjs');

const font = '/usr/share/fonts/truetype/wqy/wqy-zenhei.ttc';
const filter = [
  'pad=2560:1112:0:0:color=0x10253b',
  'drawbox=x=1278:y=0:w=4:h=1024:color=0x10253b:t=fill',
  'drawtext=fontfile=' + font + ':fontsize=30:fontcolor=0x65e9ce:x=24:y=1050:expansion=none:textfile=title.txt',
  'drawtext=fontfile=' + font + ':fontsize=32:fontcolor=white:x=520:y=1050:reload=1:expansion=none:textfile=caption.txt',
  "drawtext=fontfile=/usr/share/fonts/truetype/dejavu/DejaVuSansMono.ttf:fontsize=30:fontcolor=0x65e9ce:x=2250:y=1050:text='%{pts\\:hms}'",
].join(',');

async function startCapture(dir) {
  const ff = spawn('ffmpeg', [
    '-hide_banner', '-loglevel', 'error', '-nostats', '-progress', 'pipe:1',
    '-f', 'x11grab', '-draw_mouse', '0', '-framerate', '20', '-video_size', '2560x1024',
    '-i', process.env.DISPLAY, '-vf', filter, '-an', '-c:v', 'libx264', '-threads', '4',
    '-preset', 'ultrafast', '-crf', '15', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', '-n', 'run.mp4',
  ], { cwd: dir, stdio: ['pipe', 'pipe', 'inherit'] });
  const done = new Promise(resolve => {
    ff.once('error', error => resolve({ error }));
    ff.once('close', code => resolve({ code }));
  });
  ff.stdin.on('error', () => {}); // 进程提前退出由 done 统一报告。
  let timer;
  try {
    await Promise.race([
      new Promise(resolve => ff.stdout.once('data', resolve)),
      done.then(({ error }) => { throw error || new Error('录制启动失败'); }),
      new Promise((_, reject) => { timer = setTimeout(() => reject(new Error('等待首帧超时')), 10000); }),
    ]);
  } catch (error) {
    ff.kill('SIGKILL');
    await done;
    throw error;
  } finally {
    clearTimeout(timer);
  }
  return async () => {
    const early = ff.exitCode !== null || ff.signalCode !== null;
    ff.stdin.end('q');
    const kill = setTimeout(() => ff.kill('SIGKILL'), 15000);
    const { code } = await done;
    clearTimeout(kill);
    assert.ok(!early && code === 0, '录制中断');
    await promisify(execFile)('ffmpeg', ['-v', 'error', '-xerror', '-i', 'run.mp4', '-f', 'null', '-'], { cwd: dir });
  };
}

// 调用方提供专用 Xvfb 桌面，两个独立 Chromium 窗口共享一条连续录制。
async function withDualRecording({ origin, users, outputDir, title, holdMs = 1000 }, run) {
  assert.ok(process.env.DISPLAY && users.am.account && users.reader.account && users.am.account !== users.reader.account,
    '需要独立桌面和两名不同用户');
  await fs.mkdir(outputDir, { recursive: true });
  const dir = await fs.mkdtemp(path.join(outputDir, 'dual-'));
  const apps = [], events = [];
  let stop, started, result, failure;
  async function open(user, left) {
    const app = await chromium.launch({ headless: false, executablePath: process.env.BROWSER_PATH || undefined,
      args: ['--window-position=' + left + ',0', '--window-size=1280,1024', '--disable-features=Translate'] });
    apps.push(app);
    const page = await openRole(app, { origin, user, viewport: null });
    await page.addInitScript(() => {
      document.addEventListener('pointerdown', event => {
        const ring = document.createElement('span');
        ring.style.cssText = 'position:fixed;pointer-events:none;z-index:2147483647;border:4px solid #ed7200;' +
          'width:38px;height:38px;border-radius:50%;left:' + (event.clientX - 21) + 'px;top:' + (event.clientY - 21) + 'px';
        document.body.append(ring);
        ring.animate([{ transform: 'scale(.6)' }, { transform: 'scale(1.8)', opacity: 0 }],
          { duration: 680 }).onfinish = () => ring.remove();
      }, true);
    });
    const cdp = await page.context().newCDPSession(page);
    const { windowId } = await cdp.send('Browser.getWindowForTarget');
    await cdp.send('Browser.setWindowBounds', { windowId, bounds: { left, top: 0, width: 1280, height: 1024 } });
    await cdp.detach();
    return page;
  }
  async function note(text) {
    await fs.writeFile(path.join(dir, 'caption.tmp'), text);
    await fs.rename(path.join(dir, 'caption.tmp'), path.join(dir, 'caption.txt'));
    events.push({ ms: Math.round(performance.now() - started), text });
    await pause(holdMs);
  }
  try {
    const am = await open(users.am, 0);
    const reader = await open(users.reader, 1280);
    await fs.writeFile(path.join(dir, 'title.txt'), title);
    await fs.writeFile(path.join(dir, 'caption.txt'), '准备核对');
    started = performance.now();
    stop = await startCapture(dir);
    result = await run({ am, reader, note });
  } catch (error) {
    failure = error;
    if (stop) await note('未通过 · 操作或核对失败').catch(() => {});
  } finally {
    try {
      if (stop) await stop();
    } catch (error) {
      failure ??= error;
    } finally {
      await Promise.allSettled(apps.map(app => app.close()));
    }
    await fs.writeFile(path.join(dir, 'events.json'), JSON.stringify({ title, completed: !failure, events }, null, 2));
  }
  if (failure) {
    failure.evidenceDir = dir;
    throw failure;
  }
  return { result, dir, video: path.join(dir, 'run.mp4') };
}

module.exports = { withDualRecording };
