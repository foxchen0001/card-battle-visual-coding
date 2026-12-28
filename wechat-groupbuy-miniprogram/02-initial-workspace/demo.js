// 初始版演示：登录/地址可用，下单 TODO 会抛 NOT_IMPLEMENTED
const {createStore,seedData}=require('./core/groupbuy-core');const s=createStore(seedData());console.log(s.login('13800000001','demo123'));try{s.checkout({userId:'u1',cart:[{productId:'p1',qty:1}],idempotencyKey:'x'});}catch(e){console.log('预期未实现:',e.code,e.message);}
