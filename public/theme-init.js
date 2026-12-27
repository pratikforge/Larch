(function () {
  try {
    var saved = localStorage.getItem('larch-color-mode');
    var mode = saved === 'dark' ? 'dark' : 'light';
    document.documentElement.dataset.colorMode = mode;
    document.documentElement.classList.toggle('dark', mode === 'dark');
  } catch (e) {
    // Ignore storage errors in restricted private browsing modes
  }
})();
