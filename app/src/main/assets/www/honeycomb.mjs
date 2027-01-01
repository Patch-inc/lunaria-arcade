const rowHeight = Math.sqrt(3) / 2;

export function honeycomb(count) {
  if (!count) return [];
  if(count===20){
    // End with a pair of full-width targets. Leave one pitch below the
    // preceding pair so their labels do not touch while zooming.
    const bottom=3*rowHeight+1;
    return [...honeycomb(19).slice(0,18),{x:-.5,y:bottom},{x:.5,y:bottom}];
  }
  if(count===19){
    // Keep an odd axis through the middle of the phone, with one cap per end.
    return [1,2,3,2,3,2,3,2,1].flatMap((n,i)=>Array.from({length:n},(_,j)=>({x:j-(n-1)/2,y:(i-4)*rowHeight})));
  }
  const columns = count<=18 ? 3 : Math.round(Math.sqrt(count * .85));
  // A single final icon belongs on the centre line of the wider row.
  const wideFirst = count===18 || count % (columns*2-1) === 1;
  const cells = [];
  let row = 0;
  while (cells.length < count) {
    const capacity = columns - (row % 2 === Number(wideFirst) ? 1 : 0);
    const used = Math.min(capacity, count - cells.length);
    const start = Math.floor((capacity - used) / 2) - (capacity - 1) / 2;
    for (let col = 0; col < used; col++) cells.push({x:start + col, y:row * rowHeight});
    row++;
  }
  const midY = (row - 1) * rowHeight / 2;
  for (const cell of cells) cell.y -= midY;
  return cells;
}

// Positions and diameters use the same moving focal point. Outer rings keep
// their order and continue offscreen as the collection grows.
export function bubbleAt(x, y, pitch) {
  const distance = (x*x + y*y) / (pitch*pitch);
  const focus = Math.exp(-.60 * distance);
  const position = .79 + .29 * Math.exp(-.22 * distance);
  return {x:x*position, y:y*position, size:pitch*(.31+.68*focus), focus};
}
