const assert = require('node:assert/strict');
const { captureJson } = require('../lib/api.cjs');
async function searchVessel(page, { imo, name }) {
  const menu = page.getByTitle('船舶库', { exact: true });
  if (!await menu.isVisible()) await page.getByTitle('调度配置中心', { exact: true }).click();
  await menu.click();
  await page.waitForURL('**/vessels/vessels-database');
  const input = page.getByPlaceholder('Please enter the IMO', { exact: true });
  await input.waitFor();
  const pending = captureJson(page, r => { const u = new URL(r.url()); return u.pathname === '/api/cloud/v1/user/vessel' && u.search.includes(String(imo)); }, '船舶查询');
  const [data] = await Promise.all([pending, (async () => { await input.fill(String(imo)); await input.press('Enter'); })()]);
  assert.equal(data.total, 1, 'IMO 应唯一匹配一艘船舶');
  assert.equal(data.vesselList.length, 1, '船舶返回数量异常');
  const vessel = data.vesselList[0];
  assert.equal(String(vessel.imo), String(imo));
  assert.equal(vessel.vesselName, name, '船名与测试样本不一致');
  await page.getByRole('cell', { name, exact: true }).waitFor();
  await page.getByRole('cell', { name: String(vessel.length), exact: true }).waitFor();
  await page.getByRole('cell', { name: String(vessel.beam), exact: true }).waitFor();
  return { imo, name, length: vessel.length, beam: vessel.beam, total: data.total };
}
module.exports = { searchVessel };
