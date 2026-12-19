// 本机内存样本。仅监听随机回环端口，不访问业务服务。
const http = require('node:http');
const { once } = require('node:events');

const users = { am: { account: 'demo-editor', token: 'offline-am' },
  reader: { account: 'demo-reader', token: 'offline-reader' } };

async function fixture({ lines = 5, early = false } = {}) {
  const state = { source: 33, clean: 33, published: false, audit: lines === 5, writes: [], photos: [1] };
  const server = http.createServer(async (req, res) => {
    const path = new URL(req.url, 'http://localhost').pathname;
    if (path.startsWith('/api/')) {
      const clean = path.includes('clean-report');
      if (req.method !== 'GET') {
        let data = '';
        for await (const chunk of req) data += chunk;
        const { action, value } = JSON.parse(data);
        state.writes.push(action);
        if (action === 'save') {
          state.source = value;
          if (early) state.clean = value;
        }
        if (action === 'audit') state.audit = true;
        if (action === 'publish') {
          state.clean = state.source;
          state.published = true;
        }
        if (action === 'reject') state.published = state.audit = false;
      }
      const summary = { cleaning_ratio: [{ id: '2', items: [
        { type: { value: 2 }, ratio: (clean ? state.clean : state.source) / 100 },
      ] }] };
      const report = { mobi_id: 17, revision: 7, is_published: lines === 3 ? state.published : { value: state.published },
        boards: { 2: { region_group_audits: { front: { is_audit_passed: state.audit } },
          photos: state.photos.map(id => ({ region: 'front_upper', mobi_photo_id: id, image_url: '/img/' + id + '.jpg' })) } },
        test_result: clean && lines === 5 ? { before: summary } : summary };
      res.setHeader('content-type', 'application/json');
      res.end(JSON.stringify({ code: 0, data: lines === 3 ? { report } : { reports: [report] } }));
      return;
    }
    const clean = path.includes('ai-report');
    res.setHeader('content-type', 'text/html; charset=utf-8');
    res.end(`<!doctype html><style>body{font:24px sans-serif;margin:60px}button,input{font:inherit;margin:14px}</style>
      <h1>离线示例 · <span>${clean ? '清洗报告' : '检测报告'}</span></h1><p id="account"></p>
      <button>预览PDF</button>
      <section><h2>Fouling overview</h2><div><header><b>Port Side</b></header>
      <div class="gridRow">Seagrass <span id="ratio">${clean ? state.clean : state.source}%</span></div></div></section>
      ${clean ? '' : '<button id="edit">编辑</button><button>左侧板</button><button id="audit">审核通过</button><button id="publish">发布完整报告</button>'}
      <script>
      document.querySelector('#account').textContent=JSON.parse(localStorage.userInfo).account;
      async function send(action,value) {
        await fetch('/api/cloud/v1/app/backend/inspection-report${lines === 3 ? '/diver-three-line' : ''}',
          {method:'PUT', body:JSON.stringify({action,value})});
      }
      if (!${clean}) {
        edit.onclick=()=>{
          ratio.innerHTML='<input placeholder="请输入比例"><button id="save">确认</button>';
          save.onclick=async()=>{
            const value=Number(document.querySelector('input').value);
            await send('save',value); ratio.textContent=value+'%';
          };
        };
        for (const id of ['audit','publish']) document.getElementById(id).onclick=()=>{
          const box=document.createElement('div'); box.className='arco-popconfirm';
          box.innerHTML='<button>确定</button>'; document.body.append(box);
          box.querySelector('button').onclick=async()=>{await send(id);box.remove()};
        };
      }
      </script>`);
  });
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const origin = 'http://127.0.0.1:' + server.address().port;
  return {
    users, state, target: { origin, id: 17, uid: '0ABC', lines, allowWrites: true,
      verifyFixture: async sample => sample.origin === origin && sample.uid === '0ABC' && sample.id === 17 },
    change: { board: '2', category: 'Seagrass', previous: 33, value: 36 }, before: 33,
    close() { server.close(); server.closeAllConnections(); },
  };
}
module.exports = { fixture };
