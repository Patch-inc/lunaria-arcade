import {randomIndex} from './deck.mjs';

export const formats = {
  4: {height:2,width:2,clues:[10,8,6]},
  6: {height:2,width:3,clues:[23,17,13]},
  9: {height:3,width:3,clues:[43,35,27]}
};
const row = (i,n) => Math.floor(i/n);
function box(i,n) {
  const {height,width}=formats[n];
  return Math.floor(row(i,n)/height)*(n/width)+Math.floor(i%n/width);
}
export const peers = (i,j,n=9) => i !== j && (row(i,n) === row(j,n) || i%n === j%n || box(i,n) === box(j,n));
export const conflict = (values,i) => values[i] !== 0 && values.some((v,j) => v === values[i] && peers(i,j,Math.sqrt(values.length)));

function shuffled(array) {
  for (let i = array.length - 1; i > 0; i--) {
    const j = randomIndex(i + 1);
    [array[i], array[j]] = [array[j], array[i]];
  }
  return array;
}

// Count up to two completions. Branch on the square with the fewest candidates.
export function solutions(values) {
  const n=Math.sqrt(values.length);
  if (!formats[n]) return 0;
  const all=(1 << (n+1))-2;
  const rows = Array(n).fill(0), cols = [...rows], boxes = [...rows], cells = [...values];
  for (let i = 0; i < cells.length; i++) {
    if (!cells[i]) continue;
    const bit = 1 << cells[i], r = row(i,n), c = i % n, b = box(i,n);
    if ((rows[r] | cols[c] | boxes[b]) & bit) return 0;
    rows[r] |= bit; cols[c] |= bit; boxes[b] |= bit;
  }
  let count = 0;
  function search() {
    let pick = -1, mask = 0, min = 10;
    for (let i = 0; i < cells.length; i++) {
      if (cells[i]) continue;
      const options = all & ~(rows[row(i,n)] | cols[i % n] | boxes[box(i,n)]);
      if (!options) return;
      let size = 0;
      for (let bits = options; bits; bits &= bits - 1) size++;
      if (size < min) { pick = i; mask = options; min = size; }
    }
    if (pick < 0) { count++; return; }
    const r = row(pick,n), c = pick % n, b = box(pick,n);
    while (mask && count < 2) {
      const bit = mask & -mask; mask ^= bit;
      cells[pick] = 31 - Math.clz32(bit);
      rows[r] |= bit; cols[c] |= bit; boxes[b] |= bit;
      search();
      rows[r] ^= bit; cols[c] ^= bit; boxes[b] ^= bit; cells[pick] = 0;
    }
  }
  search();
  return count;
}

export function newSudoku(n=9, level=1) {
  const {height,width,clues:targets} = formats[n];
  const indices = count => shuffled(Array.from({length:count},(_,i)=>i));
  const order = group => indices(n/group).flatMap(band => indices(group).map(i => group*band+i));
  const rows=order(height), cols=order(width), digits=indices(n).map(i=>i+1);
  const givens=rows.flatMap(r=>cols.map(c=>digits[(width*r+Math.floor(r/height)+c)%n]));
  let clues = n*n;
  for (const i of shuffled(Array.from(givens.keys()))) {
    const old = givens[i]; givens[i] = 0;
    if (solutions(givens) !== 1) givens[i] = old;
    else if (--clues === targets[level]) break;
  }
  return {givens, values: [...givens]};
}
export function validSudoku(s, n=9) {
  return !!s && [s.givens, s.values].every(a => Array.isArray(a) && a.length === n*n &&
    a.every(v => Number.isInteger(v) && v >= 0 && v <= n)) &&
    s.givens.every((v,i) => !v || v === s.values[i]) && solutions(s.givens) === 1;
}
export const sudokuWon = values => values.every((v, i) => v && !conflict(values, i));
