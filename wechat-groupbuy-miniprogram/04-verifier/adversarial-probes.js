// 对抗探针清单 v10: 8类逐项实测,任一失败exit1
const {createStore,seedData}=require('../03-reference-solution/core/groupbuy-core.js');
let pass=0,fail=0;const S=()=>createStore(seedData());
function t(cat,name,fn){try{const r=fn();if(r===false)throw new Error('断言假');pass++;console.log('PASS ['+cat+'] '+name)}catch(e){fail++;console.log('FAIL ['+cat+'] '+name+' — '+(e.code||'')+' '+e.message)}}
const throws=(fn,code)=>{try{fn()}catch(e){if(code&&e.code!==code)throw new Error('期望'+code+'实际'+e.code);return}throw new Error('应抛未抛')};
// 异常输入
t('异常输入','畸形购物车编码错误',()=>{const s=S();throws(()=>s.checkout({userId:'u1',cart:[null],idempotencyKey:'a'}),'BAD_CART');throws(()=>s.cartTotal('x'),'BAD_CART');throws(()=>s.quote([{}]),'BAD_CART')});
t('异常输入','坏时间不绕截团/不永生凭证',()=>{const sd=seedData();sd.groupBuy.deadlineIso='2020-01-01T00:00:00Z';const s=createStore(sd);throws(()=>s.checkout({userId:'u1',cart:[{productId:'p1',qty:1}],idempotencyKey:'a',nowIso:'garbage'}),'BAD_TIME');throws(()=>S().login('13800000001','demo123','garbage'),'BAD_TIME')});
t('异常输入','坏种子拒绝启动',()=>{const sd=seedData();sd.products[0].stock=-1;throws(()=>createStore(sd),'BAD_SEED');const sd2=seedData();sd2.groupBuy.deadlineIso='x';throws(()=>createStore(sd2),'BAD_SEED')});
t('异常输入','设默认失败保留原默认',()=>{const s=S();throws(()=>s.setDefaultAddress('u1','nope'),'ADDRESS_NOT_FOUND');return s.listAddresses('u1')[0].isDefault===true});
t('异常输入','幽灵用户加地址拒绝',()=>throws(()=>S().addAddress('ghost',{name:'x',phone:'13800000009',detail:'y'}),'USER_NOT_FOUND'));
// 权限隔离
t('权限隔离','他人查单/列表/再来一单',()=>{const s=S();const o=s.checkout({userId:'u1',cart:[{productId:'p1',qty:1}],idempotencyKey:'a'});return s.getOrder(o.id,'u2')===null&&s.listOrders('u2').length===0});
t('权限隔离','他人地址下单拒绝',()=>throws(()=>S().checkout({userId:'u2',cart:[{productId:'p1',qty:1}],idempotencyKey:'a',addressId:'a1'}),'ADDRESS_NOT_FOUND'));
// 幂等冲突
t('幂等冲突','同键异请求冲突/同请求旧单',()=>{const s=S();const a=s.checkout({userId:'u1',cart:[{productId:'p1',qty:1}],idempotencyKey:'k'});throws(()=>s.checkout({userId:'u1',cart:[{productId:'p3',qty:1}],idempotencyKey:'k'}),'IDEMPOTENCY_CONFLICT');return s.checkout({userId:'u1',cart:[{productId:'p1',qty:1}],idempotencyKey:'k'}).id===a.id});
// 状态死胡同
t('状态死胡同','终态不可流转/非法跳级',()=>{const s=S();const o=s.checkout({userId:'u1',cart:[{productId:'p1',qty:1}],idempotencyKey:'a'});throws(()=>s.transitionOrder(o.id,'picked'),'BAD_TRANSITION');s.transitionOrder(o.id,'cancelled');throws(()=>s.transitionOrder(o.id,'paid'),'BAD_TRANSITION');return true});
t('状态死胡同','核销锁定后重置可核销',()=>{const s=S();const o=s.checkout({userId:'u1',cart:[{productId:'p1',qty:1}],idempotencyKey:'a'});['paid','picking','ready'].forEach(x=>s.transitionOrder(o.id,x));for(let i=0;i<5;i++)throws(()=>s.verifyPickup(o.id,'000000'),'PICKUP_CODE_WRONG');throws(()=>s.verifyPickup(o.id,o.pickupCode),'PICKUP_LOCKED');const r=s.resetPickupCode(o.id);return s.verifyPickup(o.id,r.pickupCode).status==='picked'});
// 金额库存守恒
t('守恒','随机200步库存守恒',()=>{let n=42;const rnd=()=>{n=(n*1103515245+12345)%2147483648;return n/2147483648};const sd=seedData();const init={};sd.products.forEach(p=>init[p.id]=p.stock);const s=createStore(sd);const ids=[];for(let i=0;i<200;i++){try{if(rnd()<0.6)ids.push(s.checkout({userId:'u1',cart:[{productId:'p'+(1+Math.floor(rnd()*6)),qty:1}],idempotencyKey:'r'+i}).id);else if(ids.length)s.transitionOrder(ids[Math.floor(rnd()*ids.length)],'cancelled')}catch(e){if(!e.code)throw e}}
 const held={};s.listOrders('u1').forEach(o=>{if(!['cancelled','refunded'].includes(o.status))o.items.forEach(it=>held[it.productId]=(held[it.productId]||0)+it.qty)});return s.listProducts().every(p=>p.stock>=0&&p.stock+(held[p.id]||0)===init[p.id])});
t('守恒','券预览带用户与下单一致拒绝已用券',()=>{const s=S();s.checkout({userId:'u1',cart:[{productId:'p6',qty:1},{productId:'p5',qty:1}],idempotencyKey:'a',couponCode:'TIKAN5'});throws(()=>s.quote([{productId:'p6',qty:1},{productId:'p5',qty:1}],'TIKAN5','u1'),'COUPON_USED');return true});
// 凭证安全
t('凭证安全','token随机/过期/logout',()=>{const s=S();const a=s.login('13800000001','demo123'),b=s.login('13800000001','demo123');if(a.token===b.token||/tok-u1/.test(a.token))return false;s.logout(a.token);return s.userByToken(a.token)===null&&!!s.userByToken(b.token)});
t('凭证安全','取货码随机不可由序号推算',()=>{const codes=new Set();for(let i=0;i<20;i++){const s=S();codes.add(s.checkout({userId:'u1',cart:[{productId:'p1',qty:1}],idempotencyKey:'a'}).pickupCode)}return codes.size>15});
t('凭证安全','登录锁定',()=>{const s=S();for(let i=0;i<5;i++)throws(()=>s.login('13800000001','x'),'LOGIN_FAILED');throws(()=>s.login('13800000001','demo123'),'LOGIN_LOCKED');return true});
// 并发重复
t('并发重复','50抢5不超卖/同键10连发一单',()=>{const s=S();let ok=0;for(let i=0;i<50;i++)try{s.checkout({userId:'u1',cart:[{productId:'p2',qty:1}],idempotencyKey:'c'+i});ok++}catch(e){}const s2=S();for(let i=0;i<10;i++)s2.checkout({userId:'u1',cart:[{productId:'p1',qty:1}],idempotencyKey:'k'});return ok===5&&s2.listOrders('u1').length===1});
// 边界溢出
t('边界溢出','数量上限/小数/拆行',()=>{const s=S();throws(()=>s.cartTotal([{productId:'p1',qty:100000}]),'BAD_QTY');throws(()=>s.checkout({userId:'u1',cart:[{productId:'p1',qty:1.5},{productId:'p1',qty:1.5}],idempotencyKey:'a'}),'BAD_QTY');return s.getProduct('p1').stock===20});
t('边界溢出','注入时间一致性关单',()=>{const s=S();const o=s.checkout({userId:'u1',cart:[{productId:'p1',qty:1}],idempotencyKey:'a',nowIso:'2020-01-01T00:00:00Z'});return o.createdAt.startsWith('2020')&&s.closeExpiredOrders('2020-01-01T01:00:00Z',30).length===1});
// v9 新角度: 类型伪装/种子完整性/解散漏单
t('异常输入','超长地址字段拒绝',()=>{const s=S();throws(()=>s.addAddress('u1',{name:'x'.repeat(1000),phone:'13800000001',detail:'y'}),'BAD_ADDRESS');return true});
t('异常输入','种子重复券码/手机号/幽灵地址拒绝',()=>{const a=seedData();a.coupons.push({code:'TIKAN5',thresholdCents:0,discountCents:99999});throws(()=>createStore(a),'BAD_SEED');const b=seedData();b.addresses.push({id:'ax',userId:'ghost',name:'x',phone:'13800000009',detail:'y'});throws(()=>createStore(b),'BAD_SEED');return true});
t('权限隔离','再来一单缺userId拒绝',()=>{const s=S();const o=s.checkout({userId:'u1',cart:[{productId:'p1',qty:1}],idempotencyKey:'a'});throws(()=>s.reorderOrder(o.id,{idempotencyKey:'b'}),'ORDER_NOT_FOUND');return s.listOrders('u1').length===1});
t('幂等冲突','对象幂等键碰撞拒绝',()=>{const s=S();throws(()=>s.checkout({userId:'u1',cart:[{productId:'p1',qty:1}],idempotencyKey:{a:1}}),'BAD_IDEMPOTENCY_KEY');return s.listOrders('u1').length===0});
t('状态死胡同','解散覆盖分拣中订单不留孤儿',()=>{const sd=seedData();sd.groupBuy={targetOrders:3,deadlineIso:'2026-12-31T12:00:00Z',label:'今日团'};const s=createStore(sd);const o=s.checkout({userId:'u1',cart:[{productId:'p1',qty:1}],idempotencyKey:'a'});['paid','picking'].forEach(x=>s.transitionOrder(o.id,x));s.closeGroupBuy('2026-12-31T12:00:01Z');return s.getOrder(o.id).status==='refunding'});
t('凭证安全','取货码对象toString伪装拒绝',()=>{const s=S();const o=s.checkout({userId:'u1',cart:[{productId:'p1',qty:1}],idempotencyKey:'a'});['paid','picking','ready'].forEach(x=>s.transitionOrder(o.id,x));throws(()=>s.verifyPickup(o.id,{toString:()=>o.pickupCode}));return s.getOrder(o.id).status==='ready'});
t('边界溢出','天价种子与成团目标0拒绝',()=>{const a=seedData();a.products[0].priceCents=Number.MAX_SAFE_INTEGER;throws(()=>createStore(a),'BAD_SEED');const b=seedData();b.groupBuy.targetOrders=0;throws(()=>createStore(b),'BAD_SEED');return true});
// v10 新角度: 种子形状/类型严格/资源上限/空白券
t('异常输入','种子顶层形状编码拒绝不崩溃',()=>{throws(()=>createStore({}),'BAD_SEED');throws(()=>createStore('x'),'BAD_SEED');const a=seedData();delete a.pickupPoint;throws(()=>createStore(a),'BAD_SEED');return true});
t('异常输入','空白券码视为不用券',()=>S().quote([{productId:'p1',qty:1}],'   ','u1').discountCents===0);
t('权限隔离','幽灵用户报价拒绝',()=>{throws(()=>S().quote([{productId:'p1',qty:1}],null,'ghost'),'USER_NOT_FOUND');return true});
t('幂等冲突','拆行合行同请求不误冲突',()=>{const s=S();const a=s.checkout({userId:'u1',cart:[{productId:'p1',qty:1},{productId:'p1',qty:1}],idempotencyKey:'k'});return s.checkout({userId:'u1',cart:[{productId:'p1',qty:2}],idempotencyKey:'k'}).id===a.id});
t('凭证安全','登录手机号对象伪装拒绝',()=>{throws(()=>S().login({toString:()=>'13800000001'},'demo123'),'LOGIN_FAILED');return true});
t('守恒','小写种子券规范化可用',()=>{const sd=seedData();sd.coupons=[{code:'tikan5',thresholdCents:100,discountCents:50,label:'x'}];return createStore(sd).quote([{productId:'p1',qty:1}],'TIKAN5','u1').discountCents===50});
t('边界溢出','购物车行数/地址数/天量超时上限',()=>{const s=S();throws(()=>s.cartTotal(Array.from({length:101},()=>({productId:'p1',qty:1}))),'BAD_CART');throws(()=>s.closeExpiredOrders(new Date().toISOString(),1e308),'BAD_TIMEOUT');throws(()=>s.addAddress('u1',{name:'x',phone:'13800000009',detail:'y',isDefault:'false'}),'BAD_ADDRESS');return true});
console.log(`\n对抗探针: ${pass} 过 / ${fail} 失败 / 共 ${pass+fail}`);
process.exit(fail?1:0);
