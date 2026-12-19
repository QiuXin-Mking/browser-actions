const assert = require('node:assert/strict');
const { checkPage, readReport } = require('../lib/report.cjs');

function overview({ board, category = 'Seagrass' }) {
  const part = { 2: 'Port Side', 3: 'Starboard Side' }[board];
  assert.ok(part && ['Seagrass', 'Rust'].includes(category), '仅支持左右舷 Seagrass / Rust');
  const paint = category === 'Rust';
  return { part, category, paint, title: paint ? 'Paint overview' : 'Fouling overview' };
}

function group(page, options) {
  const { title, part } = overview(options);
  return page.getByText(title, { exact: true }).locator('..')
    .getByText(part, { exact: true }).locator('../..');
}

function ratioOf(report, options) {
  const { paint } = overview(options);
  const result = report.test_result.before ?? report.test_result;
  const rows = result[paint ? 'paint_ratio' : 'cleaning_ratio']
    .filter(row => String(row.id) === String(options.board) && !row.sub_id);
  assert.equal(rows.length, 1, '报告中未找到唯一部位');
  const items = rows[0].items ?? [];
  if (!items.length) return null;
  const matches = items.filter(x => x.type?.value === (paint ? 8 : 2));
  assert.equal(matches.length, 1, '找不到唯一的目标类别');
  const ratio = matches[0].ratio;
  assert.ok(Number.isFinite(ratio) && ratio >= 0 && ratio <= 1, '比例超出范围');
  return Math.round(ratio * 100);
}

function areaBand(value) {
  if (value <= 5) return '≤5%';
  if (value <= 15) return '5~15%';
  return value < 40 ? '15~40%' : '≥40%';
}

async function assertRatio(page, target, { kind, expected, ...options }) {
  checkPage(page, target, kind);
  const { category, paint } = overview(options);
  const rows = group(page, options).locator('[class*="gridRow"]:visible');
  const row = expected === null ? rows : rows.filter({ hasText: category });
  await row.waitFor();
  const text = await row.innerText();
  if (expected === null) {
    assert.ok(!text.includes('%') && !text.includes(category), '预期空行');
  } else {
    const shown = paint && kind === 'inspection' ? areaBand(expected) : expected + '%';
    assert.ok(text.split(/\s+/).includes(shown), '页面预期 ' + category + ' ' + shown + '，实测 ' + text);
  }
  const report = await readReport(page, target, kind);
  assert.equal(ratioOf(report, options), expected, '报告持久化值不符');
  return report;
}

module.exports = { assertRatio, areaBand, ratioOf, group, overview };
