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

## v2 返工版复跑（2026-12-29，微信开发者工具预览后修 3 处体验问题）

预览发现：首页无「我的订单/登录」入口、地址点选不返回、订单时间显示 UTC 原始串。v2 修复后 verifier 新增交互断言 I07-I09，总数 48→51 项（功能33+回归8+交互9+性能1）。真实输出摘要（Node v24.22.1）：

```
$ node 03-reference-solution/demo.js        # exit 0
下单: ord-0002 ¥35.70 待付款 | 重复点同一单: true duplicated=true | p1库存: 18
超卖拦截: OUT_OF_STOCK 「梯坎腊肉 500g」只剩 3 块了，少买一点或等下一团
状态流转→ 已付款·等团长备货 → 团长正在分拣 → 已到自提点·请来取 → 已自提

$ node 04-verifier/verifier.js 03-reference-solution   # exit 0
PASS I07 首页含我的订单/登录入口并跳转对应页
PASS I08 地址页点选即设默认并返回
PASS I09 订单时间本地格式化显示(非UTC原始串)
结果: 51 通过 / 0 失败 / 共 51 项
VERDICT: PASS

$ node 04-verifier/verifier.js 02-initial-workspace    # exit 1（TODO 未实现，22/51；地址模块完整含 I08）
$ node 04-verifier/verifier.js 04-verifier/fixtures/incomplete-no-idempotency   # exit 1，48/51，仅 F23/F24/F25
$ node 04-verifier/verifier.js 04-verifier/fixtures/incomplete-no-oversell-guard # exit 1，45/51，仅 F13/F17-F20/F22
JS 语法: 44 个文件 node --check 失败 0；JSON: 36 个文件解析失败 0
干净目录复现: /tmp 全新复制 verifier 51/51 exit 0，demo exit 0
时间格式化示例: 2026-12-28T15:51:51.330Z → 2026-12-28 23:51:51（Asia/Shanghai 本地时间）
```

## v3 返工版复跑（2026-12-31，买家退回第1轮：交互验证须行为级）
买家意见：I01-I06 只查关键词，未验证点击跳转、下单后库存/订单状态同步、重复点击阻断。
v3 改动：verifier 交互段改为离线行为模拟（假 wx/App/Page 真实加载页面 JS，模拟点击/跳转/setData，
断言库存/订单/购物车同步），I01-I12 共12项，总数 51→54；新增两份对照 fixture
（incomplete-missing-navigation 缺失跳转、incomplete-state-desync 状态不同步）；
参考解补售罄/超库存加购守卫。页面逻辑其余沿用 v2（已微信开发者工具逐页预览）。

真实输出摘要（Node v24.22.1，2026-12-31）：
```
$ node 04-verifier/verifier.js 03-reference-solution   # exit 0
PASS I02 首页onShow真实加载商品含售罄/低库存标记
PASS I03 点击加购更新购物车计数/金额,售罄加购被阻断
PASS I04 首页点击跳转购物车/订单/登录页
PASS I05 购物车增减同步金额,减到0移除,跳转结算
PASS I06 结算页显示明细/默认地址,地址点选设默认并返回后同步
PASS I07 提交下单跳转详情且库存/订单/购物车同步
PASS I08 重复点击提交被阻断只生成一单只扣一次库存
PASS I09 订单列表/详情真实显示订单与本地时间,点击跳转详情
PASS I10 登录页错密不跳转,正确登录同步用户并返回
PASS I11 订单状态流转后列表/详情同步新状态与时间线
PASS I12 空购物车提交被阻断不生成订单不跳转详情
结果: 54 通过 / 0 失败 / 共 54 项
VERDICT: PASS

$ node 04-verifier/verifier.js 04-verifier/fixtures/incomplete-missing-navigation # exit 1，52/54
FAIL I04 首页点击跳转购物车/订单/登录页 — 未跳转购物车
FAIL I07 提交下单跳转详情且库存/订单/购物车同步 — 未跳转订单详情
$ node 04-verifier/verifier.js 04-verifier/fixtures/incomplete-state-desync       # exit 1，52/54
FAIL I07 提交下单跳转详情且库存/订单/购物车同步 — 下单后订单数 期望 1 实际 0
FAIL I08 重复点击提交被阻断只生成一单只扣一次库存 — 连点生成多单 期望 1 实际 0（订单未同步到 app store）
$ node 04-verifier/verifier.js 04-verifier/fixtures/incomplete-no-idempotency   # exit 1，51/54，仅 F23/F24/F25
$ node 04-verifier/verifier.js 04-verifier/fixtures/incomplete-no-oversell-guard # exit 1，48/54，仅 F13/F17-F20/F22
$ node 04-verifier/verifier.js 02-initial-workspace    # exit 1，20/54（TODO 未实现）
$ node 03-reference-solution/demo.js                  # exit 0
JS 语法: 64 文件 node --check 失败 0；JSON: 54 文件解析失败 0
干净目录复现: /tmp 全新复制 verifier 54/54 exit 0，demo exit 0
密钥扫描: 无真实凭证（仅合成演示账号 demo123）
文件数: 213
```

## v4 优化轮复跑（2026-12-31，用户要求加难度+优化界面，学习同类做法只学方法）
加难：取消/退款回补只回一次、满减券（门槛/无效整单拒绝不扣库存、预览=实付）、自提时段容量、
删默认地址顺延、6位核销码、超时关单幂等、价格快照；verifier 54→75 项（F49+R8+I17+P1），
新增 incomplete-no-restock 对照 fixture（共五份）。界面：状态徽标/库存条/时段chips/券预览/空状态/取消入口/取货码。
```
$ node 03-reference-solution/demo.js        # exit 0（含用券下单¥46.90、取消回补）
$ node 04-verifier/verifier.js 03-reference-solution   # exit 0，75/75 VERDICT: PASS
$ node 04-verifier/verifier.js 02-initial-workspace     # exit 1（TODO 未实现）
$ fixtures: missing-navigation 72/75(I04/I07/I14) no-idempotency 71/75(F23-25/F45)
  no-oversell 69/75(F13/F17-F20/F22) no-restock 70/75(F34/F35/F48/F49/I15) state-desync 72/75(I07/I08/I14)
JS 74 文件 node --check 失败 0；JSON 63 文件解析失败 0；密钥扫描无真实凭证
干净目录 /tmp 全新复制 verifier 75/75 exit 0；题包文件数 247
```

## v5 优化轮复跑（2026-12-31，能优化就优化+全面 bug 排查）
学习吸收：社区团购成团判定/截团解散；性质测试固定种子随机序列查库存守恒。
新增成团判定/截团解散、异常输入友好拒绝、深拷贝、幂等键刷新、详情空状态；
verifier 75→86 项（F57+R8+I19+P2），新增 incomplete-no-group-dissolve 对照（共六份）。
```
$ node 03-reference-solution/demo.js        # exit 0（含成团进度）
$ node 04-verifier/verifier.js 03-reference-solution   # exit 0，86/86 VERDICT: PASS（200单22ms，1000单+列表29ms）
$ node 04-verifier/verifier.js 02-initial-workspace     # exit 1，21/86（TODO 未实现）
$ fixtures: missing-navigation 85/86(I04) no-group-dissolve 85/86(F51) no-idempotency 82/86(F23-25/F45)
  no-oversell 79/86(F13/F17-F20/F22/F53) no-restock 79/86(F34/F35/F48/F49/F51/F53/I15) state-desync 82/86(I07/I08/I14/I18)
JS 84 文件 node --check 失败 0；JSON 72 文件解析失败 0；密钥扫描无真实凭证
干净目录 /tmp 全新复制 verifier 86/86 exit 0，demo exit 0；题包文件数 281
界面预览：PC 离线，7 页等效渲染截图见 ../预览截图-等效渲染/（非开发者工具截图，已标注）
```

## v6 复跑（2026-12-31，第6轮守卫与隔离）
- 参考解 94/94 exit0（200单 6ms、1000单+列表 25ms）；demo exit0；干净目录复现 94/94。
- 初始版 21/94 exit1；七 fixture 全 exit1：missing-navigation 93/94（I04）、no-group-dissolve 92/94（F51/F58）、
  no-idempotency 87/94（F23-F25/F45/F58-F60）、no-oversell 86/94、no-restock 87/94、
  no-v6-guards 90/94（F58/F59/F61/F63）、state-desync 90/94（I07/I08/I14/I18）。
- JS 95 文件语法 0 失败、JSON 81 解析 0 失败、密钥扫描无真实凭证、题包 316 文件。

## v7 复跑（2026-12-31，第7轮防套利与会话安全）
- 参考解 101/101 exit0；demo exit0；干净目录复现 101/101。
- 初始版 21/101 exit1；八 fixture 全 exit1 且失败精准：missing-navigation 100/101（I04）、
  no-group-dissolve 98/101（F51/F52/F58）、no-idempotency 95/101（F23-F25/F45/F60/F66）、
  no-oversell 93/101、no-restock 94/101、no-v6-guards 97/101（F58/F59/F61/F63）、
  no-v7-guards 94/101（F65-F71）、state-desync 97/101（I07/I08/I14/I18）。
- JS 106 文件语法 0 失败、JSON 90 解析 0 失败、密钥扫描无真实凭证、题包 351 文件。

## v8 复跑（2026-12-31 对抗守卫轮）
- 参考解 108/108 exit0（F78+R8+I20+P2）；demo exit0；干净目录复现 108/108。
- 对抗探针清单 04-verifier/adversarial-probes.js：8类18项全过 exit0。
- 初始版 21/108 exit1；九 fixture 全 exit1：missing-navigation 100/108、no-group-dissolve 98/108、
  no-idempotency 95/108、no-oversell 93/108、no-restock 94/108、no-v6-guards 97/108、
  no-v7-guards 94/108、no-v8-guards 101/108（恰失败 F72-F78）、state-desync 97/108。
- JS118/JSON99 语法解析 0 失败；密钥扫描无真实凭证（仅合成演示账号）。

## v9 复跑（2026-12-31 类型伪装与种子完整性轮）
- 参考解 115/115 exit0（F85+R8+I20+P2）；demo exit0；干净目录复现 115/115。
- 对抗探针 04-verifier/adversarial-probes.js：8类25项全过 exit0。
- 初始版 21/115 exit1；十 fixture 全 exit1：missing-navigation 100/115、no-group-dissolve 98/115、
  no-idempotency 95/115、no-oversell 93/115、no-restock 94/115、no-v6-guards 97/115、
  no-v7-guards 94/115、no-v8-guards 101/115、no-v9-guards 108/115（恰失败 F79-F85）、state-desync 97/115。
- JS129/JSON108 语法解析 0 失败；密钥扫描无真实凭证（仅合成演示账号）；题包 422 文件。

## v10 复跑（2026-12-31 种子形状与资源上限轮）
- 参考解 121/121 exit0（F91+R8+I20+P2；200单 129ms、1000单+列表 806ms）；demo exit0；干净目录复现 121/121（1000单 775ms）。
- 对抗探针 04-verifier/adversarial-probes.js：8类32项全过 exit0。
- 初始版 21/121 exit1；十一 fixture 全 exit1：missing-navigation 100/121、no-group-dissolve 98/121、
  no-idempotency 95/121、no-oversell 93/121、no-restock 94/121、no-v6-guards 97/121、
  no-v7-guards 94/121、no-v8-guards 101/121、no-v9-guards 107/121、no-v10-guards 114/121（恰失败 F86-F91+P02）、state-desync 97/121。
- JS139/JSON117 语法解析 0 失败；密钥扫描无真实凭证（仅合成演示账号）；题包 456 文件。
