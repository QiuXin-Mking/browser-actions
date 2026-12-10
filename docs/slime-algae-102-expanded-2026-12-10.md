# 2026-12-10 102扩展回放结果

日期：2026-12-10。环境：`http://192.168.2.102/`。本页为随脚本提交的扩展回放摘要；工作区主记录为 `.specrune/tasks/12-09-slime-algae-class-merge/system-test-102-results.md`。

最近完整批次：**28 PASS / 0 FAIL / 2 BLOCKED**；套件状态`BLOCKED`。原始目录：`slime-algae-2026-12-10T03-30-06-438Z`。

本轮已用新Node/Chromium进程执行完整30条，结果按当前正斜杠契约判定；独立子场景及实际部署版本见下文，未拼接旧批次结果。 新增/拆分的12项子检查：12 PASS / 0 FAIL / 0 BLOCKED / 0 NOT_RUN，不额外计为12条系统用例。

[本批结果页](../test-results/slime-algae-2026-12-10T03-30-06-438Z/index.html) · [机器结果](../test-results/slime-algae-2026-12-10T03-30-06-438Z/suite.json) · [本批唯一总录像](../test-results/slime-algae-2026-12-10T03-30-06-438Z/run.webm)

## 本轮补充场景

| 原编号 | 补充的检查表面 | 当前证据状态 |
| --- | --- | --- |
| T3/manual-overview | 手工结构化完整项目，不施加四条裁剪 | [PASS](../test-results/slime-algae-2026-12-10T03-30-06-438Z/t3/manual-overview/result.json)  |
| T3/automatic-slot | 受控照片自动聚合、逐线摘要四条及取整 | [PASS](../test-results/slime-algae-2026-12-10T03-30-06-438Z/t3/automatic-slot/result.json)  |
| T17/lazy-creation | 新清洗创建前不存在→GET懒创建继承 | [PASS](../test-results/slime-algae-2026-12-10T03-30-06-438Z/t17/lazy-creation/result.json)  |
| T17/existing-projection | 已有新清洗报告原始与合并投影 | [PASS](../test-results/slime-algae-2026-12-10T03-30-06-438Z/t17/existing-projection/result.json)  |
| T18/lazy-creation | 历史清洗创建前不存在→GET懒创建继承 | [PASS](../test-results/slime-algae-2026-12-10T03-30-06-438Z/t18/lazy-creation/result.json)  |
| T18/existing-projection | 已有历史清洗报告保留独立原始项 | [PASS](../test-results/slime-algae-2026-12-10T03-30-06-438Z/t18/existing-projection/result.json)  |
| T26/new-mixed | 新混合报告实际NTS模板 | [PASS](../test-results/slime-algae-2026-12-10T03-30-06-438Z/t26/new-mixed/result.json)  |
| T26/historical-mixed | 历史混合报告实际NTS模板 | [PASS](../test-results/slime-algae-2026-12-10T03-30-06-438Z/t26/historical-mixed/result.json)  |
| T26/single-slime | T2单Slime实际NTS模板 | [PASS](../test-results/slime-algae-2026-12-10T03-30-06-438Z/t26/single-slime/result.json)  |
| T26/single-algae | T2单Algae实际NTS模板 | [PASS](../test-results/slime-algae-2026-12-10T03-30-06-438Z/t26/single-algae/result.json)  |
| T26/historical-text | T30历史纯文本实际NTS模板 | [PASS](../test-results/slime-algae-2026-12-10T03-30-06-438Z/t26/historical-text/result.json)  |
| T26/automatic-overview | 自动Overview模板五项与15%取整，不是LINE四条上限 | [PASS](../test-results/slime-algae-2026-12-10T03-30-06-438Z/t26/automatic-overview/result.json)  |

最新[PRD](../../.specrune/tasks/12-09-slime-algae-class-merge/prd.md)及[标签子任务](../../.specrune/tasks/12-10-slime-algae-slash-label/prd.md)已确认展示`Slime/Algae`、句子`slime/algae`、中文`生物膜/海藻`，文件名仍为`Slime-Algae`。测试不能同时接受新旧斜杠而掩盖契约差异。实现与边界见[本轮补充计划](../../.specrune/tasks/12-09-slime-algae-class-merge/playwright-expansion-2026-12-10.md)。

## 30条结果明细

PASS仅指[覆盖矩阵](slime-algae.md)和各JSON中实际检查的范围，不等于原手工用例的全部表面通过。

| 用例 | 结果 | 证据或实际失败/缺口 |
| --- | --- | --- |
| T1 同时出现求和 | PASS | [JSON](../test-results/slime-algae-2026-12-10T03-30-06-438Z/t1/result.json)  |
| T2 单一类别 | PASS | [JSON](../test-results/slime-algae-2026-12-10T03-30-06-438Z/t2/result.json)  |
| T3 向下取整与四条上限 | PASS | [JSON](../test-results/slime-algae-2026-12-10T03-30-06-438Z/t3/result.json)  |
| T4 Algae 按微观评级 | PASS | [JSON](../test-results/slime-algae-2026-12-10T03-30-06-438Z/t4/result.json)  |
| T5 节油量化 | PASS | [JSON](../test-results/slime-algae-2026-12-10T03-30-06-438Z/t5/result.json)  |
| T6 新报告下拉一个选项 | PASS | [JSON](../test-results/slime-algae-2026-12-10T03-30-06-438Z/t6/result.json)  |
| T7 新录入 type4 | PASS | [JSON](../test-results/slime-algae-2026-12-10T03-30-06-438Z/t7/result.json)  |
| T8 编辑合并一行 | PASS | [JSON](../test-results/slime-algae-2026-12-10T03-30-06-438Z/t8/result.json)  |
| T9 未修改确认保留原值 | PASS | [JSON](../test-results/slime-algae-2026-12-10T03-30-06-438Z/t9/result.json)  |
| T10 修改合并行转换 type4 | PASS | [JSON](../test-results/slime-algae-2026-12-10T03-30-06-438Z/t10/result.json)  |
| T11 只改其它行不折叠 | PASS | [JSON](../test-results/slime-algae-2026-12-10T03-30-06-438Z/t11/result.json)  |
| T12 历史展示分开 | PASS | [JSON](../test-results/slime-algae-2026-12-10T03-30-06-438Z/t12/result.json)  |
| T13 历史评级不变 | PASS | [JSON](../test-results/slime-algae-2026-12-10T03-30-06-438Z/t13/result.json)  |
| T14 历史下拉两个选项 | PASS | [JSON](../test-results/slime-algae-2026-12-10T03-30-06-438Z/t14/result.json)  |
| T15 历史 Algae 可保存 | PASS | [JSON](../test-results/slime-algae-2026-12-10T03-30-06-438Z/t15/result.json)  |
| T16 历史不生成展示投影 | PASS | [JSON](../test-results/slime-algae-2026-12-10T03-30-06-438Z/t16/result.json)  |
| T17 新清洗继承 | PASS | [JSON](../test-results/slime-algae-2026-12-10T03-30-06-438Z/t17/result.json)  |
| T18 历史清洗继承 | PASS | [JSON](../test-results/slime-algae-2026-12-10T03-30-06-438Z/t18/result.json)  |
| T19 新旧预览继承 | PASS | [JSON](../test-results/slime-algae-2026-12-10T03-30-06-438Z/t19/result.json)  |
| T20 历史重建不翻转 | PASS | [JSON](../test-results/slime-algae-2026-12-10T03-30-06-438Z/t20/result.json)  |
| T21 客户 App 新报告接口 | PASS | [JSON](../test-results/slime-algae-2026-12-10T03-30-06-438Z/t21/result.json)  |
| T22 客户 App 历史接口 | PASS | [JSON](../test-results/slime-algae-2026-12-10T03-30-06-438Z/t22/result.json)  |
| T23 照片单张及打包文件名 | PASS | [JSON](../test-results/slime-algae-2026-12-10T03-30-06-438Z/t23/result.json)  |
| T24 照片悬停原始明细 | PASS | [JSON](../test-results/slime-algae-2026-12-10T03-30-06-438Z/t24/result.json)  |
| T25 已发布 PDF 字节不变 | BLOCKED | [JSON](../test-results/slime-algae-2026-12-10T03-30-06-438Z/t25/result.json) 需部署前旧 PDF 的 SHA256 基线 |
| T26 新旧 PDF 模板重新渲染 | PASS | [JSON](../test-results/slime-algae-2026-12-10T03-30-06-438Z/t26/result.json)  |
| T27 发布审核驳回重发回归 | PASS | [JSON](../test-results/slime-algae-2026-12-10T03-30-06-438Z/t27/result.json)  |
| T28 报告与云 App 语义一致 | PASS | [JSON](../test-results/slime-algae-2026-12-10T03-30-06-438Z/t28/result.json)  |
| T29 MySQL 与 AI 零变更 | BLOCKED | [JSON](../test-results/slime-algae-2026-12-10T03-30-06-438Z/t29/result.json) 需配置 evidence.before / after 两份独立数据库与 AI 原始证据 |
| T30 历史纯文本不改写 | PASS | [JSON](../test-results/slime-algae-2026-12-10T03-30-06-438Z/t30/result.json)  |

## 剩余缺口

- T25：没有feature部署前旧PDF文件或可信SHA256，不能证明已发布PDF字节不变。
- T29：没有部署前MySQL/AI独立快照，不能证明部署前后DDL/存量零变化。用户已确认“没有部署前基线，按真实缺口记录”，不倒填当前数据。
- 本套不执行真实AI识别、原生App完整UI、完整角色矩阵、外发通知或持久PDF生成；开始清洗动作与读取时懒创建分别记录。新报告创建默认值和真实历史评级基线也不能由合成输入替代。
- T3逐线自动摘要四条由真实API核验。NTS本样本可见自动Overview保留五种合并项；逐照片明细格是原始数据表面，不施加LINE四条裁剪。没有找到本样本的可见PDF整线摘要消费面，因此PDF LINE四条仍未验证，不把Overview五项检查算作四条上限通过。


## 本次部署身份

回放前后端source-base：`f794d86f6d54094e222e12b422b605367a845bbb`；回放后：`f794d86f6d54094e222e12b422b605367a845bbb`。前后标记一致：`True`。验收批次：`slime-algae-playwright-20261209-01`，前后批次一致：`True`。

[回放前环境记录](../../.specrune/tasks/12-09-slime-algae-class-merge/evidence/expanded-replay-2026-12-10/run-context-before.json) · [回放后环境记录](../../.specrune/tasks/12-09-slime-algae-class-merge/evidence/expanded-replay-2026-12-10/run-context-after.json)。部署标记与API/UI实际断言分别记录，不将标记等同于所有表面已通过。

本轮已补齐此前被SKIP的NTS部署，版本与执行结果见[NTS对齐报告](../../.specrune/tasks/12-09-slime-algae-class-merge/nts-slash-alignment-2026-12-10.md)；模板实际来源和正文见逐子场景证据。

NTS回放前：`7ccc3236de2f935c9d6f8a63dcd0c92096f3025c`；回放后：`7ccc3236de2f935c9d6f8a63dcd0c92096f3025c`；标记一致：`True`。


## 复跑和验收数据

使用本机真实Python，从Git Bash调用既有WSL Node/Playwright/Chromium/ffmpeg；安全桥复用加密账号，通过stdin传递密码及令牌。写操作仅102自有QX样本，重置前校验UID、test及订单/出动真实关联。

现有入口和样本准备说明见[自动化说明](../../.specrune/tasks/12-09-slime-algae-class-merge/playwright-automation.md)与[脚本覆盖矩阵](slime-algae.md)。新增自动聚合样本为QX47，新增清洗创建检查使用QX43/QX46；是否已准备和执行以本轮原始结果为准。

```bash
python tool/slime_algae_playwright_fixtures.py --apply --reset-targets --with-photos
python tool/slime_algae_unblock_fixtures.py --apply --reset-targets
python tool/slime_algae_expansion_fixtures.py --apply --reset-targets
python tool/slime_algae_run.py -- --fixtures fixtures/slime-algae.synthetic-102.json --allow-writes
```

本批录像状态`PASS`，116.96秒、30个章节。截图、API、下载附件留本机忽略目录；本页保留链接，不把原始内部附件纳入提交。

## 当前人工验收入口

使用已有AM验收账号登录102，进入“作业设置”，输入UID、点船名、打开“检测报告”：

| UID | 操作与预期 |
| --- | --- |
| QX31 | Port Side为`Slime/Algae 15%`，另有Barnacles2%；编辑下拉只有一个合并选项 |
| QX32 | 同部位仍为Slime5%、Algae10%两项，历史下拉也分开 |
| QX33 | Port Side仅Algae和Starboard Side仅Slime的输入均显示合并名10% |
| QX31/QX32 | 预览PDF：新报告正斜杠合并，历史仍分开；照片库Port Side/L3悬停保留5%/10%，单张和ZIP名为`Slime-Algae-15％` |
| QX47 | 自动Overview保留五种合并项、显示15%；整线四项是API层单独验证，不能要求Overview也裁成四项 |

写用例已经执行：QX36合并项20%、QX38的Algae20%、QX39已录入15%，QX45/46生命周期已到再次发布且客户发布关闭。不能把这些当作从未操作的初始状态；再次完整回放须重新准备样本。

## 工具检查与审查

最终冻结脚本独立检查：41个文件语法、38项Node/Chromium DOM、23项Python保护测试及编译检查通过，diff检查通过。独立fresh第四轮Candidate green，F28–F31均verified；第四轮由用户明确授权追加，不改写此前红轮。

首轮新增回放暴露的API精度层级、模板消费面及比例子串误判已定点修正并复核，原失败批次独立保留。审查范围为自动化/隔离样本工具；系统28/0/2仍只代表记录的部分覆盖，原业务任务不归档。

## 历史记录

- [本轮首次补充回放与差异诊断](../../.specrune/tasks/12-09-slime-algae-class-merge/system-test-102-expanded-attempt1-2026-12-10.md)：26/2/2，保留脚本精度层级和模板未部署的定位过程，不追改原始结果。

- [2026-12-09完整批次记录](../../.specrune/tasks/12-09-slime-algae-class-merge/system-test-102-results-2026-12-09.md)：调度恢复及28/0/2结果，按当时标签契约执行。
- [2026-12-10 10:19验收前复跑](../../.specrune/tasks/12-09-slime-algae-class-merge/system-test-102-replay-2026-12-10.md)：28/0/2，包含该批人工步骤。
- [ZIP根因与修复](../../.specrune/tasks/12-09-slime-algae-class-merge/zip-pending-investigation.md)、[调度恢复说明](../../.specrune/tasks/12-09-slime-algae-class-merge/scheduler-recovery.md)、[审查台账](../../.specrune/tasks/12-09-slime-algae-class-merge/review.md)。

原功能任务仍在途。102每天北京时间03:00覆盖业务库，覆盖后需重新准备本套测试数据。
