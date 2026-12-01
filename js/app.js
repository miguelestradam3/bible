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
  fontScale: 'bibleExplorerFontScale',
  lang: 'bibleExplorerLang'
};

const I18N = {
  en: {
    pageTitle: 'Bible Explorer — Read & Share Scripture',
    skipLink: 'Skip to Bible lookup',
    navExplore: 'Explore',
    navRandom: 'Random',
    navFavorites: 'Favorites',
    labelLanguage: 'Language',
    heroEyebrow: 'Scripture for everyone, everywhere',
    heroTitle: 'Explore the Word.<br><em>Share the hope.</em>',
    heroCopy: 'Search any passage, browse books and chapters, or discover a verse to read and share with someone today.',
    heroStart: 'Start exploring',
    heroDiscover: 'Discover a verse',
    quickKicker: 'QUICK LOOKUP',
    quickHeading: 'Where would you like to begin?',
    refInputLabel: 'Bible reference',
    refPlaceholder: 'Try John 3:16, Psalm 23, or Romans 8:28',
    findPassage: 'Find passage',
    refHint: 'Examples: Genesis 1, John 3:16, Romans 8:28-39, Matthew 5:3-10',
    quickStartLabel: 'Quick start:',
    topicLove: 'Love · John 3:16',
    topicComfort: 'Comfort · Psalm 23',
    topicPeace: 'Peace · Phil 4:6-8',
    topicStrength: 'Strength · Isa 41:10',
    topicWisdom: 'Wisdom · Prov 3:5-6',
    topicHope: 'Hope · Rom 8:28-39',
    libraryKicker: 'THE LIBRARY',
    libraryHeading: 'Browse the Bible',
    librarySub: 'Choose a translation, testament, book, and chapter.',
    labelTranslation: 'Translation',
    labelTestament: 'Testament',
    optAllTestaments: 'Old & New Testament',
    optOT: 'Old Testament',
    optNT: 'New Testament',
    labelBook: 'Book',
    labelChapter: 'Chapter',
    selectBook: 'Select a book',
    selectChapter: 'Select a chapter',
    loadingChapters: 'Loading chapters…',
    couldNotLoadChapters: 'Could not load chapters',
    chapterOption: 'Chapter {n}',
    chaptersAvailable: '{n} chapters available.',
    loadChapter: 'Load chapter',
    loading: 'Loading…',
    loadingLibrary: 'Loading Bible library…',
    booksReady: '{n} books ready to explore.',
    metadataFallback: 'Could not load library metadata. You can still search by reference.',
    bookListUpdated: 'Book list updated for this translation.',
    scriptureKicker: 'SCRIPTURE',
    resultsDefaultTitle: 'Your passage will appear here',
    resultsDefaultSub: 'Search for a reference, pick a quick-start topic, or choose a chapter above.',
    lookingUpTitle: 'Looking up your passage…',
    passageNotFoundTitle: 'Passage not found',
    passageNotFoundSub: 'Check the reference and try again.',
    passageNotFoundHeading: "We couldn't find that passage",
    selectedPassage: 'Selected passage',
    btnCopy: 'Copy',
    btnShare: 'Share',
    labelFilterVerses: 'Filter loaded verses',
    filterPlaceholder: 'Search words in this passage…',
    labelVerseOrder: 'Verse order',
    sortAsc: 'Lowest verse first',
    sortDesc: 'Highest verse first',
    labelVerseRange: 'Verse range',
    allVerses: 'All verses',
    emptyTitle: 'A little space for discovery',
    emptyCopy: 'Your selected scripture will show up here, ready to read and share.',
    noMatchingTitle: 'No verses match these filters',
    noMatchingCopy: 'Try another keyword or verse range.',
    prevChapter: 'Previous chapter',
    nextChapter: 'Next chapter',
    versesLoaded: '{n} verse loaded · {t}',
    versesLoadedPlural: '{n} verses loaded · {t}',
    randomKicker: 'A MOMENT OF DISCOVERY',
    randomHeading: 'A verse, <em>just for now.</em>',
    randomCopy: 'Take a moment to discover a passage. Choose where the verse should come from, then let the explorer surprise you.',
    labelCollection: 'Choose a collection',
    optEntireBible: 'Entire Bible',
    labelRandomBook: 'Or choose a book',
    anyBook: 'Any book',
    btnDiscoverRandom: 'Discover a random verse',
    discovering: 'Discovering…',
    randomPlaceholder: 'A new verse is waiting to be discovered.',
    randomNextDiscovery: 'Your next discovery',
    favKicker: 'SAVED SCRIPTURE',
    favHeading: 'Your favorites',
    favSub: 'Passages you have saved on this device.',
    btnClose: 'Close ×',
    noFavTitle: 'No favorites yet',
    noFavCopy: 'Save a verse using the heart icon beside it.',
    favRead: 'Read',
    favShare: 'Share',
    favRemove: 'Remove ×',
    saveFav: 'Save favorite',
    removeFav: 'Remove favorite',
    copyVerse: 'Copy verse',
    shareVerse: 'Share verse',
    rateLimitTitle: 'Taking a short pause',
    rateLimitDefault: 'The Bible API is temporarily limiting requests.',
    rateLimitAvailable: 'Requests available in',
    rateLimitReady: 'You can try your request again now.',
    rateLimitReadyBadge: 'Ready',
    rateLimitCooldownMsg: 'The API is cooling down. Please wait {s} seconds.',
    rateLimitToastEnd: 'The API cooldown has ended. You can continue exploring.',
    footerTagline: "Made for reading, learning, and sharing God's Word.",
    footerCredit: 'Scripture data provided by',
    toastCopied: 'Copied to clipboard.',
    toastVerseCopied: 'Verse copied!',
    toastPassageCopied: 'Passage copied!',
    toastShareCopied: 'Verse & link copied — ready to share!',
    toastClipboardUnavailable: 'Clipboard access is unavailable in this browser.',
    toastFavRemoved: 'Removed from favorites.',
    toastFavSaved: 'Verse saved to favorites.',
    toastLangSwitched: 'Language changed to English.'
  },
  es: {
    pageTitle: 'Bible Explorer — Lee y comparte las Escrituras',
    skipLink: 'Ir a la búsqueda bíblica',
    navExplore: 'Explorar',
    navRandom: 'Aleatorio',
    navFavorites: 'Favoritos',
    labelLanguage: 'Idioma',
    heroEyebrow: 'Las Escrituras para todos, en todas partes',
    heroTitle: 'Explora la Palabra.<br><em>Comparte la esperanza.</em>',
    heroCopy: 'Busca cualquier pasaje, explora libros y capítulos, o descubre un versículo para leer y compartir hoy.',
    heroStart: 'Comenzar a explorar',
    heroDiscover: 'Descubrir un versículo',
    quickKicker: 'BÚSQUEDA RÁPIDA',
    quickHeading: '¿Por dónde te gustaría empezar?',
    refInputLabel: 'Referencia bíblica',
    refPlaceholder: 'Prueba Juan 3:16, Salmo 23 o Romanos 8:28',
    findPassage: 'Buscar pasaje',
    refHint: 'Ejemplos: Genesis 1, John 3:16, Romans 8:28-39, Matthew 5:3-10',
    quickStartLabel: 'Inicio rápido:',
    topicLove: 'Amor · Juan 3:16',
    topicComfort: 'Consuelo · Salmo 23',
    topicPeace: 'Paz · Fil 4:6-8',
    topicStrength: 'Fuerza · Isa 41:10',
    topicWisdom: 'Sabiduría · Prov 3:5-6',
    topicHope: 'Esperanza · Rom 8:28-39',
    libraryKicker: 'LA BIBLIOTECA',
    libraryHeading: 'Explora la Biblia',
    librarySub: 'Elige una traducción, testamento, libro y capítulo.',
    labelTranslation: 'Traducción',
    labelTestament: 'Testamento',
    optAllTestaments: 'Antiguo y Nuevo Testamento',
    optOT: 'Antiguo Testamento',
    optNT: 'Nuevo Testamento',
    labelBook: 'Libro',
    labelChapter: 'Capítulo',
    selectBook: 'Selecciona un libro',
    selectChapter: 'Selecciona un capítulo',
    loadingChapters: 'Cargando capítulos…',
    couldNotLoadChapters: 'No se pudieron cargar los capítulos',
    chapterOption: 'Capítulo {n}',
    chaptersAvailable: '{n} capítulos disponibles.',
    loadChapter: 'Cargar capítulo',
    loading: 'Cargando…',
    loadingLibrary: 'Cargando biblioteca bíblica…',
    booksReady: '{n} libros listos para explorar.',
    metadataFallback: 'No se pudo cargar el catálogo. Aún puedes buscar por referencia.',
    bookListUpdated: 'Lista de libros actualizada para esta traducción.',
    scriptureKicker: 'ESCRITURAS',
    resultsDefaultTitle: 'Tu pasaje aparecerá aquí',
    resultsDefaultSub: 'Busca una referencia, elige un tema rápido o selecciona un capítulo arriba.',
    lookingUpTitle: 'Buscando tu pasaje…',
    passageNotFoundTitle: 'Pasaje no encontrado',
    passageNotFoundSub: 'Revisa la referencia e inténtalo de nuevo.',
    passageNotFoundHeading: 'No pudimos encontrar ese pasaje',
    selectedPassage: 'Pasaje seleccionado',
    btnCopy: 'Copiar',
    btnShare: 'Compartir',
    labelFilterVerses: 'Filtrar versículos cargados',
    filterPlaceholder: 'Buscar palabras en este pasaje…',
    labelVerseOrder: 'Orden de versículos',
    sortAsc: 'Menor a mayor',
    sortDesc: 'Mayor a menor',
    labelVerseRange: 'Rango de versículos',
    allVerses: 'Todos los versículos',
    emptyTitle: 'Un espacio para descubrir',
    emptyCopy: 'Tu pasaje seleccionado aparecerá aquí, listo para leer y compartir.',
    noMatchingTitle: 'Ningún versículo coincide con estos filtros',
    noMatchingCopy: 'Prueba con otra palabra clave o rango de versículos.',
    prevChapter: 'Capítulo anterior',
    nextChapter: 'Capítulo siguiente',
    versesLoaded: '{n} versículo cargado · {t}',
    versesLoadedPlural: '{n} versículos cargados · {t}',
    randomKicker: 'UN MOMENTO DE DESCUBRIMIENTO',
    randomHeading: 'Un versículo, <em>para hoy.</em>',
    randomCopy: 'Tómate un momento para descubrir un pasaje. Elige de dónde proviene y deja que el explorador te sorprenda.',
    labelCollection: 'Elige una colección',
    optEntireBible: 'Toda la Biblia',
    labelRandomBook: 'O elige un libro',
    anyBook: 'Cualquier libro',
    btnDiscoverRandom: 'Descubrir un versículo aleatorio',
    discovering: 'Buscando…',
    randomPlaceholder: 'Un nuevo versículo está esperando ser descubierto.',
    randomNextDiscovery: 'Tu próximo descubrimiento',
    favKicker: 'ESCRITURAS GUARDADAS',
    favHeading: 'Tus favoritos',
    favSub: 'Pasajes que has guardado en este dispositivo.',
    btnClose: 'Cerrar ×',
    noFavTitle: 'Aún no tienes favoritos',
    noFavCopy: 'Guarda un versículo usando el ícono de corazón.',
    favRead: 'Leer',
    favShare: 'Compartir',
    favRemove: 'Quitar ×',
    saveFav: 'Guardar en favoritos',
    removeFav: 'Quitar de favoritos',
    copyVerse: 'Copiar versículo',
    shareVerse: 'Compartir versículo',
    rateLimitTitle: 'Tomando una breve pausa',
    rateLimitDefault: 'La API de la Biblia está limitando temporalmente las solicitudes.',
    rateLimitAvailable: 'Solicitudes disponibles en',
    rateLimitReady: 'Ya puedes intentar tu solicitud de nuevo.',
    rateLimitReadyBadge: 'Listo',
    rateLimitCooldownMsg: 'La API está en pausa. Por favor espera {s} segundos.',
    rateLimitToastEnd: 'La pausa de la API terminó. Puedes seguir explorando.',
    footerTagline: 'Hecho para leer, aprender y compartir la Palabra de Dios.',
    footerCredit: 'Datos bíblicos proporcionados por',
    toastCopied: 'Copiado al portapapeles.',
    toastVerseCopied: '¡Versículo copiado!',
    toastPassageCopied: '¡Pasaje copiado!',
    toastShareCopied: '¡Versículo y enlace copiados — listos para compartir!',
    toastClipboardUnavailable: 'El acceso al portapapeles no está disponible en este navegador.',
    toastFavRemoved: 'Eliminado de favoritos.',
    toastFavSaved: 'Versículo guardado en favoritos.',
    toastLangSwitched: 'Idioma cambiado a español.'
  },
  pt: {
    pageTitle: 'Bible Explorer — Leia e compartilhe as Escrituras',
    skipLink: 'Ir para a busca bíblica',
    navExplore: 'Explorar',
    navRandom: 'Aleatório',
    navFavorites: 'Favoritos',
    labelLanguage: 'Idioma',
    heroEyebrow: 'As Escrituras para todos, em todos os lugares',
    heroTitle: 'Explore a Palavra.<br><em>Compartilhe a esperança.</em>',
    heroCopy: 'Pesquise qualquer passagem, explore livros e capítulos, ou descubra um versículo para ler e compartilhar hoje.',
    heroStart: 'Começar a explorar',
    heroDiscover: 'Descobrir um versículo',
    quickKicker: 'BUSCA RÁPIDA',
    quickHeading: 'Por onde você gostaria de começar?',
    refInputLabel: 'Referência bíblica',
    refPlaceholder: 'Tente João 3:16, Salmo 23 ou Romanos 8:28',
    findPassage: 'Buscar passagem',
    refHint: 'Exemplos: Genesis 1, John 3:16, Romans 8:28-39, Matthew 5:3-10',
    quickStartLabel: 'Início rápido:',
    topicLove: 'Amor · João 3:16',
    topicComfort: 'Consolo · Salmo 23',
    topicPeace: 'Paz · Fp 4:6-8',
    topicStrength: 'Força · Is 41:10',
    topicWisdom: 'Sabedoria · Pv 3:5-6',
    topicHope: 'Esperança · Rm 8:28-39',
    libraryKicker: 'A BIBLIOTECA',
    libraryHeading: 'Explore a Bíblia',
    librarySub: 'Escolha uma tradução, testamento, livro e capítulo.',
    labelTranslation: 'Tradução',
    labelTestament: 'Testamento',
    optAllTestaments: 'Antigo e Novo Testamento',
    optOT: 'Antigo Testamento',
    optNT: 'Novo Testamento',
    labelBook: 'Livro',
    labelChapter: 'Capítulo',
    selectBook: 'Selecione um livro',
    selectChapter: 'Selecione um capítulo',
    loadingChapters: 'Carregando capítulos…',
    couldNotLoadChapters: 'Não foi possível carregar os capítulos',
    chapterOption: 'Capítulo {n}',
    chaptersAvailable: '{n} capítulos disponíveis.',
    loadChapter: 'Carregar capítulo',
    loading: 'Carregando…',
    loadingLibrary: 'Carregando biblioteca bíblica…',
    booksReady: '{n} livros prontos para explorar.',
    metadataFallback: 'Não foi possível carregar o catálogo. Você ainda pode buscar por referência.',
    bookListUpdated: 'Lista de livros atualizada para esta tradução.',
    scriptureKicker: 'ESCRITURAS',
    resultsDefaultTitle: 'Sua passagem aparecerá aqui',
    resultsDefaultSub: 'Pesquise uma referência, escolha um tema rápido ou selecione um capítulo acima.',
    lookingUpTitle: 'Buscando sua passagem…',
    passageNotFoundTitle: 'Passagem não encontrada',
    passageNotFoundSub: 'Verifique a referência e tente novamente.',
    passageNotFoundHeading: 'Não conseguimos encontrar essa passagem',
    selectedPassage: 'Passagem selecionada',
    btnCopy: 'Copiar',
    btnShare: 'Compartilhar',
    labelFilterVerses: 'Filtrar versículos carregados',
    filterPlaceholder: 'Pesquisar palavras nesta passagem…',
    labelVerseOrder: 'Ordem dos versículos',
    sortAsc: 'Menor para maior',
    sortDesc: 'Maior para menor',
    labelVerseRange: 'Intervalo de versículos',
    allVerses: 'Todos os versículos',
    emptyTitle: 'Um espaço para descobrir',
    emptyCopy: 'Sua passagem selecionada aparecerá aqui, pronta para ler e compartilhar.',
    noMatchingTitle: 'Nenhum versículo corresponde a estes filtros',
    noMatchingCopy: 'Tente outra palavra-chave ou intervalo de versículos.',
    prevChapter: 'Capítulo anterior',
    nextChapter: 'Próximo capítulo',
    versesLoaded: '{n} versículo carregado · {t}',
    versesLoadedPlural: '{n} versículos carregados · {t}',
    randomKicker: 'UM MOMENTO DE DESCOBERTA',
    randomHeading: 'Um versículo, <em>para hoje.</em>',
    randomCopy: 'Reserve um momento para descobrir uma passagem. Escolha de onde ela vem e deixe o explorador surpreender você.',
    labelCollection: 'Escolha uma coleção',
    optEntireBible: 'Toda a Bíblia',
    labelRandomBook: 'Ou escolha um livro',
    anyBook: 'Qualquer livro',
    btnDiscoverRandom: 'Descobrir um versículo aleatório',
    discovering: 'Buscando…',
    randomPlaceholder: 'Um novo versículo está esperando para ser descoberto.',
    randomNextDiscovery: 'Sua próxima descoberta',
    favKicker: 'ESCRITURAS SALVAS',
    favHeading: 'Seus favoritos',
    favSub: 'Passagens que você salvou neste dispositivo.',
    btnClose: 'Fechar ×',
    noFavTitle: 'Nenhum favorito ainda',
    noFavCopy: 'Salve um versículo usando o ícone de coração.',
    favRead: 'Ler',
    favShare: 'Compartilhar',
    favRemove: 'Remover ×',
    saveFav: 'Salvar nos favoritos',
    removeFav: 'Remover dos favoritos',
    copyVerse: 'Copiar versículo',
    shareVerse: 'Compartilhar versículo',
    rateLimitTitle: 'Fazendo uma breve pausa',
    rateLimitDefault: 'A API da Bíblia está limitando temporariamente as solicitações.',
    rateLimitAvailable: 'Solicitações disponíveis em',
    rateLimitReady: 'Você já pode tentar sua solicitação novamente.',
    rateLimitReadyBadge: 'Pronto',
    rateLimitCooldownMsg: 'A API está em pausa. Por favor, aguarde {s} segundos.',
    rateLimitToastEnd: 'A pausa da API terminou. Você pode continuar explorando.',
    footerTagline: 'Feito para ler, aprender e compartilhar a Palavra de Deus.',
    footerCredit: 'Dados bíblicos fornecidos por',
    toastCopied: 'Copiado para a área de transferência.',
    toastVerseCopied: 'Versículo copiado!',
    toastPassageCopied: 'Passagem copiada!',
    toastShareCopied: 'Versículo e link copiados — prontos para compartilhar!',
    toastClipboardUnavailable: 'O acesso à área de transferência não está disponível neste navegador.',
    toastFavRemoved: 'Removido dos favoritos.',
    toastFavSaved: 'Versículo salvo nos favoritos.',
    toastLangSwitched: 'Idioma alterado para português.'
  }
};

let currentLang = 'en';

// Look up a localized UI string and replace {placeholder} tokens.
function t(key, vars = {}) {
  const dict = I18N[currentLang] || I18N.en;
  let text = dict[key] ?? I18N.en[key] ?? key;
  for (const [varKey, value] of Object.entries(vars)) {
    text = text.replaceAll(`{${varKey}}`, String(value));
  }
  return text;
}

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
  langSelect: document.querySelector('#langSelect'),
  toast: document.querySelector('#toast')
};

// List of canonical Bible books and their IDs, used to identify testament membership.
const BOOKS = [
  ['GEN','Genesis','OT'],['EXO','Exodus','OT'],['LEV','Leviticus','OT'],['NUM','Numbers','OT'],['DEU','Deuteronomy','OT'],['JOS','Joshua','OT'],['JDG','Judges','OT'],['RUT','Ruth','OT'],['1SA','1 Samuel','OT'],['2SA','2 Samuel','OT'],['1KI','1 Kings','OT'],['2KI','2 Kings','OT'],['1CH','1 Chronicles','OT'],['2CH','2 Chronicles','OT'],['EZR','Ezra','OT'],['NEH','Nehemiah','OT'],['EST','Esther','OT'],['JOB','Job','OT'],['PSA','Psalms','OT'],['PRO','Proverbs','OT'],['ECC','Ecclesiastes','OT'],['SNG','Song of Solomon','OT'],['ISA','Isaiah','OT'],['JER','Jeremiah','OT'],['LAM','Lamentations','OT'],['EZK','Ezekiel','OT'],['DAN','Daniel','OT'],['HOS','Hosea','OT'],['JOL','Joel','OT'],['AMO','Amos','OT'],['OBA','Obadiah','OT'],['JON','Jonah','OT'],['MIC','Micah','OT'],['NAM','Nahum','OT'],['HAB','Habakkuk','OT'],['ZEP','Zephaniah','OT'],['HAG','Haggai','OT'],['ZEC','Zechariah','OT'],['MAL','Malachi','OT'],['MAT','Matthew','NT'],['MRK','Mark','NT'],['LUK','Luke','NT'],['JHN','John','NT'],['ACT','Acts','NT'],['ROM','Romans','NT'],['1CO','1 Corinthians','NT'],['2CO','2 Corinthians','NT'],['GAL','Galatians','NT'],['EPH','Ephesians','NT'],['PHP','Philippians','NT'],['COL','Colossians','NT'],['1TH','1 Thessalonians','NT'],['2TH','2 Thessalonians','NT'],['1TI','1 Timothy','NT'],['2TI','2 Timothy','NT'],['TIT','Titus','NT'],['PHM','Philemon','NT'],['HEB','Hebrews','NT'],['JAS','James','NT'],['1PE','1 Peter','NT'],['2PE','2 Peter','NT'],['1JN','1 John','NT'],['2JN','2 John','NT'],['3JN','3 John','NT'],['JUD','Jude','NT'],['REV','Revelation','NT']
].map(([id, name, testament]) => ({ id, name, testament }));

const SHARE_ICON_SVG = '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><line x1="8.59" y1="13.51" x2="15.42" y2="17.49"/><line x1="15.41" y1="6.51" x2="8.59" y2="10.49"/></svg>';
const COPY_ICON_SVG = '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>';

// Apply the active UI language across static and dynamic elements.
function applyLanguage(lang) {
  currentLang = I18N[lang] ? lang : 'en';
  localStorage.setItem(STORAGE_KEYS.lang, currentLang);
  document.documentElement.lang = currentLang;
  document.title = t('pageTitle');

  if (elements.langSelect) {
    elements.langSelect.value = currentLang;
    elements.langSelect.setAttribute('aria-label', t('labelLanguage'));
  }

  document.querySelectorAll('[data-i18n]').forEach(el => {
    const key = el.getAttribute('data-i18n');
    // Preserve active passage title/subtitle if a passage is already loaded.
    if (currentPassage && (el.id === 'resultsTitle' || el.id === 'resultsSubtitle')) return;
    if (currentRandomVerse && (el.id === 'randomVerseText' || el.id === 'randomVerseReference')) return;
    el.textContent = t(key);
  });

  document.querySelectorAll('[data-i18n-html]').forEach(el => {
    el.innerHTML = t(el.getAttribute('data-i18n-html'));
  });

  document.querySelectorAll('[data-i18n-placeholder]').forEach(el => {
    el.setAttribute('placeholder', t(el.getAttribute('data-i18n-placeholder')));
  });

  // Update dynamic default select labels while preserving current selections.
  if (elements.bookSelect.options[0] && elements.bookSelect.options[0].value === '') {
    elements.bookSelect.options[0].textContent = t('selectBook');
  }
  if (elements.chapterSelect.options[0] && elements.chapterSelect.options[0].value === '') {
    elements.chapterSelect.options[0].textContent = t('selectChapter');
  }
  if (elements.randomBookSelect.options[0] && elements.randomBookSelect.options[0].value === '') {
    elements.randomBookSelect.options[0].textContent = t('anyBook');
  }
  if (elements.verseRangeSelect.options[0] && elements.verseRangeSelect.options[0].value === 'all') {
    elements.verseRangeSelect.options[0].textContent = t('allVerses');
  }

  if (currentBooks.length) {
    elements.browserStatus.textContent = t('booksReady', { n: currentBooks.length });
  }

  if (currentPassage) {
    renderVerses();
    const count = currentVerses.length;
    elements.resultsFooter.textContent = t(count === 1 ? 'versesLoaded' : 'versesLoadedPlural', {
      n: count,
      t: elements.resultsSubtitle.textContent
    });
  }

  if (!elements.favoritesSection.hidden) {
    renderFavorites();
  }
}

// Make a request and reuse a cached response when the same URL is requested again.
async function apiRequest(path) {
  const url = `${API_BASE}${path}`;

  if (responseCache.has(url)) return responseCache.get(url);

  const remainingCooldown = rateLimitUntil - Date.now();
  if (remainingCooldown > 0) {
    throw new Error(t('rateLimitCooldownMsg', { s: Math.ceil(remainingCooldown / 1000) }));
  }

  const response = await fetch(url, { headers: { Accept: 'application/json' } });

  if (response.status === 429) {
    let message = t('rateLimitDefault');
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
      detail.textContent = t('rateLimitReady');
      countdown.textContent = t('rateLimitReadyBadge');
      progress.style.setProperty('--cooldown-progress', '0%');
      showToast(t('rateLimitToastEnd'));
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

// Build a shareable URL that preserves reference, translation, and UI language.
function buildShareUrl(reference, translationId) {
  const url = new URL(window.location.href);
  url.search = '';
  url.hash = '';
  if (reference) url.searchParams.set('ref', reference);
  if (translationId) url.searchParams.set('translation', translationId);
  if (currentLang !== 'en') url.searchParams.set('lang', currentLang);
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

  await copyText(`${formattedQuote}\n${shareUrl}`, t('toastShareCopied'));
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
    elements.browserStatus.textContent = t('booksReady', { n: currentBooks.length || 66 });
  } catch (error) {
    elements.browserStatus.textContent = t('metadataFallback');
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

  elements.bookSelect.innerHTML = `<option value="">${escapeHTML(t('selectBook'))}</option>`;
  filteredBooks.forEach(item => elements.bookSelect.add(new Option(item.name || findBook(item.id)?.name || item.id, item.id)));
  elements.bookSelect.disabled = false;
  elements.chapterSelect.innerHTML = `<option value="">${escapeHTML(t('selectChapter'))}</option>`;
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
  elements.randomBookSelect.innerHTML = `<option value="">${escapeHTML(t('anyBook'))}</option>`;
  BOOKS.filter(book => scope === 'ALL' || book.testament === scope).forEach(book => elements.randomBookSelect.add(new Option(book.name, book.id)));
}

// Load the chapter list for the selected book.
async function loadChapters() {
  const bookId = elements.bookSelect.value;
  if (!bookId) {
    elements.chapterSelect.innerHTML = `<option value="">${escapeHTML(t('selectChapter'))}</option>`;
    elements.chapterSelect.disabled = true;
    elements.loadChapterBtn.disabled = true;
    return;
  }

  elements.chapterSelect.disabled = true;
  elements.chapterSelect.innerHTML = `<option value="">${escapeHTML(t('loadingChapters'))}</option>`;
  elements.browserStatus.textContent = t('loadingChapters');

  try {
    const data = await apiRequest(`/data/${encodeURIComponent(elements.translationSelect.value)}/${encodeURIComponent(bookId)}`);
    const chapters = normalizeCollection(data, ['chapters', 'data']);
    elements.chapterSelect.innerHTML = `<option value="">${escapeHTML(t('selectChapter'))}</option>`;
    chapters.forEach((chapter, index) => {
      const number = typeof chapter === 'number' || typeof chapter === 'string' ? chapter : (chapter.chapter || chapter.number || chapter.id || index + 1);
      elements.chapterSelect.add(new Option(t('chapterOption', { n: number }), number));
    });
    elements.chapterSelect.disabled = false;
    elements.browserStatus.textContent = t('chaptersAvailable', { n: chapters.length });
  } catch (error) {
    elements.chapterSelect.innerHTML = `<option value="">${escapeHTML(t('couldNotLoadChapters'))}</option>`;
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
  elements.loadChapterBtn.textContent = t('loading');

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
    elements.loadChapterBtn.innerHTML = `<span data-i18n="loadChapter">${escapeHTML(t('loadChapter'))}</span> <span aria-hidden="true">→</span>`;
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
  elements.resultsTitle.textContent = t('lookingUpTitle');
  elements.resultsSubtitle.textContent = reference;

  try {
    const data = await apiRequest(`/${encodeURIComponent(reference.trim()).replace(/%20/g, '+')}?translation=${encodeURIComponent(translation)}`);
    currentChapterContext = null;
    currentPassage = data;
    renderPassage(data, data.verses || []);
  } catch (error) {
    currentChapterContext = null;
    currentPassage = null;
    updateChapterPager();
    elements.resultsTitle.textContent = t('passageNotFoundTitle');
    elements.resultsSubtitle.textContent = t('passageNotFoundSub');
    elements.verseList.innerHTML = `<div class="empty-state"><span class="empty-icon" aria-hidden="true">⌕</span><h3>${escapeHTML(t('passageNotFoundHeading'))}</h3><p>${escapeHTML(error.message)}</p></div>`;
    elements.resultActions.hidden = true;
    elements.verseTools.hidden = true;
    elements.resultsFooter.hidden = true;
  }
}

// Dynamically build verse-range options so even long chapters (e.g. Psalm 119) are supported.
function populateVerseRanges(verses) {
  const maxVerse = verses.reduce((max, item) => Math.max(max, Number(item.verse) || 0), 0);
  elements.verseRangeSelect.innerHTML = `<option value="all">${escapeHTML(t('allVerses'))}</option>`;
  if (maxVerse <= 10) return;

  for (let start = 1; start <= maxVerse; start += 10) {
    const end = Math.min(start + 9, maxVerse);
    elements.verseRangeSelect.add(new Option(`${start}–${end}`, `${start}-${end}`));
  }
}

// Render the selected passage and refresh the verse filters.
function renderPassage(data, verses) {
  currentVerses = verses.map((verse, index) => ({ ...verse, verse: Number(verse.verse || index + 1) }));
  elements.resultsTitle.textContent = data.reference || t('selectedPassage');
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
  elements.resultsFooter.textContent = t(currentVerses.length === 1 ? 'versesLoaded' : 'versesLoadedPlural', {
    n: currentVerses.length,
    t: elements.resultsSubtitle.textContent
  });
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
    elements.verseList.innerHTML = `<div class="empty-state"><span class="empty-icon" aria-hidden="true">⌕</span><h3>${escapeHTML(t('noMatchingTitle'))}</h3><p>${escapeHTML(t('noMatchingCopy'))}</p></div>`;
    return;
  }

  const favorites = getFavorites();
  const translationId = currentPassage?.translation_id || elements.translationSelect.value;

  elements.verseList.innerHTML = verses.map(verse => {
    const reference = `${verse.book_name || currentPassage.reference.split(' ')[0]} ${verse.chapter}:${verse.verse}`;
    const isSaved = favorites.some(item => item.reference === reference && item.translation_id === translationId);
    const favLabel = isSaved ? t('removeFav') : t('saveFav');
    return `<article class="verse-card">
      <span class="verse-number">${verse.verse}</span>
      <p class="verse-text">${escapeHTML(verse.text)}</p>
      <div class="verse-actions">
        <button type="button" class="${isSaved ? 'saved' : ''}" data-action="favorite" data-reference="${escapeHTML(reference)}" data-verse="${verse.verse}" aria-label="${escapeHTML(favLabel)}" title="${escapeHTML(favLabel)}">${isSaved ? '♥' : '♡'}</button>
        <button type="button" data-action="copy-verse" data-reference="${escapeHTML(reference)}" data-verse="${verse.verse}" title="${escapeHTML(t('copyVerse'))}" aria-label="${escapeHTML(t('copyVerse'))}">${COPY_ICON_SVG}</button>
        <button type="button" data-action="share-verse" data-reference="${escapeHTML(reference)}" data-verse="${verse.verse}" title="${escapeHTML(t('shareVerse'))}" aria-label="${escapeHTML(t('shareVerse'))}">${SHARE_ICON_SVG}</button>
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
    showToast(t('toastFavRemoved'));
  } else {
    favorites.unshift({ reference, text: verseText, translation_id: translationId, translation_name: tName });
    showToast(t('toastFavSaved'));
  }

  saveFavorites(favorites);
  if (currentPassage) renderVerses();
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
  elements.randomFavoriteBtn.setAttribute('aria-label', isSaved ? t('removeFav') : t('saveFav'));
}

// Display the saved verses with Read, Share, and Remove actions.
function renderFavorites() {
  const favorites = getFavorites();
  if (!favorites.length) {
    elements.favoritesList.innerHTML = `<div class="empty-state"><span class="empty-icon" aria-hidden="true">♡</span><h3>${escapeHTML(t('noFavTitle'))}</h3><p>${escapeHTML(t('noFavCopy'))}</p></div>`;
    return;
  }

  elements.favoritesList.innerHTML = favorites.map((item, index) => `<article class="favorite-item">
    <div>
      <strong>${escapeHTML(item.reference)}</strong>
      <p>${escapeHTML(item.text)}</p>
      <small>${escapeHTML(item.translation_name || item.translation_id)}</small>
    </div>
    <div class="favorite-actions">
      <button type="button" data-favorite-action="read" data-favorite-index="${index}">${escapeHTML(t('favRead'))}</button>
      <button type="button" data-favorite-action="share" data-favorite-index="${index}">${escapeHTML(t('favShare'))}</button>
      <button type="button" class="fav-remove-btn" data-favorite-action="remove" data-favorite-index="${index}" aria-label="${escapeHTML(t('favRemove'))} ${escapeHTML(item.reference)}">${escapeHTML(t('favRemove'))}</button>
    </div>
  </article>`).join('');
}

// Copy text to the clipboard with a fallback message for unsupported browsers.
async function copyText(text, successMessage = t('toastCopied')) {
  try {
    await navigator.clipboard.writeText(text);
    showToast(successMessage);
  } catch (_) {
    showToast(t('toastClipboardUnavailable'));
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
  elements.randomVerseBtn.textContent = t('discovering');

  try {
    const data = await apiRequest(path);
    const verse = data.random_verse || data.verse || data;
    const book = verse.book || verse.book_name || verse.bookName || 'Scripture';
    const chapter = verse.chapter || '';
    const verseNumber = verse.verse || verse.verse_number || '';
    const reference = verse.reference || `${book} ${chapter}:${verseNumber}`;
    const text = (verse.text || data.text || '').trim();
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
    elements.randomVerseBtn.innerHTML = `<span data-i18n="btnDiscoverRandom">${escapeHTML(t('btnDiscoverRandom'))}</span> <span aria-hidden="true">✦</span>`;
  }
}

// Switch website language from the header dropdown.
elements.langSelect.addEventListener('change', () => {
  applyLanguage(elements.langSelect.value);
  showToast(t('toastLangSwitched'));
});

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
    elements.browserStatus.textContent = t('bookListUpdated');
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
  if (button.dataset.action === 'copy-verse') copyText(`"${verse.text.trim()}" — ${reference} (${tName})`, t('toastVerseCopied'));
  if (button.dataset.action === 'share-verse') shareScripture({ reference, text: verse.text, translationName: tName, translationId });
});

// Copy the entire currently loaded passage.
elements.copyPassageBtn.addEventListener('click', () => {
  if (!currentPassage) return;
  const tName = currentPassage.translation_name || translationName(currentPassage.translation_id || elements.translationSelect.value);
  const text = currentPassage.text || currentVerses.map(verse => verse.text).join(' ');
  copyText(`${currentPassage.reference} (${tName})\n\n${text.trim()}`, t('toastPassageCopied'));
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
  copyText(`"${currentRandomVerse.text}" — ${currentRandomVerse.reference} (${currentRandomVerse.translation_name})`, t('toastVerseCopied'));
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
    if (currentPassage) renderVerses();
    syncRandomFavoriteState();
    showToast(t('toastFavRemoved'));
  }
});

// Restore shared URL parameters and saved UI language on startup.
const urlParams = new URLSearchParams(window.location.search);
const sharedReference = urlParams.get('ref');
const sharedTranslation = urlParams.get('translation');
const initialLang = urlParams.get('lang') || localStorage.getItem(STORAGE_KEYS.lang) || 'en';

applyLanguage(initialLang);

initializeApp(sharedTranslation).then(() => {
  if (sharedReference) {
    elements.referenceInput.value = sharedReference;
    searchReference(sharedReference, sharedTranslation);
  }
});
