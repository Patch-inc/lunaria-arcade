const LANGUAGES=[['it','🇮🇹','Italiano'],['en','🇬🇧','English'],['de','🇩🇪','Deutsch'],['fr','🇫🇷','Français'],['es','🇪🇸','Español'],['cs','🇨🇿','Čeština'],['uk','🇺🇦','Українська'],['ru','🇷🇺','Русский'],['pl','🇵🇱','Polski'],['ro','🇷🇴','Română'],['sv','🇸🇪','Svenska'],['fi','🇫🇮','Suomi'],['zh','🇨🇳','中文'],['ja','🇯🇵','日本語'],['pt','🇵🇹','Português'],['ko','🇰🇷','한국어'],['ar','🇦🇪','العربية'],['hi','🇮🇳','हिन्दी']];
// Inline flags also render on Windows, where regional-indicator emoji may show letters.
function flagMarkup(code){
 const rect=(x,y,w,h,c)=>`<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${c}"/>`;
 const bands=(colors,vertical=false)=>colors.map((c,i)=>vertical?rect(i*30/colors.length,0,30/colors.length,20,c):rect(0,i*20/colors.length,30,20/colors.length,c)).join('');
 const circle=(x,y,r,c)=>`<circle cx="${x}" cy="${y}" r="${r}" fill="${c}"/>`;
 const star=(x,y,r,c,rotation=-90)=>{const pts=Array.from({length:10},(_,i)=>{const a=(rotation+i*36)*Math.PI/180,rr=i%2?r*.382:r;return(x+Math.cos(a)*rr)+','+(y+Math.sin(a)*rr);}).join(' ');return `<polygon points="${pts}" fill="${c}"/>`;};
 let body='';
 if(code==='it')body=bands(['#009246','#fff','#ce2b37'],true);
 if(code==='fr')body=bands(['#002395','#fff','#ed2939'],true);
 if(code==='ro')body=bands(['#002b7f','#fcd116','#ce1126'],true);
 if(code==='de')body=bands(['#171717','#d00','#ffce00']);
 if(code==='ru')body=bands(['#fff','#0039a6','#d52b1e']);
 if(code==='uk')body=bands(['#0057b7','#ffd700']);
 if(code==='pl')body=bands(['#fff','#dc143c']);
 if(code==='cs')body=bands(['#fff','#d7141a'])+'<path d="M0 0L15 10L0 20Z" fill="#11457e"/>';
 if(code==='es')body=rect(0,0,30,20,'#aa151b')+rect(0,5,30,10,'#f1bf00')+'<path d="M8 8h4v5q-2 3-4 0Z" fill="#a51622"/>'+rect(8,7,4,1,'#8c6317');
 if(code==='en')body=rect(0,0,30,20,'#012169')+'<path d="M0 0L30 20M30 0L0 20" stroke="#fff" stroke-width="5"/><path d="M0 0L30 20M30 0L0 20" stroke="#c8102e" stroke-width="2"/>'+rect(0,7,30,6,'#fff')+rect(11,0,8,20,'#fff')+rect(0,8,30,4,'#c8102e')+rect(13,0,4,20,'#c8102e');
 if(code==='sv'||code==='fi'){const bg=code==='sv'?'#006aa7':'#fff',fg=code==='sv'?'#fecc00':'#003580';body=rect(0,0,30,20,bg)+rect(0,8,30,4,fg)+rect(8,0,4,20,fg);}
 if(code==='ja')body=rect(0,0,30,20,'#fff')+circle(15,10,6,'#bc002d');
 if(code==='zh')body=rect(0,0,30,20,'#de2910')+star(6,6,3,'#ffde00')+star(11,2,1,'#ffde00',-30)+star(13,5,1,'#ffde00',-20)+star(13,8,1,'#ffde00',-70)+star(11,11,1,'#ffde00',-110);
 if(code==='pt')body=rect(0,0,30,20,'#f00')+rect(0,0,12,20,'#060')+circle(12,10,4.4,'#ff0')+'<path d="M9 7h6v5q-3 4-6 0Z" fill="#fff" stroke="#c00" stroke-width="1.4"/>'+circle(12,10,1.2,'#036');
 if(code==='ar')body=bands(['#00732f','#fff','#000'])+rect(0,0,8,20,'#f00');
 if(code==='hi'){body=bands(['#ff9933','#fff','#138808'])+`<circle cx="15" cy="10" r="2.6" fill="none" stroke="#000080" stroke-width=".5"/>`;for(let i=0;i<24;i++){const a=i*Math.PI/12;body+=`<path d="M15 10L${15+2.6*Math.cos(a)} ${10+2.6*Math.sin(a)}" stroke="#000080" stroke-width=".16"/>`;}}
 if(code==='ko')body=rect(0,0,30,20,'#fff')+'<g transform="rotate(30 15 10)"><circle cx="15" cy="10" r="5" fill="#cd2e3a"/><path d="M10 10a5 5 0 0 0 10 0a2.5 2.5 0 0 0-5 0a2.5 2.5 0 0 1-5 0" fill="#0047a0"/></g><g stroke="#111" stroke-width="1.1"><path d="M3 6l3-3m-2 4l3-3m-2 4l3-3M22 15l3-3m-2 4l1.1-1.1m.8-.8L26 13m-2 4l3-3M3 14l1.2 1.2m.6.6L6 17m-2-4l3 3m-2-4l1.2 1.2m.6.6L8 15M22 5l1.1 1.1m.8.8L25 8m-2-4l1.1 1.1m.8.8L26 7m-2-4l1.1 1.1m.8.8L27 6"/></g>';
 return `<span class="flag" aria-hidden="true"><svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 30 20">${body}</svg></span>`;
}

export {LANGUAGES,flagMarkup};
