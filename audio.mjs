const music=new Audio('./audio/battle.mp3');
music.loop=true;
music.volume=.18;
const hit=new Audio('./audio/hit.mp3');
hit.volume=.45;
let enabled=false;
let context;

function tone(from,to,length,volume,start,kind='triangle') {
  const osc=context.createOscillator();
  const gain=context.createGain();
  osc.type=kind;
  osc.frequency.setValueAtTime(from,start);
  osc.frequency.exponentialRampToValueAtTime(to,start+length);
  gain.gain.setValueAtTime(volume,start);
  gain.gain.exponentialRampToValueAtTime(.001,start+length);
  osc.connect(gain);gain.connect(context.destination);
  osc.start(start);osc.stop(start+length);
}

export function unlockSound() {
  const AudioContext=window.AudioContext||window.webkitAudioContext;
  if(AudioContext) {
    context??=new AudioContext();
    void context.resume().catch(()=>{});
  }
}

export function setSound(on) {
  enabled=on;
  if(on) unlockSound();
  if(!on) hit.pause();
}

export function playMusic(play) {
  if(enabled&&play) {
    if(music.paused) void music.play().catch(()=>{});
  } else music.pause();
}

export function effect(name) {
  if(!enabled) return;
  if(name==='hit' && hit.readyState>=2) {
    hit.currentTime=0;
    void hit.play().catch(()=>{});
    return;
  }
  if(!context) return;
  const now=context.currentTime;
  if(name==='shot') tone(170,38,.14,.12,now,'sawtooth');
  else if(name==='hit') tone(620,107,.13,.09,now,'square');
  else {
    const notes=name==='win'?[392,494,587,784]:[440,349,294,220];
    notes.forEach((f,i)=>tone(f,f,.21,.08,now+i*.14));
  }
}
