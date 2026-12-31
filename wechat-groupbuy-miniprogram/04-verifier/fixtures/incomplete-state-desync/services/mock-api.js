// 本地 Mock 接口层：页面通过这里调 core，模拟 wx.request 的异步形态，离线可用。
const {createStore,seedData}=require('../core/groupbuy-core');
const store=createStore(seedData());
const wrap=fn=>(...a)=>new Promise((res,rej)=>{try{res({code:0,data:fn(...a)});}catch(e){rej({code:e.code||'ERROR',message:e.message});}});
module.exports={store,getProducts:wrap(()=>store.listProducts()),checkout:wrap(o=>store.checkout(o)),getOrders:wrap(u=>store.listOrders(u)),login:wrap((p,w)=>store.login(p,w)),getAddresses:wrap(u=>store.listAddresses(u))};
