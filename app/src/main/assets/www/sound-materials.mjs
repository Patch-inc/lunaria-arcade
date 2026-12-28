// Quiet acoustic details under the recorded takes. Render once per variation,
// not on the audio thread. Short stereo reflections stay compatible with mono.
export const sampleRate = 24000;
export const variations = [0,1,2,3];
const lengths = {
  wood:.24, checker:.18, dice:.60, cushion:.23, tile:.22, bloom:.46,
  paper:.23, rub:.28, card:.19, spray:.54, swell:.78,
  chips:.28, key:.13, chime:.44,
  disc:.21, stroke:.19, porcelain:.22,
  baize:.23, oak:.24, vellum:.19, sleeve:.18, linen:.22, ivory:.23,
  felt:.17, packet:.26, riffle:.34, corner:.14,
  drop:.24, ripple:.52, foam:.48, reed:.35, bead:.21, graphite:.18
};
const tau = Math.PI * 2;

export function renderMaterial(kind, variation) {
  const count = Math.ceil(lengths[kind]*sampleRate);
  const direct = new Float32Array(count);
  let seed = 17381 + 7309 * variation;
  function random() {
    seed = (Math.imul(seed,1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  }
  // Resonance of a struck object, with a rounded rise and free decay.
  function ring(at, hz, level, decay, rise=.005) {
    const start = Math.round(at*sampleRate);
    const end = Math.min(count, start+Math.ceil((rise+decay*7)*sampleRate));
    const step = tau*hz/sampleRate;
    const fall = Math.exp(-1/(sampleRate*decay));
    let amplitude=level;
    for(let i=start; i<end; i++) {
      const t=i-start;
      const shape = Math.min(1,t/(sampleRate*rise));
      direct[i] += amplitude * shape * Math.sin(step*t);
      if(shape>=1)amplitude*=fall;
    }
  }
  // Band-limited friction with uneven pressure, for paper, felt and water.
  function brush(at, length, low, high, level, ripple=0) {
    const start = Math.round(at*sampleRate);
    const end = Math.min(count, start+Math.ceil(length*sampleRate));
    const a=1-Math.exp(-tau*low/sampleRate), b=1-Math.exp(-tau*high/sampleRate);
    let lo=0,hi=0;
    for(let i=start; i<end; i++){
      const n=random()*2-1;
      lo+=a*(n-lo);hi+=b*(n-hi);
      const t=(i-start)/(end-start);
      const pressure = ripple ? .76+.24*Math.cos(tau*ripple*t) : 1;
      direct[i]+=(hi-lo)*level*pressure*Math.sin(Math.PI*t)*(1-t);
    }
  }
  const pitch = .95 + variation*.033;
  const lag = .006*variation;
  function tap(at, hz, level, decay) {
    ring(at,hz*pitch,level,decay);
    ring(at,hz*pitch*2.39,level*.48,decay*.58,.004);
    brush(at,.048,350,2400,level*2.1);
  }
  switch(kind) {
    case 'baize':
      // A soft edge runs along the nap, then the pack settles into it.
      brush(0,.15,130,710,1.52,1.6+variation*.4);
      brush(.051+lag,.115,230,1240,.62,1.4);
      ring(.054+lag,152*pitch,.47,.03,.013);
      ring(.06+lag,281*pitch,.16,.017,.007);
      break;
    case 'oak':
      // Damped wood with an inharmonic rim and a little low body.
      ring(.007,186*pitch,.65,.031,.009);
      ring(.009,392*pitch,.39,.025,.005);
      ring(.01,838*pitch,.121,.014,.006);
      brush(.004,.076,183,1280,1.17);
      brush(.051+lag,.092,155,902,.45);
      break;
    case 'vellum':
      // A thick printed card bends before its trailing edge touches down.
      brush(0,.12,240,1430,1.31,1.61);
      ring(.042+lag,301*pitch,.3,.022,.006);
      brush(.04+lag,.057,615,2750,.68);
      brush(.083+lag,.069,266,1350,.98);
      ring(.085+lag,197*pitch,.48,.015);
      break;
    case 'sleeve':
      brush(0,.123,449,2440,.74,2.4);
      brush(.043+lag,.045,855,3020,.51);
      ring(.048+lag,417*pitch,.37,.017);
      ring(.065+lag,641*pitch,.12,.011);
      brush(.076+lag,.064,280,1210,1.39);
      break;
    case 'linen':
      brush(0,.151,265,1510,1.41,6.45+variation*.62);
      brush(.039,.125,587,2670,.52,3.8);
      ring(.061+lag,222*pitch,.26,.025,.009);
      break;
    case 'ivory':
      tap(.005,380,.83,.03);
      ring(.008,827*pitch,.22,.025,.008);
      brush(.014+lag,.069,196,1140,1.42);
      ring(.034+lag,242*pitch,.45,.023);
      break;
    case 'felt':
      // Short fibre noise and soft low-mid resonance, still audible in mono.
      brush(0,.122,125,884,2.1,1.35+variation*.41);
      brush(.022+lag,.089,522,1840,.65);
      ring(.025,166*pitch,.15,.022,.012);
      break;
    case 'packet': {
      // A packet of cards lands on one corner before lying flat on the felt.
      const lay=.013+lag;
      const full=variation%2===0;
      brush(0,.057,390,2460,full ? .78 : 1.04);
      ring(lay,132*pitch,1,.031,.011);
      ring(lay+.002,228*pitch,full ? .91 : .58,.024,.009);
      ring(lay+.004,414*pitch,.39,.015,.007);
      brush(lay,.051,146,1530,full?1.88:2.41,1.28);
      for(let i=0;i<4;i++){
        const at=lay+.01+i*.011+random()*.009;
        brush(at,.027,430,2700,.83-i*.14);
      }
      if(variation===1||variation===3){
        const square=.109+lag;
        brush(square,.061,300,1880,.98);
        ring(square+.008,221*pitch,.28,.017);
      }
      break;
    }
    case 'riffle': {
      // Pressure bends a fan of cards and releases the edges in quick groups.
      const n=13+variation*3;
      for(let i=0;i<n;i++){
        const q=i/n, at=.005+q*(.196+lag*3)+random()*.006;
        const strength=(.2+.8*Math.sin(q*Math.PI))*(.55+random()*.6);
        brush(at,.036,510,2450+random()*850,strength);
        ring(at,325+q*164+random()*55,strength*.19,.007,.003);
      }
      brush(0,.277,185,900,.43,3);
      break;
    }
    case 'corner':
      // A single card springs free of the thumb.
      brush(0,.072,385,1760,1.5);
      ring(.012,272*pitch,.49,.013,.007);
      brush(.024+lag,.055,640,3150,.81);
      ring(.026+lag,555*pitch,.22,.011,.004);
      break;
    case 'drop':
      tap(0,291,.92,.026);
      brush(.026,.11,143,1250,.88,2);
      tap(.044+lag*1.6,194,.37,.025);
      break;
    case 'ripple':
      brush(0,.398,106,783,2.5,2.7+variation*.27);
      brush(.061,.441,437,2240,.62,4);
      for(let i=0;i<9;i++){
        const at=.051+random()*.33;
        brush(at,.089,690,2390,.62);
        ring(at,640+random()*600,.038,.011,.008);
      }
      break;
    case 'foam':
      brush(0,.399,97,521,2.2,2);
      brush(.028,.418,200,1060,.78,3+variation);
      for(let i=0;i<8;i++)brush(.04+random()*.30,.093,865,2600,.51,1.1);
      break;
    case 'reed':
      ring(0,523.25,.84,.062,.015+lag*.45);
      ring(.004,261.625,.4,.047,.021);
      ring(.014,1046.5,.1,.036,.012);
      brush(0,.07,181,810,.54);
      break;
    case 'bead':
      ring(.004,458*pitch,.87,.029,.008);
      ring(.021+lag,1142*pitch,.32,.021,.006);
      brush(0,.076,325,1547,1.39);
      break;
    case 'graphite':
      brush(0,.126,510,2080,1.12,3+variation*.74);
      brush(.052+lag,.093,797,3080,.47,1.8);
      ring(.018,337*pitch,.022,.025);
      break;
    case 'disc': {
      // The lip strikes the slot, then the lighter edge settles on the piece below.
      const gap=.027+lag*1.6;
      brush(0,.068,280,1490,1.9);
      tap(.008,317,1,.021);
      tap(gap,631,.40,.015);
      if(variation%2)tap(gap+.04,482,.21,.012);
      break;
    }
    case 'stroke':
      // A soft second stroke when the pen changes direction.
      brush(0,.118,390,1660,1.8,variation+2.3);
      brush(.051+lag,.111,740,2410,1.15,3.8);
      ring(.007,277*pitch,.14,.012);
      break;
    case 'porcelain':
      brush(0,.07,210,1100,1.6);
      ring(.007,347*pitch,1,.033,.011);
      ring(.016,911*pitch,.34,.024);
      tap(.045+lag,571,.25,.014);
      break;
    case 'wood':
      tap(0,248,1,.038);ring(.009,145,.49,.042,.013);break;
    case 'checker':
      tap(0,405,1,.022);tap(.022+lag,615,.24,.014);break;
    case 'dice':
      for(let i=0;i<6;i++)tap(.012+i*.088+random()*.058,345+random()*185,1-i*.11,.018);
      break;
    case 'cushion':
      tap(0,163,1,.032);brush(.01,.13,170,700,1.3);break;
    case 'tile':
      tap(0,523,1,.028);ring(.012,784,.35,.038);break;
    case 'bloom':
      ring(0,523.25,.78,.068,.018);
      ring(.056+lag,659.25,.68,.069,.021);
      ring(.126+lag,784,.51,.077,.022);break;
    case 'paper':
      brush(0,.13,390,2200,1,3.8+variation);
      brush(.08+lag,.11,540,2900,.76,4);break;
    case 'rub':
      brush(0,.14,90,850,1,5);
      brush(.095+lag,.15,155,1220,.8,4.4);break;
    case 'card':
      brush(0,.14,225,1640,2.1,2);ring(.056+lag,256*pitch,.18,.018,.009);break;
    case 'spray':
      brush(0,.29,160,1030,1.9);
      brush(.045,.47,730,3310,.58,5+variation);
      for(let i=0;i<8;i++)brush(.095+random()*.31,.041,700,2150,.4);
      break;
    case 'swell':
      brush(0,.63,55,375,3.3,3);
      brush(.214,.55,210,1490,.53,6+variation);break;
    case 'chips':
      tap(0,710,.8,.022);
      tap(.025+lag*2,570,1,.027);
      if(variation!==1)tap(.098+lag,682,.54,.018);
      if(variation>1)tap(.15+lag,423,.31,.022);
      brush(.013,.127,235,1300,.9,1.4);
      break;
    case 'key':
      tap(0,376,1,.016);ring(.007,191,.58,.02);break;
    case 'chime':
      ring(0,523.25,1,.092,.012+lag*.3);
      ring(.003,1046.5,.18,.05,.01);
      ring(.008+lag,1569.75,.061,.033,.011);break;
    default: throw new Error('Unknown acoustic texture');
  }
  // Two diffuse, unequal early reflections. Match energies without boosting peaks.
  const channels = [new Float32Array(count), new Float32Array(count)];
  let energy=0,peak=0;
  for(let side=0;side<2;side++) {
    const samples=channels[side];
    const near=side ? 239 : 151, far=side ? 481 : 611;
    for(let i=0;i<count;i++){
      const tail=Math.min(1,(count-1-i)/480);
      const value=tail*(direct[i] + (i>=near ? direct[i-near]*.15 : 0) + (i>=far ? direct[i-far]*.075 : 0));
      samples[i]=value;
      peak=Math.max(peak,Math.abs(value));energy+=value*value;
    }
  }
  const gain=Math.min(.25/peak,.045/Math.sqrt(energy/(count*2)));
  for(const samples of channels)for(let i=0;i<count;i++)samples[i]*=gain;
  return channels;
}
