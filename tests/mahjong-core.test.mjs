import test from 'node:test';
import assert from 'node:assert/strict';
import {
  mahjongStart as start,mahjongView as view,mahjongMove as move,mahjongBot as bot,
  mahjongWin as win,mahjongWaits as waits
} from '../app/src/main/assets/www/mahjong-core.mjs';

const ids=['p0','p1','p2','p3'];
const incoming=[3,5,9,10,11,18,19,20,27,27,27,33,33];
function scenario(hands,wall=[16,17]){
  // Only tiles relevant to a claim are needed at uninvolved seats.
  return {...start(ids),turn:0,drawn:hands[0].at(-1),hands,wall};
}
const play=(s,type,tile)=>move(s,ids[s.turn],{type,tile});
const current=s=>view(s,ids[s.turn]);
const offered=s=>current(s).actions.map(x=>x.type);
function conservation(s){
  const n=Array(34).fill(0);
  for(const t of [...s.wall,...s.hands.flat(),...s.melds.flat().flatMap(m=>m.tiles),...s.discards.flat()]){
    assert.ok(t>=0&&t<34&&Number.isInteger(t));n[t]++;
  }
  assert.deepEqual(n,Array(34).fill(4));
}

test('Four Mahjong hands of 14/13/13/13 share the secure deck and keep hidden tiles private',()=>{
  const old=Math.random;
  Math.random=()=>{throw Error('weak randomness');};
  try{
    assert.throws(()=>start(ids.slice(0,3)));
    const s=start(ids);
    conservation(s);
    for(const id of ids){
      const v=view(s,id);
      assert.equal(v.wall,83);
      assert.equal(v.players[v.me].count,v.me===s.dealer?14:13);
      assert.equal(v.players[v.me].hand.length,v.players[v.me].count);
      assert.equal(v.players[s.dealer].wind,0);
      assert.equal(v.turn,ids[s.dealer]);
      assert.equal(v.drawn===null,v.me!==s.dealer);
      for(const p of v.players)if(p.id!==id)assert.deepEqual(p.hand,[]);
      if(v.me!==s.dealer)assert.deepEqual(v.actions,[]);
      v.players[v.me].hand.length=0;conservation(s);
    }
    const next=start(ids,s);
    assert.equal(next.dealer,(s.dealer+1)%4);
    assert.equal(next.number,2);
  }finally{Math.random=old;}
});

test('Mahjong recognizes legal repeated runs, 7 distinct pairs, 13 orphans and rejects impossible patterns',()=>{
  assert.equal(win([...incoming,4]).kind,'standard');
  assert.equal(win([0,0,0,1,1,1,2,2,2,3,4,5,12,12]).kind,'standard');
  assert.equal(win([0,0,2,2,8,8,12,12,18,18,29,29,31,31]).kind,'pairs');
  assert.equal(win([0,8,9,17,18,26,27,28,29,30,31,32,33,33]).kind,'orphans');
  assert.equal(win([0,0,0,0,8,8,12,12,18,18,29,29,31,31]),null);
  assert.equal(win([7,8,9,...incoming.slice(2)]),null);
  assert.equal(win([28,29,30,...incoming.slice(2)]),null);
  assert.equal(win([4,4,4,4,4,...incoming.slice(4)]),null);
  assert.equal(win([4,4,4,4,4,...incoming.slice(4,13)]),null);
  assert.equal(win(incoming),null);
});

test('Discard win precedes pung and chow and follows seat order when two players can close',()=>{
  const other=[3,5,12,13,14,21,22,23,28,28,28,32,32];
  const s=scenario([[4],incoming.slice(),other,[4,4]]);
  assert.ok(waits(view(s,'p1')).includes(4));
  play(s,'discard',4);
  assert.equal(s.turn,1);
  assert.equal(current(s).actions[0].type,'win');
  assert.ok(offered(s).includes('chow'));
  assert.ok(!JSON.stringify(current(s)).includes('"queue"'));
  play(s,'chow',3); // declining an available win does not override the next seat's win
  assert.equal(s.turn,2);
  assert.deepEqual(offered(s),['win','pass']);
  play(s,'win');
  assert.equal(s.result.winner,'p2');assert.equal(s.result.from,'p0');
  assert.deepEqual(s.scores,[0,0,1,0]);
  assert.deepEqual(s.discards[0],[]);assert.equal(s.last,null);
  assert.equal(s.hands[2].length,14);
  assert.equal(view(s,'p3').turn,null);
  assert.equal(view(s,'p1').players[2].hand.length,14);
  assert.deepEqual(start(ids,s).scores,s.scores);
});

test('A discard may only be taken for chow by the next seat, pung goes first, no draw after either',()=>{
  const s=scenario([[4],[2,3,5,6,9],[4,4,7],[3,5]]);
  play(s,'discard',4);
  assert.equal(s.turn,2);
  assert.deepEqual(offered(s),['pung','pass']);
  const copy=JSON.parse(JSON.stringify(s));
  play(s,'pung');
  assert.equal(current(s).drawn,null);
  assert.deepEqual(s.hands[2],[7]);assert.deepEqual(s.melds[2][0].tiles,[4,4,4]);
  play(copy,'pass');
  assert.deepEqual(current(copy).actions.filter(m=>m.type==='chow').map(m=>m.tile),[2,3,4]);
  assert.throws(()=>play(copy,'chow',5));
  play(copy,'chow',2);
  assert.deepEqual(copy.hands[1],[5,6,9]);
  assert.equal(copy.wall.length,2);
  assert.equal(copy.last,null);
  assert.equal(copy.turn,1);
});

test('Kongs draw at the replacement end, conceal the face if closed, and only an added kong is robbable',()=>{
  const s=scenario([[33,33,33,33,4],[],[],[]]);
  play(s,'kong',33);assert.equal(s.drawn,16);
  assert.deepEqual(view(s,'p1').players[0].melds[0].tiles,[null,null,null,null]);
  assert.deepEqual(view(s,'p0').players[0].melds[0].tiles,[33,33,33,33]);
  const exposed=scenario([[4],[4,4,4,11],[],[]]);
  play(exposed,'discard',4);
  assert.deepEqual(offered(exposed),['kong','pung','pass']);
  play(exposed,'kong',4);assert.equal(exposed.drawn,16);
  assert.deepEqual(exposed.hands[1],[11,16]);
  const added=scenario([[4],incoming.slice(),[],[]]);
  added.melds[0]=[{kind:'pung',tiles:[4,4,4],concealed:false,from:'p2'}];
  play(added,'add',4);
  assert.equal(current(added).pending.rob,true);assert.deepEqual(offered(added),['win','pass']);
  const pass=JSON.parse(JSON.stringify(added));
  play(pass,'pass');
  assert.equal(pass.turn,0);assert.equal(pass.drawn,16);
  assert.equal(pass.melds[0][0].kind,'kong');
  play(added,'win');
  assert.deepEqual(added.hands[0],[]);
  assert.equal(added.melds[0][0].kind,'pung');assert.equal(added.result.rob,true);
  assert.equal(added.wall.length,2);
});

test('An empty wall still permits the last draw and last discard wins but no more calls or kongs',()=>{
  const self=scenario([[...incoming,4],[],[],[]],[]);
  play(self,'win');assert.equal(self.result.from,null);assert.equal(self.result.tile,4);
  const s=scenario([[4],incoming.slice(),[4,4,4],[]],[]);
  play(s,'discard',4);
  assert.deepEqual(offered(s),['win','pass']);
  const pass=JSON.parse(JSON.stringify(s));
  play(pass,'pass');assert.equal(pass.result.kind,'draw');assert.equal(pass.turn,null);
  play(s,'win');assert.equal(s.result.winner,'p1');
  const short=scenario([[4],[4,4,4],[],[]],[19]);
  play(short,'discard',4);play(short,'pass');
  assert.equal(short.drawn,19);assert.deepEqual(current(short).last,{tile:4,from:'p0'});
  assert.equal(offered(short).includes('kong'),false);
  play(short,'discard',19);
  assert.equal(short.result.kind,'draw');
});

test('Malformed and out-of-turn actions leave the table intact',()=>{
  const s=scenario([[0,1,2],[],[],[]]);
  const source=JSON.stringify(s);
  for(const m of [{type:'win'},{type:'discard',tile:7},{type:'discard',tile:'0'},
    {type:'kong',tile:0},{type:'chow',tile:0},{type:'toString'},null]){
    assert.throws(()=>move(s,'p0',m));
    assert.equal(JSON.stringify(s),source);
  }
  assert.throws(()=>move(s,'p1',{type:'discard',tile:0}));
  assert.equal(JSON.stringify(s),source);
});

test('Bots finish real hands at all strengths, using only private seat projections, including a save and reload',()=>{
  for(const level of [0,1,2])for(let n=0;n<6;n++){
    let s=start(ids);
    for(let i=0;!s.result;i++){
      assert.ok(i<500);
      const v=current(s);
      assert.ok(v.actions.length);
      const m=bot(v,level);
      if(v.actions.some(a=>a.type==='win'))assert.equal(m.type,'win');
      move(s,ids[s.turn],m);
      conservation(s);
      if(i%17===0)s=JSON.parse(JSON.stringify(s));
    }
    assert.equal(s.scores.reduce((a,b)=>a+b),s.result.kind==='draw'?0:1);
    if(s.result.winner){
      const p=s.players.indexOf(s.result.winner);
      assert.ok(win(s.hands[p],s.melds[p]));
      assert.deepEqual(s.result.groups.flat().sort(order),[...s.hands[p],...s.melds[p].flatMap(m=>m.tiles)].sort(order));
    }
  }
});
function order(a,b){return a-b;}
