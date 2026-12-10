const fs = require('node:fs/promises');
const path = require('node:path');
const { BlockedError } = require('./slime-algae-assertions.cjs');

// Keep all independent surfaces observable even when an earlier deployed label is wrong.
async function runSubchecks(params, checks, page) {
  if (!checks.length || new Set(checks.map(check => check.id)).size !== checks.length) throw new Error('子检查必须非空且编号唯一');
  const results = [];
  for (const check of checks) {
    if (!/^[a-zA-Z0-9-]+$/.test(check.id)) throw new Error('非法子检查编号');
    const outputDir = path.join(params.outputDir, check.id); await fs.mkdir(outputDir, { recursive: true });
    const result = { id: check.id, status: 'PASS' };
    try { result.assertions = await check.run(outputDir); }
    catch (error) {
      result.status = error instanceof BlockedError ? 'BLOCKED' : 'FAIL';
      result.error = params.redactError ? params.redactError(error) : String(error.message || error).replace(/Bearer\s+\S+/gi, 'Bearer [REDACTED]');
    }
    if (page && !page.isClosed()) {
      try { await page.screenshot({ path: path.join(outputDir, 'result.png'), fullPage: true }); } catch {}
      try { await fs.writeFile(path.join(outputDir, 'page-text.txt'), params.redactError ? params.redactError(await page.locator('body').innerText()) : await page.locator('body').innerText()); } catch {}
    }
    await fs.writeFile(path.join(outputDir, 'result.json'), JSON.stringify(result, null, 2));
    results.push(result);
    await fs.writeFile(path.join(params.outputDir, 'subchecks.json'), JSON.stringify(results, null, 2));
  }
  const failed = results.filter(result => result.status !== 'PASS');
  if (failed.length) {
    const message = failed.map(result => result.id + ' ' + result.status + ': ' + result.error).join('\n');
    throw results.some(result => result.status === 'FAIL') ? new Error(message) : new BlockedError(message);
  }
  return results;
}
module.exports = { runSubchecks };
