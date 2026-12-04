const { login } = require('../steps/login.cjs');
const { searchJob } = require('../steps/search-job.cjs');
const { openInspectionReport } = require('../steps/open-inspection-report.cjs');

// 流程只负责组合步骤，共用 page 就会共用当前登录态与页面。
async function inspectionReport(page, { username, password, uid = 'QX01' }) {
  const identity = await login(page, { username, password });
  const job = await searchJob(page, { uid });
  const report = await openInspectionReport(page, { job });
  return { ...identity, ...job, ...report };
}
module.exports = { inspectionReport };
