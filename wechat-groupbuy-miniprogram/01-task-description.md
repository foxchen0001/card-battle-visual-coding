# 任务说明：微信小程序社区团购下单（梯坎团长·巷子口自提点）

## 背景
山城老街巷子口自提点团购小程序。已有登录与地址模块上线运行，现要多轮迭代补齐团购交易闭环，**且不得破坏已有登录/地址**（回归红线）。

## 多轮演进需求
- **第 0 轮（已有）**：登录（手机号+密码、token）、地址（列表/新增/设默认）。初始 workspace 中完整可用。
- **第 1 轮**：商品列表（库存紧张/售罄提示）、购物车（增减、金额计算，金额以「分」整数存储）、下单扣库存、本地 Mock 接口联动（`services/mock-api.js`）。
- **第 2 轮**：订单状态流转（待付款→已付款→分拣→待自提→已自提；可取消/退款分支；非法跳级拒绝）、订单列表/详情状态时间线。
- **第 3 轮（难点）**：超卖防护（并发抢购不超卖、拆行合并校验、整单原子扣减）+ 重复提交幂等（同幂等键只生成一单、只扣一次库存、页面防重复点击）。

## 功能规格（接口契约）
实现目录须含 `core/groupbuy-core.js`，导出 `createStore(seed)` 与 `seedData()`。store 方法：
`listProducts() / getProduct(id) / cartTotal(cart) / login(phone,password) / userByToken(token) / listAddresses(userId) / addAddress(userId,addr) / setDefaultAddress(userId,id) / checkout({userId,cart,idempotencyKey,addressId}) / transitionOrder(orderId,next) / getOrder(id) / listOrders(userId)`。
- 商品字段含 `id/name/priceCents/stock/unit`，列表派生 `soldOut/lowStock/priceYuan`。
- checkout 成功返回订单（含 `id/items/totalCents/status:'pending_pay'/history`）；重复提交返回同订单且 `duplicated:true`。
- 错误以 `err.code` 区分：`OUT_OF_STOCK / EMPTY_CART / MISSING_IDEMPOTENCY_KEY / ADDRESS_NOT_FOUND / LOGIN_FAILED / BAD_ADDRESS / BAD_TRANSITION` 等，message 用中文大白话。
- 五主页面 `index/cart/checkout/orders/order-detail` + 保留页 `login/address`，均在 `app.json` 注册；下单页提交中禁用、商品页售罄置灰与库存紧张提示、空购物车引导、订单详情状态时间线。

## 验收标准（逐条，对应原题 5 条）
1. 完整题包：任务说明（本文件）、初始 workspace、参考解、verifier 齐全。
2. 环境独立启动稳定复现：零依赖、仅 Node、Mock 离线、无需微信开发者账号/密钥；`node 03-reference-solution/demo.js` 可重复运行。
3. verifier 独立设计覆盖功能与回归（含正确性、性能、交互）：48 项 = 功能 F01-F33 + 回归 R01-R08 + 交互 I01-I06 + 性能 P01。
4. 不完整实现与规避测试不通过、不同正确实现均通过：两份 fixture（缺幂等/缺超卖防护）与初始 workspace 均被判不过（exit 1 并列失败项）；verifier 只测公开契约行为，不绑内部实现。
5. 来源授权说明：见 `SOURCE-AND-LICENSE.md` 与 `LICENSE`（MIT，原创代码、合成数据）。

## 约束
- 代码原创、数据合成，不抄素材文案；中文界面大白话提示。
- 仅 Node 与公开包（本包零依赖）；不需微信开发者账号密钥；Mock 离线运行。
- 多轮修改保留已有登录与地址模块行为（R01-R08 回归）。
- 金额用整数分，禁止浮点金额；库存不得为负；同幂等键不得生成两单。
