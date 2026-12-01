'use strict';

// Store the API root in one place so it is easy to change later.
const API_BASE = 'https://bible-api.com';
// Cache API responses in memory to reduce requests and respect the API rate limit.
const responseCache = new Map();
// Keep the current passage, random verse, and library metadata available to controls.
let currentPassage = null;
let currentVerses = [];
let currentBooks = [];
let currentTranslations = [];
let currentRandomVerse = null;
let currentChapterContext = null;
let toastTimer = null;
// Track the API cooldown after a rate-limit response (HTTP 429).
let rateLimitUntil = 0;
let rateLimitTimer = null;

const STORAGE_KEYS = {
  favorites: 'bibleExplorerFavorites',
  translation: 'bibleExplorerTranslation',
  fontScale: 'bibleExplorerFontScale'
};

// Keep all DOM references together for easier maintenance.
const elements = {
  referenceForm: document.querySelector('#referenceForm'),
  referenceInput: document.querySelector('#referenceInput'),
  quickTopics: document.querySelector('#quickTopics'),
  translationSelect: document.querySelector('#translationSelect'),
  testamentSelect: document.querySelector('#testamentSelect'),
  bookSelect: document.querySelector('#bookSelect'),
  chapterSelect: document.querySelector('#chapterSelect'),
  loadChapterBtn: document.querySelector('#loadChapterBtn'),
  browserStatus: document.querySelector('#browserStatus'),
  resultsTitle: document.querySelector('#resultsTitle'),
  resultsSubtitle: document.querySelector('#resultsSubtitle'),
  resultActions: document.querySelector('#resultActions'),
  fontDecreaseBtn: document.querySelector('#fontDecreaseBtn'),
  fontIncreaseBtn: document.querySelector('#fontIncreaseBtn'),
  verseTools: document.querySelector('#verseTools'),
  verseSearchInput: document.querySelector('#verseSearchInput'),
  verseSortSelect: document.querySelector('#verseSortSelect'),
  verseRangeSelect: document.querySelector('#verseRangeSelect'),
  verseList: document.querySelector('#verseList'),
  chapterPager: document.querySelector('#chapterPager'),
  prevChapterBtn: document.querySelector('#prevChapterBtn'),
  nextChapterBtn: document.querySelector('#nextChapterBtn'),
  resultsFooter: document.querySelector('#resultsFooter'),
  randomScopeSelect: document.querySelector('#randomScopeSelect'),
  randomBookSelect: document.querySelector('#randomBookSelect'),
  randomVerseBtn: document.querySelector('#randomVerseBtn'),
  randomVerseCard: document.querySelector('#randomVerseCard'),
  randomVerseText: document.querySelector('#randomVerseText'),
  randomVerseReference: document.querySelector('#randomVerseReference'),
  randomVerseTranslation: document.querySelector('#randomVerseTranslation'),
  randomCardActions: document.querySelector('#randomCardActions'),
  randomFavoriteBtn: document.querySelector('#randomFavoriteBtn'),
  randomCopyBtn: document.querySelector('#randomCopyBtn'),
  randomShareBtn: document.querySelector('#randomShareBtn'),
  copyPassageBtn: document.querySelector('#copyPassageBtn'),
  sharePassageBtn: document.querySelector('#sharePassageBtn'),
  showFavoritesBtn: document.querySelector('#showFavoritesBtn'),
  closeFavoritesBtn: document.querySelector('#closeFavoritesBtn'),
  favoriteCount: document.querySelector('#favoriteCount'),
  favoritesSection: document.querySelector('#favoritesSection'),
  favoritesList: document.querySelector('#favoritesList'),
  toast: document.querySelector('#toast')
};

// List of canonical Bible books and their IDs, used to identify testament membership.
const BOOKS = [
  ['GEN','Genesis','OT'],['EXO','Exodus','OT'],['LEV','Leviticus','OT'],['NUM','Numbers','OT'],['DEU','Deuteronomy','OT'],['JOS','Joshua','OT'],['JDG','Judges','OT'],['RUT','Ruth','OT'],['1SA','1 Samuel','OT'],['2SA','2 Samuel','OT'],['1KI','1 Kings','OT'],['2KI','2 Kings','OT'],['1CH','1 Chronicles','OT'],['2CH','2 Chronicles','OT'],['EZR','Ezra','OT'],['NEH','Nehemiah','OT'],['EST','Esther','OT'],['JOB','Job','OT'],['PSA','Psalms','OT'],['PRO','Proverbs','OT'],['ECC','Ecclesiastes','OT'],['SNG','Song of Solomon','OT'],['ISA','Isaiah','OT'],['JER','Jeremiah','OT'],['LAM','Lamentations','OT'],['EZK','Ezekiel','OT'],['DAN','Daniel','OT'],['HOS','Hosea','OT'],['JOL','Joel','OT'],['AMO','Amos','OT'],['OBA','Obadiah','OT'],['JON','Jonah','OT'],['MIC','Micah','OT'],['NAM','Nahum','OT'],['HAB','Habakkuk','OT'],['ZEP','Zephaniah','OT'],['HAG','Haggai','OT'],['ZEC','Zechariah','OT'],['MAL','Malachi','OT'],['MAT','Matthew','NT'],['MRK','Mark','NT'],['LUK','Luke','NT'],['JHN','John','NT'],['ACT','Acts','NT'],['ROM','Romans','NT'],['1CO','1 Corinthians','NT'],['2CO','2 Corinthians','NT'],['GAL','Galatians','NT'],['EPH','Ephesians','NT'],['PHP','Philippians','NT'],['COL','Colossians','NT'],['1TH','1 Thessalonians','NT'],['2TH','2 Thessalonians','NT'],['1TI','1 Timothy','NT'],['2TI','2 Timothy','NT'],['TIT','Titus','NT'],['PHM','Philemon','NT'],['HEB','Hebrews','NT'],['JAS','James','NT'],['1PE','1 Peter','NT'],['2PE','2 Peter','NT'],['1JN','1 John','NT'],['2JN','2 John','NT'],['3JN','3 John','NT'],['JUD','Jude','NT'],['REV','Revelation','NT']
].map(([id, name, testament]) => ({ id, name, testament }));

const SHARE_ICON_SVG = '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><line x1="8.59" y1="13.51" x2="15.42" y2="17.49"/><line x1="15.41" y1="6.51" x2="8.59" y2="10.49"/></svg>';
const COPY_ICON_SVG = '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>';

// Make a request and reuse a cached response when the same URL is requested again.
async function apiRequest(path) {
  const url = `${API_BASE}${path}`;

  if (responseCache.has(url)) return responseCache.get(url);

  const remainingCooldown = rateLimitUntil - Date.now();
  if (remainingCooldown > 0) {
    throw new Error(`The API is cooling down. Please wait ${Math.ceil(remainingCooldown / 1000)} seconds.`);
  }

  const response = await fetch(url, { headers: { Accept: 'application/json' } });

  if (response.status === 429) {
    let message = 'Too many requests. The Bible API has temporarily limited access.';
    const retryAfter = Number(response.headers.get('Retry-After')) || 30;

    try {
      const body = await response.json();
      if (body.error) message = body.error;
    } catch (_) {
      /* Keep the default rate-limit message when the response is not JSON. */
    }

    startRateLimitAnimation(retryAfter, message);
    throw new Error(message);
  }

  if (!response.ok) {
    let message = `The API returned an error (${response.status}).`;
    try {
      const body = await response.json();
      if (body.error) message = body.error;
    } catch (_) {
      /* Keep the HTTP error message. */
    }
    throw new Error(message);
  }

  const data = await response.json();
  responseCache.set(url, data);
  return data;
}

// Display an animated rate-limit notice and count down until requests can resume.
function startRateLimitAnimation(seconds, message) {
  const duration = Math.max(1, seconds);
  rateLimitUntil = Date.now() + duration * 1000;

  const notice = document.querySelector('#rateLimitNotice');
  const countdown = document.querySelector('#rateLimitCountdown');
  const detail = document.querySelector('#rateLimitMessage');
  const progress = document.querySelector('#rateLimitProgress');

  if (!notice || !countdown || !detail || !progress) return;

  detail.textContent = message;
  notice.hidden = false;
  notice.classList.remove('rate-limit-active');
  void notice.offsetWidth;
  notice.classList.add('rate-limit-active');

  clearInterval(rateLimitTimer);

  const updateCountdown = () => {
    const remaining = Math.max(0, rateLimitUntil - Date.now());
    const secondsLeft = Math.ceil(remaining / 1000);
    countdown.textContent = `${secondsLeft}s`;
    progress.style.setProperty('--cooldown-progress', `${(remaining / (duration * 1000)) * 100}%`);

    if (remaining <= 0) {
      clearInterval(rateLimitTimer);
      notice.classList.remove('rate-limit-active');
      notice.classList.add('rate-limit-ready');
      detail.textContent = 'You can try your request again now.';
      countdown.textContent = 'Ready';
      progress.style.setProperty('--cooldown-progress', '0%');
      showToast('The API cooldown has ended. You can continue exploring.');
    }
  };

  notice.classList.remove('rate-limit-ready');
  updateCountdown();
  rateLimitTimer = setInterval(updateCountdown, 250);
}

// Read a useful display name from the different response shapes used by API metadata.
function getDisplayName(item) {
  if (typeof item === 'string') return item;
  return item.name || item.book_name || item.translation_name || item.title || item.id || item.book_id || '';
}

// Convert an API metadata collection into a predictable array.
function normalizeCollection(data, preferredKeys = []) {
  if (Array.isArray(data)) return data;
  for (const key of preferredKeys) if (Array.isArray(data?.[key])) return data[key];
  if (data && typeof data === 'object') return Object.entries(data).map(([id, value]) => typeof value === 'object' ? { id, ...value } : { id, name: String(value) });
  return [];
}

// Show a small temporary message without blocking the user.
function showToast(message) {
  elements.toast.textContent = message;
  elements.toast.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => elements.toast.classList.remove('show'), 2800);
}

// Return the locally saved favorite passages, handling malformed storage safely.
function getFavorites() {
  try { return JSON.parse(localStorage.getItem(STORAGE_KEYS.favorites) || '[]'); }
  catch (_) { return []; }
}

// Persist the favorite passages on this device.
function saveFavorites(favorites) {
  localStorage.setItem(STORAGE_KEYS.favorites, JSON.stringify(favorites));
  updateFavoriteCount();
}

// Update the favorites counter in the navigation.
function updateFavoriteCount() {
  elements.favoriteCount.textContent = getFavorites().length;
}

// Apply and persist the user's preferred verse font scale.
function applyFontScale(scale) {
  const clamped = Math.min(1.45, Math.max(0.85, Number(scale) || 1));
  document.documentElement.style.setProperty('--verse-font-scale', clamped.toFixed(2));
  localStorage.setItem(STORAGE_KEYS.fontScale, clamped.toFixed(2));
}

// Find a canonical book record from an API book ID or its display name.
function findBook(bookId, bookName = '') {
  return BOOKS.find(book => book.id.toLowerCase() === String(bookId || '').toLowerCase()) || BOOKS.find(book => book.name.toLowerCase() === String(bookName).toLowerCase()) || null;
}

// Build a shareable URL that preserves both reference and translation.
function buildShareUrl(reference, translationId) {
  const url = new URL(window.location.href);
  url.search = '';
  url.hash = '';
  if (reference) url.searchParams.set('ref', reference);
  if (translationId) url.searchParams.set('translation', translationId);
  return url.toString();
}

// Share a passage or verse using the Web Share API, falling back to copying quote + link.
async function shareScripture({ reference, text, translationName: tName, translationId }) {
  const cleanText = String(text || '').trim();
  const shareUrl = buildShareUrl(reference, translationId);
  const formattedQuote = cleanText
    ? `"${cleanText}"\n— ${reference} (${tName || translationId?.toUpperCase() || 'Bible'})`
    : reference;

  if (navigator.share) {
    try {
      await navigator.share({
        title: `${reference} — Bible Explorer`,
        text: formattedQuote,
        url: shareUrl
      });
      return;
    } catch (error) {
      if (error?.name === 'AbortError') return;
    }
  }

  await copyText(`${formattedQuote}\n${shareUrl}`, 'Verse & link copied — ready to share!');
}

// Load available translations and books when the page starts.
async function initializeApp(preferredTranslation = null) {
  const savedFontScale = localStorage.getItem(STORAGE_KEYS.fontScale);
  if (savedFontScale) applyFontScale(savedFontScale);

  const initialTranslation = preferredTranslation || localStorage.getItem(STORAGE_KEYS.translation) || 'web';

  try {
    const translationData = await apiRequest('/data');
    currentTranslations = normalizeCollection(translationData, ['translations', 'data']);
    populateTranslations(initialTranslation);

    const activeTranslation = elements.translationSelect.value || 'web';
    const bookData = await apiRequest(`/data/${encodeURIComponent(activeTranslation)}`);
    currentBooks = normalizeCollection(bookData, ['books', 'data']);
    populateBooks();
    populateRandomBooks();
    elements.browserStatus.textContent = `${currentBooks.length || 66} books ready to explore.`;
  } catch (error) {
    elements.browserStatus.textContent = 'Could not load library metadata. You can still search by reference.';
    elements.translationSelect.innerHTML = '<option value="web">World English Bible (WEB)</option>';
    populateBooksFromCanonicalList();
    populateRandomBooks();
    showToast(error.message);
  }
  updateFavoriteCount();
}

// Populate the translation selector using the API translation directory.
function populateTranslations(selectedId = 'web') {
  const translations = currentTranslations
    .map(item => ({ id: item.id || item.translation_id || item.identifier, name: getDisplayName(item) }))
    .filter(item => item.id);

  if (!translations.some(item => item.id === 'web')) translations.unshift({ id: 'web', name: 'World English Bible' });

  elements.translationSelect.innerHTML = '';
  translations.sort((a, b) => a.name.localeCompare(b.name));
  translations.forEach(item => elements.translationSelect.add(new Option(`${item.name} (${item.id.toUpperCase()})`, item.id)));

  const hasTarget = translations.some(item => item.id === selectedId);
  elements.translationSelect.value = hasTarget ? selectedId : 'web';
}

// Populate the book selector based on the selected testament and translation.
function populateBooks() {
  const testament = elements.testamentSelect.value;
  const apiBooks = currentBooks.map(item => ({ id: item.id || item.book_id, name: getDisplayName(item) })).filter(item => item.id);
  const availableBooks = apiBooks.length ? apiBooks : BOOKS;
  const filteredBooks = availableBooks.filter(item => {
    const canonical = findBook(item.id, item.name);
    return testament === 'ALL' || canonical?.testament === testament;
  });

  elements.bookSelect.innerHTML = '<option value="">Select a book</option>';
  filteredBooks.forEach(item => elements.bookSelect.add(new Option(item.name || findBook(item.id)?.name || item.id, item.id)));
  elements.bookSelect.disabled = false;
  elements.chapterSelect.innerHTML = '<option value="">Select a chapter</option>';
  elements.chapterSelect.disabled = true;
  elements.loadChapterBtn.disabled = true;
  populateRandomBooks();
}

// Use the local canonical list if the metadata endpoint is temporarily unavailable.
function populateBooksFromCanonicalList() {
  currentBooks = BOOKS.map(book => ({ id: book.id, name: book.name }));
  populateBooks();
}

// Fill the random-book selector and respect the selected testament scope.
function populateRandomBooks() {
  const scope = elements.randomScopeSelect.value;
  elements.randomBookSelect.innerHTML = '<option value="">Any book</option>';
  BOOKS.filter(book => scope === 'ALL' || book.testament === scope).forEach(book => elements.randomBookSelect.add(new Option(book.name, book.id)));
}

// Load the chapter list for the selected book.
async function loadChapters() {
  const bookId = elements.bookSelect.value;
  if (!bookId) {
    elements.chapterSelect.innerHTML = '<option value="">Select a chapter</option>';
    elements.chapterSelect.disabled = true;
    elements.loadChapterBtn.disabled = true;
    return;
  }

  elements.chapterSelect.disabled = true;
  elements.chapterSelect.innerHTML = '<option value="">Loading chapters…</option>';
  elements.browserStatus.textContent = 'Loading chapter list…';

  try {
    const data = await apiRequest(`/data/${encodeURIComponent(elements.translationSelect.value)}/${encodeURIComponent(bookId)}`);
    const chapters = normalizeCollection(data, ['chapters', 'data']);
    elements.chapterSelect.innerHTML = '<option value="">Select a chapter</option>';
    chapters.forEach((chapter, index) => {
      const number = typeof chapter === 'number' || typeof chapter === 'string' ? chapter : (chapter.chapter || chapter.number || chapter.id || index + 1);
      elements.chapterSelect.add(new Option(`Chapter ${number}`, number));
    });
    elements.chapterSelect.disabled = false;
    elements.browserStatus.textContent = `${chapters.length} chapters available.`;
  } catch (error) {
    elements.chapterSelect.innerHTML = '<option value="">Could not load chapters</option>';
    elements.browserStatus.textContent = error.message;
  }
}

// Display a chapter from the structured data endpoint.
async function loadSelectedChapter() {
  const bookId = elements.bookSelect.value;
  const chapter = elements.chapterSelect.value;
  const translation = elements.translationSelect.value;
  if (!bookId || !chapter) return;

  const totalChapters = Math.max(1, elements.chapterSelect.options.length - 1);
  elements.loadChapterBtn.disabled = true;
  elements.loadChapterBtn.textContent = 'Loading…';

  try {
    const data = await apiRequest(`/data/${encodeURIComponent(translation)}/${encodeURIComponent(bookId)}/${encodeURIComponent(chapter)}`);
    const verses = normalizeCollection(data, ['verses', 'data']);
    const book = findBook(bookId, verses[0]?.book_name) || { name: elements.bookSelect.selectedOptions[0].textContent };
    currentChapterContext = { bookId, chapter: Number(chapter), totalChapters, translation };
    currentPassage = {
      reference: `${book.name} ${chapter}`,
      text: verses.map(verse => verse.text || '').join(' ').trim(),
      translation_id: translation,
      translation_name: translationName(translation),
      verses
    };
    renderPassage(currentPassage, verses);
  } catch (error) {
    showToast(error.message);
  } finally {
    elements.loadChapterBtn.disabled = false;
    elements.loadChapterBtn.innerHTML = 'Load chapter <span aria-hidden="true">→</span>';
  }
}

// Update the Previous/Next chapter buttons based on the current chapter context.
function updateChapterPager() {
  if (!currentChapterContext) {
    elements.chapterPager.hidden = true;
    return;
  }
  elements.chapterPager.hidden = false;
  elements.prevChapterBtn.disabled = currentChapterContext.chapter <= 1;
  elements.nextChapterBtn.disabled = currentChapterContext.chapter >= currentChapterContext.totalChapters;
}

// Navigate to an adjacent chapter when using the chapter pager.
function stepChapter(delta) {
  if (!currentChapterContext) return;
  const targetChapter = currentChapterContext.chapter + delta;
  if (targetChapter < 1 || targetChapter > currentChapterContext.totalChapters) return;

  elements.bookSelect.value = currentChapterContext.bookId;
  elements.chapterSelect.value = String(targetChapter);
  loadSelectedChapter();
}

// Resolve the human-readable name of a translation.
function translationName(id) {
  const found = currentTranslations.find(item => (item.id || item.translation_id || item.identifier) === id);
  return found ? getDisplayName(found) : String(id || 'WEB').toUpperCase();
}

// Look up any reference entered by the user, including ranges and whole chapters.
async function searchReference(reference, overrideTranslation = null) {
  const translation = overrideTranslation || elements.translationSelect.value;
  elements.resultsTitle.textContent = 'Looking up your passage…';
  elements.resultsSubtitle.textContent = reference;

  try {
    const data = await apiRequest(`/${encodeURIComponent(reference.trim()).replace(/%20/g, '+')}?translation=${encodeURIComponent(translation)}`);
    currentChapterContext = null;
    currentPassage = data;
    renderPassage(data, data.verses || []);
  } catch (error) {
    currentChapterContext = null;
    updateChapterPager();
    elements.resultsTitle.textContent = 'Passage not found';
    elements.resultsSubtitle.textContent = 'Check the reference and try again.';
    elements.verseList.innerHTML = `<div class="empty-state"><span class="empty-icon" aria-hidden="true">⌕</span><h3>We couldn't find that passage</h3><p>${escapeHTML(error.message)}</p></div>`;
    elements.resultActions.hidden = true;
    elements.verseTools.hidden = true;
    elements.resultsFooter.hidden = true;
  }
}

// Dynamically build verse-range options so even long chapters (e.g. Psalm 119) are supported.
function populateVerseRanges(verses) {
  const maxVerse = verses.reduce((max, item) => Math.max(max, Number(item.verse) || 0), 0);
  elements.verseRangeSelect.innerHTML = '<option value="all">All verses</option>';
  if (maxVerse <= 10) return;

  for (let start = 1; start <= maxVerse; start += 10) {
    const end = Math.min(start + 9, maxVerse);
    elements.verseRangeSelect.add(new Option(`${start}–${end}`, `${start}-${end}`));
  }
}

// Render the selected passage and refresh the verse filters.
function renderPassage(data, verses) {
  currentVerses = verses.map((verse, index) => ({ ...verse, verse: Number(verse.verse || index + 1) }));
  elements.resultsTitle.textContent = data.reference || 'Selected passage';
  elements.resultsSubtitle.textContent = data.translation_name || data.translation?.name || translationName(data.translation_id || elements.translationSelect.value);
  elements.resultActions.hidden = false;
  elements.verseTools.hidden = currentVerses.length <= 1;
  elements.verseSearchInput.value = '';
  elements.verseSortSelect.value = 'asc';
  populateVerseRanges(currentVerses);
  elements.verseRangeSelect.value = 'all';
  renderVerses();
  updateChapterPager();
  elements.resultsFooter.hidden = false;
  elements.resultsFooter.textContent = `${currentVerses.length} verse${currentVerses.length === 1 ? '' : 's'} loaded · ${elements.resultsSubtitle.textContent}`;
  document.querySelector('#resultsSection').scrollIntoView({ behavior: 'smooth', block: 'start' });
}

// Escape API-provided text before placing it in HTML.
function escapeHTML(value) {
  return String(value ?? '').replace(/[&<>"']/g, character => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[character]);
}

// Render verses after applying the keyword, verse-range, and sort filters.
function renderVerses() {
  const keyword = elements.verseSearchInput.value.trim().toLowerCase();
  const range = elements.verseRangeSelect.value;
  const sort = elements.verseSortSelect.value;

  let verses = currentVerses.filter(verse => !keyword || String(verse.text || '').toLowerCase().includes(keyword));
  if (range !== 'all') {
    const [minimum, maximum] = range.split('-').map(Number);
    verses = verses.filter(verse => verse.verse >= minimum && verse.verse <= maximum);
  }
  verses.sort((a, b) => sort === 'asc' ? a.verse - b.verse : b.verse - a.verse);

  if (!verses.length) {
    elements.verseList.innerHTML = '<div class="empty-state"><span class="empty-icon" aria-hidden="true">⌕</span><h3>No verses match these filters</h3><p>Try another keyword or verse range.</p></div>';
    return;
  }

  const favorites = getFavorites();
  const translationId = currentPassage?.translation_id || elements.translationSelect.value;

  elements.verseList.innerHTML = verses.map(verse => {
    const reference = `${verse.book_name || currentPassage.reference.split(' ')[0]} ${verse.chapter}:${verse.verse}`;
    const isSaved = favorites.some(item => item.reference === reference && item.translation_id === translationId);
    return `<article class="verse-card">
      <span class="verse-number">${verse.verse}</span>
      <p class="verse-text">${escapeHTML(verse.text)}</p>
      <div class="verse-actions">
        <button type="button" class="${isSaved ? 'saved' : ''}" data-action="favorite" data-reference="${escapeHTML(reference)}" data-verse="${verse.verse}" aria-label="${isSaved ? 'Remove favorite' : 'Save favorite'}" title="${isSaved ? 'Remove favorite' : 'Save favorite'}">${isSaved ? '♥' : '♡'}</button>
        <button type="button" data-action="copy-verse" data-reference="${escapeHTML(reference)}" data-verse="${verse.verse}" title="Copy verse" aria-label="Copy verse">${COPY_ICON_SVG}</button>
        <button type="button" data-action="share-verse" data-reference="${escapeHTML(reference)}" data-verse="${verse.verse}" title="Share verse" aria-label="Share verse">${SHARE_ICON_SVG}</button>
      </div>
    </article>`;
  }).join('');
}

// Add or remove one verse from the locally stored favorites.
function toggleFavorite(reference, verseText, overrideTranslationId = null, overrideTranslationName = null) {
  const translationId = overrideTranslationId || currentPassage?.translation_id || elements.translationSelect.value;
  const tName = overrideTranslationName || currentPassage?.translation_name || translationName(translationId);
  const favorites = getFavorites();
  const existingIndex = favorites.findIndex(item => item.reference === reference && item.translation_id === translationId);

  if (existingIndex >= 0) {
    favorites.splice(existingIndex, 1);
    showToast('Removed from favorites.');
  } else {
    favorites.unshift({ reference, text: verseText, translation_id: translationId, translation_name: tName });
    showToast('Verse saved to favorites.');
  }

  saveFavorites(favorites);
  renderVerses();
  renderFavorites();
  syncRandomFavoriteState();
}

// Keep the random verse card's favorite icon in sync with saved favorites.
function syncRandomFavoriteState() {
  if (!currentRandomVerse) return;
  const favorites = getFavorites();
  const isSaved = favorites.some(item => item.reference === currentRandomVerse.reference && item.translation_id === currentRandomVerse.translation_id);
  elements.randomFavoriteBtn.textContent = isSaved ? '♥' : '♡';
  elements.randomFavoriteBtn.classList.toggle('saved', isSaved);
  elements.randomFavoriteBtn.setAttribute('aria-label', isSaved ? 'Remove favorite' : 'Save to favorites');
}

// Display the saved verses with Read, Share, and Remove actions.
function renderFavorites() {
  const favorites = getFavorites();
  if (!favorites.length) {
    elements.favoritesList.innerHTML = '<div class="empty-state"><span class="empty-icon" aria-hidden="true">♡</span><h3>No favorites yet</h3><p>Save a verse using the heart icon beside it.</p></div>';
    return;
  }

  elements.favoritesList.innerHTML = favorites.map((item, index) => `<article class="favorite-item">
    <div>
      <strong>${escapeHTML(item.reference)}</strong>
      <p>${escapeHTML(item.text)}</p>
      <small>${escapeHTML(item.translation_name || item.translation_id)}</small>
    </div>
    <div class="favorite-actions">
      <button type="button" data-favorite-action="read" data-favorite-index="${index}">Read</button>
      <button type="button" data-favorite-action="share" data-favorite-index="${index}">Share</button>
      <button type="button" class="fav-remove-btn" data-favorite-action="remove" data-favorite-index="${index}" aria-label="Remove ${escapeHTML(item.reference)}">Remove ×</button>
    </div>
  </article>`).join('');
}

// Copy text to the clipboard with a fallback message for unsupported browsers.
async function copyText(text, successMessage = 'Copied to clipboard.') {
  try {
    await navigator.clipboard.writeText(text);
    showToast(successMessage);
  } catch (_) {
    showToast('Clipboard access is unavailable in this browser.');
  }
}

// Fetch a random verse, optionally scoped to a testament or a single book.
async function discoverRandomVerse() {
  const translation = elements.translationSelect.value;
  const selectedBook = elements.randomBookSelect.value;
  const scope = elements.randomScopeSelect.value;
  const collection = selectedBook || scope;
  const path = `/data/${encodeURIComponent(translation)}/random${collection && collection !== 'ALL' ? `/${encodeURIComponent(collection)}` : ''}`;

  elements.randomVerseBtn.disabled = true;
  elements.randomVerseBtn.textContent = 'Discovering…';

  try {
    const data = await apiRequest(path);
    const verse = data.random_verse || data.verse || data;
    const book = verse.book || verse.book_name || verse.bookName || 'Scripture';
    const chapter = verse.chapter || '';
    const verseNumber = verse.verse || verse.verse_number || '';
    const reference = verse.reference || `${book} ${chapter}:${verseNumber}`;
    const text = (verse.text || data.text || 'No verse text was returned.').trim();
    const tName = data.translation?.name || data.translation_name || translationName(translation);

    currentRandomVerse = { reference, text, translation_id: translation, translation_name: tName };
    elements.randomVerseText.textContent = text;
    elements.randomVerseReference.textContent = reference;
    elements.randomVerseTranslation.textContent = tName;
    elements.randomCardActions.hidden = false;
    syncRandomFavoriteState();

    elements.randomVerseCard.classList.remove('pulse');
    void elements.randomVerseCard.offsetWidth;
    elements.randomVerseCard.classList.add('pulse');
  } catch (error) {
    showToast(error.message);
  } finally {
    elements.randomVerseBtn.disabled = false;
    elements.randomVerseBtn.innerHTML = 'Discover a random verse <span aria-hidden="true">✦</span>';
  }
}

// Wire up the passage lookup form.
elements.referenceForm.addEventListener('submit', event => {
  event.preventDefault();
  const reference = elements.referenceInput.value.trim();
  if (reference) searchReference(reference);
});

// Quick-start topic chips for instant exploration.
elements.quickTopics.addEventListener('click', event => {
  const chip = event.target.closest('button[data-ref]');
  if (!chip) return;
  const ref = chip.dataset.ref;
  elements.referenceInput.value = ref;
  searchReference(ref);
});

// Reload book metadata and persist preference when the translation changes.
elements.translationSelect.addEventListener('change', async () => {
  const translation = elements.translationSelect.value;
  localStorage.setItem(STORAGE_KEYS.translation, translation);
  try {
    const data = await apiRequest(`/data/${encodeURIComponent(translation)}`);
    currentBooks = normalizeCollection(data, ['books', 'data']);
    populateBooks();
    elements.browserStatus.textContent = 'Book list updated for this translation.';
  } catch (error) {
    showToast(error.message);
  }
});

// Apply the testament filter to the book selectors.
elements.testamentSelect.addEventListener('change', populateBooks);

// Load chapters after a book has been selected.
elements.bookSelect.addEventListener('change', loadChapters);

// Enable and auto-load the chapter when a chapter is selected for effortless browsing.
elements.chapterSelect.addEventListener('change', () => {
  const hasChapter = Boolean(elements.chapterSelect.value);
  elements.loadChapterBtn.disabled = !hasChapter;
  if (hasChapter) loadSelectedChapter();
});

// Load the chosen chapter when the user presses the chapter button.
elements.loadChapterBtn.addEventListener('click', loadSelectedChapter);

// Chapter pager controls.
elements.prevChapterBtn.addEventListener('click', () => stepChapter(-1));
elements.nextChapterBtn.addEventListener('click', () => stepChapter(1));

// Reading font size controls.
elements.fontDecreaseBtn.addEventListener('click', () => {
  const current = Number(localStorage.getItem(STORAGE_KEYS.fontScale) || 1);
  applyFontScale(current - 0.1);
});
elements.fontIncreaseBtn.addEventListener('click', () => {
  const current = Number(localStorage.getItem(STORAGE_KEYS.fontScale) || 1);
  applyFontScale(current + 0.1);
});

// Re-render loaded verses when any local filter changes.
elements.verseSearchInput.addEventListener('input', renderVerses);
elements.verseSortSelect.addEventListener('change', renderVerses);
elements.verseRangeSelect.addEventListener('change', renderVerses);

// Handle verse actions through event delegation.
elements.verseList.addEventListener('click', event => {
  const button = event.target.closest('button[data-action]');
  if (!button) return;
  const verseNumber = Number(button.dataset.verse);
  const verse = currentVerses.find(item => item.verse === verseNumber);
  if (!verse) return;

  const reference = button.dataset.reference;
  const translationId = currentPassage?.translation_id || elements.translationSelect.value;
  const tName = currentPassage?.translation_name || translationName(translationId);

  if (button.dataset.action === 'favorite') toggleFavorite(reference, verse.text);
  if (button.dataset.action === 'copy-verse') copyText(`"${verse.text.trim()}" — ${reference} (${tName})`, 'Verse copied!');
  if (button.dataset.action === 'share-verse') shareScripture({ reference, text: verse.text, translationName: tName, translationId });
});

// Copy the entire currently loaded passage.
elements.copyPassageBtn.addEventListener('click', () => {
  if (!currentPassage) return;
  const tName = currentPassage.translation_name || translationName(currentPassage.translation_id || elements.translationSelect.value);
  const text = currentPassage.text || currentVerses.map(verse => verse.text).join(' ');
  copyText(`${currentPassage.reference} (${tName})\n\n${text.trim()}`, 'Passage copied!');
});

// Share the currently loaded passage.
elements.sharePassageBtn.addEventListener('click', () => {
  if (!currentPassage) return;
  const translationId = currentPassage.translation_id || elements.translationSelect.value;
  const tName = currentPassage.translation_name || translationName(translationId);
  const text = currentPassage.text || currentVerses.map(verse => verse.text).join(' ');
  shareScripture({ reference: currentPassage.reference, text, translationName: tName, translationId });
});

// Discover a new random verse and handle its actions.
elements.randomVerseBtn.addEventListener('click', discoverRandomVerse);
elements.randomScopeSelect.addEventListener('change', populateRandomBooks);

elements.randomFavoriteBtn.addEventListener('click', () => {
  if (!currentRandomVerse) return;
  toggleFavorite(currentRandomVerse.reference, currentRandomVerse.text, currentRandomVerse.translation_id, currentRandomVerse.translation_name);
});

elements.randomCopyBtn.addEventListener('click', () => {
  if (!currentRandomVerse) return;
  copyText(`"${currentRandomVerse.text}" — ${currentRandomVerse.reference} (${currentRandomVerse.translation_name})`, 'Verse copied!');
});

elements.randomShareBtn.addEventListener('click', () => {
  if (!currentRandomVerse) return;
  shareScripture({
    reference: currentRandomVerse.reference,
    text: currentRandomVerse.text,
    translationName: currentRandomVerse.translation_name,
    translationId: currentRandomVerse.translation_id
  });
});

// Open the favorites panel and render the saved verses.
elements.showFavoritesBtn.addEventListener('click', () => {
  elements.favoritesSection.hidden = false;
  renderFavorites();
  elements.favoritesSection.scrollIntoView({ behavior: 'smooth' });
});

// Close the favorites panel.
elements.closeFavoritesBtn.addEventListener('click', () => {
  elements.favoritesSection.hidden = true;
});

// Handle Read, Share, and Remove actions in the favorites panel.
elements.favoritesList.addEventListener('click', event => {
  const button = event.target.closest('button[data-favorite-action]');
  if (!button) return;
  const index = Number(button.dataset.favoriteIndex);
  const favorites = getFavorites();
  const item = favorites[index];
  if (!item) return;

  const action = button.dataset.favoriteAction;
  if (action === 'read') {
    elements.referenceInput.value = item.reference;
    if (item.translation_id) {
      elements.translationSelect.value = item.translation_id;
    }
    searchReference(item.reference, item.translation_id);
  } else if (action === 'share') {
    shareScripture({
      reference: item.reference,
      text: item.text,
      translationName: item.translation_name || translationName(item.translation_id),
      translationId: item.translation_id
    });
  } else if (action === 'remove') {
    favorites.splice(index, 1);
    saveFavorites(favorites);
    renderFavorites();
    renderVerses();
    syncRandomFavoriteState();
    showToast('Favorite removed.');
  }
});

// Restore a shared passage reference and translation from the URL query string when present.
const urlParams = new URLSearchParams(window.location.search);
const sharedReference = urlParams.get('ref');
const sharedTranslation = urlParams.get('translation');

initializeApp(sharedTranslation).then(() => {
  if (sharedReference) {
    elements.referenceInput.value = sharedReference;
    searchReference(sharedReference, sharedTranslation);
  }
});
