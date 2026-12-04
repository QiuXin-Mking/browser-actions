const assert = require('node:assert/strict');
async function readAppJob(page, { job }) {
  // 读取真实员工 App 的 frontend 接口，与后台 backend 链路分别验证。
  const token = await page.evaluate(() => JSON.parse(localStorage.getItem('userInfo')).token);
  assert.ok(token, '没有当前账户登录态');
  async function read(path) {
    const response = await page.request.get(path, { headers: { Authorization: 'Bearer ' + token } });
    assert.equal(response.status(), 200, 'App 查阅 HTTP 状态错误');
    const payload = await response.json();
    assert.equal(payload.code, 0, 'App 查阅失败：' + (payload.message || '业务拒绝'));
    return payload.data;
  }
  let matched;
  let total;
  let pages = 0;
  for (let current = 1; current <= 20; current++) {
    const data = await read('/api/cloud/v1/app/frontend/mobilization?current=' + current + '&pageSize=50&status=1');
    assert.ok(Array.isArray(data?.list), 'App 未返回作业列表');
    total = data.total;
    pages++;
    matched = data.list.find(item => item.id === job.id);
    if (matched || current * 50 >= total || data.list.length === 0) break;
  }
  assert.ok(matched, '当前 App 列表未找到授权作业 ' + job.uid);
  assert.equal(matched.vesselName, job.vesselName, 'App 列表船名不一致');
  const detail = await read('/api/cloud/v1/app/frontend/mobilization/' + job.id);
  assert.equal(detail.id, job.id, 'App 详情不是目标作业');
  assert.equal(detail.vessel?.enName, job.vesselName, 'App 详情船名不一致');
  assert.equal(detail.status, matched.status, 'App 列表与详情状态不一致');
  assert.ok(detail.progress?.length > 0 && detail.vesselPartList?.length > 0, 'App 作业进度或部位为空');
  assert.ok(Array.isArray(detail.inspectionList), 'App 检测进度结构异常');
  return { uid: job.uid, vesselName: job.vesselName, scope: 'employee-app-read-api', nativeUI: false, listTotal: total, pagesRead: pages, status: detail.status, progressNodes: detail.progress.length, inspectedParts: detail.inspectionList.length };
}
module.exports = { readAppJob };
