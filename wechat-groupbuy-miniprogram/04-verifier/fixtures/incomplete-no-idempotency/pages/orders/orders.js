const app=getApp();
function fmtTime(iso){const d=new Date(iso);if(isNaN(d))return iso||'';const p=n=>String(n).padStart(2,'0');return d.getFullYear()+'-'+p(d.getMonth()+1)+'-'+p(d.getDate())+' '+p(d.getHours())+':'+p(d.getMinutes())+':'+p(d.getSeconds());}
const BADGE={pending_pay:'warn',paid:'blue',picking:'blue',ready:'ok',picked:'grey',cancelled:'grey',refunding:'warn',refunded:'grey'};
Page({data:{orders:[]},onShow(){this.refresh();},refresh(){const list=app.globalData.store.listOrders(app.globalData.userId).map(o=>({...o,createdText:fmtTime(o.createdAt),badge:BADGE[o.status]||'',payableYuan:o.payableYuan||o.totalYuan}));this.setData({orders:list});},
goIndex(){wx.navigateTo({url:'/pages/index/index'});},
cancel(e){try{app.globalData.store.transitionOrder(e.currentTarget.dataset.id,'cancelled');wx.showToast({title:'已取消，库存已回补',icon:'none'});}catch(err){wx.showToast({title:err.message,icon:'none'});}this.refresh();},
reorder(e){try{const o=app.globalData.store.reorderOrder(e.currentTarget.dataset.id,{userId:app.globalData.userId,idempotencyKey:'re-'+Date.now()+'-'+Math.random().toString(36).slice(2,8)});wx.showToast({title:'已再来一单',icon:'none'});wx.navigateTo({url:'/pages/order-detail/order-detail?id='+o.id});}catch(err){wx.showToast({title:err.message,icon:'none'});}this.refresh();},
goDetail(e){wx.navigateTo({url:'/pages/order-detail/order-detail?id='+e.currentTarget.dataset.id});}});
