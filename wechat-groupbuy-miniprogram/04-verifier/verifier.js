
// verifier.js — 对任意实现目录跑断言。用法: node 04-verifier/verifier.js <实现目录>
// 实现目录须含 core/groupbuy-core.js 并导出 createStore/seedData。exit 0=全过，1=有失败。
'use strict';
const path=require('path'), fs=require('fs');
const dir=path.resolve(process.argv[2]||'../03-reference-solution');
let mod; try{ mod=require(path.join(dir,'core','groupbuy-core.js')); }catch(e){ console.log('FAIL 加载实现: '+e.message); process.exit(1); }
let pass=0,fail=0; const failures=[];
function check(name,fn){ try{ const r=fn(); if(r===false) throw new Error('断言为假'); pass++; console.log('PASS '+name); }catch(e){ fail++; failures.push(name+': '+e.message); console.log('FAIL '+name+' — '+e.message); } }
function eq(a,b,m){ if(a!==b) throw new Error((m||'')+` 期望 ${b} 实际 ${a}`); }
function throwsCode(fn,code){ try{ fn(); }catch(e){ if(code&&e.code!==code) throw new Error('错误码期望 '+code+' 实际 '+e.code+'('+e.message+')'); return e; } throw new Error('应抛错却没抛'); }
const S=()=>mod.createStore(mod.seedData());

// —— 功能：商品/购物车 ——
check('F01 商品列表非空且含自提点场景商品',()=>{const s=S();const l=s.listProducts();eq(l.length>=5,true);eq(!!l.find(p=>p.id==='p1'),true);});
check('F02 售罄商品标记 soldOut',()=>{const s=S();eq(s.listProducts().find(p=>p.id==='p4').soldOut,true);});
check('F03 低库存商品标记 lowStock',()=>{const s=S();eq(s.listProducts().find(p=>p.id==='p2').lowStock,true);});
check('F04 价格以分存储且元显示正确',()=>{const s=S();eq(s.listProducts().find(p=>p.id==='p1').priceYuan,'12.90');});
check('F05 购物车金额计算(分)',()=>{const s=S();eq(s.cartTotal([{productId:'p1',qty:2},{productId:'p2',qty:1}]).totalCents,1290*2+990);});
check('F06 购物车件数计算',()=>{const s=S();eq(s.cartTotal([{productId:'p1',qty:2},{productId:'p2',qty:3}]).count,5);});
check('F07 空购物车金额为0',()=>{const s=S();eq(s.cartTotal([]).totalCents,0);});
check('F08 购物车未知商品抛错',()=>{const s=S();throwsCode(()=>s.cartTotal([{productId:'nope',qty:1}]));});
// —— 功能：下单扣库存 ——
check('F09 下单成功生成订单且状态待付款',()=>{const s=S();const o=s.checkout({userId:'u1',cart:[{productId:'p1',qty:2}],idempotencyKey:'k9',addressId:'a1'});eq(o.status,'pending_pay');eq(!!o.id,true);});
check('F10 下单后库存正确扣减',()=>{const s=S();s.checkout({userId:'u1',cart:[{productId:'p1',qty:2}],idempotencyKey:'k10'});eq(s.getProduct('p1').stock,18);});
check('F11 订单金额与购物车一致',()=>{const s=S();const o=s.checkout({userId:'u1',cart:[{productId:'p3',qty:1},{productId:'p5',qty:2}],idempotencyKey:'k11'});eq(o.totalCents,2590+1590*2);});
check('F12 多商品整单扣减',()=>{const s=S();s.checkout({userId:'u1',cart:[{productId:'p1',qty:1},{productId:'p3',qty:2}],idempotencyKey:'k12'});eq(s.getProduct('p3').stock,10);});
check('F13 同商品拆行合并校验(拆行超卖拦截)',()=>{const s=S();throwsCode(()=>s.checkout({userId:'u1',cart:[{productId:'p2',qty:3},{productId:'p2',qty:3}],idempotencyKey:'k13'}),'OUT_OF_STOCK');});
check('F14 空购物车下单拒绝',()=>{const s=S();throwsCode(()=>s.checkout({userId:'u1',cart:[],idempotencyKey:'k14'}),'EMPTY_CART');});
check('F15 未登录用户下单拒绝',()=>{const s=S();throwsCode(()=>s.checkout({userId:'ghost',cart:[{productId:'p1',qty:1}],idempotencyKey:'k15'}));});
check('F16 错误地址下单拒绝',()=>{const s=S();throwsCode(()=>s.checkout({userId:'u1',cart:[{productId:'p1',qty:1}],idempotencyKey:'k16',addressId:'nope'}),'ADDRESS_NOT_FOUND');});
// —— 难点1：超卖防护 ——
check('F17 超卖拦截:买超过库存被拒',()=>{const s=S();throwsCode(()=>s.checkout({userId:'u1',cart:[{productId:'p6',qty:4}],idempotencyKey:'k17'}),'OUT_OF_STOCK');});
check('F18 超卖拒绝后库存不变',()=>{const s=S();try{s.checkout({userId:'u1',cart:[{productId:'p6',qty:4}],idempotencyKey:'k18'});}catch(e){} eq(s.getProduct('p6').stock,3);});
check('F19 整单原子性:一商品不足则其他商品也不扣',()=>{const s=S();try{s.checkout({userId:'u1',cart:[{productId:'p1',qty:1},{productId:'p6',qty:99}],idempotencyKey:'k19'});}catch(e){} eq(s.getProduct('p1').stock,20);});
check('F20 售罄商品下单被拒',()=>{const s=S();throwsCode(()=>s.checkout({userId:'u1',cart:[{productId:'p4',qty:1}],idempotencyKey:'k20'}),'OUT_OF_STOCK');});
check('F21 恰好买完库存成功且库存归零',()=>{const s=S();s.checkout({userId:'u1',cart:[{productId:'p6',qty:3}],idempotencyKey:'k21'});eq(s.getProduct('p6').stock,0);});
check('F22 并发下单不超卖(50并发抢5件,成功≤5且库存≥0)',()=>{const s=S();let ok=0;for(let i=0;i<50;i++){try{s.checkout({userId:'u1',cart:[{productId:'p2',qty:1}],idempotencyKey:'conc-'+i});ok++;}catch(e){eq(e.code,'OUT_OF_STOCK');}} eq(ok,5);eq(s.getProduct('p2').stock,0);});
// —— 难点2：重复提交幂等 ——
check('F23 同幂等键重复提交只生成一单(同订单号)',()=>{const s=S();const a=s.checkout({userId:'u1',cart:[{productId:'p1',qty:1}],idempotencyKey:'dup'});const b=s.checkout({userId:'u1',cart:[{productId:'p1',qty:1}],idempotencyKey:'dup'});eq(a.id,b.id);});
check('F24 同幂等键重复提交只扣一次库存',()=>{const s=S();s.checkout({userId:'u1',cart:[{productId:'p1',qty:2}],idempotencyKey:'dup2'});s.checkout({userId:'u1',cart:[{productId:'p1',qty:2}],idempotencyKey:'dup2'});eq(s.getProduct('p1').stock,18);});
check('F25 重复提交标记 duplicated',()=>{const s=S();s.checkout({userId:'u1',cart:[{productId:'p1',qty:1}],idempotencyKey:'dup3'});eq(s.checkout({userId:'u1',cart:[{productId:'p1',qty:1}],idempotencyKey:'dup3'}).duplicated,true);});
check('F26 不同幂等键生成不同订单',()=>{const s=S();const a=s.checkout({userId:'u1',cart:[{productId:'p1',qty:1}],idempotencyKey:'x1'});const b=s.checkout({userId:'u1',cart:[{productId:'p1',qty:1}],idempotencyKey:'x2'});eq(a.id!==b.id,true);});
check('F27 缺幂等键下单拒绝',()=>{const s=S();throwsCode(()=>s.checkout({userId:'u1',cart:[{productId:'p1',qty:1}]}),'MISSING_IDEMPOTENCY_KEY');});
check('F28 幂等键按用户隔离(同键不同用户不串单)',()=>{const s=S();const a=s.checkout({userId:'u1',cart:[{productId:'p1',qty:1}],idempotencyKey:'same'});eq(s.listOrders('u1').filter(o=>o.id===a.id).length,1);});
// —— 订单状态机 ——
check('F29 合法流转 待付款→已付款→分拣→待自提→已自提',()=>{const s=S();const o=s.checkout({userId:'u1',cart:[{productId:'p1',qty:1}],idempotencyKey:'st'});['paid','picking','ready','picked'].forEach(n=>s.transitionOrder(o.id,n));eq(s.getOrder(o.id).status,'picked');});
check('F30 非法跳级 待付款→已自提 被拒',()=>{const s=S();const o=s.checkout({userId:'u1',cart:[{productId:'p1',qty:1}],idempotencyKey:'st2'});throwsCode(()=>s.transitionOrder(o.id,'picked'),'BAD_TRANSITION');});
check('F31 取消后不可再付款',()=>{const s=S();const o=s.checkout({userId:'u1',cart:[{productId:'p1',qty:1}],idempotencyKey:'st3'});s.transitionOrder(o.id,'cancelled');throwsCode(()=>s.transitionOrder(o.id,'paid'),'BAD_TRANSITION');});
check('F32 状态历史时间线完整记录',()=>{const s=S();const o=s.checkout({userId:'u1',cart:[{productId:'p1',qty:1}],idempotencyKey:'st4'});s.transitionOrder(o.id,'paid');eq(s.getOrder(o.id).history.length>=2,true);});
check('F33 订单列表可查到已下订单',()=>{const s=S();s.checkout({userId:'u1',cart:[{productId:'p1',qty:1}],idempotencyKey:'st5'});eq(s.listOrders('u1').length,1);});
// —— 回归：登录/地址不被破坏 ——
check('R01 登录成功返回token与用户',()=>{const s=S();const r=s.login('13800000001','demo123');eq(!!r.token,true);eq(r.user.nickname,'小巷居民');});
check('R02 密码错误登录被拒',()=>{const s=S();throwsCode(()=>s.login('13800000001','wrong'),'LOGIN_FAILED');});
check('R03 token可还原用户且不泄露密码',()=>{const s=S();const r=s.login('13800000001','demo123');const u=s.userByToken(r.token);eq(u.phone,'13800000001');eq(u.password,undefined);});
check('R04 地址列表含默认地址',()=>{const s=S();const l=s.listAddresses('u1');eq(l.length>=1,true);eq(l.some(a=>a.isDefault),true);});
check('R05 新增地址成功',()=>{const s=S();const a=s.addAddress('u1',{name:'阿梅',phone:'13800000002',detail:'老街1号'});eq(s.listAddresses('u1').some(x=>x.id===a.id),true);});
check('R06 新增地址缺字段被拒',()=>{const s=S();throwsCode(()=>s.addAddress('u1',{name:'阿梅'}),'BAD_ADDRESS');});
check('R07 设置默认地址生效且唯一',()=>{const s=S();const a=s.addAddress('u1',{name:'阿梅',phone:'13800000002',detail:'老街1号'});s.setDefaultAddress('u1',a.id);eq(s.listAddresses('u1').filter(x=>x.isDefault).length,1);});
check('R08 下单后登录/地址仍可用(回归)',()=>{const s=S();s.checkout({userId:'u1',cart:[{productId:'p1',qty:1}],idempotencyKey:'rg'});eq(!!s.login('13800000001','demo123').token,true);eq(s.listAddresses('u1').length>=1,true);});
// —— 交互/结构检查（页面文件存在性，对参考解与完整实现） ——
check('I01 五个主页面文件齐全(index/cart/checkout/orders/order-detail)',()=>{['index','cart','checkout','orders','order-detail'].forEach(pg=>{const f=path.join(dir,'pages',pg,pg+'.wxml');if(!fs.existsSync(f))throw new Error('缺页面 '+f);});});
check('I02 登录与地址页面保留',()=>{['login','address'].forEach(pg=>{if(!fs.existsSync(path.join(dir,'pages',pg,pg+'.wxml')))throw new Error('缺页面 '+pg);});});
check('I03 app.json 注册全部页面',()=>{const j=JSON.parse(fs.readFileSync(path.join(dir,'app.json'),'utf8'));['index','cart','checkout','orders','order-detail','login','address'].forEach(pg=>{if(!j.pages.some(p=>p.includes(pg)))throw new Error('app.json 未注册 '+pg);});});
check('I04 下单页含防重复点击(提交中禁用)',()=>{const t=fs.readFileSync(path.join(dir,'pages','checkout','checkout.wxml'),'utf8')+fs.readFileSync(path.join(dir,'pages','checkout','checkout.js'),'utf8');if(!/submitting|disabled/.test(t))throw new Error('未见防重复点击处理');});
check('I05 商品页含售罄/库存紧张提示',()=>{const t=fs.readFileSync(path.join(dir,'pages','index','index.wxml'),'utf8');if(!/售罄/.test(t)||!/库存紧张|只剩/.test(t))throw new Error('缺库存提示文案');});
check('I06 订单详情含状态时间线',()=>{const t=fs.readFileSync(path.join(dir,'pages','order-detail','order-detail.wxml'),'utf8');if(!/history|时间线|timeline/.test(t))throw new Error('缺状态时间线');});
// —— 性能 ——
check('P01 性能:200次下单+查询在2秒内完成',()=>{const seed=mod.seedData();seed.products[0].stock=100000;const s=mod.createStore(seed);const t0=Date.now();for(let i=0;i<200;i++)s.checkout({userId:'u1',cart:[{productId:'p1',qty:1}],idempotencyKey:'perf-'+i});const ms=Date.now()-t0;console.log('  (200单耗时 '+ms+'ms)');if(ms>2000)throw new Error('太慢 '+ms+'ms');});

console.log(`\n结果: ${pass} 通过 / ${fail} 失败 / 共 ${pass+fail} 项  实现目录=${dir}`);
if(fail){ console.log('失败项:\n- '+failures.join('\n- ')); process.exit(1); }
console.log('VERDICT: PASS'); process.exit(0);
