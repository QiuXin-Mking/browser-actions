const assert = require('node:assert/strict');
const { login } = require('../login.cjs');

// 两个上下文各自持有会话，切换角色只需选择对应 page。
function roleState(origin, user) {
  assert.ok(user?.token && user.account, '需要已登录的角色');
  return { cookies: [], origins: [{
    origin: new URL(origin).origin,
    localStorage: [
      { name: 'userInfo', value: JSON.stringify(user) },
      { name: 'userStatus', value: 'login' },
    ],
  }] };
}

async function openRole(browser, { origin, user, viewport }) {
  const context = await browser.newContext({
    baseURL: origin, storageState: roleState(origin, user), serviceWorkers: 'block', viewport,
  });
  try {
    return await context.newPage();
  } catch (error) {
    await context.close();
    throw error;
  }
}
module.exports = { login, openRole };
