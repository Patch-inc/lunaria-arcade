import {dialog, openSheet, safe, t} from './ui.mjs';

const ballColors = ['#dfa72a','#315eb0','#c84942','#80599c','#dd8139','#3e815b','#813f48'];
// strike() limits the tip to 0.49 of the ball radius in both axes.
export function positionSpot(ball, side, top) {
  ball.style.setProperty('--sx', (50 + 24.5 * side) + '%');
  ball.style.setProperty('--sy', (50 - 24.5 * top) + '%');
}

// A tap moves one notch. Holding repeats until the pointer leaves or play stops.
export function bindFineAim(button, adjust) {
  let timer = 0, repeated = false, pointer = null;
  function stop() {
    clearTimeout(timer);
    pointer = null;
  }
  function step() {
    if (!button.isConnected || button.disabled || document.hidden || !button.hasPointerCapture(pointer)) {
      stop();
      return;
    }
    repeated = true;
    adjust();
    timer = setTimeout(step, 72);
  }
  button.onpointerdown = event => {
    if (!event.isPrimary || event.button !== 0) return;
    stop();
    repeated = false;
    pointer = event.pointerId;
    button.setPointerCapture(pointer);
    timer = setTimeout(step, 300);
  };
  button.onpointermove = event => {
    if (event.pointerId !== pointer) return;
    const rect = button.getBoundingClientRect();
    if (event.clientX < rect.left || event.clientX > rect.right ||
        event.clientY < rect.top || event.clientY > rect.bottom) stop();
  };
  button.onpointerup = button.onpointercancel = button.onlostpointercapture = event => {
    if (event.pointerId === pointer && event.target === button) stop();
  };
  button.oncontextmenu = event => event.preventDefault();
  button.onclick = event => {
    if (!repeated || !event.detail) adjust();
    repeated = false;
  };
}

export function editSpin(current, apply) {
  let side = current.side, top = current.top;
  const axes = [['side','↔',t('spinSide')], ['top','↕',t('spinTop')]];
  const sliders = axes.map(([key, glyph, label]) =>
    '<label class="spin-axis"><span aria-hidden="true">'+glyph+'</span>'+
    '<input type="range" data-axis="'+key+'" min="-100" max="100" step="1" aria-label="'+safe(label)+'">'+
    '<output data-value="'+key+'"></output></label>').join('');
  const panel = openSheet(t('spin'), '<div class="spin-editor"><div class="spin-face" dir="ltr" aria-hidden="true">'+
    '<span class="spin-limit"></span><i></i></div><p>'+safe(t('spinHelp'))+'</p>'+
    '<div class="spin-axes" dir="ltr">'+sliders+'</div><div class="spin-actions"><button type="button" class="secondary" data-center>'+
    safe(t('neutral'))+'</button><button type="button" class="primary" data-apply>'+safe(t('apply'))+'</button></div></div>');
  const face = panel.querySelector('.spin-face');
  function paint() {
    positionSpot(face, side, top);
    for (const input of panel.querySelectorAll('[data-axis]')) {
      const value = Math.round((input.dataset.axis === 'side' ? side : top) * 100);
      input.value = value;
      const text = (value > 0 ? '+' : '') + value + '%';
      input.setAttribute('aria-valuetext', text);
      panel.querySelector('[data-value="'+input.dataset.axis+'"]').textContent = text;
    }
  }
  function point(event) {
    const r = face.getBoundingClientRect();
    const x = (event.clientX-r.left-r.width/2)/(r.width*.245);
    const y = (r.top+r.height/2-event.clientY)/(r.height*.245);
    const radius = Math.max(1, Math.hypot(x,y));
    side=x/radius; top=y/radius; paint();
  }
  face.onpointerdown = event => {
    if (!event.isPrimary || event.button !== 0) return;
    face.setPointerCapture(event.pointerId); point(event);
  };
  face.onpointermove = event => { if (face.hasPointerCapture(event.pointerId)) point(event); };
  for (const input of panel.querySelectorAll('[data-axis]')) {
    input.oninput = () => {
      const v = Number(input.value)/100, maxOther = Math.sqrt(Math.max(0,1-v*v));
      if (input.dataset.axis === 'side') { side=v; top=Math.max(-maxOther,Math.min(maxOther,top)); }
      else { top=v; side=Math.max(-maxOther,Math.min(maxOther,side)); }
      paint();
    };
  }
  panel.querySelector('[data-center]').onclick = () => { side=top=0; paint(); };
  panel.querySelector('[data-apply]').onclick = () => { apply(side,top); dialog.close(); };
  paint();
}

export function playerGroups(match, balls, playerName) {
  return match.groups.map((group, seat) => {
    const current = match.turn === seat;
    const ids = group ? Array.from({length:7}, (_,i)=>(group==='solids'?1:9)+i) : [];
    const remaining = ids.filter(id => !balls[id].out);
    const status = group ? t(group) : t('openGroups');
    const legend = group ? '<span class="rack-count" aria-label="'+safe(t('ballsLeft',{n:remaining.length}))+'">'+remaining.length+'/7</span>' : '';
    const nextTarget = group && !remaining.length && match.winner === null ?
      '<span class="rack-eight" aria-hidden="true">8</span>' : '';
    const markers = ids.map((id,i) => '<span class="rack-mini '+group+(balls[id].out?' is-out':'')+'" style="--ball:'+ballColors[i]+'">'+id+'</span>').join('');
    return '<div class="rack-player"'+(current?' aria-current="true"':'')+'>'+
      '<span class="rack-emblem '+(group||'unassigned')+'" aria-hidden="true"><i></i></span><div class="rack-copy">'+
      '<strong>'+safe(playerName(seat))+'</strong><span>'+safe(status)+'</span></div>'+legend+
      (group?'<div class="rack-strip" dir="ltr" role="img" aria-label="'+safe(t('ballsLeft',{n:remaining.length})+(remaining.length?' · '+remaining.join(', '):' · 8'))+'">'+markers+nextTarget+'</div>':'')+'</div>';
  }).join('');
}
