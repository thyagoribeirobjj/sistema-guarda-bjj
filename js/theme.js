// Applies the saved theme before first paint, without an inline script so CSP can block inline scripts.
try {
  var saved = JSON.parse(localStorage.getItem('sg-settings'));
  if (saved && saved.theme) document.documentElement.dataset.theme = saved.theme;
} catch (e) {}
