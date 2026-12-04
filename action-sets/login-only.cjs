const { login } = require('../steps/login.cjs');

async function loginOnly(page, params) {
  const identity = await login(page, params);
  return { ...identity, url: page.url() };
}
module.exports = { loginOnly };
