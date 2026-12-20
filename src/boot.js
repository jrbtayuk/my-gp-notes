// Applies saved display choices before the page is painted, so there is no flash of the wrong size or colours.
(function () {
  try {
    var p = JSON.parse(localStorage.getItem('ttgp_prefs') || '{}'), d = document.documentElement, t = p.theme || 'auto';
    if (t === 'auto') t = matchMedia('(prefers-contrast: more)').matches ? 'contrast' : matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'standard';
    d.dataset.theme = t; d.dataset.size = p.size || 0; d.dataset.space = p.space || 0; d.dataset.big = p.big || 0; d.dataset.motion = p.motion || 0;
    var s = JSON.parse(localStorage.getItem('tth_v1') || '{}'); d.dataset.easy = s.settings && s.settings.easy ? 1 : 0;
  } catch (e) { /* storage blocked: defaults apply */ }
})();
