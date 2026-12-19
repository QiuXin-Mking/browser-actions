const fs = require('node:fs');
const path = require('node:path');
const { Script } = require('node:vm');
const root = path.join(__dirname, '..');
let count = 0;
function check(directory) {
  for (const entry of fs.readdirSync(path.join(root, directory), { withFileTypes: true })) {
    const file = path.join(directory, entry.name);
    if (entry.isDirectory() && directory) check(file);
    if (!entry.isFile() || !file.endsWith('.cjs')) continue;
    new Script(fs.readFileSync(path.join(root, file), 'utf8'), { filename: file });
    count += 1;
  }
}
for (const directory of ['', 'lib', 'steps', 'action-sets', 'scripts', 'test', 'scenarios', 'assertions', 'recording']) check(directory);
console.log('Syntax OK: ' + count + ' files');
