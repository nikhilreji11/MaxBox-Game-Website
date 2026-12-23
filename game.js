const W=10,H=16,S=30,x2=document.getElementById('c').getContext('2d');
const shapes=[[[1,1]],[[1,1],[1,0]],[[1,1,1]],[[1,1],[1,1]],[[1,1,1],[0,1,0]],[[1,0,1],[1,1,1]],[[1,1,0],[0,1,1]],[[1]]];
const cols=['#e85d75','#f2a93b','#3fa66b','#3b82c4','#8b6fd1','#d96c3b','#17a2a8','#c2549d'];
let g,p,score,timer,on=false,clearing=false,clearingRows=[],clearingCells=[];
const $=id=>document.getElementById(id);
let audioContext,soundEnabled=true,musicNodes=null,musicTimer=null;

function stopMusic(){
  clearInterval(musicTimer);
  musicTimer=null;
  if(!musicNodes)return;
  musicNodes.oscillators.forEach(osc=>{try{osc.stop()}catch{}});
  try{musicNodes.master.disconnect()}catch{}
  musicNodes=null;
}
function startMusic(){
  stopMusic();
  const ac=ensureAudio();
  if(!ac||!soundEnabled)return;
  const master=ac.createGain();
  master.gain.value=.026;
  master.connect(ac.destination);
  musicNodes={oscillators:[],master};
  const bass=[130.81,130.81,174.61,196,174.61,130.81,110,146.83];
  const melody=[261.63,329.63,392,523.25,392,329.63,293.66,392];
  let step=0;
  const playBeat=()=>{
    if(!soundEnabled||!musicNodes)return;
    const ac=ensureAudio();if(!ac)return;
    const beat=step++;
    const bassOsc=ac.createOscillator(),bassGain=ac.createGain();
    bassOsc.type='triangle';bassOsc.frequency.value=bass[beat%bass.length];
    bassGain.gain.setValueAtTime(.055,ac.currentTime);
    bassGain.gain.exponentialRampToValueAtTime(.006,ac.currentTime+.23);
    bassOsc.connect(bassGain).connect(master);bassOsc.start();bassOsc.stop(ac.currentTime+.25);

    if(beat%2===0){
      const lead=ac.createOscillator(),leadGain=ac.createGain();
      lead.type='square';lead.frequency.value=melody[Math.floor(beat/2)%melody.length];
      leadGain.gain.setValueAtTime(.018,ac.currentTime);
      leadGain.gain.exponentialRampToValueAtTime(.002,ac.currentTime+.18);
      lead.connect(leadGain).connect(master);lead.start();lead.stop(ac.currentTime+.2);
    }
  };
  playBeat();
  musicTimer=setInterval(playBeat,250);
}

function ensureAudio(){if(!soundEnabled)return null;const AudioCtx=window.AudioContext||window.webkitAudioContext;if(!AudioCtx)return null;audioContext=audioContext||new AudioCtx();if(audioContext.state==='suspended')audioContext.resume();return audioContext}
function tone(frequency,duration=.08,type='sine',volume=.035,delay=0){const ac=ensureAudio();if(!ac)return;const start=ac.currentTime+delay,osc=ac.createOscillator(),gain=ac.createGain();osc.type=type;osc.frequency.setValueAtTime(frequency,start);gain.gain.setValueAtTime(volume,start);gain.gain.exponentialRampToValueAtTime(.001,start+duration);osc.connect(gain).connect(ac.destination);osc.start(start);osc.stop(start+duration)}
function moveSound(){tone(220,.045,'square',.018)}
function rotateSound(){tone(330,.07,'triangle',.025);tone(440,.07,'triangle',.018,.055)}
function landSound(){tone(110,.12,'sine',.05)}
function clearSound(){tone(440,.12,'triangle',.045);tone(660,.16,'triangle',.04,.07);tone(880,.18,'sine',.035,.15)}
function startSound(){tone(260,.1,'triangle',.03);tone(390,.13,'triangle',.03,.09)}

const player=localStorage.getItem('updraftPlayer')||'';
if(!player)location.href='updraft.html';
$('player').textContent=player?'Player: '+player:'';
const setScore=value=>{$('s').textContent=String(value).padStart(6,'0')};
function saveScore(){let users={};try{users=JSON.parse(localStorage.getItem('updraftUsers'))||{}}catch{}users[player]=users[player]||{best:0};users[player].best=Math.max(users[player].best,score||0);users[player].lastPlayed=new Date().toLocaleString();localStorage.setItem('updraftUsers',JSON.stringify(users))}

const fits=(m,x,y)=>m.every((r,j)=>r.every((v,i)=>!v||(x+i>=0&&x+i<W&&y+j>=0&&y+j<H&&!g[y+j][x+i])));
function spawn(){const k=Math.random()*shapes.length|0,m=shapes[k];p={m,c:cols[k],x:(W-m[0].length)>>1,y:0};if(!fits(p.m,p.x,p.y)){end();return false}return true}
function end(){on=false;clearTimeout(timer);stopMusic();tone(180,.22,'sawtooth',.035);$('m').textContent='Game over. Press Start to retry.'}
function shade(c,amount){const n=parseInt(c.slice(1),16),r=(n>>16)&255,g=(n>>8)&255,b=n&255,clamp=v=>Math.max(0,Math.min(255,v));return `rgb(${clamp(r+amount)},${clamp(g+amount)},${clamp(b+amount)})`}
function arena(){
  const gradient=x2.createLinearGradient(0,0,0,480);
  gradient.addColorStop(0,'#07142d');gradient.addColorStop(.55,'#040c20');gradient.addColorStop(1,'#020611');
  x2.fillStyle=gradient;x2.fillRect(0,0,300,480);
  x2.save();x2.strokeStyle='rgba(100,247,255,.055)';x2.lineWidth=1;
  for(let x=0;x<=300;x+=30){x2.beginPath();x2.moveTo(x+.5,0);x2.lineTo(x+.5,480);x2.stroke()}
  for(let y=0;y<=480;y+=30){x2.beginPath();x2.moveTo(0,y+.5);x2.lineTo(300,y+.5);x2.stroke()}
  x2.globalAlpha=.12;x2.fillStyle='#64f7ff';
  for(let y=0;y<480;y+=4)x2.fillRect(0,y,300,1);
  x2.restore();
}
function cell(x,y,c){const px=x*S+3,py=y*S+3,w=S-6,h=S-6;x2.save();x2.shadowColor=c;x2.shadowBlur=10;x2.fillStyle=c;x2.beginPath();x2.roundRect(px,py,w,h,3);x2.fill();x2.shadowBlur=0;x2.fillStyle='rgba(255,255,255,.28)';x2.beginPath();x2.moveTo(px+3,py+3);x2.lineTo(px+w-3,py+3);x2.lineTo(px+w-7,py+7);x2.lineTo(px+7,py+7);x2.closePath();x2.fill();x2.fillStyle='rgba(0,8,24,.22)';x2.beginPath();x2.moveTo(px+w-4,py+7);x2.lineTo(px+w-2,py+8);x2.lineTo(px+w-2,py+h-3);x2.lineTo(px+w-6,py+h-6);x2.closePath();x2.fill();x2.strokeStyle='rgba(255,255,255,.52)';x2.lineWidth=1;x2.strokeRect(px+1.5,py+1.5,w-3,h-3);x2.restore()}
function draw(){x2.save();x2.clearRect(0,0,300,480);arena();g.forEach((r,y)=>r.forEach((c,x)=>c&&cell(x,y,c)));
if(on&&!clearing&&p){let y=p.y;while(fits(p.m,p.x,y+1))y++;x2.globalAlpha=.25;each(p.m,p.x,y,p.c);x2.globalAlpha=1;each(p.m,p.x,p.y,p.c)}
if(clearing){clearingCells.forEach(({x,y,c})=>{x2.fillStyle='rgba(255,255,255,.82)';x2.beginPath();x2.roundRect(x*S+2,y*S+2,S-4,S-5,5);x2.fill();x2.fillStyle=c;x2.globalAlpha=.35+.35*Math.random();x2.fillRect(x*S,y*S,S,S);for(let i=0;i<3;i++){x2.globalAlpha=.8;x2.fillStyle='#fff';x2.fillRect(x*S+Math.random()*S,y*S+Math.random()*S,3,3)}});x2.globalAlpha=1}
x2.restore()}
function each(m,x,y,c){m.forEach((r,j)=>r.forEach((v,i)=>v&&cell(x+i,y+j,c)))}

function matchingCells(){
  const matches=new Set(),rows=new Set();
  for(let y=0;y<H;y++){
    let start=0;
    for(let x=0;x<=W;x++){
      const color=x<W?g[y][x]:null;
      const runColor=x>0?g[y][x-1]:null;
      if(x===W||color!==runColor){
        const length=x-start;
        if(length>=5&&runColor){
          rows.add(y);
          for(let cx=start;cx<x;cx++)matches.add(cx+','+y);
        }
        start=x;
      }
    }
  }
  for(let x=0;x<W;x++){
    let start=0;
    for(let y=0;y<=H;y++){
      const color=y<H?g[y][x]:null;
      const runColor=y>0?g[y-1][x]:null;
      if(y===H||color!==runColor){
        const length=y-start;
        if(length>=5&&runColor){
          for(let cy=start;cy<y;cy++)matches.add(x+','+cy);
        }
        start=y;
      }
    }
  }
  return [...matches].map(key=>{const [x,y]=key.split(',').map(Number);return{x,y,c:g[y][x]}})
}
function settleBoard(){for(let x=0;x<W;x++){const column=g.map(row=>row[x]).filter(Boolean);while(column.length<H)column.unshift(0);for(let y=0;y<H;y++)g[y][x]=column[y]}}
function clearCandidates(){
  const result=new Map();
  matchingCells().forEach(cell=>result.set(cell.x+','+cell.y,cell));
  const rows=[...new Set([...result.values()].filter(cell=>{
    let length=1;
    let x=cell.x-1;while(x>=0&&g[cell.y][x]===cell.c){length++;x--}
    x=cell.x+1;while(x<W&&g[cell.y][x]===cell.c){length++;x++}
    return length>=5;
  }).map(cell=>cell.y))];
  return {cells:result,rows};
}
function runClear(cells,rows,done){
  clearing=true;clearingRows=rows;clearingCells=[...cells.values()];
  clearSound();draw();const canvas=document.getElementById('c');canvas.classList.remove('impact');void canvas.offsetWidth;canvas.classList.add('impact');
  const burst=setInterval(draw,45);
  setTimeout(()=>{clearInterval(burst);clearingCells.forEach(({x,y})=>{g[y][x]=0});score+=cells.size*20+rows.length*100;setScore(score);saveScore();clearing=false;clearingRows=[];clearingCells=[];done()},280);
}
function resolveClears(){
  const found=clearCandidates();
  if(found.cells.size){runClear(found.cells,found.rows,()=>{settleBoard();draw();resolveClears()});return}
  clearing=false;clearTimeout(timer);spawn();draw();if(on)timer=setTimeout(loop,Math.max(150,700-score/5));
}
function stick(){p.m.forEach((r,j)=>r.forEach((v,i)=>{if(v)g[p.y+j][p.x+i]=p.c}));landSound();resolveClears()}
function stepDown(){if(fits(p.m,p.x,p.y+1)){p.y++;return true}stick();return false}
function loop(){if(!on||clearing)return;clearTimeout(timer);const moved=stepDown();draw();if(on&&!clearing&&moved)timer=setTimeout(loop,Math.max(150,700-score/5))}

function rotate(){
  const m=p.m[0].map((_,i)=>p.m.map(r=>r[i]).reverse());
  for(const d of[0,-1,1,-2])if(fits(m,p.x+d,p.y)){p.m=m;p.x+=d;rotateSound();break}
}
function act(a){if(!on||clearing)return;
  if(a==='l'&&fits(p.m,p.x-1,p.y)){p.x--;moveSound()}
  if(a==='r'&&fits(p.m,p.x+1,p.y)){p.x++;moveSound()}
  if(a==='t')rotate();
  if(a==='d'){if(stepDown())moveSound()}
  if(a==='u'){while(fits(p.m,p.x,p.y+1))p.y++;stepDown()}
  draw()}
function start(){ensureAudio();clearTimeout(timer);g=Array.from({length:H},()=>Array(W).fill(0));score=0;on=true;setScore(0);$('m').textContent='GRID ACTIVE';startSound();startMusic();if(spawn())draw();timer=setTimeout(loop,700)}

$('go').onclick=e=>{e.target.blur();start()};
$('sound').onclick=e=>{soundEnabled=!soundEnabled;e.currentTarget.textContent=soundEnabled?'🔊 Sound':'🔇 Muted';e.currentTarget.setAttribute('aria-pressed',String(soundEnabled));if(soundEnabled){tone(440,.08,'triangle',.025);if(on)startMusic()}else stopMusic()};
document.querySelectorAll('[data-a]').forEach(b=>b.onclick=()=>act(b.dataset.a));
addEventListener('keydown',e=>{
  if(e.key==='Shift'){if(!e.repeat){e.preventDefault();act('t')}return}
  const a={ArrowLeft:'l',ArrowRight:'r',ArrowDown:'d',ArrowUp:'t',' ':'u'}[e.key];
  if(a){e.preventDefault();act(a)}
});
g=Array.from({length:H},()=>Array(W).fill(0));draw();
