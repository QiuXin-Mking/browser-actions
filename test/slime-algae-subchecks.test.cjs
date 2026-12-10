const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const os = require('node:os');
const path = require('node:path');
const { runSubchecks } = require('../lib/slime-algae-subchecks.cjs');
const { BlockedError } = require('../lib/slime-algae-assertions.cjs');

test('早期标签FAIL不短路后续独立模板/创建，全部证据落盘后整体FAIL', async () => {
  const outputDir = await fs.mkdtemp(path.join(os.tmpdir(), 'slime-subchecks-')); const visited = [];
  try {
    await assert.rejects(runSubchecks({ outputDir, redactError: () => '标签错误' }, [
      { id: 'old-label', run: async () => { visited.push('first'); throw new Error('private'); } },
      { id: 'creation', run: async () => { visited.push('second'); return { created: true }; } },
      { id: 'baseline', run: async () => { visited.push('third'); throw new BlockedError('missing'); } },
    ]), /old-label FAIL/);
    assert.deepEqual(visited, ['first', 'second', 'third']);
    const records = JSON.parse(await fs.readFile(path.join(outputDir, 'subchecks.json'), 'utf8'));
    assert.deepEqual(records.map(record => record.status), ['FAIL', 'PASS', 'BLOCKED']);
    assert.equal(records[0].error, '标签错误'); assert.equal(records[1].assertions.created, true);
    assert.equal(JSON.parse(await fs.readFile(path.join(outputDir, 'creation/result.json'), 'utf8')).status, 'PASS');
  } finally { await fs.rm(outputDir, { recursive: true, force: true }); }
});

test('缺前置子结果仍是BLOCKED，空列表/重复ID不能误PASS', async () => {
  const outputDir = await fs.mkdtemp(path.join(os.tmpdir(), 'slime-subchecks-'));
  try {
    await assert.rejects(runSubchecks({ outputDir }, [{ id: 'missing', run: () => { throw new BlockedError('未重置'); } }]), BlockedError);
    await assert.rejects(runSubchecks({ outputDir }, []), /非空/);
    await assert.rejects(runSubchecks({ outputDir }, [{ id: 'same' }, { id: 'same' }]), /唯一/);
  } finally { await fs.rm(outputDir, { recursive: true, force: true }); }
});
