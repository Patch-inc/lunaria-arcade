import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {cleanWord, dailyAnswer, grades, localDay, resumeRound} from '../app/src/main/assets/www/words-core.mjs';

const catalogues = JSON.parse(readFileSync(new URL('../app/src/main/assets/www/words.json', import.meta.url), 'utf8'));
const transition = localDay(new Date(2026, 10, 29));
const opening = {it: ['TIGRE', 'SEDILE', 'TALENTO'], en: ['CHESS', 'ASLEEP', 'FICTION']};

for (const [lang, rounds] of Object.entries(catalogues)) {
  for (const [length, {answers, allowed}] of Object.entries(rounds)) {
    test(`${lang} / ${length} letters: valid entries and complete daily rotation`, () => {
      const valid = new Set(allowed);
      const size = Number(length);
      assert.ok(answers.length > 675, 'daily catalogue expanded beyond the previous edition');
      assert.equal(valid.size, allowed.length);
      assert.ok(allowed.every(word => word.length === size && /^[A-Z]+$/.test(word)));
      assert.ok(answers.every(word => valid.has(word)));
      assert.ok(!valid.has('Z'.repeat(size)));
      assert.equal(dailyAnswer(answers, lang, size, transition), opening[lang][size - 5]);
      const cycle = Array.from({length: answers.length}, (_, i) => dailyAnswer(answers, lang, size, transition + i));
      assert.equal(new Set(cycle).size, answers.length);
      assert.deepEqual(new Set(cycle), new Set(answers));
      assert.equal(dailyAnswer(answers, lang, size, transition + answers.length), cycle[0]);
      assert.equal(dailyAnswer([...answers].reverse(), lang, size, transition + 7), cycle[7]);
    });
  }
}

test('the dictionaries accept Italian inflections, accented vowels, and English regional spellings', () => {
  const words = {
    it: ['kebab', 'città', 'aiola', 'abbaia', 'perché', 'aiuola', 'bevemmo', 'blogger', 'falafel', 'felafel', 'padel', 'hummus'],
    en: ['moult', 'sabre', 'color', 'fibre', 'greyer', 'colour', 'centre', 'yoghurt', 'favours', 'theater', 'theatre', 'snooker']
  };
  for (const [lang, examples] of Object.entries(words)) {
    for (const word of examples) {
      const guess = cleanWord(word);
      assert.ok(catalogues[lang][guess.length].allowed.includes(guess), word);
    }
  }
});

test('calendar names can be guessed in every matching Wordle mode', () => {
  const calendar = {
    en: ['January', 'March', 'April', 'August', 'October', 'Monday', 'Tuesday', 'Friday', 'Sunday',
         'Marches', 'Aprils', 'Junes', 'Julys', 'Augusts', 'Mondays', 'Fridays', 'Sundays'],
    it: ['gennaio', 'marzo', 'aprile', 'maggio', 'giugno', 'luglio', 'agosto', 'ottobre',
         'lunedì', 'martedì', 'giovedì', 'venerdì', 'sabato']
  };
  for (const [lang, words] of Object.entries(calendar)) {
    for (const word of words) {
      const guess = cleanWord(word);
      assert.ok(catalogues[lang][guess.length].allowed.includes(guess), word);
    }
  }
});

test('April is a valid guess that survives a reload without changing the daily answer', () => {
  const {allowed, answers} = catalogues.en[5];
  const saved = {answer: 'CHESS', guesses: [cleanWord('April')], draft: 'GR'};
  assert.deepEqual(resumeRound('CHESS', new Set(allowed), saved), saved);
  assert.ok(!answers.includes('APRIL'));
});

test('accented input and repeated letters keep the original board rules', () => {
  assert.equal(cleanWord('città'), 'CITTA');
  assert.equal(cleanWord('perche\u0301'), 'PERCHE');
  assert.deepEqual(grades('APPLE', 'GRAPE'), ['present', 'present', 'absent', 'absent', 'exact']);
});

test('a game started with another catalogue keeps its target, guesses and draft after an update', () => {
  const allowed = new Set(['GRAPE', 'APPLE', 'PEACH']);
  const draft = {answer: 'APPLE', guesses: ['PEACH'], draft: 'GR'};
  assert.deepEqual(resumeRound('GRAPE', allowed, draft), draft);
  assert.deepEqual(resumeRound('GRAPE', allowed, {...draft, guesses: []}), {...draft, guesses: []});
  assert.deepEqual(resumeRound('GRAPE', allowed, {...draft, guesses: ['APPLE', 'PEACH']}), {answer: 'APPLE', guesses: ['APPLE'], draft: ''});
  assert.deepEqual(resumeRound('GRAPE', allowed, {answer: 'APPLE', guesses: Array(6).fill('GRAPE'), draft: 'P'}), {answer: 'APPLE', guesses: Array(6).fill('GRAPE'), draft: ''});
  for (const state of [null, {answer: 'XXXXX', guesses: ['PEACH']}, {answer: 'APPLE', guesses: [], draft: ''}]) {
    assert.deepEqual(resumeRound('GRAPE', allowed, state), {answer: 'GRAPE', guesses: [], draft: ''});
  }
});

test('a different catalogue for the same mode uses its own rotation', () => {
  assert.equal(dailyAnswer(['APPLE'], 'en', 5, transition), 'APPLE');
  assert.equal(dailyAnswer(['GRAPE'], 'en', 5, transition), 'GRAPE');
});

test('everyday food, chat, games, geography, languages and calendar vocabulary fit the right puzzle lengths',()=>{
  const examples={
    it:'oddio vabbè benone suvvia ciaone benino evvai ideona giocaci odiami ridammi linkare taggare gamer giochi burrata quinoa nachos tacos matcha mochi kimchi tempura waffle sushi nigiri panini estate inverno Natale Pasqua Sicilia Milano Firenze Italia Europa Saturno Nettuno Giove Venere Terra Urano Marte',
    en:'April AprilS spring summer autumn winter bestie besties rewatch unmute unmuted collab rebrand respawn upvote repost gamepad laggy playset keycap matcha mochi onigiri kimchi sushi London Italy France Italian British English German Spanish Europe Venus Earth Jupiter Saturn Uranus Neptune Pluto'
  };
  for(const [lang,list] of Object.entries(examples))for(const word of list.split(' ')){
    const guess=cleanWord(word);
    assert.ok(catalogues[lang][guess.length].allowed.includes(guess),word);
  }
  for(const bad of ['THATS','LOLOL','LIFES','WORRD','ZZZZZ'])assert.ok(!catalogues.en[5].allowed.includes(bad),bad);
});
