const { inspectionReport } = require('./inspection-report.cjs');
const { loginOnly } = require('./login-only.cjs');

const actionSets = {
  'login-only': { description: '登录并核对页面账号', run: loginOnly },
  'inspection-report': { description: '登录 → 搜索作业 → 打开检测报告', run: inspectionReport },
};
module.exports = { actionSets };
