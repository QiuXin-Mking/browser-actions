const assert = require('node:assert/strict');
const { captureJson } = require('../lib/api.cjs');
const { verifyJobTable } = require('../lib/job-table.cjs');
const { login } = require('../steps/login.cjs');
const { openJobList } = require('../steps/open-job-list.cjs');
const { filterJobs } = require('../steps/filter-jobs.cjs');
const { changeJobPage } = require('../steps/change-job-page.cjs');
const { filterJobStatus } = require('../steps/filter-job-status.cjs');
const { searchJob } = require('../steps/search-job.cjs');
const { searchCustomer } = require('../steps/search-customer.cjs');
const { searchVessel } = require('../steps/search-vessel.cjs');
const { openInspectionReport } = require('../steps/open-inspection-report.cjs');
const { browsePhotoLibrary } = require('../steps/browse-photo-library.cjs');
const { previewPdf } = require('../steps/preview-pdf.cjs');
const { readAppJob } = require('../steps/read-app-job.cjs');

async function reportTarget(page, params) {
  await openJobList(page);
  const job = await searchJob(page, { uid: params.uid });
  await openInspectionReport(page, { job });
  return { ...job, outputDir: params.outputDir };
}
const highFrequency74 = {
  title: '74 高频只读验收',
  cases: [
    { id: 'S01', title: '登录、权限菜单与初始作业列表', setup: true, async run(page, params) {
      const pending = captureJson(page, r => new URL(r.url()).pathname === '/api/cloud/v1/app/backend/mobilization', '登录后列表');
      const identity = await login(page, params);
      const data = await pending;
      const table = await verifyJobTable(page, data);
      assert.ok(table.rows > 0, '登录后作业列表为空');
      await page.getByTitle('作业设置', { exact: true }).waitFor();
      await page.getByTitle('AM配置中心', { exact: true }).waitFor();
      return { ...identity, ...table };
    } },
    { id: 'S02', title: '按 UID 搜索并核对唯一作业', async run(page, params) {
      await openJobList(page);
      const job = await searchJob(page, { uid: params.uid });
      assert.equal(job.vesselName, params.vesselName);
      return job;
    } },
    { id: 'S03', title: '不存在的 UID 空列表与重置恢复', async run(page) {
      const initial = await openJobList(page);
      const empty = await filterJobs(page, { field: 'uid', value: 'ZZZZ' });
      assert.equal(empty.total, 0, '负例 UID 已存在，需要更新测试样本');
      assert.equal(empty.list.length, 0);
      const restored = await openJobList(page);
      assert.equal(restored.total, initial.total, '重置后列表总数未恢复');
      assert.equal(await page.getByPlaceholder('Please enter UID / MobiNo').inputValue(), '');
      return { negativeUID: 'ZZZZ', emptyRows: 0, restoredTotal: restored.total };
    } },
    { id: 'S04', title: '作业分页与检测中状态筛选', async run(page) {
      const first = await openJobList(page);
      assert.ok(first.total > first.list.length, '缺少第二页测试数据');
      const second = await changeJobPage(page, { number: 2 });
      assert.equal(second.total, first.total);
      assert.ok(second.list.every(row => !first.list.some(previous => previous.uid === row.uid)), '翻页结果重复第一页');
      await openJobList(page);
      const filtered = await filterJobStatus(page);
      return { total: first.total, firstPage: first.list.map(row => row.uid), secondPage: second.list.map(row => row.uid), inspectionTotal: filtered.total, statuses: [...new Set(filtered.list.map(row => row.status))] };
    } },
    { id: 'S05', title: '客户配置按英文名查阅', async run(page, params) {
      return searchCustomer(page, { name: params.customerName });
    } },
    { id: 'S06', title: '船舶库按 IMO 查询并核对船舶尺寸', async run(page, params) {
      return searchVessel(page, { imo: params.imo, name: params.vesselName });
    } },
    { id: 'S07', title: '检测报告节点及浏览器刷新回读', async run(page, params) {
      const job = await reportTarget(page, params);
      const pending = captureJson(page, r => { const u = new URL(r.url()); return u.pathname === '/api/cloud/v1/app/backend/inspection-report' && u.searchParams.get('mobi_id') === String(job.id); }, '刷新检测报告');
      const [data] = await Promise.all([pending, page.reload({ waitUntil: 'domcontentloaded' })]);
      assert.ok(data.reports?.length > 0, '刷新后报告为空');
      await page.getByText('Fouling overview', { exact: true }).waitFor();
      await page.getByText('Paint overview', { exact: true }).waitFor();
      await page.getByText(job.uid, { exact: true }).waitFor();
      return { uid: job.uid, reports: data.reports.length, refreshed: true };
    } },
    { id: 'S08', title: '照片库加载、图片解码与取消关闭', async run(page, params) {
      const job = await reportTarget(page, params);
      return browsePhotoLibrary(page, { job });
    } },
    { id: 'S09', title: 'PDF 真实模板预览与视图切换', timeoutMs: 90000, async run(page, params) {
      const job = await reportTarget(page, params);
      return previewPdf(page, { job });
    } },
    { id: 'S10', title: '员工 App 作业列表到详情查阅接口', async run(page, params) {
      const job = await reportTarget(page, params);
      return readAppJob(page, { job });
    } },
  ],
};
module.exports = { highFrequency74 };
