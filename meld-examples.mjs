// The same physical card IDs as the tables, including the second Canasta pack.
// Rows contain one or more groups. The last row of the first frame is played.
export const examples={
  run:{before:[[[34,32,33]]],after:[[[32,33,34]]],value:'7 · 8 · 9'},
  clean:{before:[[[28,29,30,31,32,33]],[[34]]],after:[[[28,29,30,31,32,33,34]]],value:'+200'},
  dirty:{before:[[[3,4,5,6,7,8]],[[104]]],after:[[[104,3,4,5,6,7,8]]],value:'+100'},
  opening:{before:[[[7,5,20,18,33,31]]],after:[[[7,20,33],[5,18,31]]],value:'24 + 18 = 42'},
  kings:{before:[[[12,7,25,20,38,33]]],after:[[[12,25,38],[7,20,33]]],value:'30 + 30 = 60'},
  frozen:{before:[[[37]],[[11,24]]],after:[[[11,24,37]]],value:'Q · Q · Q'},
  mixed:{before:[[[12,25,38,51,66,79]],[[1]]],after:[[[12,25,38,51,66,79,1]]],value:'+300'},
  exchange:{before:[[[3,104,5]],[[4,8,21]]],after:[[[3,4,5]],[[8,21,104]]],value:'4 · 5 · 6   /   9 · 9 · ★'},
  split:{before:[[[29,30,31,32,33,34,35]],[[6,45]]],after:[[[29,30,31],[33,34,35]],[[6,32,45]]],value:'4–6   /   8–10   /   7 · 7 · 7'}
};

export const lessons={
  burraco:['run','clean','dirty'],
  canasta:['kings','frozen','mixed'],
  scala40:['opening','run','exchange'],
  ramino:['run','exchange'],
  machiavelli:['run','split']
};
