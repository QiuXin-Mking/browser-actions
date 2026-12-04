const test = require('node:test');
const assert = require('node:assert/strict');
const { validateAccounts } = require('../lib/accounts.cjs');
const { runAccounts } = require('../lib/account-batch.cjs');

test('重复账户在执行前被拒绝，不会重复登录', () => {
  assert.throws(() => validateAccounts([
    { username: 'Alice', password: 'fixture-one' },
    { username: ' alice ', password: 'fixture-two' },
  ]), /账户重复/);
  assert.throws(() => validateAccounts([{ username: 'alice', password: '' }]), /非空/);
});

test('失败不重试，后续账户仍各执行一次，结果不含密码', async () => {
  const accounts = validateAccounts([
    { username: 'alice', password: 'fixture-one' },
    { username: 'bob', password: 'fixture-two' },
  ]);
  const calls = [];
  const summary = await runAccounts(accounts, async account => {
    calls.push(account.username);
    if (account.username === 'alice') throw new Error('模拟失败 ' + account.password);
    return { uid: 'QX01' };
  });
  assert.deepEqual(calls, ['alice', 'bob']);
  assert.equal(summary.attempted, 2);
  assert.equal(summary.passed, 1);
  assert.equal(summary.failed, 1);
  assert.equal(summary.status, 'FAIL');
  assert.equal(summary.results[0].error, '模拟失败 [REDACTED]');
  assert.equal(summary.results[1].status, 'PASS');
  assert.ok(!JSON.stringify(summary).includes('fixture-one'));
});
