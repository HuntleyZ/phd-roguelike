const assert=require('node:assert/strict');
const {randomUUID}=require('node:crypto');
const html=require('./build-shenyou.cjs');
assert.doesNotMatch(html,/43[-.]134[-.]59[-.]233|sslip\.io|fetch\s*\(|XMLHttpRequest|sendBeacon|WebSocket|phd-rogue-me"|\/api\/(login|progress|board|score)|口令/);
const build=new Function('window','document','localStorage','setTimeout','addEventListener',html.split('<script>')[1].split('</script>')[0]+`
  window.__bot=false;render=()=>{};return {uploadRun,loadBoard,viewBoard,viewHome,boardLine,lb,BOARDS}`);
const noop=()=>{},calls=[];
const api={submit:async r=>{calls.push(structuredClone(r));return {status:'PROCESSED',targets:[{effect:'NO_CHANGE'}],replayUntil:1,reuseAfter:2}}};
const sdk={init:async()=>({leaderboard:new Proxy(api,{get(obj,key){assert.notEqual(key,'then');return obj[key]}})})};
const game=build({__bot:true,crypto:{randomUUID},GameSDK:sdk},{getElementById:()=>({}),addEventListener:noop},{getItem:noop},noop,noop);
const run=(daily=true)=>({daily,over:{h:12,cites:3456}});
(async()=>{
  for(const b of Object.values(game.BOARDS)){
    const def=require('../shenyou/'+b.boardCode+'.json');assert.deepEqual(def.selectedViewCodes,[b.viewCode]);assert.equal(def.reducer,'MAX');
  }
  assert.match(game.viewHome(),/神游排行榜/);
  const g=run();await Promise.all([game.uploadRun(g),game.uploadRun(g)]);await game.uploadRun(g);
  assert.deepEqual(calls.map(x=>[x.boardCode,x.payload.value]),[['phd_cites',3456],['phd_seed',12000003456]]);
  assert.equal(g.over.scores[0].receipt.replayUntil,1);assert.match(game.boardLine(g),/未超过/);
  await game.uploadRun({...run(),lesson:1});assert.equal(calls.length,2);
  await game.uploadRun(run(false));assert.equal(calls.length,3);assert.notEqual(calls[2].submissionId,calls[0].submissionId);
  const submit=api.submit;
  api.submit=async r=>{calls.push(structuredClone(r));throw {code:'PERMISSION_DENIED'}};
  const denied=run();await game.uploadRun(denied);assert.equal(calls.length,4);assert.match(game.boardLine(denied),/未授权/);
  api.submit=submit;await game.uploadRun(denied);assert.deepEqual(calls[3],calls[4]);assert.equal(calls.length,6);
  api.submit=async()=>{throw {code:'LEADERBOARD_RESULT_DEADLINE_EXPIRED'}};
  const expired=run(false);await game.uploadRun(expired);assert.doesNotMatch(game.boardLine(expired),/重试|已提交/);
  game.lb.tab='daily';api.getMyValue=async()=>({valueState:'AVAILABLE',member:{value:12000003456},projection:{status:'READY',value:{rank:null,outsideTopK:true}}});
  const page={projection:{status:'READY'},items:[{rank:1,value:12000003456,player:{displayName:'<Alice>',isCurrentPlayer:true}}]};
  api.getTop=async q=>{assert.equal(q.viewCode,'daily');assert.equal(q.boardCode,'phd_seed');assert.equal(q.window,'CURRENT');return page};
  await game.loadBoard();const v=game.viewBoard();assert.match(v,/h 12 · 3456 引用/);assert.match(v,/&lt;Alice&gt;/);assert.match(v,/未进入展示范围/);
  let release;api.getTop=()=>new Promise(resolve=>release=resolve);const slow=game.loadBoard();await new Promise(setImmediate);
  game.lb.tab='cites';api.getTop=async()=>({projection:{status:'EMPTY'},items:[]});await game.loadBoard();release(page);await slow;assert.match(game.viewBoard(),/没有人上榜/);
  api.getTop=async()=>({projection:{status:'DELAYED'}});await game.loadBoard();assert.match(game.viewBoard(),/排名更新中/);
  api.getTop=async()=>{throw Error()};await game.loadBoard();assert.match(game.viewBoard(),/暂不可用/);
  console.log('OK: Shenyou board definitions, submission, consent, retries, personal rank, escaping, delayed/empty/stale results and no private API');
})();
