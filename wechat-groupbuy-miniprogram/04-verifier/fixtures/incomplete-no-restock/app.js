// 小程序入口：本地 Mock 联动（无需微信开发者账号/密钥，离线可跑核心逻辑）
const {createStore,seedData}=require('./core/groupbuy-core');
App({globalData:{store:createStore(seedData()),userId:'u1',cart:[]},
 addToCart(id){const prod=this.globalData.store.getProduct(id);if(!prod||prod.stock<=0)return false;const it=this.globalData.cart.find(i=>i.productId===id);if(it){if(it.qty>=prod.stock)return false;it.qty++;}else this.globalData.cart.push({productId:id,qty:1});return true;},
 decCart(id){const c=this.globalData.cart;const it=c.find(i=>i.productId===id);if(it){it.qty--;if(it.qty<=0)this.globalData.cart=c.filter(i=>i.productId!==id);}},
 clearCart(){this.globalData.cart=[];},
 cartCount(){return this.globalData.cart.reduce((s,i)=>s+i.qty,0);},
 cartYuan(){return this.globalData.store.cartTotal(this.globalData.cart).totalYuan;},
 cartItems(){const s=this.globalData.store;return this.globalData.cart.map(i=>{const p=s.getProduct(i.productId);return{...i,name:p.name,priceYuan:(p.priceCents/100).toFixed(2),subtotalYuan:(p.priceCents*i.qty/100).toFixed(2)};});}
});
