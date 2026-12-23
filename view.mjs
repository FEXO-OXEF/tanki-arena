import {WIDTH,HEIGHT,walls} from './arena.mjs';

const colors={ally:'#c5ee6a',enemy:'#ff9369',self:'#a4faf0'};
const floor=document.createElement('canvas');
floor.width=WIDTH;
floor.height=HEIGHT;
const g=floor.getContext('2d');
g.fillStyle='#28372b';
g.fillRect(0,0,WIDTH,HEIGHT);
let seed=82;
function random(){seed=(seed*1664525+1013904223)>>>0;return seed/4294967296;}
for(let y=0;y<HEIGHT;y+=32) for(let x=0;x<WIDTH;x+=32){
  g.fillStyle=random()>.5?'#304033':'#2b392e';
  g.fillRect(x,y,31,31);
}
g.strokeStyle='#435144';
g.lineWidth=2;
g.strokeRect(11,11,WIDTH-22,HEIGHT-22);
g.setLineDash([6,9]);
g.strokeStyle='#a1aa754f';
g.strokeRect(22,22,WIDTH-44,HEIGHT-44);
g.setLineDash([]);
for(let i=0;i<560;i++){
  g.fillStyle=i%3?'#aab4871a':'#0a1a0e3c';
  g.fillRect(random()*WIDTH,random()*HEIGHT,random()*5+1,random()*3+1);
}
g.font='800 44px ui-monospace, monospace';
g.textAlign='center';
g.fillStyle='#b9cc9e26';
g.fillText('04',WIDTH/2,HEIGHT/2+17);
for(const [x,y,w,h] of walls){
  g.fillStyle='#121e169c';g.fillRect(x+6,y+8,w,h);
  g.fillStyle='#434b3a';g.fillRect(x,y,w,h);
  g.fillStyle='#646e55';g.fillRect(x+3,y+3,w-6,h-9);
  g.fillStyle='#798568';g.fillRect(x+3,y+3,w-6,3);
  g.strokeStyle='#545e49';
  for(let offset=16;offset<w-7;offset+=19){
    g.beginPath();g.moveTo(x+offset,y+8);g.lineTo(x+offset,y+h-10);g.stroke();
  }
  g.fillStyle='#b5aa66';g.fillRect(x+5,y+h-8,11,3);g.fillRect(x+w-16,y+h-8,11,3);
}

function drawTank(g,tank,own,state) {
  const c=own?colors.self:tank.bot||state.mode==='versus'?colors.enemy:colors.ally;
  g.save();
  g.translate(tank.x,tank.y);
  if(own||tank.shield>state.time){
    g.strokeStyle=own?'#a4faf0ac':'#f1f8d35c';
    g.lineWidth=1.5;g.beginPath();g.arc(0,0,22,0,Math.PI*2);g.stroke();
  }
  g.save();
  g.rotate(tank.a);
  g.fillStyle='#102016a0';g.fillRect(-18,-10,42,27);
  g.fillStyle='#101915';
  g.fillRect(-18,-15,34,8);g.fillRect(-18,7,34,8);
  g.fillStyle='#50604c';
  for(let x=-15;x<16;x+=5){g.fillRect(x,-14,2,6);g.fillRect(x,8,2,6);}
  g.fillStyle=c;g.fillRect(-16,-9,32,18);
  g.fillStyle='#1f392b';g.fillRect(-13,-6,9,12);
  g.fillStyle='#354a34';g.fillRect(-3,-8,15,16);g.fillRect(8,-3,19,6);
  g.fillStyle=c;g.fillRect(13,-2,13,2);
  g.restore();
  g.fillStyle='#101812';g.fillRect(-16,-32,32,5);
  g.fillStyle=c;g.fillRect(-15,-31,30*tank.hp/3,3);
  g.fillStyle='#eff6e7';
  g.font='700 11px system-ui';g.textAlign='center';
  g.fillText(tank.name,0,-37,115);
  g.restore();
}

export function renderer(canvas) {
  const g=canvas.getContext('2d');
  let x=WIDTH/2,y=HEIGHT/2;
  return (state,id,effects,delta,lobby) => {
    const w=canvas.clientWidth,h=canvas.clientHeight;
    if(!w||!h) return;
    const ratio=Math.min(devicePixelRatio||1,2);
    if(canvas.width!==Math.round(w*ratio)||canvas.height!==Math.round(h*ratio)){
      canvas.width=Math.round(w*ratio);canvas.height=Math.round(h*ratio);
    }
    g.setTransform(ratio,0,0,ratio,0,0);
    g.fillStyle='#222e25';g.fillRect(0,0,w,h);
    const mine=state.tanks[id];
    const scale=lobby?Math.max(w/WIDTH,h/HEIGHT):Math.max(Math.min(w/WIDTH,h/HEIGHT),Math.min(w/440,h/455));
    const ease=Math.min(1,delta*8);
    x+=((mine?.x??WIDTH/2)-x)*ease;y+=((mine?.y??HEIGHT/2)-y)*ease;
    const left=scale*WIDTH>w?Math.max(w-scale*WIDTH,Math.min(0,w/2-x*scale)):(w-scale*WIDTH)/2;
    const top=scale*HEIGHT>h?Math.max(h-scale*HEIGHT,Math.min(0,h/2-y*scale)):(h-scale*HEIGHT)/2;
    g.translate(left,top);g.scale(scale,scale);
    g.drawImage(floor,0,0);
    for (const box of state.drops) {
      g.fillStyle=box.kind==='speed'?colors.self:colors.enemy;
      g.shadowColor=g.fillStyle;g.shadowBlur=15;
      g.fillRect(box.x-10,box.y-10,20,20);
      g.shadowBlur=0;g.fillStyle='#17251b';
      g.fillRect(box.x-6,box.y-6,12,12);
      g.fillStyle='#fff7c0';g.textAlign='center';g.font='bold 10px sans-serif';
      g.fillText(box.kind==='speed'?'↟':'⚡',box.x,box.y+4);
    }
    for (const tank of Object.values(state.tanks)) if(tank.hp>0) drawTank(g,tank,id===tank.id,state);
    for (const shot of state.shots) {
      g.strokeStyle='#ffae5d';g.lineWidth=3.5;g.beginPath();
      g.moveTo(shot.x-shot.vx*16,shot.y-shot.vy*16);g.lineTo(shot.x,shot.y);g.stroke();
      g.fillStyle='#fff2ab';g.beginPath();g.arc(shot.x,shot.y,3.8,0,2*Math.PI);g.fill();
    }
    for (const event of effects) {
      const progress=(performance.now()-event.born)/260;
      g.globalAlpha=Math.max(0,1-progress);
      g.strokeStyle=event.target?'#ff8b67':'#ffce87';
      g.lineWidth=2;g.beginPath();g.arc(event.x,event.y,4+progress*20,0,Math.PI*2);g.stroke();
      g.globalAlpha=1;
    }
  };
}
