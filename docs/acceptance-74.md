# 74 高频场景验收记录

本记录对应首次分段录像版本。当前已改为每次执行一个总视频，见[单视频验收](./single-video-acceptance.md)。

时间：2026-12-04 23:34（北京时间）。环境：`http://192.168.2.74`。账号：`Luna-am-qx`。样本：`QX01 / BASIC PEACE`。

结果：**10/10 通过，0 失败，0 跳过**。整批登录请求 1 次，各场景复用内存会话；每个场景独立页面、录像和截图。

- [交互结果页](../test-results/2026-12-04T15-34-43-962Z/account-01/index.html)
- [完整运行结果](../test-results/2026-12-04T15-34-43-962Z/account-01/suite.json)
- [可提交的脱敏证据摘要](./acceptance-74-evidence.json)
- [60 个高频动作候选](./action-catalog-74.md)

| 场景 | 验收目标 | 结果 | 关键实查 |
| --- | --- | --- | --- |
| S01 | 登录、权限菜单与初始作业列表 | PASS | 254 条作业，首屏 10 行 |
| S02 | 按 UID 搜索并核对唯一作业 | PASS | 唯一命中 QX01 / BASIC PEACE |
| S03 | 不存在的 UID 空列表与重置恢复 | PASS | ZZZZ 无结果，重置恢复 254 条 |
| S04 | 作业分页与检测中状态筛选 | PASS | 第二页 UID 不重复；检测中 3 条均为状态 5 |
| S05 | 客户配置按英文名查阅 | PASS | luna-test1 唯一命中 |
| S06 | 船舶库按 IMO 查询并核对船舶尺寸 | PASS | IMO 1083437，船长 229 米、船宽 32 米 |
| S07 | 检测报告节点及浏览器刷新回读 | PASS | 浏览器刷新后仍读取 QX01 检测报告 |
| S08 | 照片库加载、图片解码与取消关闭 | PASS | 2 张照片均解码成功；取消关闭 |
| S09 | PDF 真实模板预览与视图切换 | PASS | 251 张预览图片加载成功，网格/单列切换成功 |
| S10 | 员工 App 作业列表到详情查阅接口 | PASS | App 列表 225 条，分页第 4 页定位目标；详情一致 |

## PDF 预览

从产品“预览PDF”按钮进入真实 `/template/report/v1/preview/` iframe，核对绑定作业、船名、Fouling/Paint 章节、251 张图片解码以及网格/单列选中状态。已人工查看最终截图，封面与船图可见，文字清晰。此次没有执行 PDF 下载、重新生成或发布。

[PDF 预览截图](../test-results/2026-12-04T15-34-43-962Z/account-01/s09/result.png) · [执行录像](../test-results/2026-12-04T15-34-43-962Z/account-01/s09/run.webm)

## App 查阅

实际请求员工 App 的 `/api/cloud/v1/app/frontend/mobilization` 列表及目标详情，核对同一授权作业、船名、状态、进度和部位结构，未使用后台同名接口替代。此项是**App 真实查阅接口验收，不是 Flutter 客户 App 或原生 UI 自动化**。

[App 查阅断言结果](../test-results/2026-12-04T15-34-43-962Z/account-01/s10/result.json)

## 执行约束与验证

- 每次启动每个账户执行一次，场景不自动重试；缺失、失败或跳过均使整批失败。
- API 请求记录中除唯一一次登录 POST 外均为读取请求；最终批次无被拦截的业务写请求。
- 只读策略同时拒绝业务写方法和 `re_build` 等有重建语义的 GET。
- 10 个 WebM 视频均已在 Chromium 中加载解码，时长大于 0，分辨率为 1440×1000；每张截图均有有效 PNG 文件头。
- `npm run check`、`npm test`、`bash -n scripts/run.sh` 均通过。测试包含重复账户拒绝、失败不重试、结果不得漏算场景及只读请求策略。
- 录像、截图和完整运行记录保留本机并被 Git 忽略；账户密码配置也未提交。

## 一键复跑

Windows 双击 [run-74.cmd](../run-74.cmd)。WSL 运行：

```bash
cd /home/admin/code/browser-actions
bash scripts/run.sh --set high-frequency-74
```
