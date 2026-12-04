# Browser Actions：元步骤与动作集合

把重复的浏览器验收拆成可复用的**元步骤**，再按业务目标组合成**动作集合**。Playwright 执行操作、核对结果，并录制本次执行过程。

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

**Windows：双击 [run.cmd](./run.cmd)。** 它仅通过 `wsl.exe` 启动仓库内的 Linux 脚本，默认使用 `Ubuntu-24.04` 发行版。首次自动安装锁定版本的 npm 依赖、Linux Chromium 与录像组件。缺少 Linux 系统库时会调用 Playwright 的 `install-deps chromium`，可能需要输入 Linux sudo 密码。随后输入业务账号和密码，密码不回显。

执行过程不依赖 Windows Node、Windows 浏览器或 Git Bash；依赖和浏览器缓存保存在 WSL 内，Git 操作也在 WSL 内进行。

默认地址 `http://192.168.2.102`，默认账号 `Luna-am-qx`，默认 UID `QX01`。默认集合为 `inspection-report`：登录 → 进入作业设置 → 搜索 UID → 打开检测报告节点，并验证页面内容。

在 WSL/Linux 终端中也可运行：

```bash
bash scripts/run.sh
bash scripts/run.sh --list
bash scripts/run.sh --set login-only
bash scripts/run.sh --set inspection-report --uid QX01 --close
```

默认完成后先保存录像，再打开已登录的最终页面供继续查看；关闭该窗口后脚本退出。`--close` 完成后直接关闭浏览器并退出。失败时保存证据并以非零状态退出。

| 环境变量 | 用途 |
| --- | --- |
| BASE_URL | 目标环境地址，默认 102 |
| LOGIN_USER | 登录账号，未设置时提示输入 |
| LOGIN_PASSWORD | 密码，未设置时隐藏输入，不需要写配置文件 |
| JOB_UID | 默认作业 UID，可由 `--uid` 覆盖 |
| BROWSER_PATH | 指定 Linux 浏览器可执行文件，默认使用 Playwright 配套 Chromium |
| BROWSER_ACTIONS_WSL_DISTRO | Windows 一键入口使用的 WSL 发行版，默认 Ubuntu-24.04 |
| KEEP_BROWSER_OPEN=0 | 执行完成后关闭浏览器，效果同 `--close` |

## 目录

- [元步骤](./steps/)：`login.cjs`、`search-job.cjs`、`open-inspection-report.cjs`。
- [动作集合](./action-sets/)：`login-only` 与 `inspection-report`。
- [统一运行器](./lib/runner.cjs)：管理页面、录像、截图和结果。
- [命令行入口](./run.cjs)：选择动作集合并接收参数。
- [一键脚本](./scripts/run.sh)：准备依赖、提示输入、执行集合。

## 结果与维护

每次运行建立独立的 `test-results/<时间戳>/`：

- `run.webm`：浏览器执行录像。
- `result.png`：完成或失败时的页面截图。
- `result.json`：PASS / FAIL、作业 UID、最终地址及证据路径。

登录态仅在内存中复用；本仓库不保存账号密码文件，也不采集带请求令牌的网络 Trace。录像、截图、登录态、依赖和运行结果通过 [.gitignore](./.gitignore) 排除在版本控制之外。

修改后先执行 `npm run check` 和 `bash -n scripts/run.sh` 检查语法，再通过实际动作集合验证行为。当前示例对应 Neptune 页面及接口；页面或权限发生变化时，步骤会明确失败，需要按实际契约更新。
