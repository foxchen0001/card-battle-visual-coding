'use strict';
// 种子数据与常量（与参考解同源合成数据，供初始骨架复用）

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
    addresses:[{id:'a1',userId:'u1',name:'小巷居民',phone:'13800000001',detail:'老街3巷5号2楼',isDefault:true}],
    coupons:[{code:'TIKAN5',thresholdCents:5000,discountCents:500,label:'满50减5'},{code:'NEW3',thresholdCents:3000,discountCents:300,label:'满30减3'}],
    pickupSlots:[{id:'07-09',label:'早上 7-9 点',capacity:2},{id:'11-13',label:'中午 11-13 点',capacity:2},{id:'17-19',label:'傍晚 17-19 点',capacity:2},{id:'19-21',label:'晚上 19-21 点',capacity:2}]
  };
}

module.exports={seedData,ORDER_FLOW,STATUS_TEXT};
