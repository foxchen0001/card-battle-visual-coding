
// 演示：node demo.js —— 走一遍 登录→加购→下单(重复点)→超卖拦截→状态流转
'use strict';
const {createStore,seedData}=require('./core/groupbuy-core');
const s=createStore(seedData());
console.log('自提点:',s.pickupPoint.name,'|',s.pickupPoint.openHours);
console.log('登录:',s.login('13800000001','demo123').user.nickname);
console.log('商品:',s.listProducts().map(p=>`${p.name} ¥${p.priceYuan} 库存${p.stock}${p.soldOut?'(售罄)':p.lowStock?'(库存紧张)':''}`).join(' | '));
const cart=[{productId:'p1',qty:2},{productId:'p2',qty:1}];
console.log('购物车合计: ¥'+s.cartTotal(cart).totalYuan);
const o1=s.checkout({userId:'u1',cart,idempotencyKey:'demo-1',addressId:'a1'});
const o2=s.checkout({userId:'u1',cart,idempotencyKey:'demo-1',addressId:'a1'});
console.log('下单:',o1.id,'¥'+o1.totalYuan,o1.statusText,'| 重复点同一单:',o2.id===o1.id,'duplicated='+o2.duplicated,'| p1库存:',s.getProduct('p1').stock);
try{ s.checkout({userId:'u1',cart:[{productId:'p6',qty:99}],idempotencyKey:'demo-2'}); }catch(e){ console.log('超卖拦截:',e.code,e.message); }
['paid','picking','ready','picked'].forEach(n=>console.log('状态流转→',s.transitionOrder(o1.id,n).statusText));
console.log('订单时间线:',s.getOrder(o1.id).history.map(h=>h.status).join(' → '));
