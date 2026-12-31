
// 梯坎团长·巷子口自提点 — 核心业务逻辑（纯 JS，零依赖，可在 Node 与小程序中运行）
// 原创代码，合成数据。库存扣减与幂等在同一同步临界区完成，避免并发超卖。
'use strict';
const ORDER_FLOW = { pending_pay:['paid','cancelled'], paid:['picking','refunding'], picking:['ready','refunding'], ready:['picked','refunding'], refunding:['refunded'], cancelled:[], picked:[], refunded:[] };
const STATUS_TEXT = { pending_pay:'待付款', paid:'已付款·等团长备货', picking:'团长正在分拣', ready:'已到自提点·请来取', picked:'已自提', cancelled:'已取消', refunding:'退款中', refunded:'已退款' };
function seedData(){
  return {
    pickupPoint:{ id:'pp-tikan-01', name:'梯坎团长·巷子口自提点', address:'山城老街 3 巷口（梯坎边小卖部旁）', openHours:'07:00-21:00', leader:'团长阿梅' },
    products:[
      {id:'p1',name:'高山脆李 1kg',priceCents:1290,stock:20,unit:'盒',tag:'今日开团',desc:'脆甜多汁，巷子口现摘直送'},
      {id:'p2',name:'手工红糖糍粑 8个',priceCents:990,stock:5,unit:'袋',tag:'库存紧张',desc:'糯米现打，红糖单独小包'},
      {id:'p3',name:'土鸡蛋 30枚',priceCents:2590,stock:12,unit:'板',tag:'',desc:'农家散养，破损包赔'},
      {id:'p4',name:'老坛泡菜 500g',priceCents:790,stock:0,unit:'坛',tag:'已售罄',desc:'萝卜豇豆双拼，下饭一绝'},
      {id:'p5',name:'现磨豆浆粉 400g',priceCents:1590,stock:30,unit:'罐',tag:'',desc:'无添加，热水一冲就好'},
      {id:'p6',name:'梯坎腊肉 500g',priceCents:4990,stock:3,unit:'块',tag:'库存紧张',desc:'柏枝烟熏，年味十足'}
    ],
    users:[{id:'u1',phone:'13800000001',nickname:'小巷居民',password:'demo123'},{id:'u2',phone:'13800000002',nickname:'梯坎邻居',password:'demo456'}],
    addresses:[{id:'a1',userId:'u1',name:'小巷居民',phone:'13800000001',detail:'老街3巷5号2楼',isDefault:true},{id:'a2',userId:'u2',name:'梯坎邻居',phone:'13800000002',detail:'老街5巷1号',isDefault:true}],
    coupons:[{code:'TIKAN5',thresholdCents:5000,discountCents:500,label:'满50减5'},{code:'NEW3',thresholdCents:3000,discountCents:300,label:'满30减3'}],
    groupBuy:{targetOrders:3,deadlineIso:null,label:'今日团'},
    pickupSlots:[{id:'07-09',label:'早上 7-9 点',capacity:2},{id:'11-13',label:'中午 11-13 点',capacity:2},{id:'17-19',label:'傍晚 17-19 点',capacity:2},{id:'19-21',label:'晚上 19-21 点',capacity:2}]
  };
}
function createStore(seed){
  // 第10轮对抗探针: 种子顶层形状先校验,坏形状编码拒绝而非 TypeError 崩溃
  if(seed!=null&&(typeof seed!=='object'||Array.isArray(seed))){ const e=new Error('种子数据格式不对'); e.code='BAD_SEED'; e.userMessage=e.message; throw e; }
  const data = JSON.parse(JSON.stringify(seed||seedData()));
  // 第8轮对抗探针: 种子数据先校验,坏种子不带病启动(重复id/负价负库存/坏截团时间/坏时段容量)
  const badSeed=m=>{const e=new Error(m);e.code='BAD_SEED';e.userMessage=m;return e;};
  if(!Array.isArray(data.products)||!data.products.length||!Array.isArray(data.users)||!data.users.length) throw badSeed('商品/用户种子缺失');
  for(const k of ['addresses','coupons','pickupSlots']){ if(data[k]!=null&&!Array.isArray(data[k])) throw badSeed(k+' 种子不是数组'); }
  if(!data.pickupPoint||typeof data.pickupPoint!=='object'||typeof data.pickupPoint.name!=='string'||!data.pickupPoint.name.trim()||typeof data.pickupPoint.address!=='string'||!data.pickupPoint.address.trim()) throw badSeed('自提点种子缺失或不合法');
  if(data.groupBuy!=null&&typeof data.groupBuy!=='object') throw badSeed('团购种子不合法');
  const seen=new Set(); for(const pr of data.products){ if(typeof pr.id!=='string'||!pr.id||seen.has(pr.id)) throw badSeed('商品种子 id 重复或缺失'); seen.add(pr.id);
    if(typeof pr.name!=='string'||!pr.name.trim()||typeof pr.unit!=='string'||!pr.unit.trim()) throw badSeed('商品种子名称/单位缺失：'+pr.id);
    if(!Number.isInteger(pr.priceCents)||pr.priceCents<0||!Number.isInteger(pr.stock)||pr.stock<0) throw badSeed('商品价格/库存种子不合法：'+pr.id); }
  const useen=new Set(); for(const u of data.users){ if(typeof u.id!=='string'||!u.id||useen.has(u.id)) throw badSeed('用户种子 id 重复或缺失'); useen.add(u.id); if(typeof u.nickname!=='string'||!u.nickname.trim()||typeof u.password!=='string'||!u.password) throw badSeed('用户种子昵称/密码缺失：'+u.id); }
  if(data.groupBuy&&data.groupBuy.deadlineIso&&(typeof data.groupBuy.deadlineIso!=='string'||!Number.isFinite(new Date(data.groupBuy.deadlineIso).getTime()))) throw badSeed('截团时间种子不合法');
  for(const sl of data.pickupSlots||[]){ if(typeof sl.id!=='string'||!sl.id||typeof sl.label!=='string'||!sl.label.trim()||!Number.isInteger(sl.capacity)||sl.capacity<0) throw badSeed('自提时段种子不合法'); }
  for(const c of data.coupons||[]){ if(typeof c.code!=='string'||!c.code.trim()||c.code.trim().length>32||!Number.isInteger(c.thresholdCents)||c.thresholdCents<0||!Number.isInteger(c.discountCents)||c.discountCents<0) throw badSeed('优惠券种子不合法'); }
  // 第9轮对抗探针: 种子完整性(重复券码/时段/地址/手机号静默覆盖、幽灵地址、空密码、成团目标与金额上限)
  const cseen=new Set(); for(const c of data.coupons||[]){ const k=String(c.code).trim().toUpperCase(); if(cseen.has(k)) throw badSeed('优惠券种子码重复：'+c.code); cseen.add(k);
    if(c.thresholdCents>10000000||c.discountCents>10000000) throw badSeed('优惠券金额种子过大：'+c.code); }
  const sseen=new Set(); for(const sl of data.pickupSlots||[]){ if(sseen.has(sl.id)) throw badSeed('自提时段种子 id 重复'); sseen.add(sl.id); if(sl.capacity>100000) throw badSeed('自提时段容量种子过大'); }
  const pseen=new Set(); for(const u of data.users||[]){ if(!/^1\d{10}$/.test(String(u.phone||''))||!u.password) throw badSeed('用户种子手机号/密码不合法：'+u.id); if(pseen.has(u.phone)) throw badSeed('用户种子手机号重复'); pseen.add(u.phone); }
  const aseen=new Set(); const defCount={}; for(const a of data.addresses||[]){ if(typeof a.id!=='string'||!a.id||aseen.has(a.id)) throw badSeed('地址种子 id 重复或缺失'); aseen.add(a.id);
    if(typeof a.name!=='string'||!a.name.trim()||a.name.trim().length>50||typeof a.detail!=='string'||!a.detail.trim()||a.detail.trim().length>200||!/^1\d{10}$/.test(String(a.phone||''))) throw badSeed('地址种子姓名/手机号/详情不合法：'+a.id);
    if(a.isDefault!=null&&typeof a.isDefault!=='boolean') throw badSeed('地址种子默认标记不合法：'+a.id);
    if(!useen.has(a.userId)) throw badSeed('地址种子属于不存在的用户'); if(a.isDefault){ defCount[a.userId]=(defCount[a.userId]||0)+1; if(defCount[a.userId]>1) throw badSeed('同一用户多个默认地址种子'); } }
  if(data.groupBuy&&(!Number.isInteger(data.groupBuy.targetOrders)||data.groupBuy.targetOrders<1||data.groupBuy.targetOrders>100000)) throw badSeed('成团目标种子不合法');
  for(const pr of data.products||[]){ if(pr.priceCents>10000000||pr.stock>1000000) throw badSeed('商品价格/库存种子过大：'+pr.id); }
  const products = new Map(data.products.map(p=>[p.id,{...p}]));
  const users = new Map(data.users.map(u=>[u.id,{...u}]));
  const addresses = (data.addresses||[]).map(a=>({...a}));
  const orders = new Map(); const idempotency = new Map(); let seq=0; const pickupCodes=new Set(); // 第10轮: 取货码占用集合O(1)查重,不再每单全表扫描
  const coupons = new Map((data.coupons||[]).map(c=>{ const code=c.code.trim().toUpperCase(); return [code,{...c,code}]; })); // 第10轮: 种子券码大小写/空格规范化,小写种子券也能用
  const pickupSlots = (data.pickupSlots||[]).map(s=>({...s}));
  const sessions = new Map(); const loginFails = new Map(); // phone -> {count, lockedUntil}
  const groupBuyRef=data.groupBuy||{targetOrders:3,deadlineIso:null,label:'今日团'}; let groupClosed=false;
  function listProducts(){ return [...products.values()].map(p=>({...p, soldOut:p.stock<=0, lowStock:p.stock>0&&p.stock<=5, priceYuan:(p.priceCents/100).toFixed(2)})); }
  function getProduct(id){ const p=products.get(id); return p?{...p}:null; }
  function cartTotal(cart){ cart=guardCart(cart); let cents=0,count=0; for(const it of cart){ const p=products.get(it.productId); if(!p) throw err('PRODUCT_NOT_FOUND','商品不存在：'+it.productId); if(!Number.isInteger(it.qty)||it.qty<=0||it.qty>9999) throw err('BAD_QTY','数量不对，至少买 1 件、最多 9999 件'); cents+=p.priceCents*it.qty; count+=it.qty; if(count>9999) throw err('BAD_QTY','一次买太多了，最多 9999 件'); if(!Number.isSafeInteger(cents)||cents>9000000000000) throw err('AMOUNT_OVERFLOW','金额太大了，分开下单吧'); } return {totalCents:cents,totalYuan:(cents/100).toFixed(2),count}; }
  function err(code,msg){ const e=new Error(msg); e.code=code; e.userMessage=msg; return e; }
  const clone=o=>JSON.parse(JSON.stringify(o));
  // 第8轮: 注入时间必须合法,坏时间直接拒绝而非绕过截团/让凭证永不过期
  function parseNow(nowIso){ if(nowIso==null) return Date.now(); const t=new Date(nowIso).getTime(); if(!Number.isFinite(t)) throw err('BAD_TIME','时间不对，检查一下再试'); return t; }
  function guardCart(cart){ if(cart==null) return []; if(!Array.isArray(cart)) throw err('BAD_CART','购物车格式不对，刷新页面再试');
    if(cart.length>100) throw err('BAD_CART','购物车商品种类太多了，分开下单吧'); // 第10轮: 行数上限防天量购物车拖垮计算
    for(const it of cart){ if(!it||typeof it!=='object'||typeof it.productId!=='string'||!it.productId) throw err('BAD_CART','购物车里有不对的商品，刷新页面再试'); } return cart; }
  // 登录模块（既有模块，多轮修改必须保留）
  function login(phone,password,nowIso){ if(typeof phone!=='string'||typeof password!=='string') throw err('LOGIN_FAILED','手机号或密码不对，再检查一下'); phone=phone.trim(); const now=parseNow(nowIso); // 第10轮: 手机号对象toString伪装拒绝
    const rec=loginFails.get(phone); if(rec&&rec.lockedUntil&&now<rec.lockedUntil) throw err('LOGIN_LOCKED','试错太多次了，先等 10 分钟再登录');
    const u=[...users.values()].find(x=>x.phone===phone);
    if(!u||u.password!==password){ const r=rec||{count:0,lockedUntil:0}; if(r.lockedUntil&&now>=r.lockedUntil){r.count=0;r.lockedUntil=0;} r.count++; if(r.count>=5){r.lockedUntil=now+10*60000;r.count=0;} loginFails.set(phone,r); throw err('LOGIN_FAILED','手机号或密码不对，再检查一下'); }
    loginFails.delete(phone);
    // 第7轮: token 不可预测(随机段,不含用户id/序号),带过期;logout 立即失效
    let rand=''; const g=globalThis.crypto; if(g&&g.getRandomValues){ const buf=new Uint8Array(16); g.getRandomValues(buf); rand=[...buf].map(b=>b.toString(16).padStart(2,'0')).join(''); }
    else { for(let i=0;i<32;i++) rand+='0123456789abcdef'[Math.floor(Math.random()*16)]; }
    const token='tok-'+rand; sessions.set(token,{userId:u.id,expiresAt:now+7*24*3600000}); return {token,user:{id:u.id,phone:u.phone,nickname:u.nickname}}; }
  function userByToken(token,nowIso){ const sess=sessions.get(token); if(!sess) return null; const now=parseNow(nowIso); if(now>=sess.expiresAt){ sessions.delete(token); return null; } const u=users.get(sess.userId); return u?{id:u.id,phone:u.phone,nickname:u.nickname}:null; }
  function logout(token){ return sessions.delete(token); }
  // 地址模块（既有模块，多轮修改必须保留）
  function listAddresses(userId){ return addresses.filter(a=>a.userId===userId).map(a=>({...a})); }
  function addAddress(userId,addr){ if(!users.has(userId)) throw err('USER_NOT_FOUND','请先登录再加地址');
    if(!addr||typeof addr!=='object'||typeof addr.name!=='string'||typeof addr.phone!=='string'||typeof addr.detail!=='string'||(addr.isDefault!=null&&typeof addr.isDefault!=='boolean')) throw err('BAD_ADDRESS','地址格式不对，重新填一下'); // 第10轮: 字段类型严格,isDefault字符串'false'不再误设默认
    if(addresses.filter(a=>a.userId===userId).length>=20) throw err('BAD_ADDRESS','地址存太多了，先删几个不用的再加');
    const name=addr.name.trim(),phone=addr.phone.trim(),detail=addr.detail.trim(); if(!name||!detail) throw err('BAD_ADDRESS','姓名和详细地址都要填，不能只填空格'); if(name.length>50||detail.length>200) throw err('BAD_ADDRESS','姓名或地址太长了，简短一点填'); if(!/^1\d{10}$/.test(phone)) throw err('BAD_ADDRESS','手机号要填 11 位数字，再检查一下'); const a={id:'a'+(++seq)+Date.now().toString(36),userId,name,phone,detail,isDefault:!!addr.isDefault}; if(a.isDefault) addresses.forEach(x=>{if(x.userId===userId)x.isDefault=false;}); addresses.push(a); return {...a}; }
  function setDefaultAddress(userId,addressId){ if(!addresses.some(a=>a.userId===userId&&a.id===addressId)) throw err('ADDRESS_NOT_FOUND','没找到这个地址'); addresses.forEach(a=>{ if(a.userId===userId) a.isDefault=(a.id===addressId); }); return listAddresses(userId); }
  function deleteAddress(userId,addressId){ const i=addresses.findIndex(a=>a.userId===userId&&a.id===addressId); if(i<0) throw err('ADDRESS_NOT_FOUND','没找到这个地址'); const [gone]=addresses.splice(i,1); if(gone.isDefault){ const rest=addresses.filter(a=>a.userId===userId); if(rest.length) rest[0].isDefault=true; } return listAddresses(userId); }
  function listCoupons(){ return [...coupons.values()].map(c=>({...c})); }
  // 报价预览：与 checkout 同一优惠规则，页面先预览、提交再复核，金额全程整数分
  function quote(cart,couponCode,userId){ const t=cartTotal(cart); let discountCents=0,coupon=null;
    if(userId&&!users.has(userId)) throw err('USER_NOT_FOUND','请先登录再下单');
    if(typeof couponCode==='string'&&!couponCode.trim()) couponCode=null; // 第10轮: 空白券码视为不用券,与页面空输入一致
    if(couponCode){ if(typeof couponCode!=='string'||couponCode.length>32) throw err('COUPON_INVALID','这张券不对，检查一下券码'); couponCode=couponCode.trim().toUpperCase(); coupon=coupons.get(couponCode); if(!coupon) throw err('COUPON_INVALID','这张券不对，检查一下券码');
      if(t.totalCents<coupon.thresholdCents) throw err('COUPON_THRESHOLD',`这张券要满 ${(coupon.thresholdCents/100).toFixed(0)} 元才能用，还差 ${((coupon.thresholdCents-t.totalCents)/100).toFixed(2)} 元`);
      if(userId&&[...orders.values()].some(o=>o.userId===userId&&o.couponCode===coupon.code&&o.status!=='cancelled'&&o.status!=='refunded')) throw err('COUPON_USED','这张券你已经用过了，换一张或不用券下单');
      discountCents=Math.min(coupon.discountCents,t.totalCents); }
    const payableCents=t.totalCents-discountCents;
    return {...t,discountCents,discountYuan:(discountCents/100).toFixed(2),payableCents,payableYuan:(payableCents/100).toFixed(2),couponCode:coupon?coupon.code:null}; }
  function slotUsed(slotId){ return [...orders.values()].filter(o=>o.pickupSlot===slotId&&o.status!=='cancelled'&&o.status!=='refunded'&&o.status!=='refunding').length; }
  // 第8轮: 取货码随机生成(不可由订单序号推算)且在现存订单中不重复
  function newPickupCode(){ const used=pickupCodes; for(let i=0;i<100;i++){ let n; const g=globalThis.crypto;
      if(g&&g.getRandomValues){ const buf=new Uint32Array(1); g.getRandomValues(buf); n=100000+(buf[0]%900000); } else n=100000+Math.floor(Math.random()*900000);
      const code=String(n); if(!used.has(code)) return code; } throw err('PICKUP_CODE_EXHAUSTED','取货码生成失败，稍后再试'); }
  // 下单：幂等键 + 库存原子扣减（同步临界区内先校验全部、再统一扣减，任一不足整单拒绝不扣任何库存）
  function checkout(opts){
    let {userId,cart,idempotencyKey,addressId,couponCode,pickupSlot} = opts||{};
    if(!idempotencyKey) throw err('MISSING_IDEMPOTENCY_KEY','下单要带幂等键，防止重复点出两单'); if(typeof idempotencyKey!=='string'||idempotencyKey.length>128) throw err('BAD_IDEMPOTENCY_KEY','下单号格式不对，刷新页面重新下单');
    cart=guardCart(cart);
    const idemKey=userId+'::'+idempotencyKey;
    // 第7轮: 幂等键绑定请求指纹,同键不同购物车/券/时段是冲突而非静默返回旧单
    const fpMerged=new Map(); for(const i of cart){ if(Number.isInteger(i.qty)) fpMerged.set(i.productId,(fpMerged.get(i.productId)||0)+i.qty); }
    const fingerprint=JSON.stringify({cart:[...fpMerged].sort(),addressId:addressId||null,couponCode:(typeof couponCode==='string'&&couponCode.trim())?couponCode.trim().toUpperCase():((couponCode&&!(typeof couponCode==='string'&&!couponCode.trim()))?String(couponCode):null),pickupSlot:pickupSlot||null}); // 第10轮: 指纹按合并后购物车,拆行/合行同请求不误冲突
    if(idempotency.has(idemKey)){ const prev=idempotency.get(idemKey); if(prev.fingerprint!==fingerprint) throw err('IDEMPOTENCY_CONFLICT','这个下单号已经用在另一单上了，刷新页面重新下单'); return {...clone(orders.get(prev.orderId)), duplicated:true}; }
    // 第6轮: 截团后禁止新下单(已解散/已成团关闭/已过截团时间),防解散后又下出无团订单
    const nowMs=parseNow(opts&&opts.nowIso);
    if(groupClosed||(groupBuyRef.deadlineIso&&nowMs>=new Date(groupBuyRef.deadlineIso).getTime())) throw err('GROUP_CLOSED','这一团已经截团了，等下一团再下单吧');
    if(!users.has(userId)) throw err('USER_NOT_FOUND','请先登录再下单');
    if(!cart||!cart.length) throw err('EMPTY_CART','购物车是空的，先去挑点东西吧');
    if(addressId && !addresses.some(a=>a.id===addressId&&a.userId===userId)) throw err('ADDRESS_NOT_FOUND','收货地址不对，重新选一个');
    // 合并同商品行，防止拆行绕过库存校验
    for(const it of cart){ if(!Number.isInteger(it.qty)||it.qty<=0||it.qty>9999) throw err('BAD_QTY','数量不对，至少买 1 件、最多 9999 件'); }
    const merged=new Map(); for(const it of cart){ merged.set(it.productId,(merged.get(it.productId)||0)+it.qty); }
    for(const [pid,qty] of merged){ const p=products.get(pid); if(!p) throw err('PRODUCT_NOT_FOUND','商品不存在：'+pid); if(!Number.isInteger(qty)||qty<=0||qty>9999) throw err('BAD_QTY','数量不对，至少买 1 件、最多 9999 件'); if(p.stock<qty) throw err('OUT_OF_STOCK',`「${p.name}」只剩 ${p.stock} ${p.unit}了，少买一点或等下一团`); }
    // 优惠券与自提时段也在扣减前校验：任一不过整单拒绝、不扣库存（原子性延伸到券/时段）
    const mergedCart=[...merged].map(([pid,qty])=>({productId:pid,qty}));
    const q=quote(mergedCart,couponCode||null,userId);
    // 第7轮: 券每人限用一次(取消/退款完成的订单释放券,退款中仍占用防套券)
    if(q.couponCode&&[...orders.values()].some(o=>o.userId===userId&&o.couponCode===q.couponCode&&o.status!=='cancelled'&&o.status!=='refunded')) throw err('COUPON_USED','这张券你已经用过了，换一张或不用券下单');
    let slot=null;
    if(pickupSlot){ slot=pickupSlots.find(s=>s.id===pickupSlot); if(!slot) throw err('BAD_PICKUP_SLOT','自提时间不对，重新选一个');
      if(slotUsed(pickupSlot)>=slot.capacity) throw err('SLOT_FULL',`「${slot.label}」这个时间段满了，换个时间来取吧`); }
    // 校验全过后统一扣减（无 await，Node/小程序单线程内原子）
    for(const [pid,qty] of merged){ products.get(pid).stock-=qty; }
    const items=[...merged].map(([pid,qty])=>{const p=products.get(pid);return {productId:pid,name:p.name,priceCents:p.priceCents,qty,subtotalCents:p.priceCents*qty};});
    const totalCents=items.reduce((s,i)=>s+i.subtotalCents,0);
    const order={id:'ord-'+(++seq).toString().padStart(4,'0'),userId,addressId:addressId||null,items,totalCents,totalYuan:(totalCents/100).toFixed(2),status:'pending_pay',statusText:STATUS_TEXT.pending_pay,pickupPoint:data.pickupPoint,couponCode:q.couponCode,discountCents:q.discountCents,discountYuan:q.discountYuan,payableCents:q.payableCents,payableYuan:q.payableYuan,pickupSlot:slot?slot.id:null,pickupSlotLabel:slot?slot.label:null,restocked:false,pickupCode:newPickupCode(),pickupAttempts:0,history:[{status:'pending_pay',at:new Date(nowMs).toISOString(),note:'订单已创建，等付款'}],createdAt:new Date(nowMs).toISOString()};
    orders.set(order.id,order); pickupCodes.add(order.pickupCode); idempotency.set(idemKey,{orderId:order.id,fingerprint});
    return {...clone(order),duplicated:false};
  }
  function transitionOrder(orderId,next,note,nowIso){ const nowMs=parseNow(nowIso);
    if(note!=null&&(typeof note!=='string'||note.length>200)) throw err('BAD_NOTE','订单备注格式不对'); // 第10轮: 备注对象/超长不进时间线
    const o=orders.get(orderId); if(!o) throw err('ORDER_NOT_FOUND','没找到这个订单');
    if(!(ORDER_FLOW[o.status]||[]).includes(next)) throw err('BAD_TRANSITION',`订单现在是「${STATUS_TEXT[o.status]}」，不能直接变成「${STATUS_TEXT[next]||next}」`);
    o.status=next; o.statusText=STATUS_TEXT[next];
    let extra='';
    if((next==='cancelled'||next==='refunded')&&!o.restocked){ o.items.forEach(i=>{ const p=products.get(i.productId); if(p) p.stock+=i.qty; }); o.restocked=true; extra='，库存已回补'; }
    o.history.push({status:next,at:new Date(nowMs).toISOString(),note:(note||STATUS_TEXT[next])+extra});
    return clone(o);
  }
  // 自提核销：只有待自提状态+取货码正确才能核销，错码不改变状态
  function verifyPickup(orderId,code){ const o=orders.get(orderId); if(!o) throw err('ORDER_NOT_FOUND','没找到这个订单');
    if(o.status!=='ready') throw err('BAD_TRANSITION',`订单现在是「${STATUS_TEXT[o.status]}」，还不能核销自提`);
    if((o.pickupAttempts||0)>=5) throw err('PICKUP_LOCKED','取货码试错太多次了，请团长重置取货码后再核销');
    if(typeof code!=='string'||code.trim()!==o.pickupCode){ o.pickupAttempts=(o.pickupAttempts||0)+1; throw err('PICKUP_CODE_WRONG','取货码不对，再对一下订单详情里的码'); }
    o.pickupAttempts=0; return transitionOrder(orderId,'picked','团长核销取货码，自提完成'); }
  // 第8轮: 核销码锁定后由团长重置(新随机码+清试错),仅待自提订单可重置
  function resetPickupCode(orderId){ const o=orders.get(orderId); if(!o) throw err('ORDER_NOT_FOUND','没找到这个订单');
    if(o.status!=='ready') throw err('BAD_TRANSITION',`订单现在是「${STATUS_TEXT[o.status]}」，还不能重置取货码`);
    pickupCodes.delete(o.pickupCode); o.pickupCode=newPickupCode(); pickupCodes.add(o.pickupCode); o.pickupAttempts=0; return clone(o); }
  // 超时关单：待付款超时自动取消+回补库存+释放时段；重复调用幂等（已关的不再处理）
  function closeExpiredOrders(nowIso,timeoutMinutes){ const now=parseNow(nowIso); const mins=timeoutMinutes==null?30:timeoutMinutes; if(!Number.isFinite(mins)||mins<0||mins>525600) throw err('BAD_TIMEOUT','超时分钟数不对，填 0 到一年内的分钟数'); const limit=mins*60000; const closed=[];
    [...orders.values()].forEach(o=>{ if(o.status==='pending_pay'&&now-new Date(o.createdAt).getTime()>=limit){ transitionOrder(o.id,'cancelled','超时未付款，自动关单'); closed.push(o.id); } });
    return closed; }
  // 成团判定（第5轮）：已付款类订单计入参团；截团未达标自动解散——待付款取消回补、已付款进退款中，重复调用幂等
  const groupBuy=groupBuyRef;
  function groupStatus(){ const joined=[...orders.values()].filter(o=>['paid','picking','ready','picked'].includes(o.status)).length;
    const pending=[...orders.values()].filter(o=>o.status==='pending_pay').length;
    return {label:groupBuy.label||'今日团',targetOrders:groupBuy.targetOrders,joinedOrders:joined,pendingOrders:pending,formed:joined>=groupBuy.targetOrders,deadlineIso:groupBuy.deadlineIso||null,closed:groupClosed}; }
  function closeGroupBuy(nowIso){ const st=groupStatus(); const now=parseNow(nowIso);
    if(!groupBuy.deadlineIso||now<new Date(groupBuy.deadlineIso).getTime()) return {...st,action:'waiting',dissolvedIds:[]};
    if(st.formed){ groupClosed=true; return {...groupStatus(),action:'formed',dissolvedIds:[]}; }
    const dissolvedIds=[];
    [...orders.values()].forEach(o=>{ if(o.status==='pending_pay'){ transitionOrder(o.id,'cancelled','未成团，自动取消并回补库存'); dissolvedIds.push(o.id); }
      else if(['paid','picking','ready'].includes(o.status)){ transitionOrder(o.id,'refunding','未成团，自动退款'); dissolvedIds.push(o.id); } });
    groupClosed=true; return {...groupStatus(),action:'dissolved',dissolvedIds}; }
  function getOrder(id,userId){ const o=orders.get(id); if(!o) return null; if(userId&&o.userId!==userId) return null; return clone(o); }
  // 再来一单(第6轮): 按原单商品重新下单,现价快照/现库存校验/新幂等键;不带旧券与旧时段;只能重下自己的单
  function reorderOrder(orderId,opts){ const {userId,idempotencyKey,addressId,pickupSlot,nowIso}=opts||{};
    const src=orders.get(orderId); if(!src||!userId||src.userId!==userId) throw err('ORDER_NOT_FOUND','没找到这个订单');
    let addr=addressId||src.addressId; if(addr&&!addresses.some(a=>a.id===addr&&a.userId===src.userId)){ const d=addresses.find(a=>a.userId===src.userId&&a.isDefault)||addresses.find(a=>a.userId===src.userId); addr=d?d.id:null; }
    return checkout({userId:src.userId,cart:src.items.map(i=>({productId:i.productId,qty:i.qty})),idempotencyKey,addressId:addr,pickupSlot:pickupSlot||null,nowIso}); }
  function listOrders(userId){ return [...orders.values()].filter(o=>o.userId===userId).map(o=>JSON.parse(JSON.stringify(o))); }
  return {listProducts,getProduct,cartTotal,quote,listCoupons,get pickupSlots(){return pickupSlots.map(s=>({...s}));},login,userByToken,listAddresses,addAddress,setDefaultAddress,deleteAddress,checkout,transitionOrder,verifyPickup,resetPickupCode,closeExpiredOrders,groupStatus,closeGroupBuy,getOrder,reorderOrder,listOrders,logout,get pickupPoint(){return {...data.pickupPoint};},ORDER_FLOW,STATUS_TEXT};
}
module.exports={createStore,seedData,ORDER_FLOW,STATUS_TEXT};
