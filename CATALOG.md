# Playwright 能力目录

写好黑盒用例再查本页。按业务目标选择函数，从对应的 CommonJS 模块导入。旧的 `steps/*.cjs` 路径仍可用。页面由调用方持有，断言失败会抛错，停止当前流程。新场景先看[离线示例](./scripts/demo-publish.cjs)和[发布同步组合](./action-sets/publish-sync.cjs)。

## 从一个发布同步场景开始

在本仓库运行 `npm run demo:publish`。示例用内存服务和两个独立的 Chromium 窗口，左侧编辑、保存、审核并发布，右侧刷新两次。预期发布前仍为 33%，发布后为 36%。录像和事件在 `test-results/dual-*/`。这组数据只用于验证工具。

```js
const { publishSync } = require('./action-sets/publish-sync.cjs');
const { withDualRecording } = require('./recording/dual.cjs');

// target、users、outputDir 来自本次任务，凭据只在内存中传递。
async function recordCase(target, users, outputDir) {
  return withDualRecording({
    origin: target.origin, users, outputDir,
    title: target.lines + '线 / ' + target.uid + ' / 102',
  }, roles => publishSync({
    ...roles, target, before: 33,
    change: { board: '2', category: 'Seagrass', previous: 33, value: 36 },
  }));
}
```

- `target` 包含 `origin`、字符串 `uid`（保留前导零）、内部作业号 `id`、数字 `lines`（3 或 5）。打开页面只需前两项。业务写操作仅限 102，本机回环地址供离线演示。74 只读。
- 写入另需 `allowWrites: true` 和 `verifyFixture({origin, uid, id, lines, kind})`。任务方在每次调用时核实授权、UID 与内部作业号对应关系、样本归属和可重置性，确认后返回 `true`。不要用固定真值跳过检查。调用方负责既有环境的网络写入限制。工具不会自动驳回、重试或回滚。
- `users` 中的 `am`、`reader` 分别是已登录的发起者和核对者的完整 userInfo，包含 account 和 token。两个账号需不同。角色切换用对应页面，禁止在录制中输入密码或记录令牌。
- `change` 的 `board` 为左舷 `'2'` 或右舷 `'3'`，`category` 为 Seagrass 或 Rust。比例按整数百分数传入。`previous` 指检测原值，空行用 `null`。`before` 是独立指定的清洗原值。`value` 是保存目标值。三线默认审核前区，五线默认已有审核，按样本显式传 `audit` 可调整。
- `publishSync({am, reader, target, change, before, audit, note})` 会真实写入，要求样本未发布且满足审核条件。返回 `{uid, before, after}`。只通过函数显式调用，不加入单账号 CLI。报告缺少目标部位、出现多条同类别记录或提前同步时应停止。

## 登录和作业定位

| 模块及调用 | 前置与影响 | 返回及核对 |
|---|---|---|
| [身份](./steps/auth/index.cjs) `login(page, {username, password})` | 配有 baseURL 的空白页，提交登录 | 返回 account，核对登录响应、跳转和页面账号 |
| 同上 `openRole(browser, {origin, user})` | 已登录 userInfo，创建独立上下文，无业务写入 | 返回 Page，调用者关闭其 context。角色权限由任务核实 |
| [作业](./steps/job/index.cjs) `openJobList(page)` | 已登录，进入并重置作业列表 | 返回列表，核对表格 |
| 同上 `searchJob(page, {uid})` | 已登录，按完整 UID 查询 | 返回 job，含 id、uid、vesselName，核对唯一匹配 |
| 同上 `filterJobs(page, {field, value})` | 作业列表，字段 uid、vessel 或 imo | 返回列表，核对表格 |
| 同上 `filterJobStatus(page, {label, status})` | 作业列表，默认检测中 | 返回非空列表，核对状态和页面标签 |
| 同上 `changeJobPage(page, {number})` | 作业列表，可用页码 | 返回列表，核对页码选中和表格 |
| 同上 `searchCustomer(page, {name})` | 客户查询权限 | 返回名称及总数，核对英文名 |
| 同上 `searchVessel(page, {imo, name})` | 船舶查询权限 | 返回船名、长宽等，核对 IMO 和页面尺寸 |
| 同上 `readAppJob(page, {job})` | 员工 App 查阅权限 | 返回列表和详情摘要，仅验证接口 |

## 报告、概览、审核与发布

| 模块及调用 | 前置与影响 | 返回及核对 |
|---|---|---|
| [检测](./steps/inspection/index.cjs) `openInspectionReport(page, {job})` | 作业查询结果，读取常规检测报告 | 返回 UID、报告数和 URL，核对节点及概览 |
| 同上 `openInspectionByUid(am, target)`、`readInspection(am, target)` | 有权限的检测账号，后者需已打开 | 前者返回已核对 UID 和标题的页面，后者按 id 只读回查报告 |
| [清洗](./steps/cleaning/index.cjs) `openCleaningReport(reader, target, {refresh: true})`、`readCleaning(reader, target)` | 首次打开省略第三参，默认查看模式。刷新要求已在同一作业 | 返回页面或只读报告，核对 UID 或内部作业号 |
| [概览](./steps/summary/index.cjs) `editOverview(am, target, change)` | 未发布，核对原值，编辑或空行新增 | 核对输入值，尚未提交 |
| 同上 `saveOverview(am, target, change)` | 处于编辑态，确认写入 | 返回检测报告，核对页面值、持久化值及未发布状态 |
| 同上 `syncSummary(page, target, {kind, parts: ['2']})` 或 `{kind, restore: true}` | 三线结构化报告编辑权限，kind 为 inspection 或 clean。按部位写入或恢复整表自动刷新 | 核对选区、提交业务码和弹窗关闭，返回接口 data。另按用例重开核对模式、选中和未选中部位 |
| [发布](./steps/publish/index.cjs) `auditReport(am, target, {board})` | 指定侧板待审核，页面确认审核。三线前区或五线 L1 | 返回报告，核对审核通过且未发布 |
| 同上 `publishReport(am, target)` | 报告可发布，页面二次确认 | 返回报告，核对 PUT 业务码及已发布状态 |
| 同上 `rejectForSetup(am, target, {board})` | **仅备数**。录制前通过接口驳回已发布样本 | 返回报告，核对已撤销审核和发布。不能作为页面驳回证据 |

## 照片、PDF、业务断言和录制

| 模块及调用 | 前置与影响 | 返回及核对 |
|---|---|---|
| [照片](./steps/photo/index.cjs) `browsePhotoLibrary(page, {job})` | 报告页，job 带 outputDir，只读浏览并取消 | 返回照片数、解码数，输出截图 |
| 同上 `changePhoto(am, target, {board, emptySlot, newId})` | 当前侧板三线前区浅水或五线 L1。传入唯一空槽 Locator 和同作业未使用的数字照片 ID | 写入新增选片，返回回读的检测报告，核对整组照片 ID |
| 同上 `changePhoto(am, target, {board, oldId, newId})` 或 `{board, oldId}` | 已定位原图，替换或移除报告选片，保留图库原图 | 回读并核对整组 ID，不移除最后一张 |
| [照片位置](./assertions/photos.cjs) `photoSlots(report, lines)`、`assertPhotoSlots(report, lines, expected)` | 只读清洗报告对象 | 获取或比较洗前、洗后和水上照片位置。不含目标变化时用原快照，有变化时独立构造期望快照 |
| [检测](./steps/inspection/index.cjs) `previewPdf(page, {job})` | 检测页，job 带 outputDir，打开预览并切换布局 | 返回图片数和视图，核对模板、图片解码并截图 |
| [PDF](./assertions/pdf.cjs) `assertVesselSummary(page, {kind, id, name, imo, vesselType})` | 已打开同源预览。检测传内部 id，清洗传 UID | 返回船舶信息行，核对预览对象、摘要标题和主船型 |
| [概览断言](./assertions/overview.cjs) `assertRatio(page, target, {kind, board, category, expected})` | 已打开报告，清洗核对洗前，检测油漆按面积档显示 | 同时核对页面和持久化比例，返回报告。`ratioOf(report, change)` 单独读取百分数 |
| [双屏](./recording/dual.cjs) `withDualRecording(options, run)` | 见上方示例。独立 2560×1024 Xvfb 桌面，调用方传入脱敏标题和播报内容 | 回调接收 am、reader、异步 note。返回 result、dir、video，连续 MP4 和 events.json 同目录。异常保留 evidenceDir，完成录制不代表业务验收通过 |

新增公共能力时，同步补充本目录、离线用例和调用示例。运行 `npm run check`、`npm test`，录制改动另跑 `npm run demo:publish`。真实业务复验须单独核对环境、版本、授权与样本。
