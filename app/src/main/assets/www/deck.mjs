// Each physical card has its own ID, even when two packs share a face.
export function randomIndex(limit) {
  const sample = new Uint32Array(1);
  const cutoff = 4294967296 - (4294967296 % limit);
  do { globalThis.crypto.getRandomValues(sample); } while (sample[0] >= cutoff);
  return sample[0] % limit;
}

export function shuffledDeck(packs = 1, cardsPerPack = 52) {
  const deck = Array.from({length: cardsPerPack * packs}, (_, id) => id);
  for (let i = deck.length - 1; i > 0; i--) {
    const j = randomIndex(i + 1);
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
  return deck;
}
