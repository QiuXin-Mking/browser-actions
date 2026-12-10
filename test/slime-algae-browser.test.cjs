const test = require('node:test');
const assert = require('node:assert/strict');
const { chromium } = require('playwright');
const { summaryRoot, rowGroup, itemRows, assertVisibleRows, selectPhotoLine } = require('../lib/slime-algae-browser.cjs');

test('实际浏览器DOM：同部位Fouling/Paint并存时读取Fouling，不选末尾Paint空行', async () => {
  const browser = await chromium.launch({ headless: true });
  try {
    const page = await browser.newPage();
    await page.setContent('<div class="_container_hash"><h3>检测结论</h3><div class="_section_hash"><div>Fouling overview</div><div class="_group_hash"><div class="_gridRow_hash"><div>Port Side</div><div class="_typeCell_hash">Slime/Algae</div><div class="_ratioCell_hash">15%</div></div></div></div><div class="_section_hash"><div>Paint overview</div><div class="_group_hash"><div class="_gridRow_hash"><div>Port Side</div><div>Good</div></div></div></div></div>');
    const target = { partLabel: 'Port Side' };
    const group = rowGroup(summaryRoot(page), target);
    assert.equal(await group.count(), 1); assert.equal(await itemRows(group).count(), 1);
    await assertVisibleRows(page, { target }, [{ label: 'Slime/Algae', percent: 15 }], { exact: true });
    await page.locator('div[class*="typeCell"]').evaluate(element => { const extra = element.parentElement.cloneNode(true); extra.querySelector('div[class*="typeCell"]').textContent = 'Algae'; element.parentElement.parentElement.append(extra); });
    await assert.rejects(assertVisibleRows(page, { target }, [{ label: 'Slime/Algae', percent: 15 }]), /独立行/);
  } finally { await browser.close(); }
});
test('图库可选photoLine精确点击L3而非L30，未配置时保持默认', async () => {
  const browser = await chromium.launch({ headless: true });
  try {
    const page = await browser.newPage();
    await page.setContent('<div role="dialog"><button onclick="document.body.dataset.line=\'3\'">L3</button><button onclick="document.body.dataset.line=\'30\'">L30</button><button onclick="document.body.dataset.line=\'ALL\'">ALL</button></div>');
    const modal = page.getByRole('dialog');
    await selectPhotoLine(modal, {}); assert.equal(await page.locator('body').getAttribute('data-line'), null);
    await selectPhotoLine(modal, { photoLine: 'L3' }); assert.equal(await page.locator('body').getAttribute('data-line'), '3');
    await selectPhotoLine(modal, { photoLine: 'ALL' }); assert.equal(await page.locator('body').getAttribute('data-line'), 'ALL');
    await assert.rejects(selectPhotoLine(modal, { photoLine: '3' }), /photoLine必须/);
  } finally { await browser.close(); }
});
test('照片卡缺少可悬停原始评级应BLOCKED，有节点但hover故障仍FAIL', async () => {
  const { photoHoverRows } = require('../scenarios/slime-algae.cjs');
  const { BlockedError } = require('../lib/slime-algae-assertions.cjs');
  const browser = await chromium.launch({ headless: true });
  try {
    const page = await browser.newPage();
    await page.setContent('<div data-download-photo-id="1"><img alt="照片"></div>');
    await assert.rejects(photoHoverRows(page, { card: page.locator('[data-download-photo-id="1"]') }), BlockedError);
    const original = new Error('hover failed');
    await assert.rejects(photoHoverRows(page, { card: { locator: () => ({ count: async () => 1, hover: async () => { throw original; } }) } }), error => error === original);
  } finally { await browser.close(); }
});

test('NTS实际DOM按Location行绑定物种比例，不被另一部位同名合并项掩盖', async () => {
  const { templateLocationRow } = require('../lib/slime-algae-browser.cjs'); const A = require('../lib/slime-algae-assertions.cjs');
  const browser = await chromium.launch({ headless: true });
  try {
    const page = await browser.newPage();
    await page.setContent('<section data-page-wrapper><div data-summary-table><div class="grid"><div>Location</div><div>pre-clean</div></div><div class="grid"><div>Port Side</div><div>10% Slime/Algae</div></div><div class="grid"><div>Starboard Side</div><div>99% Slime/Algae</div></div></div></section>');
    const row = templateLocationRow(page.locator('[data-page-wrapper]'), page, 'Port Side'); assert.equal(await row.count(), 1);
    A.assertTemplateText(await row.innerText(), { expectedPdfText: ['10% Slime/Algae'] }, true);
    await assert.rejects(async () => A.assertTemplateText(await row.innerText(), { expectedPdfText: ['99% Slime/Algae'] }, true));
  } finally { await browser.close(); }
});
