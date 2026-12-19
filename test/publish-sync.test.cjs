const test = require('node:test');
const assert = require('node:assert/strict');
const { chromium } = require('playwright');
const { fixture } = require('./fixtures/publish.cjs');
const { openRole } = require('../steps/auth/index.cjs');
const { publishSync } = require('../action-sets/publish-sync.cjs');
const { rejectForSetup } = require('../steps/publish/index.cjs');
const { authorize } = require('../lib/report.cjs');
const { areaBand, ratioOf } = require('../assertions/overview.cjs');
const { photoSlots, assertPhotoSlots } = require('../assertions/photos.cjs');

test('兼容旧步骤路径', () => {
  assert.equal(require('../steps/auth/index.cjs').login, require('../steps/login.cjs').login);
  assert.equal(require('../steps/job/index.cjs').searchJob, require('../steps/search-job.cjs').searchJob);
});
test('环境、UID、显式授权与样本隔离缺一不可', async () => {
  const target = { origin: 'http://127.0.0.1', id: 17, uid: '0ABC', lines: 3, allowWrites: true, verifyFixture: async () => true };
  const page = { url: () => target.origin + '/operations/ops-settings?uid=0ABC' };
  for (const override of [{ allowWrites: false }, { verifyFixture: () => false }, { uid: 'ABC' }, { lines: 4 },
    { origin: 'http://192.168.2.74' }, { id: 0 }]) {
    await assert.rejects(authorize(page, { ...target, ...override }));
  }
  await authorize(page, target);
});
test('油漆档位边界与类别匹配', () => {
  assert.deepEqual([5, 6, 15, 16, 39, 40].map(areaBand), ['≤5%', '5~15%', '5~15%', '15~40%', '15~40%', '≥40%']);
  const report = { test_result: { paint_ratio: [{ id: '3', items: [
    { type: { value: 1 }, ratio: 0.99 }, { type: { value: 8 }, ratio: 0.159999999 },
  ] }] } };
  assert.equal(ratioOf(report, { board: 3, category: 'Rust' }), 16);
  assert.throws(() => ratioOf(report, { board: 2, category: 'Rust' }));
});
test('按洗前洗后逻辑位置核对，发现洗后被误改', () => {
  const pair = { region: 'front_upper', source_slot_id: 1, pair_id: 2,
    before: { mobi_photo_id: 10 }, after: { mobi_photo_id: 11 } };
  const report = { boards: { 2: { pairs: [pair] } } };
  const snapshot = photoSlots(report, 3);
  assert.equal(snapshot.length, 2);
  pair.after.mobi_photo_id = 12;
  assert.throws(() => assertPhotoSlots(report, 3, snapshot));
  const config = { 2: { five_line: [{ merge: [{ data: [pair] }] }] } };
  assert.equal(photoSlots({ config }, 5).length, 2);
});

for (const [lines, early] of [[5, false], [3, false], [5, true]]) {
  test(lines + '线发布同步' + (early ? '：提前同步必须在发布前失败' : '：保存、核对、二次确认、刷新'), async t => {
    const f = await fixture({ lines, early });
    t.after(() => f.close());
    const browser = await chromium.launch({ executablePath: process.env.BROWSER_PATH || undefined });
    t.after(() => browser.close());
    const role = user => openRole(browser, { origin: f.target.origin, user });
    const am = await role(f.users.am), reader = await role(f.users.reader);
    for (const page of [am, reader]) page.setDefaultTimeout(4000);
    const run = () => publishSync({ ...f, am, reader });
    if (early) {
      await assert.rejects(run, /页面预期/);
      assert.deepEqual(f.state.writes, ['save']);
    } else {
      assert.deepEqual(await run(), { uid: '0ABC', before: 33, after: 36 });
      assert.deepEqual(f.state.writes, lines === 3 ? ['save', 'audit', 'publish'] : ['save', 'publish']);
      if (lines === 3) {
        await rejectForSetup(am, f.target, f.change);
        assert.equal(f.state.audit, false);
      }
    }
  });
}
