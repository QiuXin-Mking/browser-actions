// Tokens/passwords arrive over stdin from the local DPAPI access bridge, never argv/files.
const assert = require('node:assert/strict');
const { main } = require('./slime-algae.cjs');
function applyCredentials(value, env = process.env) {
  assert.equal(value.environment, '192.168.2.102');
  for (const key of ['username', 'password', 'clientToken']) assert.ok(typeof value[key] === 'string' && value[key], '缺少内存登录字段');
  if (value.secondaryToken) { assert.equal(typeof value.secondaryToken, 'string'); env.SLIME_SECONDARY_CLOUD_TOKEN = value.secondaryToken; }
  if (value.previewPreconditions) env.SLIME_PREVIEW_PRECONDITIONS = JSON.stringify(value.previewPreconditions);
  if (value.cleanPreconditions) env.SLIME_CLEAN_PRECONDITIONS = JSON.stringify(value.cleanPreconditions);
  env.LOGIN_USER = value.username; env.LOGIN_PASSWORD = value.password;
  env.SLIME_CLIENT_APP_TOKEN = value.clientToken; env.BASE_URL = 'http://192.168.2.102';
}
async function run() {
  let input = ''; for await (const chunk of process.stdin) { input += chunk; assert.ok(input.length < 65536); }
  applyCredentials(JSON.parse(input)); input = '';
  await main();
}
if (require.main === module) run().catch(() => { console.error('安全登录桥接或套件启动失败（凭据不输出）'); process.exitCode = 1; });
module.exports = { applyCredentials };
