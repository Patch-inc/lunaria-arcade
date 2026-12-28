export const fieldRate=12000;
export const seconds=7.6,overlap=1.35;
const power={sea:.0059,rain:.0045,hearth:.0042,terrace:.0044,lounge:.0039,breeze:.0044};
export function renderField(field,seed){
  if(!Object.hasOwn(power,field))throw Error('Unknown field');
  const n=Math.floor(seconds*fieldRate),left=new Float32Array(n),right=new Float32Array(n);
  const rand=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
  const spread=()=>rand()*1.14-.57;
  const smooth=x=>x*x*(3-2*x);
  // A noisy, non-tonal component with soft edges. Two low-pass poles
  // keep fine textures from turning into hiss on a small speaker.
  function air(at,duration,lo,hi,level,pan,attack=.35){
    const from=Math.round(at*fieldRate),end=Math.min(n,Math.round((at+duration)*fieldRate));
    const a=1-Math.exp(-6.283*lo/fieldRate),b=1-Math.exp(-6.283*hi/fieldRate);
    const step=1/(duration*fieldRate);
    const l=level*(1-pan),r=level*(1+pan);
    let bass=0,body=0,soft=0,state=seed|0;
    for(let i=Math.max(0,from);i<end;i++){
      state=(Math.imul(state,1664525)+1013904223)|0;
      const noise=state/2147483648;
      bass+=a*(noise-bass);body+=b*(noise-body);soft+=b*(body-bass-soft);
      const t=(i-from)*step;
      const v=soft*smooth(t<attack?t/attack:(1-t)/(1-attack));
      left[i]+=v*l;right[i]+=v*r;
    }
    seed=state;
  }
  // Very short resonances under droplets, embers or glasses in another room.
  function grain(at,hz,duration,volume,pan){
    const phase=2*Math.PI*hz/fieldRate;
    const from=Math.round(at*fieldRate),count=Math.round(duration*fieldRate);
    for(let i=0;i<count&&i+from<n;i++){
      const t=i/count;
      const v=volume*Math.sin(i*phase)*smooth(Math.min(1,t*9))*(1-t)**3;
      left[from+i]+=v*(1-pan);right[from+i]+=v*(1+pan);
    }
  }
  const scatter=(n,fn)=>{for(let i=0;i<n;i++)fn(rand()*seconds,spread(),.38+rand()*.62)};
  const room=(low,high)=>{for(const pos of [-.42,.42])air(-8,24,low,high,.8,pos,.5)};
  if(field==='sea'){
    room(82,450);
    for(let i=0;i<3;i++){
      const time=i*2.7+rand()*.9-1.6,p=spread();
      air(time,4.2,68,470,2.4,p,.45);
      air(time+.74,2.76,415,1870,.75,-p,.3);
      for(let j=0;j<20;j++)air(time+1+rand()*1.85,.29+rand()*.44,510,1900,.24,spread());
    }
  }else if(field==='rain'){
    room(220,1470);
    scatter(152,(t,p,a)=>{
      air(t,.071+rand()*.084,680,2510,.76*a,p,.14);
      if(a>.89)grain(t,590+rand()*670,.053,.27,p);
    });
    scatter(6,(t,p,a)=>air(t,.65+rand(),325,1680,.43*a,p));
  }else if(field==='hearth'){
    room(69,320);
    scatter(17,(t,p,a)=>{
      air(t,.25+rand()*.31,112,610,a,p);
      for(let j=0;j<3;j++){
        const time=t+rand()*.21;
        air(time,.035+rand()*.054,285,2070,.74*a,p,.13);
        grain(time,350+rand()*670,.042,.16*a,p);
      }
    });
  }else if(field==='terrace'){
    room(109,633);
    // Foliage first moves as a single mass, then the individual leaves settle.
    scatter(7,(t,p,a)=>{
      air(t,1.87,219,1000,a,p);
      for(let j=0;j<17;j++)air(t+rand()*1.26,.15+rand()*.21,620,2590,.24*a,p);
    });
  }else if(field==='lounge'){
    room(95,447);
    scatter(33,(t,p,a)=>air(t,.35+rand()*.9,139+rand()*123,420+rand()*350,a,p));
    scatter(3,(t,p,a)=>{
      air(t,.51,178,1420,.31*a,p);
      grain(t+.08,845+rand()*260,.16,.12*a,p);
      grain(t+.11,1480+rand()*360,.115,.06*a,p);
    });
  }else{
    room(114,650);
    for(let j=0;j<3;j++){
      const t=j*2.3+rand()*.81-1.2;
      air(t,3.8,218,1010,1.24,spread(),.56);
      air(t+1,2.6,820,2230,.32,spread(),.57);
    }
  }
  let sum=0,peak=0;
  for(let i=0;i<n;i++){
    const a=left[i],b=right[i];
    sum+=a*a+b*b;
    peak=Math.max(peak,Math.abs(a),Math.abs(b));
  }
  const gain=Math.min(power[field]/Math.sqrt(sum/(n*2)),.039/peak);
  const fade=overlap*fieldRate;
  for(let i=0;i<n;i++){
    const edge=Math.min(i,n-1-i);
    const g=edge<fade?gain*Math.sin(edge/fade*Math.PI*.5):gain;
    left[i]*=g;right[i]*=g;
  }
  return [left,right];
}

