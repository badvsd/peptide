async (page) => {
  const base = 'file:///C:/Users/Aorus/Downloads/%D0%98%D0%98/PepStore-AI/';
  const output = 'C:/Users/Aorus/Downloads/ИИ/PepStore-AI/concept-5-assets/previews/';
  const checks = [];
  const errors = [];
  const failedRequests = [];
  page.on('pageerror', error => errors.push(String(error)));
  page.on('console', message => { if (message.type() === 'error') errors.push(message.text()); });
  page.on('requestfailed', request => failedRequests.push(request.url()));
  const check = (name, passed, details = '') => {
    checks.push({name, passed, details});
    if (!passed) throw new Error(name + ': ' + JSON.stringify(details));
  };
  await page.setViewportSize({width:1440, height:1100});
  await page.goto(base + 'concept-5-catalog.html');
  await page.locator('.card').first().waitFor();
  const source = await page.evaluate(() => window.CATALOG);
  check('81 products / 13 categories', source.products.length === 81 && source.categories.length === 13);
  const catalog = await page.locator('.card').evaluateAll(cards => cards.map(card => ({id:card.dataset.product,price:Number(card.dataset.price),stock:card.dataset.stock,image:card.querySelector('img').getAttribute('src')})));
  check('Rendered fields match source data', catalog.length === source.products.length && source.products.every(p => catalog.some(c => c.id === p.id && c.price === p.price && c.stock === p.stock && c.image === p.image)));
  check('No invented availability', await page.locator('.card .stock.out').count() === 81 && await page.locator('.card .stock.in').count() === 0);
  await page.locator('#inStock').check();
  check('In-stock filter shows honest empty state', await page.locator('.card').count() === 0 && await page.locator('#empty').isVisible());
  await page.locator('#resetBtn').click();
  check('Reset restores full catalogue', await page.locator('.card').count() === 81);
  for (const query of ['BPC-157','bpc157','BPC 157','бпц']) {
    await page.locator('#q').fill(query);
    const ids = await page.locator('.card').evaluateAll(cards => cards.map(c => c.dataset.product));
    check('Search: ' + query, ids.includes('bpc_157') && ids.includes('bpc-157-tb-500') === (query !== 'бпц'), ids);
  }
  await page.locator('#q').fill('селанк');
  check('Russian product alias', await page.locator('.card').count() === 1 && await page.locator('.card').getAttribute('data-product') === 'sprey_selank');
  await page.locator('#q').fill('<img src=x onerror=alert(1)>');
  check('HTML-like query stays data', await page.locator('.card').count() === 0 && await page.locator('#empty').isVisible());
  await page.locator('#resetBtn').click();
  for (const category of source.categories) {
    await page.locator(`[data-category="${category.slug}"]`).click();
    const ids = await page.locator('.card').evaluateAll(cards => cards.map(c => c.dataset.product));
    const expected = source.products.filter(p => p.category === category.slug).map(p => p.id);
    check('Category: ' + category.slug, ids.length === expected.length && ids.every(id => expected.includes(id)));
  }
  await page.locator('#clearFilters').click();
  for (const sort of ['asc','desc','name']) {
    await page.locator('#sort').selectOption(sort);
    const ordered = await page.locator('.card').evaluateAll(cards => cards.map(c => ({price:Number(c.dataset.price),name:c.querySelector('.name-button').textContent})));
    check('Sort: ' + sort, ordered.every((p,index) => index === 0 || (sort === 'asc' ? ordered[index-1].price <= p.price : sort === 'desc' ? ordered[index-1].price >= p.price : ordered[index-1].name.localeCompare(p.name,'ru') <= 0)));
  }
  await page.locator('#clearFilters').click();
  await page.locator('#q').fill('GHK-Cu');
  await page.locator('[data-product="ghk_cu"] .details-button').click();
  check('Product dialog uses real name, source volumes, price and stock', await page.locator('#modal').isVisible() && await page.locator('#mName').textContent() === 'GHK-Cu' && await page.locator('#mVols button').count() === 3 && (await page.locator('#mPrice').textContent()).replace(/\s/g,'') === '1190₽' && await page.locator('#mAdd').isDisabled());
  await page.locator('#mVols button').nth(1).click();
  check('Unpriced non-base volume is not assigned a fabricated price', await page.locator('#mPrice').textContent() === 'Цена уточняется' && await page.locator('#mAdd').isDisabled());
  await page.keyboard.press('Escape');
  check('Escape closes product dialog', !await page.locator('#modal').isVisible());
  check('Dialog returns focus', await page.evaluate(() => document.activeElement.matches('[data-product="ghk_cu"] .details-button')));
  await page.locator('#q').fill('Tesofensine');
  await page.locator('.details-button').click();
  check('Missing Tesofensine volume is stated', (await page.locator('#mVols').textContent()).includes('не указана') && await page.locator('#mAdd').isDisabled());
  await page.locator('#mClose').click();
  await page.locator('#clearFilters').click();
  await page.locator('#cartOpen').click();
  check('Cart is empty and checkout is disabled', await page.locator('#drawer').isVisible() && await page.locator('#checkout').isDisabled() && (await page.locator('#cartCount').textContent()) === '0');
  await page.keyboard.press('Escape');
  await page.locator('#q').fill('Adipotide');
  await page.locator('#variant').selectOption('4');
  check('Theme switching preserves filters and data', await page.locator('.card').count() === 1 && await page.locator('#q').inputValue() === 'Adipotide' && await page.locator('body').getAttribute('data-v') === '4');
  await page.locator('#clearFilters').click();
  await page.locator('#tabBox').click();
  check('Box tab opens the real dieline', await page.locator('#packBox').isVisible() && !await page.locator('#packPresentation').isVisible());
  await page.keyboard.press('ArrowRight');
  check('Packaging tabs support keyboard', await page.locator('#packLabel').isVisible() && await page.locator('#tabLabel').getAttribute('aria-selected') === 'true');
  await page.keyboard.press('Home');
  check('Packaging Home key', await page.locator('#packPresentation').isVisible());
  const imageResults = await page.evaluate(async () => {
    const paths = [...new Set([...window.CATALOG.products.map(p => p.image), ...[...document.querySelectorAll('img[src]')].map(img => img.getAttribute('src'))])];
    return Promise.all(paths.map(path => new Promise(resolve => { const image = new Image(); image.onload = () => resolve({path, ok:true}); image.onerror = () => resolve({path, ok:false}); image.src = path; })));
  });
  check('All product and packaging images load', imageResults.every(i => i.ok), imageResults.filter(i => !i.ok));
  const responsive = [];
  for (const width of [320,390,768,1440]) {
    await page.setViewportSize({width,height:1000});
    for (let id=0;id<11;id++) {
      await page.locator('#variant').selectOption(String(id));
      const metrics = await page.evaluate(() => {
        const viewport = document.documentElement.clientWidth;
        return {viewport,docWidth:document.documentElement.scrollWidth,cards:document.querySelectorAll('.card').length,clip:[...document.querySelectorAll('.card,.card-info,.card-footer,.pack-spec,.header-inner,.filter-row')].filter(el => el.scrollWidth > el.clientWidth + 1).map(el => ({class:el.className,width:el.clientWidth,scroll:el.scrollWidth}))};
      });
      check(`Responsive ${width}px / variant ${id+1}`, metrics.docWidth <= metrics.viewport + 1 && metrics.cards === 81 && metrics.clip.length === 0,metrics);
      responsive.push({width,variant:id+1,overflow:metrics.docWidth - metrics.viewport});
    }
  }
  await page.setViewportSize({width:390,height:1000});
  await page.locator('#categoryToggle').click();
  check('Mobile categories expand', await page.locator('#categoryPanel').isVisible());
  await page.locator('[data-category="kapsuly"]').click();
  check('Mobile category closes and filters', !await page.locator('#categoryPanel').isVisible() && await page.locator('.card').count() === source.products.filter(p=>p.category==='kapsuly').length);
  await page.locator('#clearFilters').click();
  await page.locator('#menuOpen').click();
  check('Mobile menu opens', await page.locator('#menuOpen').getAttribute('aria-expanded') === 'true');
  await page.locator('#primaryNav a[href="#pack"]').click();
  check('Mobile navigation closes menu', await page.locator('#menuOpen').getAttribute('aria-expanded') === 'false');
  await page.locator('#searchShortcut').click();
  check('Search shortcut focuses the search field', await page.evaluate(() => document.activeElement.id === 'q'));
  await page.keyboard.press('Escape');
  for (let id=0;id<11;id++) {
    const number=String(id+1).padStart(2,'0');
    await page.goto(base + `concept-5-${number}.html`);
    await page.locator('.card').first().waitFor();
    check('Numbered URL ' + number, await page.locator('body').getAttribute('data-v') === String(id));
    await page.setViewportSize({width:1440,height:1000});
    await page.evaluate(() => scrollTo(0,0));
    await page.screenshot({path:output+number+'-desktop.jpg',type:'jpeg',quality:78});
    await page.setViewportSize({width:390,height:1000});
    await page.evaluate(() => document.querySelector('#catalog').scrollIntoView({block:'start',behavior:'instant'}));
    await page.screenshot({path:output+number+'-mobile.jpg',type:'jpeg',quality:80});
  }
  await page.goto(base + 'concept-5-catalog.html');
  await page.setViewportSize({width:1440,height:1000});
  await page.locator('#tabBox').click();
  await page.locator('.pack-section').screenshot({path:output+'packaging.png'});
  const timing = await page.evaluate(() => {
    const start=performance.now(); const select=document.querySelector('#sort');
    for(let i=0;i<5;i++){select.value=i%2?'asc':'desc';select.dispatchEvent(new Event('change'));}
    return (performance.now()-start)/5;
  });
  check('No page or console errors', errors.length === 0,errors);
  check('No failed network requests', failedRequests.length === 0,failedRequests);
  return {passed:checks.length,failed:checks.filter(c=>!c.passed),checks,responsive,imageCount:imageResults.length,errors,failedRequests,averageRenderMilliseconds:timing,previews:23};
}
