const { captureJson } = require('../lib/api.cjs');
const { verifyJobTable } = require('../lib/job-table.cjs');
async function openJobList(page) {
  await page.getByTitle('作业设置', { exact: true }).click();
  await page.waitForURL(url => url.pathname === '/operations/ops-settings' && !url.search);
  await page.getByPlaceholder('Please enter UID / MobiNo', { exact: true }).waitFor();
  const pending = captureJson(page, r => new URL(r.url()).pathname === '/api/cloud/v1/app/backend/mobilization', '作业列表');
  const [data] = await Promise.all([pending, page.getByRole('button', { name: 'Reset', exact: true }).click()]);
  await verifyJobTable(page, data);
  return data;
}
module.exports = { openJobList };
