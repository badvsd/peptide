/* Numbered permalinks use the shared template and never duplicate the catalogue. */
(() => {
  const variant = document.body.dataset.variant;
  if (!/^([0-9]|10)$/.test(variant)) return;
  const url = new URL('concept-5-catalog.html', location.href);
  url.searchParams.set('variant', variant);
  url.hash = location.hash;
  location.replace(url.href);
})();
