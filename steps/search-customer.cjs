const assert = require('node:assert/strict');
const { captureJson } = require('../lib/api.cjs');
async function searchCustomer(page, { name }) {
  const menu = page.getByTitle('客户配置', { exact: true });
  if (!await menu.isVisible()) await page.getByTitle('AM配置中心', { exact: true }).click();
  await menu.click();
  await page.waitForURL('**/am-config/fleet');
  const input = page.getByPlaceholder('支持客户英文名模糊检索', { exact: true });
  await input.waitFor();
  const pending = captureJson(page, r => { const u = new URL(r.url()); return u.pathname === '/api/cloud/v1/app/backend/fleet' && u.search.includes(encodeURIComponent(name)); }, '客户查询');
  const [data] = await Promise.all([pending, (async () => { await input.fill(name); await input.press('Enter'); })()]);
  assert.ok(data.list?.length > 0, '客户查询没有命中测试样本');
  assert.ok(data.list.every(row => row.enName.includes(name)), '客户名称筛选不一致');
  for (const row of data.list) await page.getByRole('row').filter({ has: page.getByRole('cell', { name: String(row.id), exact: true }) }).getByRole('cell', { name: row.enName, exact: true }).last().waitFor();
  return { keyword: name, total: data.total, names: data.list.map(row => row.enName) };
}
module.exports = { searchCustomer };
