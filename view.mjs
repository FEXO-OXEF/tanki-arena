import {WIDTH,HEIGHT,walls} from './arena.mjs?v=3';

const colors={ally:'#d0ed94',enemy:'#ff9973',self:'#a8f4e3'};
const floor=document.createElement('canvas');
floor.width=WIDTH;
floor.height=HEIGHT;
const g=floor.getContext('2d');
let seed=82;
function random(){seed=(seed*1664525+1013904223)>>>0;return seed/4294967296;}

function line(ctx,color,width,points) {
  ctx.strokeStyle=color;ctx.lineWidth=width;ctx.beginPath();
  ctx.moveTo(...points[0]);points.slice(1).forEach(point=>ctx.lineTo(...point));ctx.stroke();
}

function ellipse(ctx,x,y,rx,ry,color) {
  ctx.fillStyle=color;ctx.beginPath();ctx.ellipse(x,y,rx,ry,0,0,Math.PI*2);ctx.fill();
}

function asphalt() {
  const ground=g.createLinearGradient(0,0,WIDTH,HEIGHT);
  ground.addColorStop(0,'#53574a');ground.addColorStop(.52,'#454945');ground.addColorStop(1,'#313b37');
  g.fillStyle=ground;g.fillRect(0,0,WIDTH,HEIGHT);
  g.fillStyle='#575b52';g.fillRect(33,183,894,43);g.fillRect(765,28,40,602);
  g.fillStyle='#696b5d';g.fillRect(35,183,888,2);g.fillRect(764,27,2,601);
  for(let i=0;i<92;i++){
    const x=random()*WIDTH,y=random()*HEIGHT,r=14+random()*64;
    const shade=g.createRadialGradient(x,y,1,x,y,r);
    shade.addColorStop(0,i%5===0?'#88957155':i%3===0?'#1f27256b':'#976f4e37');
    shade.addColorStop(1,'#0000');g.fillStyle=shade;g.fillRect(x-r,y-r,r*2,r*2);
  }
  for(let i=0;i<2400;i++){
    g.fillStyle=['#a5a08a2b','#d0d5b324','#22262435','#181b182c'][i%4];
    g.fillRect(random()*WIDTH,random()*HEIGHT,random()*3.5+.25,random()*2+.25);
  }
  for(const [x,y,a] of [[307,173,.15],[430,566,0],[695,456,.07],[117,439,-.2],[865,214,.1],[360,372,.07],[557,121,-.4]]){
    g.save();g.translate(x,y);g.rotate(a);
    ellipse(g,0,0,26,8,'#202d2b88');ellipse(g,-1,1,24,5,'#5e716b55');
    line(g,'#9aa9a078',.8,[[-16,-3],[-1,-4],[16,-2]]);g.restore();
  }
  for(let y=42;y<HEIGHT-37;y+=74) {
    line(g,'#161c1b65',1,[[35,y],[190,y],[296,y+2],[449,y],[600,y],[744,y+1],[927,y]]);
  }
  for(let i=0;i<25;i++){
    const x=38+random()*(WIDTH-76),y=29+random()*(HEIGHT-58),j=random()*23+3;
    line(g,'#1c231f9c',.85,[[x,y],[x+j*.4,y+2],[x+j*.73,y-3],[x+j,y+1],[x+j*1.3,y-9]]);
  }
  g.setLineDash([17,14]);
  line(g,'#c7b77572',2,[[34,205],[926,205]]);
  line(g,'#c7b77568',2,[[784,37],[784,618]]);
  g.setLineDash([]);
  g.fillStyle='#b8b68d42';g.font='900 48px ui-monospace, monospace';g.textAlign='center';
  g.fillText('04',478,207);
  for(const [x,y] of [[44,58],[175,451],[617,267],[901,591],[798,470]]){
    g.fillStyle='#282c29';g.fillRect(x,y,17,10);g.strokeStyle='#848579';g.strokeRect(x,y,17,10);
    for(let i=2;i<16;i+=3)line(g,'#65695c99',.7,[[x+i,y+2],[x+i,y+8]]);
  }
  g.strokeStyle='#252d28';g.lineWidth=18;g.strokeRect(7,7,WIDTH-14,HEIGHT-14);
  g.strokeStyle='#6c7464';g.lineWidth=2;g.strokeRect(18,18,WIDTH-36,HEIGHT-36);
  for(let i=20;i<WIDTH-25;i+=21){
    g.fillStyle='#a5a994';g.fillRect(i,11,3,7);g.fillRect(i,HEIGHT-18,3,7);
  }
  for(let i=20;i<HEIGHT-25;i+=21){
    g.fillStyle='#a5a994';g.fillRect(11,i,7,3);g.fillRect(WIDTH-18,i,7,3);
  }
}

function obstacle([x,y,w,h],index) {
  const rail=index%3!==1, tall=h>w;
  const palettes=[['#6a5441','#a17355','#af8d72'],['#535a54','#7e8277','#a1a094'],['#475c59','#547371','#899d8f']];
  const [base,roof,trim]=palettes[index%3];
  g.fillStyle='#0c100e26';g.fillRect(x+4,y+6,w+9,h+10);
  g.fillStyle='#131c1699';g.fillRect(x+2,y+5,w+5,h+5);
  g.fillStyle=base;g.fillRect(x,y,w,h);
  const surface=g.createLinearGradient(x,y,x+w,y+h);
  surface.addColorStop(0,trim);surface.addColorStop(.11,roof);surface.addColorStop(.85,roof);surface.addColorStop(1,base);
  g.fillStyle=surface;g.fillRect(x+3,y+3,w-7,h-8);
  if(rail) {
    for(let i=9;i<(tall?h:w)-6;i+=6) {
      if(tall){
        line(g,'#111a1661',2,[[x+5,y+i],[x+w-6,y+i]]);
        line(g,'#e1cf9e4f',1,[[x+5,y+i-1.6],[x+w-6,y+i-1.6]]);
      } else {
        line(g,'#16181161',2,[[x+i,y+6],[x+i,y+h-6]]);
        line(g,'#edc69c58',1,[[x+i-1.5,y+6],[x+i-1.5,y+h-6]]);
      }
    }
  } else {
    g.strokeStyle='#2e3a377c';g.strokeRect(x+8,y+8,w-17,h-17);
    const vents=tall?[[w*.29,h*.22],[w*.29,h*.66]]:[[w*.2,h*.33],[w*.68,h*.33]];
    for(const [dx,dy] of vents) {
      g.fillStyle='#4b4c42';g.fillRect(x+dx,y+dy,21,17);
      g.strokeStyle='#96988c';g.strokeRect(x+dx,y+dy,19,15);
      for(let i=3;i<15;i+=3)line(g,'#212824',1,[[x+dx+2,y+dy+i],[x+dx+17,y+dy+i]]);
    }
  }
  for(let i=0;i<100;i++){
    g.fillStyle=i%2?'#10141429':'#dfceac33';
    g.fillRect(x+4+random()*(w-9),y+5+random()*(h-11),random()*4+1,random()*1.7+.3);
  }
  line(g,'#e0ca9e77',1.2,[[x+1,y+h-2],[x+1,y+1],[x+w-2,y+1]]);
  line(g,'#151e17b5',1.5,[[x+1,y+h-1],[x+w-1,y+h-1],[x+w-1,y+1]]);
  for(const [dx,dy] of [[3,3],[w-6,3],[3,h-6],[w-6,h-6]]){
    g.fillStyle='#b1ab82';g.fillRect(x+dx,y+dy,3,3);
    g.fillStyle='#423b30';g.fillRect(x+dx+1,y+dy+1,1,1);
  }
}

function foliage() {
  for(const [x,y,spread] of [[54,17,15],[212,24,10],[650,17,19],[925,40,16],[22,178,15],[16,332,20],[21,501,24],[95,643,15],[500,642,27],[934,510,18],[937,305,15],[911,644,16]]){
    for(let i=0;i<55;i++){
      const a=random()*Math.PI*2,r=Math.sqrt(random())*spread,dx=Math.cos(a)*r,dy=Math.sin(a)*r;
      ellipse(g,x+dx+2,y+dy+3,4,3,'#222c24a1');
      ellipse(g,x+dx,y+dy,2+random()*4,1+random()*2,['#42573b','#68794c','#5b6743','#313e30'][i%4]);
    }
  }
}

asphalt();
walls.forEach(obstacle);
foliage();

function drawTank(ctx,tank,own,state,recoil) {
  const enemy=tank.bot||state.mode==='versus'&&!own;
  const badge=own?colors.self:enemy?colors.enemy:colors.ally;
  const hull=enemy?['#a18164','#81694f','#4e4033']:['#839377','#65755f','#3c4a3e'];
  ctx.save();
  ctx.translate(tank.x,tank.y);
  ellipse(ctx,4,4,24,17,'#12160fb0');
  if(own||tank.shield>state.time){
    ctx.strokeStyle=badge;
    ctx.lineWidth=own?1.5:1;ctx.beginPath();ctx.arc(0,0,24,0,Math.PI*2);ctx.stroke();
  }
  ctx.save();
  ctx.rotate(tank.h??tank.a);
  for(const side of [-1,1]){
    const y=side*12-3.5;
    ctx.fillStyle='#171d1b';ctx.beginPath();ctx.roundRect(-20,y,39,7,2);ctx.fill();
    line(ctx,'#76796d',1,[[-18,y+1],[16,y+1]]);
    for(let x=-17;x<18;x+=4)line(ctx,'#96968a8a',1,[[x,y+.5],[x,y+6.5]]);
  }
  const armor=ctx.createLinearGradient(0,-11,0,11);
  hull.forEach((color,index)=>armor.addColorStop(index/2,color));
  ctx.fillStyle=armor;ctx.beginPath();ctx.moveTo(-18,-10);ctx.lineTo(12,-10);
  ctx.lineTo(19,-6);ctx.lineTo(19,6);ctx.lineTo(13,10);ctx.lineTo(-18,10);ctx.closePath();ctx.fill();
  ctx.strokeStyle='#17211e';ctx.lineWidth=1.1;ctx.stroke();
  line(ctx,'#d7e3ba70',1,[[-16,-9],[11,-9],[17,-6]]);
  ctx.fillStyle='#29352c';ctx.fillRect(-15,-6,9,12);
  for(let y=-5;y<=5;y+=2)line(ctx,'#a5a78b91',.65,[[-14,y],[-8,y]]);
  ctx.fillStyle=badge;ctx.fillRect(-16,7,16,1.8);
  ctx.fillStyle='#f9ebbf';ctx.fillRect(16,-6,2,2);ctx.fillRect(16,4,2,2);
  ctx.restore();
  ctx.rotate(tank.a);
  ellipse(ctx,1.5,1.5,11,10,'#1d261dcc');
  ctx.translate(-recoil,0);
  const turret=ctx.createLinearGradient(0,-8,0,8);
  turret.addColorStop(0,hull[0]);turret.addColorStop(1,hull[2]);
  ctx.fillStyle=turret;ctx.beginPath();ctx.moveTo(-8,-7);ctx.lineTo(5,-8);ctx.lineTo(11,-4);
  ctx.lineTo(11,5);ctx.lineTo(6,8);ctx.lineTo(-9,7);ctx.lineTo(-11,0);ctx.closePath();ctx.fill();
  ctx.strokeStyle='#252c22';ctx.stroke();
  ctx.fillStyle='#333f36';ctx.fillRect(7,-3.3,22,6.6);
  ctx.fillStyle='#949a85';ctx.fillRect(9,-2.5,19,1.4);
  ctx.fillStyle='#242e28';ctx.fillRect(24,-3.8,5.5,7.6);
  ellipse(ctx,-3,-1,4,3.8,'#303b31');ellipse(ctx,-3.6,-1.7,3.2,2.7,hull[0]);
  ctx.restore();
  ctx.fillStyle='#101812';ctx.fillRect(tank.x-16,tank.y-34,32,5);
  ctx.fillStyle=badge;ctx.fillRect(tank.x-15,tank.y-33,30*tank.hp/3,3);
  ctx.fillStyle='#f6f7ec';ctx.strokeStyle='#18221b';ctx.lineWidth=2.5;
  ctx.font='700 11px system-ui';ctx.textAlign='center';
  ctx.strokeText(tank.name,tank.x,tank.y-39,115);ctx.fillText(tank.name,tank.x,tank.y-39,115);
}

function drawBox(ctx,box) {
  const color=box.kind==='speed'?colors.self:colors.enemy;
  ctx.fillStyle='#171b18a8';ctx.fillRect(box.x-9,box.y-7,22,20);
  ctx.fillStyle='#554f3c';ctx.fillRect(box.x-11,box.y-11,22,22);
  ctx.fillStyle='#a8996b';ctx.fillRect(box.x-9,box.y-9,18,18);
  ctx.fillStyle='#55533f';ctx.fillRect(box.x-6,box.y-8,2,16);ctx.fillRect(box.x+4,box.y-8,2,16);
  ctx.shadowColor=color;ctx.shadowBlur=10;
  ctx.fillStyle=color;ctx.fillRect(box.x-5,box.y-5,10,10);
  ctx.shadowBlur=0;ctx.fillStyle='#1b2821';ctx.textAlign='center';ctx.font='bold 8px sans-serif';
  ctx.fillText(box.kind==='speed'?'↟':'ϟ',box.x,box.y+3);
}

function drawCombatEffect(ctx,event,age) {
  const puff=event.destroyed?38:14;
  const life=event.destroyed?800:event.type==='shot'?155:330;
  const progress=age/life;
  if(progress>=1) return;
  ctx.save();ctx.translate(event.x,event.y);
  ctx.globalAlpha=1-progress;
  if(event.type==='shot') {
    ctx.rotate(event.a??0);
    ellipse(ctx,5+progress*12,0,9+progress*3,5,'#ffd484a8');
    ellipse(ctx,3,0,6,2.5,'#fff2c4');
  } else {
    for(let i=0;i<7;i++){
      const a=i*2.39;
      const d=(5+i%3*3)+progress*puff;
      const x=Math.cos(a)*d,y=Math.sin(a)*d;
      if(event.destroyed)ellipse(ctx,x,y,4+progress*14,4+progress*9,'#514c40b8');
      line(ctx,i%2?'#ffb75c':'#f8e5a5',1.1,[[x,y],[x*1.26,y*1.26]]);
    }
    ellipse(ctx,0,0,(1-progress)*(event.destroyed?14:7),(1-progress)*5,'#ffd393');
  }
  ctx.restore();
}

export function renderer(canvas) {
  const ctx=canvas.getContext('2d',{alpha:false});
  const positions=new Map();
  const tracks=[];
  const pixelBudget=matchMedia('(pointer: coarse)').matches?1_100_000:1_900_000;
  const markLimit=matchMedia('(pointer: coarse)').matches?120:210;
  let x=WIDTH/2,y=HEIGHT/2,round;
  let w=0,h=0,ratio=1,vignette;
  function resize() {
    w=canvas.clientWidth;h=canvas.clientHeight;
    if(!w||!h) return;
    ratio=Math.min(devicePixelRatio||1,2,Math.sqrt(pixelBudget/(w*h)));
    if(canvas.width!==Math.round(w*ratio)||canvas.height!==Math.round(h*ratio)){
      canvas.width=Math.round(w*ratio);canvas.height=Math.round(h*ratio);
    }
    ctx.setTransform(ratio,0,0,ratio,0,0);
    vignette=ctx.createRadialGradient(w/2,h/2,Math.min(w,h)*.15,w/2,h/2,Math.hypot(w,h)*.55);
    vignette.addColorStop(0,'#0000');vignette.addColorStop(1,'#10180d48');
  }
  if(window.ResizeObserver) new ResizeObserver(resize).observe(canvas);
  window.addEventListener('resize',resize,{passive:true});
  resize();
  return (state,id,effects,delta,lobby) => {
    if(!w||!h) return;
    ctx.setTransform(ratio,0,0,ratio,0,0);
    ctx.fillStyle='#202824';ctx.fillRect(0,0,w,h);
    const mine=state.tanks[id], now=performance.now();
    const scale=lobby?Math.max(w/WIDTH,h/HEIGHT):Math.max(Math.min(w/WIDTH,h/HEIGHT),Math.min(w/440,h/455));
    const ease=Math.min(1,delta*8);
    x+=((mine?.x??WIDTH/2)-x)*ease;y+=((mine?.y??HEIGHT/2)-y)*ease;
    const left=scale*WIDTH>w?Math.max(w-scale*WIDTH,Math.min(0,w/2-x*scale)):(w-scale*WIDTH)/2;
    const top=scale*HEIGHT>h?Math.max(h-scale*HEIGHT,Math.min(0,h/2-y*scale)):(h-scale*HEIGHT)/2;
    const minX=-left/scale,maxX=(w-left)/scale,minY=-top/scale,maxY=(h-top)/scale;
    const inView=(item,padding)=>item.x>=minX-padding&&item.x<=maxX+padding&&item.y>=minY-padding&&item.y<=maxY+padding;
    ctx.save();ctx.translate(left,top);ctx.scale(scale,scale);
    ctx.drawImage(floor,0,0);
    if(round!==state.round||lobby){positions.clear();tracks.length=0;round=state.round;}
    const tanks=Object.values(state.tanks).filter(tank=>tank.hp>0&&inView(tank,55));
    for(const tank of tanks){
      const last=positions.get(tank.id);
      const distance=last?Math.hypot(last.x-tank.x,last.y-tank.y):0;
      if(!last||distance>6){
        positions.set(tank.id,{x:tank.x,y:tank.y});
        if(distance&&distance<30) tracks.push({x:tank.x,y:tank.y,a:tank.h??tank.a,time:now});
      }
    }
    while(tracks.length&&(tracks.length>markLimit||now-tracks[0].time>4300))tracks.shift();
    for(const mark of tracks){
      if(!inView(mark,14)) continue;
      ctx.save();ctx.translate(mark.x,mark.y);ctx.rotate(mark.a);
      ctx.globalAlpha=.35*(1-(now-mark.time)/4300);ctx.fillStyle='#181e19';
      ctx.fillRect(-3,-13,6,3);ctx.fillRect(-3,10,6,3);ctx.restore();
    }
    for(const box of state.drops) if(inView(box,18)) drawBox(ctx,box);
    const flashes=new Map();
    for(const event of effects) if(event.type==='shot') flashes.set(event.owner,event);
    for(const tank of tanks) {
      const recent=flashes.get(tank.id);
      const recoil=recent?Math.max(0,1-(now-recent.born)/125)*4:0;
      drawTank(ctx,tank,id===tank.id,state,recoil);
    }
    for(const shot of state.shots) {
      if(!inView(shot,20)) continue;
      ctx.strokeStyle='#eea55685';ctx.lineWidth=4.5;ctx.beginPath();
      ctx.moveTo(shot.x-shot.vx*16,shot.y-shot.vy*16);ctx.lineTo(shot.x,shot.y);ctx.stroke();
      ellipse(ctx,shot.x,shot.y,3.6,3.6,'#fff2bd');
    }
    for(const event of effects) if(inView(event,95)) drawCombatEffect(ctx,event,now-event.born);
    ctx.restore();
    ctx.fillStyle=vignette;ctx.fillRect(0,0,w,h);
  };
}
