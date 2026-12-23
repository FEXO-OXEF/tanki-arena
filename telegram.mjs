let gameplayActive=false;
let applied;

function syncSwipeMode() {
  const webApp=window.Telegram?.WebApp;
  if(!webApp?.isVersionAtLeast?.('7.7')||typeof webApp.disableVerticalSwipes!=='function'||applied===gameplayActive) return;
  applied=gameplayActive;
  if(gameplayActive) webApp.disableVerticalSwipes();
  else webApp.enableVerticalSwipes();
}

export function setTelegramGameplay(active) {
  gameplayActive=active;
  syncSwipeMode();
}

const launchKeys=[location.hash,location.search].some(part=>/[#?&]tgWebApp(?:Data|Version|Platform)=/.test(part));
if(launchKeys&&!window.Telegram?.WebApp) {
  const bridge=document.createElement('script');
  bridge.src='https://telegram.org/js/telegram-web-app.js';
  bridge.addEventListener('load',syncSwipeMode,{once:true});
  document.head.append(bridge);
}
