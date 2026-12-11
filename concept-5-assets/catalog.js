(() => {
  'use strict';
  const $ = selector => document.querySelector(selector);
  const $$ = selector => [...document.querySelectorAll(selector)];
  const html = value => String(value).replace(/[&<>"']/g, char => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
  const money = value => new Intl.NumberFormat('ru-RU').format(value) + ' ₽';
  const volumeText = value => String(value).replace(/(\d)(мг|мл)/g, '$1 $2').replace(/\//g, ' / ');
  const normalize = value => String(value).toLocaleLowerCase('ru').replace(/ё/g, 'е').replace(/[^\p{L}\p{N}]/gu, '');
  const source = window.CATALOG;
  const copy = window.CONCEPT5_COPY;
  if (!source?.products?.length || !source?.categories?.length || !copy) {
    $('#loadError').hidden = false;
    $('#results').textContent = 'Каталог недоступен';
    return;
  }
  const stockText = {in:'В наличии', low:'Осталось немного', out:'Нет в наличии'};
  const categoryName = slug => copy.categories[slug] || source.categories.find(item => item.slug === slug)?.name || slug;
  const displayName = name => name.replace(/^КАПСУЛЫ\s/, 'Капсулы ').replace(/^СПРЕЙ\s/, 'Спрей ').replace(/\s*\(Косметическое сырье\)/i, '');
  const products = source.products.map((product, index) => ({
    ...product, index, displayName:displayName(product.name),
    summary:copy.summaries[product.id] || 'Характеристики и назначение уточняются по документации позиции.',
    search:normalize([product.name, product.id, categoryName(product.category), source.categories.find(c => c.slug === product.category)?.name, copy.summaries[product.id], copy.aliases[product.id]].join(' '))
  }));
  const variants = [
    {id:0, name:'Основной', label:'01 — Основной', title:'Внимание к деталям.\nЯсность в выборе.', sub:'Пептиды, косметические компоненты и исследовательские соединения. Всё важное о каждой позиции — в одном каталоге.'},
    {id:1, name:'Шалфей', label:'02 — Шалфей', title:'Точный выбор.\nСпокойный ритм.', sub:'Природная палитра, открытая сетка и ясные детали. Знакомьтесь с ассортиментом в своём темпе.'},
    {id:2, name:'Тёплая бумага', label:'03 — Тёплая бумага', title:'Собрано с вниманием\nк деталям.', sub:'Тёплые оттенки и спокойная типографика. Название, фасовка и цена помогают быстро сравнить позиции.'},
    {id:3, name:'Ночная лаборатория', label:'04 — Ночная лаборатория', title:'Всё важное —\nна первом плане.', sub:'Глубокий зелёный и точные акценты. Собственные фотографии и короткие описания каждой позиции.'},
    {id:4, name:'Чёрное золото', label:'05 — Чёрное золото', title:'Один характер.\nДо последней детали.', sub:'Глубокий чёрный, тёплое золото и сдержанная композиция. Каталог продолжает характер фирменной упаковки.'},
    {id:5, name:'Светлый', label:'06 — Светлый', title:'Больше пространства\nдля ясного выбора.', sub:'Чистый фон и свободные отступы. Находите нужное по названию, компоненту или категории.'},
    {id:6, name:'Тёмный', label:'07 — Тёмный', title:'Детали, которые\nлегко заметить.', sub:'Графитовая палитра и мягкий синий акцент. Каждый параметр находится на своём месте.'},
    {id:7, name:'Точный список', label:'08 — Точный список', title:'Сравнивать\nстало проще.', sub:'Фото, название, фасовка и цена выстроены в строки. Удобный формат для знакомства с большим каталогом.'},
    {id:8, name:'Спецификация', label:'09 — Спецификация', title:'Каждой позиции —\nясная структура.', sub:'Холодная палитра и компактная сетка. Быстрый поиск и точные параметры без лишних деталей.'},
    {id:9, name:'Мята', label:'10 — Мята', title:'Лёгкий взгляд\nна каталог.', sub:'Светлая зелень, мягкие формы и собственные фотографии. Нужное находится в несколько движений.'},
    {id:10, name:'Графит', label:'11 — Графит', title:'Сдержанный характер.\nПродуманные детали.', sub:'Графит и шампанское золото. Собранный интерфейс, в котором удобно знакомиться с каждой позицией.'}
  ];
  let state = {q:'', category:'all', sort:'pop', stock:false, variant:0};
  let cart = [];
  let selected = null;
  let toastTimer;
  const cartKey = 'pepstore-concept5-cart-v2';

  function visibleProducts() {
    const query = normalize(state.q);
    const filtered = products.filter(p => (state.category === 'all' || p.category === state.category) && (!state.stock || ['in','low'].includes(p.stock)) && (!query || p.search.includes(query)));
    const compares = {pop:(a,b) => a.index-b.index, asc:(a,b) => a.price-b.price, desc:(a,b) => b.price-a.price, name:(a,b) => a.displayName.localeCompare(b.displayName,'ru')};
    return [...filtered].sort(compares[state.sort] || compares.pop);
  }
  function renderCategories() {
    const activeButton = document.activeElement?.closest('#categories [data-category]');
    const restoreCategory = activeButton?.dataset.category;
    const categories = [{slug:'all', name:'Все товары'}, ...source.categories];
    $('#categories').innerHTML = categories.map(c => `<button class="category" data-category="${html(c.slug)}" aria-pressed="${state.category === c.slug}"><span>${html(c.slug === 'all' ? c.name : categoryName(c.slug))}</span><span>${c.slug === 'all' ? products.length : products.filter(p => p.category === c.slug).length}</span></button>`).join('');
    $('#activeCategory').textContent = state.category === 'all' ? 'Все товары' : categoryName(state.category);
    if (restoreCategory) $(`#categories [data-category="${CSS.escape(restoreCategory)}"]`)?.focus();
  }
  function volumesHTML(product) {
    const shown = product.volumes.slice(0, 2);
    return shown.map(v => `<span class="volume">${html(volumeText(v))}</span>`).join('') + (product.volumes.length > 2 ? `<span class="volume">+${product.volumes.length - 2}</span>` : '') + (!shown.length ? '<span class="volume">Фасовка уточняется</span>' : '');
  }
  function cardHTML(product, index) {
    const priceNote = product.volumes.length > 1 ? 'базовая фасовка' : 'цена каталога';
    return `<article class="card" data-product="${html(product.id)}" data-price="${product.price}" data-stock="${html(product.stock)}">
      <button class="product-photo" data-open="${html(product.id)}" aria-label="Открыть ${html(product.displayName)}"><span class="photo-number" aria-hidden="true">${String(product.index + 1).padStart(2,'0')}</span><img src="${html(product.image)}" alt="${html(product.name)} — фото PepStore.lab" width="400" height="400" loading="${index < 3 ? 'eager' : 'lazy'}" decoding="async"></button>
      <div class="card-info"><span class="card-category">${html(categoryName(product.category))}</span><h3><button class="name-button" data-open="${html(product.id)}">${html(product.displayName)}</button></h3><p class="card-description">${html(product.summary)}</p><div class="volumes">${volumesHTML(product)}</div><span class="stock ${html(product.stock)}">${html(stockText[product.stock] || 'Наличие уточняется')}</span><div class="card-footer"><span class="price">${money(product.price)}<small>${priceNote}</small></span><button class="details-button" data-open="${html(product.id)}">Подробнее</button></div></div></article>`;
  }
  function render() {
    const list = visibleProducts();
    $('#results').textContent = `Показано ${list.length} из ${products.length}`;
    $('#clearFilters').hidden = !state.q && state.category === 'all' && !state.stock && state.sort === 'pop';
    $('#grid').hidden = list.length === 0;
    $('#empty').hidden = list.length > 0;
    $('#emptyTitle').textContent = state.stock ? 'Нет товаров с выбранным наличием' : 'Ничего не найдено';
    $('#emptyMessage').textContent = state.stock ? 'Снимите фильтр «Только в наличии», чтобы посмотреть весь ассортимент.' : 'Попробуйте другое название или выберите другую категорию.';
    $('#grid').innerHTML = list.map(cardHTML).join('');
  }
  function setVariant(id, updateURL = true) {
    const variant = variants.find(v => v.id === id);
    if (!variant) return;
    state = {...state, variant:id};
    document.body.dataset.v = String(id);
    $('#variant').value = String(id);
    $('#heroTitle').innerHTML = variant.title.split('\n').map(html).join('<br>');
    $('#heroSub').textContent = variant.sub;
    document.title = `PepStore.lab — ${variant.label}, концепция 5`;
    if (updateURL) {
      const url = new URL(location.href);
      url.searchParams.set('variant', id);
      try { history.replaceState(null, '', url); } catch { /* Some file viewers restrict history. */ }
    }
  }
  function resetFilters() {
    state = {...state, q:'', category:'all', sort:'pop', stock:false};
    $('#q').value = ''; $('#sort').value = 'pop'; $('#inStock').checked = false;
    renderCategories(); render();
  }
  function showProduct(id) {
    const product = products.find(p => p.id === id);
    if (!product) return;
    selected = {id, volume:product.volumes[0] || ''};
    $('#mImg').src = product.image; $('#mImg').alt = product.name;
    $('#mCat').textContent = categoryName(product.category);
    $('#mName').textContent = product.displayName;
    $('#mStock').className = `stock ${product.stock}`;
    $('#mStock').textContent = stockText[product.stock] || 'Наличие уточняется';
    $('#mDesc').textContent = product.summary;
    $('#mVols').innerHTML = product.volumes.length ? product.volumes.map((v,i) => `<button class="volume-option" data-volume="${html(v)}" aria-pressed="${i === 0}">${html(volumeText(v))}</button>`).join('') : '<span class="small-note">Фасовка в каталоге не указана.</span>';
    $('#mVolumeNote').textContent = product.volumes.length > 1 ? 'В каталоге указана одна базовая цена. Стоимость остальных фасовок нужно уточнить.' : 'Количество вещества или объём указаны так, как в каталоге.';
    const terms = Object.entries(copy.glossary).filter(([term]) => `${product.summary} ${categoryName(product.category)}`.toLocaleLowerCase('ru').includes(term.toLocaleLowerCase('ru')));
    $('#mNote').textContent = terms.map(([term, meaning]) => `${term} ${meaning}`).join(' ') || 'Характеристики уточняются по документации позиции.';
    renderSelection(product);
    $('#modal').showModal();
  }
  function renderSelection(product) {
    const base = !product.volumes.length || selected.volume === product.volumes[0];
    const available = ['in','low'].includes(product.stock);
    $('#mPrice').textContent = base ? money(product.price) : 'Цена уточняется';
    $('#mAdd').disabled = !available || !base || !selected.volume;
    $('#mAdd').textContent = !available ? 'Нет в наличии' : !base ? 'Цена уточняется' : !selected.volume ? 'Фасовка уточняется' : 'В корзину';
    $$('#mVols button').forEach(button => button.setAttribute('aria-pressed', String(button.dataset.volume === selected.volume)));
  }
  function saveCart() {
    try { localStorage.setItem(cartKey, JSON.stringify(cart)); } catch { /* Preview also works without browser storage. */ }
  }
  function addToCart() {
    const product = products.find(p => p.id === selected?.id);
    if (!product || !['in','low'].includes(product.stock) || selected.volume !== product.volumes[0]) return;
    const key = `${product.id}:${selected.volume}`;
    cart = cart.some(item => item.key === key) ? cart.map(item => item.key === key ? {...item, qty:Math.min(99,item.qty + 1)} : item) : [...cart, {key, id:product.id, volume:selected.volume, qty:1}];
    saveCart(); renderCart(); $('#modal').close(); toast('Добавлено в корзину');
  }
  function renderCart() {
    const activeQuantity = document.activeElement?.closest('#cartItems [data-quantity]');
    const restoreKey = activeQuantity?.dataset.key;
    const restoreDirection = activeQuantity?.dataset.quantity;
    const total = cart.reduce((sum,item) => sum + products.find(p => p.id === item.id).price * item.qty, 0);
    $('#cartCount').textContent = cart.reduce((sum,item) => sum + item.qty, 0);
    $('#cartTotal').textContent = money(total);
    $('#checkout').disabled = !cart.length;
    $('#cartItems').innerHTML = cart.length ? cart.map(item => {
      const product = products.find(p => p.id === item.id);
      return `<article class="cart-item"><img src="${html(product.image)}" alt="" width="52" height="64"><div><h3>${html(product.displayName)}</h3><small>${html(volumeText(item.volume))} / ${money(product.price)}</small><div class="quantity"><button data-quantity="-1" data-key="${html(item.key)}" aria-label="Уменьшить количество ${html(product.displayName)}">−</button><span>${item.qty}</span><button data-quantity="1" data-key="${html(item.key)}" aria-label="Увеличить количество ${html(product.displayName)}" ${item.qty >= 99 ? 'disabled' : ''}>+</button></div></div></article>`;
      }).join('') : '<div class="cart-empty"><p>Корзина пока пуста</p><button class="button secondary" id="cartBrowse">Вернуться в каталог</button></div>';
    if (restoreKey) {
      const replacement = $(`#cartItems [data-key="${CSS.escape(restoreKey)}"][data-quantity="${restoreDirection}"]`) || $('#cartItems [data-quantity]') || $('#cartClose');
      replacement.focus();
    }
  }
  function restoreCart() {
    try {
      const saved = JSON.parse(localStorage.getItem(cartKey) || '[]');
      cart = Array.isArray(saved) ? saved.filter(item => item && typeof item.id === 'string' && Number.isInteger(item.qty) && item.qty > 0 && item.qty <= 99 && products.some(p => p.id === item.id && ['in','low'].includes(p.stock) && item.volume === p.volumes[0])).map(item => ({id:item.id, volume:item.volume, qty:item.qty, key:`${item.id}:${item.volume}`})).filter((item,index,list) => list.findIndex(p => p.key === item.key) === index) : [];
    } catch { cart = []; }
  }
  function toast(message) {
    if ($('#drawer').open) {
      $('#cartStatus').textContent = message;
      $('#cartStatus').hidden = false;
      clearTimeout(toastTimer);
      toastTimer = setTimeout(() => { $('#cartStatus').hidden = true; }, 2400);
      return;
    }
    $('#toast').textContent = message; $('#toast').classList.add('visible');
    clearTimeout(toastTimer); toastTimer = setTimeout(() => $('#toast').classList.remove('visible'), 2400);
  }
  function setPackView(name, focus = false) {
    const ids = {presentation:'packPresentation', box:'packBox', label:'packLabel'};
    if (!ids[name]) return;
    $$('.pack-tabs button').forEach(button => {
      const active = button.dataset.pack === name;
      button.setAttribute('aria-selected', String(active)); button.tabIndex = active ? 0 : -1;
      if (focus && active) button.focus();
    });
    Object.entries(ids).forEach(([key,id]) => { $(`#${id}`).hidden = key !== name; });
  }
  function closeMenu() { $('#primaryNav').classList.remove('expanded'); $('#menuOpen').setAttribute('aria-expanded', 'false'); }
  function searchShortcut() {
    if ($('#modal').open || $('#drawer').open) return;
    $('#q').scrollIntoView({block:'center', behavior:'instant'}); $('#q').focus();
  }
  $('#variant').innerHTML = variants.map(v => `<option value="${v.id}">${v.label}</option>`).join('');
  $('#variant').addEventListener('change', event => setVariant(Number(event.target.value)));
  $('#q').addEventListener('input', event => { state = {...state, q:event.target.value}; render(); });
  $('#sort').addEventListener('change', event => { state = {...state, sort:event.target.value}; render(); });
  $('#inStock').addEventListener('change', event => { state = {...state, stock:event.target.checked}; render(); });
  $('#categories').addEventListener('click', event => {
    const button = event.target.closest('[data-category]'); if (!button) return;
    state = {...state, category:button.dataset.category}; renderCategories(); render();
    $('#categoryPanel').classList.remove('open'); $('#categoryToggle').setAttribute('aria-expanded','false');
    if (matchMedia('(max-width:700px)').matches) $('#categoryToggle').focus();
  });
  $('#categoryToggle').addEventListener('click', () => {
    const open = $('#categoryPanel').classList.toggle('open'); $('#categoryToggle').setAttribute('aria-expanded', String(open));
  });
  $('#grid').addEventListener('click', event => { const button = event.target.closest('[data-open]'); if (button) showProduct(button.dataset.open); });
  $('#mVols').addEventListener('click', event => {
    const button = event.target.closest('[data-volume]'); if (!button || !selected) return;
    selected = {...selected, volume:button.dataset.volume}; renderSelection(products.find(p => p.id === selected.id));
  });
  $('#mAdd').addEventListener('click', addToCart);
  $('#mClose').onclick = $('#mClose2').onclick = () => $('#modal').close();
  $('#cartOpen').onclick = () => { $('#toast').classList.remove('visible'); $('#drawer').showModal(); };
  $('#cartClose').onclick = () => $('#drawer').close();
  $('#drawer').addEventListener('close', () => { clearTimeout(toastTimer); $('#cartStatus').hidden = true; });
  $('#cartItems').addEventListener('click', event => {
    if (event.target.closest('#cartBrowse')) { $('#drawer').close(); searchShortcut(); return; }
    const button = event.target.closest('[data-quantity]'); if (!button) return;
    cart = cart.map(item => item.key === button.dataset.key ? {...item, qty:Math.min(99,item.qty + Number(button.dataset.quantity))} : item).filter(item => item.qty > 0);
    saveCart(); renderCart();
  });
  $('#checkout').onclick = () => toast('Это макет. Заявка не отправляется.');
  ['#resetBtn','#clearFilters'].forEach(selector => { $(selector).onclick = resetFilters; });
  $('#searchShortcut').onclick = searchShortcut;
  $('#menuOpen').onclick = () => { const open = $('#primaryNav').classList.toggle('expanded'); $('#menuOpen').setAttribute('aria-expanded', String(open)); };
  $('#primaryNav').addEventListener('click', closeMenu);
  $$('.pack-tabs button').forEach(button => { button.onclick = () => setPackView(button.dataset.pack); });
  $('.pack-tabs').addEventListener('keydown', event => {
    const keys = ['ArrowLeft','ArrowRight','Home','End']; if (!keys.includes(event.key)) return;
    event.preventDefault(); const buttons = $$('.pack-tabs button');
    const index = buttons.indexOf(document.activeElement);
    const next = event.key === 'Home' ? 0 : event.key === 'End' ? buttons.length - 1 : (index + (event.key === 'ArrowRight' ? 1 : -1) + buttons.length) % buttons.length;
    setPackView(buttons[next].dataset.pack, true);
  });
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape') closeMenu();
    if (event.key === '/' && !event.ctrlKey && !event.metaKey && !['INPUT','TEXTAREA','SELECT'].includes(document.activeElement.tagName)) { event.preventDefault(); searchShortcut(); }
  });
  ['#modal','#drawer'].forEach(selector => $(selector).addEventListener('click', event => {
    if (event.target !== $(selector)) return;
    const rect = $(selector).getBoundingClientRect();
    if (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom) $(selector).close();
  }));
  $('#glossList').innerHTML = Object.entries(copy.glossary).map(([term,meaning]) => `<div><dt>${html(term)}</dt><dd>${html(meaning)}</dd></div>`).join('');
  $('#productCount').textContent = `${products.length} позиция`;
  const queryVariant = new URL(location.href).searchParams.get('variant');
  const defaultVariant = Number(document.body.dataset.defaultVariant || 0);
  setVariant(queryVariant !== null && /^\d+$/.test(queryVariant) && variants.some(v => v.id === Number(queryVariant)) ? Number(queryVariant) : defaultVariant, false);
  restoreCart(); renderCategories(); render(); renderCart();
})();
