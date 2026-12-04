const assert = require('node:assert/strict');

async function login(page, { username, password }) {
  await page.goto('/login');
  await page.getByPlaceholder('Username: admin').fill(username);
  await page.getByPlaceholder('Password: admin').fill(password);
  const endpoint = new URL('/api/cloud/v1/user/login', page.url()).href;
  let resolveResponse;
  let rejectResponse;
  const pending = new Promise((resolve, reject) => { resolveResponse = resolve; rejectResponse = reject; });
  pending.catch(() => {});
  const timer = setTimeout(() => rejectResponse(new Error('登录接口在 20 秒内未返回')), 20000);
  // 页面登录后会整页跳转：先读取真实响应，再原样交还页面，避免响应体被导航释放。
  const handler = async route => {
    try {
      const response = await route.fetch({ maxRedirects: 0, maxRetries: 0, timeout: 20000 });
      const body = await response.json();
      await route.fulfill({ response });
      assert.equal(response.status(), 200, '登录 HTTP 状态异常');
      assert.equal(body.code, 0, '登录失败：' + (body.message || body.msg || '业务请求失败'));
      resolveResponse(body.data);
    } catch (error) {
      rejectResponse(error);
      await route.abort().catch(() => {});
    }
  };
  await page.route(endpoint, handler);
  let data;
  try {
    [data] = await Promise.all([pending, page.getByRole('button', { name: 'login', exact: true }).click()]);
  } finally {
    clearTimeout(timer);
    await page.unroute(endpoint, handler);
  }
  assert.ok(data?.token, '登录接口没有返回会话');
  await page.waitForURL(url => url.pathname !== '/login', { timeout: 20000 });
  const account = data.account || username;
  await page.getByText(account, { exact: true }).first().waitFor({ state: 'visible' });
  console.log('登录成功：' + account);
  return { account };
}
module.exports = { login };
