# 任务说明：微信小程序社区团购下单（梯坎团长·巷子口自提点）

## 背景
山城老街巷子口自提点团购小程序。已有登录与地址模块上线运行，现要多轮迭代补齐团购交易闭环，**且不得破坏已有登录/地址**（回归红线）。

## 多轮演进需求
- **第 0 轮（已有）**：登录（手机号+密码、token）、地址（列表/新增/设默认）。初始 workspace 中完整可用。
- **第 1 轮**：商品列表（库存紧张/售罄提示）、购物车（增减、金额计算，金额以「分」整数存储）、下单扣库存、本地 Mock 接口联动（`services/mock-api.js`）。
- **第 2 轮**：订单状态流转（待付款→已付款→分拣→待自提→已自提；可取消/退款分支；非法跳级拒绝）、订单列表/详情状态时间线。
- **第 3 轮（难点）**：超卖防护（并发抢购不超卖、拆行合并校验、整单原子扣减）+ 重复提交幂等（同幂等键只生成一单、只扣一次库存、页面防重复点击）。
- **第 4 轮（边界加难）**：取消/退款库存回补（只回一次）、满减券（门槛/无效券整单拒绝不扣库存、报价预览与实付一致、整数分）、自提时段容量（满员拒绝、取消释放名额）、删默认地址自动顺延、自提核销码（6位非自增、错码不改状态）、待付款超时关单（自动取消回补、重复调用幂等）、订单明细价格快照。
- **第 5 轮（成团与健壮性）**：成团判定（已付款类订单计入参团、待付款不计）、未成团截团自动解散（待付款取消回补、已付款进退款中、重复调用幂等；未到截团/已成团不解散）、异常输入友好拒绝（地址空白/坏手机号、天量数量、负超时；券码与登录手机号容忍大小写空格）、返回订单深拷贝防外部污染、下单成功后刷新幂等键可再下新单、详情页订单不存在空状态。
- **第 6 轮（守卫与隔离）**：截团后禁止新下单（已解散/已成团关闭/已过截团时间均拒绝 `GROUP_CLOSED`，但重复提交旧幂等键仍返回旧单不误拒）、订单用户隔离（`getOrder(id,userId)` 他人返回 null、列表互不可见）、再来一单 `reorderOrder`（同商品现价快照重新扣库存、不带旧券旧时段、只能重下自己的单、库存不足整单拒绝）、时段/自提点封装拷贝防外部篡改。
- **第 7 轮（防套利与会话安全）**：满减券每人限用一次（复用拒绝 `COUPON_USED` 不扣库存、他人可用同码、取消/退款完成释放券）、幂等键绑定请求指纹（同键不同购物车/券/时段拒绝 `IDEMPOTENCY_CONFLICT`，同请求仍返回旧单）、登录 token 随机不可预测且带过期、`logout(token)` 立即失效、登录试错 5 次锁定 10 分钟（`LOGIN_LOCKED`，到期恢复）、拆行小数数量拒绝 `BAD_QTY`、退款中订单释放自提时段名额、再来一单原地址已删时回退默认地址。
- **第 8 轮（对抗守卫）**：设默认地址失败保留原默认、坏注入时间拒绝 `BAD_TIME`（不绕截团、凭证不永生）、取货码随机不可推算且试错 5 次锁定 `PICKUP_LOCKED`（团长 `resetPickupCode` 重置后可核销）、畸形购物车编码错误 `BAD_CART` 不崩溃、券预览 `quote(cart,couponCode,userId)` 带用户与下单一致拒绝已用券、注入时间一致性（`createdAt` 用注入时间）、坏种子拒绝启动 `BAD_SEED`（重复 id/负价负库存/坏截团时间）、幽灵用户加地址拒绝。
- **第 9 轮（类型伪装与种子完整性）**：幂等键须为 1-128 位字符串（对象键碰撞拒绝 `BAD_IDEMPOTENCY_KEY`）、再来一单必须带本人 `userId`（缺失拒绝）、种子完整性（重复券码/时段/地址/手机号、幽灵地址、多默认地址、空密码、成团目标与价格库存上限均 `BAD_SEED`）、地址字段长度上限、未成团解散覆盖分拣中/待自提订单进退款不留孤儿单（分拣/待自提可走退款分支回补）、取货码/券码拒绝对象 `toString` 类型伪装、金额溢出拒绝 `AMOUNT_OVERFLOW`。

- **第 10 轮（种子形状与资源上限）**：种子顶层形状与必填字段校验（空对象/非对象/缺自提点/缺商品名/坏地址种子/数字 id 均 `BAD_SEED` 编码拒绝不崩溃）、种子券码大小写空格规范化（小写种子券可用）、登录手机号与地址字段类型严格（对象 `toString` 伪装、`isDefault` 字符串拒绝）、资源上限（购物车超 100 行 `BAD_CART`、拆行总量超 9999 `BAD_QTY`、每人地址超 20 个拒绝）、空白券码视为不用券、幂等指纹按合并后购物车规范化（拆行/合行同请求不误冲突）、幽灵用户报价拒绝、天量超时 `BAD_TIMEOUT` 与坏备注 `BAD_NOTE` 拒绝、取货码占用集合 O(1) 查重提速。

## 功能规格（接口契约）
实现目录须含 `core/groupbuy-core.js`，导出 `createStore(seed)` 与 `seedData()`。store 方法：
`listProducts() / getProduct(id) / cartTotal(cart) / quote(cart,couponCode,userId?) / listCoupons() / pickupSlots / login(phone,password,nowIso?) / userByToken(token,nowIso?) / logout(token) / listAddresses(userId) / addAddress(userId,addr) / setDefaultAddress(userId,id) / deleteAddress(userId,id) / checkout({userId,cart,idempotencyKey,addressId,couponCode,pickupSlot}) / transitionOrder(orderId,next) / verifyPickup(orderId,code) / resetPickupCode(orderId) / closeExpiredOrders(nowIso,timeoutMinutes) / groupStatus() / closeGroupBuy(nowIso) / getOrder(id,userId?) / reorderOrder(orderId,{userId,idempotencyKey}) / listOrders(userId)`。
- 商品字段含 `id/name/priceCents/stock/unit`，列表派生 `soldOut/lowStock/priceYuan`。
- checkout 成功返回订单（含 `id/items/totalCents/status:'pending_pay'/history`）；重复提交返回同订单且 `duplicated:true`。
- 错误以 `err.code` 区分：`OUT_OF_STOCK / EMPTY_CART / MISSING_IDEMPOTENCY_KEY / ADDRESS_NOT_FOUND / LOGIN_FAILED / BAD_ADDRESS / BAD_TRANSITION / COUPON_INVALID / COUPON_THRESHOLD / `BAD_PICKUP_SLOT / SLOT_FULL / PICKUP_CODE_WRONG / BAD_QTY / BAD_TIMEOUT / BAD_TIME / GROUP_CLOSED` 等，message 用中文大白话。
- 五主页面 `index/cart/checkout/orders/order-detail` + 保留页 `login/address`，均在 `app.json` 注册；下单页提交中禁用、商品页售罄置灰与库存紧张提示、空购物车引导、订单详情状态时间线；首页须有「我的订单」「登录」入口；地址页点选地址即设为默认并返回结算页；订单时间须本地格式化显示，不得直接显示 UTC 原始字符串。

## 验收标准（逐条，对应原题 5 条）
1. 完整题包：任务说明（本文件）、初始 workspace、参考解、verifier 齐全。
2. 环境独立启动稳定复现：零依赖、仅 Node、Mock 离线、无需微信开发者账号/密钥；`node 03-reference-solution/demo.js` 可重复运行。
3. verifier 独立设计覆盖功能与回归（含正确性、性能、交互）：121 项 = 功能 F01-F91 + 回归 R01-R08 + 交互行为 I01-I20 + 性能 P01-P02（含固定种子 200 步随机操作库存守恒性质测试）。交互段为离线行为模拟：假 wx/App/Page 真实加载页面 JS，模拟点击与跳转，断言库存/订单/购物车状态同步，不查关键词。
4. 不完整实现与规避测试不通过、不同正确实现均通过：十一份 fixture（缺幂等/缺超卖防护/缺失跳转/状态不同步/缺取消回补/缺截团解散/缺第6轮守卫/缺第7轮守卫/缺第8轮守卫/缺第9轮守卫/缺第10轮守卫）与初始 workspace 均被判不过（exit 1 并列失败项）；verifier 只测公开契约行为，不绑内部实现。
5. 来源授权说明：见 `SOURCE-AND-LICENSE.md` 与 `LICENSE`（MIT，原创代码、合成数据）。

## 约束
- 代码原创、数据合成，不抄素材文案；中文界面大白话提示。
- 仅 Node 与公开包（本包零依赖）；不需微信开发者账号密钥；Mock 离线运行。
- 多轮修改保留已有登录与地址模块行为（R01-R08 回归）。
- 金额用整数分，禁止浮点金额；库存不得为负；同幂等键不得生成两单。

## 页面交互契约（verifier 行为模拟依赖的公开约定）
页面事件处理函数名：index 页 `addToCart/goCart/goOrders/goLogin`，cart 页 `inc/dec/goCheckout`，
checkout 页 `goAddress/submit/onCoupon/chooseSlot`（提交中守卫 `data.submitting`，券与时段预览同步），address 页 `choose`（点选设默认并返回），
orders 页 `goDetail/cancel/reorder`（取消回补+状态徽标同步），login 页 `login`。跳转用 `wx.navigateTo/navigateBack`，数据同步用 `setData`。
不同实现只要遵守此契约与 core 接口，内部写法不限。
