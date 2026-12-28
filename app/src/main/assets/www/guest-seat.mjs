import {localBackup} from './local-backup.mjs';

// A room-scoped nonce lets the relay recognise the same browser profile if a
// guest reopens the link in a new tab or Android recreates its guest WebView.
export function guestNonce(key,backup=null) {
  let value;
  for (const storage of ['sessionStorage','localStorage']) {
    try {value=globalThis[storage].getItem(key);}catch{}
    if(value) break;
  }
  if(!value && typeof backup==='string' && /^[a-f0-9]{32}$/.test(backup))value=backup;
  if(!value)value=Array.from(crypto.getRandomValues(new Uint8Array(16)),b=>b.toString(16).padStart(2,'0')).join('');
  for (const storage of ['sessionStorage','localStorage']) {
    try {globalThis[storage].setItem(key,value);}catch{}
  }
  return value;
}
export async function savedGuestNonce(key) {
  const backup=await localBackup(key);
  const nonce=guestNonce(key,backup);
  if(nonce!==backup)await localBackup(key,nonce);
  return nonce;
}
export function forgetGuest(key) {
  if(key.startsWith('lunaria.card.join.'))localBackup(key,null);
  for (const storage of ['sessionStorage','localStorage']) {
    try {globalThis[storage].removeItem(key);}catch{}
  }
}
