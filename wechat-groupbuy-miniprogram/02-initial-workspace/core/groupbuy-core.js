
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
    // TODO(第1轮): 实现 checkout —— 校验库存、原子扣减、幂等键、生成订单
    checkout(){ throw err('NOT_IMPLEMENTED','TODO：下单还没实现'); },
    // TODO(第2轮): 实现 transitionOrder 状态机合法性校验
    transitionOrder(){ throw err('NOT_IMPLEMENTED','TODO：订单状态流转还没实现'); },
    getOrder:()=>null, listOrders:()=>[]
  };
}
module.exports={createStore,seedData,ORDER_FLOW,STATUS_TEXT};
