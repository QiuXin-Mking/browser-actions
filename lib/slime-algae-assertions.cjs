const assert = require('node:assert/strict');

class BlockedError extends Error { constructor(message) { super(message); this.name = 'BlockedError'; } }
function requireFixture(value, message) { if (!value) throw new BlockedError(message); return value; }
function requireItemsFixture(items, message) { requireFixture(Array.isArray(items) && items.length, message); return items; }
function code(value) { return typeof value === 'object' && value !== null ? value.value ?? 0 : value; }
function itemPairs(items) {
  assert.ok(Array.isArray(items), 'items 必须为数组');
  return items.map(item => ({ type: code(item.type), ratio: item.ratio }));
}
// AssessmentInfoSummary.marine_organism.type is a nonoptional protobuf scalar.
// Only this protocol node interprets omitted type as zero (Mussels).
function lineSummaryItems(items) {
  assert.ok(Array.isArray(items), 'LINE海生物汇总必须为数组');
  return items.map(item => {
    assert.ok(item.type === undefined || Number.isInteger(item.type), 'LINE type必须是protobuf整数标量');
    return { type: item.type === undefined ? 0 : item.type, ratio: item.attributes?.ratio };
  });
}
function assertPairs(actual, expected, message = '类型/比例不一致') {
  const a = itemPairs(actual); const e = itemPairs(expected);
  assert.equal(a.length, e.length, message + '：条目数');
  for (let i = 0; i < e.length; i++) {
    assert.equal(a[i].type, e[i].type, message + '：type[' + i + ']');
    assert.ok(Number.isFinite(a[i].ratio) && Math.abs(a[i].ratio - e[i].ratio) < 1e-6, message + '：ratio[' + i + ']');
  }
}
function flagOf(report, kind = 'inspection') {
  const flag = kind === 'inspection' ? report.inspection_config?.slime_algae_merge : kind === 'preview' ? report.preview_config?.slime_algae_merge : report.slime_algae_merge;
  assert.ok(flag === undefined || typeof flag === 'boolean', '合并标志不是 bool');
  return flag === true;
}
function groupOf(report, target) {
  let source = report.test_result;
  if (target.kind === 'clean') source = source?.[target.phase || 'before'];
  const groups = source?.cleaning_ratio;
  requireFixture(Array.isArray(groups) && groups.length, '报告没有海生物结论，需准备系统测试样本');
  const matches = groups.filter(group => String(group.id) === String(target.partId) && String(group.sub_id || '') === String(target.subId || ''));
  requireFixture(matches.length, '样本缺少指定部位 ' + target.partId + ':' + (target.subId || ''));
  assert.equal(matches.length, 1, '指定部位重复，不能挑选第一个掩盖问题');
  return matches[0];
}
function assertMerged(group, expectedItems) {
  assert.ok(group.items?.length, '缺少原始 items');
  assert.ok(group.display_items?.length, '新报告未返回 display_items');
  assertPairs(group.display_items, expectedItems, '合并展示不符');
  assert.equal(group.display_items.filter(item => code(item.type) === 4).length, 1, '必须恰好一条合并项');
  assert.equal(group.display_items.filter(item => code(item.type) === 5).length, 0, '合并展示仍包含 Algae type5');
  assert.ok(group.display_value?.length, '新报告未返回 display_value');
  const text = group.display_value.join(' ');
  assert.match(text, /slime\/algae/i, '展示文字缺少正斜杠合并标签');
  assert.doesNotMatch(text, /slime\\algae/i, '展示文字回退到旧反斜杠标签');
  assert.doesNotMatch(text.replace(/slime\/algae/gi, ''), /\b(?:slime|algae)\b/i, '仍有独立 Slime/Algae');
}
function assertHistorical(report, target) {
  assert.equal(flagOf(report, target.kind), false, '历史报告标志被翻转');
  const group = groupOf(report, target);
  assert.ok(!group.display_items?.length && !group.display_value?.length, '历史报告生成了非空 display_*');
  return group;
}
function readPath(value, path) {
  requireFixture(Array.isArray(path) && path.length, '需要配置精确 JSON path');
  for (const key of path) {
    assert.ok(value !== undefined && value !== null && Object.hasOwn(value, key), '响应缺少字段 ' + path.join('.'));
    value = value[key];
  }
  return value;
}
function assertVisibleMarineLabels(labels, expected, { exact = false } = {}) {
  for (const label of labels) assert.doesNotMatch(label, /slime\\algae/i, 'UI出现旧反斜杠标签');
  for (const label of expected) assert.equal(labels.filter(value => value === label).length, 1, 'UI展示行必须唯一：' + label);
  if (expected.includes('Slime/Algae')) for (const label of ['Slime', 'Algae']) assert.equal(labels.filter(value => value === label).length, 0, '合并UI仍渲染独立行：' + label);
  if (exact) assert.equal(labels.length, expected.length, 'UI实际条目数不符');
}
function assertHoverRows(actual, expected) {
  requireFixture(Array.isArray(expected) && expected.length === 2 && expected.some(x => x.label === 'Slime') && expected.some(x => x.label === 'Algae'), '需配置Slime/Algae两条expectedHoverRows');
  for (const row of expected) {
    const matches = actual.filter(item => item.label === row.label);
    assert.equal(matches.length, 1, '悬停明细行必须唯一：' + row.label);
    assert.equal(matches[0].amount.trim(), row.percent + '%', '悬停物种比例不符：' + row.label);
  }
  assert.equal(actual.filter(item => /slime[\/\\]algae/i.test(item.label)).length, 0, '悬停明细不得合并');
}
function assertWriteTarget(baseURL, allowWrites) {
  if (!allowWrites) throw new BlockedError('写场景需 --allow-writes，并使用独立 102 测试 UID');
  const url = new URL(baseURL);
  assert.equal(url.hostname, '192.168.2.102', '写场景仅允许 192.168.2.102');
  assert.ok(['http:', 'https:'].includes(url.protocol), '无效目标协议');
}
function assertPreviewText(report, target, merged) {
  assert.equal(flagOf(report, 'preview'), merged);
  const group = groupOf(report, target);
  requireFixture(target.rawValue?.length && target.displayValue?.length, '预览样本需要独立 rawValue/displayValue 文案');
  assert.deepEqual(group.value, target.rawValue, '预览原始4/5文案被改写');
  if (merged) assert.deepEqual(group.display_value, target.displayValue, '预览展示未合并');
  else assert.ok(!group.display_value?.length && !group.display_items?.length, '历史预览生成了投影');
  return group;
}
function previewCreationEvidence(snapshot, uid, subject = '预检') {
  requireFixture(snapshot?.environment === '192.168.2.102' && Number.isFinite(Date.parse(snapshot?.capturedAt)), '缺少102只读' + subject + '创建前置快照');
  const age = Date.now() - Date.parse(snapshot.capturedAt);
  requireFixture(age >= 0 && age < 3600000, subject + '创建前置快照已过期');
  const matches = snapshot.reports?.filter(row => row.uid === uid);
  requireFixture(matches?.length === 1 && matches[0].absent === true, subject + '已存在；验证真实创建须先重置本套样本');
  assert.equal(matches[0].mobi_id, String(9000 + Number(uid.slice(2))));
  return matches[0];
}
function assertTemplateText(text, target, merged) {
  requireFixture(target.expectedPdfText?.length, '模板需独立expectedPdfText');
  const normalized = text.replace(/\s+/g, ' ');
  for (const value of target.expectedPdfText) {
    const expected = value.replace(/\s+/g, ' ');
    const token = /^(\d+(?:\.\d+)?)%\s+(.+)$/.exec(expected);
    if (!token) {
      // Historical full sentences remain verbatim expectations.
      assert.ok(normalized.includes(expected), 'PDF缺少期望结论：' + value);
      continue;
    }
    const name = token[2].replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    // Capture the complete numeric token, including sign/decimal, so 15% cannot satisfy 5%.
    // A species ends at punctuation, "and", another percentage, or the end of this Location row.
    const number = '[+\\p{Pd}\\u2212]?\\s*(?:\\d+(?:\\.\\d+)?|\\.\\d+)';
    const end = '(?=\\s*(?:[,;]|\\.(?=\\s|$)|and\\b|' + number + '\\s*%|$))';
    const pattern = new RegExp('(?<![\\p{L}\\p{N}\\p{Pd}_.+\\u2212])(' + number + ')\\s*%\\s+' + name + end, 'gu');
    const matches = [...normalized.matchAll(pattern)];
    assert.equal(matches.length, 1, 'PDF比例物种token必须唯一：' + expected);
    assert.equal(matches[0][1].replace(/\s/g, ''), token[1], 'PDF物种比例不符：' + token[2]);
  }
  if (target.expectedPdfItemCount !== undefined) {
    assert.equal((normalized.match(/\d+(?:\.\d+)?%/g) || []).length, target.expectedPdfItemCount, '自动Overview模板项目数不符');
  }
  assert.doesNotMatch(text, /slime\\algae/i, 'PDF出现旧反斜杠标签');
  if (merged) {
    assert.match(text, /slime\/algae/i);
    assert.doesNotMatch(text.replace(/slime\/algae/gi, ''), /\b(?:slime|algae)\b/i, 'PDF仍有独立4/5行');
  } else {
    assert.doesNotMatch(text, /slime\/algae/i); assert.match(text, /slime/i); assert.match(text, /algae/i);
  }
}
function assertFuelContrast(rows, expected) {
  requireFixture(expected?.mergedPercent !== expected?.historicalPercent && Number.isInteger(expected?.mergedPercent) && Number.isInteger(expected?.historicalPercent), '节油对照必须有可区分的独立整数预期');
  assert.equal(rows.length, 3);
  for (let i = 0; i < rows.length; i++) {
    assertPairs(rows[i].items, [{ type: i === 1 ? 4 : 5, ratio: .1 }]);
    assert.equal(rows[i].flag, i !== 2);
    assert.equal(rows[i].text, 'Proceeding with cleaning may save up to ' + (i === 2 ? expected.historicalPercent : expected.mergedPercent) + '% fuel.');
  }
}
function summarize(results, expected = 30) {
  const count = status => results.filter(result => result.status === status).length;
  return { status: results.length === expected && count('PASS') === expected ? 'PASS' : count('FAIL') ? 'FAIL' : 'BLOCKED', expected, passed: count('PASS'), failed: count('FAIL'), blocked: count('BLOCKED'), executed: results.length };
}
module.exports = { BlockedError, requireFixture, requireItemsFixture, code, itemPairs, lineSummaryItems, assertPairs, flagOf, groupOf, assertMerged, assertHistorical, readPath, assertVisibleMarineLabels, assertHoverRows, assertWriteTarget, assertPreviewText, previewCreationEvidence, assertTemplateText, assertFuelContrast, summarize };
