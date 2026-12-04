const assert = require('node:assert/strict');
const { captureJson } = require('../lib/api.cjs');

async function login(page, { username, password }) {
  await page.goto('/login');
  await page.getByPlaceholder('Username: admin').fill(username);
  await page.getByPlaceholder('Password: admin').fill(password);
  const pending = captureJson(page, response =>
    new URL(response.url()).pathname === '/api/cloud/v1/user/login' &&
    response.request().method() === 'POST', '登录');
  const [data] = await Promise.all([
    pending,
    page.getByRole('button', { name: 'login', exact: true }).click(),
  ]);
  assert.ok(data?.token, '登录接口没有返回会话');
  await page.waitForURL(url => url.pathname !== '/login', { timeout: 20000 });
  const account = data.account || username;
  await page.getByText(account, { exact: true }).first().waitFor({ state: 'visible' });
  console.log('登录成功：' + account);
  return { account };
}
module.exports = { login };
