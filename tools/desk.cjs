// Record integer pixel rectangles for the offline GIF encoder.
const {CARDS,MOTIONS}=require('./engine.cjs')(()=>0);
function draw(id,f){
  const ops=[],rect=(...args)=>ops.push(args),m=id==='idle'?null:{id};
  const [pose,icon]=MOTIONS[id]||['idle','0000000000'];
  const ink='#24243b',skin='#ffca91',hair='#393047',paper='#fff2cd',mint='#7de0c4',gold='#ffbf58',red='#ff8066',blue='#6b80cf';
  const accent=m?({s:mint,d:gold,c:'#9cbfff',h:'#ff998f',j:'#dcabff'})[CARDS[m.id].s]:mint;
  const on=!!m,p=pose,a=f%2,b=[0,0,1,2,2,2,1,0][f];
    rect(0,0,100,38,'#363954');rect(0,27,100,11,'#292e49');
    // 傍晚的窗、书架与台灯
    rect(3,2,24,23,ink);for(let j=0;j<2;j++){rect(5+j*11,4,9,18,blue);rect(5+j*11,13,9,9,'#ca8b99');rect(5+j*11,17,6,5,hair)}
    rect(7,6,4,4,paper);rect(9,5,3,4,blue);rect(20,8,1,1,paper);rect(12,11,1,1,paper);
    rect(2,32,98,3,'#ce855c');rect(2,35,98,2,'#73455b');rect(4,21,2,11,ink);rect(5,19,7,2,ink);rect(8,20,7,4,gold);rect(10,24,3,1,paper);
    [red,paper,mint].forEach((c,i)=>rect(16+i%2*2,30-i*2,11,2,c));
    rect(88,27,7,5,red);rect(91,19,2,8,mint);rect(88,21,3,4,'#52ab88');rect(93,18,3,5,mint);
    rect(67,26,4,5,ink);rect(63,31,12,1,ink);rect(56,10,26,18,ink);rect(58,12,22,13,'#284862');
    for(let i=0;i<4;i++)rect(60,14+i*3,3+(i*4+(p==='type'||!m?f:0))%14,1,i%2?paper:accent);
    rect(76,26,3,1,mint);rect(44,30,17,2,'#9498ba');
    const sleep=p==='sleep',x=32+(p==='walk'?b*3:sleep?5:0),y=sleep?15:8+(p==='cheer'||p==='lift'?-b*2:b);
    rect(29,20,10,12,ink);rect(x+1,y+13,13,32-y-13,ink);rect(x+3,y+13,9,32-y-13,blue);rect(x+7,y+13,4,3,paper);
    rect(x+2,y,11,2,ink);rect(x,y+2,15,10,ink);rect(x+3,y+5,12,8,skin);rect(x+1,y+2,13,4,hair);rect(x+1,y+5,5,5,hair);rect(x+7,y+5,2,2,hair);rect(x+3,y+9,2,2,skin);
    rect(x+8,y+8,8,1,ink);rect(x+10,y+9,2,sleep?0:2,ink);rect(x+7,y+11,2,1,red);
    const arm=(dx,dy)=>{rect(x+5,y+16,5,4,blue);for(let i=1;i<=5;i++)rect(x+6+Math.round(dx*i/5),y+16+Math.round(dy*i/5),4,3,i===5?skin:paper)};
    if(on&&m.id==='figure'){
      rect(58,12,22,13,'#284862');for(let i=0;i<4;i++){const h=Math.min(3+i*2,f+2);rect(60+i*5,24-h,3,h,accent)}
    }else if(on&&m.id==='tune'){
      rect(58,12,22,13,'#284862');for(let i=0;i<3;i++){rect(60,14+i*4,18,1,paper);rect(61+(f*2+i*5)%15,13+i*4,3,3,red)}
    }else if(on&&m.id==='train'){rect(60,22,2*f+2,2,mint)}
    if(p==='paper'){
      // 双手举起单页，标题和两栏正文随纸张一起移动。
      const px=48+(f>4?1:0),py=16-[0,3,5,5,5,4,3,1][f];
      rect(px-1,py-1,16,20,ink);rect(px,py,14,18,paper);
      rect(px+2,py+2,10,2,ink);rect(px+4,py+5,6,1,blue);
      for(let i=0;i<5;i++)for(let j=0;j<2;j++)rect(px+2+6*j,py+7+i*2,i===4?3:4,1,i===f-2?red:hair);
      arm(px-39,py+12-(y+16));rect(px+12,py+12,3,4,skin);rect(px+12,py+16,3,32-py-16,blue);
    }else if(p==='lab'){
      // 两手交替按键，终端逐行输出实验日志。
      rect(58,12,22,13,'#203649');
      for(let i=0;i<4;i++){
        rect(59,13+3*i,2,1,mint);rect(62,13+3*i,Math.max(0,Math.min(14,(f+1-i*2)*7)),1,i===3?gold:paper);
      }
      rect(43,29,21,3,ink);for(let i=0;i<7;i++)rect(43+3*i,29,2,2,i===(a?2:5)?gold:'#aab3d8');
      rect(44,24,14,3,blue);rect(56,24+a*3,5,3,skin);arm(10,27-a*3-(y+16));
      rect(49,27-a*3,4,3,skin);rect(a?58:50,29,2,1,gold);
    }else if(p==='pen'){
      // 笔尖与新落下的墨迹共用同一坐标。
      rect(42,23,24,9,paper);rect(43,23,22,1,'#c9bfa5');
      const tipX=46+4*(f%4),tipY=f<4?26:29;
      if(f>=4)rect(46,26,14,1,ink);rect(46,tipY,tipX-45,1,ink);
      for(let i=0;i<12;i++){const dx=tipX+Math.floor(i*.65);rect(dx-1,tipY-i,4,1,ink);rect(dx,tipY-i,2,1,i<2?ink:i>9?red:gold)}
      arm(tipX-38,tipY-5-(y+16));rect(tipX+1,tipY-5,4,3,skin);
    }else if(p==='book'){
      rect(43,21,15,9,red);rect(44,20,6,8,paper);rect(51,20,6,8,paper);rect(54-f,18,2,9,mint);arm(6,2-b);
    }else if(p==='cup'){
      arm(8,-2-b*2);rect(46,20-b*2,6,7,red);rect(45,19-b*2,8,2,paper);rect(47,15-b*2,1,4,gold);
    }else if(p==='cheer'||p==='lift'){
      arm(10,-10-b*2);if(p==='lift'){rect(44,14-b*3,16,2,paper);[44,57].forEach(i=>rect(i,11-b*3,3,8,ink))}
    }else if(p==='chat'){
      arm(10,-4-b);rect(49,16-b,5,9,ink);rect(50,17-b,3,6,mint);rect(55,4,12,6,paper);rect(56,10,2,2,paper);for(let i=0;i<=f%3;i++)rect(57+i*3,6,2,2,ink);
    }else if(p==='think')arm(5,-5+b);
    else if(p==='walk')arm(a?6:-6,1);
    else if(sleep){rect(42,30,14,2,paper)}
    else{rect(46,27+(p==='type'?a:1),9,2,skin);arm(10,3-b-(p==='type'?a*2:0))}
    if(m){const top=on?5-b:4;for(let i=0;i<5;i++){const row=parseInt(icon.slice(i*2,i*2+2),16);for(let j=0;j<5;j++)if(row&(16>>j))rect(86+j*2,top+i*2,2,2,accent)}
      if(on)for(let i=0;i<2;i++)rect(51+i*8,9-(f+i*2)%8,1+a,1+a,accent)}
  return ops;
}
const all={};for(const id of ['idle',...Object.keys(CARDS)])all[id]=Array.from({length:8},(_,i)=>draw(id,i));
process.stdout.write(JSON.stringify({all,MOTIONS}));
