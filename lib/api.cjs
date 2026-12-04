const assert = require('node:assert/strict');

// 在响应到达时立即读取 JSON，避免页面跳转后响应体已被浏览器释放。
function captureJson(page, predicate, step) {
  const pending = page.waitForResponse(predicate, { timeout: 20000 }).then(async response => {
    const body = await response.json();
    assert.equal(response.status(), 200, step + '：HTTP 状态异常');
    assert.equal(body.code, 0, step + '：' + (body.message || body.msg || '业务请求失败'));
    return body.data;
  });
  // 调用者仍会收到原错误；操作按钮本身失败时也不会产生未处理的拒绝。
  pending.catch(() => {});
  return pending;
}
module.exports = { captureJson };
