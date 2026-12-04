const { createRunVideo } = require('./lib/run-video.cjs');
const { runSuite } = require('./lib/suite-runner.cjs');
const { parseArgs } = require('node:util');
const fs = require('node:fs/promises');
const path = require('node:path');
const { actionSets } = require('./action-sets/index.cjs');
const { runFlow } = require('./lib/runner.cjs');
const { loadAccounts, validateAccounts } = require('./lib/accounts.cjs');
const { runAccounts } = require('./lib/account-batch.cjs');

async function main(args = process.argv.slice(2)) {
  const { values } = parseArgs({ args, options: {
    set: { type: 'string', default: 'inspection-report' },
    uid: { type: 'string' },
    accounts: { type: 'string' },
    close: { type: 'boolean', default: false },
    'keep-open': { type: 'boolean', default: false },
    list: { type: 'boolean', default: false },
    help: { type: 'boolean', short: 'h', default: false },
  } });
  if (values.help) {
    console.log('Usage: bash scripts/run.sh [--set NAME] [--uid QX01] [--accounts FILE] [--keep-open] [--close] [--list]');
    return;
  }
  if (values.list) {
    for (const [name, entry] of Object.entries(actionSets)) console.log(name + '  ' + entry.description);
    return;
  }
  if (!Object.hasOwn(actionSets, values.set)) throw new Error('未知动作集合：' + values.set + '。用 --list 查看可用集合');
  const accounts = !values.accounts && (process.env.LOGIN_USER || process.env.LOGIN_PASSWORD)
    ? validateAccounts([{ username: process.env.LOGIN_USER || 'Luna-am-qx', password: process.env.LOGIN_PASSWORD }])
    : await loadAccounts(values.accounts ? path.resolve(values.accounts) : path.join(__dirname, 'accounts.local.json'));
  const directory = path.join(__dirname, 'test-results', new Date().toISOString().replace(/[:.]/g, '-'));
  await fs.mkdir(directory, { recursive: true });
  const recording = createRunVideo(directory);
  await recording.checkTools();
  const summary = await runAccounts(accounts, async (account, index) => {
    console.log('账户 ' + (index + 1) + '/' + accounts.length + '：' + account.username + '（执行一次）');
    const entry = actionSets[values.set];
    const execute = entry.suite ? runSuite : runFlow;
    return execute(entry.suite || entry.run, {
      params: {
        ...entry.fixtures,
        username: account.username,
        password: account.password,
        uid: values.uid || process.env.JOB_UID || 'QX01',
        baseURL: process.env.BASE_URL || entry.defaultBaseURL || 'http://192.168.2.102',
      },
      outputDir: path.join(directory, 'account-' + String(index + 1).padStart(2, '0')),
      keepOpen: !values.close && (values['keep-open'] || process.env.KEEP_BROWSER_OPEN === '1'),
      executablePath: process.env.BROWSER_PATH,
      actionSet: values.set,
      recording,
    });
  });
  try {
    summary.recording = await recording.finish();
    console.log('总视频：' + summary.recording.video);
    console.log('录像结果页：' + path.join(directory, 'index.html'));
  } catch (error) {
    summary.status = 'FAIL';
    summary.recording = { status: 'FAIL', error: error.message };
    console.error('录像合并失败，临时片段已保留：' + error.message);
  }
  await fs.writeFile(path.join(directory, 'summary.json'), JSON.stringify(summary, null, 2) + '\n');
  console.log('完成：' + summary.attempted + ' 个账户，成功 ' + summary.passed + '，失败 ' + summary.failed);
  console.log('汇总：' + path.join(directory, 'summary.json'));
  if (summary.failed || summary.recording.status !== 'PASS') process.exitCode = 1;
  return summary;
}
if (require.main === module) main().catch(error => { console.error(error.message); process.exitCode = 1; });
module.exports = { main };
