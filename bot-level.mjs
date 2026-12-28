// Store the chosen level per title. Keep it even in a storage-restricted WebView.
const memory=new Map();
export function botLevel(game){
  if(memory.has(game))return memory.get(game);
  try{
    const saved=localStorage.getItem('lunaria.bot.level.'+game);
    if(['0','1','2'].includes(saved))return Number(saved);
  }catch{}
  return 1;
}
export function saveBotLevel(game,level){
  if(![0,1,2].includes(level))return;
  memory.set(game,level);
  try{localStorage.setItem('lunaria.bot.level.'+game,String(level))}catch{}
}
