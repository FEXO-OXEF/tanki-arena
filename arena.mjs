export const WIDTH = 960;
export const HEIGHT = 660;
export const RADIUS = 18;
export const walls = [
  [112,112,192,42], [390,80,54,112], [639,96,189,49],
  [79,245,65,161], [241,250,130,64], [428,232,105,194],
  [597,333,141,55], [817,239,64,178], [133,493,177,47],
  [354,487,58,98], [545,493,161,53], [756,516,91,47],
];
const spawn = [[69,65],[894,594],[891,68],[68,594],[490,74],[480,592],[701,239],[262,404],[76,195],[890,485],[888,173]];
const drops = [[185,203],[500,142],[757,196],[696,447],[465,481],[207,580],[864,465],[215,400]];
const idle = {x:0,y:0,fire:false};
const clamp = (n,min,max) => Math.min(max,Math.max(min,n));
const near = (a,b,r) => (a.x-b.x)**2+(a.y-b.y)**2 < r*r;
const angleTo = (a,b) => Math.atan2(b.y-a.y,b.x-a.x);
export const goal = mode => mode === 'versus' ? 5 : 10;

function blocked(x,y,r) {
  return x<r || y<r || x>WIDTH-r || y>HEIGHT-r ||
    walls.some(([left,top,w,h]) => (x-clamp(x,left,left+w))**2+(y-clamp(y,top,top+h))**2<r*r);
}

function resetTank(tank,index,time) {
  const [x,y] = spawn[index%spawn.length];
  Object.assign(tank,{x,y,a:x>WIDTH/2?Math.PI:0,hp:3,shootAt:time+.35,respawn:0,shield:time+1.6,speed:0,rapid:0});
}

export function newBattle(mode,round=1) {
  return {mode,round,time:0,nextDrop:60,drops:[],tanks:{},shots:[],blue:0,red:0,paused:false,phase:'waiting',winner:null};
}

export function syncPlayers(state,players) {
  const wanted = [...players.map(player=>({...player,bot:false})),...(state.mode==='coop' ? [
    {id:'bot-east',name:'Дозор',bot:true},{id:'bot-north',name:'Спарк',bot:true},{id:'bot-west',name:'Рубеж',bot:true}
  ] : [])];
  const expected = new Set(wanted.map(player=>player.id));
  for (const id of Object.keys(state.tanks)) if (!expected.has(id)) delete state.tanks[id];
  for (const [index,player] of wanted.entries()) {
    if (state.tanks[player.id]) continue;
    const assigned = new Set(Object.values(state.tanks).map(tank=>tank.slot));
    const slots = player.bot ? [1,2,3] : [0,4,5,6,7,8,9,10];
    const slot = slots.find(candidate=>!assigned.has(candidate))??index;
    const tank = {id:player.id,name:player.name,bot:player.bot,slot,kills:0};
    resetTank(tank,slot,state.time);
    state.tanks[player.id] = tank;
  }
  if (state.phase !== 'finished') {
    const phase = players.length >= (state.mode==='versus'?2:1) ? 'playing' : 'waiting';
    if (phase !== state.phase && phase==='waiting') {
      state.shots = [];
      state.paused = false;
    }
    state.phase = phase;
  }
}

function botInput(tank,tanks,time) {
  const target = tanks.filter(other=>!other.bot&&other.hp>0)
    .sort((a,b)=>Math.hypot(a.x-tank.x,a.y-tank.y)-Math.hypot(b.x-tank.x,b.y-tank.y))[0];
  if (!target) return idle;
  const aim = angleTo(tank,target);
  const distance = Math.hypot(target.x-tank.x,target.y-tank.y);
  const aligned = Math.abs(Math.atan2(Math.sin(tank.a-aim),Math.cos(tank.a-aim)))<.24;
  const turn = Math.sin(time*1.6+tank.slot*2)>.0 ? 1 : -1;
  const heading = [aim,aim+.8*turn,aim-.8*turn,aim+1.65*turn,aim-1.65*turn,aim+Math.PI]
    .find(a=>!blocked(tank.x+Math.cos(a)*25,tank.y+Math.sin(a)*25,RADIUS));
  if (distance<160 || heading===undefined) return {x:0,y:0,aim,fire:distance<425};
  return {x:Math.cos(heading)*.68,y:Math.sin(heading)*.68,aim,fire:aligned&&distance<415};
}

export function advance(state,inputs,delta,emit=()=>{}) {
  if(state.paused || state.phase!=='playing') return;
  const t = state.time += delta;
  if(t>=state.nextDrop) {
    state.drops = drops.map(([x,y],index)=>({x,y,kind:index%2?'rapid':'speed'}));
    state.nextDrop += 60;
  }
  const tanks = Object.values(state.tanks);
  for(const tank of tanks) {
    if(tank.hp<=0) {
      if(t>=tank.respawn) resetTank(tank,tank.slot,t);
      continue;
    }
    const input = tank.bot ? botInput(tank,tanks,t) : inputs[tank.id] ?? idle;
    const length = Math.hypot(input.x,input.y);
    if (Number.isFinite(input.aim)) tank.a=input.aim;
    else if(length>.06) tank.a=Math.atan2(input.y,input.x);
    const step = (tank.speed>t?254:166)*delta/Math.max(1,length);
    const x = tank.x+input.x*step;
    const y = tank.y+input.y*step;
    if(!blocked(x,tank.y,RADIUS)) tank.x=x;
    if(!blocked(tank.x,y,RADIUS)) tank.y=y;
    const pickup = state.drops.findIndex(box=>near(box,tank,28));
    if(pickup!==-1) {
      const [box] = state.drops.splice(pickup,1);
      tank[box.kind] = t+15;
    }
    if(input.fire && tank.shootAt<=t) {
      const vx=Math.cos(tank.a),vy=Math.sin(tank.a);
      tank.shootAt=t+(tank.bot ? 1.2 : tank.rapid>t ? .17 : .53);
      state.shots.push({x:tank.x+vx*22,y:tank.y+vy*22,vx,vy,end:t+1.4,owner:tank.id});
      emit({type:'shot',x:tank.x,y:tank.y,owner:tank.id});
    }
  }
  state.shots=state.shots.filter(shot=>{
    const owner=state.tanks[shot.owner];
    if(!owner || shot.end<t || state.phase==='finished') return false;
    shot.x+=shot.vx*520*delta;
    shot.y+=shot.vy*520*delta;
    if(blocked(shot.x,shot.y,4)) {
      emit({type:'hit',x:shot.x,y:shot.y,owner:owner.id});
      return false;
    }
    const target=tanks.find(tank=>tank.id!==owner.id&&tank.hp>0&&tank.shield<=t&&
      (state.mode==='versus'||tank.bot!==owner.bot)&&near(shot,tank,RADIUS+3));
    if(!target) return true;
    target.hp--;
    emit({type:'hit',x:shot.x,y:shot.y,owner:owner.id,target:target.id});
    if(!target.hp) {
      owner.kills++;
      target.respawn=t+2.6;
      if(owner.bot) state.red++;
      else if(state.mode==='coop') state.blue++;
      if(state.mode==='versus' ? owner.kills>=goal(state.mode) : state.blue>=goal(state.mode)||state.red>=8) {
        state.phase='finished';
        state.winner=state.mode==='versus'?owner.id:owner.bot?'bots':'team';
      }
    }
    return false;
  });
}
