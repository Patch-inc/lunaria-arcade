// These IDs are also used by saved games and Wi-Fi invitations.
// Only the values (translation keys) control what the player sees.
export const bubbleTitles = Object.freeze({
  word: 'wordTitle', backgammon: 'backgammon', sudoku: 'clSudoku',
  prisma: 'prTitle', pool: 'pool', napoletane: 'napoletane',
  chess: 'chess', battleship: 'battleship', blackjack: 'ctBlackjack',
  poker: 'ctPoker', patience: 'clPatience', burraco: 'burracoPair', giri: 'giri',
  ramino: 'raminoGroup', machiavelli: 'machiavelli', four:'four', tris:'trisGroup', cah:'cah', uno:'uno', mahjong:'mahjong'
});

const {patience, napoletane, ...directGames} = bubbleTitles;
export const gameTitles = Object.freeze({
  ...directGames, burraco:'burraco', scopone:'duScopone', tris:'tris', megatris:'megatris', poker: 'ctHoldem', italianpoker: 'italianpoker',
  ramino: 'ramino', scala40: 'scala40', canasta: 'canasta',
  klondike: 'clKlondike', spider: 'clSpider',
  briscola: 'briscola', scopa: 'scopa', tressette: 'tressette', sette: 'sette'
});

export const cardFamilies=Object.freeze({
  poker:['poker','italianpoker'], burraco:['burraco','canasta'], ramino:['ramino','scala40'], tris:['tris','megatris']
});
export const pickers=['word','pool','patience','sudoku','prisma','napoletane',...Object.keys(cardFamilies)];
