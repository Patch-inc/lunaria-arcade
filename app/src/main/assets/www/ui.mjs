import { LANGUAGES } from './flags.mjs';

export const root = document.querySelector('#main');
export function read(key, fallback=null) {
  try { return localStorage.getItem('lunaria.'+key) ?? fallback; } catch { return fallback; }
}
export function save(key,value) { try { localStorage.setItem('lunaria.'+key,value); } catch {} }
const device = navigator.language.split('-')[0];
export let locale=read('lang', LANGUAGES.some(([c])=>c===device) ? device : 'it');
if (!LANGUAGES.some(([c])=>c===locale)) locale='it';
let strings={};
export async function initStrings() {
  const res=await fetch('./strings.json'); if(!res.ok) throw Error('languages');
  strings=await res.json(); applyDirection();
}
function applyDirection(){
  document.documentElement.lang=locale;
  document.documentElement.dir=locale==='ar'?'rtl':'ltr';
  globalThis.LunariaLanguage?.postMessage(locale);
}
export function setLanguage(code){ if(!strings[code])return; locale=code;save('lang',code);applyDirection(); }
export function t(key,params={}) {
  return (strings[locale]?.[key]??strings.it?.[key]??key).replace(/\{(\w+)\}/g,(_,k)=>String(params[k]??''));
}
export function safe(x){return String(x).replaceAll('&','&amp;').replaceAll('"','&quot;').replaceAll('<','&lt;').replaceAll('>','&gt;');}
const paths={
 music:'<path d="M9 18V6l12-3v12M9 10l12-3"/><g fill="currentColor"><ellipse cx="6" cy="18" rx="3" ry="2.5"/><ellipse cx="18" cy="15" rx="3" ry="2.5"/></g>',
 musicStop:'<rect x="6" y="6" width="12" height="12" rx="2.5" fill="currentColor" stroke="none"/>',
 mixer:'<path d="M3 6h2m5 0h11M3 12h10m5 0h3M3 18h4m5 0h9"/><circle cx="7.5" cy="6" r="2.35"/><circle cx="15.5" cy="12" r="2.35"/><circle cx="9.5" cy="18" r="2.35"/>',
 scores:'<path d="M5 19v-7m7 7V4m7 15V9" stroke-width="3"/>',
 fleet:'<path d="M2 14h20l-4 5H6Zm4 0V9h11l2 5M9 9V5h5v4M3 21c2-1 3 1 5 0s3 1 5 0 3 1 5 0 3 1 4 0"/>',
 prisma:'<rect x="2.5" y="5" width="5" height="5" rx="1.2"/><rect x="9.5" y="5" width="5" height="5" rx="1.2"/><rect x="16.5" y="5" width="5" height="5" rx="1.2"/><rect x="9.5" y="12" width="5" height="5" rx="1.2"/>',
 restart:'<path d="M4 10a8 8 0 1 1 1.4 7M4 4v6h6"/>',
 home:'<circle cx="12" cy="6" r="3"/><circle cx="6" cy="15" r="3"/><circle cx="18" cy="15" r="3"/>',
 word:'<rect x="3" y="3" width="18" height="18" rx="5"/><path d="m8 16 3.9-9 4.1 9m-6.4-3h4.9"/>',
 pool:'<circle cx="12" cy="12" r="9"/><ellipse cx="12" cy="9" rx="2.2" ry="1.8"/><ellipse cx="12" cy="13.5" rx="2.8" ry="2.5"/>',
 settings:'<path d="M10.3 2.7h3.4l.6 2.3 1.3.5 2-1.2 2.5 2.5-1.2 2 .5 1.3 2.3.6v3.4l-2.3.6-.5 1.3 1.2 2-2.5 2.5-2-1.2-1.3.5-.6 2.3h-3.4l-.6-2.3-1.3-.5-2 1.2-2.5-2.5 1.2-2-.5-1.3-2.3-.6v-3.4l2.3-.6.5-1.3-1.2-2 2.5-2.5 2 1.2 1.3-.5z"/><circle cx="12" cy="12" r="3.1"/>',
 fullscreen:'<path d="M8 3H3v5m13-5h5v5M3 16v5h5m8 0h5v-5"/>',
 globe:'<circle cx="12" cy="12" r="9"/><ellipse cx="12" cy="12" rx="4" ry="9"/><path d="M3 12h18"/>',
 down:'<path d="m7 10 5 5 5-5"/>', next:'<path d="m9 5 7 7-7 7"/>',back:'<path d="m14 5-7 7 7 7"/>',
 arrow:'<path d="M5 12h14m-6-6 6 6-6 6"/>',play:'<path d="m8 5 11 7-11 7Z" fill="currentColor" stroke="none"/>',
 close:'<path d="m6 6 12 12M18 6 6 18"/>',minus:'<path d="M5 12h14"/>',plus:'<path d="M5 12h14M12 5v14"/>',
 center:'<circle cx="12" cy="12" r="5"/><path d="M12 2v4m0 12v4M2 12h4m12 0h4"/>',
 stars:'<path d="m10.5 2 1.8 5.7 5.7 1.8-5.7 1.8-1.8 5.7-1.8-5.7L3 9.5l5.7-1.8ZM18 14l.9 3.1L22 18l-3.1.9L18 22l-.9-3.1L14 18l3.1-.9Z"/>',
 hand:'<path d="M8 11V6a1.5 1.5 0 1 1 3 0v4-6a1.5 1.5 0 1 1 3 0v6-4a1.5 1.5 0 0 1 3 0v5-2a1.5 1.5 0 0 1 3 0v6c0 5-3 7-7 7-3 0-5-2-7-5l-3-4a1.5 1.5 0 0 1 2-2l3 2Z"/>',
 day:'<circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M19 5l-1.5 1.5m-11 11L5 19"/>',
 night:'<path d="M19.8 15.2A8.4 8.4 0 0 1 8.8 4.3a8.9 8.9 0 1 0 11 10.9Z"/>',
 auto:'<circle cx="12" cy="12" r="9"/><path d="M12 3a9 9 0 0 1 0 18Z" fill="currentColor" stroke="none"/>',
 check:'<path d="m4 12 5 5 11-11"/>',calendar:'<rect x="3" y="5" width="18" height="16" rx="3"/><path d="M7 3v4m10-4v4M3 11h18"/>',
 people:'<circle cx="10" cy="8" r="3"/><path d="M3 20v-2a7 7 0 0 1 14 0v2m1-15a3 3 0 0 1 0 6m1 3a5 5 0 0 1 3 5"/>',
 erase:'<path d="M9 5h12v14H9l-7-7Zm3 4 6 6m0-6-6 6"/>', enter:'<path d="M20 5v9H5m5-5-5 5 5 5"/>',
 info:'<circle cx="12" cy="12" r="9"/><path d="M12 11v6m0-10v.2"/>',volume:'<path d="m3 10 4 0 5-4v12l-5-4H3zm13-2a6 6 0 0 1 0 8"/>',
 wifi:'<path d="M2 7a16 16 0 0 1 20 0M5 11a11 11 0 0 1 14 0m-11 4a6 6 0 0 1 8 0"/><circle cx="12" cy="19" r="1"/>',
 download:'<path d="M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5"/>',shuffle:'<path d="M3 6h3c4 0 7 12 12 12h3m-3-3 3 3-3 3M3 18h3c2 0 3-2 5-5m2-4c2-3 3-3 5-3h3m-3-3 3 3-3 3"/>'
};
export function icon(k,size=22){return '<svg aria-hidden="true" focusable="false" width="'+size+'" height="'+size+'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round">'+(paths[k]??'')+'</svg>';}
export function button(label,code,attrs='',classes='iconbutton'){return '<button type="button" class="'+classes+'" '+attrs+' aria-label="'+safe(label)+'" title="'+safe(label)+'">'+icon(code)+'</button>';}
export function optionButtons(items,current,attr){return '<div class="segments">'+items.map(([value,label])=>'<button type="button" '+attr+'="'+safe(value)+'" aria-pressed="'+String(String(current)===String(value))+'">'+safe(label)+'</button>').join('')+'</div>';}
export const dialog=document.querySelector('#sheet');
dialog.addEventListener('click',e=>{if(e.target===dialog)dialog.close();});
export function openSheet(title,html){ const c=document.querySelector('#sheet-content');c.innerHTML='<div class="sheethead"><h2 id="sheet-title">'+safe(title)+'</h2>'+button(t('close'),'close','data-dismiss')+'</div>'+html;dialog.setAttribute('aria-labelledby','sheet-title');c.querySelector('[data-dismiss]').onclick=()=>dialog.close();if(!dialog.open)dialog.showModal();dialog.scrollTop=0;return c;}
export function say(msg){document.querySelector('#announcer').textContent=msg;}
export function theme(mode=read('theme','auto')) {if(!['auto','day','night'].includes(mode))mode='auto';const h=new Date().getHours(),value=mode==='auto'?(h>=7&&h<16?'day':'night'):mode;document.documentElement.dataset.theme=value;document.querySelector('meta[name="theme-color"]').content=value==='day'?'#b8cee7':'#0d263b';return mode;}

export function quickGuide(key) {
  return '<aside class="quick-guide" aria-label="'+safe(t('howQuick'))+'"><strong>'+
    safe(t('howQuick'))+'</strong><span>'+safe(t(key))+'</span></aside>';
}
