import test from 'node:test';
import assert from 'node:assert/strict';
import {existsSync} from 'node:fs';
import {gameTitles} from '../app/src/main/assets/www/game-titles.mjs';
import {formats} from '../app/src/main/assets/www/sudoku-core.mjs';
import {project,SHAPES,SIZE} from '../app/src/main/assets/www/prisma-core.mjs';
import {validFleet,shipCells,SIDE} from '../app/src/main/assets/www/battleship.mjs';
import {sudokuFigure,prismaFigure,fleetFigure} from '../app/src/main/assets/www/guide-figures.mjs';

test('Guide covers exist for all playable games, including the two-game patience picker',()=>{
  for(const game of [...Object.keys(gameTitles),'patience']){
    const file=game==='uno'?'uno.webp':'covers/'+game+'.webp';
    assert.ok(existsSync(new URL('../app/src/main/assets/www/art/'+file,import.meta.url)),file);
  }
});
test('Sudoku guide shows a uniquely solvable last square on all three supported boards',()=>{
  for(const [size,{width,height}] of Object.entries(formats)){
    const n=Number(size);
    const cells=[...sudokuFigure(n).matchAll(/<span class="([^"]*)"><b>(\d+)<\/b><\/span>/g)];
    assert.equal(cells.length,n*n);
    const values=cells.map(([,cls,v])=>({focus:cls.includes('guide-digit'),v:Number(v)}));
    assert.equal(values.filter(c=>c.focus).length,1);
    const want=Array.from({length:n},(_,i)=>i+1);
    const sorted=xs=>xs.map(c=>c.v).sort((a,b)=>a-b);
    for(let i=0;i<n;i++){
      assert.deepEqual(sorted(values.filter((c,k)=>Math.floor(k/n)===i)),want);
      assert.deepEqual(sorted(values.filter((c,k)=>k%n===i)),want);
      assert.deepEqual(sorted(values.filter((c,k)=>Math.floor(k/n/height)*(n/width)+Math.floor((k%n)/width)===i)),want);
    }
  }
});
test('Prisma guide depicts an actual placement that clears exactly the illustrated line',()=>{
  const flags=[...prismaFigure().matchAll(/<span class="([^"]*)">/g)].map(m=>m[1]);
  assert.equal(flags.length,SIZE*SIZE);
  const indices=cls=>flags.flatMap((f,i)=>f.includes(cls)?[i]:[]);
  const board=flags.map(f=>Number(f.includes('guide-tile')||f==='guide-complete'));
  const line=[...SHAPES.values()].find(s=>s.w===3&&s.h===1&&s.cells.length===3);
  const start=indices('guide-piece')[0];
  const result=project(board,{shape:line.id,color:2},start%SIZE,Math.floor(start/SIZE));
  assert.equal(result.lines,1);
  assert.deepEqual(result.placed,indices('guide-piece'));
  assert.deepEqual(result.removed.map(c=>c.index),indices('guide-complete'));
});
test('Fleet shown in the rules can be placed as drawn, horizontally and vertically',()=>{
  const ships=[...fleetFigure().matchAll(/grid-area:(\d+)\/(\d+)\/span (\d+)\/span (\d+)/g)];
  const fleet=ships.map(([,row,col,h,w])=>shipCells((row-1)*SIDE+(col-1),Math.max(+h,+w),+h>1));
  assert.ok(validFleet(fleet));
});
