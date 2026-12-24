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

export function connectRoom(code,player,creating,callbacks) {
  const url=new URL('/ws',location.href);
  url.protocol=location.protocol==='https:'?'wss:':'ws:';
  let socket,timeout,retry;
  let closed=false,joined=false,ready=false,seq=0;
  const pending=new Map();
  function close(){
    closed=true;
    clearTimeout(timeout);
    clearTimeout(retry);
    socket?.close();
    for(const resolve of pending.values()) resolve(false);
  }
  const transport={
    close,
    async send(event,payload){
      if(!ready||closed||socket.readyState!==WebSocket.OPEN||socket.bufferedAmount>65536) return false;
      const number=++seq;
      try {socket.send(JSON.stringify({event,payload,seq:number}));}
      catch {return false;}
      if(event!=='message') return true;
      return new Promise(resolve=>{
        const timer=setTimeout(()=>pending.get(number)?.(false),4000);
        pending.set(number,ok=>{clearTimeout(timer);pending.delete(number);resolve(ok);});
      });
    }
  };
  return new Promise((resolve,reject)=>{
    function connect(){
      if(closed) return;
      socket=new WebSocket(url);
      timeout=setTimeout(()=>socket.close(),8000);
      socket.onopen=()=>socket.send(JSON.stringify({code,player,create:creating&&!joined}));
      socket.onmessage=({data})=>{
        if(closed) return;
        const packet=JSON.parse(data);
        if(packet.event==='error'){
          if(!joined){close();reject(new Error(packet.text));}
          return;
        }
        if(packet.event==='roster'){
          clearTimeout(timeout);
          const players=packet.players.map(member=>({
            ...member,name:member.name&&!containsProfanity(member.name)?member.name:'Танкист',
            settings:battleSettings(member.settings)
          }));
          callbacks.roster(players);
          ready=true;
          if(!joined){joined=true;resolve(transport);}
          else callbacks.status(true);
        } else if(packet.event==='ack') pending.get(packet.seq)?.(packet.ok);
        else callbacks.receive(packet.event,packet.payload);
      };
      socket.onclose=()=>{
        clearTimeout(timeout);
        ready=false;
        for(const done of pending.values()) done(false);
        if(closed) return;
        if(!joined){reject(new Error('Не удалось подключиться к игровому серверу.'));return;}
        callbacks.status(false);
        retry=setTimeout(connect,2500);
      };
    }
    connect();
  });
}
