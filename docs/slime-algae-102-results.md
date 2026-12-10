# 102 Slime/Algae Playwright 验收记录

2026-12-09 23:44（北京时间），在 `http://192.168.2.102/` 重置本套隔离样本后，按T编号单次执行全部30条：**28 PASS / 0 FAIL / 2 BLOCKED**，套件状态BLOCKED。此前为21 PASS / 1 FAIL / 8 BLOCKED；本表没有拼接历史批次。

PASS只表示[覆盖矩阵](./slime-algae.md)所列的自动化范围，不等于原手工用例的全部表面通过。原功能任务保持在途。

## 结果

| 用例 | 结果 | 基线缺口 |
| --- | --- | --- |
| T1 同时出现求和 | PASS |  |
| T2 单一类别 | PASS |  |
| T3 向下取整与四条上限 | PASS |  |
| T4 Algae 按微观评级 | PASS |  |
| T5 节油量化 | PASS |  |
| T6 新报告下拉一个选项 | PASS |  |
| T7 新录入 type4 | PASS |  |
| T8 编辑合并一行 | PASS |  |
| T9 未修改确认保留原值 | PASS |  |
| T10 修改合并行转换 type4 | PASS |  |
| T11 只改其它行不折叠 | PASS |  |
| T12 历史展示分开 | PASS |  |
| T13 历史评级不变 | PASS |  |
| T14 历史下拉两个选项 | PASS |  |
| T15 历史 Algae 可保存 | PASS |  |
| T16 历史不生成展示投影 | PASS |  |
| T17 新清洗继承 | PASS |  |
| T18 历史清洗继承 | PASS |  |
| T19 新旧预览继承 | PASS |  |
| T20 历史重建不翻转 | PASS |  |
| T21 客户 App 新报告接口 | PASS |  |
| T22 客户 App 历史接口 | PASS |  |
| T23 照片单张及打包文件名 | PASS |  |
| T24 照片悬停原始明细 | PASS |  |
| T25 已发布 PDF 字节不变 | BLOCKED | 需部署前旧 PDF 的 SHA256 基线 |
| T26 新旧 PDF 模板重新渲染 | PASS |  |
| T27 发布审核驳回重发回归 | PASS |  |
| T28 报告与云 App 语义一致 | PASS |  |
| T29 MySQL 与 AI 零变更 | BLOCKED | 需配置 evidence.before / after 两份独立数据库与 AI 原始证据 |
| T30 历史纯文本不改写 | PASS |  |

T25缺feature部署前旧PDF或可信SHA256；T29缺部署前MySQL/AI独立快照。用户明确确认“没有部署前基线，按真实缺口记录”。没有用当前响应或部署后数据倒填基线。

## 已解决的故障和阻塞

- T23 ZIP长期pending：调度中心停止、下载handler缺失，没有触发Worker。恢复已有admin并配置15秒下载调度；部署脚本补上恢复此前运行admin的逻辑。旧任务和之后API新建任务均自动success，真实单张和ZIP成员名称均通过。没有直接改status或变更业务SHA；admin最初退出原因仍未知。
- T5：清理隔离副本残留照片引用/钙沉积，三路真实API对照独立模型tier8/tier7预期。新Algae和Slime均4%，历史Algae5%；未执行AI识别模型。
- T19：正常GET之前独立Mongo证据确认两路预览不存在，实际懒创建后核对新旧继承及text-only原文/投影。
- T21/T22：正常客户JWT、真实CLIENT_APP接口、新旧已发布样本；不更改账号角色，不代表原生App UI。
- T27：QX45/46新旧真实发布、L3驳回、未审发布拒绝、复审、重发、撤回再发；审核数5→4→5，merge和am_pick_config不变。另一既有角色读取拒绝40013；完整角色矩阵、外发通知和持久PDF未验证。
- T28：报告合并投影对照员工App独立旧Slime/Algae编号、名字和5%/10%。

T3自动汇总/PDF四条上限、T17/T18开始清洗创建、T26 PDF落盘及原生App仍未覆盖。T9为UI零写和API回读；额外Mongo补充采集首次比较失败未保留差异，后续记录端点一致且三次读取稳定，不能声称全程或部署前数据库零变化。

## 版本和证据

业务版本：后端 `75d4094b0ddeb35a0103c183a361f54d4bf2b38b`，模板 `2237c234440df24885204d8d55b02e0b226c91fa`，前端 `7127cbdaba7e1ef5d3e86abf0ae57d4dff45d948`。

原始结果保留在本机忽略目录 `test-results/slime-algae-2026-12-09T15-44-17-607Z/`：`suite.json`、`index.html`、逐例结果/截图/响应、ZIP、唯一总录像 `run.webm`（19507132字节、99.6秒、30章节、录制PASS）。运行目录包含内部验收数据，不提交原始附件。

工作区 `.specrune/tasks/12-09-slime-algae-class-merge/` 保留完整根因、调度前后证据、审查ledger及Mongo采集限制。本摘要随脚本提交，不要求从Git获取忽略目录中的原始录像。

独立fresh审查green；39文件语法、29项Node/Chromium DOM、14项Python样本/创建前置保护测试通过；调度恢复另有3条shell路径、4项无网络拒绝测试通过。

## 复跑

依赖已有WSL Node/Playwright/Chromium/ffmpeg，以及工作区样本工具所用的qx_lib和本机加密验收账号。Windows通过Git Bash调用真实Python：

```bash
python tool/slime_algae_playwright_fixtures.py --apply --reset-targets --with-photos
python tool/slime_algae_unblock_fixtures.py --apply --reset-targets
python tool/slime_algae_run.py -- --fixtures fixtures/slime-algae.synthetic-102.json --allow-writes
```

默认只读；写场景固定102并限定隔离测试目标，凭据只经stdin传递。每次完整复跑前重置样本；T20依赖T15，T19创建证据要求预览尚未创建。缺基线BLOCKED返回非零退出码，不能据此改记FAIL或PASS。
