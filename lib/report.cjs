const assert = require('node:assert/strict');

const routes = { inspection: '/operations/ops-settings', clean: '/ai-report/report-list/detail' };
const prefix = '/api/cloud/v1/app/backend/';

function checkPage(page, { origin, uid }, kind) {
  const url = new URL(page.url());
  assert.equal(url.origin, new URL(origin).origin, '环境不匹配');
  assert.ok(typeof uid === 'string' && uid.trim(), '缺少 UID');
  assert.deepEqual(url.searchParams.getAll('uid'), [uid], '作业 UID 不匹配');
  assert.equal(url.pathname, routes[kind], '报告页面不匹配');
}

async function openReport(page, target, kind, { refresh = false, view = true } = {}) {
  const { origin, uid } = target;
  assert.ok(typeof uid === 'string' && uid.trim(), '缺少 UID');
  if (refresh) {
    checkPage(page, target, kind);
    await page.reload({ waitUntil: 'domcontentloaded' });
  } else {
    const url = new URL(routes[kind], origin);
    url.searchParams.set('uid', uid);
    if (kind === 'clean' && view) url.searchParams.set('mode', 'view');
    await page.goto(url.href, { waitUntil: 'domcontentloaded' });
  }
  checkPage(page, target, kind);
  if (kind === 'inspection') await page.getByText('检测报告', { exact: true }).first().click();
  for (const text of ['预览PDF', 'Fouling overview']) {
    await page.getByText(text, { exact: true }).first().waitFor();
  }
  checkPage(page, target, kind);
  return page;
}

function reportPath(kind, lines) {
  assert.ok([3, 5].includes(lines), '仅支持三线和五线');
  assert.ok(['inspection', 'clean'].includes(kind));
  return prefix + kind + '-report' + (lines === 3 ? '/diver-three-line' : '');
}

async function authorize(page, target, kind = 'inspection') {
  const { origin, uid, id, lines, allowWrites, verifyFixture } = target;
  const url = new URL(origin);
  assert.ok(allowWrites === true && (url.origin === 'http://192.168.2.102' ||
    ['127.0.0.1', 'localhost'].includes(url.hostname)), '写操作仅允许显式授权的 102 或本机测试页');
  assert.match(String(id), /^[1-9]\d*$/);
  reportPath(kind, lines);
  checkPage(page, target, kind);
  assert.ok(typeof verifyFixture === 'function' &&
    await verifyFixture({ origin: url.origin, uid, id, lines, kind }) === true, '未核实隔离样本');
  checkPage(page, target, kind);
}

async function requestReport(page, target, kind, path, options = {}) {
  checkPage(page, target, kind);
  const token = await page.evaluate(() => JSON.parse(localStorage.getItem('userInfo'))?.token);
  assert.ok(token, '缺少角色会话');
  const res = await page.request.fetch(new URL(path, target.origin).href, {
    ...options, headers: { Authorization: 'Bearer ' + token }, maxRedirects: 0,
  });
  try {
    assert.equal(res.status(), 200, '报告 HTTP 失败');
    const body = await res.json();
    assert.equal(body.code, 0, '报告业务请求失败');
    return body.data;
  } finally {
    await res.dispose();
  }
}

async function readReport(page, target, kind = 'inspection') {
  const { lines, id } = target;
  assert.match(String(id), /^[1-9]\d*$/);
  const path = reportPath(kind, lines) + '?mobi_id=' + id;
  const data = await requestReport(page, target, kind, path);
  const report = lines === 3 ? data.report : data.reports[0];
  assert.equal(String(report.mobi_id), String(id), '报告绑定了其他作业');
  return report;
}

function published(report) {
  const flag = report.is_published;
  const value = typeof flag === 'boolean' ? flag : flag?.value;
  assert.equal(typeof value, 'boolean', '缺少发布状态');
  return value;
}

module.exports = { prefix, authorize, checkPage, openReport, readReport, reportPath, requestReport, published };
