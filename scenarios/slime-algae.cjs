const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const crypto = require('node:crypto');
const { readAppJob } = require('../steps/read-app-job.cjs');
const A = require('../lib/slime-algae-assertions.cjs');
const B = require('../lib/slime-algae-browser.cjs');
const { runSubchecks } = require('../lib/slime-algae-subchecks.cjs');
const titles = ['同时出现求和', '单一类别', '向下取整与四条上限', 'Algae 按微观评级', '节油量化', '新报告下拉一个选项', '新录入 type4', '编辑合并一行', '未修改确认保留原值', '修改合并行转换 type4', '只改其它行不折叠', '历史展示分开', '历史评级不变', '历史下拉两个选项', '历史 Algae 可保存', '历史不生成展示投影', '新清洗继承', '历史清洗继承', '新旧预览继承', '历史重建不翻转', '客户 App 新报告接口', '客户 App 历史接口', '照片单张及打包文件名', '照片悬停原始明细', '已发布 PDF 字节不变', '新旧 PDF 模板重新渲染', '发布审核驳回重发回归', '报告与云 App 语义一致', 'MySQL 与 AI 零变更', '历史纯文本不改写'];
const defaults = { T1: 'newMixed', T2: 'newSlime', T3: 'newCrowded', T4: 'newAlgae', T5: 'newAlgae', T6: 'newMixed', T7: 'newInsert', T8: 'newMixed', T9: 'newMixed', T10: 'newEdit', T11: 'newOtherEdit', T12: 'historical', T13: 'historical', T14: 'historical', T15: 'historicalEdit', T16: 'historical', T17: 'newClean', T18: 'historicalClean', T19: 'newPreview', T20: 'historicalRebuild', T21: 'newPublished', T22: 'historicalPublished', T23: 'newPhoto', T24: 'newPhoto', T25: 'historicalPublished', T26: 'newMixed', T27: 'lifecycle', T28: 'newPublished', T30: 'historicalText' };
const writeCases = new Set(['T7', 'T9', 'T10', 'T11', 'T15', 'T17', 'T18', 'T19', 'T20', 'T23', 'T27']);
function configFor(fixtures, id) {
  const options = fixtures.cases?.[id] || {};
  const name = options.target || defaults[id];
  return { ...options, targetName: name, target: fixtures.targets?.[name] };
}
function sample(group, expected) {
  A.requireFixture(Array.isArray(expected), '需要 fixture.rawItems 精确声明原始样本');
  try { A.assertPairs(group.items || [], expected); } catch (error) { throw new A.BlockedError('样本不满足前置条件：' + error.message); }
}
function expectedMerged(target, group) {
  sample(group, target.rawItems);
  A.requireFixture(target.displayItems?.length, '需要 fixture.displayItems 独立期望');
  A.assertMerged(group, target.displayItems);
}
async function opened(page, params, conf, options) {
  const result = await B.openTarget(page, conf.target, params.outputDir, options);
  params.currentJobId = String(result.job.id); params.currentJobUid = result.job.uid;
  return result;
}
function requireNew(report, target) { assert.equal(A.flagOf(report, target.kind), true, '新报告没有合并标志'); }
function requireMixed(target) { A.requireFixture(target.rawItems?.some(x => A.code(x.type) === 4) && target.rawItems.some(x => A.code(x.type) === 5), '需同时有 Slime 与 Algae 的样本'); }
async function checkNew(page, params, conf) { const o = await opened(page, params, conf); requireNew(o.report, o.target); expectedMerged(o.target, o.group); return o; }
function displayRows(target) {
  return target.displayItems.map(item => ({ label: A.code(item.type) === 4 ? 'Slime/Algae' : A.requireFixture(target.names?.[A.code(item.type)], '需为其它物种配置 names'), percent: Math.floor((item.ratio + 1e-6) * 100) }));
}
async function historical(page, params, conf) { const o = await opened(page, params, conf); A.assertHistorical(o.report, o.target); sample(o.group, o.target.rawItems); return o; }
function rawMarine(group) { return (group.items || []).filter(item => [4, 5].includes(A.code(item.type))); }
function payloadGroup(submitted, target) {
  const groups = submitted.cleaning_ratio; assert.ok(Array.isArray(groups));
  const match = groups.filter(group => String(group.vessel_part_id) === String(target.partId) && String(group.sub_vessel_part_id || '') === String(target.subId || ''));
  assert.equal(match.length, 1, '保存 payload 缺少/重复目标部位'); return match[0];
}
async function writeEdit(page, params, conf, mode) {
  A.assertWriteTarget(params.baseURL, params.allowWrites);
  const expectedAfter = mode === 'unchanged' ? undefined : A.requireItemsFixture(conf.afterItems, '写测试需在执行前配置 afterItems');
  if (mode === 'merged' || mode === 'insert') A.requireFixture(Number.isInteger(conf.expectedRating), '写测试需在执行前配置 expectedRating');
  const o = await opened(page, params, conf);
  if (mode === 'historical') A.assertHistorical(o.report, o.target); else { requireNew(o.report, o.target); if (mode !== 'insert') requireMixed(o.target); }
  sample(o.group, o.target.rawItems);
  const root = await B.beginEdit(page);
  if (mode === 'insert') {
    const group = B.rowGroup(root, o.target);
    await group.getByRole('button', { name: '为' + o.target.partLabel + '新增记录', exact: true }).click();
    const row = B.itemRows(group).last();
    await row.locator('.arco-select').click();
    const option = page.locator('.arco-select-popup:visible').getByText('Slime/Algae', { exact: true });
    assert.equal(await option.count(), 1, '新录入下拉缺少正斜杠Slime/Algae选项'); await option.click();
    await row.getByPlaceholder('请输入比例', { exact: true }).fill('15');
  } else if (mode !== 'unchanged') {
    const label = mode === 'other' ? 'Barnacles' : mode === 'historical' ? 'Algae' : 'Slime/Algae';
    const row = await B.editRow(root, o.target, label);
    await row.getByPlaceholder('请输入比例', { exact: true }).fill(String(conf.percent ?? 20));
  }
  const fresh = await B.confirmEdit(page, root, o, params, { expectWrite: mode !== 'unchanged' });
  const expected = mode === 'unchanged' ? o.target.rawItems : expectedAfter;
  A.assertPairs(fresh.group.items, expected, '保存回读不符');
  if (fresh.submitted) {
    A.assertPairs(payloadGroup(fresh.submitted, o.target).items, expected, '真实保存 payload 不符');
    await fs.writeFile(params.outputDir + '/submitted-summary.json', JSON.stringify(fresh.submitted, null, 2));
  }
  if (mode === 'unchanged' || mode === 'other') A.assertPairs(rawMarine(fresh.group), rawMarine(o.group), '未修改 4/5 被折叠');
  if (mode === 'unchanged') assert.equal(fresh.group.rating, o.group.rating);
  if (mode === 'merged' || mode === 'insert') {
    assert.equal(rawMarine(fresh.group).filter(x => A.code(x.type) === 5).length, 0);
    assert.equal(rawMarine(fresh.group).filter(x => A.code(x.type) === 4).length, 1);
    A.requireFixture(Number.isInteger(conf.expectedRating), '需独立配置保存后的 expectedRating');
    assert.equal(fresh.group.rating, conf.expectedRating);
  }
  await B.assertVisibleRows(page, { ...o, target: o.target }, conf.afterRows || (mode === 'unchanged' ? displayRows(o.target) : [{ label: mode === 'historical' ? 'Algae' : 'Slime/Algae', percent: conf.percent ?? (mode === 'insert' ? 15 : 20) }]));
  return { uid: o.job.uid, surface: 'UI + real request payload + API reload', databaseVerified: false, submitted: !!fresh.submitted, items: A.itemPairs(fresh.group.items) };
}
async function clientReport(page, params, conf) {
  const o = await opened(page, params, conf);
  const token = A.requireFixture(process.env.SLIME_CLIENT_APP_TOKEN, '客户 App 接口需 SLIME_CLIENT_APP_TOKEN（独立客户会话，不复用后台 token）');
  const response = await page.request.get('/api/client-app/v1/inspection_report?mobi_id=' + o.job.id, { headers: { Authorization: 'Bearer ' + token, CLIENT_APP_VERSION: '1.0.0', CLIENT_APP_OS_PLATFORM: '1' } });
  assert.equal(response.status(), 200); const payload = await response.json();
  assert.equal(payload.code, 0, '客户 App 鉴权/业务失败：' + (payload.message || payload.code));
  const reports = payload.data?.reports;
  assert.ok(Array.isArray(reports), 'CLIENT_APP 未返回报告数组');
  const matches = reports.filter(r => String(r.mobi_id || r.mobi?.id) === String(o.job.id));
  A.requireFixture(matches.length, 'CLIENT_APP 只返回已发布报告；当前样本未发布或不可见'); assert.equal(matches.length, 1);
  const report = matches[0]; const group = A.groupOf(report, o.target);
  if (conf.id === 'T21') { requireNew(report, o.target); expectedMerged(o.target, group); }
  else { A.assertHistorical(report, o.target); sample(group, o.target.rawItems); }
  await fs.writeFile(params.outputDir + '/client-app-report.json', JSON.stringify(report, null, 2));
  return { uid: o.job.uid, surface: 'CLIENT_APP API', nativeUI: false, flag: A.flagOf(report), items: A.itemPairs(group.items) };
}
async function inherited(page, params, conf, expected) {
  const o = await opened(page, params, conf);
  const parent = A.requireFixture(params.fixtures.targets?.[o.target.parent], '继承检查需配置 parent 检测样本引用');
  assert.equal(parent.uid, o.target.uid, '继承必须使用同一作业，不能拿两个无关 UID 比较');
  const data = await B.readJSON(page, B.endpoints.inspection + '?mobi_id=' + o.job.id);
  assert.equal(data.reports.length, 1); assert.equal(A.flagOf(data.reports[0]), expected);
  assert.equal(A.flagOf(o.report, o.target.kind), expected);
  if (expected) expectedMerged(o.target, o.group); else { A.assertHistorical(o.report, o.target); sample(o.group, o.target.rawItems); }
  return { uid: o.job.uid, kind: o.target.kind, inherited: expected, surface: 'existing report API', creationExecuted: false, pdfVerified: false };
}
async function createdClean(page, params, target, expected) {
  A.assertWriteTarget(params.baseURL, params.allowWrites);
  const snapshot = JSON.parse(process.env.SLIME_CLEAN_PRECONDITIONS || 'null');
  A.previewCreationEvidence(snapshot, target.uid, '清洗');
  await fs.writeFile(params.outputDir + '/clean-creation-preconditions.json', JSON.stringify(snapshot, null, 2));
  const o = await opened(page, params, { target }, { requireGroup: false });
  const parent = A.requireFixture(params.fixtures.targets[target.parent], '清洗创建需同UID检测父报告');
  assert.equal(parent.uid, target.uid);
  assert.equal(A.flagOf(o.report, 'clean'), expected, '真实新建清洗没有继承检测标志');
  assert.ok(o.report.test_result?.before && o.report.test_result?.after, '新建清洗缺少before/after容器');
  const source = await B.readJSON(page, B.endpoints.inspection + '?mobi_id=' + o.job.id);
  assert.equal(source.reports.length, 1); assert.equal(String(source.reports[0].mobi_id), String(o.job.id));
  assert.equal(A.flagOf(source.reports[0]), expected);
  const again = await B.readJSON(page, o.endpoint + '?mobi_id=' + o.job.id);
  assert.equal(again.reports.length, 1); assert.equal(String(again.reports[0].mobi_id), String(o.job.id));
  assert.equal(A.flagOf(again.reports[0], 'clean'), expected, '重复读取翻转清洗标志');
  await fs.writeFile(params.outputDir + '/clean-reloaded.json', JSON.stringify(again.reports[0], null, 2));
  return { uid: target.uid, inherited: expected, creationExecuted: true, creationSurface: 'fresh Mongo absence -> ordinary GET lazy-create', startCleaningActionExecuted: false, persistenceVerifiedByBrowser: false, reportStatus: o.report.manage_report?.status, contentVerifiedBy: expected ? 'T17 existing-projection' : 'T18 existing-projection', pdfVerified: false };
}
async function automaticSummary(page, params, target, conf) {
  const o = await opened(page, params, { target }); requireNew(o.report, target);
  assert.equal(A.code(o.report.inspection_config.auto_refresh_cleaning_ratio), true, '自动样本没有启用真实照片聚合');
  const canonical = items => A.itemPairs(items).sort((a, b) => a.type - b.type);
  A.assertPairs(canonical(o.group.items), canonical(target.rawItems));
  const cells = o.report.config?.['2']?.five_line?.[2]?.classfication?.filter(cell => cell.mobi_photo_id);
  A.requireFixture(cells?.length === 1 && String(cells[0].mobi_photo_id) === String(target.photoId) && !cells[0].calcium_deposit, '自动样本必须唯一指定照片且无额外钙沉积');
  A.assertPairs(canonical(cells[0].marine_organism.map(item => ({ type: item.type ?? 0, ratio: item.attributes.ratio }))), canonical(target.rawItems), '自动聚合真实照片输入不符');
  A.assertMerged(o.group, target.displayItems); // Overview intentionally retains all five merged species.
  const slot = o.report.config['2'].assessment_info_summary?.[2]?.marine_organism;
  assert.ok(slot?.length, '实际L3自动汇总为空');
  const actual = A.lineSummaryItems(slot);
  A.requireFixture(conf.expectedAutoSlot?.length === 4, '需四项独立自动slot期望');
  await fs.writeFile(params.outputDir + '/automatic-slot.json', JSON.stringify(actual, null, 2));
  A.assertPairs(actual, conf.expectedAutoSlot, '逐线自动汇总没有先合并再保留四项');
  return { uid: target.uid, autoFollow: true, overviewDisplayCount: o.group.display_items.length, automaticSlotCapVerified: true, slot: actual, aiModelExecuted: false, templateCoverageCase: 'T26 automatic-overview (LINE template cap not verified)' };
}
async function photoCard(page, params, conf) {
  const o = await opened(page, params, conf);
  params.currentPhotoId = String(o.target.photoId);
  A.requireFixture(o.target.photoId && o.target.photoTab, '照片用例需 photoId 与 photoTab');
  await page.getByRole('button', { name: '照片库', exact: true }).click();
  const modal = page.getByRole('dialog'); await modal.waitFor();
  await modal.getByText(o.target.photoTab, { exact: true }).click();
  await B.selectPhotoLine(modal, o.target);
  const card = modal.locator('[data-download-photo-id="' + o.target.photoId + '"]'); await card.waitFor();
  return { ...o, card, modal };
}
async function photoHoverRows(page, o) {
  const hoverTarget = o.card.locator('span[class*="ratingTagGroup"]');
  A.requireFixture(await hoverTarget.count(), '目标照片缺少可悬停AI原始评级，需真实4/5照片样本');
  await hoverTarget.hover();
  const popover = page.locator('.arco-popover:visible'); await popover.waitFor();
  for (const label of ['Slime', 'Algae']) await popover.getByText(label, { exact: true }).waitFor();
  return popover.locator('div[class*="ratingPopoverRow"]').evaluateAll(rows => rows.map(row => ({ label: row.querySelector('span')?.textContent?.trim(), amount: row.querySelector('span:last-child')?.textContent?.trim() })));
}
function zipEntries(buffer) {
  const entries = [];
  // Read only the ZIP central directory; image bytes need not be decompressed.
  let end = -1;
  for (let i = buffer.length - 22; i >= Math.max(0, buffer.length - 65557); i--) if (buffer.readUInt32LE(i) === 0x06054b50) { end = i; break; }
  assert.ok(end >= 0, '下载不是 ZIP');
  let offset = buffer.readUInt32LE(end + 16); const count = buffer.readUInt16LE(end + 10);
  assert.ok(count > 0 && count !== 65535, '空 ZIP / ZIP64 未支持');
  for (let i = 0; i < count; i++) {
    assert.equal(buffer.readUInt32LE(offset), 0x02014b50, 'ZIP 目录损坏');
    const length = buffer.readUInt16LE(offset + 28);
    entries.push(buffer.subarray(offset + 46, offset + 46 + length).toString('utf8'));
    offset += 46 + length + buffer.readUInt16LE(offset + 30) + buffer.readUInt16LE(offset + 32);
  }
  return entries;
}
async function fetchArtifact(page, url) {
  const response = await page.request.get(url); assert.equal(response.status(), 200, '附件下载失败');
  assert.ok(Number(response.headers()['content-length'] || 0) <= 100 * 1024 * 1024, '测试附件超过100MiB');
  const body = await response.body(); assert.ok(body.length > 0 && body.length <= 100 * 1024 * 1024, '附件为空或过大'); return body;
}
async function verifyExternalEvidence(params, conf) {
  const spec = A.requireFixture(conf.evidence, '需配置 evidence.before / after 两份独立数据库与 AI 原始证据');
  A.requireFixture(spec.before && spec.after && spec.before !== spec.after, '需要两份不同文件的部署前后证据');
  async function evidenceFile(file) {
    try { return JSON.parse(await fs.readFile(require('node:path').resolve(params.fixtureDir, file), 'utf8')); }
    catch (error) { if (error.code === 'ENOENT') throw new A.BlockedError('缺少独立外部基线文件：' + file); throw error; }
  }
  const before = await evidenceFile(spec.before);
  const after = await evidenceFile(spec.after);
  const environment = new URL(params.baseURL).hostname;
  for (const value of [before, after]) {
    assert.equal(value.environment, environment, '证据环境与本次目标不一致');
    assert.ok(Number.isFinite(Date.parse(value.capturedAt)), '证据缺采集时间');
    for (const table of ['enum_biofouling', 'mobilization_biofouling']) {
      for (const field of ['ddlSha256', 'rowsSha256']) assert.match(value.tables?.[table]?.[field] || '', /^[a-f0-9]{64}$/i, '缺少表结构/全量排序存量指纹');
    }
    assert.ok(Array.isArray(value.aiLabels) && value.aiLabels.some(x => x.class_id === 4 && x.name === 'Slime') && value.aiLabels.some(x => x.class_id === 5 && x.name === 'Algae'), 'AI 原始标签不再独立');
  }
  assert.ok(Date.parse(before.capturedAt) < Date.parse(after.capturedAt), 'before必须早于after');
  assert.deepEqual(after.tables, before.tables, '部署前后MySQL结构或存量发生变化');
  assert.deepEqual(after.aiLabels, before.aiLabels, 'AI标签响应与部署前不符');
  return { surface: 'externally captured DB/AI evidence; not browser verification', before: spec.before, after: spec.after, environment };
}
async function lifecycle(page, params, conf) {
    A.assertWriteTarget(params.baseURL, params.allowWrites);
    A.requireFixture(/^QX4[56]$/.test(conf.target?.uid || '') && conf.notificationIsolation === 'published-client-app-false', '生命周期仅允许隔离QX45/46且需通知隔离声明');
    const o = await opened(page, params, conf);
    A.requireFixture(typeof o.target.expectedMerge === 'boolean', '生命周期需独立expectedMerge');
    const merged = o.target.expectedMerge; assert.equal(A.flagOf(o.report), merged); sample(o.group, o.target.rawItems);
    if (merged) expectedMerged(o.target, o.group); else A.assertHistorical(o.report, o.target);
    A.requireFixture(Number.isInteger(conf.expectedApprovedLines) && conf.expectedApprovedLines > 1, '生命周期需独立已审线路数量前置');
    const selectedParts = o.report.am_pick_config.map(part => part.id).sort();
    const states = [];
    async function current(label) {
      const data = await B.readJSON(page, o.endpoint + '?mobi_id=' + o.job.id); assert.equal(data.reports.length, 1); const r = data.reports[0];
      assert.equal(String(r.mobi_id), String(o.job.id), '生命周期回读目标不符');
      assert.equal(A.code(r.mobi.is_published_client_app) === true, false, '客户发布门禁已开启，拒绝产生通知');
      assert.equal(A.flagOf(r), merged);
      assert.deepEqual(r.am_pick_config.map(part => part.id).sort(), selectedParts, '生命周期改变了可见部位选择');
      params.notificationIsolated = true;
      const state = { label, published: A.code(r.is_published) === true, passed: A.code(r.config['2'].five_line[2].audit.is_audit_passed) === true, approvedLines: r.config['2'].five_line.filter(line => A.code(line.audit?.is_audit_passed) === true).length }; states.push(state); return state;
    }
    const update = async published => { await current('before publish=' + published); return B.writeJSON(page, o.endpoint, { mobi_id: { value: String(o.job.id) }, is_published: { value: published } }, params); };
    assert.equal((await current('initial')).approvedLines, conf.expectedApprovedLines, '已审数量不满足生命周期前置');
    const deniedToken = A.requireFixture(process.env.SLIME_SECONDARY_CLOUD_TOKEN, '生命周期需既有无驳回权限角色的只读会话');
    A.requireFixture(Number.isInteger(conf.deniedRoleCode) && conf.deniedRoleCode !== 0, '需独立无权限错误码');
    const denial = await page.request.get('/api/cloud/v1/app/backend/inspection-report-rejections/' + o.job.id + '/parts', { headers: { Authorization: 'Bearer ' + deniedToken } });
    assert.equal(denial.status(), 200); assert.equal((await denial.json()).code, conf.deniedRoleCode, '无权限角色可访问审核驳回树');
    await update(true); assert.equal((await current('published')).published, true);
    const rejectionPath = '/api/cloud/v1/app/backend/inspection-report-rejections/' + o.job.id;
    const parts = await B.readJSON(page, rejectionPath + '/parts'); assert.ok(parts.parts?.some(p => p.vessel_part_id === '2' && p.children?.some(c => A.code(c.line) === 2)), '驳回树缺少已审L3');
    await current('before rejection'); await B.writeJSON(page, rejectionPath, { mobi_id: String(o.job.id), audit_items: [{ vessel_part_id: '2', line: 2 }] }, params, 'POST');
    const rejected = await current('rejected'); assert.equal(rejected.published, false); assert.equal(rejected.passed, false); assert.equal(rejected.approvedLines, conf.expectedApprovedLines - 1, '驳回改变了其它线路审核态');
    await B.writeJSON(page, o.endpoint, { mobi_id: { value: String(o.job.id) }, is_published: { value: true } }, params, 'PUT', 'nonzero');
    assert.equal((await current('failed publish')).published, false);
    await B.writeJSON(page, o.endpoint + '/audit', { mobi_id: String(o.job.id), audit_items: [{ vessel_part_id: '2', line: 2 }] }, params);
    const reaudited = await current('reaudited'); assert.equal(reaudited.passed, true); assert.equal(reaudited.approvedLines, conf.expectedApprovedLines); await update(true); assert.equal((await current('republished')).published, true);
    await update(false); assert.equal((await current('withdrawn')).published, false); await update(true); assert.equal((await current('published again')).published, true);
    await fs.writeFile(params.outputDir + '/' + o.job.uid + '-lifecycle.json', JSON.stringify(states, null, 2));
    return { uid: o.job.uid, flag: merged, states, surface: 'real publish/reject/audit/republish APIs; client publication disabled', secondaryRoleReadDenied: conf.deniedRoleCode, fullRoleMatrixVerified: false, externalNotificationsVerified: false, pdfGenerated: false };
}

const implementations = {
  async T1(page, params, conf) { const o = await checkNew(page, params, conf); requireMixed(o.target); A.assertPairs(rawMarine(o.group), [{ type: 4, ratio: .05 }, { type: 5, ratio: .10 }]); await B.assertVisibleRows(page, o, [{ label: 'Slime/Algae', percent: 15 }]); return { uid: o.job.uid, surface: 'API + report UI', pdfVerified: false }; },
  async T2(page, params, conf) {
    const evidence = [];
    for (const name of [conf.targetName, conf.secondTarget || 'newAlgae']) {
      const target = A.requireFixture(params.fixtures.targets?.[name], '需 Slime-only 与 Algae-only 两个样本');
      const o = await checkNew(page, params, { target });
      const marine = rawMarine(o.group); assert.equal(marine.length, 1); assert.ok([4, 5].includes(A.code(marine[0].type)));
      evidence.push(A.code(marine[0].type)); await B.assertVisibleRows(page, o, displayRows(target), { exact: true });
    }
    assert.deepEqual(evidence.sort(), [4, 5], '必须分别覆盖仅 Slime 与仅 Algae'); return { typesTested: evidence, surface: 'API + report UI', pdfVerified: false, templateChecks: 'T26 single-slime / single-algae (independent)' };
  },
  async T3(page, params, conf) {
    return runSubchecks(params, [
      { id: 'manual-overview', run: async outputDir => { const local = { ...params, outputDir }; const o = await checkNew(page, local, conf); requireMixed(o.target); assert.ok(o.group.items.length >= 6, '需合并前至少六条的手工结构化样本'); A.requireFixture(conf.expectedText, '取整需配置期望展示文本 expectedText'); assert.equal(o.group.display_value.join(' '), conf.expectedText); await B.assertVisibleRows(page, o, displayRows(o.target), { exact: true }); return { uid: o.job.uid, displayItems: o.group.display_items, text: conf.expectedText, surface: 'manual structured merge + floor only; automatic aggregation item cap and PDF not verified', autoSummaryCapVerified: false, pdfVerified: false }; }, },
      { id: 'automatic-slot', run: async outputDir => automaticSummary(page, { ...params, outputDir }, A.requireFixture(params.fixtures.targets[conf.autoTarget], '缺少独立自动照片聚合样本'), conf) },
    ], page);
  },
  async T4(page, params, conf) { const o = await checkNew(page, params, conf); A.assertPairs(o.group.items, [{ type: 5, ratio: .1 }]); A.requireFixture(Number.isInteger(conf.expectedRating), '需配置业务确认的微观 expectedRating'); assert.equal(o.group.rating, conf.expectedRating); const group = B.rowGroup(B.summaryRoot(page), o.target); await group.getByText('R' + (conf.expectedRating - 1), { exact: true }).waitFor(); return { uid: o.job.uid, rating: o.group.rating }; },
  async T5(page, params, conf) {
    A.requireFixture(conf.comparisonTargets?.length === 2 && conf.oracle, '需Slime对照、历史Algae对照及独立量化oracle');
    const evidence = [];
    for (const name of [conf.targetName, ...conf.comparisonTargets]) {
      const target = A.requireFixture(params.fixtures.targets[name], '缺少量化对照样本');
      const o = await opened(page, params, { target }); sample(o.group, target.rawItems);
      assert.deepEqual(o.report.am_pick_config.map(x => String(x.id)).sort(), ['2', '3', '4'], '量化部位输入不符');
      const classifications = [];
      function collect(value) {
        if (!value || typeof value !== 'object') return;
        if (Array.isArray(value.classfication)) classifications.push(...value.classfication.filter(row => row.mobi_photo_id || row.marine_organism?.length || row.calcium_deposit?.class_id));
        for (const child of Object.values(value)) if (child && typeof child === 'object') collect(child);
      }
      collect(o.report.config);
      A.requireFixture(classifications.length === 1 && String(classifications[0].mobi_photo_id) === String(target.photoId) && !classifications[0].calcium_deposit, '量化样本必须只有目标照片且无钙沉积等额外输入');
      A.assertPairs(classifications[0].marine_organism.map(item => ({ type: item.type, ratio: item.attributes.ratio })), target.rawItems, '真实模型照片输入不符');
      evidence.push({ uid: o.job.uid, photoId: target.photoId, items: o.group.items, flag: A.flagOf(o.report), text: o.report.push_text });
    }
    A.assertFuelContrast(evidence, conf.oracle);
    await fs.writeFile(params.outputDir + '/fuel-contrast.json', JSON.stringify({ oracle: conf.oracle, evidence }, null, 2));
    return { surface: 'real report API + independent explicit-tier model oracle + Slime/historical contrasts', evidence, oracle: conf.oracle, aiModelExecuted: false };
  },
  async T6(page, params, conf) { const o = await checkNew(page, params, conf); const root = await B.beginEdit(page); await B.checkDropdown(root, o.target, true); return { uid: o.job.uid, mergedOption: true }; },
  T7: (page, params, conf) => writeEdit(page, params, conf, 'insert'),
  async T8(page, params, conf) { const o = await checkNew(page, params, conf); requireMixed(o.target); const root = await B.beginEdit(page); const group = B.rowGroup(root, o.target); const row = await B.editRow(root, o.target, 'Slime/Algae'); assert.equal(await row.getByPlaceholder('请输入比例', { exact: true }).inputValue(), '15'); assert.equal(await group.locator('.arco-select').filter({ hasText: /^Algae$|^Slime$/ }).count(), 0); return { uid: o.job.uid, mergedRowCount: 1, percent: 15 }; },
  T9: (page, params, conf) => writeEdit(page, params, conf, 'unchanged'),
  T10: (page, params, conf) => writeEdit(page, params, conf, 'merged'),
  T11: (page, params, conf) => writeEdit(page, params, conf, 'other'),
  async T12(page, params, conf) { const o = await historical(page, params, conf); A.assertPairs(rawMarine(o.group), [{ type: 4, ratio: .05 }, { type: 5, ratio: .1 }]); await B.assertVisibleRows(page, o, [{ label: 'Slime', percent: 5 }, { label: 'Algae', percent: 10 }]); assert.equal(await B.rowGroup(B.summaryRoot(page), o.target).getByText('Slime/Algae', { exact: true }).count(), 0); return { uid: o.job.uid, surface: 'API + report UI', pdfVerified: false }; },
  async T13(page, params, conf) { const o = await historical(page, params, conf); A.requireFixture(Number.isInteger(conf.baselineRating), '需部署前独立记录 baselineRating，不能把当前结果当基线'); assert.equal(o.group.rating, conf.baselineRating); return { uid: o.job.uid, baselineRating: conf.baselineRating }; },
  async T14(page, params, conf) { const o = await historical(page, params, conf); const root = await B.beginEdit(page); await B.checkDropdown(root, o.target, false); return { uid: o.job.uid, separateOptions: true }; },
  T15: (page, params, conf) => writeEdit(page, params, conf, 'historical'),
  async T16(page, params, conf) { const o = await historical(page, params, conf); for (const g of o.report.test_result.cleaning_ratio) assert.ok(!g.display_value?.length && !g.display_items?.length); return { uid: o.job.uid, surface: 'CLOUD API; CLIENT_APP separately T22' }; },
  async T17(page, params, conf) { return runSubchecks(params, [
    { id: 'lazy-creation', run: async outputDir => createdClean(page, { ...params, outputDir }, A.requireFixture(params.fixtures.targets[conf.creationTarget], '缺少新清洗创建样本'), true) },
    { id: 'existing-projection', run: outputDir => inherited(page, { ...params, outputDir }, conf, true) },
  ], page); },
  async T18(page, params, conf) { return runSubchecks(params, [
    { id: 'lazy-creation', run: async outputDir => createdClean(page, { ...params, outputDir }, A.requireFixture(params.fixtures.targets[conf.creationTarget], '缺少历史清洗创建样本'), false) },
    { id: 'existing-projection', run: outputDir => inherited(page, { ...params, outputDir }, conf, false) },
  ], page); },
  async T19(page, params, conf) {
    const evidence = [];
    const creationSnapshot = conf.verifyCreation ? JSON.parse(process.env.SLIME_PREVIEW_PRECONDITIONS || 'null') : undefined;
    if (creationSnapshot) await fs.writeFile(params.outputDir + '/preview-creation-preconditions.json', JSON.stringify(creationSnapshot, null, 2));
    for (const name of [conf.targetName, conf.secondTarget || 'historicalPreview']) {
      const target = A.requireFixture(params.fixtures.targets[name], '缺少预览继承样本');
      const precondition = conf.verifyCreation ? A.previewCreationEvidence(creationSnapshot, target.uid) : undefined;
      let o = await opened(page, params, { target });
      if (precondition) assert.equal(precondition.mobi_id, String(o.job.id));
      const parent = A.requireFixture(params.fixtures.targets[target.parent], '缺少同UID检测父报告'); assert.equal(parent.uid, target.uid);
      const source = await B.readJSON(page, B.endpoints.inspection + '?mobi_id=' + o.job.id);
      assert.equal(source.reports.length, 1); assert.equal(String(source.reports[0].mobi_id), String(o.job.id));
      A.requireFixture(typeof target.expectedMerge === 'boolean', '预检需独立expectedMerge');
      const merged = target.expectedMerge; assert.equal(A.flagOf(source.reports[0]), merged); assert.equal(A.flagOf(o.report, 'preview'), merged, '创建预览未继承检测标志');
      if (conf.insertPhoto) {
        params.currentPhotoId = String(A.requireFixture(target.photoId, '缺少预检照片输入'));
        // 已有相同照片时不重复插入；首次GET默认创建仍走真实继承路径。
        function containsId(value) { return value && typeof value === 'object' ? Object.values(value).some(containsId) : String(value) === params.currentPhotoId; }
        if (!containsId(o.report.config)) await B.writeJSON(page, B.endpoints.preview, { mobi_id: { value: String(o.job.id) }, photo_redo_logs: [{ action: 4, vessel_part_id: '2', line: 0, index: -1, mobi_photo_id: [Number(target.photoId)], is_partitioned: false }] }, params);
        const data = await B.readJSON(page, o.endpoint + '?mobi_id=' + o.job.id); assert.equal(data.reports.length, 1); o.report = data.reports[0]; assert.equal(String(o.report.mobi_id), String(o.job.id));
      }
      const group = A.assertPreviewText(o.report, target, merged);
      await fs.writeFile(params.outputDir + '/' + name + '-preview.json', JSON.stringify(o.report, null, 2));
      evidence.push({ uid: target.uid, inherited: merged, raw: group.value, display: group.display_value || [], surface: 'real text-only preview API', createdFromAbsentSnapshot: !!precondition });
    }
    assert.deepEqual(evidence.map(x => x.inherited).sort(), [false, true]);
    return { reports: evidence, creationExecuted: evidence.every(row => row.createdFromAbsentSnapshot), creationPath: 'normal GET lazy-create with fresh startup read-only Mongo absence evidence', missingBeforePreparationVerifiedByBrowser: false, pdfVerified: false };
  },
  async T20(page, params, conf) { A.assertWriteTarget(params.baseURL, params.allowWrites); const o = await historical(page, params, conf); const data = await B.readJSON(page, o.endpoint + '?mobi_id=' + o.job.id + '&re_build=true', { allowWrites: params.allowWrites, jobId: o.job.id }); assert.equal(data.reports.length, 1); A.assertHistorical(data.reports[0], o.target); const fresh = await B.readJSON(page, o.endpoint + '?mobi_id=' + o.job.id); A.assertHistorical(fresh.reports[0], o.target); return { uid: o.job.uid, rebuilt: true, flag: false }; },
  T21: clientReport, T22: clientReport,
  async T23(page, params, conf) {
    A.assertWriteTarget(params.baseURL, params.allowWrites);
    for (const name of [conf.targetName, conf.secondTarget || 'historicalPhoto']) A.requireFixture(params.fixtures.targets?.[name]?.photoId, '需新/历史两个 photoId 样本');
    const evidence = [];
    for (const name of [conf.targetName, conf.secondTarget || 'historicalPhoto']) {
      const target = A.requireFixture(params.fixtures.targets?.[name], '需新/历史两个照片样本');
      const o = await photoCard(page, params, { target });
      const originalRows = await photoHoverRows(page, o);
      A.assertHoverRows(originalRows, [{ label: 'Slime', percent: 5 }, { label: 'Algae', percent: 10 }]);
      await o.card.getByRole('button', { name: '下载照片', exact: true }).hover();
      const pending = page.waitForEvent('download'); pending.catch(() => {});
      await o.card.getByRole('button', { name: '下载照片', exact: true }).click();
      const download = await pending; const filename = download.suggestedFilename();
      assert.ok(filename.includes('Slime-Algae-15％'), '单张文件名未合并求和：' + filename);
      await download.saveAs(params.outputDir + '/' + name + '-photo.bin'); assert.equal(await download.failure(), null);
      const zipButton = o.modal.locator('span[class*="downloadIcon"]');
      assert.equal(await zipButton.count(), 1, '部位打包按钮不唯一');
      const zipped = page.waitForEvent('download', { timeout: 180000 }); zipped.catch(() => {});
      await zipButton.click(); const zip = await zipped;
      const zipPath = params.outputDir + '/' + name + '-photos.zip'; await zip.saveAs(zipPath); assert.equal(await zip.failure(), null);
      const entries = zipEntries(await fs.readFile(zipPath)); assert.ok(entries.some(entry => entry.endsWith(filename)), 'ZIP 未含同一照片及合并文件名');
      evidence.push({ uid: o.job.uid, flag: A.flagOf(o.report), originalRows, filename, zipEntry: entries.find(entry => entry.endsWith(filename)) });
      await o.modal.getByRole('button', { name: '取消', exact: true }).click();
    }
    assert.deepEqual(evidence.map(x => x.flag).sort(), [false, true]); return { photos: evidence };
  },
  async T24(page, params, conf) {
    A.requireFixture(conf.expectedHoverRows?.length, '需配置 expectedHoverRows 绑定物种与比例');
    const o = await photoCard(page, params, conf);
    const actual = await photoHoverRows(page, o);
    A.assertHoverRows(actual, conf.expectedHoverRows);
    return { uid: o.job.uid, rows: actual };
  },
  async T25(page, params, conf) { const o = await historical(page, params, conf); A.requireFixture(/^[a-f0-9]{64}$/i.test(conf.baselineSha256 || ''), '需部署前旧 PDF 的 SHA256 基线'); const url = A.requireFixture(o.report.pdf_download_url, '样本缺已发布 PDF 链接'); const body = await fetchArtifact(page, url); assert.equal(body.subarray(0, 5).toString(), '%PDF-'); const sha256 = crypto.createHash('sha256').update(body).digest('hex'); assert.equal(sha256, conf.baselineSha256.toLowerCase(), '旧 PDF 内容发生变化'); await fs.writeFile(params.outputDir + '/published.pdf', body); return { uid: o.job.uid, sha256, baselineMatch: true }; },
  async T26(page, params, conf) {
    A.requireFixture(conf.templateTargets?.length >= 5, '需独立新旧/单Slime/单Algae/历史文本模板目标');
    return runSubchecks(params, conf.templateTargets.map(spec => ({ id: spec.id, run: async outputDir => {
      const target = A.requireFixture(params.fixtures.targets[spec.target], '缺少模板样本');
      const o = await opened(page, { ...params, outputDir }, { target });
      if (spec.automaticOverview) assert.equal(A.code(o.report.inspection_config.auto_refresh_cleaning_ratio), true, '模板样本不是真实自动Overview');
      const text = await B.previewText(page, o, outputDir);
      A.assertTemplateText(text, target, A.flagOf(o.report));
      return { uid: target.uid, partId: target.partId, flag: A.flagOf(o.report), surface: spec.automaticOverview ? 'real NTS automatic Overview Location row (not LINE summary)' : 'real NTS iframe', ...(spec.automaticOverview ? { automaticOverviewVerified: true, automaticLineCapVerified: false } : {}), text, persistedPdfGenerated: false };
    } })), page);
  },
  async T27(page, params, conf) {
    A.assertWriteTarget(params.baseURL, params.allowWrites);
    const reports = [];
    for (const name of [conf.targetName, conf.secondTarget || 'quantHistorical']) reports.push(await lifecycle(page, params, { ...conf, target: A.requireFixture(params.fixtures.targets[name], '缺少新旧生命周期样本') }));
    assert.deepEqual(reports.map(r => r.flag).sort(), [false, true]);
    return { reports, historyLifecycleVerified: true, fullRoleMatrixVerified: false, externalNotificationsVerified: false };
  },
  async T28(page, params, conf) {
    const o = await opened(page, params, conf); A.requireFixture(A.code(o.report.is_published) === true, '需要已发布报告'); requireNew(o.report, o.target); expectedMerged(o.target, o.group);
    A.requireFixture(conf.expectedCloudBiofoulings?.length === 2, '需配置原始SQL编号与语义的独立预期');
    await readAppJob(page, { job: o.job });
    const token = await page.evaluate(() => JSON.parse(localStorage.getItem('userInfo')).token);
    const response = await page.request.get('/api/cloud/v1/app/frontend/mobilization/' + o.job.id, { headers: { Authorization: 'Bearer ' + token } });
    assert.equal(response.status(), 200); const body = await response.json(); assert.equal(body.code, 0);
    const groups = body.data.appBiofoulingList?.filter(group => group.title === conf.partTitle); assert.equal(groups?.length, 1);
    const rows = groups[0].biofoulingList.map(row => ({ id: row.biofoulingId, name: row.biofoulingName, percent: row.percent })).sort((a, b) => a.id - b.id);
    assert.deepEqual(rows, conf.expectedCloudBiofoulings, '云App原始编号或独立类别语义改变');
    await fs.writeFile(params.outputDir + '/employee-app-biofoulings.json', JSON.stringify(rows, null, 2));
    return { uid: o.job.uid, reportDisplay: o.group.display_items, employeeAppRawRows: rows, surface: 'published report merge versus independent legacy employee App IDs', mysqlVerified: false, publicationExecuted: false };
  },
  async T29(page, params = {}, conf = {}) { return verifyExternalEvidence(params, conf); },
  async T30(page, params, conf) { const o = await opened(page, params, conf); const group = A.assertHistorical(o.report, o.target); assert.equal(group.items?.length || 0, 0, '样本不是纯文本'); A.requireFixture(conf.baselineValue?.length, '需部署前历史原文 baselineValue'); assert.deepEqual(group.value, conf.baselineValue); for (const text of conf.baselineValue) await page.getByText(text, { exact: true }).first().waitFor(); return { uid: o.job.uid, value: group.value, surface: 'API + report UI', pdfVerified: false, templateCoverageCase: 'T26 historical-text' }; },
};
const cases = titles.map((title, index) => ({ id: 'T' + (index + 1), title, writes: writeCases.has('T' + (index + 1)), run: implementations['T' + (index + 1)] }));
module.exports = { cases, configFor, defaults, zipEntries, verifyExternalEvidence, photoHoverRows };
