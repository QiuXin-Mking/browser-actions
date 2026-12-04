const { highFrequency74 } = require('./high-frequency-74.cjs');
const { inspectionReport } = require('./inspection-report.cjs');
const { loginOnly } = require('./login-only.cjs');

const actionSets = {
  'high-frequency-74': { description: '74 高频只读验收 10 场景（含 PDF 与员工 App 查阅接口）', suite: highFrequency74, defaultBaseURL: 'http://192.168.2.74', fixtures: { vesselName: 'BASIC PEACE', imo: '1083437', customerName: 'luna-test1' } },
  'login-only': { description: '登录并核对页面账号', run: loginOnly },
  'inspection-report': { description: '登录 → 搜索作业 → 打开检测报告', run: inspectionReport },
};
module.exports = { actionSets };
