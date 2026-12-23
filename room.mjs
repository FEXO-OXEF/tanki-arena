import {supabaseUrl,supabasePublishableKey} from './config.mjs';
import {battleSettings} from './arena.mjs?v=3';
import {containsProfanity} from './moderation.mjs?v=3';

export function parseRoomId(value) {
  let input=String(value??'').trim();
  if(/^https?:\/\//i.test(input)) {
    try {input=new URL(input).searchParams.get('room')??'';}
    catch {return '';}
  }
  const code=input.replace(/[\s-]/g,'').toUpperCase();
  return /^[0-9A-F]{16}$/.test(code)?code:'';
}

export function newRoomCode() {
  return Array.from(crypto.getRandomValues(new Uint8Array(8)),n=>n.toString(16).padStart(2,'0')).join('').toUpperCase();
}

export async function connectRoom(code,player,creating,callbacks) {
  if(!code||parseRoomId(code)!==code) throw new Error('Введи ID комнаты из 16 символов или ссылку приглашения.');
  if (!globalThis.supabase) throw new Error('Библиотека Supabase недоступна.');
  const api=globalThis.supabase.createClient(supabaseUrl,supabasePublishableKey,{
    auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false}
  });
  const channel=api.channel('tanki-v1-'+code,{
    config:{broadcast:{self:false,ack:true},presence:{key:player.id}}
  });
  let ready=false;
  let closed=false;
  let retryTimer;
  let emptyTimer;
  let roster=[];
  let rejectConnection;
  const close=async()=>{
    if(closed) return;
    closed=true;
    clearTimeout(retryTimer);
    clearTimeout(emptyTimer);
    try {await api.removeChannel(channel);}
    finally {api.realtime.disconnect();}
  };
  const transport={
    close,
    async send(event,payload){
      if(!ready||closed) return false;
      try {return await channel.send({type:'broadcast',event,payload})==='ok';}
      catch {return false;}
    }
  };
  const rosterFromPresence=()=>Object.entries(channel.presenceState()).flatMap(([id,entries])=>{
    const meta=entries[0];
    if(meta?.id!==id||!/^[a-f0-9-]{36}$/.test(id)||typeof meta.name!=='string'||!Number.isFinite(meta.joined)) return [];
    const name=meta.name.slice(0,20);
    return [{id,name:name&&!containsProfanity(name)?name:'Танкист',joined:meta.joined,creator:meta.creator===true,
      mode:meta.mode==='versus'?'versus':'coop',settings:battleSettings(meta.settings??{})}];
  }).sort((a,b)=>Number(b.creator)-Number(a.creator)||a.joined-b.joined||a.id.localeCompare(b.id));
  channel.on('presence',{event:'sync'},()=>{
    roster=rosterFromPresence();
    if(ready) callbacks.roster(roster.slice(0,8));
  });
  for(const event of ['state','input','message','effects']) {
    channel.on('broadcast',{event},({payload})=>{if(ready) callbacks.receive(event,payload);});
  }
  const start=new Promise((resolve,reject)=>{
    rejectConnection=reject;
    retryTimer=setTimeout(()=>reject(new Error('Supabase не ответил. Попробуй ещё раз.')),9000);
    channel.on('presence',{event:'sync'},()=>{
      if (ready||closed||!roster.some(member=>member.id===player.id)) return;
      if(!creating&&!roster.some(member=>member.id!==player.id)) {
        emptyTimer??=setTimeout(()=>reject(new Error('Комната по этому ID не найдена. Проверь ID и попроси друга оставить игру открытой.')),3200);
        return;
      }
      if(!roster.slice(0,8).some(member=>member.id===player.id)) {
        reject(new Error('Комната заполнена (8 игроков).'));
        return;
      }
      ready=true;
      clearTimeout(retryTimer);
      clearTimeout(emptyTimer);
      callbacks.roster(roster.slice(0,8));
      resolve(transport);
    });
  });
  channel.subscribe(async status=>{
    if(closed) return;
    if(status==='SUBSCRIBED') {
      if(await channel.track(player)!=='ok'&&!ready) rejectConnection(new Error('Не удалось войти в комнату Supabase.'));
      if(ready) callbacks.status(true);
    } else if(ready) {
      callbacks.status(false);
    } else if(status==='CHANNEL_ERROR'||status==='TIMED_OUT'||status==='CLOSED') {
      rejectConnection(new Error('Не удалось подключиться к Supabase.'));
    }
  });
  try {return await start;}
  catch(error) {await close();throw error;}
}
