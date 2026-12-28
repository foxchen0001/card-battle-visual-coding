const app=getApp();Page({data:{order:null},onLoad(q){const o=app.globalData.store.getOrder(q.id);if(o)o.items.forEach(i=>i.subtotalYuan=(i.subtotalCents/100).toFixed(2));this.setData({order:o});}});
