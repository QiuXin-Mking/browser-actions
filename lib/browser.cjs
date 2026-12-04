const fs = require('node:fs');
const { chromium } = require('playwright');

function findBrowser(explicitPath) {
  if (explicitPath) {
    if (!fs.existsSync(explicitPath)) throw new Error('BROWSER_PATH 指定的浏览器不存在');
    return explicitPath;
  }
  const candidates = process.platform === 'win32' ? [
    'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
    'C:/Program Files/Microsoft/Edge/Application/msedge.exe',
    'C:/Program Files/Google/Chrome/Application/chrome.exe',
  ] : [];
  candidates.push(chromium.executablePath());
  return candidates.find(candidate => fs.existsSync(candidate));
}
module.exports = { findBrowser };
