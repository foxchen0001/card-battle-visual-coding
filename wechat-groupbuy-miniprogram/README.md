# 微信小程序·功能开发题包：《梯坎团长·巷子口自提点》社区团购下单全栈题

ClawHunt #19276（原题 #10263，B5 功能开发·微信小程序·困难）交付题包。

**选题说明（新颖性）**：社区团购细化为山城梯坎巷子口自提点的原创场景——团长阿梅、巷子口自提、高山脆李/红糖糍粑/梯坎腊肉等合成商品，中文大白话提示（「卖完了，明天再来」「正在下单，别重复点…」）。与 #10097 卡牌夜市同属山城梯坎世界观但品类与玩法完全不同（团购交易 vs 卡牌对战），不重复。

## 结构
| 路径 | 内容 |
|---|---|
| `01-task-description.md` | 任务说明：背景、多轮演进、功能规格、验收标准逐条、约束 |
| `02-initial-workspace/` | 初始 workspace：小程序骨架、五主页面占位、**已有登录/地址模块完整可用**、Mock 种子、TODO 标注（verifier 判不完整） |
| `03-reference-solution/` | 参考解：完整小程序（7 页面）+ `core/groupbuy-core.js` 纯 JS 业务核心 + `demo.js` |
| `04-verifier/verifier.js` | verifier：121 项断言（功能91+回归8+交互行为20+性能2，交互为离线点击/跳转/状态同步模拟），exit code 判定 |
| `04-verifier/fixtures/incomplete-no-idempotency/` | 不完整实现①：缺幂等（verifier 判不过） |
| `04-verifier/fixtures/incomplete-no-oversell-guard/` | 不完整实现②：缺超卖防护（verifier 判不过） |
| `04-verifier/fixtures/incomplete-missing-navigation/` | 不完整实现③：点击不跳转（行为模拟判不过 I04/I07） |
| `04-verifier/fixtures/incomplete-state-desync/` | 不完整实现④：下单写隔离 store、库存订单不同步（判不过 I07/I08） |
| `04-verifier/fixtures/incomplete-no-restock/` | 不完整实现⑤：取消/退款不回补库存（判不过 F34/F35/I15 等） |
| `04-verifier/fixtures/incomplete-no-group-dissolve/` | 不完整实现⑥：未成团截团不解散（判不过 F51） |
| `SOURCE-AND-LICENSE.md` / `LICENSE` | 来源授权说明 / MIT |
| `VERIFICATION.md` | 两轮真实命令与原始输出 |

## 启动（零依赖，仅 Node，无需微信开发者账号/密钥，Mock 离线）
```bash
node --version
node 03-reference-solution/demo.js
node 04-verifier/verifier.js 03-reference-solution        # 期望 exit 0，121/121
node 04-verifier/verifier.js 02-initial-workspace          # 期望 exit 1（未实现 TODO）
node 04-verifier/verifier.js 04-verifier/fixtures/incomplete-no-idempotency    # 期望 exit 1（F23-F25）
node 04-verifier/verifier.js 04-verifier/fixtures/incomplete-no-oversell-guard # 期望 exit 1（F13/F17-F20/F22）
node 04-verifier/verifier.js 04-verifier/fixtures/incomplete-missing-navigation # 期望 exit 1（I04/I07 缺失跳转）
node 04-verifier/verifier.js 04-verifier/fixtures/incomplete-state-desync       # 期望 exit 1（I07/I08 状态不同步）
node 04-verifier/verifier.js 04-verifier/fixtures/incomplete-no-restock         # 期望 exit 1（取消不回补）
node 04-verifier/verifier.js 04-verifier/fixtures/incomplete-no-group-dissolve   # 期望 exit 1（F51 截团不解散）
```
小程序页面为标准 WXML/WXSS/JS/JSON，可导入微信开发者工具预览（AppID 可用测试号/游客模式，核心逻辑不依赖云开发与密钥）。

## v4 优化轮（2026-12-31，用户要求再加难度+优化界面；学习同类社区团购/题包做法只学方法）
加难：取消/退款回补只回一次、满减券、时段容量、删默认地址顺延、核销码、超时关单、价格快照，verifier 54→75 项，五份对照 fixture。
界面：状态徽标（待付款橙/已付款蓝/待自提绿/终态灰）、库存条、时段选择 chips、优惠券输入与实付预览、空状态卡片、取消订单入口、取货码展示；核心契约不变。


## v5 优化轮（2026-12-31，能优化就优化+全面 bug 排查）
学习同类社区团购做法吸收「成团判定/截团解散」；学习性质测试方法吸收「固定种子随机操作序列查库存守恒不变量」。
新增：成团判定与未成团截团自动解散、异常输入友好拒绝、返回订单深拷贝、结算成功刷新幂等键、
详情页空状态；verifier 75→86 项，新增 incomplete-no-group-dissolve 对照 fixture（共六份）。
bug 排查修复：返回订单浅拷贝污染、地址空白/坏手机号放行、券码大小写敏感、负超时误关单、
天量数量金额溢出、登录手机号空格、结算页幂等键复用吞第二单、详情页不存在订单无空状态。

## 5 分钟上手示例
```js
const {createStore,seedData}=require('./03-reference-solution/core/groupbuy-core');
const s=createStore(seedData());
s.login('13800000001','demo123');
const o=s.checkout({userId:'u1',cart:[{productId:'p6',qty:1},{productId:'p5',qty:1}],
  idempotencyKey:'my-first-order',addressId:'a1',couponCode:'TIKAN5',pickupSlot:'17-19'});
console.log(o.id,o.payableYuan,o.pickupCode); // 实付 60.80，取货码 6 位
console.log(s.groupStatus());                 // 成团进度
```

## 错误码速查（err.code，message 为中文大白话，可直接 toast）
| 错误码 | 含义 | 错误码 | 含义 |
|---|---|---|---|
| OUT_OF_STOCK | 库存不足/售罄 | COUPON_INVALID / COUPON_THRESHOLD | 券码无效/未达门槛 |
| EMPTY_CART | 购物车为空 | BAD_PICKUP_SLOT / SLOT_FULL | 时段不存在/时段满员 |
| MISSING_IDEMPOTENCY_KEY | 缺幂等键 | PICKUP_CODE_WRONG | 取货码错误 |
| ADDRESS_NOT_FOUND / BAD_ADDRESS | 地址不存在/地址填写有误 | BAD_TRANSITION | 订单状态不允许此流转 |
| LOGIN_FAILED / USER_NOT_FOUND | 登录失败/未登录 | BAD_QTY / BAD_TIMEOUT / BAD_TIME | 数量/超时参数/时间有误 |
| PRODUCT_NOT_FOUND / ORDER_NOT_FOUND | 商品/订单不存在 | NOT_IMPLEMENTED | 初始 workspace TODO |

## 常见问题
- **重复点下单会出两单吗？** 不会：页面提交中守卫 + core 同幂等键只生成一单；下单成功后页面自动刷新幂等键，下一单是新单。
- **取消后库存回来吗？** 待付款取消、退款完成、超时关单、未成团解散都会回补，且只回一次。
- **券为什么用不了？** 看错误信息：未达门槛会告诉你还差多少钱；券码大小写和首尾空格都容忍。
- **取货码忘了怎么办？** 订单到「待自提」后详情页显示 6 位取货码，报给团长核销。

## 两大难点
1. **超卖防护**：同商品拆行先合并、全单校验通过后才统一扣减（同步临界区无 await，整单原子）；50 并发抢 5 件只成功 5 单、库存不为负。
2. **重复提交幂等**：下单必须带 `idempotencyKey`（按用户隔离），同键重复提交返回同一订单并标记 `duplicated:true`，只扣一次库存；页面层提交中禁用按钮双保险。

## 不同正确实现如何通过
verifier 只依赖公开接口契约（`core/groupbuy-core.js` 导出 `createStore/seedData` 及方法签名、错误码、页面文件与关键文案），不断言内部实现方式：库存可用锁/队列/事务、幂等可用 Map/数据库唯一键、状态机可用表驱动或 switch，只要行为满足 121 项断言即通过。规避测试（如写死订单号、只对种子数据特判）会被并发、拆行、原子性、不同幂等键等组合断言识破。

## v6（第6轮守卫与隔离）
截团后禁止新下单（GROUP_CLOSED，旧幂等键重复提交仍返回旧单）、订单用户隔离、再来一单（现价快照、不带旧券、只能重下自己的单）、时段/自提点封装拷贝；verifier 86→94 项，新增 incomplete-no-v6-guards 对照 fixture（共七份）。

## v7（第7轮防套利与会话安全）
券每人限用一次（COUPON_USED，取消/退款完成释放）、幂等键指纹冲突拒绝（IDEMPOTENCY_CONFLICT）、token 随机不可预测+7天过期+logout 立即失效、登录试错5次锁定10分钟（LOGIN_LOCKED）、拆行小数数量拒绝、退款中释放时段、再来一单地址回退默认；verifier 94→101 项，新增 incomplete-no-v7-guards 对照 fixture（共八份）。

## v8（第8轮对抗守卫）
对抗探针逐类实测后修复：设默认失败保留原默认、坏时间 BAD_TIME、取货码随机+试错锁定+resetPickupCode 重置、畸形购物车 BAD_CART、券预览带 userId、注入时间一致、坏种子 BAD_SEED；verifier 101→108 项，新增 incomplete-no-v8-guards 对照 fixture（共九份）与 04-verifier/adversarial-probes.js 对抗探针清单（8类18项）。

## v9（第9轮类型伪装与种子完整性）
对抗探针换新角度实测后修复：对象幂等键碰撞、再来一单缺 userId、重复券码/手机号等坏种子静默覆盖、超长地址、天价金额溢出、解散漏分拣中孤儿单、取货码/券码对象 toString 伪装；verifier 108→115 项，新增 incomplete-no-v9-guards 对照 fixture（共十份），对抗探针 18→25 项。

## v10（第10轮种子形状与资源上限）
对抗探针换新角度实测后修复：种子顶层形状崩溃（TypeError→`BAD_SEED`）、小写种子券不可用、登录/地址类型伪装、购物车/地址无上限、空白券误拒、拆行合行幂等误冲突、天量超时永不关单、坏备注进时间线；取货码查重改 O(1) 集合提速，结算页报价带 userId 预览已用券；verifier 115→121 项，新增 incomplete-no-v10-guards 对照 fixture（共十一份），对抗探针 25→32 项。
