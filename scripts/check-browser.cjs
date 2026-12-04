const { findBrowser } = require('../lib/browser.cjs');
try { process.exitCode = findBrowser(process.env.BROWSER_PATH) ? 0 : 1; }
catch (error) { console.error(error.message); process.exitCode = 2; }
