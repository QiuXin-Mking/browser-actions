const { captureJson } = require('../lib/api.cjs');
const { verifyJobTable } = require('../lib/job-table.cjs');
async function filterJobs(page, { field = 'uid', value }) {
  const placeholders = { uid: 'Please enter UID / MobiNo', vessel: 'Please enter Ship Name', imo: 'Please enter IMO number' };
  if (!placeholders[field]) throw new Error('不支持的作业筛选字段：' + field);
  const pending = captureJson(page, r => {
    const url = new URL(r.url());
    return url.pathname === '/api/cloud/v1/app/backend/mobilization' && [...url.searchParams.values()].some(v => v.includes(value));
  }, '作业查询');
  const input = page.getByPlaceholder(placeholders[field], { exact: true });
  const [data] = await Promise.all([pending, (async () => { await input.fill(value); await input.press('Enter'); })()]);
  await verifyJobTable(page, data);
  return data;
}
module.exports = { filterJobs };
