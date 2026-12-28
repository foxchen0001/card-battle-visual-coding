# VERIFICATION — 真实命令与原始输出

环境：Node v24.22.1，零依赖，Mock 离线。记录时间：2026-12-28 14:00（Asia/Shanghai）。

## 第一轮检查（发现问题与修复）
命令：对参考解 / 初始 workspace / 两份 fixture 分别运行 `node 04-verifier/verifier.js <目录>`。
发现问题：
1. `incomplete-no-oversell-guard` fixture 加载失败 `SyntaxError: Unexpected end of input`——生成时用 `//` 行注释替换库存校验语句，注释吞掉了同行闭合花括号。修复：改用 `/* ... */` 块注释重新生成，fixture 恢复为「能运行但缺超卖防护」的真实不完整实现。
2. 初始 workspace 回归 R07（设置默认地址唯一）误失败（期望1实际2）——初始版 `addAddress` 生成 id `a1` 与种子默认地址撞号。修复：id 改为 `a-new-<seq>`。修复后初始版登录/地址回归 R01-R07 全过，仅下单 TODO 相关项失败，符合「已有模块完整、下单待实现」的题面。
3. 第一轮其余结果符合预期：参考解 48/48 exit 0；缺幂等 fixture 45/48 exit 1（F23/F24/F25 失败）；初始版 exit 1。

## 第二轮复检（修复后，原始输出如下）

### 演示 demo
`$ node 03-reference-solution/demo.js` → exit=0
```
自提点: 梯坎团长·巷子口自提点 | 07:00-21:00
登录: 小巷居民
商品: 高山脆李 1kg ¥12.90 库存20 | 手工红糖糍粑 8个 ¥9.90 库存5(库存紧张) | 土鸡蛋 30枚 ¥25.90 库存12 | 老坛泡菜 500g ¥7.90 库存0(售罄) | 现磨豆浆粉 400g ¥15.90 库存30 | 梯坎腊肉 500g ¥49.90 库存3(库存紧张)
购物车合计: ¥35.70
下单: ord-0002 ¥35.70 待付款 | 重复点同一单: true duplicated=true | p1库存: 18
超卖拦截: OUT_OF_STOCK 「梯坎腊肉 500g」只剩 3 块了，少买一点或等下一团
状态流转→ 已付款·等团长备货
状态流转→ 团长正在分拣
状态流转→ 已到自提点·请来取
状态流转→ 已自提
订单时间线: pending_pay → paid → picking → ready → picked
```

### 参考解 verifier（期望 exit 0）
`$ node 04-verifier/verifier.js 03-reference-solution` → exit=0
```
PASS F01 商品列表非空且含自提点场景商品
PASS F02 售罄商品标记 soldOut
PASS F03 低库存商品标记 lowStock
PASS F04 价格以分存储且元显示正确
PASS F05 购物车金额计算(分)
PASS F06 购物车件数计算
PASS F07 空购物车金额为0
PASS F08 购物车未知商品抛错
PASS F09 下单成功生成订单且状态待付款
PASS F10 下单后库存正确扣减
PASS F11 订单金额与购物车一致
PASS F12 多商品整单扣减
PASS F13 同商品拆行合并校验(拆行超卖拦截)
PASS F14 空购物车下单拒绝
PASS F15 未登录用户下单拒绝
PASS F16 错误地址下单拒绝
PASS F17 超卖拦截:买超过库存被拒
PASS F18 超卖拒绝后库存不变
PASS F19 整单原子性:一商品不足则其他商品也不扣
PASS F20 售罄商品下单被拒
PASS F21 恰好买完库存成功且库存归零
PASS F22 并发下单不超卖(50并发抢5件,成功≤5且库存≥0)
PASS F23 同幂等键重复提交只生成一单(同订单号)
PASS F24 同幂等键重复提交只扣一次库存
PASS F25 重复提交标记 duplicated
PASS F26 不同幂等键生成不同订单
PASS F27 缺幂等键下单拒绝
PASS F28 幂等键按用户隔离(同键不同用户不串单)
PASS F29 合法流转 待付款→已付款→分拣→待自提→已自提
PASS F30 非法跳级 待付款→已自提 被拒
PASS F31 取消后不可再付款
PASS F32 状态历史时间线完整记录
PASS F33 订单列表可查到已下订单
PASS R01 登录成功返回token与用户
PASS R02 密码错误登录被拒
PASS R03 token可还原用户且不泄露密码
PASS R04 地址列表含默认地址
PASS R05 新增地址成功
PASS R06 新增地址缺字段被拒
PASS R07 设置默认地址生效且唯一
PASS R08 下单后登录/地址仍可用(回归)
PASS I01 五个主页面文件齐全(index/cart/checkout/orders/order-detail)
PASS I02 登录与地址页面保留
PASS I03 app.json 注册全部页面
PASS I04 下单页含防重复点击(提交中禁用)
PASS I05 商品页含售罄/库存紧张提示
PASS I06 订单详情含状态时间线
  (200单耗时 3ms)
PASS P01 性能:200次下单+查询在2秒内完成

结果: 48 通过 / 0 失败 / 共 48 项  实现目录=/home/hatch/workspace/clawhunt-19276/wechat-groupbuy-miniprogram/03-reference-solution
VERDICT: PASS
```

### 初始 workspace verifier（期望 exit 1）
`$ node 04-verifier/verifier.js 02-initial-workspace` → exit=1
```
FAIL F09 下单成功生成订单且状态待付款 — TODO：下单还没实现
FAIL F10 下单后库存正确扣减 — TODO：下单还没实现
FAIL F11 订单金额与购物车一致 — TODO：下单还没实现
FAIL F12 多商品整单扣减 — TODO：下单还没实现
FAIL F13 同商品拆行合并校验(拆行超卖拦截) — 错误码期望 OUT_OF_STOCK 实际 NOT_IMPLEMENTED(TODO：下单还没实现)
FAIL F14 空购物车下单拒绝 — 错误码期望 EMPTY_CART 实际 NOT_IMPLEMENTED(TODO：下单还没实现)
FAIL F16 错误地址下单拒绝 — 错误码期望 ADDRESS_NOT_FOUND 实际 NOT_IMPLEMENTED(TODO：下单还没实现)
FAIL F17 超卖拦截:买超过库存被拒 — 错误码期望 OUT_OF_STOCK 实际 NOT_IMPLEMENTED(TODO：下单还没实现)
FAIL F20 售罄商品下单被拒 — 错误码期望 OUT_OF_STOCK 实际 NOT_IMPLEMENTED(TODO：下单还没实现)
FAIL F21 恰好买完库存成功且库存归零 — TODO：下单还没实现
FAIL F22 并发下单不超卖(50并发抢5件,成功≤5且库存≥0) —  期望 OUT_OF_STOCK 实际 NOT_IMPLEMENTED
FAIL F23 同幂等键重复提交只生成一单(同订单号) — TODO：下单还没实现
FAIL F24 同幂等键重复提交只扣一次库存 — TODO：下单还没实现
FAIL F25 重复提交标记 duplicated — TODO：下单还没实现
FAIL F26 不同幂等键生成不同订单 — TODO：下单还没实现
FAIL F27 缺幂等键下单拒绝 — 错误码期望 MISSING_IDEMPOTENCY_KEY 实际 NOT_IMPLEMENTED(TODO：下单还没实现)
FAIL F28 幂等键按用户隔离(同键不同用户不串单) — TODO：下单还没实现
FAIL F29 合法流转 待付款→已付款→分拣→待自提→已自提 — TODO：下单还没实现
FAIL F30 非法跳级 待付款→已自提 被拒 — TODO：下单还没实现
FAIL F31 取消后不可再付款 — TODO：下单还没实现
FAIL F32 状态历史时间线完整记录 — TODO：下单还没实现
FAIL F33 订单列表可查到已下订单 — TODO：下单还没实现
FAIL R08 下单后登录/地址仍可用(回归) — TODO：下单还没实现
FAIL I04 下单页含防重复点击(提交中禁用) — 未见防重复点击处理
FAIL I05 商品页含售罄/库存紧张提示 — 缺库存提示文案
FAIL I06 订单详情含状态时间线 — 缺状态时间线
FAIL P01 性能:200次下单+查询在2秒内完成 — TODO：下单还没实现
结果: 21 通过 / 27 失败 / 共 48 项  实现目录=/home/hatch/workspace/clawhunt-19276/wechat-groupbuy-miniprogram/02-initial-workspace
（PASS 明细省略，失败项全列）
```

### 缺幂等 fixture（期望 exit 1）
`$ node 04-verifier/verifier.js 04-verifier/fixtures/incomplete-no-idempotency` → exit=1
```
PASS F01 商品列表非空且含自提点场景商品
PASS F02 售罄商品标记 soldOut
PASS F03 低库存商品标记 lowStock
PASS F04 价格以分存储且元显示正确
PASS F05 购物车金额计算(分)
PASS F06 购物车件数计算
PASS F07 空购物车金额为0
PASS F08 购物车未知商品抛错
PASS F09 下单成功生成订单且状态待付款
PASS F10 下单后库存正确扣减
PASS F11 订单金额与购物车一致
PASS F12 多商品整单扣减
PASS F13 同商品拆行合并校验(拆行超卖拦截)
PASS F14 空购物车下单拒绝
PASS F15 未登录用户下单拒绝
PASS F16 错误地址下单拒绝
PASS F17 超卖拦截:买超过库存被拒
PASS F18 超卖拒绝后库存不变
PASS F19 整单原子性:一商品不足则其他商品也不扣
PASS F20 售罄商品下单被拒
PASS F21 恰好买完库存成功且库存归零
PASS F22 并发下单不超卖(50并发抢5件,成功≤5且库存≥0)
FAIL F23 同幂等键重复提交只生成一单(同订单号) —  期望 ord-0002 实际 ord-0001
FAIL F24 同幂等键重复提交只扣一次库存 —  期望 18 实际 16
FAIL F25 重复提交标记 duplicated —  期望 true 实际 false
PASS F26 不同幂等键生成不同订单
PASS F27 缺幂等键下单拒绝
PASS F28 幂等键按用户隔离(同键不同用户不串单)
PASS F29 合法流转 待付款→已付款→分拣→待自提→已自提
PASS F30 非法跳级 待付款→已自提 被拒
PASS F31 取消后不可再付款
PASS F32 状态历史时间线完整记录
PASS F33 订单列表可查到已下订单
PASS R01 登录成功返回token与用户
PASS R02 密码错误登录被拒
PASS R03 token可还原用户且不泄露密码
PASS R04 地址列表含默认地址
PASS R05 新增地址成功
PASS R06 新增地址缺字段被拒
PASS R07 设置默认地址生效且唯一
PASS R08 下单后登录/地址仍可用(回归)
PASS I01 五个主页面文件齐全(index/cart/checkout/orders/order-detail)
PASS I02 登录与地址页面保留
PASS I03 app.json 注册全部页面
PASS I04 下单页含防重复点击(提交中禁用)
PASS I05 商品页含售罄/库存紧张提示
PASS I06 订单详情含状态时间线
  (200单耗时 3ms)
PASS P01 性能:200次下单+查询在2秒内完成

结果: 45 通过 / 3 失败 / 共 48 项  实现目录=/home/hatch/workspace/clawhunt-19276/wechat-groupbuy-miniprogram/04-verifier/fixtures/incomplete-no-idempotency
失败项:
- F23 同幂等键重复提交只生成一单(同订单号):  期望 ord-0002 实际 ord-0001
- F24 同幂等键重复提交只扣一次库存:  期望 18 实际 16
- F25 重复提交标记 duplicated:  期望 true 实际 false
```

### 缺超卖防护 fixture（期望 exit 1）
`$ node 04-verifier/verifier.js 04-verifier/fixtures/incomplete-no-oversell-guard` → exit=1
```
PASS F01 商品列表非空且含自提点场景商品
PASS F02 售罄商品标记 soldOut
PASS F03 低库存商品标记 lowStock
PASS F04 价格以分存储且元显示正确
PASS F05 购物车金额计算(分)
PASS F06 购物车件数计算
PASS F07 空购物车金额为0
PASS F08 购物车未知商品抛错
PASS F09 下单成功生成订单且状态待付款
PASS F10 下单后库存正确扣减
PASS F11 订单金额与购物车一致
PASS F12 多商品整单扣减
FAIL F13 同商品拆行合并校验(拆行超卖拦截) — 应抛错却没抛
PASS F14 空购物车下单拒绝
PASS F15 未登录用户下单拒绝
PASS F16 错误地址下单拒绝
FAIL F17 超卖拦截:买超过库存被拒 — 应抛错却没抛
FAIL F18 超卖拒绝后库存不变 —  期望 3 实际 -1
FAIL F19 整单原子性:一商品不足则其他商品也不扣 —  期望 20 实际 19
FAIL F20 售罄商品下单被拒 — 应抛错却没抛
PASS F21 恰好买完库存成功且库存归零
FAIL F22 并发下单不超卖(50并发抢5件,成功≤5且库存≥0) —  期望 5 实际 50
PASS F23 同幂等键重复提交只生成一单(同订单号)
PASS F24 同幂等键重复提交只扣一次库存
PASS F25 重复提交标记 duplicated
PASS F26 不同幂等键生成不同订单
PASS F27 缺幂等键下单拒绝
PASS F28 幂等键按用户隔离(同键不同用户不串单)
PASS F29 合法流转 待付款→已付款→分拣→待自提→已自提
PASS F30 非法跳级 待付款→已自提 被拒
PASS F31 取消后不可再付款
PASS F32 状态历史时间线完整记录
PASS F33 订单列表可查到已下订单
PASS R01 登录成功返回token与用户
PASS R02 密码错误登录被拒
PASS R03 token可还原用户且不泄露密码
PASS R04 地址列表含默认地址
PASS R05 新增地址成功
PASS R06 新增地址缺字段被拒
PASS R07 设置默认地址生效且唯一
PASS R08 下单后登录/地址仍可用(回归)
PASS I01 五个主页面文件齐全(index/cart/checkout/orders/order-detail)
PASS I02 登录与地址页面保留
PASS I03 app.json 注册全部页面
PASS I04 下单页含防重复点击(提交中禁用)
PASS I05 商品页含售罄/库存紧张提示
PASS I06 订单详情含状态时间线
  (200单耗时 4ms)
PASS P01 性能:200次下单+查询在2秒内完成

结果: 42 通过 / 6 失败 / 共 48 项  实现目录=/home/hatch/workspace/clawhunt-19276/wechat-groupbuy-miniprogram/04-verifier/fixtures/incomplete-no-oversell-guard
失败项:
- F13 同商品拆行合并校验(拆行超卖拦截): 应抛错却没抛
- F17 超卖拦截:买超过库存被拒: 应抛错却没抛
- F18 超卖拒绝后库存不变:  期望 3 实际 -1
- F19 整单原子性:一商品不足则其他商品也不扣:  期望 20 实际 19
- F20 售罄商品下单被拒: 应抛错却没抛
- F22 并发下单不超卖(50并发抢5件,成功≤5且库存≥0):  期望 5 实际 50
```

### 初始版 demo（登录可用、下单 TODO）
`$ node 02-initial-workspace/demo.js` → exit=0
```
{
  token: 'tok-u1-1',
  user: { id: 'u1', phone: '13800000001', nickname: '小巷居民' }
}
预期未实现: NOT_IMPLEMENTED TODO：下单还没实现
```

### 目录树与文件数
```
./01-task-description.md
./02-initial-workspace/app.js
./02-initial-workspace/app.json
./02-initial-workspace/app.wxss
./02-initial-workspace/core/_seed.js
./02-initial-workspace/core/groupbuy-core.js
./02-initial-workspace/demo.js
./02-initial-workspace/package.json
./02-initial-workspace/pages/address/address.js
./02-initial-workspace/pages/address/address.json
./02-initial-workspace/pages/address/address.wxml
./02-initial-workspace/pages/address/address.wxss
./02-initial-workspace/pages/cart/cart.js
./02-initial-workspace/pages/cart/cart.json
./02-initial-workspace/pages/cart/cart.wxml
./02-initial-workspace/pages/cart/cart.wxss
./02-initial-workspace/pages/checkout/checkout.js
./02-initial-workspace/pages/checkout/checkout.json
./02-initial-workspace/pages/checkout/checkout.wxml
./02-initial-workspace/pages/checkout/checkout.wxss
./02-initial-workspace/pages/index/index.js
./02-initial-workspace/pages/index/index.json
./02-initial-workspace/pages/index/index.wxml
./02-initial-workspace/pages/index/index.wxss
./02-initial-workspace/pages/login/login.js
./02-initial-workspace/pages/login/login.json
./02-initial-workspace/pages/login/login.wxml
./02-initial-workspace/pages/login/login.wxss
./02-initial-workspace/pages/order-detail/order-detail.js
./02-initial-workspace/pages/order-detail/order-detail.json
./02-initial-workspace/pages/order-detail/order-detail.wxml
./02-initial-workspace/pages/order-detail/order-detail.wxss
./02-initial-workspace/pages/orders/orders.js
./02-initial-workspace/pages/orders/orders.json
./02-initial-workspace/pages/orders/orders.wxml
./02-initial-workspace/pages/orders/orders.wxss
./02-initial-workspace/services/mock-api.js
./03-reference-solution/app.js
./03-reference-solution/app.json
./03-reference-solution/app.wxss
./03-reference-solution/core/groupbuy-core.js
./03-reference-solution/demo.js
./03-reference-solution/package.json
./03-reference-solution/pages/address/address.js
./03-reference-solution/pages/address/address.json
./03-reference-solution/pages/address/address.wxml
./03-reference-solution/pages/address/address.wxss
./03-reference-solution/pages/cart/cart.js
./03-reference-solution/pages/cart/cart.json
./03-reference-solution/pages/cart/cart.wxml
./03-reference-solution/pages/cart/cart.wxss
./03-reference-solution/pages/checkout/checkout.js
./03-reference-solution/pages/checkout/checkout.json
./03-reference-solution/pages/checkout/checkout.wxml
./03-reference-solution/pages/checkout/checkout.wxss
./03-reference-solution/pages/index/index.js
./03-reference-solution/pages/index/index.json
./03-reference-solution/pages/index/index.wxml
./03-reference-solution/pages/index/index.wxss
./03-reference-solution/pages/login/login.js
./03-reference-solution/pages/login/login.json
./03-reference-solution/pages/login/login.wxml
./03-reference-solution/pages/login/login.wxss
./03-reference-solution/pages/order-detail/order-detail.js
./03-reference-solution/pages/order-detail/order-detail.json
./03-reference-solution/pages/order-detail/order-detail.wxml
./03-reference-solution/pages/order-detail/order-detail.wxss
./03-reference-solution/pages/orders/orders.js
./03-reference-solution/pages/orders/orders.json
./03-reference-solution/pages/orders/orders.wxml
./03-reference-solution/pages/orders/orders.wxss
./03-reference-solution/services/mock-api.js
./04-verifier/fixtures/incomplete-no-idempotency/app.js
./04-verifier/fixtures/incomplete-no-idempotency/app.json
./04-verifier/fixtures/incomplete-no-idempotency/app.wxss
./04-verifier/fixtures/incomplete-no-idempotency/core/groupbuy-core.js
./04-verifier/fixtures/incomplete-no-idempotency/package.json
./04-verifier/fixtures/incomplete-no-idempotency/pages/address/address.js
./04-verifier/fixtures/incomplete-no-idempotency/pages/address/address.json
./04-verifier/fixtures/incomplete-no-idempotency/pages/address/address.wxml
./04-verifier/fixtures/incomplete-no-idempotency/pages/address/address.wxss
./04-verifier/fixtures/incomplete-no-idempotency/pages/cart/cart.js
./04-verifier/fixtures/incomplete-no-idempotency/pages/cart/cart.json
./04-verifier/fixtures/incomplete-no-idempotency/pages/cart/cart.wxml
./04-verifier/fixtures/incomplete-no-idempotency/pages/cart/cart.wxss
./04-verifier/fixtures/incomplete-no-idempotency/pages/checkout/checkout.js
./04-verifier/fixtures/incomplete-no-idempotency/pages/checkout/checkout.json
./04-verifier/fixtures/incomplete-no-idempotency/pages/checkout/checkout.wxml
./04-verifier/fixtures/incomplete-no-idempotency/pages/checkout/checkout.wxss
./04-verifier/fixtures/incomplete-no-idempotency/pages/index/index.js
./04-verifier/fixtures/incomplete-no-idempotency/pages/index/index.json
./04-verifier/fixtures/incomplete-no-idempotency/pages/index/index.wxml
./04-verifier/fixtures/incomplete-no-idempotency/pages/index/index.wxss
./04-verifier/fixtures/incomplete-no-idempotency/pages/login/login.js
./04-verifier/fixtures/incomplete-no-idempotency/pages/login/login.json
./04-verifier/fixtures/incomplete-no-idempotency/pages/login/login.wxml
./04-verifier/fixtures/incomplete-no-idempotency/pages/login/login.wxss
./04-verifier/fixtures/incomplete-no-idempotency/pages/order-detail/order-detail.js
./04-verifier/fixtures/incomplete-no-idempotency/pages/order-detail/order-detail.json
./04-verifier/fixtures/incomplete-no-idempotency/pages/order-detail/order-detail.wxml
./04-verifier/fixtures/incomplete-no-idempotency/pages/order-detail/order-detail.wxss
./04-verifier/fixtures/incomplete-no-idempotency/pages/orders/orders.js
./04-verifier/fixtures/incomplete-no-idempotency/pages/orders/orders.json
./04-verifier/fixtures/incomplete-no-idempotency/pages/orders/orders.wxml
./04-verifier/fixtures/incomplete-no-idempotency/pages/orders/orders.wxss
./04-verifier/fixtures/incomplete-no-idempotency/services/mock-api.js
./04-verifier/fixtures/incomplete-no-oversell-guard/app.js
./04-verifier/fixtures/incomplete-no-oversell-guard/app.json
./04-verifier/fixtures/incomplete-no-oversell-guard/app.wxss
./04-verifier/fixtures/incomplete-no-oversell-guard/core/groupbuy-core.js
./04-verifier/fixtures/incomplete-no-oversell-guard/package.json
./04-verifier/fixtures/incomplete-no-oversell-guard/pages/address/address.js
./04-verifier/fixtures/incomplete-no-oversell-guard/pages/address/address.json
./04-verifier/fixtures/incomplete-no-oversell-guard/pages/address/address.wxml
./04-verifier/fixtures/incomplete-no-oversell-guard/pages/address/address.wxss
./04-verifier/fixtures/incomplete-no-oversell-guard/pages/cart/cart.js
./04-verifier/fixtures/incomplete-no-oversell-guard/pages/cart/cart.json
./04-verifier/fixtures/incomplete-no-oversell-guard/pages/cart/cart.wxml
./04-verifier/fixtures/incomplete-no-oversell-guard/pages/cart/cart.wxss
./04-verifier/fixtures/incomplete-no-oversell-guard/pages/checkout/checkout.js
./04-verifier/fixtures/incomplete-no-oversell-guard/pages/checkout/checkout.json
./04-verifier/fixtures/incomplete-no-oversell-guard/pages/checkout/checkout.wxml
./04-verifier/fixtures/incomplete-no-oversell-guard/pages/checkout/checkout.wxss
./04-verifier/fixtures/incomplete-no-oversell-guard/pages/index/index.js
./04-verifier/fixtures/incomplete-no-oversell-guard/pages/index/index.json
./04-verifier/fixtures/incomplete-no-oversell-guard/pages/index/index.wxml
./04-verifier/fixtures/incomplete-no-oversell-guard/pages/index/index.wxss
./04-verifier/fixtures/incomplete-no-oversell-guard/pages/login/login.js
./04-verifier/fixtures/incomplete-no-oversell-guard/pages/login/login.json
./04-verifier/fixtures/incomplete-no-oversell-guard/pages/login/login.wxml
./04-verifier/fixtures/incomplete-no-oversell-guard/pages/login/login.wxss
./04-verifier/fixtures/incomplete-no-oversell-guard/pages/order-detail/order-detail.js
./04-verifier/fixtures/incomplete-no-oversell-guard/pages/order-detail/order-detail.json
./04-verifier/fixtures/incomplete-no-oversell-guard/pages/order-detail/order-detail.wxml
./04-verifier/fixtures/incomplete-no-oversell-guard/pages/order-detail/order-detail.wxss
./04-verifier/fixtures/incomplete-no-oversell-guard/pages/orders/orders.js
./04-verifier/fixtures/incomplete-no-oversell-guard/pages/orders/orders.json
./04-verifier/fixtures/incomplete-no-oversell-guard/pages/orders/orders.wxml
./04-verifier/fixtures/incomplete-no-oversell-guard/pages/orders/orders.wxss
./04-verifier/fixtures/incomplete-no-oversell-guard/services/mock-api.js
./04-verifier/verifier.js
./LICENSE
./README.md
./SOURCE-AND-LICENSE.md
---
144
```

## 结论
参考解 48/48 全过 exit 0；初始 workspace 与两份不完整实现均 exit 1 并给出具体失败项；verifier 共 48 项（功能33+回归8+交互6+性能1）≥30。
