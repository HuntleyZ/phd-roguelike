const fs=require('node:fs'),path=require('node:path');
const html=fs.readFileSync(path.join(__dirname,'../index.html'),'utf8')
  .replace(/^<link [^\n]*fonts\.googleapis\.com[^\n]*\n/gm,'')
  .replaceAll('"STSong",serif','"STSong","SimSun",serif')
  .replace('</head>','<script defer src="https://sy.163.com/api/developer/game-sdk/v2/sdk.iife.js"></script>\n</head>');
if(require.main===module){
  const out=process.argv[2]||'phd-shenyou.html';
  fs.writeFileSync(out,html);console.log('神游本地包',out);
}
module.exports=html;
