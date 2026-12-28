# 微信小程序·功能开发题包：《梯坎团长·巷子口自提点》社区团购下单全栈题

ClawHunt #19276（原题 #10263，B5 功能开发·微信小程序·困难）交付题包。

**选题说明（新颖性）**：社区团购细化为山城梯坎巷子口自提点的原创场景——团长阿梅、巷子口自提、高山脆李/红糖糍粑/梯坎腊肉等合成商品，中文大白话提示（「卖完了，明天再来」「正在下单，别重复点…」）。与 #10097 卡牌夜市同属山城梯坎世界观但品类与玩法完全不同（团购交易 vs 卡牌对战），不重复。

## 结构
| 路径 | 内容 |
|---|---|
| `01-task-description.md` | 任务说明：背景、多轮演进、功能规格、验收标准逐条、约束 |
| `02-initial-workspace/` | 初始 workspace：小程序骨架、五主页面占位、**已有登录/地址模块完整可用**、Mock 种子、TODO 标注（verifier 判不完整） |
| `03-reference-solution/` | 参考解：完整小程序（7 页面）+ `core/groupbuy-core.js` 纯 JS 业务核心 + `demo.js` |
| `04-verifier/verifier.js` | verifier：48 项断言（功能33+回归8+交互6+性能1），exit code 判定 |
| `04-verifier/fixtures/incomplete-no-idempotency/` | 不完整实现①：缺幂等（verifier 判不过） |
| `04-verifier/fixtures/incomplete-no-oversell-guard/` | 不完整实现②：缺超卖防护（verifier 判不过） |
| `SOURCE-AND-LICENSE.md` / `LICENSE` | 来源授权说明 / MIT |
| `VERIFICATION.md` | 两轮真实命令与原始输出 |

## 启动（零依赖，仅 Node，无需微信开发者账号/密钥，Mock 离线）
```bash
node --version
node 03-reference-solution/demo.js
node 04-verifier/verifier.js 03-reference-solution        # 期望 exit 0，48/48
node 04-verifier/verifier.js 02-initial-workspace          # 期望 exit 1（未实现 TODO）
node 04-verifier/verifier.js 04-verifier/fixtures/incomplete-no-idempotency    # 期望 exit 1（F23-F25）
node 04-verifier/verifier.js 04-verifier/fixtures/incomplete-no-oversell-guard # 期望 exit 1（F13/F17-F20/F22）
```
小程序页面为标准 WXML/WXSS/JS/JSON，可导入微信开发者工具预览（AppID 可用测试号/游客模式，核心逻辑不依赖云开发与密钥）。

## 两大难点
1. **超卖防护**：同商品拆行先合并、全单校验通过后才统一扣减（同步临界区无 await，整单原子）；50 并发抢 5 件只成功 5 单、库存不为负。
2. **重复提交幂等**：下单必须带 `idempotencyKey`（按用户隔离），同键重复提交返回同一订单并标记 `duplicated:true`，只扣一次库存；页面层提交中禁用按钮双保险。

## 不同正确实现如何通过
verifier 只依赖公开接口契约（`core/groupbuy-core.js` 导出 `createStore/seedData` 及方法签名、错误码、页面文件与关键文案），不断言内部实现方式：库存可用锁/队列/事务、幂等可用 Map/数据库唯一键、状态机可用表驱动或 switch，只要行为满足 48 项断言即通过。规避测试（如写死订单号、只对种子数据特判）会被并发、拆行、原子性、不同幂等键等组合断言识破。
