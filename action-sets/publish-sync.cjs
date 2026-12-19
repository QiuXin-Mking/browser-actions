const assert = require('node:assert/strict');
const { openInspectionByUid } = require('../steps/inspection/index.cjs');
const { openCleaningReport } = require('../steps/cleaning/index.cjs');
const { editOverview, saveOverview } = require('../steps/summary/index.cjs');
const { auditReport, publishReport } = require('../steps/publish/index.cjs');
const { assertRatio, ratioOf } = require('../assertions/overview.cjs');
const { authorize } = require('../lib/report.cjs');

// 双角色写场景仅供显式调用，不注册到单账号 CLI。
async function publishSync({ am, reader, target, change, before, audit = target.lines === 3, note = () => {} }) {
  assert.notEqual(am.context(), reader.context(), '必须隔离两个角色的会话');
  assert.notEqual(before, change.value, '清洗基线不能等于目标值');
  const clean = async expected => {
    await assertRatio(reader, target, { ...change, kind: 'clean', expected });
    await note('清洗端 · 实测 ' + (expected == null ? '空' : expected + '%'));
  };
  await note('打开检测和清洗报告，核对同一作业');
  await Promise.all([openInspectionByUid(am, target), openCleaningReport(reader, target)]);
  await authorize(am, target);
  const accounts = await Promise.all([am, reader].map(page =>
    page.evaluate(() => JSON.parse(localStorage.getItem('userInfo'))?.account)));
  assert.ok(accounts.every(Boolean) && accounts[0] !== accounts[1], '需要两个不同账号');
  await clean(before);
  await note('AM · 编辑检测概览并保存');
  await editOverview(am, target, change);
  await note('AM · 已输入 ' + change.value + '%，等待确认保存');
  await saveOverview(am, target, change);
  await note('AM · 已保存 ' + change.value + '%，尚未发布');
  if (audit) {
    await note('AM · 审核目标部位');
    await auditReport(am, target, change, note);
  }
  await note('发布前刷新清洗报告');
  await openCleaningReport(reader, target, { refresh: true });
  await clean(before);
  await assertRatio(am, target, { ...change, kind: 'inspection', expected: change.value });
  await note('AM · 点击发布完整报告');
  const source = await publishReport(am, target, note);
  assert.equal(ratioOf(source, change), change.value);
  await note('已发布，刷新清洗报告');
  await openCleaningReport(reader, target, { refresh: true });
  await clean(change.value);
  return { uid: target.uid, before, after: change.value };
}
module.exports = { publishSync };
