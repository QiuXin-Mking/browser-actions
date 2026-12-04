const { parseArgs } = require('node:util');
const { actionSets } = require('./action-sets/index.cjs');
const { runFlow } = require('./lib/runner.cjs');

async function main(args = process.argv.slice(2)) {
  const { values } = parseArgs({ args, options: {
    set: { type: 'string', default: 'inspection-report' },
    uid: { type: 'string' },
    close: { type: 'boolean', default: false },
    list: { type: 'boolean', default: false },
    help: { type: 'boolean', short: 'h', default: false },
  } });
  if (values.help) {
    console.log('Usage: bash scripts/run.sh [--set NAME] [--uid QX01] [--close] [--list]');
    return;
  }
  if (values.list) {
    for (const [name, entry] of Object.entries(actionSets)) console.log(name + '  ' + entry.description);
    return;
  }
  if (!Object.hasOwn(actionSets, values.set)) throw new Error('未知动作集合：' + values.set + '。用 --list 查看可用集合');
  if (!process.env.LOGIN_PASSWORD) throw new Error('请双击 run.cmd 或使用 bash scripts/run.sh 输入密码');
  return runFlow(actionSets[values.set].run, {
    params: {
      username: process.env.LOGIN_USER || 'Luna-am-qx',
      password: process.env.LOGIN_PASSWORD,
      uid: values.uid || process.env.JOB_UID || 'QX01',
      baseURL: process.env.BASE_URL || 'http://192.168.2.102',
    },
    keepOpen: !values.close && process.env.KEEP_BROWSER_OPEN !== '0',
    executablePath: process.env.BROWSER_PATH,
    actionSet: values.set,
  });
}
if (require.main === module) main().catch(error => { console.error(error.message); process.exitCode = 1; });
module.exports = { main };
