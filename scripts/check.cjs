const fs = require('node:fs');
const path = require('node:path');
const { Script } = require('node:vm');
const root = path.join(__dirname, '..');
let count = 0;
for (const directory of ['', 'lib', 'steps', 'action-sets', 'scripts', 'test', 'scenarios']) {
  for (const file of fs.readdirSync(path.join(root, directory))) {
    if (!file.endsWith('.cjs')) continue;
    new Script(fs.readFileSync(path.join(root, directory, file), 'utf8'), { filename: path.join(directory, file) });
    count += 1;
  }
}
console.log('Syntax OK: ' + count + ' files');
