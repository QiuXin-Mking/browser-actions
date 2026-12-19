# Browser Actions：元步骤与动作集合

把重复的浏览器验收拆成可复用的**元步骤**，再按业务目标组合成**动作集合**。Playwright 执行操作、核对结果，并录制本次执行过程。

写完用例先查[能力目录](./CATALOG.md)，按业务目标复用步骤、断言和录制工具。已有扁平路径和单账号 CLI 保持兼容。双角色发布同步通过[独立组合函数](./action-sets/publish-sync.cjs)调用，避免单账号批次误触发写操作。

在 WSL/Linux 安装好 Playwright Chromium、Xvfb、xauth、FFmpeg（含 x11grab、drawtext、libx264）、文泉驿正黑和 DejaVu 字体后，运行 `npm run demo:publish`。它在随机回环端口启动内存样本，用两个真实 Chromium 窗口演示保存、审核、发布和清洗端刷新。原片和事件保存在 `test-results/dual-*/`，不读取业务账号，不访问业务环境。该演示只验证自动化工具。

## 两个概念

| 概念 | 含义 | 当前示例 |
| --- | --- | --- |
| 元步骤 | 最小的可复用业务步骤，完成一个明确目标 | 登录、搜索作业、打开检测报告 |
| 动作集合 | 为完成一次验收，按顺序组合多个元步骤 | 登录 → 搜索 QX01 → 打开检测报告 |

元步骤的粒度以可独立复用的业务目标为准。例如登录内部需要填写账号、填写密码、提交、验证四类操作，但这些操作共同完成“登录”这个元步骤。

### 元步骤约定

- 每个元步骤放在独立文件中，导出一个异步函数，显式接收 `page` 和参数。
- 元步骤共用调用方传入的页面和登录态，不自行启动或关闭浏览器。
- 每个步骤必须核对可观察的结果：接口业务码、匹配 UID、页面内容或选中节点；仅点击完成不算通过。
- 成功时返回后续步骤需要的数据；失败时抛错，停止当前动作集合。
- 参数和步骤结果显式传递，不依赖全局变量。密码、令牌不写入结果文件。
- 浏览器启动、录像、截图、结果保存由统一运行器处理。

### 动作集合示例

实际代码：[检测报告动作集合](./action-sets/inspection-report.cjs)。

```js
const identity = await login(page, { username, password });
const job = await searchJob(page, { uid: 'QX01' });
const report = await openInspectionReport(page, { job });
```

新增组合时，在 `action-sets/` 添加函数，并在[集合登记表](./action-sets/index.cjs)登记。可以复用任意现有步骤，也可以只执行登录。

## 一键执行

仓库、Node.js 20+、npm、Git 与 Playwright Chromium 均在 WSL/Linux 内运行。Windows 下需要安装 WSL，并启用 WSLg 以显示浏览器窗口。

**Windows：双击 [run.cmd](./run.cmd)。** 它仅通过 `wsl.exe` 启动仓库内的 Linux 脚本，默认使用 `Ubuntu-24.04` 发行版。首次自动安装锁定版本的 npm 依赖、Linux Chromium 与录像组件。缺少 Linux 系统库时会调用 Playwright 的 `install-deps chromium`，可能需要输入 Linux sudo 密码。业务账号密码直接读取本地固定配置，执行时不再询问。

执行过程不依赖 Windows Node、Windows 浏览器或 Git Bash；依赖和浏览器缓存保存在 WSL 内，Git 操作也在 WSL 内进行。

默认地址 `http://192.168.2.102`，本机已配置账号 `Luna-am-qx`，默认 UID `QX01`。默认集合为 `inspection-report`：登录 → 进入作业设置 → 搜索 UID → 打开检测报告节点，并验证页面内容。

### 固定账户与执行次数

账户列表保存在仓库根目录的 `accounts.local.json`，每项包含 `username` 与 `password`，格式参考[账户模板](./accounts.example.json)。本机已填入当前测试账号和密码，不需要再输入。新增账户时向数组追加一项即可。

每次启动按列表顺序串行执行，每个账户只执行一次；重复账户会在启动前被拒绝。一个账户失败后记录失败，再执行下一个账户，不自动重试。默认每个账户完成后关闭浏览器；本次全部账户执行结束后，无损合成为一个总视频，最终输出总账户数、成功数与失败数。

在 WSL/Linux 终端中也可运行：

```bash
bash scripts/run.sh
bash scripts/run.sh --list
bash scripts/run.sh --set login-only
bash scripts/run.sh --set inspection-report --uid QX01
bash scripts/run.sh --accounts accounts.local.json
bash scripts/run.sh --set login-only --keep-open
```

`--keep-open` 可在每个账户完成后停留于最终页面供人工查看，关闭窗口后继续下一个账户。`--close` 保留为强制关闭选项。任一账户失败时，批次执行完成后返回非零状态。

| 环境变量 | 用途 |
| --- | --- |
| BASE_URL | 目标环境地址，默认 102 |
| LOGIN_USER | 可选：与 LOGIN_PASSWORD 一起覆盖账户配置，仅执行该账户 |
| LOGIN_PASSWORD | 可选：环境变量覆盖的密码；默认读取本地账户配置 |
| JOB_UID | 默认作业 UID，可由 `--uid` 覆盖 |
| BROWSER_PATH | 指定 Linux 浏览器可执行文件，默认使用 Playwright 配套 Chromium |
| BROWSER_ACTIONS_WSL_DISTRO | Windows 一键入口使用的 WSL 发行版，默认 Ubuntu-24.04 |
| KEEP_BROWSER_OPEN=1 | 完成后停留供查看，效果同 `--keep-open` |

## 74 高频 10 场景

Windows 双击 [run-74.cmd](./run-74.cmd)，或在 WSL 执行：

```bash
bash scripts/run.sh --set high-frequency-74
```

该集合默认访问 `http://192.168.2.74`，使用固定账户列表；每个账户只登录一次，随后 10 个场景复用内存登录态、使用独立页面和截图，整次执行只输出一个总视频。默认集合仍为原来的 102 检测报告流程。

| 场景 | 验证目标 |
| --- | --- |
| S01 | 登录、权限菜单及初始作业列表 |
| S02 | UID 唯一查询与船名核对 |
| S03 | 无结果空状态与重置恢复 |
| S04 | 分页不重复及检测中状态筛选 |
| S05 | 客户英文名查询 |
| S06 | 船舶 IMO、船名与尺寸 |
| S07 | 检测报告节点及浏览器刷新回读 |
| S08 | 照片库计数、图片解码及取消关闭 |
| S09 | PDF 真实模板预览、正文图片及网格/单列切换 |
| S10 | 员工 App 独立列表到详情查阅接口 |

当前样本为 `QX01 / BASIC PEACE`、IMO `1083437`、客户 `luna-test1`。场景数据集中在[集合登记表](./action-sets/index.cjs)；更换样本时更新这里。每次运行每个场景执行一次，不自动重试。

74 模式拦截业务写请求和重建型 GET。App 场景的验收范围为真实查阅接口，**不包含原生 App UI**；PDF 场景不包含下载/重新生成。完整动作候选见[动作目录](./docs/action-catalog-74.md)，本次实测见[验收记录](./docs/acceptance-74.md)。

运行根目录的 `run.webm` 包含本次所有账户和场景，`index.html` 提供一个播放器与场景时间点跳转，`chapters.json` 保存开始和结束时间。账户目录仍生成 `suite.json` 和场景截图、断言、API 路径记录，所有场景均引用同一个总视频。失败、未执行或缺失任何场景，整套结果都不会标为通过。

## Slime-Algae 30 条系统用例

已提供独立的 [Slime-Algae Playwright 入口与覆盖说明](./docs/slime-algae.md)。复用现有登录、UID 搜索、报告页面和录像，支持报告展示、编辑保存、客户 App 接口、下载文件名及 PDF 模板检查。默认 102 只读；写场景需显式开启，缺少样本或外部基线会记录 `BLOCKED`。

```bash
npm run test:slime-algae -- --fixtures fixtures/slime-algae.local.json --plan
npm run test:slime-algae -- --fixtures fixtures/slime-algae.local.json --cases T1,T6,T8,T12,T14
```

配置模板见 [slime-algae.example.json](./fixtures/slime-algae.example.json)。完整矩阵逐条说明自动化范围；原生 App、发布审核生命周期和数据库零变更仍有独立前置。

## 目录

- [元步骤](./steps/)：`login.cjs`、`search-job.cjs`、`open-inspection-report.cjs`。
- [动作集合](./action-sets/)：`login-only` 与 `inspection-report`。
- [统一运行器](./lib/runner.cjs)：管理页面、录像、截图和结果。
- [命令行入口](./run.cjs)：选择动作集合并接收参数。
- [一键脚本](./scripts/run.sh)：准备依赖并执行集合。

## 单账号 CLI 的结果与维护

当前录像策略及实测记录见[单视频验收](./docs/single-video-acceptance.md)。

报告交互使用本地HTTP地址打开。文件预览器中的UNC/file链接可能无法播放视频或跳转附件。在WSL中运行：

```bash
npm run serve-report -- --run test-results/slime-algae-2026-12-10T03-30-06-438Z --port 9325
# --port 0 可由系统分配空闲端口；复制终端打印的 REPORT_URL。
```

服务在前台运行，仅绑定`127.0.0.1`，停止时按Ctrl+C。不登录、不重跑测试、不改报告文件；仅开放指定的单份`test-results`报告目录，没有目录列表。HTML、视频、截图和JSON使用原相对链接；视频GET支持单字节范围请求以播放和章节seek，HEAD仅返回完整文件元数据。路径穿越和越出报告根的符号链接均拒绝。入口见[serve-report.cjs](./serve-report.cjs)。

每次运行建立独立的 `test-results/<时间戳>/`：

- `run.webm`：**本次执行唯一的总视频**，按账户与场景顺序无损合并。
- `index.html`：一个播放器，点击场景时间点即可跳转。
- `chapters.json`：各场景在总视频中的起止秒数。
- `summary.json`：账户结果和总视频生成状态。

每个账户的其他证据保存在 `account-01/`、`account-02/` 等子目录，十场景集合再按 `s01/` 到 `s10/` 分目录：

- `result.png`：完成或失败时的页面截图。
- `result.json`：PASS / FAIL、作业 UID、最终地址及证据路径。

录制过程使用临时片段保持场景隔离；总视频验证成功后删除临时片段。合并失败时保留片段并将整批标为失败，方便排查。首次使用会在 WSL 内准备系统 `ffmpeg`/`ffprobe`。

账户密码固定保存在本机的 `accounts.local.json`，此文件通过 [.gitignore](./.gitignore) 排除在版本控制之外。仓库仅提交空密码模板。登录态仅在内存中复用，不采集带请求令牌的网络 Trace；录像、截图、登录态、依赖和运行结果也不提交。

修改后先执行 `npm run check`、`npm test` 和 `bash -n scripts/run.sh`，再通过实际动作集合验证行为。当前示例对应 Neptune 页面及接口；页面或权限发生变化时，步骤会明确失败，需要按实际契约更新。
