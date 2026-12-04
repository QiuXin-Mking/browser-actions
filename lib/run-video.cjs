const fs = require('node:fs/promises');
const path = require('node:path');
const { execFile } = require('node:child_process');
const { promisify } = require('node:util');
const exec = promisify(execFile);

function html(value) { return String(value ?? '').replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char])); }
function timeLabel(value) { const seconds = Math.floor(value); return String(Math.floor(seconds / 60)).padStart(2, '0') + ':' + String(seconds % 60).padStart(2, '0'); }
const seekScript = '<script>document.querySelectorAll("[data-seek]").forEach(button=>button.addEventListener("click",()=>{const video=document.getElementById("run-video");const seek=()=>{video.currentTime=Number(button.dataset.seek);video.play().catch(()=>{});video.scrollIntoView({behavior:"smooth",block:"center"});};if(video.readyState>=1)seek();else video.addEventListener("loadedmetadata",seek,{once:true});}));</script>';
function videoPlayer(directory, video) {
  if (!video) return '';
  const relative = path.relative(directory, video).split(path.sep).join('/');
  return '<video id="run-video" controls preload="metadata" src="' + html(relative) + '"></video>';
}
function chapterButton(result) {
  if (result.videoStartSeconds == null) return '';
  return '<button type="button" data-seek="' + result.videoStartSeconds + '">从 ' + timeLabel(result.videoStartSeconds) + ' 播放</button>';
}
async function probeVideo(file) {
  const { stdout } = await exec('ffprobe', ['-v', 'error', '-select_streams', 'v:0', '-show_entries', 'stream=codec_name,width,height:format=duration', '-of', 'json', file]);
  const data = JSON.parse(stdout);
  const stream = data.streams?.[0];
  const duration = Number(data.format?.duration);
  if (!stream || !Number.isFinite(duration) || duration <= 0) throw new Error('录像没有可用视频流或时长');
  return { duration, width: stream.width, height: stream.height, codec: stream.codec_name };
}
function createRunVideo(directory) {
  directory = path.resolve(directory);
  const video = path.join(directory, 'run.webm');
  const chapters = [];
  const segments = [];
  let total = 0;
  return {
    video,
    chapters,
    async checkTools() {
      try { await Promise.all([exec('ffmpeg', ['-version']), exec('ffprobe', ['-version'])]); }
      catch { throw new Error('缺少 Linux ffmpeg/ffprobe，请使用 scripts/run.sh 准备运行环境'); }
    },
    async add(file, { account, id, title, status, outputDir }) {
      file = path.resolve(file);
      if (!file.startsWith(directory + path.sep) || file === video) throw new Error('临时录像必须位于本次结果目录内');
      const media = await probeVideo(file);
      if (segments.length && ['codec', 'width', 'height'].some(key => media[key] !== segments[0].media[key])) throw new Error('录像片段格式不一致，无法无损合并');
      const chapter = { account, id, title, status, outputDir, video, videoStartSeconds: total, videoEndSeconds: Number((total + media.duration).toFixed(6)) };
      total = chapter.videoEndSeconds;
      chapters.push(chapter);
      segments.push({ file, media });
      return chapter;
    },
    async finish() {
      if (!segments.length) throw new Error('本次执行未生成录像');
      await fs.mkdir(directory, { recursive: true });
      const temporary = await fs.mkdtemp(path.join(directory, '.merge-'));
      try {
        // 固定相对文件名，避免拼接清单被原始路径中的空格或引号破坏。
        for (const [index, segment] of segments.entries()) await fs.symlink(segment.file, path.join(temporary, 'part-' + index + '.webm'));
        await fs.writeFile(path.join(temporary, 'inputs.txt'), segments.map((_, index) => 'file part-' + index + '.webm').join('\n') + '\n');
        await exec('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-nostdin', '-f', 'concat', '-safe', '0', '-i', 'inputs.txt', '-map', '0:v:0', '-an', '-c:v', 'copy', '-y', 'merged.webm'], { cwd: temporary, maxBuffer: 1024 * 1024 });
        const merged = path.join(temporary, 'merged.webm');
        const media = await probeVideo(merged);
        if (Math.abs(media.duration - total) > Math.max(0.25, segments.length * 0.05)) throw new Error('合并录像时长与全部片段不一致');
        await fs.rename(merged, video);
        const result = { status: 'PASS', video, durationSeconds: media.duration, chapters, chapterFile: path.join(directory, 'chapters.json') };
        await fs.writeFile(result.chapterFile, JSON.stringify(result, null, 2) + '\n');
        const cards = chapters.map(chapter => '<li><strong>' + html(chapter.account + ' · ' + chapter.id + ' ' + chapter.title) + '</strong> · ' + chapter.status + ' ' + chapterButton(chapter) + ' <a href="' + html(path.relative(directory, path.join(chapter.outputDir, 'result.png')).split(path.sep).join('/')) + '">截图</a></li>').join('');
        await fs.writeFile(path.join(directory, 'index.html'), '<!doctype html><html lang="zh-CN"><meta charset="utf-8"><title>本次执行总录像</title><style>body{max-width:1100px;margin:30px auto;padding:0 20px;font-family:system-ui}video{width:100%;max-height:70vh}li{margin:16px 0}button{margin-left:10px;cursor:pointer}</style><h1>本次执行总录像</h1><p>一个视频，按账户和场景的执行顺序播放。</p>' + videoPlayer(directory, video) + '<ol>' + cards + '</ol>' + seekScript + '</html>');
        // 验证完整总录像后才删除原片段；合并失败时原片段仍保留。
        for (const segment of segments) await fs.unlink(segment.file);
        return result;
      } finally {
        await fs.rm(temporary, { recursive: true, force: true });
      }
    },
  };
}
module.exports = { createRunVideo, probeVideo, videoPlayer, chapterButton, seekScript };
