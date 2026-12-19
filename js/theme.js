// Applies the saved theme before first paint and activates the non-blocking Google Fonts sheet once loaded,
// without an inline script or inline event handler so CSP can block both.
try {
  var saved = JSON.parse(localStorage.getItem('sg-settings'));
  if (saved && saved.theme) document.documentElement.dataset.theme = saved.theme;
} catch (e) {}
var fonts = document.getElementById('fontsCss');
if (fonts) {
  var activateFonts = function () { fonts.media = 'all'; };
  if (fonts.sheet) activateFonts();
  else fonts.addEventListener('load', activateFonts, { once: true });
}
