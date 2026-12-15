// node tools/simulate.cjs [seeds] [first seed] [comma-separated annual targets]
const engine=require('./engine.cjs');
const N=Number(process.argv[2]||1000), first=Number(process.argv[3]||1);
const targets=process.argv[4]?.split(',').map(Number) || [...engine(()=>0).TARGETS];
if(!Number.isSafeInteger(first+N)||!Number.isSafeInteger(N)||N<1||!Number.isSafeInteger(first)||targets.length!==8||targets.some(x=>!Number.isSafeInteger(x)||x<1))throw Error('Expected positive count, integer seed and 8 positive targets');
function choose({kicker,title,choices},g){
  const pick=(...terms)=>{for(const t of terms){const i=choices.findIndex(c=>c.label.startsWith(t));if(i>=0)return i}return 0};
  if(kicker==='外援')return choices.length-1;
  if(kicker==='二手群')return pick(...(g.hair<75?['生发水']:[]),'本科生','招一个本科生','离开');
  if(title==='顺手的收获')return g.hair<49?3:2;
  if(kicker==='Rebuttal')return 1;
  if(choices.some(c=>c.label==='不拿'))return pick('速读摘要','画实验图','挂机训练','列提纲','讲给导师听','摸鱼','不拿');
  return pick('据理力争','答辩毕业','人体工学椅','生发水','双屏','不拿');
}
const inc=(o,k)=>o[k]=(o[k]||0)+1;
async function batch(policy,perk){
  const a=engine((o,g)=>policy==='late'&&o.kicker?.includes('答辩前')?Number(o.title==='可以毕业了'):choose(o,g));a.TARGETS.splice(0,8,...targets);
  // Only in the comparison harness, give all partners the same perk to isolate its marginal benefit.
  if(perk){
    const selected=perk==='drawOnly'?{text:'仅抽牌',apply:()=>{}}:a.PARTNERS[perk];
    for(const k of Object.keys(a.PARTNERS))a.PARTNERS[k]=selected;
  }
  let shops=0,interns=0;
  const years=targets.map((base,i)=>({year:i+1,base,entered:0,exam:0,pass:0,yellow:0,fail:0,otherExit:0,shortOne:0,h:[]}));
  const outcomes={},advisors={};let romances=0;
  for(let seed=first;seed<first+N;seed++){
    await a.start(seed);const g=a.G,adv=advisors[g.adv]??={runs:0,grad:0};adv.runs++;
    years[0].entered++;
    for(let n=0;!g.over;n++){
      if(n>200||a.busy)throw Error(`Stalled at ${seed} ${policy} ${a.screen} ${g.year}/${g.layer}`);
      if(a.screen==='map'){
        const row=g.map[g.layer],order=(g.hair<56?'R':'')+(g.hair<34&&g.money>=15?'S':'')+(process.argv[5]==='shopping'&&g.money>=45+15*g.intern?'S':'')+'CE'+(policy==='ws'?'WD':'DW')+'RSB';
        const idx=row.indexOf([...order].find(x=>row.includes(x)));
        const y=years[g.year-1],yellow=g.yellow,bar=a.target(g);
        if(row[idx]==='S')shops++;
        await a.chooseNode(idx);
        if(row[idx]==='B'){
          const h=a.hIndex(g.papers);y.exam++;y.h.push(h);
          if(g.over?.kind==='fail'){y.fail++;if(h===bar-1)y.shortOne++}
          else if(g.yellow&&!yellow&&g.year>y.year)y.yellow++;
          else if(g.year>y.year||g.over?.kind==='grad')y.pass++;
          else y.otherExit++;
          if(g.year>y.year)years[g.year-1].entered++;
        }
      }else if(a.screen==='work'){
        const friend=g.lover||a.RKEY.reduce((x,k)=>g.rel[k]>g.rel[x]?k:x);
        g.claps.forEach((c,i)=>a.clap(i,policy==='friends'&&c.k===friend&&g.rel[friend]<90&&g.energy>2?'cheer':!g.consulted&&g.money>=3?'ask':'polite'));
        const v=policy==='main'||(policy!=='ws'&&g.work.type==='D'&&!g.work.big)?'main':'ws';
        const need=a.needOf(g,v);
        for(let j=0;!g.over&&!a.busy;j++){
          if(j>80)throw Error('play loop');
          const scores={slack:g.hair<78?20:0,allnight:g.hair>75&&!g.extraE?6:0,skim:30,figure:9,train:7,outline:6,pitch:5,
            read:g.idea<need.i?8:3,exp:g.exp<need.e?8:2,write:g.wri<need.w+g.drawer.length?8:3,report:g.fav<45?12:policy==='friends'&&g.rel[friend]<90?10:1};
          const best=g.hand.map((c,i)=>({i,s:a.playable(g,c)?scores[c.id]||0:0})).sort((x,y)=>y.s-x.s)[0];
          if(!best?.s)break;a.playCard(best.i,policy==='friends'&&g.fav>=45?friend:'adv');
        }
        if(!g.over&&!a.busy){
          while(g.drawer.length&&g.wri)a.resubmit(0);
          while(g.idea<need.i&&g.exp>=need.e+3)a.convert();
          while(a.canAfford(g,v))a.submit(v);
          if(v!=='ws'&&(policy!=='main'||g.layer===5))while(a.canAfford(g,'ws'))a.submit('ws');
          await a.endTurn();
        }
      }else throw Error(a.screen);
      if(a.busy&&!g.over)await new Promise(setImmediate);
    }
    interns+=g.intern;inc(outcomes,g.over.kind);if(g.over.kind==='grad')adv.grad++;if(g.stats.love)romances++;
  }
  for(const y of years){y.h.sort((a,b)=>a-b);y.h10_50_90=[.1,.5,.9].map(q=>y.h[Math.floor(q*y.exam)]??null);delete y.h}
  return {policy,perk,...(process.argv[5]==='shopping'?{shops,interns}:{}),outcomes,romances,advisors,years};
}
(async()=>{
  const results=[];
  if(process.argv[5]==='partners'){
    for(const perk of ['drawOnly',...Object.keys(engine(()=>0).PARTNERS)])results.push(await batch('friends',perk));
  }else if(process.argv[5]==='shopping'){
    for(const perk of ['drawOnly','rich'])results.push(await batch('friends',perk));
  }else for(const policy of ['ws','main','mixed','friends','late'])results.push(await batch(policy));
  console.log(JSON.stringify({N,first,targets,results},null,2));
})();
