// 对本地神游构建运行离线合约测试。不会请求广告或连接真实平台。
const assert=require('node:assert/strict');
const html=require('./build-shenyou.cjs');
assert.match(html,/sy\.163\.com\/api\/developer\/game-sdk\/v2\/sdk.iife.js/);
assert.doesNotMatch(html,/模拟广告|看完了<|fonts\.googleapis/);
const load=new Function('window','document','localStorage','setTimeout','addEventListener',html.split('<script>')[1].split('</script>')[0]+`
return {refreshAds,watchAd,askAid,meta,adLabel,viewHome,get notice(){return adNotice}}`);
const item={id:31,targetType:'coffee_ticket',targetAmount:1,availableVia:['ad'],adWatchCount:1};
const order={...item,bizId:'b',adOrderId:'a',exchangeOrderId:99};
const noop=()=>{};
function setup(api,store=new Map(),bot=o=>o.choices.length-1){
  const storage={getItem:k=>store.get(k),setItem:(k,v)=>store.set(k,v)};
  const sdk=api&&{init:async()=>({exchange:{listItems:async()=>({items:[item]}),pendingAds:async()=>({orders:[]}),...api}})};
  return load({__bot:bot,GameSDK:sdk},{getElementById:()=>({}),addEventListener:noop},storage,noop,noop);
}
(async()=>{
  for(const api of [null,{listItems:async()=>{throw Error()}},... [[],[{...item,availableVia:['coin']}],[{...item,adWatchCount:2}],[{...item,targetType:'gold'}]].map(items=>({listItems:async()=>({items})}))]){
    const a=setup(api);await a.refreshAds();assert.match(a.adLabel(),/暂无/);assert.equal(await a.watchAd(),false);assert.equal(a.meta.tk,0);
  }
  const store=new Map();let calls=0;
  const success={exchange:async({via,exchangeItemId,deliver})=>{calls++;assert.equal(via,'ad');assert.equal(exchangeItemId,31);await deliver(order);await deliver(order)}};
  let a=setup(success,store);await a.refreshAds();assert.match(a.adLabel(),/看广告/);
  assert.deepEqual(await Promise.all([a.watchAd(),a.watchAd()]),[true,false]);assert.equal(calls,1);
  a=setup(success,store);await a.refreshAds();assert.equal(await a.watchAd(),false);assert.equal(a.meta.tk,1);assert.equal(a.meta.ad,1);
  a.meta.ad=10;assert.equal(await a.watchAd(),false);assert.equal(calls,2);
  a.meta.day='2000-01-01';await a.watchAd();assert.equal(a.meta.ad,0);assert.equal(a.meta.tk,1);
  for(const exchange of [async()=>{},async()=>{throw {code:'AD_USER_CANCELLED'}},async({deliver})=>deliver({...order,targetAmount:5}),async({deliver})=>deliver({...order,adOrderId:undefined})]){
    a=setup({exchange});await a.refreshAds();assert.equal(await a.watchAd(),false);assert.equal(a.meta.ad+a.meta.tk,0);
  }
  let interrupted=false;
  a=setup({exchange:async()=>{interrupted=true;throw {code:'AD_TIMEOUT'}},pendingAds:async()=>({orders:interrupted?[{exchangeItemId:31,adOrderId:'a'}]:[]}),resumeAd:async({adOrderId,deliver})=>{assert.equal(adOrderId,'a');await deliver(order)}});
  await a.refreshAds();assert.equal(await a.watchAd(),false);assert.match(a.adLabel(),/继续/);assert.equal(await a.watchAd(),true);assert.equal(a.meta.tk,1);
  const full=new Map();full.set=(k,v)=>{if(JSON.parse(v).adReceipts)throw Error('quota')};
  a=setup(success,full);await a.refreshAds();assert.equal(await a.watchAd(),false);assert.equal(a.meta.tk+a.meta.ad,0);assert.match(a.notice,/保存失败/);
  const actions=['ad','use'];a=setup(success,new Map(),o=>{const key=actions.shift();const index=o.choices.findIndex(x=>x.k===key);assert(index>=0);return index});
  assert.equal(await a.askAid(null,'run','再开一局'),true);assert.deepEqual(actions,[]);assert.equal(a.meta.ad,1);assert.equal(a.meta.tk,0);
  console.log('OK: Shenyou ad availability, delivery, replay, cap, cancellation, resume, storage failure, aid');
})();
