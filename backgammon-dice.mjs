import {safe,t} from './ui.mjs';

const pips = [[],[5],[1,9],[1,5,9],[1,3,7,9],[1,3,5,7,9],[1,3,4,6,7,9]];
// Each orientation is a rigid rotation of the same die. Opposite faces add to seven.
const neighbours = [null,[2,3],[6,3],[2,6],[2,1],[1,3],[2,4]];
export function dieCube(value) {
  const [top,right] = neighbours[value];
  const sides = [value,7-value,top,7-top,right,7-right];
  const faces = sides.map(n => {
    const dots = pips[n].map(cell =>
      '<i style="grid-area:'+Math.ceil(cell/3)+'/'+((cell-1)%3+1)+'"></i>').join('');
    return '<span class="du-die-face" data-pips="'+n+'">'+dots+'</span>';
  });
  return '<span class="du-die-cube" aria-hidden="true">'+faces.join('')+'</span>';
}

export function diceTray(board, mine, filter, rollButton) {
  const doubles = board.roll[0] === board.roll[1];
  const count = board.result ? 0 : board.dice.length;
  const dice = board.roll.map((value,index) => {
    const used = doubles ? count < (index === 0 ? 2 : 1) : !board.dice.includes(value);
    const enabled = mine && !used && board.moves.some(move => move.die === value);
    const lean = (index ? 1 : -1)*(6+(value+3*board.roll[1-index])%10);
    const color=board.opening?t(index?'chBlack':'chWhite'):'';
    const badge=color?'<i class="du-player-dot '+(index?'dark':'ivory')+'" aria-hidden="true"></i>':'';
    return '<button type="button" class="du-die'+(used?' used':'')+'" style="--lean:'+lean+'deg" data-die="'+value+
      '" aria-label="'+safe(color?color+' · '+value:value)+'" aria-pressed="'+(filter===value&&!used)+'" '+(enabled?'':'disabled')+'>'+
      '<span class="du-die-shadow" aria-hidden="true"></span>'+dieCube(value)+badge+'</button>';
  }).join('');
  const marks = Array.from({length:doubles?4:2},(_,i) =>
    '<i'+(i<count?' class="available"':'')+'></i>').join('');
  const summary = '<div class="du-dice-count"><span>'+safe(t('prMoves'))+' <b dir="ltr">'+count+'/'+(doubles?4:2)+'</b></span>'+
    '<span class="du-dice-marks" aria-hidden="true">'+marks+'</span></div>';
  return '<div class="du-bg-tools"><div class="du-dice" dir="ltr">'+dice+
    '</div>'+(mine && !count ? rollButton : summary)+'</div>';
}

function tumble(button, index) {
  const cube = button.querySelector('.du-die-cube');
  const shadow = button.querySelector('.du-die-shadow');
  const side = index ? 1 : -1;
  const size = cube.offsetWidth;
  const spin = 280 + Math.random()*105;
  const direction = index ? -1 : 1;
  const duration = 660 + 76*index + Math.random()*48;
  const start = (.68 + Math.random()*.36)*side;
  const restingTilt = parseFloat(getComputedStyle(button).getPropertyValue('--lean'));
  const contactShadows = [];
  function pose(offset, x, height, rotation, easing) {
    contactShadows.push({
      offset,easing,opacity:.65-height,
      transform:'translateX('+x*size+'px) scale('+(1+height*.4)+')'
    });
    const tilt = restingTilt + direction*rotation*115;
    return {
      offset,easing,
      transform:'translate3d('+x*size+'px,'+(-height*size)+'px,'+height*size*.8+'px) '+
        'rotateZ('+tilt+'deg) rotateX('+(-15+spin*rotation)+'deg) rotateY('+(-17+direction*rotation*285)+'deg)'
    };
  }
  // Three progressively shorter arcs. Tangential motion and spin decay on contact.
  const up = 'cubic-bezier(.16,.67,.5,1)', fall = 'cubic-bezier(.36,0,.8,.65)';
  const frames = [
    pose(0,start,.15,1,up),
    pose(.16,start*.54,.46,.74,fall),
    pose(.37,-side*.12,0,.39,up),
    pose(.54,-side*.16,.2,.20,fall),
    pose(.69,-side*.03,0,.065,up),
    pose(.77,side*.025,.055,-.025,fall),
    pose(.87,side*.02,0,.012,'ease-out'),
    pose(1,0,0,0,'linear')
  ];
  shadow.animate(contactShadows,{duration});
  return cube.animate(frames,{duration});
}

export function rollDice(root) {
  const game = root.querySelector('.du-bg-game');
  if (!game || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const dice = Array.from(game.querySelectorAll('.du-die'));
  if (!dice.length || !dice[0].animate) return;
  game.inert = true;
  game.classList.add('du-rolling');
  const rolls = dice.map(tumble);
  Promise.allSettled(rolls.map(roll=>roll.finished)).then(() => {
    game.inert = false;
    game.classList.remove('du-rolling');
  });
}
