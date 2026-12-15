// 在内存中载入本地游戏。复用页面的机器人入口，无浏览器、网络或持久化依赖。
const {readFileSync}=require('node:fs');
const html=readFileSync(require.resolve('../index.html'),'utf8');
const script=html.split('<script>')[1].split('</script>')[0];
const build=new Function('window','document','localStorage','Math','fetch','setTimeout','addEventListener',
  script+`
  return {...window.__api,
    get meta(){return meta},get G(){return G},get screen(){return screen},get busy(){return busy},
    reset(){G=null;owned={};best=null;meta={day:dayStr(),games:2,ad:0,share:0,runs:0,tk:0}},
    viewHome,startLesson,lessonAction,lessonView,LESSON,MOTIONS,SCENES,boss,initCohorts,graduateMates,partnerHelp,labEvent,loveCheck,relEffect,PARTNERS,
    shop,randomEvent,afterNode,bagHtml,deckChoice,viewPlay,ADVISORS,hashStr,rs};`);
module.exports=function engine(bot){
  const mem=new Map(),noop=()=>{},math=Object.create(Math);
  const api=build({__bot:bot},{getElementById:()=>({}),addEventListener:noop},
    {getItem:k=>mem.get(k),setItem:(k,v)=>mem.set(k,v),removeItem:k=>mem.delete(k)},
    math,()=>{throw Error('Simulation must stay offline')},noop,noop);
  api.start=async seed=>{
    api.reset();mem.clear();
    math.random=()=>api.hashStr(String(seed))/2**32;
    await api.newGame(false);
  };
  return api;
};
