import {t,safe,openSheet,dialog} from './ui.mjs';

export function inviteURL(text) {
  try {
    const u=new URL(String(text).trim()), octets=u.hostname.split('.').map(Number);
    const [a,b]=octets;
    const local=octets.length===4 && octets.every(n=>Number.isInteger(n)&&n>=0&&n<=255) &&
      (a===10 || a===192&&b===168 || a===172&&b>=16&&b<=31 || a===169&&b===254);
    return local && u.protocol==='http:' && u.port && !u.username && !u.password && u.pathname==='/' && !u.search &&
      /^#(pool|poker|blackjack|backgammon|briscola|scopa|scopone|tressette|sette|battleship|chess|burraco|giri|canasta|mahjong|italianpoker|ramino|scala40|machiavelli|four|tris|megatris|cah|uno|lounge)\/join\/[A-Za-z0-9_-]{16,96}$/.test(u.hash) ? u.href : null;
  } catch {return null;}
}
export function enterInvite(text) {
  const url=inviteURL(text);
  if (!url) return false;
  if (globalThis.LunariaInvites) return globalThis.LunariaInvites.open(url);
  location.assign(url); return true;
}
export function pasteInvite() {
  const panel=openSheet(t('join'),'<p>'+safe(t('wifiLinkHelp'))+'</p><label class="text-label" for="lan-invite">'+safe(t('pasteInvite'))+
    '</label><textarea id="lan-invite" dir="ltr" spellcheck="false" rows="2"></textarea><p role="status"></p><button class="primary" data-enter>'+safe(t('join'))+'</button>');
  panel.querySelector('[data-enter]').onclick=()=>{if(enterInvite(panel.querySelector('textarea').value))dialog.close();
    else panel.querySelector('[role=status]').textContent=t('netError');};
}
export function shareInvite(text) {
  if(globalThis.LunariaInvites?.share && inviteURL(text)){globalThis.LunariaInvites.share(text);return Promise.resolve();}
  return navigator.share({text});
}
