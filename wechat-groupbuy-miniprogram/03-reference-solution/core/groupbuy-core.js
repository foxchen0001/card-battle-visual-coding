
// 梯坎团长·巷子口自提点 — 核心业务逻辑（纯 JS，零依赖，可在 Node 与小程序中运行）
// 原创代码，合成数据。库存扣减与幂等在同一同步临界区完成，避免并发超卖。
'use strict';
const ORDER_FLOW = { pending_pay:['paid','cancelled'], paid:['picking','refunding'], picking:['ready'], ready:['picked'], refunding:['refunded'], cancelled:[], picked:[], refunded:[] };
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
    users:[{id:'u1',phone:'13800000001',nickname:'小巷居民',password:'demo123'}],
    addresses:[{id:'a1',userId:'u1',name:'小巷居民',phone:'13800000001',detail:'老街3巷5号2楼',isDefault:true}]
  };
}
function createStore(seed){
  const data = JSON.parse(JSON.stringify(seed||seedData()));
  const products = new Map(data.products.map(p=>[p.id,{...p}]));
  const users = new Map(data.users.map(u=>[u.id,{...u}]));
  const addresses = data.addresses.map(a=>({...a}));
  const orders = new Map(); const idempotency = new Map(); let seq=0;
  const sessions = new Map();
  function listProducts(){ return [...products.values()].map(p=>({...p, soldOut:p.stock<=0, lowStock:p.stock>0&&p.stock<=5, priceYuan:(p.priceCents/100).toFixed(2)})); }
  function getProduct(id){ const p=products.get(id); return p?{...p}:null; }
  function cartTotal(cart){ let cents=0,count=0; for(const it of cart||[]){ const p=products.get(it.productId); if(!p) throw err('PRODUCT_NOT_FOUND','商品不存在：'+it.productId); if(!Number.isInteger(it.qty)||it.qty<=0) throw err('BAD_QTY','数量不对，至少买 1 件'); cents+=p.priceCents*it.qty; count+=it.qty; } return {totalCents:cents,totalYuan:(cents/100).toFixed(2),count}; }
  function err(code,msg){ const e=new Error(msg); e.code=code; return e; }
  // 登录模块（既有模块，多轮修改必须保留）
  function login(phone,password){ const u=[...users.values()].find(x=>x.phone===phone); if(!u||u.password!==password) throw err('LOGIN_FAILED','手机号或密码不对，再检查一下'); const token='tok-'+u.id+'-'+(++seq); sessions.set(token,u.id); return {token,user:{id:u.id,phone:u.phone,nickname:u.nickname}}; }
  function userByToken(token){ const id=sessions.get(token); return id?{...users.get(id),password:undefined}:null; }
  // 地址模块（既有模块，多轮修改必须保留）
  function listAddresses(userId){ return addresses.filter(a=>a.userId===userId).map(a=>({...a})); }
  function addAddress(userId,addr){ if(!addr||!addr.name||!addr.phone||!addr.detail) throw err('BAD_ADDRESS','姓名、电话、详细地址都要填'); const a={id:'a'+(++seq)+Date.now().toString(36),userId,...addr,isDefault:!!addr.isDefault}; if(a.isDefault) addresses.forEach(x=>{if(x.userId===userId)x.isDefault=false;}); addresses.push(a); return {...a}; }
  function setDefaultAddress(userId,addressId){ let found=false; addresses.forEach(a=>{ if(a.userId===userId){ a.isDefault=(a.id===addressId); if(a.isDefault)found=true; } }); if(!found) throw err('ADDRESS_NOT_FOUND','没找到这个地址'); return listAddresses(userId); }
  // 下单：幂等键 + 库存原子扣减（同步临界区内先校验全部、再统一扣减，任一不足整单拒绝不扣任何库存）
  function checkout(opts){
    const {userId,cart,idempotencyKey,addressId} = opts||{};
    if(!idempotencyKey) throw err('MISSING_IDEMPOTENCY_KEY','下单要带幂等键，防止重复点出两单');
    const idemKey=userId+'::'+idempotencyKey;
    if(idempotency.has(idemKey)) return {...orders.get(idempotency.get(idemKey)), duplicated:true};
    if(!users.has(userId)) throw err('USER_NOT_FOUND','请先登录再下单');
    if(!cart||!cart.length) throw err('EMPTY_CART','购物车是空的，先去挑点东西吧');
    if(addressId && !addresses.some(a=>a.id===addressId&&a.userId===userId)) throw err('ADDRESS_NOT_FOUND','收货地址不对，重新选一个');
    // 合并同商品行，防止拆行绕过库存校验
    const merged=new Map(); for(const it of cart){ merged.set(it.productId,(merged.get(it.productId)||0)+it.qty); }
    for(const [pid,qty] of merged){ const p=products.get(pid); if(!p) throw err('PRODUCT_NOT_FOUND','商品不存在：'+pid); if(!Number.isInteger(qty)||qty<=0) throw err('BAD_QTY','数量不对，至少买 1 件'); if(p.stock<qty) throw err('OUT_OF_STOCK',`「${p.name}」只剩 ${p.stock} ${p.unit}了，少买一点或等下一团`); }
    // 校验全过后统一扣减（无 await，Node/小程序单线程内原子）
    for(const [pid,qty] of merged){ products.get(pid).stock-=qty; }
    const items=[...merged].map(([pid,qty])=>{const p=products.get(pid);return {productId:pid,name:p.name,priceCents:p.priceCents,qty,subtotalCents:p.priceCents*qty};});
    const totalCents=items.reduce((s,i)=>s+i.subtotalCents,0);
    const order={id:'ord-'+(++seq).toString().padStart(4,'0'),userId,addressId:addressId||null,items,totalCents,totalYuan:(totalCents/100).toFixed(2),status:'pending_pay',statusText:STATUS_TEXT.pending_pay,pickupPoint:data.pickupPoint,history:[{status:'pending_pay',at:new Date().toISOString(),note:'订单已创建，等付款'}],createdAt:new Date().toISOString()};
    orders.set(order.id,order); idempotency.set(idemKey,order.id);
    return {...order,duplicated:false};
  }
  function transitionOrder(orderId,next,note){
    const o=orders.get(orderId); if(!o) throw err('ORDER_NOT_FOUND','没找到这个订单');
    if(!(ORDER_FLOW[o.status]||[]).includes(next)) throw err('BAD_TRANSITION',`订单现在是「${STATUS_TEXT[o.status]}」，不能直接变成「${STATUS_TEXT[next]||next}」`);
    o.status=next; o.statusText=STATUS_TEXT[next]; o.history.push({status:next,at:new Date().toISOString(),note:note||STATUS_TEXT[next]});
    return {...o};
  }
  function getOrder(id){ const o=orders.get(id); return o?JSON.parse(JSON.stringify(o)):null; }
  function listOrders(userId){ return [...orders.values()].filter(o=>o.userId===userId).map(o=>JSON.parse(JSON.stringify(o))); }
  return {listProducts,getProduct,cartTotal,login,userByToken,listAddresses,addAddress,setDefaultAddress,checkout,transitionOrder,getOrder,listOrders,pickupPoint:data.pickupPoint,ORDER_FLOW,STATUS_TEXT};
}
module.exports={createStore,seedData,ORDER_FLOW,STATUS_TEXT};
