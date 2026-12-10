const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const { searchJob } = require('../steps/search-job.cjs');
const { openInspectionReport } = require('../steps/open-inspection-report.cjs');
const { captureJson } = require('./api.cjs');
const { isReadOnlyRequest } = require('./read-only-policy.cjs');
const { requireFixture, flagOf, groupOf, assertWriteTarget, assertVisibleMarineLabels } = require('./slime-algae-assertions.cjs');

const endpoints = { inspection: '/api/cloud/v1/app/backend/inspection-report', clean: '/api/cloud/v1/app/backend/clean-report', preview: '/api/cloud/v1/app/backend/preview-report' };
async function tokenOf(page) {
  const token = await page.evaluate(() => JSON.parse(localStorage.getItem('userInfo') || '{}').token);
  assert.ok(token, '登录态缺少 token'); return token;
}
function assertReadRequest(rawURL, baseURL, authorization) {
  const url = new URL(rawURL, baseURL);
  assert.equal(url.origin, new URL(baseURL).origin, 'API读取不得携带登录态跨源');
  if (isReadOnlyRequest('GET', url.href)) return;
  requireFixture(authorization, '不安全GET缺少明确写授权');
  assertWriteTarget(baseURL, authorization.allowWrites);
  assert.equal(url.pathname, endpoints.inspection, '仅支持检测报告重建GET');
  assert.equal(url.searchParams.get('re_build'), 'true');
  assert.equal(url.searchParams.get('mobi_id'), String(authorization.jobId), '重建目标与已解析UID不符');
  assert.ok([...url.searchParams.keys()].every(key => ['mobi_id', 're_build'].includes(key)), '重建包含未授权参数');
}
async function readJSON(page, path, authorization) {
  assertReadRequest(path, new URL(page.url()).origin, authorization);
  const response = await page.request.get(path, { headers: { Authorization: 'Bearer ' + await tokenOf(page) } });
  assert.equal(response.status(), 200, 'HTTP 状态异常');
  const payload = await response.json(); assert.equal(payload.code, 0, '读取失败：' + (payload.message || payload.msg || payload.code));
  return payload.data;
}
async function writeJSON(page, path, body, params, method = 'PUT', expectedCode = 0) {
  assertWriteTarget(params.baseURL, params.allowWrites);
  assert.equal(new URL(path, params.baseURL).origin, new URL(params.baseURL).origin);
  assert.ok(params.requestAllowed?.(method, new URL(path, params.baseURL).href, body), 'API写入未通过场景/目标白名单');
  const response = await page.request.fetch(path, { method, data: body, headers: { Authorization: 'Bearer ' + await tokenOf(page) } });
  assert.equal(response.status(), 200);
  const payload = await response.json();
  if (expectedCode === 'nonzero') assert.notEqual(payload.code, 0, '未审核报告错误地允许发布');
  else assert.equal(payload.code, expectedCode, '写入失败：' + (payload.message || payload.code));
  return payload;
}
async function openTarget(page, target, outputDir, { requireGroup = true } = {}) {
  requireFixture(target?.uid && target.partId !== undefined, '需要配置 target.uid 与 partId（用户侧 UID，非数字主键）');
  await page.goto('/operations/ops-settings');
  const job = await searchJob(page, { uid: target.uid });
  const endpoint = endpoints[target.kind || 'inspection']; assert.ok(endpoint, '未知报告类型');
  const data = await readJSON(page, endpoint + '?mobi_id=' + encodeURIComponent(job.id));
  assert.ok(Array.isArray(data?.reports), '报告响应缺少 reports');
  requireFixture(data.reports.length, '样本没有报告');
  const matches = data.reports.filter(report => String(report.mobi_id || report.mobi?.id) === String(job.id));
  assert.equal(matches.length, 1, '报告必须唯一匹配目标作业');
  const report = matches[0];
  await fs.writeFile(outputDir + '/report.json', JSON.stringify(report, null, 2));
  if (!target.kind || target.kind === 'inspection') await openInspectionReport(page, { job });
  return { job, report, group: requireGroup ? groupOf(report, target) : undefined, endpoint, target };
}
function summaryRoot(page) { return page.locator('div[class*="container"]').filter({ has: page.getByRole('heading', { name: '检测结论', exact: true }) }).last(); }
async function beginEdit(page) {
  const root = summaryRoot(page); await root.waitFor();
  await root.getByRole('button', { name: '编辑', exact: true }).click();
  await root.getByRole('button', { name: '确认', exact: true }).waitFor();
  return root;
}
function rowGroup(root, target) {
  // CSS Modules retain local names in the generated class. Exact part label scopes every assertion.
  requireFixture(target.partLabel, 'UI 用例需要 target.partLabel（表格部位完整名称）');
  const fouling = root.locator('div[class*="section"]').filter({ has: root.page().getByText('Fouling overview', { exact: true }) }).last();
  return fouling.locator('div[class*="group"]').filter({ has: root.page().getByText(target.partLabel, { exact: true }) }).last();
}
function itemRows(group) { return group.locator('div[class*="gridRow"]').filter({ has: group.page().locator('div[class*="typeCell"]') }); }
async function assertVisibleRows(page, opened, expected, options) {
  const group = rowGroup(summaryRoot(page), opened.target);
  await group.waitFor();
  const labels = (await itemRows(group).locator('div[class*="typeCell"]').allTextContents()).map(value => value.trim());
  assertVisibleMarineLabels(labels, expected.map(item => item.label), options);
  for (const entry of expected) {
    const row = itemRows(group).filter({ has: page.getByText(entry.label, { exact: true }) });
    assert.equal(await row.count(), 1, '展示行数量不符：' + entry.label);
    assert.equal((await row.locator('div[class*="ratioCell"]').innerText()).trim(), entry.percent + '%', '展示比例不符');
  }
  return group.innerText();
}
async function editRow(root, target, label) {
  const group = rowGroup(root, target); await group.waitFor();
  const rows = itemRows(group);
  const row = rows.filter({ has: root.page().locator('.arco-select').filter({ hasText: label }) });
  assert.equal(await row.count(), 1, '编辑行必须唯一：' + label);
  return row;
}
async function checkDropdown(root, target, merged) {
  const row = await editRow(root, target, merged ? 'Slime/Algae' : 'Algae');
  await row.locator('.arco-select').click();
  const dropdown = root.page().locator('.arco-select-popup:visible'); await dropdown.waitFor();
  for (const label of ['Slime/Algae', 'Slime', 'Algae']) {
    assert.equal(await dropdown.getByText(label, { exact: true }).count(), label === 'Slime/Algae' ? Number(merged) : Number(!merged), '下拉选项不符：' + label);
  }
  await root.page().keyboard.press('Escape');
}
async function confirmEdit(page, root, opened, params, { expectWrite = true } = {}) {
  assertWriteTarget(params.baseURL, params.allowWrites);
  const savePath = '/api/cloud/v1/app/backend/inspection-report/summary-batch';
  let submitted;
  const capture = request => { if (new URL(request.url()).pathname === savePath && request.method() === 'PUT') submitted = request.postDataJSON(); };
  page.on('request', capture);
  try {
    if (expectWrite) {
      const pending = captureJson(page, response => new URL(response.url()).pathname === savePath && response.request().method() === 'PUT', '保存检测结论');
      await Promise.all([pending, root.getByRole('button', { name: '确认', exact: true }).click()]);
      await fs.writeFile(params.outputDir + '/submitted-summary.json', JSON.stringify(submitted, null, 2));
      assert.ok(submitted, '没有捕获真实保存 payload');
    } else {
      await root.getByRole('button', { name: '确认', exact: true }).click();
      await root.getByRole('button', { name: '编辑', exact: true }).waitFor();
      assert.equal(submitted, undefined, '未修改确认不应发写请求');
    }
  } finally { page.off('request', capture); }
  await page.reload({ waitUntil: 'domcontentloaded' });
  const fresh = await readJSON(page, opened.endpoint + '?mobi_id=' + opened.job.id);
  await fs.writeFile(params.outputDir + '/after-response.json', JSON.stringify(fresh, null, 2));
  const report = fresh.reports.find(report => String(report.mobi_id || report.mobi?.id) === String(opened.job.id));
  assert.ok(report, '保存后回读缺少目标报告');
  await fs.writeFile(params.outputDir + '/after-report.json', JSON.stringify(report, null, 2));
  assert.equal(flagOf(report), flagOf(opened.report), '保存翻转报告标志');
  return { report, group: groupOf(report, opened.target), submitted };
}
function sanitizedTemplateSource(rawURL) {
  const url = new URL(rawURL);
  return { origin: url.origin, pathname: url.pathname, mobi_id: url.searchParams.get('mobi_id') };
}
function assertTemplateSource(source, jobId) {
  assert.equal(new URL(source.origin).hostname, '192.168.2.102', '实际模板iframe主机不是102');
  assert.ok(source.pathname.includes('/report/v1/preview'), '实际模板路径不是报告预览');
  assert.equal(source.mobi_id, String(jobId), '实际模板目标作业不符');
}
async function previewRegion(page, opened, outputDir) {
  await page.getByRole('button', { name: '预览PDF', exact: true }).click();
  const modal = page.getByRole('dialog'); await modal.waitFor();
  const frame = await (await modal.locator('iframe').elementHandle()).contentFrame();
  assert.ok(frame, '没有实际模板预览 iframe');
  await frame.waitForURL(url => url.pathname.includes('/report/v1/preview'));
  const source = sanitizedTemplateSource(frame.url());
  await fs.writeFile(outputDir + '/template-source.json', JSON.stringify(source, null, 2));
  assertTemplateSource(source, opened.job.id);
  await frame.getByText(opened.job.vesselName, { exact: true }).first().waitFor({ timeout: 45000 });
  requireFixture(opened.target.pdfSelector, 'PDF 断言需 pdfSelector 精确定位该部位结论，避免页底历史图例干扰');
  let region = frame.locator(opened.target.pdfSelector); await region.waitFor({ timeout: 45000 });
  assert.equal(await region.count(), 1, 'PDF 断言区域不唯一');
  if (opened.target.pdfPartLabel) {
    region = templateLocationRow(region, frame, opened.target.pdfPartLabel);
    assert.equal(await region.count(), 1, 'PDF Location行必须唯一匹配目标部位');
  }
  return region;
}
function templateLocationRow(region, frame, label) {
  const escaped = label.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return region.locator('[data-summary-table] div.grid').filter({ has: frame.getByText(new RegExp('^' + escaped + '$', 'i')) });
}
async function previewText(page, opened, outputDir) {
  const region = await previewRegion(page, opened, outputDir);
  const text = opened.target.pdfVerbatim ? await region.textContent() : await region.innerText();
  assert.ok(text.trim(), 'PDF 结论区域为空');
  await fs.writeFile(outputDir + '/template-text.txt', text);
  await page.screenshot({ path: outputDir + '/pdf-preview.png' });
  await region.scrollIntoViewIfNeeded();
  await region.screenshot({ path: outputDir + '/pdf-region.png' });
  return text;
}
async function selectPhotoLine(modal, target) {
  if (!target.photoLine) return;
  assert.match(target.photoLine, /^(?:L[1-9]\d*|ALL)$/, 'photoLine必须是精确线按钮名称（如L3或ALL）');
  await modal.getByRole('button', { name: target.photoLine, exact: true }).click();
}
module.exports = { endpoints, readJSON, writeJSON, assertReadRequest, openTarget, summaryRoot, beginEdit, rowGroup, itemRows, assertVisibleRows, editRow, checkDropdown, confirmEdit, previewText, templateLocationRow, sanitizedTemplateSource, assertTemplateSource, selectPhotoLine };
