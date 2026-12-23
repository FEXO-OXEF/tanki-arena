import {advance,battleSettings,botLevels,goal,newBattle,syncPlayers} from './arena.mjs?v=2';
import {renderer} from './view.mjs?v=2';
import {connectRoom,newRoomCode} from './room.mjs?v=2';
import {effect,playMusic,setSound,unlockSound} from './audio.mjs';
import {containsProfanity} from './moderation.mjs?v=2';

const $=id=>document.getElementById(id);
const canvas=$('arena');
const render=renderer(canvas);
const id=crypto.randomUUID?.()??'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g,c=>{
  const n=crypto.getRandomValues(new Uint8Array(1))[0]&15;
  return (c==='x'?n:(n&3)|8).toString(16);
});
const keys=new Set();
const neutral={x:0,y:0,fire:false};
const demo=newBattle('coop');
syncPlayers(demo,[{id:'demo',name:'Искра'}]);
const nameField=$('nickname');
const roomField=$('room-code');
const givenCode=new URLSearchParams(location.search).get('room');
roomField.value=/^[A-F0-9]{16}$/i.test(givenCode??'')?givenCode.toUpperCase():'';
try {nameField.value=localStorage.getItem('tanki-name')??'';} catch {}

let state=demo;
let displayed=demo;
let effects=[];
let outbox=[];
let peerInputs={};
let roster=[];
let transport;
let room='';
let phase='lobby';
let online=false;
let host='';
let synced=false;
let menuOpen=false;
let muted=true;
let touch={x:0,y:0};
let stickPointer=null;
let firePointer=null;
let lastChat=0;
let sendingChat=false;
let unread=0;
let resultPlayed=0;
let lastFrame=performance.now();
let lastNetwork=0;
let lastHud=0;
let simBudget=0;
let musicPlaying=false;
let renderedRoster='';

const hasControl=()=>phase==='battle'&&host===id;
const uiBlocked=()=>phase!=='battle'||menuOpen||$('chat').open||!synced||state.phase!=='playing'||state.paused;
const setVisible=(name,visible)=>{$(name).hidden=!visible;};
function connection(label) {
  const node=$('connection');
  node.replaceChildren(document.createElement('i'),document.createTextNode(label));
  node.title=label;
}

function showError(message) {
  $('lobby-error').textContent=message;
  setVisible('lobby-error',!!message);
}

function nickname() {
  const entered=nameField.value.trim().slice(0,20);
  const name=entered&&!containsProfanity(entered)?entered:'Танкист';
  try {localStorage.setItem('tanki-name',name);} catch {}
  return name;
}

function updateRoster() {
  const settings=battleSettings(state.settings);
  const showSettings=phase==='battle'&&synced&&state.mode==='coop';
  const fingerprint=JSON.stringify([showSettings,settings,roster.map(player=>[
    player.id,player.name,state.tanks[player.id]?.kills??0
  ])]);
  if(fingerprint===renderedRoster) return;
  renderedRoster=fingerprint;
  $('count').textContent=roster.length;
  $('players').replaceChildren(...roster.map(player=>{
    const item=document.createElement('li');
    const label=document.createElement('strong');
    label.textContent=player.name+(player.id===id?' (ты)':'');
    const score=document.createElement('span');
    score.className='muted';
    score.textContent=(state.tanks[player.id]?.kills??0)+' сб.';
    item.append(label,score);
    return item;
  }));
  if(!roster.length) {
    const empty=document.createElement('li');
    empty.className='muted';
    empty.textContent='Комната ещё не открыта';
    $('players').append(empty);
  }
  $('match-settings').textContent=botLevels[settings.difficulty].label+' · Врагов: '+settings.enemies;
  setVisible('match-settings',showSettings);
}

function updatePresence(next) {
  const formerHost=host;
  roster=next;
  host=next[0]?.id??'';
  if(host===id) {
    if(!synced) state=newBattle(next[0].mode,1,next[0].settings);
    synced=true;
    syncPlayers(state,roster);
    if(formerHost!==host) {
      state.paused=menuOpen&&state.phase==='playing';
      peerInputs={};
      simBudget=0;
    }
  }
  updateRoster();
}

function eventEffect(event) {
  effects.push({...event,born:performance.now()});
  const mine=state.tanks[id];
  if(mine&&Math.hypot(mine.x-event.x,mine.y-event.y)<(event.type==='hit'?330:265)) effect(event.type);
}

function receive(event,payload) {
  if (!payload || !roster.some(member=>member.id===payload.id)) return;
  if(event==='state'&&host!==id&&payload.id===host&&payload.state?.tanks&&Array.isArray(payload.state.shots)&&Array.isArray(payload.state.drops)) {
    if (payload.state.round!==state.round) displayed=payload.state;
    state=payload.state;
    synced=true;
    updateRoster();
  }
  if(event==='input'&&hasControl()&&payload.id!==id&&Number.isFinite(payload.x)&&Number.isFinite(payload.y)) {
    peerInputs[payload.id]={x:Math.min(1,Math.max(-1,payload.x)),y:Math.min(1,Math.max(-1,payload.y)),fire:payload.fire===true,seen:performance.now()};
  }
  if(event==='message'&&typeof payload.text==='string') pushMessage(payload.id,payload.text.slice(0,160));
  if(event==='effects'&&host!==id&&payload.id===host&&Array.isArray(payload.events)) {
    for (const item of payload.events.slice(0,35)) if(item&&['shot','hit'].includes(item.type)&&Number.isFinite(item.x)&&Number.isFinite(item.y)) eventEffect(item);
  }
}

async function enter(kind) {
  if(phase!=='lobby') return;
  unlockSound();
  showError('');
  const practice=kind==='practice';
  const creating=kind==='create';
  const code=creating?newRoomCode():roomField.value.trim().toUpperCase();
  if(!practice&&!/^[A-F0-9]{16}$/.test(code)) {
    showError('Введи код комнаты из 16 символов.');
    return;
  }
  const settings=battleSettings({difficulty:$('difficulty').value,enemies:$('enemies').value});
  const player={id,name:nickname(),mode:practice?'coop':$('mode').value,settings,joined:Date.now(),creator:creating};
  phase='joining';
  for(const button of ['create','join','practice']) $(button).disabled=true;
  try {
    if(practice) {
      roster=[player];host=id;synced=true;
      state=newBattle('coop',1,settings);
      syncPlayers(state,roster);
      connection('ТРЕНИРОВКА');
    } else {
      connection('ПОДКЛЮЧЕНИЕ');
      transport=await connectRoom(code,player,creating,{
        roster:updatePresence,receive,status:connected=>{
          connection(connected?'SUPABASE · В СЕТИ':'ВОССТАНАВЛИВАЕМ СВЯЗЬ');
          online=connected;
          updateChatAvailability();
        }
      });
      room=code;
      online=true;
      connection('SUPABASE · В СЕТИ');
    }
    phase='battle';
    document.activeElement?.blur();
    playMusic(practice);
    displayed=state;
    $('share-code').value=room;
    $('menu').disabled=false;
    setVisible('invite',!!room);
    setVisible('open-chat',!!room);
    setVisible('pause-chat',!!room);
    setVisible('lobby',false);
    updateChatAvailability();
    updateRoster();
    updateHud();
  } catch(error) {
    phase='lobby';room='';transport=undefined;roster=[];host='';synced=false;
    state=displayed=demo;
    connection('ТРЕНИРОВОЧНАЯ АРЕНА');
    showError(error.message);
    updateRoster();
  } finally {
    for(const button of ['create','join','practice']) $(button).disabled=false;
  }
}

function clearInput() {
  keys.clear();
  touch={x:0,y:0};
  stickPointer=firePointer=null;
  $('knob').style.transform='';
  $('fire').classList.remove('firing');
}

function leaveBattle() {
  void transport?.close();
  transport=undefined;
  phase='lobby';room='';online=false;host='';synced=false;
  menuOpen=false;resultPlayed=0;
  roster=[];effects=[];outbox=[];peerInputs={};unread=0;lastChat=0;sendingChat=false;
  state=displayed=demo;
  clearInput();
  connection('ТРЕНИРОВОЧНАЯ АРЕНА');
  $('chat').close();
  $('chat-input').value='';
  $('menu').disabled=true;
  updateChatAvailability();
  const empty=document.createElement('p');
  empty.className='muted';empty.textContent='Сообщения появятся здесь.';
  $('messages').replaceChildren(empty);
  updateRoster();
  updateHud();
  setVisible('invite',false);
  setVisible('copy-status',false);
  setVisible('unread',false);
  setVisible('open-chat',false);
  setVisible('pause-chat',false);
  setVisible('lobby',true);
}

function toggleMenu(open) {
  if(phase!=='battle') return;
  menuOpen=open;
  clearInput();
  if(hasControl()&&state.phase==='playing') {
    state.paused=open;
    transport?.send('state',{id,state});
  }
  transport?.send('input',{id,...neutral});
  updateHud();
}

function replay() {
  if(!hasControl()||state.phase!=='finished') return;
  state=newBattle(state.mode,state.round+1,state.settings);
  displayed=state;
  effects=[];outbox=[];peerInputs={};
  clearInput();
  syncPlayers(state,roster);
  updateHud();
}

function pushMessage(sender,text) {
  const player=roster.find(member=>member.id===sender);
  if(!player||!text.trim()||containsProfanity(text)) return;
  const log=$('messages');
  log.querySelector('.muted')?.remove();
  const line=document.createElement('p');
  const label=document.createElement('b');
  label.textContent=player.name+' · ';
  line.append(label,document.createTextNode(text));
  log.append(line);
  while(log.children.length>70) log.firstElementChild.remove();
  log.scrollTop=log.scrollHeight;
  if(!$('chat').open&&sender!==id){
    $('unread').textContent=String(++unread);setVisible('unread',true);
  }
}

function chatStatus(message) {
  $('chat-status').textContent=message;
  setVisible('chat-status',!!message);
}

function updateChatAvailability() {
  $('send').disabled=!room||!online||sendingChat;
  if($('chat').open) chatStatus(online?'':'Связь с комнатой потеряна. Подождите переподключения.');
}

function openChat() {
  if(!room||$('chat').open) return;
  clearInput();
  void transport?.send('input',{id,...neutral});
  $('chat').showModal();
  unread=0;
  setVisible('unread',false);
  updateChatAvailability();
  const log=$('messages');
  log.scrollTop=log.scrollHeight;
}

async function submitChat(event) {
  event.preventDefault();
  const channel=transport;
  const field=$('chat-input');
  const draft=field.value;
  const message=draft.trim().slice(0,160);
  if(!message||sendingChat) return;
  if(!room||!online||!channel) {
    chatStatus('Нет соединения с комнатой. Сообщение сохранено в поле.');
    return;
  }
  if(containsProfanity(message)) {
    chatStatus('Уберите нецензурные слова и попробуйте ещё раз.');
    return;
  }
  if(Date.now()-lastChat<600) {
    chatStatus('Подождите немного перед отправкой следующего сообщения.');
    return;
  }
  sendingChat=true;
  lastChat=Date.now();
  updateChatAvailability();
  const sent=await channel.send('message',{id,text:message});
  if(channel!==transport) return;
  sendingChat=false;
  updateChatAvailability();
  if(!sent) {
    chatStatus('Сообщение не отправилось. Попробуйте ещё раз.');
    return;
  }
  if(field.value===draft) field.value='';
  pushMessage(id,message);
}

function updateHud() {
  const battle=phase==='battle';
  const ready=battle&&synced;
  const mine=state.tanks[id];
  const seconds=Math.max(0,Math.ceil(state.nextDrop-state.time));
  $('clock').textContent=String(Math.floor(seconds/60)).padStart(2,'0')+':'+String(seconds%60).padStart(2,'0');
  const score=state.mode==='versus'
    ? [mine?.kills??0,goal(state.mode)] : [state.blue,state.red];
  $('score').textContent=score.map(n=>String(n).padStart(2,'0')).join(' : ');
  updateRoster();
  const waiting=battle&&(!ready||state.phase==='waiting'||(room&&!online));
  $('waiting').textContent=room&&!online?'Связь с комнатой потеряна':!ready?'Синхронизация боя':'Ожидание второго игрока';
  setVisible('waiting',waiting);
  setVisible('pause',battle&&(menuOpen||state.paused));
  $('pause-title').textContent=state.paused?'Пауза':'Меню';
  $('pause-note').textContent=state.paused&&!hasControl()?'Создатель комнаты продолжит бой.':menuOpen&&!hasControl()?'Бой продолжается. Управление приостановлено.':'';
  setVisible('resume',menuOpen&&(!state.paused||hasControl()));
  const finished=ready&&state.phase==='finished'&&!menuOpen;
  setVisible('result',finished);
  if(finished) {
    const won=state.winner===id||state.winner==='team';
    $('result-title').textContent=won?'Победа!':'Поражение';
    $('result-note').textContent=state.mode==='coop'?'Команда '+state.blue+' : '+state.red+' Боты':
      'Победитель — '+(state.tanks[state.winner]?.name??'танкист');
    setVisible('replay',hasControl());
    if(resultPlayed!==state.round){resultPlayed=state.round;effect(won?'win':'lose');}
  }
  setVisible('controls',ready&&state.phase==='playing'&&!menuOpen&&!state.paused&&!waiting);
  const boost=mine?[
    mine.speed>state.time?'Ход ×1,5':null,mine.rapid>state.time?'Огонь ×3':null,
    mine.hp<=0?'Возврат через '+Math.max(1,Math.ceil(mine.respawn-state.time))+' с':null
  ].filter(Boolean).join(' · '):'';
  $('boost').textContent=boost;
  setVisible('boost',!!boost&&!$('controls').hidden);
  const play=ready&&!waiting&&!state.paused&&state.phase==='playing';
  if(play!==musicPlaying){musicPlaying=play;playMusic(play);}
}

function input() {
  if(uiBlocked()||(room&&!online)) return neutral;
  const x=Number(keys.has('KeyD')||keys.has('ArrowRight'))-Number(keys.has('KeyA')||keys.has('ArrowLeft'));
  const y=Number(keys.has('KeyS')||keys.has('ArrowDown'))-Number(keys.has('KeyW')||keys.has('ArrowUp'));
  return {x:x||touch.x,y:y||touch.y,fire:firePointer!==null||keys.has('Space')};
}

function frame(now) {
  const dt=Math.min(.05,(now-lastFrame)/1000);
  lastFrame=now;
  if(phase==='battle') {
    const ownInput=input();
    if(hasControl()&&(!room||online)) {
      peerInputs[id]={...ownInput,seen:now};
      const currentInputs=Object.fromEntries(Object.entries(peerInputs).filter(([,value])=>now-value.seen<450));
      simBudget+=dt;
      while(simBudget>=1/60) {
        advance(state,currentInputs,1/60,item=>{eventEffect(item);if(transport)outbox.push(item);});
        simBudget-=1/60;
      }
    }
    if(transport&&online&&now-lastNetwork>=95) {
      lastNetwork=now;
      if(hasControl()) {
        transport.send('state',{id,state});
        if(outbox.length) transport.send('effects',{id,events:outbox.splice(0)});
      } else transport.send('input',{id,...ownInput});
    }
    if(!hasControl()&&synced) {
      const tanks={};
      for(const tank of Object.values(state.tanks)){
        const previous=displayed.tanks[tank.id];
        const blend=previous&&Math.hypot(previous.x-tank.x,previous.y-tank.y)<65?Math.min(1,dt*16):1;
        tanks[tank.id]={...tank,x:tank.x+(previous?previous.x-tank.x:0)*(1-blend),y:tank.y+(previous?previous.y-tank.y:0)*(1-blend)};
      }
      displayed={...state,tanks};
    } else displayed=state;
  }
  if(now-lastHud>=150) {updateHud();lastHud=now;}
  effects=effects.filter(event=>now-event.born<(event.destroyed?800:event.type==='shot'?155:330));
  render(displayed,id,effects,dt,phase!=='battle');
  requestAnimationFrame(frame);
}

function moveStick(event) {
  const bounds=$('stick').getBoundingClientRect();
  const radius=bounds.width*.34;
  const x=(event.clientX-bounds.left-bounds.width/2)/radius;
  const y=(event.clientY-bounds.top-bounds.height/2)/radius;
  const length=Math.max(1,Math.hypot(x,y));
  touch={x:x/length,y:y/length};
  $('knob').style.transform='translate('+touch.x*radius+'px,'+touch.y*radius+'px)';
}

$('stick').addEventListener('pointerdown',event=>{
  if(stickPointer!==null) return;
  event.preventDefault();
  stickPointer=event.pointerId;
  $('stick').setPointerCapture(event.pointerId);
  moveStick(event);
});
$('stick').addEventListener('pointermove',event=>{if(event.pointerId===stickPointer)moveStick(event);});
$('fire').addEventListener('pointerdown',event=>{
  if(firePointer!==null) return;
  event.preventDefault();
  firePointer=event.pointerId;
  $('fire').setPointerCapture(event.pointerId);
  $('fire').classList.add('firing');
});
for(const name of ['pointerup','pointercancel','lostpointercapture']){
  $('stick').addEventListener(name,event=>{
    if(event.pointerId!==stickPointer) return;
    stickPointer=null;touch={x:0,y:0};$('knob').style.transform='';
  });
  $('fire').addEventListener(name,event=>{
    if(event.pointerId!==firePointer) return;
    firePointer=null;$('fire').classList.remove('firing');
  });
}
window.addEventListener('keydown',event=>{
  if(!(event.target instanceof Element)||event.target.closest('input,select,textarea,button,summary')||phase!=='battle') return;
  if($('chat').open) return;
  if(event.code==='Enter'&&room&&!event.repeat){event.preventDefault();openChat();return;}
  if(event.code==='Escape'&&!event.repeat){toggleMenu(!menuOpen);return;}
  if(['KeyW','KeyA','KeyS','KeyD','ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Space'].includes(event.code)) {
    event.preventDefault();keys.add(event.code);
  }
});
window.addEventListener('keyup',event=>keys.delete(event.code));
window.addEventListener('blur',clearInput);
window.addEventListener('pagehide',()=>{void transport?.close();});
document.addEventListener('visibilitychange',()=>{if(document.hidden) clearInput();});
$('chat-input').addEventListener('focus',clearInput);
$('chat-input').addEventListener('input',()=>{if(online)chatStatus('');});
$('open-chat').addEventListener('click',openChat);
$('pause-chat').addEventListener('click',openChat);
$('close-chat').addEventListener('click',()=>$('chat').close());
$('chat').addEventListener('close',clearInput);
$('lobby-form').addEventListener('submit',event=>{event.preventDefault();void enter('join');});
$('create').addEventListener('click',()=>void enter('create'));
$('practice').addEventListener('click',()=>void enter('practice'));
$('menu').addEventListener('click',()=>toggleMenu(true));
$('resume').addEventListener('click',()=>toggleMenu(false));
$('leave').addEventListener('click',leaveBattle);
$('result-leave').addEventListener('click',leaveBattle);
$('replay').addEventListener('click',replay);
$('sound').addEventListener('click',()=>{
  muted=!muted;
  $('sound').setAttribute('aria-pressed',String(!muted));
  $('sound').textContent=muted?'Включить звук':'Выключить звук';
  setSound(!muted);playMusic(musicPlaying);
});
$('copy').addEventListener('click',async ()=>{
  const status=$('copy-status');
  try {
    const link=new URL(location.href);
    link.searchParams.set('room',room);
    await navigator.clipboard.writeText(link.href);
    status.textContent='Ссылка скопирована.';
  } catch {
    $('share-code').select();
    status.textContent='Код выделен для копирования.';
  }
  setVisible('copy-status',true);
});
$('chat-form').addEventListener('submit',submitChat);
requestAnimationFrame(frame);
