const assert = require('node:assert/strict');
async function verifyJobTable(page, data) {
  if (data?.total === 0 && data.list == null) data.list = [];
  assert.ok(Array.isArray(data?.list), '接口未返回作业列表');
  assert.ok(Number.isFinite(data.total) && data.total >= data.list.length, '作业总数异常');
  if (data.list.length) {
    for (const row of data.list) await page.getByRole('cell', { name: row.uid, exact: true }).waitFor({ state: 'visible' });
  } else {
    await page.getByText('No data', { exact: true }).waitFor({ state: 'visible' });
  }
  assert.equal(await page.locator('tbody tr.arco-table-tr').filter({ hasNot: page.getByText('No data', { exact: true }) }).count(), data.list.length, '页面行数与接口不一致');
  const total = page.locator('.arco-pagination-total-text');
  if (data.total > 0 || await total.count()) {
    const totalText = await total.innerText();
    assert.equal(Number(totalText.match(/\d+/)?.[0]), data.total, '页面总数与接口不一致');
  }
  return { total: data.total, rows: data.list.length, uids: data.list.map(row => row.uid) };
}
module.exports = { verifyJobTable };
