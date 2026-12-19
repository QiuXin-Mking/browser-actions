const { fixture } = require('../test/fixtures/publish.cjs');
const { publishSync } = require('../action-sets/publish-sync.cjs');
const { withDualRecording } = require('../recording/dual.cjs');

async function demo() {
  const f = await fixture({ lines: 3 });
  try {
    const capture = await withDualRecording({
      origin: f.target.origin, users: f.users, outputDir: 'test-results',
      title: '三线 / 0ABC / 离线示例',
    }, roles => publishSync({ ...f, ...roles }));
    console.log(capture.video, capture.result);
  } finally {
    f.close();
  }
}
demo().catch(error => { console.error(error); process.exitCode = 1; });
