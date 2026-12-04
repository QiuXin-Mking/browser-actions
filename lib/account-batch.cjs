// 串行执行；每个账户只调用一次，失败后记录并继续下一个账户。
async function runAccounts(accounts, runAccount) {
  const results = [];
  for (const [index, account] of accounts.entries()) {
    try {
      const report = await runAccount(account, index);
      results.push({ ...report, account: account.username, status: 'PASS' });
    } catch (error) {
      let message = error instanceof Error ? error.message : '执行失败';
      for (const item of accounts) message = message.replaceAll(item.password, '[REDACTED]');
      results.push({ account: account.username, status: 'FAIL', error: message });
    }
  }
  const passed = results.filter(result => result.status === 'PASS').length;
  return { status: passed === accounts.length ? 'PASS' : 'FAIL', attempted: accounts.length, passed, failed: accounts.length - passed, results };
}
module.exports = { runAccounts };
