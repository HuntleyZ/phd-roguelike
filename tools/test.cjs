const assert=require('node:assert/strict');
const engine=require('./engine.cjs');
const dialogs=[];
const a=engine(o=>{dialogs.push(o);return o.kicker==='外援'?o.choices.length-1:0});
async function start(seed=1){await a.start(seed);const g=a.G;g.relics=[];return g}
const papers=h=>Array.from({length:h},()=>({v:'ws',title:'test',cites:h,peak:1,age:0,mu:1,sig:1}));
(async()=>{
  const fresh=engine(()=>0);
  const menu=b=>Array.from(b.viewHome().matchAll(/class="btn( ghost)?" data-a="(lesson|daily|rand)"/g),m=>m[2]+(m[1]?'':'*'));
  const intro=['lesson*','daily','rand'],normal=['daily*','rand','lesson'];
  assert.deepEqual(menu(fresh),intro);
  fresh.startLesson();fresh.lessonAction('exit');assert.deepEqual(menu(fresh),intro);
  fresh.startLesson();for(const [key] of fresh.LESSON)fresh.lessonAction(key);
  assert.deepEqual(menu(fresh),normal);assert(!fresh.viewHome().includes('第一次玩？'));
  let g=await start();assert.deepEqual(menu(a),normal);
  assert(!g.rookie);assert.equal(a.hIndex([{cites:.99}]),0);
  for(const [type,[field,n]] of Object.entries({grind:['exp',1],water:['wri',1],genius:['idea',1],social:['buffAcc',.2],rich:['money',9],zen:['hair',8]})){
    g.mates[0].t=type;g.hair=50;g.lover='m0';const before=g[field];a.partnerHelp(g);assert.equal(g[field],before+n);
  }
  g=await start();g.rel.m0=89;await a.loveCheck(g);assert(!g.lover);
  g.rel.m0=90;const rnd=g.rnd;g.rnd=()=>0;await a.loveCheck(g);g.rnd=rnd;assert.equal(g.lover,'m0');
  g.mates[0].dueYear=3;g.mates[0].delayed=true;g.mates[1].dueYear=g.mates[2].dueYear=6;
  const old=g.mates[0].name;g.year=2;g.papers=papers(15);g.claps=[{k:'m0'}];g.rivals[0].papers=papers(1);
  await a.boss(g);assert.equal(g.year,3);assert.equal(g.lover,'alum');assert.equal(a.PN(g,'alum'),old);
  assert.equal(g.rel.alum,78);assert.equal(g.rel.m0,30);assert.equal(g.rivals[0].papers.length,0);assert(!g.asked.m0&&!g.claps.length);
  assert.match(a.viewPlay(),/异地恋/);a.saveRun();assert(a.loadRun());g=a.G;assert.equal(a.PN(g,'alum'),old);
  g.rel.alum=49;await a.loveCheck(g);assert(!g.lover);assert.equal(g.stats.breakups,1);
  let delayed=0;
  for(let i=1;i<=50;i++){
    g=await start(i);const m=g.mates.find(m=>/师兄|师姐/.test(m.role));assert([3,4].includes(m.dueYear));
    g.year=m.dueYear;await a.graduateMates(g);
    if(m.delayed){delayed++;assert.equal(m.dueYear,g.year+1);g.year++;await a.graduateMates(g)}
    assert(!g.mates.includes(m));assert.equal(new Set(g.mates.map(m=>m.t)).size,3);
  }
  assert(delayed>0&&delayed<50);
  g=await start();await a.labEvent(g);assert.equal(g.lastLab,undefined);
  for(let i=1;i<40;i++){g.year=1+Math.floor(i/6);g.layer=i%6;const last=g.lastLab;await a.labEvent(g);if(last===i-1)assert.equal(g.lastLab,last)}
  assert(g.lastLab>0);
  g=await start();await a.chooseNode(g.map[0].indexOf('W'));assert.match(a.viewPlay(),/pile:draw/);assert.match(a.viewPlay(),/pile:discard/);
  assert.match(a.bagHtml(g),/读文献/);for(const id in a.CARDS)assert.match(a.deckChoice({id,up:true}).label,/^[♠♦♣♥★]/);
  g.claps=['Oral','顶会','水会'].map(tag=>({tag,k:'m0',text:tag}));const cash=g.money,e=g.energy,idea=g.idea;
  a.clap(0,'ask');a.clap(1,'ask');assert.equal(g.idea,idea+1);assert.equal(g.money,cash-3);assert(!g.claps[1].done);
  a.clap(1,'cheer');a.clap(1,'cheer');assert.equal(g.energy,e-1);assert.equal(g.rel.m0,43);
  g.relics=['applause'];g.autoCount=4;await a.endTurn();assert.equal(g.autoCount,5);assert.equal(g.stats.claps,3);
  await a.endTurn();assert(dialogs.some(o=>o.inspect&&o.kicker==='收工'));
  g=await start();g.layer=5;g.work={t:2,turns:2};g.papers=[{cites:0,age:1,mu:1,sig:10,peak:.6}];assert.equal(a.projH(g),0);
  g=await start();g.year=8;g.papers=papers(a.target(g)-1);await a.boss(g);assert.equal(g.over.kind,'fail');
  g=await start();g.year=5;g.papers=papers(a.target(g)-1);await a.boss(g);assert.equal(g.year,6);assert.equal(g.debt,1);assert(!g.over);
  g=await start();g.year=5;g.papers=papers(30);g.hair=0;await a.boss(g);await new Promise(setImmediate);assert.equal(g.over.kind,'bald');
  let deletions=0;
  const ui=engine(o=>{
    const find=text=>o.choices.findIndex(c=>c.label.startsWith(text));
    if(o.kicker==='二手群'){assert(o.inspect);return find(deletions?'离开':'删一张牌')}
    if(o.title==='顺手的收获')return 1;
    if(o.kicker==='删牌'){deletions++;assert(o.choices.every(c=>/^[♠♦♣♥★]/.test(c.label)))}
    return Math.max(0,find('不拿'));
  });
  await ui.start(1);ui.G.money=100;await ui.shop(ui.G);await ui.randomEvent(ui.G);assert.equal(deletions,2);assert.equal(ui.G.deck.length,8);
  g=await start();g.mates.forEach(m=>delete m.dueYear);a.saveRun();assert(a.loadRun());assert(a.G.mates.every(m=>Number.isInteger(m.dueYear)));
  g=await start();g.relics=['solo'];await a.chooseNode(g.map[0].indexOf('W'));
  g.claps=[{k:'m0',tag:'顶会'},{k:'m1',tag:'水会'}];g.intern=0;g.adv='free';const ex=g.exp,fav=g.fav;
  await a.endTurn();assert.equal(g.exp,ex+1);assert.equal(g.fav,fav);assert.equal(g.rel.m0,18);
  assert.deepEqual(Object.keys(a.SCENES).sort(),['idle',...Object.keys(a.CARDS)].sort());
  for(const [gif,png] of Object.values(a.SCENES)){
    const raw=Buffer.from(gif,'base64');assert(raw.toString('ascii',0,6)==='GIF89a'&&raw.includes('NETSCAPE2.0'));
    assert(png.startsWith('iVBOR'));assert(raw.toString('latin1').split('\x21\xf9\x04').length>3);
  }
  assert(!a.LOCKS.gossip);
  g=await start();await a.chooseNode(g.map[0].indexOf('W'));g.hair=50;
  g.hand=[{id:'gossip',art:0,up:false},{id:'gossip',art:0,up:true}];assert(a.playable(g,g.hand[0]));assert.match(a.viewPlay(),/打听 · 瓜/);
  a.playCard(0,'m0');assert.deepEqual([g.melon,g.rel.m0,g.stats.melons],[1,34,1]);assert.match(a.viewPlay(),/分享 · 瓜/);
  a.playCard(0,'m0');assert.deepEqual([g.melon,g.rel.m0,g.stats.melons,g.hair],[0,54,1,54]);
  g.claps=Array.from({length:3},()=>({tag:'水会',k:'m1'}));a.clap(0,'melon');assert(!g.claps[0].done);
  a.clap(0);assert.equal(g.melon,1);a.clap(1,'melon');a.clap(1,'melon');a.clap(2);
  assert.deepEqual([g.melon,g.rel.m1,g.stats.melons],[0,39,2]);
  g.relics=['groupowner'];a.CARDS.gossip.f(g,1,'m2');assert.deepEqual([g.melon,g.rel.m2,g.hair],[2,36,60]);
  assert.deepEqual(Object.keys(a.MOTIONS).sort(),Object.keys(a.CARDS).sort());
  for(const [pose,bits] of Object.values(a.MOTIONS)){assert(pose);assert.match(bits,/^[0-1][0-9a-f]([0-1][0-9a-f]){4}$/)}
  a.saveRun();const saved=a.peekRun(),meta=JSON.stringify(a.meta);
  assert.deepEqual(['read','skim','exp','ablate','bigexp','write'].map(k=>a.MOTIONS[k][0]),['paper','paper','lab','lab','lab','pen']);
  let baseline;
  for(let round=0;round<3;round++){
    a.startLesson();const game=a.G,trace=[];
    for(const [i,[key]] of a.LESSON.entries()){
      a.lessonAction('blocked');assert.equal(game.lesson,i);
      const html=a.lessonView(game);
      assert(html.includes(`data-a="${key}"`));assert(html.includes('lesson-hint'));
      if(game.work){
        assert(html.includes('Workshop'));assert(html.includes('data-a="ws"'));
        assert.equal(html.includes('data-a="ws" disabled'),key!=='ws');
        assert.equal((html.match(/class="played"/g)||[]).length,5-game.hand.length);
        if(!game.review.length){
          for(const [name,v,n] of [['点子',game.idea,1],['实验',game.exp,1],['稿子',game.wri,2]])assert(html.includes(`${name} ${v}/${n}${v>=n?' ✓':''}`));
        }
      }
      trace.push(JSON.stringify(game));a.saveRun();
      if(key==='next')assert.deepEqual([game.idea,game.exp,game.stats.flush,game.energy],[2,2,1,0]);
      if(key==='ws')assert(a.canAfford(game,'ws'));
      if(key==='leave')assert.deepEqual([game.stats.sub,game.review.length],[1,1]);
      if(key==='done')assert.deepEqual([game.papers.length,game.money,game.deck.length,game.rel.m0,game.path],[1,4,11,40,[0,1,0]]);
      a.lessonAction(key);
    }
    baseline??=trace;assert.deepEqual(trace,baseline);assert.equal(a.screen,'home');
  }
  a.startLesson();a.lessonAction('exit');assert.deepEqual(a.peekRun(),saved);assert.equal(JSON.stringify(a.meta),meta);assert(a.loadRun());
  console.log('OK: fixed lesson, save isolation, motion coverage,  relationships, cohorts, saves, events, piles, suits, applause, forecast, annual exams and survival');
})();
