// Android packages its own game files. The browser edition manages its own offline cache.
window.LunariaAndroid = true;

(() => {
  const root = document.documentElement;
  function syncBars() {
    window.LunariaBars?.postMessage(root.dataset.theme === 'day' ? 'day' : 'night');
  }
  new MutationObserver(syncBars).observe(root, {attributes: true, attributeFilter: ['data-theme']});
  syncBars();
})();

// The hardware Back button should dismiss the foremost sheet before navigating the game.
window.lunariaBack = () => {
  const dialog = document.querySelector('dialog[open]');
  if (dialog) {
    dialog.close();
    return 'handled';
  }
  if (!location.hash || location.hash === '#home') return window.lunariaGroupBack?.() ? 'handled' : 'exit';
  return 'navigate';
};
