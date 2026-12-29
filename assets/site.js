(() => {
  const $ = (selector, root = document) => root.querySelector(selector);
  const clamp = (n) => Math.min(100, Math.max(0, n));

  // Prices: show the ranges for the chosen severity.
  document.addEventListener('change', (event) => {
    if (!event.target.matches('[data-severity]')) return;
    const block = event.target.closest('[data-service-block]');
    block.querySelectorAll('[data-panel]').forEach((panel) => { panel.hidden = panel.dataset.panel !== event.target.value; });
  });

  // Before / after sliders.
  const setCompare = (compare, percent) => {
    compare.style.setProperty('--at', `${percent}%`);
    $('input', compare).value = percent;
  };
  let dragging = null;
  const drag = (event) => {
    const box = dragging.getBoundingClientRect();
    setCompare(dragging, clamp(((event.clientX - box.left) / box.width) * 100));
  };
  document.addEventListener('pointerdown', (event) => {
    const compare = event.target.closest?.('[data-compare]');
    if (!compare || event.button !== 0) return;
    dragging = compare;
    compare.setPointerCapture(event.pointerId);
    if (event.pointerType === 'mouse') drag(event);
  });
  document.addEventListener('pointermove', (event) => { if (dragging) drag(event); });
  const release = () => { dragging = null; };
  document.addEventListener('pointerup', (event) => { if (dragging) drag(event); release(); });
  document.addEventListener('pointercancel', release); // The visitor is scrolling the page instead.
  document.addEventListener('input', (event) => {
    const compare = event.target.closest('[data-compare]');
    if (compare) setCompare(compare, Number(event.target.value));
  });

  // Videos open in a large player and only load when tapped.
  const player = $('#player');
  const closePlayer = () => player.close();
  document.addEventListener('click', (event) => {
    const button = event.target.closest('[data-player]');
    if (!button) return;
    const frame = document.createElement('iframe');
    frame.src = button.dataset.player;
    frame.title = button.getAttribute('aria-label');
    frame.allow = 'autoplay; encrypted-media; picture-in-picture; fullscreen';
    frame.allowFullscreen = true;
    $('#player-frame').replaceChildren(frame);
    $('#player-link').href = button.dataset.watch;
    $('#player-link').textContent = `Open in ${button.dataset.platform}`;
    player.showModal();
  });
  $('#player-close').addEventListener('click', closePlayer);
  player.addEventListener('click', (event) => { if (event.target === player) closePlayer(); });
  player.addEventListener('close', () => $('#player-frame').replaceChildren());

  // Question and answer box. Delegated, so it keeps working after the page updates itself.
  const say = (text, who) => {
    const bubble = document.createElement('p');
    bubble.className = who;
    bubble.textContent = text;
    $('.chat-log').append(bubble);
    bubble.scrollIntoView({ block: 'nearest' });
  };
  const toggleChat = () => {
    const panel = $('#chat-panel');
    panel.hidden = !panel.hidden;
    $('.chat-open').setAttribute('aria-expanded', String(!panel.hidden));
    (panel.hidden ? $('.chat-open') : $('.chat-form input')).focus();
  };
  document.addEventListener('click', (event) => {
    if (event.target.closest('[data-chat-toggle]')) return toggleChat();
    const ask = event.target.closest('[data-ask]');
    if (!ask) return;
    say(ask.textContent, 'chat-me');
    say(ask.dataset.answer, 'chat-them');
  });
  document.addEventListener('keydown', (event) => { if (event.key === 'Escape' && !$('#chat-panel').hidden) toggleChat(); });
  document.addEventListener('submit', (event) => {
    if (!event.target.matches('.chat-form')) return;
    event.preventDefault();
    const input = $('input', event.target);
    const typed = input.value.trim();
    if (!typed) return;
    // The answer sharing the most words with the question wins.
    const words = typed.toLowerCase().match(/[a-z]+/g) || [];
    const score = (button) => button.dataset.words.split(' ').filter((key) => words.some((w) => w === key || (key.length > 3 && w.startsWith(key)))).length;
    const [best] = [...document.querySelectorAll('[data-ask]')].sort((a, b) => score(b) - score(a));
    say(typed, 'chat-me');
    say(score(best) ? best.dataset.answer : $('#chat-panel').dataset.fallback, 'chat-them');
    input.value = '';
  });

  // Booking page: dates from today to one year ahead.
  const bookForm = $('#book-form');
  if (bookForm) {
    const day = (date) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
    const today = new Date();
    const last = new Date(today);
    last.setFullYear(last.getFullYear() + 1);
    const { date } = bookForm.elements;
    date.min = day(today);
    date.max = day(last);
    bookForm.addEventListener('submit', (event) => {
      event.preventDefault();
      const value = (name) => bookForm.elements[name].value.trim();
      const problem = (!value('service') && 'Please choose a service.')
        || ((!value('date') || value('date') < date.min || value('date') > date.max) && 'Please choose a date within the next year.')
        || (!value('time') && 'Please choose a time.')
        || (!value('name') && 'Please enter your name.')
        || (!value('address') && 'Please tell us your vehicle or property address.');
      $('#book-error').hidden = !problem;
      $('#book-error').textContent = problem || '';
      if (problem) return;
      const service = bookForm.querySelector('[name="service"]:checked').nextElementSibling.textContent;
      const lines = ['Booking request', `Service: ${service}`, `Date: ${value('date')}`, `Time: ${value('time')}`, `Name: ${value('name')}`, `Vehicle/address: ${value('address')}`];
      if (value('notes')) lines.push(`Notes: ${value('notes')}`);
      location.href = `sms:${bookForm.dataset.sms}?&body=${encodeURIComponent(lines.join('\n'))}`;
      $('#book-hint').hidden = false;
    });
  }

  // Quote request form.
  const form = $('#quote-form');
  if (!form) return; // Only the front page has the quote form and the parts below.
  const done = $('#quote-done');
  const errorBox = $('#form-error');
  const photoInput = $('#photo-input');
  const MAX_PHOTOS = 3;
  const MAX_BYTES = 5 * 1024 * 1024;
  let photos = [];

  document.addEventListener('click', (event) => {
    const link = event.target.closest('[data-quote]');
    if (!link) return;
    if (done && !done.hidden) startAgain();
    form.elements.service.value = link.dataset.quote;
  });

  function showError(message, field) {
    form.querySelectorAll('.has-error').forEach((el) => el.classList.remove('has-error'));
    errorBox.hidden = !message;
    errorBox.textContent = message || '';
    const holder = message && field && $(`[data-field="${field}"]`, form);
    if (!holder) return;
    holder.classList.add('has-error');
    $('input, textarea', holder).focus({ preventScroll: true });
    holder.scrollIntoView({ block: 'center' });
  }

  function drawPhotos() {
    $('#photo-list').replaceChildren(...photos.map((photo, i) => {
      const item = document.createElement('div');
      item.className = 'photo-item';
      const image = new Image();
      image.src = photo.preview;
      image.alt = `Your photo ${i + 1}`;
      const remove = document.createElement('button');
      remove.type = 'button';
      remove.textContent = '×';
      remove.setAttribute('aria-label', `Remove photo ${i + 1}`);
      remove.addEventListener('click', () => {
        URL.revokeObjectURL(photo.preview);
        photos = photos.filter((p) => p !== photo);
        drawPhotos();
        showError('');
        photoInput.focus();
      });
      item.append(image, remove);
      return item;
    }));
    $('#photo-add').hidden = photos.length >= MAX_PHOTOS;
  }

  photoInput?.addEventListener('change', () => {
    let problem = '';
    for (const file of photoInput.files) {
      if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) problem = 'Photos must be JPG, PNG or WebP files.';
      else if (file.size > MAX_BYTES) problem = `“${file.name}” is over 5 MB. Please choose a smaller photo.`;
      else if (photos.length >= MAX_PHOTOS) problem = 'You can add up to 3 photos.';
      else photos.push({ file, preview: URL.createObjectURL(file) });
    }
    photoInput.value = '';
    drawPhotos();
    showError(problem, problem && 'photos');
  });

  function textRequest() {
    const value = (name) => form.elements[name].value.trim();
    if (!value('service')) return showError('Please choose a service.', 'service');
    if (!value('name')) return showError('Please enter your name.', 'name');
    if (!value('address')) return showError('Please tell us your vehicle or property address.', 'address');
    showError('');
    const service = form.querySelector('[name="service"]:checked').nextElementSibling.textContent;
    const lines = ['Quote request', `Name: ${value('name')}`, `Service: ${service}`, `Vehicle/address: ${value('address')}`];
    if (value('notes')) lines.push(`Notes: ${value('notes')}`);
    location.href = `sms:${form.dataset.sms}?&body=${encodeURIComponent(lines.join('\n'))}`;
    $('#sms-hint').hidden = false;
  }

  function findProblem() {
    const value = (name) => form.elements[name].value.trim();
    if (!value('service')) return ['Please choose a service.', 'service'];
    if (!value('name')) return ['Please enter your name.', 'name'];
    if (value('phone').replace(/\D/g, '').length < 10) return ['Please enter a phone number with area code, like (612) 555-0148.', 'phone'];
    if (!value('address')) return ['Please enter the property address.', 'address'];
    return null;
  }

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    if (form.dataset.sms) return textRequest();
    const problem = findProblem();
    if (problem) return showError(...problem);
    showError('');
    const button = $('button[type="submit"]', form);
    const label = button.textContent;
    button.disabled = true;
    button.textContent = 'Sending…';
    try {
      const body = new FormData(form);
      photos.forEach(({ file }) => body.append('photos', file));
      const response = await fetch('/quote', { method: 'POST', body });
      const answer = await response.json().catch(() => ({}));
      if (!response.ok) return showError(answer.message || 'Something went wrong. Please try again.', answer.field);
      $('#done-name').textContent = form.elements.name.value.trim();
      $('#done-phone').textContent = form.elements.phone.value.trim();
      form.hidden = true;
      $('#quote .section-head').hidden = true;
      done.hidden = false;
      done.focus({ preventScroll: true });
      $('#quote').scrollIntoView();
    } catch {
      showError('We could not send your request. Check your connection and try again, or call us.');
    } finally {
      button.disabled = false;
      button.textContent = label;
    }
  });

  function startAgain() {
    form.reset();
    photos.forEach((p) => URL.revokeObjectURL(p.preview));
    photos = [];
    drawPhotos();
    done.hidden = true;
    form.hidden = false;
    $('#quote .section-head').hidden = false;
  }
  $('#quote-again')?.addEventListener('click', startAgain);

  // The call bar steps aside while the hero buttons or the form are on screen.
  const covered = new Set();
  const watcher = new IntersectionObserver((entries) => {
    entries.forEach((e) => (e.isIntersecting ? covered.add(e.target.id) : covered.delete(e.target.id)));
    placeCallBar();
  }, { rootMargin: '-60px 0px 0px' });
  const placeCallBar = () => $('#call-bar').classList.toggle('is-away', covered.size > 0);
  const watchSections = () => {
    watcher.disconnect();
    covered.clear();
    ['#top', '#quote'].forEach((id) => watcher.observe($(id)));
  };
  watchSections();

  // Pick up changes saved in the editor without the visitor refreshing, leaving the form alone.
  const root = document.documentElement;
  async function refresh() {
    if (document.hidden || dragging) return;
    try {
      const { version } = await (await fetch('/site-version', { cache: 'no-store' })).json();
      if (String(version) === root.dataset.version) return;
      const fresh = new DOMParser().parseFromString(await (await fetch('/', { cache: 'no-store' })).text(), 'text/html');
      fresh.querySelectorAll('[data-live]').forEach((part) => {
        const current = document.getElementById(part.id);
        if (current.outerHTML !== part.outerHTML) current.replaceWith(document.adoptNode(part));
      });
      document.title = fresh.title;
      root.dataset.season = fresh.documentElement.dataset.season;
      root.dataset.version = fresh.documentElement.dataset.version;
      watchSections();
    } catch { /* Offline for a moment: try again next time. */ }
  }
  if (root.dataset.version) {
    setInterval(refresh, 4000);
    document.addEventListener('visibilitychange', refresh);
  }
})();
