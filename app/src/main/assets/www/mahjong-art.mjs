// Mahjong tile ink, in a 90 × 120 frame. These marks use only paths so the
// printed set stays the same on WebViews without a CJK or emoji font.
const navy='#122f4a', blue='#164e81', red='#b51f32', green='#006345';
const jade='#158363', gold='#b98638', cream='#fff2cf', plum='#922748';
const fill=(color,d)=>`<path fill="${color}" d="${d}"/>`;
const pen=(color,width,d)=>`<path fill="none" stroke="${color}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round" d="${d}"/>`;
const dot=(color,x,y,r)=>`<circle cx="${x}" cy="${y}" r="${r}" fill="${color}"/>`;
const group=(transform,art)=>`<g transform="${transform}">${art}</g>`;

// Shape the rank as a bold index. Its double-ended rule also identifies the suit.
const index={
  1:'M1 6L10 0H17V23H23V29H1V23H9V8L4 11Z',
  2:'M1 7Q5-1 13 0C25 0 25 12 18 18L11 23H22V29H1V24L13 13C18 8 13 2 6 11Z',
  3:'M1 4C8-3 24-1 21 9Q21 12 17 14C28 19 21 33 6 29Q3 28 0 25L4 20C13 28 21 17 8 17V12C20 11 13 2 5 9Z',
  4:'M0 17L11 0H20V17H23V23H20V29H13V23H0ZM7 17H13V7Z',
  5:'M3 0H21V6H9L8 11C24 7 28 29 13 30Q5 31 0 25L4 20C14 29 21 14 9 16L2 17Z',
  6:'M21 3L17 8C13 4 8 6 8 13C14 7 23 12 22 20C22 34 1 34 1 18C0 1 12-4 21 3ZM8 20C8 25 15 26 15 20C15 15 8 15 8 20Z',
  7:'M1 0H22V5L11 29H3L15 6H1Z',
  8:'M5 14C-3 10 1 0 11 0C22 0 26 10 18 14C27 19 22 30 11 30C0 30-4 19 5 14ZM8 9C8 13 15 13 15 9C15 4 8 4 8 9ZM7 21C7 26 16 26 16 21C16 16 7 16 7 21Z',
  9:'M2 27L6 22C10 26 15 24 15 17C9 23 0 18 1 10C1-4 22-4 22 12C23 29 11 34 2 27ZM15 10C15 5 8 4 8 10C8 15 15 15 15 10Z',
  E:'M2 0H22V6H9V11H21V17H9V23H22V29H2Z',
  S:'M22 4L18 9C13 4 6 5 9 10C12 12 23 11 23 21C23 31 8 33 0 25L4 20C10 25 18 25 15 20C12 17 1 18 1 9C1 0 13-4 22 4Z',
  W:'M-5 0H2L5 17L9 0H14L18 17L21 0H28L22 29H15L11.5 13L8 29H1Z',
  N:'M0 0H7L17 17V0H24V29H17L7 12V29H0Z'
};
const mark=(rank,color,x=33.5,y=6)=>`<path fill-rule="evenodd" transform="translate(${x} ${y})" fill="${color}" d="${index[rank]}"/>`;
const heading=(rank,color)=>mark(rank,color)+fill(color,
  'M8 21L13 17L28 21L13 25ZM82 21L77 17L62 21L77 25Z');

// The nine writing forms and the common red wàn seal.
const numerals=[
  'M5 20L42 16L49 21L8 26Z',
  'M11 10L38 8M6 32L43 30',
  'M10 6L40 4M13 21L37 19M6 36L44 34',
  'M5 7L45 5L43 35L7 37ZM20 9Q21 23 12 27M30 8L30 21Q30 26 42 23',
  'M8 5L41 4M23 7L17 34M10 20L37 18L35 33M5 36L46 34',
  'M21 3L28 9M6 17L43 14M19 23L7 37M30 22L42 35',
  'M4 20L45 12M21 3L19 28Q18 37 31 36Q43 36 42 28',
  'M17 15Q14 29 4 35M27 6Q33 28 46 34',
  'M7 16L35 12L30 30Q29 36 37 36Q45 36 45 30M19 3Q21 27 6 37'
];
const wan=fill(red,'M9 49Q41 48 77 46L81 52L11 55ZM25 43L34 44L35 58L28 59ZM56 43L66 42L61 58L54 58Z')+
  pen(red,5.6,'M22 62L68 61L67 81L23 82ZM25 72L65 71M45 62V100M14 110L13 90L77 88L76 108L66 106M26 102L61 99M59 95L65 104');
function characters(i){
  return mark(i,navy,7,8)+group('translate(34 4) scale(1 .9)',i===1?fill(navy,numerals[0]):pen(navy,6.6,numerals[i-1]))+wan;
}

// Ink carved out of the round coins. Relative arc commands let all coins
// of one hue be painted as a single path, even on a full 144-tile layout.
function ring(x,y,r){
  const n=2*r;
  return `M${x-r} ${y}a${r} ${r} 0 1 0 ${n} 0a${r} ${r} 0 1 0 -${n} 0Z`;
}
function coins(centres,r,color){
  const cut=Math.round(.59*r),core=Math.round(.34*r);
  const design=centres.map(([x,y])=>ring(x,y,r)+ring(x,y,cut)+ring(x,y,core)).join('');
  return `<path fill-rule="evenodd" fill="${color}" d="${design}"/>`;
}
const pearl=()=>{
  const motif=Array.from({length:8},(_,i)=>group('rotate('+45*i+' 45 76)',
    fill(green,'M45 65C43 60 34 57 45 51C56 57 47 60 45 65Z')+dot(cream,45,57,1.8))).join('');
  return dot(blue,45,76,36)+dot(cream,45,76,31)+dot(red,45,76,29)+
    dot(cream,45,76,26.5)+motif+dot(gold,45,76,11.5)+dot(red,45,76,8.5)+dot(cream,45,76,3.8);
};
const pair=(y,x=25)=>[[x,y],[90-x,y]];
const triple=y=>[[20,y],[45,y],[70,y]];
function circles(i){
  switch(i){
    case 1:return pearl();
    case 2:return coins([[28,57]],18,green)+coins([[62,93]],18,blue);
    case 3:return coins([[23,54]],14,green)+coins([[45,76]],14,red)+coins([[67,98]],14,blue);
    case 4:return coins([[26,58],[64,94]],16,blue)+coins([[64,58],[26,94]],16,green);
    case 5:return coins([[23,54],[67,98]],13,blue)+coins([[67,54],[23,98]],13,green)+coins([[45,76]],14,red);
    case 6:return coins(pair(51,29),11,green)+coins([...pair(76,29),...pair(101,29)],11,red);
    case 7:return coins([[20,48],[45,55],[70,62]],10,green)+coins([...pair(80,29),...pair(102,29)],10,red);
    case 8:return coins([48,67,86,105].flatMap(y=>pair(y,30)),9,blue);
    case 9:return coins(triple(51),11,green)+coins(triple(76),11,red)+coins(triple(101),11,blue);
  }
}

// A little red-crowned sparrow leaning into a branch, the traditional one-bam.
const sparrow=()=>{
  return pen(gold,3.8,'M13 109Q39 97 76 100M39 102L46 90M52 99L55 91')+
    fill(green,'M68 100Q71 88 85 87Q81 98 68 100ZM74 100Q85 100 85 111Q77 109 74 100Z')+
    fill(navy,'M54 57Q42 35 64 37Q75 37 78 49L84 55L74 57Q74 87 49 95L33 84L8 107L12 87Z')+
    fill(red,'M67 39Q75 41 77 48L83 53L72 52Q64 48 53 49Q57 37 67 39Z')+
    dot(cream,65,46,3.8)+dot(navy,65,46,2.1)+
    fill(cream,'M59 53Q66 60 72 56Q69 86 48 91L33 77L34 64Z')+
    fill(gold,'M70 62Q68 83 48 90L38 78L61 59Z')+
    fill(green,'M60 57Q59 88 7 94L30 71L13 69Q45 50 60 57Z')+
    fill(jade,'M54 58Q44 72 24 74L31 71L20 69Q36 60 54 58Z')+
    fill(cream,'M47 64Q31 75 28 79Q42 75 47 64M51 67Q43 78 28 84Q47 82 51 67Z');
};
// Flared bamboo nodes and small transverse cuts at the centre.
function reeds(centres,width,length,color){
  const paths=centres.map(([x,y,tilt=0])=>{
    const transform=`translate(${x} ${y}) rotate(${tilt}) scale(${width/16} ${length/32})`;
    return `<path transform="${transform}" d="M-8-16H8L7-12L5-11L6-3L8 0L6 3L5 11L7 12L8 16H-8L-7 12L-5 11L-6 3L-8 0L-6-3L-5-11L-7-12ZM-5-1.6H5V1.6H-5Z"/>`;
  }).join('');
  return `<g fill="${color}" fill-rule="evenodd">${paths}</g>`;
}
function bamboos(i){
  switch(i){
    case 1:return sparrow();
    case 2:return reeds([[45,57],[45,95]],24,33,green);
    case 3:return reeds([[45,57]],22,33,blue)+reeds(pair(95,26),22,33,green);
    case 4:return reeds([[26,57],[64,95]],21,32,green)+reeds([[64,57],[26,95]],21,32,blue);
    case 5:return reeds([...pair(57,21),...pair(95,21)],19,31,green)+reeds([[45,76]],19,32,red);
    case 6:return reeds([...triple(57),...triple(95)],19,31,green);
    case 7:return reeds([[45,50]],17,22,red)+reeds([...triple(76),...triple(102)],17,22,green);
    case 8:return reeds([[16,57],[74,57],[16,95],[74,95]],15,30,green)+
      reeds([[37,57,-27],[53,57,27],[37,95,27],[53,95,-27]],13,32,blue);
    case 9:return reeds([50,76,102].flatMap(y=>pair(y,20)),17,22,green)+reeds([[45,50],[45,76],[45,102]],17,22,red);
  }
}

// East, South, West and North. The same cardinal initials appear on real
// indexed sets. The ideogram is drawn separately from the language of the app.
const winds=[
  'M12 52L77 49M45 42V111M22 61L67 60L66 82L23 83ZM26 72L65 71M41 83Q31 99 10 105M49 83Q64 100 80 103',
  'M17 52L74 49M44 41L42 61M16 109L15 63L75 61L74 109L64 106M32 66L37 74M56 65L52 74M29 79L61 78M45 80V108M26 92L64 91',
  'M10 48L79 46M34 50Q36 81 24 87M54 49L53 79Q53 85 70 82M15 66L75 64L74 104L16 106Z',
  'M10 66L32 62M33 48L32 107M10 98L31 85M54 47L53 97Q53 108 73 104Q79 103 79 90M55 76L76 59'
];
function wind(i){return heading('ESWN'[i],navy)+pen(navy,7.8,winds[i]);}

function dragon(i){
  if(i===0)return pen(red,10,'M15 38L76 35L74 77L17 79ZM45 13L44 107')+fill(red,'M38 10L50 13L44 113Z');
  if(i===1)return pen(green,6.6,'M20 17L45 14Q33 41 9 50M13 27L23 35M49 14Q58 35 81 44M62 15L55 24M74 23L65 32M16 55L39 53L36 68H21L18 82L39 80Q37 106 27 107L20 103M50 64L53 49L66 48L65 60Q66 64 79 61M49 73L74 72Q69 95 45 109M51 79Q61 101 81 106');
  return pen(blue,6,'M12 13H78V107H12Z')+
    pen(blue,3.6,'M22 23H68V97H22Z')+
    fill(blue,'M12 35L33 14H12ZM78 35L57 14H78ZM12 85L33 106H12ZM78 85L57 106H78Z')+
    fill(cream,'M16 26L25 17H16ZM74 26L65 17H74ZM16 94L25 103H16ZM74 94L65 103H74Z')+
    pen(blue,4,'M12 53H21M12 67H21M69 53H78M69 67H78M38 14V22M52 14V22M38 98V106M52 98V106');
}

// Flowers and seasons have separate seals. A blossom or a half-sun is
// cut into each seal so colour alone is never needed to match a pair.
function plumFlower(x,y,r,color=plum){
  return group(`translate(${x} ${y}) scale(${r/16})`,
    fill(color,'M-6-7C-10-19 10-19 6-7C18-15 20 4 9 3C18 14 2 20 0 9C-4 20-19 11-9 3C-22 4-16-15-6-7Z')+
    dot(cream,0,0,5.5)+dot(gold,0,0,3.4));
}
function blossom(){
  return pen('#6c422c',4,'M11 108Q30 99 36 83L63 66L79 48M34 87L31 71L18 60M32 91L56 88L72 80')+
    fill(green,'M28 94Q8 87 11 75Q27 80 28 94ZM50 73Q47 55 31 52Q34 68 50 73ZM60 68Q78 69 83 58Q69 57 60 68ZM52 87Q68 77 82 90Q62 96 52 87Z')+
    plumFlower(62,53,18)+plumFlower(26,60,15,red)+plumFlower(49,87,20,red)+
    dot(plum,14,47,5)+dot(plum,75,77,5);
}
function orchid(){
  return fill(green,'M36 109Q10 55 9 93Q15 77 32 111ZM35 110Q29 48 10 54Q26 60 39 110ZM41 111Q78 45 82 99Q73 68 45 111ZM43 109Q78 79 78 106Q70 89 47 111Z')+
    fill(jade,'M36 110Q53 41 80 43Q61 49 40 112ZM36 110Q14 70 11 106Q15 93 33 111Z')+
    pen(green,3.3,'M40 107L39 66L29 52M40 80L55 70')+
    fill(plum,'M34 57Q8 53 22 42Q28 39 34 57Q35 34 44 43Q49 50 34 57Q61 52 50 62Q48 68 34 57Q39 77 30 70Q25 67 34 57Q10 69 16 59Q21 54 34 57Z')+
    dot(gold,34,57,4)+fill(plum,'M55 70Q34 61 48 58Q54 59 55 70Q61 51 68 59Q70 65 55 70Q75 69 62 77Q57 81 55 70Q44 82 45 73Q46 69 55 70Z')+dot(gold,55,70,3.6);
}
function chrysanthemum(){
  const petals=Array.from({length:10},(_,i)=>`M42 60 Q35 38 46 39Q54 40 48 60Z`);
  return pen(green,4,'M47 72Q55 95 39 111')+
    fill(green,'M48 101Q22 96 14 80L24 82L20 73Q42 76 48 101ZM46 103Q55 76 72 77L68 85L81 81Q66 104 46 103Z')+
    fill(jade,'M42 106Q20 95 10 105Q33 115 42 106Z')+
    petals.map((d,i)=>group(`rotate(${i*36} 45 62)`,fill(i%2?'#d18b20':'#d35726',d))).join('')+
    dot(cream,45,62,12)+dot('#ce441d',45,62,8)+dot(gold,45,62,4.2);
}
function bambooPlant(){
  return pen(green,5,'M30 109L38 44M46 109L61 61')+
    pen(gold,3,'M29 90L38 91M32 69L40 70M48 85L57 87')+
    fill(green,'M35 69Q18 68 10 42Q28 45 35 69ZM35 69Q7 60 7 82Q23 77 35 69ZM33 86Q12 84 14 108Q27 98 33 86ZM37 57Q52 53 58 38Q44 39 37 57ZM51 86Q67 65 82 76Q69 87 51 86ZM51 86Q69 80 79 105Q61 107 51 86Z')+
    fill(jade,'M36 68Q37 87 54 92Q54 81 36 68ZM60 63Q81 56 79 40Q64 44 60 63ZM61 65Q74 73 83 64Q74 59 61 65Z');
}
function season(i){
  if(i===0)return dot('#df6864',59,59,15)+
    fill(jade,'M10 97Q37 42 66 86Q77 97 82 101Z')+
    fill(green,'M10 85Q25 100 48 91Q78 74 82 81V105Q44 115 10 105Z')+
    pen('#78402b',3.6,'M10 41L22 59L51 70M21 57L21 82')+
    plumFlower(29,55,15,red)+plumFlower(19,76,11)+plumFlower(50,66,9,red);
  if(i===1)return dot('#e88414',44,63,22)+dot('#f9b425',44,63,16)+
    fill(green,'M13 87Q36 79 61 80L54 75L68 67L71 76L79 80L53 88Z')+
    fill(blue,'M9 85Q28 81 43 90Q58 97 81 87L78 104Q55 115 32 104L10 106Z')+
    pen(cream,3.5,'M9 95Q25 91 40 99Q58 106 81 96')+
    pen(navy,3,'M10 57Q17 52 22 59Q23 52 31 52M63 47Q66 43 71 50Q74 43 81 46');
  if(i===2)return fill(gold,'M8 80L27 64L61 91L79 80L80 108L9 107Z')+
    fill('#bb5427','M9 99Q43 73 81 101Q34 93 9 108Z')+
    pen('#884322',3,'M33 95Q42 78 56 60')+
    fill(red,'M40 82L25 82L30 76L14 64L29 65L27 51L41 58L51 40L55 58L74 52L66 68L81 70L60 79L62 85Z')+
    pen('#f6b451',2.5,'M40 82L51 59M46 72L35 64M46 72L59 69');
  return fill(blue,'M8 98L29 59L39 69L57 45L83 93L83 106L8 106Z')+
    fill(cream,'M23 77L29 65L38 76L29 72ZM41 75L56 51L71 80L56 69L51 76L48 69ZM6 96Q27 88 47 94Q66 101 85 87V110H6Z')+
    fill(navy,'M13 100Q29 96 45 101Q72 109 81 99L81 107Q59 114 38 107Q22 102 13 107Z')+
    pen(blue,3.6,'M23 42V60M15 46L31 56M31 46L15 56M75 41V56M68 45L82 52M82 45L68 52');
}
function bonus(i){
  const flower=i<4,color=flower?green:red;
  const seal=fill(color,'M12 5H78Q84 5 84 11V29Q84 35 78 35H12Q6 35 6 29V11Q6 5 12 5Z');
  const label=group('translate(21 3.8) scale(.8)',mark(1+i%4,cream,0,6));
  const symbol=flower?plumFlower(58,20,13,cream):fill(cream,'M47 25A11 11 0 0 1 69 25Z')+
    pen(cream,2.7,'M58 10V12M45 15L47 17M71 15L69 17M44 28H72');
  return seal+label+symbol+(flower?[blossom,orchid,chrysanthemum,bambooPlant][i]():season(i-4));
}

// In a tiny discard slot, the rank and a single suit emblem are easier to
// read than nine very small dots. Keep all special tiles distinguishable.
function compact(type){
  if(type>=31&&type<34)return dragon(type-31);
  const family=Math.floor(type/9),honor=type>=27&&type<31,flower=type>=34&&type<38;
  const rank=honor?'ESWN'[type-27]:type>=34?1+(type-34)%4:1+type%9;
  const color=type>=34?cream:[red,green,blue,navy][family];
  const label=group('translate(17 6) scale(2.42 2.22)',mark(rank,color,0,0));
  if(type>=34){
    const symbol=flower?plumFlower(45,94,20,green):
      fill(red,'M25 105A20 20 0 0 1 65 105Z')+pen(red,5,'M20 111H70M45 77V79M20 86L23 89M70 86L67 89');
    return fill(flower?green:red,'M11 3H79Q85 3 85 10V66Q85 73 79 73H11Q5 73 5 66V10Q5 3 11 3Z')+label+symbol;
  }
  if(honor)return label+group('translate(22.5 55) scale(.5)',pen(navy,10,winds[type-27]));
  if(family===0)return label+pen(red,7,'M21 80L69 79M39 81Q38 101 24 111M39 91H62L58 110H48');
  if(family===1)return label+reeds([[44,94,8]],24,38,green);
  return label+coins([[45,94]],19,blue);
}

// A face contains no IDs or external references. Instances can coexist safely
// in the hand, the discard pool, a layered solitaire board and the rulebook.
function render(type){
  if(type<9)return characters(type+1);
  if(type<18)return heading(type-8,green)+bamboos(type-8);
  if(type<27)return heading(type-17,blue)+circles(type-17);
  if(type<31)return wind(type-27);
  if(type<34)return dragon(type-31);
  return bonus(type-34);
}
const faces=[],miniatures=[];
export function tileFace(type,small=false){
  if(!Number.isInteger(type)||type<0||type>41)return '';
  const mini=small===true,cache=mini?miniatures:faces;
  return cache[type]??=`<svg class="mj-art" viewBox="0 0 90 120" width="100%" height="100%" aria-hidden="true" focusable="false" pointer-events="none">${mini?compact(type):render(type)}</svg>`;
}
