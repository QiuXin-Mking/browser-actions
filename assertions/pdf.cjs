const assert = require('node:assert/strict');

// 已经打开预览弹框。只读 iframe，不返回含预览授权参数的 URL。
async function assertVesselSummary(page, { kind, id, name, imo, vesselType }) {
  assert.ok(['clean', 'inspection'].includes(kind));
  const iframe = page.getByRole('dialog').locator('iframe');
  const frame = await (await iframe.elementHandle()).contentFrame();
  assert.ok(frame, '预览未加载');
  await frame.waitForURL(url => url.origin === new URL(page.url()).origin && url.pathname.includes('/report/v1/preview'));
  const params = new URL(frame.url()).searchParams;
  assert.equal(params.get('type'), kind);
  assert.equal(params.get(kind === 'clean' ? 'uid' : 'mobi_id'), String(id));
  const row = frame.locator('tr').filter({ hasText: 'Vessel particulars' }).filter({ hasText: 'LOA' }).first();
  await row.waitFor();
  await frame.evaluate(() => document.fonts.ready);
  assert.match(await row.evaluate(el => el.closest('.page-wrapper').innerText), /^OPERATION\s+SUMMARY/);
  const line = (await row.innerText()).split('\n').find(s => s.includes('|'))?.trim();
  assert.equal(line, [name, imo, vesselType].join(' | '), '船名、IMO 或船型不匹配');
  return line;
}
module.exports = { assertVesselSummary };
