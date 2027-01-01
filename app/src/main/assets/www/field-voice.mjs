export const fieldRate=12000;
export const seconds=9.6,overlap=3;
const power={sea:.0036,rain:.00355,hearth:.0031,terrace:.00335,lounge:.00285,breeze:.0031};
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
  // The old sine pings from droplets, glass and embers could sound like
  // a notification. Use only filtered air and short, diffuse transients.
  const scatter=(n,fn)=>{for(let i=0;i<n;i++)fn(rand()*seconds,spread(),.38+rand()*.62)};
  const room=(low,high)=>{
    for(const pos of [-.38,.38]){
      air(-10,30,low,high,.86,pos,.5);
      air(-5,21,low*1.6,high*1.65,.27,-pos,.48);
    }
  };
  if(field==='sea'){
    room(92,507);
    for(let i=0;i<3;i++){
      const time=i*3.48+rand()*.86-1.6,p=spread()*.78;
      air(time,5.25,85,492,1.95,p,.49);
      air(time+.82,3.54,342,1380,.62,-p,.39);
      for(let j=0;j<20;j++)air(time+1+rand()*2.2,.39+rand()*.57,510,1900,.15,spread());
    }
  }else if(field==='rain'){
    room(186,1190);
    // Fine drops against a window, further back than the pencil strokes.
    scatter(235,(t,p,a)=>air(t,.068+rand()*.138,510,1420+rand()*1000,.58*a,p,.21));
    scatter(11,(t,p,a)=>air(t,.86+rand(),290,1530,.38*a,p));
  }else if(field==='hearth'){
    room(83,396);
    scatter(17,(t,p,a)=>{
      air(t,.48+rand()*.58,134,552,.83*a,p,.4);
      for(let j=0;j<4;j++)air(t+rand()*.27,.045+rand()*.09,210,1110+rand()*720,.52*a,p,.19);
    });
  }else if(field==='terrace'){
    room(109,633);
    scatter(8,(t,p,a)=>{
      air(t,2.4,219,1000,.96*a,p,.47);
      for(let j=0;j<17;j++)air(t+rand()*1.64,.18+rand()*.28,530,2010,.23*a,p);
    });
  }else if(field==='lounge'){
    // Distant activity in a carpeted room. No clinks, no distinct syllables.
    room(96,508);
    scatter(16,(t,p,a)=>air(t,1.9+rand()*2.4,105+rand()*110,401+rand()*296,.9*a,p,.48));
    scatter(6,(t,p,a)=>air(t,1.1+rand(),313,1090,.23*a,p));
  }else{
    room(116,546);
    for(let j=0;j<3;j++){
      const t=j*3.1+rand()*.91-1.4;
      air(t,5.2,175,846,1.04,spread(),.56);
      air(t+1,3.2,640,1690,.27,spread(),.52);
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

