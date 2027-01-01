// Optional real-browser test. Requires Playwright and Chromium (or CHROME_BIN).
// Run from the project directory with node tools/prisma-touch.cjs.
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const path=require('node:path');
const fs=require('node:fs');
const root=path.resolve(__dirname,'../app/src/main/assets/www');
const cases=[[320,568,2,'it'],[390,844,3,'it'],[412,915,2.625,'en'],[640,360,2,'cs'],[844,390,3,'ar'],[720,760,2,'it'],[1280,800,1,'en']];
const percentile=(v,p)=>v.slice().sort((a,b)=>a-b)[Math.min(v.length-1,Math.floor(v.length*p))];
async function openPrisma(browser,[width,height,dpr,lang]){
  const context=await browser.newContext({hasTouch:true,viewport:{width,height},deviceScaleFactor:dpr,
    locale:lang,serviceWorkers:'block',reducedMotion:width===320?'reduce':'no-preference'});
  const errors=[];
  await context.route('**/*',route=>{
    const url=new URL(route.request().url()),resource=path.resolve(root,'.'+(url.pathname==='/'?'/index.html':url.pathname));
    if(url.hostname!=='localhost'||!resource.startsWith(root+path.sep)||!fs.existsSync(resource))return route.abort();
    return route.fulfill({path:resource});
  });
  const page=await context.newPage();
  page.on('pageerror',err=>errors.push(err.message));
  await page.addInitScript(({lang,width})=>{
    localStorage.setItem('lunaria.prisma.mode','normal');
    localStorage.setItem('lunaria.lang',lang);
    localStorage.setItem('lunaria.theme',width===412||lang==='ar'?'day':'night');
    window.LunariaAndroid=true;
    window.moveCosts=[];
    let start;
    document.addEventListener('pointermove',()=>{start=performance.now()},true);
    document.addEventListener('pointermove',e=>{
      if(e.target.closest('.ps-slot')&&e.buttons===1)window.moveCosts.push(performance.now()-start);
    });
  },{lang,width});
  await page.goto('http://localhost/#prisma');
  await page.waitForSelector('.ps-grid');
  await page.evaluate(()=>document.fonts.ready);
  return {page,context,errors};
}
const sizes=[[320,568],[360,640],[390,844],[412,915],[720,900],[844,390],[1440,900],[640,360],[720,760],[393,760],[360,740],[600,980],[840,680],[1024,768],[512,360],[568,320],[738,939],[720,720],[672,800],[1280,720],[1440,820],[720,690],[689,650],[640,640],[480,640],[500,540],[540,540],[500,500],[640,710],[770,775],[960,660],[740,640],[810,740],[710,721],[720,740],[500,320]];
async function layouts(browser){
  const locales=Object.keys(JSON.parse(fs.readFileSync(path.join(root,'strings.json'),'utf8')));
  for(const lang of locales){
    const {page,context,errors}=await openPrisma(browser,[390,844,1,lang]);
    for(const [width,height] of sizes){
      await page.setViewportSize({width,height});
      const result=await page.evaluate(async()=>{
        await new Promise(resolve=>requestAnimationFrame(resolve));
        const grid=document.querySelector('.ps-grid').getBoundingClientRect();
        const tray=document.querySelector('.ps-tray').getBoundingClientRect();
        const head=document.querySelector('.ps-head');
        return Math.max(grid.bottom-innerHeight,tray.bottom-innerHeight,
          grid.right-innerWidth,tray.right-innerWidth,-grid.left,-tray.left,-grid.top,-tray.top,
          document.documentElement.scrollWidth-innerWidth,head.scrollWidth-head.clientWidth);
      });
      assert.ok(result<1,lang+' '+width+'×'+height+' overflow '+result);
    }
    assert.deepEqual(errors,[]);
    await context.close();
  }
  console.log(locales.length*sizes.length+' layout checks passed');
}
async function run(browser,profile){
  const [width,height,dpr,lang]=profile;
  const {page,context,errors}=await openPrisma(browser,profile);
  const shapes=await page.evaluate(async()=>[...(await import('./prisma-core.mjs')).SHAPES.values()]);
  const key='lunaria.prisma.round.normal';
  const client=await context.newCDPSession(page);
  const touch=(type,p)=>client.send('Input.dispatchTouchEvent',{type,touchPoints:p?[{x:p.x,y:p.y,id:1,radiusX:7,radiusY:7}]:[]});
  const begin=p=>touch('touchStart',p),move=p=>touch('touchMove',p),finish=()=>touch('touchEnd');
  const capture=async name=>{
    if(width===390&&process.env.PRISMA_CAPTURES)await page.screenshot({scale:'css',path:path.join(process.env.PRISMA_CAPTURES,name+'.png')});
  };
  async function load(id,blocked=[]){
    return page.evaluate(({id,blocked,key})=>{
      const state=JSON.parse(localStorage.getItem(key)),r=state.round;
      Object.assign(r,{moves:0,combo:0,score:0,lines:0,misses:0,board:Array(64).fill(0),
        hand:[{shape:id,color:3},{shape:'11',color:1},{shape:'1',color:4}]});
      for(const i of blocked)r.board[i]=6;
      const newValue=JSON.stringify(state);
      localStorage.setItem(key,newValue);window.dispatchEvent(new StorageEvent('storage',{key,newValue}));
      const rect=sel=>document.querySelector(sel).getBoundingClientRect();
      const {x,y,width,height}=rect('.ps-slot .ps-mini'),g=rect('.ps-grid'),tray=rect('.ps-tray');
      return {x:x+width/2,y:y+height/2,dx:g.width/8,dy:g.height/8,left:g.left,top:g.top,
        overflow:Math.max(g.bottom-innerHeight,tray.bottom-innerHeight,g.right-innerWidth,tray.right-innerWidth,-g.top,-g.left)};
    },{id,blocked,key});
  }
  const read=()=>page.evaluate(async key=>{
    await new Promise(resolve=>requestAnimationFrame(resolve));
    const ids=cls=>Array.from(document.querySelectorAll('.'+cls),e=>Number(e.dataset.i));
    const r=JSON.parse(localStorage.getItem(key)).round;
    const offsets=[...document.querySelectorAll('.ps-floating .ps-aligned .ps-stone')].map((e,i)=>{
      const cell=document.querySelectorAll('.ps-preview,.ps-invalid')[i];
      if(!cell)return Infinity;
      const a=e.getBoundingClientRect(),b=cell.getBoundingClientRect();
      return Math.hypot((a.left+a.right-b.left-b.right)/2,(a.top+a.bottom-b.top-b.bottom)/2);
    });
    return {placed:r.board.flatMap((c,i)=>c===3?[i]:[]),moves:r.moves,preview:ids('ps-preview'),invalid:ids('ps-invalid'),
      offset:Math.max(0,...offsets),visible:!document.querySelector('.ps-floating').hidden,lines:r.lines};
  },key);
  const aim=(g,s,x,y)=>({x:g.left+(x+s.w/2)*g.dx,y:g.top+(y+s.h)*g.dy+Math.min(44,Math.max(21,.86*g.dy))});
  let worst=0;
  for(const [k,s] of shapes.entries()){
    const g=await load(s.id);
    assert.ok(g.overflow<1,width+' bounds '+JSON.stringify(g));
    const x=k%4===0?0:k%4===1?8-s.w:2,y=k%4===1?0:k%4===0?8-s.h:2;
    const target=aim(g,s,x,y);
    const expected=s.cells.map(c=>(c.y+y)*8+c.x+x);
    await begin(g);
    // Always move away from the slot before aiming for its nearest edge.
    await move({x:g.left+4*g.dx,y:g.top+3*g.dy});
    await move(target);
    const ghost=await read();
    assert.deepEqual(ghost.preview,expected,width+' preview '+s.id+' '+JSON.stringify({g,target,ghost}));
    assert.equal(ghost.visible,true);assert.ok(ghost.offset<.2,JSON.stringify({width,id:s.id,ghost}));
    worst=Math.max(worst,ghost.offset);
    if(s.id==='001/111')await capture('prisma23-snap');
    await finish();
    const result=await read();
    assert.equal(result.moves,1);assert.deepEqual(result.placed,ghost.preview);assert.equal(result.visible,false);
  }
  const s=shapes.find(s=>s.id==='01/11');
  let g=await load(s.id);
  if(g.y>g.top+8*g.dy){
    await begin(g);await move({x:g.x+25,y:g.y-3});await finish();
    assert.equal((await read()).moves,0);
    await begin(g);await move(aim(g,s,2,2));await move(g);await finish();
    assert.equal((await read()).moves,0);
  }
  g=await load(s.id,[2*8+3]);
  await begin(g);await move(aim(g,s,2,2));
  assert.equal((await read()).invalid.length,s.cells.length);
  await capture('prisma23-blocked');
  await finish();assert.equal((await read()).moves,0);
  await begin(g);await move(aim(g,s,2,2));await move(aim(g,s,2.41,2));
  const snapped=await read();assert.deepEqual(snapped.preview,[20,27,28]);
  await finish();assert.deepEqual((await read()).placed,snapped.preview);
  g=await load(s.id);
  await begin(g);await move(aim(g,s,2,2));await touch('touchCancel');
  let r=await read();assert.ok(!r.moves&&!r.visible&&!r.preview.length);
  await begin(g);await move(aim(g,s,2,2));await move({x:g.left+4*g.dx,y:g.top-1.1*g.dy});await finish();
  r=await read();assert.ok(!r.moves&&!r.visible&&!r.preview.length);
  g=await load(s.id);
  await page.touchscreen.tap(g.x,g.y);
  await page.touchscreen.tap(g.left+3.5*g.dx,g.top+2.5*g.dy);
  r=await read();assert.deepEqual(r.placed,[19,26,27]);assert.equal(r.moves,1);
  // A raw up sample far away must not silently change the mouse ghost.
  g=await load(s.id);await page.mouse.move(g.x,g.y);await page.mouse.down();
  const mouse=x=>page.mouse.move(g.left+(x+1)*g.dx,g.top+3*g.dy);
  await mouse(2);await mouse(2.545);assert.deepEqual((await read()).preview,[19,26,27]);
  await mouse(2.70);assert.deepEqual((await read()).preview,[20,27,28]);
  await mouse(2.45);assert.deepEqual((await read()).preview,[20,27,28]);
  await client.send('Input.dispatchMouseEvent',{type:'mouseReleased',button:'left',x:g.left+g.dx,y:g.top+g.dy});
  assert.deepEqual((await read()).placed,[20,27,28]);
  g=await load(s.id);
  await page.mouse.move(g.x,g.y);await page.mouse.down();await mouse(3);
  await page.keyboard.press('Escape');await page.mouse.up();
  r=await read();assert.ok(!r.moves&&!r.visible&&!r.preview.length);
  g=await load(s.id);
  await page.locator('.ps-slot').first().focus();
  for(const key of ['Enter','ArrowRight','ArrowRight','ArrowRight','ArrowDown','ArrowDown'])await page.keyboard.press(key);
  assert.deepEqual((await read()).preview,[19,26,27]);
  await page.keyboard.press('Enter');assert.deepEqual((await read()).placed,[19,26,27]);
  g=await load(s.id);await begin(g);await move(aim(g,s,2,2));
  await page.setViewportSize({width:width-1,height});
  await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(resolve)));
  await finish();r=await read();assert.ok(!r.moves&&!r.visible&&!r.preview.length);
  await page.setViewportSize({width,height});
  await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(resolve)));
  g=await load('111',[24,25,26,30,31]);
  await begin(g);await move(aim(g,{w:3,h:1},3,3));
  await page.waitForSelector('.ps-line');assert.equal(await page.locator('.ps-line').count(),8);await capture('prisma23-line');
  await finish();r=await read();assert.equal(r.moves,1);assert.equal(r.lines,1);assert.deepEqual(r.placed,[]);
  const costs=await page.evaluate(()=>window.moveCosts);
  assert.deepEqual(errors,[]);
  await context.close();
  console.log(JSON.stringify({width,height,dpr,lang,shapes:shapes.length,worstPx:worst.toFixed(3),samples:costs.length,p95:percentile(costs,.95)}));
  return costs;
}
(async()=>{
  const browser=await chromium.launch({executablePath:process.env.CHROME_BIN||undefined,headless:true});
  try{
    if(process.argv.includes('--layouts'))return await layouts(browser);
    const costs=[];
    for(const c of cases)costs.push(...await run(browser,c));
    console.log(JSON.stringify({n:costs.length,median:percentile(costs,.5),p95:percentile(costs,.95),p99:percentile(costs,.99)}));
  }finally{await browser.close()}
})().catch(err=>{console.error(err);process.exitCode=1;});
