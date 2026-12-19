const test = require('node:test');
const assert = require('node:assert/strict');
const { chromium } = require('playwright');
const { fixture } = require('./fixtures/publish.cjs');
const { openRole } = require('../steps/auth/index.cjs');
const { changePhoto } = require('../steps/photo/index.cjs');
const { syncSummary } = require('../steps/summary/index.cjs');
const { assertVesselSummary } = require('../assertions/pdf.cjs');

async function setup(t) {
  const f = await fixture({ lines: 3 });
  t.after(() => f.close());
  const browser = await chromium.launch({ executablePath: process.env.BROWSER_PATH || undefined });
  t.after(() => browser.close());
  const page = await openRole(browser, { origin: f.target.origin, user: f.users.am });
  page.setDefaultTimeout(3500);
  await page.goto('/operations/ops-settings?uid=0ABC');
  return { page, ...f };
}

test('三线按部位同步只选择左舷，然后恢复整表自动刷新', async t => {
  const { page, target } = await setup(t);
  await page.setContent(`<div><header><h2>检测结论</h2></header>
  <button id="part">按部位同步</button><button id="auto">恢复整表自动刷新</button></div>
  <dialog><p>同步后仍为人工模式</p><p>以后照片变化时自动更新</p>
  <label><strong>左舷</strong><input type="checkbox" checked value="2"></label>
  <label><strong>右舷</strong><input type="checkbox" checked value="3"></label>
  <button id="once">仅同步这一次</button><button id="all">恢复整表自动刷新</button></dialog>
  <script>
  const dlg=document.querySelector('dialog');
  part.onclick=auto.onclick=()=>dlg.showModal();
  once.onclick=all.onclick=async e=>{
    const action=e.target===once?'sync':'restore';
    const part_ids=action==='sync'?[...document.querySelectorAll('input:checked')].map(el=>el.value):undefined;
    await fetch('/api/cloud/v1/app/backend/inspection-report/summary-sync',
      {method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action,part_ids})});
    dlg.close();
  };
  </script>`);
  const sent = [];
  page.on('request', r => { if (r.method() === 'POST') sent.push(r.postDataJSON()); });
  await syncSummary(page, target, { kind: 'inspection', parts: ['2'] });
  await syncSummary(page, target, { kind: 'inspection', restore: true });
  assert.deepEqual(sent, [{ action: 'sync', part_ids: ['2'] }, { action: 'restore' }]);
});

test('PDF 在预览框内核对作业、主船型和标题，其他作业不得通过', async t => {
  const { page } = await setup(t);
  await page.route('**/report/v1/preview**', route => route.fulfill({ contentType: 'text/html',
    body: '<div class="page-wrapper">OPERATION SUMMARY<table><tr><td>Vessel particulars<br>DEMO | 123 | Cargo<br>LOA</td></tr></table></div>' }));
  await page.setContent('<dialog open><iframe src="/report/v1/preview?type=inspection&mobi_id=17"></iframe></dialog>');
  const args = { kind: 'inspection', id: 17, name: 'DEMO', imo: '123', vesselType: 'Cargo' };
  assert.equal(await assertVesselSummary(page, args), 'DEMO | 123 | Cargo');
  await assert.rejects(assertVesselSummary(page, { ...args, id: 18 }), assert.AssertionError);
});

test('选片新增、替换、移除逐次回读，拒绝重复使用和清空组内最后一张', async t => {
  const { page, target, state } = await setup(t);
  await page.exposeFunction('setPhotos', next => { state.photos = next; });
  await page.setContent(`<style>span,img,[data-download-photo-id]{display:inline-block;width:90px;height:80px}</style>
    <div class="lineImageEmpty"><div class="buttonGroup"><span onclick="choose()">新增</span></div></div>
    <div id="photos"></div>
    <div class="arco-modal" hidden>当前照片库
      <span data-download-photo-id="2" onclick="picked=2">2</span>
      <span data-download-photo-id="3" onclick="picked=3">3</span>
      <button onclick="save(picked)">确定</button></div>
    <div class="arco-popconfirm" hidden>确认删除照片<button onclick="save()">确定</button></div>
    <script>
      let selected=[1],old,picked;
      const modal=document.querySelector('.arco-modal'), confirmBox=document.querySelector('.arco-popconfirm');
      function choose(id){old=id; modal.hidden=false}
      function removePhoto(id){old=id;confirmBox.hidden=false}
      function render(){
        photos.innerHTML=selected.map(id=>'<div class="lineImageWrapper"><img src="/img/'+id+'.jpg">'+
          '<div class="replaceOverlay"><div class="buttonGroup"><span onclick="choose('+id+')">替换</span>'+
          '<span onclick="removePhoto('+id+')">移除</span><span>查看</span></div></div></div>').join('');
      }
      async function save(id){
        selected=selected.filter(x=>x!==old);if(id)selected.push(id);
        await setPhotos(selected);render();modal.hidden=confirmBox.hidden=true;
      }
      render();
    </script>`);
  const change = options => changePhoto(page, target, { board: '2', ...options });
  await assert.rejects(change({ oldId: 1 }), /最后一张/);
  await change({ newId: 2, emptySlot: page.locator('.lineImageEmpty') });
  assert.deepEqual(state.photos, [1, 2]);
  await assert.rejects(change({ oldId: 2, newId: 1 }), /已选/);
  await change({ oldId: 2, newId: 3 });
  assert.deepEqual(state.photos, [1, 3]);
  await change({ oldId: 3 });
  assert.deepEqual(state.photos, [1]);
});
