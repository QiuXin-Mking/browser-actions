const fs = require('node:fs/promises');

function validateAccounts(accounts) {
  if (!Array.isArray(accounts) || !accounts.length) throw new Error('账户配置必须是非空数组');
  const seen = new Set();
  return accounts.map((account, index) => {
    if (!account || typeof account.username !== 'string' || !account.username.trim() || typeof account.password !== 'string' || !account.password) {
      throw new Error('账户配置第 ' + (index + 1) + ' 项需要非空 username 和 password');
    }
    const username = account.username.trim();
    const key = username.toLowerCase();
    if (seen.has(key)) throw new Error('账户重复：' + username + '，每个账户只配置一次');
    seen.add(key);
    return { username, password: account.password };
  });
}

async function loadAccounts(file) {
  let text;
  try { text = await fs.readFile(file, 'utf8'); }
  catch (error) {
    if (error.code === 'ENOENT') throw new Error('缺少本地账户配置 accounts.local.json，请参考 accounts.example.json');
    throw error;
  }
  let accounts;
  try { accounts = JSON.parse(text); }
  catch { throw new Error('账户配置不是合法 JSON'); }
  return validateAccounts(accounts);
}
module.exports = { loadAccounts, validateAccounts };
