export const cleanWord=str=>String(str).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toUpperCase();
export function grades(guess,answer){
  const cells=Array(guess.length).fill('absent'),left={};
  for(let i=0;i<guess.length;i++){if(guess[i]===answer[i])cells[i]='exact';else left[answer[i]]=(left[answer[i]]||0)+1;}
  for(let i=0;i<guess.length;i++)if(cells[i]!=='exact'&&left[guess[i]]){cells[i]='present';left[guess[i]]--;}
  return cells;
}
export function localDay(d=new Date()){return Math.floor(Date.UTC(d.getFullYear(),d.getMonth(),d.getDate())/86400000);}
// Keep the six puzzles already served on the day the larger catalogues went live.
const catalogueDay = Date.UTC(2026, 10, 29) / 86400000;
const openingWords = {
  it: {5: 'TIGRE', 6: 'SEDILE', 7: 'TALENTO'},
  en: {5: 'CHESS', 6: 'ASLEEP', 7: 'FICTION'}
};
const rotations = new WeakMap();

export function dailyAnswer(pool, lang, length, day) {
  const key = lang + length;
  let byMode = rotations.get(pool);
  if (!byMode) {
    byMode = new Map();
    rotations.set(pool, byMode);
  }
  if (!byMode.has(key)) {
    const words = [...new Set(pool)].sort();
    let seed = 2166136261;
    for (const ch of 'lunaria.1.' + key) seed = Math.imul(seed ^ ch.charCodeAt(0), 16777619) >>> 0;
    for (let i = words.length - 1; i > 0; i--) {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      const j = Math.floor(seed / 4294967296 * (i + 1));
      [words[i], words[j]] = [words[j], words[i]];
    }
    const opening = words.indexOf(openingWords[lang]?.[length]);
    byMode.set(key, {words, offset: opening < 0 ? 0 : opening - catalogueDay});
  }
  const {words, offset} = byMode.get(key);
  return words[((day + offset) % words.length + words.length) % words.length];
}

export function resumeRound(scheduled, allowed, state) {
  const fresh = {answer: scheduled, guesses: [], draft: ''};
  if (!allowed.has(state?.answer) || !Array.isArray(state.guesses)) return fresh;
  const guesses = [];
  for (const guess of state.guesses.slice(0, 6)) {
    if (!allowed.has(guess)) break;
    guesses.push(guess);
    if (guess === state.answer) break;
  }
  const finished = guesses.includes(state.answer) || guesses.length === 6;
  const draft = !finished && typeof state.draft === 'string' && /^[A-Z]*$/.test(state.draft)
    ? state.draft.slice(0, scheduled.length) : '';
  return guesses.length || draft ? {answer: state.answer, guesses, draft} : fresh;
}
