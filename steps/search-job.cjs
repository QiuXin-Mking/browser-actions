const assert = require('node:assert/strict');
const { captureJson } = require('../lib/api.cjs');

async function searchJob(page, { uid }) {
  await page.getByTitle('作业设置', { exact: true }).click();
  await page.waitForURL(url => url.pathname === '/operations/ops-settings' && !url.search);
  const input = page.getByPlaceholder('Please enter UID / MobiNo', { exact: true });
  const pending = captureJson(page, response => {
    const url = new URL(response.url());
    return response.request().method() === 'GET' &&
      url.pathname === '/api/cloud/v1/app/backend/mobilization' &&
      [...url.searchParams.values()].some(value => value.includes(uid));
  }, '搜索作业');
  const [data] = await Promise.all([
    pending,
    (async () => { await input.fill(uid); await input.press('Enter'); })(),
  ]);
  assert.ok(Array.isArray(data?.list), '搜索接口未返回作业列表');
  assert.equal(data.total, 1, '预期搜索到唯一一条作业');
  assert.equal(data.list.length, 1, '搜索返回的作业数量异常');
  const job = data.list[0];
  assert.equal(job.uid, uid, '搜索结果 UID 不一致');
  const row = page.getByRole('row').filter({ has: page.getByRole('cell', { name: uid, exact: true }) });
  await row.waitFor({ state: 'visible', timeout: 20000 });
  assert.equal(await row.count(), 1, '页面应只显示一条匹配作业');
  const vesselName = await row.getByRole('cell').nth(1).innerText();
  console.log('搜索成功：' + uid + '，' + vesselName);
  return { id: job.id, uid: job.uid, vesselName, searchTotal: data.total };
}
module.exports = { searchJob };
