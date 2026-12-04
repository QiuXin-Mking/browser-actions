const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const os = require('node:os');
const path = require('node:path');
const { execFile } = require('node:child_process');
const { promisify } = require('node:util');
const { createRunVideo, probeVideo } = require('../lib/run-video.cjs');
const exec = promisify(execFile);
async function clip(file, color) {
 await fs.mkdir(path.dirname(file), { recursive: true });
 await exec('ffmpeg', ['-hide_banner','-loglevel','error','-f','lavfi','-i','color=c=' + color + ':s=160x90:r=25','-t','0.24','-an','-c:v','libvpx','-deadline','realtime','-y',file]);
}
async function videos(directory) {
 const result=[];
 for (const entry of await fs.readdir(directory,{withFileTypes:true})) {
  const file=path.join(directory,entry.name);
  if(entry.isDirectory()) result.push(...await videos(file));
  else if(entry.name.endsWith('.webm')) result.push(file);
 }
 return result;
}
test('多个账户片段只保留一个总视频，并生成有序时间点', async () => {
 const directory=await fs.mkdtemp(path.join(os.tmpdir(),"browser video 'test-"));
 try {
  const first=path.join(directory,'account 1','first.webm');
  const second=path.join(directory,'account 2',"second's.webm");
  await clip(first,'red');await clip(second,'blue');
  const recorder=createRunVideo(directory);await recorder.checkTools();
  const one=await recorder.add(first,{account:'alice',id:'S01',title:'登录',status:'PASS',outputDir:path.dirname(first)});
  const two=await recorder.add(second,{account:'bob',id:'S02',title:'查询',status:'FAIL',outputDir:path.dirname(second)});
  assert.equal(one.videoStartSeconds,0);
  assert.equal(two.videoStartSeconds,one.videoEndSeconds);
  const report=await recorder.finish();
  assert.equal(report.chapters.length,2);
  assert.deepEqual(report.chapters.map(item=>item.account),['alice','bob']);
  assert.equal(report.chapters[1].status,'FAIL');
  assert.deepEqual(await videos(directory),[path.join(directory,'run.webm')]);
  assert.ok((await probeVideo(report.video)).duration>=0.4);
  const html=await fs.readFile(path.join(directory,'index.html'),'utf8');
  assert.equal((html.match(/<video /g)||[]).length,1);
  assert.equal((html.match(/data-seek=/g)||[]).length,2);
 } finally { await fs.rm(directory,{recursive:true,force:true}); }
});
test('合并失败会保留临时片段，不产生假的总视频', async () => {
 const directory=await fs.mkdtemp(path.join(os.tmpdir(),'browser-video-fail-'));
 try {
  const file=path.join(directory,'case','source.webm');await clip(file,'red');
  const recorder=createRunVideo(directory);
  await recorder.add(file,{account:'alice',id:'S01',title:'查询',status:'PASS',outputDir:path.dirname(file)});
  await fs.writeFile(file,'invalid media');
  await assert.rejects(()=>recorder.finish());
  await fs.access(file);
  await assert.rejects(()=>fs.access(path.join(directory,'run.webm')));
  assert.ok(!(await fs.readdir(directory)).some(name=>name.startsWith('.merge-')));
 } finally { await fs.rm(directory,{recursive:true,force:true}); }
});
