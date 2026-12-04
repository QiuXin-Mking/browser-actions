const fs = require('node:fs');
const { chromium } = require('playwright');

function findBrowser(explicitPath) {
  if (explicitPath) {
    if (!fs.existsSync(explicitPath)) throw new Error('BROWSER_PATH 指定的浏览器不存在');
    return explicitPath;
  }
  const bundled = chromium.executablePath();
  return fs.existsSync(bundled) ? bundled : undefined;
}
module.exports = { findBrowser };
