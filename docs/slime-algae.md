# Slime-Algae 系统用例自动化

对应工作区 [30 条系统用例](../../.specrune/tasks/12-09-slime-algae-class-merge/system-test-cases.md)。入口是 [slime-algae.cjs](../slime-algae.cjs)，复用本仓库的登录、UID 搜索、报告打开、截图和单视频合并；现有 `high-frequency-74` 集合保持原行为。

## 执行

本轮现成样本可使用[102 合成配置](../fixtures/slime-algae.synthetic-102.json)，准备方法见工作区的[基础样本工具](../../tool/slime_algae_playwright_fixtures.md)、[客户/量化/生命周期扩展](../../tool/slime_algae_unblock_fixtures.md)与[自动汇总/清洗创建扩展](../../tool/slime_algae_expansion_fixtures.md)。使用该配置时按 T 编号全量顺序执行，复跑写场景前先重置本套样本；合成输入和部分覆盖边界已写在配置说明中。

依赖与浏览器沿用原仓库 WSL/Linux 环境（Node 20+、`npm ci`、Playwright Chromium；录像还需 ffmpeg/ffprobe）。在 WSL 终端进入 `browser-actions`：

```bash
cp fixtures/slime-algae.example.json fixtures/slime-algae.local.json
# 编辑 local.json：填入真实测试 UID、部位及独立预期。空 UID 不执行任何业务操作。
npm run test:slime-algae -- --list
npm run test:slime-algae -- --fixtures fixtures/slime-algae.local.json --plan
npm run test:slime-algae -- --fixtures fixtures/slime-algae.local.json

# 先执行只读子集；默认 headless，默认录制本次唯一总视频。
npm run test:slime-algae -- --cases T1,T2,T3,T4,T6,T8,T12,T13,T14,T16,T30
# 保存、重建和打包使用独立的 102 测试 UID。显式开启写入；不自动重试。
npm run test:slime-algae -- --cases T7,T9,T10,T11,T15,T17,T18,T19,T20,T23,T27 --allow-writes
# 无需录像时可用 --no-video；可用 --headed 观察过程。
```

默认目标 `http://192.168.2.102`；`--base-url` 或 `BASE_URL` 可覆盖只读目标。开启 `--allow-writes` 时主机必须**严格等于** `192.168.2.102`，各场景只放行必需的写接口。74 及跨源业务写请求始终拒绝。

账户复用 `accounts.local.json` 或 `LOGIN_USER` / `LOGIN_PASSWORD`，本套件要求单账户，避免多账户重复修改同一测试作业。客户 App 的 T21/T22 另需有效的 `SLIME_CLIENT_APP_TOKEN` 环境变量；后台 token 不可替代客户会话。不要把令牌写入 fixtures。Windows 可使用工作区的 `tool/slime_algae_run.py -- --fixtures fixtures/slime-algae.synthetic-102.json --allow-writes`：读取本机 DPAPI 中已有 AM/客户账号，经正常 JWT 登录，再把密码和令牌通过 stdin 送入 WSL（不写 argv/文件）。另取得已有 Leo 会话，仅用于 T27 无权限只读检查。该桥固定102，不修改账号或角色。

缺少样本、外部基线或未启用写入，结果为 `BLOCKED`；断言失败为 `FAIL`。任意 `BLOCKED` / `FAIL` 返回非零退出码。`--plan` 仅生成 `NOT_RUN` 计划，不代表前置或用例通过。指定 `--cases` 时结果明确标注子集，不能解释为全 30 条通过。

## 样本与独立预期

配置示例见 [fixtures/slime-algae.example.json](../fixtures/slime-algae.example.json)。`targets` 使用业务含义命名，`cases.Tn.target` 可覆盖默认目标。

```json
{
  "synthetic": true,
  "targets": {
    "newMixed": {
      "uid": "填写专用测试UID",
      "partId": "2",
      "partLabel": "Port Side",
      "rawItems": [{"type": 4, "ratio": 0.05}, {"type": 5, "ratio": 0.10}],
      "displayItems": [{"type": 4, "ratio": 0.15}],
      "names": {"6": "Barnacles"}
    }
  },
  "cases": {"T4": {"expectedRating": 2}}
}
```

- `partId` / `subId` 精确定位接口结论；`partLabel` 是表格内完整部位名，避免用全页文字误认其他部位。原始/展示比例单位均为 0～1。
- `rawItems` 声明样本前置；`displayItems`、`expectedRating`、`expectedText` 是独立期望，不能从当前被测响应自动复制成期望。
- T2 需要 Slime-only / Algae-only 两个目标；其实际NTS模板由T26独立的 `single-slime` / `single-algae` 子检查逐部位验证，不因T2 UI失败而跳过。
- T3 分开记录 `manual-overview` 与 `automatic-slot`。手工QX34与自动Overview均保留全部合并项目，不把照片摘要的四条上限强加到Overview。QX47启用真实auto-follow、存储结论为空，只有6种受控原始照片输入；独立断言逐线L3先合并4/5，再保留4项（API合并原比例`.0551+.1009=.156`、Seagrass `.05`、Tubeworms `.04`、Mussels `.03`；模板显示15%/5%/4%/3%），不是把当前响应复制为预期。T26另独立核对实际NTS自动Overview五项与显示取整；现样本未找到LINE四项摘要的NTS可见消费面，不能对逐照片原始明细格强加四项。不执行AI识别模型。
- 写场景用独立 UID：`newInsert`（空结论）、`newEdit`、`newOtherEdit`、`historicalEdit`、`historicalRebuild`。T7/T10/T11/T15 写前必须填 `afterItems`；T7/T10 还需 `expectedRating`。写后重新 GET，核对实际 payload 与回读数据。本套件保留写后的测试数据，不做自动数据库回滚。
- 清洗/预览目标填写 `kind: "clean" / "preview"`；清洗还可填 `phase: "before" / "after"`。`parent` 指向同 UID 检测目标，比较继承标志。T17/T18新增QX43/46清洗Mongo不存在快照→正常GET懒创建并继承→重复读取不翻转；旧QX31/32的内容检查作为另一子项保留。新工具仅移除43/46自有clean文档，安全桥窄查未取消、未删除的QX/test源作业及absence；这不是“开始清洗”操作，也不改清洗状态以造通过。T19 可配置 `insertPhoto: true`，GET 走真实预检懒创建，随后仅向该测试报告插入指定照片，核对预检专用 text-only 原文/投影；预览并非结构化 items 协议。公开配置开启 `verifyCreation`：安全桥启动时窄查9041/42的QX/test命名空间和Mongo不存在状态，经stdin传递新鲜快照，T19保存证据再调用真实GET创建；已有预检时须重置本组，否则BLOCKED。浏览器本身不直连Mongo。
- T5 配置三路同参数目标（新 Algae、新 Slime、历史 Algae）与独立 explicit-tier 量化模型预期，且新旧整数结果必须不同。运行时核对唯一照片、原始物种/比例、无钙沉积额外输入和选定部位；不从当前报告节油输出生成预期。
- T27 仅允许 QX45/46，逐次写前实时核对 `is_published_client_app=false`，只允许发布、指定 L3 驳回与审核；验证新旧标志不变。当前用户完成真实发布/驳回/未审发布拒绝/复审/重发/撤回/再发，既有另一角色只做无权限读取，不代表完整角色矩阵或真实通知外发。
- PDF 模板检查另需 `pdfSelector`（真实 NTS iframe 中唯一的部位结论区域 CSS）和 `expectedPdfText` 片段；不能全页排除 Slime/Algae，因为保留的页底图例仍可能包含旧标签。
- 照片检查需 `photoId`、`photoTab`，并为新/历史两个作业各准备同部位 5% + 10% 照片。照片位于特定检测线时配置可选 `photoLine: "L3"`（也支持 `"ALL"`）：切换部位后精确点击该线按钮，避免沿用船图的旧 line=0 查询；未配置时保留页面默认线。T23 检查实际单张下载建议文件名与 ZIP 目录内**同一照片**的文件名，而非仅检查 ZIP 包名。打包可能耗时，场景最长七分钟。
- `synthetic: true` 表示人为准备的报告输入；结果不证明 AI 真实识别、新报告创建默认值或未执行的发布流程。
- T23/T24 的照片必须被当前照片库读取链路识别为有原始评级，卡片存在可悬停的评级角标。仅向数据库插入合成 AI 文档，不代表该读取链路已消费；缺少角标会记录 `BLOCKED`。角标存在时的操作错误、物种/比例不符仍为 `FAIL`。

## 逐条覆盖范围

`PASS` 仅表示下表的自动化检查通过。原手工用例涉及额外表面时，仍需相应证据。

| 用例 | 自动检查 | 仍需的样本 / 范围限制 |
| --- | --- | --- |
| T1 | 原始 5%+10%、展示 type4=15%、表格唯一行 | PDF 另由 T26 检查 |
| T2 | 仅Slime、仅Algae的API与表格 | 两种实际NTS Location行由T26独立子结果记录；不生成持久PDF |
| T3 | 独立手工Overview；QX47真实自动Overview全量项目与逐线L3先合并再截4项 | 自动NTS Overview五项由T26独立记录；LINE四项模板未验证，AI输入合成 |
| T4 | 原始仅 type5=10%、响应评级、表格 R 等级 | 必须独立指定微观评级预期；synthetic 不证明 AI 模型输出 |
| T5 | 新 Algae/Slime 与历史 Algae 三路真实 API，唯一受控照片及独立模型 tier8→4% / tier7→5% 对照 | 合成 AI 输入，不执行识别模型；量化模型参数/系数版本固定于 fixture |
| T6 | 真实编辑下拉只含合并项、无独立 4/5 名字 | 新报告结构化表格 |
| T7 | 新增行、选择合并项、15%、实际保存 payload type4、回读与评级 | 使用空结论专用 UID |
| T8 | 编辑只一条合并行及15% | 新报告混合项样本 |
| T9 | 不修改确认、无写请求、刷新回读原4/5与评级 | 真实组件未修改不发保存；未直接查 Mongo |
| T10 | 修改合并行、提交与回读只含type4、比例与评级 | 独立写样本 |
| T11 | 只改 Barnacles，提交/回读保留原4/5 | 独立写样本 |
| T12 | 历史原始两条、表格5%与10%、无合并标签 | PDF 另由 T26 检查 |
| T13 | 历史评级与独立 `baselineRating` 比较 | 需部署前基线；synthetic 种子仅证明保留输入评级 |
| T14 | 历史编辑下拉两个选项 | 历史结构化表格 |
| T15 | 历史 Algae 改比例、实际 payload 与回读仍type5 | 独立写样本；不覆盖其他照片图标入口 |
| T16 | CLOUD 返回历史flag及无非空display字段 | protobuf省略或空数组均合法；CLIENT_APP由T22检查 |
| T17 | 新清洗absence→真实GET懒创建/继承/重复读；既有新清洗合并投影另独立记录 | 不执行“开始清洗”动作、不验清洗PDF；Mongo前置独立采集，浏览器不直连DB |
| T18 | 历史清洗absence→真实GET懒创建/继承false/重复读；既有原数据另记录 | 不执行“开始清洗”动作/清洗PDF；评级另需基线 |
| T19 | 安全桥只读证实新旧预检不存在→正常GET创建并继承、指定照片插入、原始4/5文本与合并 display_value | text-only 协议；Mongo前置由独立窄查而非浏览器采集，不验 PDF |
| T20 | 真实历史重建GET后再次读取，flag与历史投影保持 | 独立102重建样本 |
| T21 | 真正客户 `/api/client-app/v1/inspection_report` 新报告投影 | 独立客户令牌、已发布样本；不代表原生App/H5 UI |
| T22 | 同客户入口历史原4/5，无投影 | 同上 |
| T23 | 新旧照片单张下载、部位打包 ZIP 内同照片合并文件名 | 双样本、下载权限；写开关允许创建打包任务 |
| T24 | 照片卡片悬停原 Slime/Algae，逐行绑定各自比例 | 独立 `expectedHoverRows: [{"label":"Slime","percent":5},{"label":"Algae","percent":10}]`；图片有评级角标 |
| T25 | 下载旧PDF、验证PDF头及部署前SHA256 | 必须有可信旧文件基线；字节相同证明旧文件未变 |
| T26 | 六路独立NTS：新/旧混合、单Slime、单Algae、历史纯文本原句、自动Overview五项 | 模板渲染，不执行落盘PDF；Location逐部位定位，历史原句取textContent |
| T27 | 新旧隔离报告真实发布、L3驳回、未审发布拒绝、复审、重发、撤回再发；另一角色读取被拒绝 | 逐次核对客户发布门禁关闭；未验证完整角色矩阵、外发通知、持久 PDF |
| T28 | 合成已发布新报告合并投影，对照员工App原独立 Slime/Algae 的3/4编号、名字和5%/10% | 独立 SQL 输入；不直接查MySQL，不代表完整AC4 |
| T29 | 可选部署前后外部证据比较；缺证据BLOCKED | 真实数据库/AI采集不是浏览器能力，格式见下节 |
| T30 | 历史纯文本API与页面逐字核对、不生成投影 | 合成独立原文非部署前基线；实际NTS原句由T26 historical-text独立子结果记录 |

T25/T29 的原 feature 部署前基线本轮经用户确认不存在，保持 `BLOCKED`；不把本轮部署后快照倒填为部署前。

2026-12-10展示契约为**正斜杠** `Slime/Algae` / `slime/algae`，旧反斜杠明确失败；照片文件名仍用连字符 `Slime-Algae`。旧部署没有同步时如实FAIL，不兼容两种标签。

## T29 外部证据

`cases.T29.evidence` 指定相对 fixture 文件目录的 `before` / `after` 两个 JSON 路径。由独立只读采集工具产生；不能把执行后的当前数据复制为部署前基线。格式：

```json
{
  "environment": "192.168.2.102",
  "capturedAt": "2026-12-09T00:00:00Z",
  "tables": {
    "enum_biofouling": {"ddlSha256": "64位十六进制", "rowsSha256": "64位十六进制"},
    "mobilization_biofouling": {"ddlSha256": "64位十六进制", "rowsSha256": "64位十六进制"}
  },
  "aiLabels": [{"class_id": 4, "name": "Slime"}, {"class_id": 5, "name": "Algae"}]
}
```

表内容须全量按稳定主键排序、使用同一规范化编码计算指纹；DDL使用同一导出方式。脚本检查环境、先后时间、两表结构/存量指纹及 AI 原始标签一致。通过时明确记录为**外部采集证据校验**，不称浏览器直接验证数据库。

## 独立子结果

2026-12-10新增子检查的102结果由本轮真实回放产生；本地单元/DOM回归不能代替远端通过证据。

T3、T17、T18、T26均保存 `subchecks.json` 数组，每项含 `id`、`status`、`assertions` 或 `error`；同目录 `<子ID>/result.json`、截图和正文。前项失败仍执行后项，任一FAIL令父用例FAIL，只有缺前置时为BLOCKED。原30编号与总计不增加。

- T3：`manual-overview`、`automatic-slot`。自动项另有 `automatic-slot.json` 与真实报告响应。
- T17/T18：`lazy-creation`、`existing-projection`。创建项保存 `clean-creation-preconditions.json`、首次 `report.json` 与 `clean-reloaded.json`。
- T26：`new-mixed`、`historical-mixed`、`single-slime`、`single-algae`、`historical-text`、`automatic-overview`。各项保存模板正文、上下文截图与精确区域 `pdf-region.png`；另保存去除令牌的 `template-source.json`（仅origin/pathname/mobi_id），并强制实际iframe主机为102。自动Overview独立核对五项及整数15%，明确 `automaticLineCapVerified:false`；不把逐照片原始格子误当LINE摘要。

父用例出错时其 `assertions` 可能没有返回，应直接读取 `subchecks.json`；未记录项只能标NOT_RUN。通过数仍只计算30个父用例，不能把子结果另凑PASS。

## 结果与脚本自检

[2026-12-10扩展回放结果](./slime-algae-102-expanded-2026-12-10.md)：单次完整30条28 PASS、0 FAIL、2 BLOCKED，12项独立子检查全部通过；主工作区结果文档已同步。

[2026-12-09完整102回放摘要](./slime-algae-102-results.md)随脚本入库：28 PASS、0 FAIL、2项部署前基线缺口；原始录像与附件保留在本机忽略目录。

`test-results/slime-algae-<时间>/` 保存 `suite.json`、`index.html`、各用例截图/结果/选定报告响应。默认还有 `run.webm` 和章节跳转，复用既有合并器；可用 `--no-video` 禁用。登录态仅在内存中复用，密码/客户令牌不写入结果。报告和下载附件可能含内部业务数据，结果目录已忽略，不应提交。

```bash
npm run check
npm test
```

断言回归测试覆盖漏求和、type5未合并、错误斜杠、原4/5被折叠、空响应、历史投影、重复部位、74写入与重建拦截、BLOCKED汇总、ZIP内部条目。它们验证自动化脚本的判错能力；不能代替实际102系统执行。
