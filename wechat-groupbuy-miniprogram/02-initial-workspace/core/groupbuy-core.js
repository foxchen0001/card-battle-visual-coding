
// 初始 workspace 的核心骨架：登录/地址为既有完整模块（勿破坏）；团购下单为 TODO 待实现。
'use strict';
const {createStore:refCreate,seedData,ORDER_FLOW,STATUS_TEXT}=require('./_seed');
// 说明：初始版只保留种子与登录/地址，下单/扣库存/幂等/状态机均未实现，verifier 应判不完整。
function createStore(seed){
  const data=JSON.parse(JSON.stringify(seed||seedData()));
  const products=new Map(data.products.map(p=>[p.id,{...p}]));
  const users=new Map(data.users.map(u=>[u.id,{...u}]));
  const addresses=data.addresses.map(a=>({...a})); const sessions=new Map(); let seq=0;
  const err=(c,m)=>{const e=new Error(m);e.code=c;return e;};
  return {
    pickupPoint:data.pickupPoint,ORDER_FLOW,STATUS_TEXT,
    listProducts:()=>[...products.values()].map(p=>({...p,soldOut:p.stock<=0,lowStock:p.stock>0&&p.stock<=5,priceYuan:(p.priceCents/100).toFixed(2)})),
    getProduct:id=>products.get(id)?{...products.get(id)}:null,
    cartTotal(cart){let c=0,n=0;for(const it of cart||[]){const p=products.get(it.productId);if(!p)throw err('PRODUCT_NOT_FOUND','商品不存在');c+=p.priceCents*it.qty;n+=it.qty;}return{totalCents:c,totalYuan:(c/100).toFixed(2),count:n};},
    login(phone,password){const u=[...users.values()].find(x=>x.phone===phone);if(!u||u.password!==password)throw err('LOGIN_FAILED','手机号或密码不对');const t='tok-'+u.id+'-'+(++seq);sessions.set(t,u.id);return{token:t,user:{id:u.id,phone:u.phone,nickname:u.nickname}};},
    userByToken:t=>{const id=sessions.get(t);return id?{...users.get(id),password:undefined}:null;},
    listAddresses:uid=>addresses.filter(a=>a.userId===uid).map(a=>({...a})),
    addAddress(uid,addr){if(!addr||!addr.name||!addr.phone||!addr.detail)throw err('BAD_ADDRESS','地址要填全');const a={id:'a-new-'+(++seq),userId:uid,...addr};addresses.push(a);return{...a};},
    setDefaultAddress(uid,aid){let f=false;addresses.forEach(a=>{if(a.userId===uid){a.isDefault=a.id===aid;if(a.isDefault)f=true;}});if(!f)throw err('ADDRESS_NOT_FOUND','没找到地址');return addresses.filter(a=>a.userId===uid);},
    deleteAddress(){ throw err('NOT_IMPLEMENTED','TODO：删默认地址顺延还没实现'); },
    quote(){ throw err('NOT_IMPLEMENTED','TODO：满减券报价还没实现'); },
    listCoupons:()=>[], pickupSlots:[],
    // TODO(第1轮): 实现 checkout —— 校验库存、原子扣减、幂等键、生成订单
    checkout(){ throw err('NOT_IMPLEMENTED','TODO：下单还没实现'); },
    // TODO(第2轮): 实现 transitionOrder 状态机合法性校验；第4轮：取消/退款回补库存只回一次
    transitionOrder(){ throw err('NOT_IMPLEMENTED','TODO：订单状态流转还没实现'); },
    verifyPickup(){ throw err('NOT_IMPLEMENTED','TODO：自提核销还没实现'); },
    closeExpiredOrders(){ throw err('NOT_IMPLEMENTED','TODO：超时关单还没实现'); },
    // TODO(第5轮): 成团判定 groupStatus / 未成团截团解散 closeGroupBuy（待付款取消回补、已付款进退款、重复调用幂等）
    groupStatus(){ throw err('NOT_IMPLEMENTED','TODO：成团判定还没实现'); },
    closeGroupBuy(){ throw err('NOT_IMPLEMENTED','TODO：截团解散还没实现'); },
    // TODO(第6轮): 截团后禁止下单 GROUP_CLOSED / 订单用户隔离 / 再来一单 reorderOrder / 时段自提点封装拷贝
    // TODO(第7轮): 券每人限用一次 COUPON_USED / 幂等键指纹冲突 IDEMPOTENCY_CONFLICT / token随机不可预测+logout+过期 / 登录试错锁定 LOGIN_LOCKED / 拆行小数数量拒绝 / 退款中释放时段 / 再来一单地址回退
    // TODO(第8轮): 对抗守卫——设默认失败保留原默认/坏时间BAD_TIME/取货码随机+试错锁定重置/畸形购物车BAD_CART/券预览带userId/注入时间一致/坏种子BAD_SEED
    // TODO(第9轮): 幂等键字符串守卫/再来一单带userId/种子完整性/解散覆盖分拣待自提/凭证类型伪装拒绝
    // TODO(第10轮): 种子顶层形状BAD_SEED/券码规范化/登录地址类型严格/购物车与地址资源上限/空白券视为不用券/指纹合并规范化/天量超时与坏备注拒绝
    resetPickupCode(){ throw err('NOT_IMPLEMENTED','TODO：重置取货码还没实现'); },
    logout(){ throw err('NOT_IMPLEMENTED','TODO：退出登录还没实现'); },
    reorderOrder(){ throw err('NOT_IMPLEMENTED','TODO：再来一单还没实现'); },
    // TODO(第5轮): 成团判定 groupStatus / 未成团截团解散 closeGroupBuy（待付款取消回补、已付款进退款、重复调用幂等）
    groupStatus(){ throw err('NOT_IMPLEMENTED','TODO：成团判定还没实现'); },
    closeGroupBuy(){ throw err('NOT_IMPLEMENTED','TODO：截团解散还没实现'); },
    getOrder:()=>null, listOrders:()=>[]
  };
}
module.exports={createStore,seedData,ORDER_FLOW,STATUS_TEXT};
