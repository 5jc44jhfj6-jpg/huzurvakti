/* ========================================================
   Namaz Vakti - Application Core Engine v2.5
   ======================================================== */

const APP_STATE = {
  currentPage: 'home',
  kokSekme: 'home',     // en son açık olan sekme (geri düğmeleri buraya döner)
  userLocation: { lat: 40.5233, lng: 28.8350 }, // Armutlu, Yalova
  currentCity: 'Yalova',
  currentDistrict: 'Armutlu',
  prayerTimes: null,
  isDarkTheme: true,
  greenTheme: false,
  fontSize: 20,
  qiblaAngle: 0,
  surahList: [],
  activePrayerId: null,
  notifyEnabled: false,
  notifyOffset: 0,
  notifySound: 'ezan',
  ezanSesi: 1,           // v70: 1 klasik, 2-4 telifsiz ezanlar
  canliSayac: true,      // v70: iPhone kilit ekranı canlı geri sayım
  notifyBoth: false,
  notifyCuma: true,
  notifyKuranHafta: true,
  notifyKandil: true,
  notifyAyet: true,      // v65.6: sabah Günün Âyeti bildirimi
  notifyAyetSaat: 8,     // saat (0-23)
  sabahAlarm: false,     // v66.4: sabah ezanı alarmı (kullanıcının seçtiği saatte ezan sesiyle)
  sabahAlarmSaat: '06:30',
  sabahSessiz: true,     // v74.1: telefon sessizdeyken de çalsın (yeni uygulamalarda)
  sabahAlarmSes: 'zil',  // v74.1: 'zil' (sabah zili) | 'ezan'
  lightTheme: false,
  temaModu: 'acik',    // v67.5: varsayılan hep açık (krem); vakte göre / hep koyu Ayarlar'dan
  bigText: false,
  qari: 'afs'
};

document.addEventListener('DOMContentLoaded', initApp);

// Ana sayfa dışındaki her sayfaya belli belirsiz canlı gökyüzü katmanı ekler
function injectPageSky() {
  try {
    const html = '<div class="page-sky-inner">' +
      '<span class="rays"></span><span class="aurora a1"></span><span class="aurora a2"></span>' +
      '<span class="cloud c1"></span><span class="cloud c2"></span><span class="cloud c3"></span>' +
      '<span class="gust g1"></span><span class="gust g2"></span><span class="gust g3"></span>' +
      '<span class="mote m1"></span><span class="mote m2"></span><span class="mote m3"></span>' +
      '<span class="mote m4"></span><span class="mote m5"></span><span class="mote m6"></span>' +
      '<span class="mote m7"></span><span class="mote m8"></span><span class="mote m9"></span>' +
      '<span class="mote m10"></span>' +
      '</div>';
    document.querySelectorAll('.page-section:not(#page-home) > .hero-frame-box').forEach(box => {
      if (box.querySelector(':scope > .page-sky')) return;
      const sky = document.createElement('div');
      sky.className = 'page-sky';
      sky.setAttribute('aria-hidden', 'true');
      sky.innerHTML = html;
      box.insertBefore(sky, box.firstChild);
    });
  } catch (e) { console.warn('page-sky eklenemedi:', e); }
}

function initApp() {
  loadSavedSettings();
  applyStateSettings();
  injectPageSky();
  populateLocationsDropdown();
  setupNavTabs();
  setupSettingsListeners();
  startClockTimer();
  // Günün Âyeti features.js içinden yüklenir (loadDailyAyet)
  initPrayerGuideSection();

  // Initial prayer times fetch
  fetchPrayerTimes(APP_STATE.userLocation.lat, APP_STATE.userLocation.lng);

  // Initialize Quran Surah list immediately with all 114 Surahs
  initQuranSection();

  // Açılış ekranı kaldırıldı: telefonun kendi açılış görselinden sonra
  // ikinci bir "Namaz Dostu" ekranı gösterilmiyor, doğrudan ana sayfa açılıyor.
  // v67.2: Kul Şerif açılış görseli kısa bir süre görünür, sonra yumuşakça kaybolur
  const loader = document.getElementById('loading-screen');
  if (loader) {
    const kalan = Math.max(0, 1400 - (performance.now ? performance.now() : 0));
    setTimeout(() => {
      loader.style.opacity = '0';
      setTimeout(() => { loader.style.display = 'none'; }, 520);
    }, kalan);
  }

  setTimeout(() => {

    // Puan isteme kartı (yalnızca mağazadan kurulu uygulamada)
    try { hvMaybeAskRating(); } catch (e) {}

    // First time Notification Prompt
    if (!localStorage.getItem('namaz_vakti_v25_prompted')) {
      localStorage.setItem('namaz_vakti_v25_prompted', 'true');
      setTimeout(() => {
        const notifyModal = document.getElementById('notify-permission-modal');
        if (notifyModal) notifyModal.style.display = 'flex';
      }, 600); // Wait a bit after loader is hidden
    }
  }, 250);
}

// Navigation Tab Handler
function setupNavTabs() {
  document.querySelectorAll('.nav-tab').forEach(tab => {
    tab.addEventListener('click', () => {
      const targetPage = tab.getAttribute('data-page');
      navigateTo(targetPage);
    });
  });
}

// Maps every sub-page to its parent bottom-nav tab so the correct tab stays highlighted
const PAGE_PARENT = {
  home: 'home',
  // v67.0 yeni sekme düzeni: Bugün · Kur'an · Öğren · Takibim · Ayarlar
  kurandua: 'kurandua', quran: 'kurandua', mushaf: 'kurandua', dinle: 'kurandua', hatim: 'kurandua', 'onemli-sureler': 'kurandua', 'ayet-arama': 'kurandua', 'kuran-nedir': 'kurandua',
  ogren: 'ogren', 'namaz-ogren': 'ogren', 'kuran-ogren': 'ogren', dualar: 'ogren',
  anlayarak: 'ogren', 'gece-rutini': 'ogren', tesbihat: 'ogren', 'dua-defteri': 'ogren', kelime: 'ogren', cocuk: 'ogren', duvar: 'kurandua',
  guide: 'ogren', 'namaz-programi': 'ogren', 'namaz-nedir': 'ogren', taharet: 'ogren', 'ozel-namaz': 'ogren',
  ezber: 'ogren', sifirdan: 'ogren', 'dua-ogrenme': 'ogren', elifba: 'ogren', tecvid: 'ogren',
  ezkar: 'ogren', 'gunluk-dua': 'ogren', esma: 'ogren', 'kirk-hadis': 'ogren', iman: 'ogren', peygamberler: 'ogren', siyer: 'ogren', sozluk: 'ogren', quiz: 'ogren',
  ibadet: 'ibadet', 'namaz-takibi': 'ibadet', kaza: 'ibadet', oruc: 'ibadet', zikirmatik: 'home', qibla: 'home',   /* v72: Zikirmatik ve Kıble yalnız ana sayfada */ 'hac-umre': 'ogren', geceler: 'ogren', imsakiye: 'ibadet', takvim: 'ibadet', cevirici: 'ibadet',
  zekat: 'ogren', fitre: 'ogren',   /* v72: Öğren → Daha fazla */
  settings: 'settings', araclar: 'settings', kaynaklar: 'settings', paylasim: 'settings', bebek: 'ogren', cuma: 'settings'
};

/* Geri: sayfaya ana sayfadaki Hızlı Erişim'den gelindiyse ana sayfaya, aksi hâlde ait olduğu sekmeye döner (v65.1) */
const HV_SEKMELER = ['home', 'kurandua', 'ogren', 'namaz-ogren', 'kuran-ogren', 'dualar', 'ibadet', 'araclar', 'settings'];
const HV_SEKME_AD = { home: 'Bugün', kurandua: "Kur'an", ogren: 'Öğren', 'namaz-ogren': 'Namaz Öğren', 'kuran-ogren': "Kur'an ve Sûre Öğren", dualar: 'Dualar ve Zikirler', ibadet: 'Takibim', araclar: 'Araçlar', settings: 'Ayarlar' };
function hvGeri(varsayilan) {
  navigateTo(APP_STATE.kokSekme || varsayilan || 'home');
}
window.hvGeri = hvGeri;

/* ══════════ v67.0 YENİ KABUK YARDIMCILARI ══════════ */
// Gece mi? (yatsı ezanından imsaka kadar) — vakitler yoksa 21:00–05:00
function hvGeceMi() {
  const t = APP_STATE.prayerTimes;
  const now = new Date(); const dk = now.getHours() * 60 + now.getMinutes();
  const m = (x) => { const p = String(x || '').split(':'); return (parseInt(p[0], 10) || 0) * 60 + (parseInt(p[1], 10) || 0); };
  if (!t || !t.Isha || !t.Fajr) return dk >= 21 * 60 || dk < 5 * 60;
  return dk >= m(t.Isha) || dk < m(t.Fajr);
}
window.hvGeceMi = hvGeceMi;
// Şu anki vakit dilimi → ana sayfa fotoğrafı
const HV_VAKIT_FOTO = { Fajr: 'safak', Sunrise: 'sabah', Dhuhr: 'ogle', Asr: 'ikindi', Maghrib: 'aksam', Isha: 'gece' };
// v70.4: vaktin içinde ışık da değişsin — kuşluk vakti pembe gökyüzü kalmasın, akşam ezanından sonra gece gelsin
function hvVakitFotoSec(aktif, now) {
  const dk = (id) => {
    const t = APP_STATE.prayerTimes && APP_STATE.prayerTimes[id];
    if (!t) return null;
    const [h, m] = t.split(':').map(Number);
    const d = new Date(now); d.setHours(h, m, 0, 0); return d;
  };
  const gecen = (id) => { const d = dk(id); return d ? (now - d) / 60000 : 0; };
  // v72.8: güneşten 75 dk sonra öğle fotoğrafına geçme kaldırıldı → güneş fotoğrafı öğle vaktine kadar kalır (kullanıcı isteği)
  // v72.8: akşamdan 50 dk sonra gece fotoğrafına geçme de kaldırıldı → her vakit kendi fotoğrafıyla (kullanıcı isteği)
  return HV_VAKIT_FOTO[aktif] || 'ogle';
}
function hvFotoGecis(eski) {
  document.querySelectorAll('.ya-foto').forEach(el => {
    const o = document.createElement('div');
    o.className = 'ya-foto-eski';
    o.style.backgroundImage = `url(img/vakit_${eski}.webp?v=w1)`;
    el.appendChild(o);
    requestAnimationFrame(() => requestAnimationFrame(() => { o.style.opacity = '0'; }));
    setTimeout(() => o.remove(), 2600);
  });
}
// Durum çubuğu rengi (iOS kabuğu theme-color'ı izler)
const HV_UST_RENK = { safak: '#8a6879', sabah: '#8d6c5d', ogle: '#374d66', ikindi: '#625d67', aksam: '#6d2917', gece: '#051429' };   // v72.2 yeni vakit fotoğrafları
function hvTemaRengi() {
  try {
    let renk;
    const ana = APP_STATE.currentPage === 'home';
    if (ana) renk = HV_UST_RENK[document.body.dataset.foto] || '#5a4a3a';
    else renk = document.body.classList.contains('light-theme') ? '#f8f1e4' : '#1a110a';
    let m = document.querySelector('meta[name="theme-color"]');
    if (!m) { m = document.createElement('meta'); m.name = 'theme-color'; document.head.appendChild(m); }
    if (m.content !== renk) m.content = renk;
  } catch (e) {}
}
window.hvTemaRengi = hvTemaRengi;
// "Öğle" → "Öğleye", "Akşam" → "Akşama" …
const HV_YONELME = { Fajr: 'İmsaka', Sunrise: 'Güneşe', Dhuhr: 'Öğleye', Asr: 'İkindiye', Maghrib: 'Akşama', Isha: 'Yatsıya' };
function hvBildirimAyarinaGit() {
  navigateTo('settings');
  setTimeout(() => {
    const el = document.getElementById('notify-toggle');
    const g = el && el.closest('.settings-group');
    if (g) g.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }, 120);
}
window.hvBildirimAyarinaGit = hvBildirimAyarinaGit;
// Konum adını ana sayfa başlığına kopyala
function hvKonumYansit() {
  const k = document.getElementById('ya-konum-ad');
  if (!k) return;
  const d = APP_STATE.currentDistrict, c = APP_STATE.currentCity;
  const ad = (d && d !== 'Merkez') ? d : (c || ((document.getElementById('header-location') || {}).textContent || 'Konum'));
  if (k.textContent !== ad) k.textContent = ad;
}
window.hvKonumYansit = hvKonumYansit;

function navigateTo(pageId) {
  if (pageId === 'fitre') { pageId = 'zekat'; setTimeout(() => { if (typeof zfSec === 'function') zfSec('fitre'); }, 30); }
  if (pageId === 'ruya') pageId = 'araclar';   // Rüya Tabirleri kaldırıldı (v65.1)
  if (pageId === 'cevirici') { pageId = 'takvim'; setTimeout(() => { if (typeof tkSec === 'function') tkSec('cevirici'); }, 30); }   // Tarih Çevirici artık Takvim sayfasında sekme
  // Pause audio when leaving page
  const audioPlayer = document.getElementById('surah-audio-player');
  if (audioPlayer) {
    audioPlayer.pause();
  }
  // Mushaf ve ezber seslerini de durdur (features.js)
  try { if (typeof hvMvDurdur === 'function') hvMvDurdur(); } catch (e) {}
  try { if (typeof hvEzSesDurdur === 'function') hvEzSesDurdur(); } catch (e) {}
  try { if (typeof hvSdSesDurdur === 'function') hvSdSesDurdur(); } catch (e) {}
  // Kıble sayfasından çıkılıyorsa pusula sensörünü bırak
  try {
    if (APP_STATE.currentPage === 'qibla' && pageId !== 'qibla' && typeof hvPusulaDurdur === 'function') hvPusulaDurdur();
  } catch (e) {}

  document.querySelectorAll('.page-section').forEach(sec => {
    sec.classList.remove('active');
  });

  const activeSec = document.getElementById('page-' + pageId);
  if (activeSec) {
    activeSec.classList.add('active');
    const box = activeSec.querySelector('.hero-frame-box');
    if (box) box.scrollTop = 0;
  }

  // Highlight the parent tab (feature sub-pages keep their hub tab lit)
  const parent = PAGE_PARENT[pageId] || pageId;
  document.querySelectorAll('.nav-tab').forEach(t => {
    t.classList.toggle('active', t.getAttribute('data-page') === parent);
  });

  if (APP_STATE.currentPage !== pageId) APP_STATE.oncekiSayfa = APP_STATE.currentPage;
  if (HV_SEKMELER.indexOf(pageId) >= 0) APP_STATE.kokSekme = pageId;   // son ziyaret edilen sekme: geri düğmeleri buraya döner
  APP_STATE.currentPage = pageId;

  if (pageId === 'qibla') {
    initQiblaCompass();
  }
  if (pageId === 'settings') { try { hvSabahAlarmBilgiYaz(); } catch (e) {} }

  // Lazy-initialise feature pages (defined in features.js)
  if (window.FEATURE_ROUTES && typeof window.FEATURE_ROUTES[pageId] === 'function') {
    try { window.FEATURE_ROUTES[pageId](); } catch (e) { console.warn('Feature route error:', pageId, e); }
  }
  hvGeriEtiketle(activeSec);
  document.body.classList.toggle('ana-sayfada', pageId === 'home');
  hvTemaRengi();
}
window.navigateTo = navigateTo;

/* Geri düğmesi etiketi: ana sayfadan gelindiyse "← Ana Sayfa", yoksa kendi sekmesinin adı (v65.1) */
function hvGeriEtiketle(sec) {
  if (!sec) return;
  sec.querySelectorAll('.hub-back-btn').forEach(b => {
    const oc = b.getAttribute('onclick') || '';
    if (oc.indexOf('hvGeri(') < 0) return;
    if (!b.dataset.orj) b.dataset.orj = b.innerHTML;
    b.innerHTML = '‹ ' + (HV_SEKME_AD[APP_STATE.kokSekme] || 'Geri');
  });
}

// Local Storage & Settings
function loadSavedSettings() {
  try {
    const data = localStorage.getItem('namaz_vakti_v25');
    if (data) {
      const parsed = JSON.parse(data);
      Object.assign(APP_STATE, parsed);
    }
  } catch (e) {
    console.warn('LocalStorage error:', e);
  }
}

function saveSettings() {
  localStorage.setItem('namaz_vakti_v25', JSON.stringify({
    currentCity: APP_STATE.currentCity,
    currentDistrict: APP_STATE.currentDistrict,
    userLocation: APP_STATE.userLocation,
    qiblaAngle: APP_STATE.qiblaAngle,
    isDarkTheme: APP_STATE.isDarkTheme,
    greenTheme: APP_STATE.greenTheme,
    notifyEnabled: APP_STATE.notifyEnabled,
    notifyOffset: APP_STATE.notifyOffset,
    notifySound: APP_STATE.notifySound,
    ezanSesi: APP_STATE.ezanSesi,
    canliSayac: APP_STATE.canliSayac,
    notifyBoth: APP_STATE.notifyBoth,
    notifyCuma: APP_STATE.notifyCuma,
    notifyKuranHafta: APP_STATE.notifyKuranHafta,
    notifyKandil: APP_STATE.notifyKandil,
    notifyAyet: APP_STATE.notifyAyet,
    notifyAyetSaat: APP_STATE.notifyAyetSaat,
    sabahAlarm: APP_STATE.sabahAlarm,
    sabahAlarmSaat: APP_STATE.sabahAlarmSaat,
    sabahSessiz: APP_STATE.sabahSessiz,
    sabahAlarmSes: APP_STATE.sabahAlarmSes,
    lightTheme: APP_STATE.lightTheme,
    temaModu: APP_STATE.temaModu || 'oto',
    bigText: APP_STATE.bigText,
    qari: APP_STATE.qari,
    timeOffsets: APP_STATE.timeOffsets || {},
    fontSize: APP_STATE.fontSize
  }));
}

function applyStateSettings() {
  // Tema: her zaman koyu zemin; "Lüks Gece" anahtarı bakır ↔ yeşil arasında geçiş yapar
  // Tema: gündüz (açık) ya da gece (bakır / yeşil)
  // v67.0: Tema modu — 'oto' (vakte göre: yatsıdan imsaka koyu), 'acik', 'koyu'
  const mod = APP_STATE.temaModu || 'acik';
  const gunduz = mod === 'acik' ? true : (mod === 'koyu' ? false : !hvGeceMi());
  APP_STATE.lightTheme = gunduz;
  document.body.classList.toggle('light-theme', gunduz);
  const temaSec = document.getElementById('tema-modu');
  if (temaSec) temaSec.value = mod;
  document.body.classList.toggle('dark-theme', !gunduz);
  document.body.classList.toggle('green-theme', !gunduz && !!APP_STATE.greenTheme);
  hvTemaRengi();
  document.documentElement.classList.toggle('hv-buyuk', !!APP_STATE.bigText);
  const lightToggle = document.getElementById('light-toggle');
  if (lightToggle) lightToggle.checked = gunduz;
  const bigToggle = document.getElementById('big-text-toggle');
  if (bigToggle) bigToggle.checked = !!APP_STATE.bigText;

  const themeToggle = document.getElementById('theme-toggle');
  if (themeToggle) themeToggle.checked = !!APP_STATE.greenTheme;

  const fontSlider = document.getElementById('font-size-slider');
  if (fontSlider) fontSlider.value = APP_STATE.fontSize;

  document.documentElement.style.setProperty('--quran-font-size', APP_STATE.fontSize + 'px');
  const sizeVal = document.getElementById('font-size-val');
  if (sizeVal) sizeVal.textContent = APP_STATE.fontSize + 'px';

  const notifyToggle = document.getElementById('notify-toggle');
  if (notifyToggle) notifyToggle.checked = APP_STATE.notifyEnabled;

  const notifyTime = document.getElementById('notify-time');
  if (notifyTime) notifyTime.value = APP_STATE.notifyOffset;

  const notifySound = document.getElementById('notify-sound');
  if (notifySound) notifySound.value = APP_STATE.notifySound;
  const ezanSesi = document.getElementById('ezan-sesi');
  if (ezanSesi) ezanSesi.value = String(APP_STATE.ezanSesi || 1);
  const canliT = document.getElementById('canli-toggle');
  if (canliT) canliT.checked = APP_STATE.canliSayac !== false;
  const canliS = document.getElementById('canli-satir');
  if (canliS) canliS.style.display = (window.webkit && window.webkit.messageHandlers && window.webkit.messageHandlers.canli) ? '' : 'none';
  if (canliS && window.hvIsAndroid) { const l = canliS.querySelector('label'); if (l) l.innerHTML = 'Bildirim çubuğunda canlı geri sayım<br><small style="font-weight:500;color:var(--text-sub)">Sıradaki vakte kalan süre</small>'; }

  const notifyBoth = document.getElementById('notify-both');
  if (notifyBoth) notifyBoth.checked = !!APP_STATE.notifyBoth;

  const notifyCuma = document.getElementById('notify-cuma');
  if (notifyCuma) notifyCuma.checked = APP_STATE.notifyCuma !== false;
  const notifyKH = document.getElementById('notify-kuranhafta');
  if (notifyKH) notifyKH.checked = APP_STATE.notifyKuranHafta !== false;
  const notifyKandil = document.getElementById('notify-kandil');
  if (notifyKandil) notifyKandil.checked = APP_STATE.notifyKandil !== false;
  const notifyAyet = document.getElementById('notify-ayet');
  if (notifyAyet) notifyAyet.checked = APP_STATE.notifyAyet !== false;
  const notifyAyetSaat = document.getElementById('notify-ayet-saat');
  if (notifyAyetSaat) notifyAyetSaat.value = String(parseInt(APP_STATE.notifyAyetSaat, 10) || 8);
  const sabahAlarmCb = document.getElementById('sabah-alarm-toggle');
  if (sabahAlarmCb) sabahAlarmCb.checked = !!APP_STATE.sabahAlarm;
  const sabahAlarmInp = document.getElementById('sabah-alarm-saat');
  if (sabahAlarmInp) sabahAlarmInp.value = hvSaatGecerli(APP_STATE.sabahAlarmSaat) || '06:30';
  try { hvSabahAlarmBilgiYaz(); } catch (e) {}

  const settingsQariSelect = document.getElementById('settings-qari-select');
  if (settingsQariSelect) {
    let q = null; try { q = localStorage.getItem('hv_dinle_qari'); } catch (e) {}
    settingsQariSelect.value = q || 'yasser';
    if (settingsQariSelect.selectedIndex < 0) settingsQariSelect.value = 'yasser';
  }

  const surahQariSelect = document.getElementById('qari-select');
  if (surahQariSelect) {
    let q = null; try { q = localStorage.getItem('hv_dinle_qari'); } catch (e) {}
    surahQariSelect.value = q || 'yasser';
    if (surahQariSelect.selectedIndex < 0) surahQariSelect.value = 'yasser';
  }

  // v66.4: Dua & Sure Öğren'in kendi hocası (varsayılan Muhammed el-Fakih)
  const ogrenQariSelect = document.getElementById('settings-ogren-qari-select');
  if (ogrenQariSelect) {
    let q = null; try { q = localStorage.getItem('hv_ogren_qari'); } catch (e) {}
    ogrenQariSelect.value = q || 'yasser';
    if (ogrenQariSelect.selectedIndex < 0) ogrenQariSelect.value = 'yasser';
  }

  // Vakit ince ayarı girişleri
  const offs = getTimeOffsets();
  document.querySelectorAll('.offset-input').forEach(inp => {
    const k = inp.dataset.k;
    if (k in offs) inp.value = offs[k];
  });

  // Arka plan bildirimi durum satırı
  try { updateNotifyStatusUI(); } catch (e) {}

  updateLocationHeaderLabel();
}

function updateLocationHeaderLabel() {
  const label = APP_STATE.currentDistrict
    ? `${APP_STATE.currentCity}, ${APP_STATE.currentDistrict}`
    : APP_STATE.currentCity;
  const headerLoc = document.getElementById('header-location');
  if (headerLoc) headerLoc.textContent = label;
}

// Locations (Cities & Districts) Setup
function populateLocationsDropdown() {
  const citySelect = document.getElementById('city-select');
  if (!citySelect || typeof TURKEY_LOCATIONS === 'undefined') return;

  citySelect.innerHTML = '';
  const sorted = [...TURKEY_LOCATIONS].sort((a, b) => a.il.localeCompare(b.il, 'tr'));
  sorted.forEach(loc => {
    const opt = document.createElement('option');
    opt.value = loc.il;
    opt.textContent = loc.il;
    if (loc.il === APP_STATE.currentCity) opt.selected = true;
    citySelect.appendChild(opt);
  });

  populateDistrictOptions(APP_STATE.currentCity);
}

function populateDistrictOptions(cityName) {
  const districtSelect = document.getElementById('district-select');
  if (!districtSelect || typeof TURKEY_LOCATIONS === 'undefined') return;

  districtSelect.innerHTML = '';
  const prov = TURKEY_LOCATIONS.find(p => p.il === cityName);

  if (prov && prov.ilceler && prov.ilceler.length > 0) {
    prov.ilceler.forEach(d => {
      const opt = document.createElement('option');
      opt.value = d.name;
      opt.textContent = d.name;
      if (d.name === APP_STATE.currentDistrict) opt.selected = true;
      districtSelect.appendChild(opt);
    });
  } else {
    const opt = document.createElement('option');
    opt.value = 'Merkez';
    opt.textContent = 'Merkez';
    districtSelect.appendChild(opt);
  }
}

function getSelectedCoordinates(cityName, districtName) {
  if (typeof TURKEY_LOCATIONS === 'undefined') return null;
  const prov = TURKEY_LOCATIONS.find(p => p.il === cityName);
  if (!prov) return null;

  if (districtName && prov.ilceler) {
    const dist = prov.ilceler.find(d => d.name === districtName);
    if (dist) return { lat: dist.lat, lng: dist.lng };
  }
  return { lat: prov.lat, lng: prov.lng };
}

/* v66.4 — GPS noktasına en yakın ilçe (listede gerçekten var olan) */
function hvEnYakinIlce(lat, lng) {
  if (typeof TURKEY_LOCATIONS === 'undefined') return null;
  let en = null;
  TURKEY_LOCATIONS.forEach(p => {
    if (p.ilceler && p.ilceler.length) {
      p.ilceler.forEach(d => {
        const km = calculateGreatCircleDistance(lat, lng, d.lat, d.lng);
        if (!en || km < en.km) en = { il: p.il, ilce: d.name, lat: d.lat, lng: d.lng, km: km };
      });
    } else {
      const km = calculateGreatCircleDistance(lat, lng, p.lat, p.lng);
      if (!en || km < en.km) en = { il: p.il, ilce: 'Merkez', lat: p.lat, lng: p.lng, km: km };
    }
  });
  return en;
}
window.hvEnYakinIlce = hvEnYakinIlce;

// Live Clock & Hijri Date
function startClockTimer() {
  updateClockDisplay();
  setInterval(updateClockDisplay, 1000);
}

function updateClockDisplay() {
  const now = new Date();
  const clockText = document.getElementById('clock-display');
  if (clockText) {
    clockText.textContent = now.toLocaleTimeString('tr-TR', {
      hour: '2-digit', minute: '2-digit', second: '2-digit'
    });
  }

  const dateText = document.getElementById('date-display');
  if (dateText) {
    const gregDate = now.toLocaleDateString('tr-TR', {
      year: 'numeric', month: 'long', day: 'numeric', weekday: 'long'
    });
    dateText.textContent = gregDate;
  }

  if (APP_STATE.prayerTimes) {
    updatePrayerCountdown();
  }
}

const HIJRI_MONTHS_TR = {
  "Muharram": "Muharrem",
  "Safar": "Safer",
  "Rabi' al-awwal": "Rebiülevvel",
  "Rabīʿ al-awwal": "Rebiülevvel",
  "Rabi' al-thani": "Rebiülahir",
  "Rabīʿ al-thānī": "Rebiülahir",
  "Jumada al-awwal": "Cemaziyelevvel",
  "Jumādā al-ūlā": "Cemaziyelevvel",
  "Jumada al-thani": "Cemaziyelahir",
  "Jumādā al-ākhirah": "Cemaziyelahir",
  "Rajab": "Recep",
  "Sha'ban": "Şaban",
  "Shaʿbān": "Şaban",
  "Ramadan": "Ramazan",
  "Ramadān": "Ramazan",
  "Shawwal": "Şevval",
  "Shawwāl": "Şevval",
  "Dhu al-Qadah": "Zilkade",
  "Dhū al-Qaʿdah": "Zilkade",
  "Dhu al-Hijjah": "Zilhicce",
  "Dhū al-Ḥijjah": "Zilhicce"
};

// Diyanet resmi sitesiyle birebir eşleştirme (API 1 dk geride kalıyor)
function addMinutes(timeStr, minsToAdd) {
  if (!timeStr) return timeStr;
  const parts = timeStr.split(':');
  let h = parseInt(parts[0], 10);
  let m = parseInt(parts[1], 10) + minsToAdd;
  if (m >= 60) { h = (h + Math.floor(m / 60)) % 24; m = m % 60; }
  else if (m < 0) { h = (h - 1 + 24) % 24; m = (m + 60) % 60; }
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

// Prayer Times API & Calculation
/* ────────────────────────────────────────────────────────────
   ÇEVRİMDIŞI-ÖNCELİKLİ VAKİT SİSTEMİ
   1) Aylık takvim localStorage'da önbellekte tutulur → uygulama
      internetsiz de anında açılır.
   2) Ağ varsa arka planda yenilenir; ay sonuna yakınsa sonraki ay
      da önceden indirilir.
   3) Kullanıcının "Vakit İnce Ayarı" (dk) her vakte uygulanır
      (Diyanet takvimiyle birebir eşleştirme için).
   ──────────────────────────────────────────────────────────── */
const DEFAULT_TIME_OFFSETS = { Fajr: 0, Sunrise: 0, Dhuhr: 0, Asr: 0, Maghrib: 1, Isha: 1 };

function calCacheKey(lat, lng, year, month) {
  return `hv_cal_${Number(lat).toFixed(3)}_${Number(lng).toFixed(3)}_${year}-${String(month).padStart(2, '0')}`;
}
/* v66.4 — Konum değişince eski isteğin cevabı yeni konumun ekranını bozmasın:
   (lat,lng) şu anki konumla (önbellek anahtarı hassasiyetinde) aynı mı? */
function hvAyniKonum(lat, lng) {
  const u = APP_STATE.userLocation || {};
  return Number(u.lat).toFixed(3) === Number(lat).toFixed(3) &&
         Number(u.lng).toFixed(3) === Number(lng).toFixed(3);
}
/* v66.4 — Vakit önbelleği temizliği.
   ESKİ HATA: anahtarlar alfabetik sıralanıp ilk olanlar siliniyordu; enlemi
   küçük olan (ör. Ankara 39.9 < Armutlu 40.5) YENİ konumun bu ayı silinip
   vakitler ekrandan kayboluyordu. Artık yalnızca ŞU ANKİ konumun en yeni
   3 ayı tutulur, başka konumlara ait eski tablolar silinir. */
function hvTakvimTemizle() {
  try {
    const u = APP_STATE.userLocation || {};
    const onek = `hv_cal_${Number(u.lat).toFixed(3)}_${Number(u.lng).toFixed(3)}_`;
    const tumu = Object.keys(localStorage).filter(k => k.startsWith('hv_cal_'));
    const benim = tumu.filter(k => k.startsWith(onek)).sort();   // aynı konum → ay sırası
    tumu.forEach(k => { if (!k.startsWith(onek)) localStorage.removeItem(k); });
    while (benim.length > 3) localStorage.removeItem(benim.shift());
  } catch (e) {}
}
window.hvTakvimTemizle = hvTakvimTemizle;

/* v66.4 — CİHAZ İÇİ VAKİT HESABI (internet yokken yedek)
   Diyanet'in yöntemi: İmsak güneş −18°, Yatsı −17°, İkindi gölge 1 boy,
   Güneş/Akşam −0.833° ve Diyanet'in temkin süreleri. 12 şehrin Diyanet
   tablosuyla karşılaştırıldı: %91 dakikası dakikasına aynı, en fazla 1 dk fark.
   Böylece ilk açılışta internet olmasa da ekran hiçbir zaman boş kalmaz;
   internet gelince Diyanet'in resmî tablosu bunların yerine yazılır. */
const HV_YEREL_TEMKIN = { Fajr: -0.04, Sunrise: -7.04, Dhuhr: 4.91, Asr: 4.33, Maghrib: 7.43, Isha: 0.46 };
function hvGunesKonum(jd) {
  const dr = Math.PI / 180, d = jd - 2451545.0;
  const g = (357.529 + 0.98560028 * d) % 360;
  const q = (280.459 + 0.98564736 * d) % 360;
  const L = q + 1.915 * Math.sin(g * dr) + 0.020 * Math.sin(2 * g * dr);
  const e = 23.439 - 0.00000036 * d;
  const RA = Math.atan2(Math.cos(e * dr) * Math.sin(L * dr), Math.cos(L * dr)) / dr / 15;
  const D = Math.asin(Math.sin(e * dr) * Math.sin(L * dr)) / dr;
  let EqT = q / 15 - (((RA % 24) + 24) % 24);
  EqT = ((((EqT + 12) % 24) + 24) % 24) - 12;
  return { D: D, EqT: EqT };
}
function hvJulyen(y, m, d) {
  if (m <= 2) { y -= 1; m += 12; }
  const A = Math.floor(y / 100), B = 2 - A + Math.floor(A / 4);
  return Math.floor(365.25 * (y + 4716)) + Math.floor(30.6001 * (m + 1)) + d + B - 1524.5;
}
function hvYerelVakit(lat, lng, tarih, tz) {
  const dr = Math.PI / 180;
  const y = tarih.getFullYear(), m = tarih.getMonth() + 1, g = tarih.getDate();
  if (typeof tz !== 'number' || !isFinite(tz)) tz = -new Date(y, m - 1, g, 12).getTimezoneOffset() / 60;
  const jd = hvJulyen(y, m, g) - lng / 360;
  const ogle = 12 + tz - lng / 15 - hvGunesKonum(jd + 0.5).EqT;
  const T = (alfa, saat) => {
    const s = hvGunesKonum(jd + (saat - tz) / 24);
    const c = (-Math.sin(alfa * dr) - Math.sin(s.D * dr) * Math.sin(lat * dr)) / (Math.cos(s.D * dr) * Math.cos(lat * dr));
    return Math.acos(Math.max(-1, Math.min(1, c))) / dr / 15;
  };
  const A = (saat) => {
    const s = hvGunesKonum(jd + (saat - tz) / 24);
    const alfa = -Math.atan(1 / (1 + Math.tan(Math.abs(lat - s.D) * dr))) / dr;
    return T(alfa, saat);
  };
  let imsak = ogle - 6, dogus = ogle - 5.5, ikindi = ogle + 3, aksam = ogle + 5.5, yatsi = ogle + 7;
  for (let i = 0; i < 3; i++) {
    imsak = ogle - T(18, imsak); dogus = ogle - T(0.833, dogus);
    ikindi = ogle + A(ikindi); aksam = ogle + T(0.833, aksam); yatsi = ogle + T(17, yatsi);
  }
  const yaz = (saat, ek) => {
    let dk = Math.round(saat * 60 + ek);
    dk = ((dk % 1440) + 1440) % 1440;
    return String(Math.floor(dk / 60)).padStart(2, '0') + ':' + String(dk % 60).padStart(2, '0');
  };
  const K = HV_YEREL_TEMKIN;
  const fajr = yaz(imsak, K.Fajr);
  return { Fajr: fajr, Sunrise: yaz(dogus, K.Sunrise), Dhuhr: yaz(ogle, K.Dhuhr), Asr: yaz(ikindi, K.Asr),
           Maghrib: yaz(aksam, K.Maghrib), Isha: yaz(yatsi, K.Isha), Imsak: fajr };
}
window.hvYerelVakit = hvYerelVakit;
/* Önbellekte olmayan günleri (bugünden itibaren) cihaz hesabıyla doldurur.
   Var olan Diyanet/Aladhan satırlarına DOKUNMAZ. Kaynak işareti s:'h'. */
function hvYerelDoldur(lat, lng, gunSayisi) {
  try {
    const turkiye = !!hvDiyanetId();          // Türkiye içi → Türkiye saati (UTC+3)
    const tz = turkiye ? 3 : undefined;
    const aylar = {};
    const g = new Date(); g.setHours(12, 0, 0, 0);
    for (let i = 0; i < (gunSayisi || 40); i++) {
      const anahtar = calCacheKey(lat, lng, g.getFullYear(), g.getMonth() + 1);
      if (!aylar[anahtar]) {
        let mevcut = [];
        try { mevcut = JSON.parse(localStorage.getItem(anahtar) || '[]') || []; } catch (e) { mevcut = []; }
        const harita = {};
        mevcut.forEach(x => { if (x && x.date) harita[x.date] = x; });
        aylar[anahtar] = { harita: harita, degisti: false };
      }
      const kayit = aylar[anahtar];
      const tarih = `${g.getFullYear()}-${String(g.getMonth() + 1).padStart(2, '0')}-${String(g.getDate()).padStart(2, '0')}`;
      if (!kayit.harita[tarih]) {
        kayit.harita[tarih] = { date: tarih, t: hvYerelVakit(lat, lng, g, tz), h: computeLocalHijriText(new Date(g)), s: 'h' };
        kayit.degisti = true;
      }
      g.setDate(g.getDate() + 1);
    }
    Object.keys(aylar).forEach(anahtar => {
      const k = aylar[anahtar];
      if (!k.degisti) return;
      const liste = Object.keys(k.harita).sort().map(x => k.harita[x]);
      try { localStorage.setItem(anahtar, JSON.stringify(liste)); } catch (e) {}
    });
    hvTakvimTemizle();
  } catch (e) { console.warn('Yerel vakit hesabı yazılamadı:', e); }
}
function stripTiming(t) { return (t || '').split(' ')[0]; }
function hijriTextFromApi(h) {
  if (!h) return '';
  const monthEn = h.month && h.month.en ? h.month.en : '';
  const monthTr = HIJRI_MONTHS_TR[monthEn] || (h.month && h.month.ar ? h.month.ar : monthEn);
  return `${h.day} ${monthTr} ${h.year}`;
}
// Aladhan /calendar cevabını kompakt biçime indirip kaydeder
function saveMonthCache(lat, lng, year, month, days) {
  try {
    const compact = days.map(d => ({
      date: `${d.date.gregorian.year}-${String(d.date.gregorian.month.number).padStart(2, '0')}-${String(d.date.gregorian.day).padStart(2, '0')}`,
      t: {
        Fajr: stripTiming(d.timings.Fajr), Sunrise: stripTiming(d.timings.Sunrise), Dhuhr: stripTiming(d.timings.Dhuhr),
        Asr: stripTiming(d.timings.Asr), Maghrib: stripTiming(d.timings.Maghrib), Isha: stripTiming(d.timings.Isha),
        Imsak: stripTiming(d.timings.Imsak)
      },
      h: hijriTextFromApi(d.date.hijri)
    }));
    localStorage.setItem(calCacheKey(lat, lng, year, month), JSON.stringify(compact));
    // Eski ayların / başka konumların önbelleğini temizle (v66.4: şu anki konum korunur)
    hvTakvimTemizle();
  } catch (e) { console.warn('Takvim önbelleği yazılamadı:', e); }
}
function getCachedDay(lat, lng, dateObj) {
  try {
    const raw = localStorage.getItem(calCacheKey(lat, lng, dateObj.getFullYear(), dateObj.getMonth() + 1));
    if (!raw) return null;
    const key = `${dateObj.getFullYear()}-${String(dateObj.getMonth() + 1).padStart(2, '0')}-${String(dateObj.getDate()).padStart(2, '0')}`;
    return JSON.parse(raw).find(d => d.date === key) || null;
  } catch (e) { return null; }
}
function getTimeOffsets() {
  return Object.assign({}, DEFAULT_TIME_OFFSETS, APP_STATE.timeOffsets || {});
}
/* Kaynak farkındalıklı düzeltme:
   Diyanet'in kendi tablosundan gelen vakitler (s === 'd') zaten kesindir;
   onlara varsayılan +1 dk düzeltmesi UYGULANMAZ, yalnızca kullanıcının
   Ayarlar > Vakit İnce Ayarı değerleri uygulanır. */
const HV_SIFIR_OFSET = { Fajr: 0, Sunrise: 0, Dhuhr: 0, Asr: 0, Maghrib: 0, Isha: 0 };
function hvKaynakOfset(kaynak) {
  // 'd' = Diyanet tablosu, 'h' = cihaz hesabı (temkin zaten içinde) → ek düzeltme yok
  if (kaynak === 'd' || kaynak === 'h') return Object.assign({}, HV_SIFIR_OFSET, APP_STATE.timeOffsets || {});
  return getTimeOffsets();
}
function applyOffsets(raw, kaynak) {
  const off = hvKaynakOfset(kaynak);
  const out = {};
  Object.keys(raw).forEach(k => { out[k] = raw[k]; });
  ['Fajr', 'Sunrise', 'Dhuhr', 'Asr', 'Maghrib', 'Isha'].forEach(k => {
    if (raw[k]) out[k] = addMinutes(raw[k], parseInt(off[k], 10) || 0);
  });
  return out;
}
// Bir günün ham vakitlerini (offset uygulayarak) ekrana basar
function applyDayTimings(entry) {
  if (!entry || !entry.t) return;
  APP_STATE.rawTimes = entry.t;
  APP_STATE.rawKaynak = entry.s || '';
  const t = applyOffsets(entry.t, entry.s);
  APP_STATE.prayerTimes = t;
  if (entry.h) { APP_STATE.hijriDateText = entry.h; updateHijriDateDisplay(entry.h); }
  renderPrayerCards(t);
  updatePrayerCountdown();
}
// Ayarlardan offset değişince mevcut ham vakitlere yeniden uygula
function reapplyTimeOffsets() {
  if (!APP_STATE.rawTimes) return;
  const t = applyOffsets(APP_STATE.rawTimes, APP_STATE.rawKaynak);
  APP_STATE.prayerTimes = t;
  renderPrayerCards(t);
  updatePrayerCountdown();
  // vakit ince ayarı değişti → bildirimleri de yeniden kur
  try { scheduleNativePrayerNotifications(); } catch (e) {}
}
window.reapplyTimeOffsets = reapplyTimeOffsets;

// Ramazan ayı mı? (Hicri metin API'den ya da yerel Intl'den gelir)
function isRamazan() {
  const h = (APP_STATE.hijriDateText || '').toLowerCase();
  if (h.includes('ramazan') || h.includes('ramadan')) return true;
  // Hicri metin yoksa/gecikirse hicri takvim hesabına bak (features.js)
  try { if (typeof hvRamazanDurum === 'function') { const r = hvRamazanDurum(); if (r && r.durum === 'icinde') return true; } } catch (e) {}
  return false;
}
window.isRamazan = isRamazan;

// Çevrimdışı/çevrimiçi rozeti
function setOfflineBadge(offline) {
  const el = document.getElementById('offline-badge');
  if (el) el.style.display = offline ? 'inline-flex' : 'none';
}
window.addEventListener('online', () => { setOfflineBadge(false); fetchPrayerTimes(APP_STATE.userLocation.lat, APP_STATE.userLocation.lng); });
window.addEventListener('offline', () => setOfflineBadge(true));

/* ────────────────────────────────────────────────────────────
   NATIVE YEREL BİLDİRİM (iOS kabuğu köprüsü)
   Uygulama KAPALIYKEN bile bildirim gelmesi için, önümüzdeki
   günlerin vakitleri telefonun kendi bildirim sistemine önceden
   yazılır. Native taraf (ViewController.swift) şu köprüleri sunar:
     schedule-local-notification  { id, title, body, timestamp(sn) }
     clear-local-notifications
   Tarayıcıda bu köprü yoktur; o durumda sessizce devre dışı kalır.
   ──────────────────────────────────────────────────────────── */
const HV_NOTIFY_DAYS = 12;   // kaç gün ileriye kurulacak
const HV_NOTIFY_MAX = 50;    // iOS sınırı 64; Cuma + kandil + günün âyeti (7 gün) bildirimlerine yer bırakılır
const HV_NOTIFY_AYET_GUN = 7; // günün âyeti kaç gün ileriye kurulur (her açılışta tazelenir)
const HV_NOTIFY_PRAYERS = ['Fajr', 'Dhuhr', 'Asr', 'Maghrib', 'Isha'];

function hvNativeHandler(name) {
  try {
    if (window.webkit && window.webkit.messageHandlers && window.webkit.messageHandlers[name]) {
      return window.webkit.messageHandlers[name];
    }
  } catch (e) {}
  return null;
}
function hvHasNativeNotifications() { return !!hvNativeHandler('schedule-local-notification'); }
window.hvHasNativeNotifications = hvHasNativeNotifications;

function hvClearNativeNotifications() {
  const h = hvNativeHandler('clear-local-notifications');
  if (h) { try { h.postMessage(''); return true; } catch (e) {} }
  return false;
}

function hvPad2(n) { return String(n).padStart(2, '0'); }

/* ────────────────────────────────────────────────────────────
   v66.4 — SABAH EZANI ALARMI
   Kullanıcı bir saat seçer (ör. 07:00); o saatte telefonun kendi
   bildirimiyle EZAN SESİ çalar (uygulama kapalıyken de).
   Sabah namazı İmsak ile Güneş arasında kılındığı için seçilen saat
   o günün aralığına sığdırılır: İmsak'tan önceyse İmsak'ta, güneşe
   10 dakikadan az kalıyorsa Güneş'ten 10 dk önce çalar.
   Vakit bildirimleri açıksa sabahın normal bildirimi bunun yerine geçer
   (iki kez ezan okunmasın); kapalıysa alarm yine tek başına çalışır.
   ──────────────────────────────────────────────────────────── */
const HV_SABAH_PAY = 10;   // güneş doğmadan en az kaç dk önce çalsın
function hvSaatGecerli(v) {
  const m = String(v || '').match(/^(\d{1,2}):(\d{2})/);
  if (!m) return '';
  const h = parseInt(m[1], 10), d = parseInt(m[2], 10);
  if (h > 23 || d > 59) return '';
  return hvPad2(h) + ':' + hvPad2(d);
}
function hvSaatDk(v) { const t = hvSaatGecerli(v); if (!t) return null; const p = t.split(':'); return parseInt(p[0], 10) * 60 + parseInt(p[1], 10); }
function hvDkSaat(dk) { dk = ((dk % 1440) + 1440) % 1440; return hvPad2(Math.floor(dk / 60)) + ':' + hvPad2(dk % 60); }
/* Bir gün için: { imsak, gunes, alarm, kaydi } (dakika cinsinden de) — tablo yoksa null */
function hvSabahAlarmGunu(day) {
  const u = APP_STATE.userLocation || {};
  const e = getCachedDay(u.lat, u.lng, day);
  if (!e || !e.t || !e.t.Fajr || !e.t.Sunrise) return null;
  const off = hvKaynakOfset(e.s);
  const imsak = addMinutes(e.t.Fajr, parseInt(off.Fajr, 10) || 0);
  const gunes = addMinutes(e.t.Sunrise, parseInt(off.Sunrise, 10) || 0);
  const im = hvSaatDk(imsak), gn = hvSaatDk(gunes);
  let sec = hvSaatDk(APP_STATE.sabahAlarmSaat);
  if (im === null || gn === null || sec === null) return null;
  const ust = Math.max(im, gn - HV_SABAH_PAY);
  let alarm = Math.min(Math.max(sec, im), ust);
  return { imsak: imsak, gunes: gunes, alarmDk: alarm, alarm: hvDkSaat(alarm), kaydi: alarm !== sec, secilen: hvDkSaat(sec), erken: sec < im };
}
window.hvSabahAlarmGunu = hvSabahAlarmGunu;
/* Ayarlar'daki açıklama satırı */
function hvSabahAlarmBilgiYaz() {
  const el = document.getElementById('sabah-alarm-bilgi');
  const satir = document.getElementById('sabah-alarm-saat-row');
  const acik = !!APP_STATE.sabahAlarm;
  if (satir) satir.style.opacity = acik ? '1' : '.55';
  if (!el) return;
  const bugun = new Date(); bugun.setHours(0, 0, 0, 0);
  let g = hvSabahAlarmGunu(bugun);
  // bugünün alarmı geçtiyse yarını göster
  const simdi = new Date();
  let gunAd = 'Bugün';
  if (g && (simdi.getHours() * 60 + simdi.getMinutes()) >= g.alarmDk) {
    const yarin = new Date(bugun); yarin.setDate(yarin.getDate() + 1);
    const gy = hvSabahAlarmGunu(yarin);
    if (gy) { g = gy; gunAd = 'Yarın'; }
  }
  let html = '';
  if (g) {
    html += `<div>🕌 ${gunAd}: İmsak <b>${g.imsak}</b> · Güneş <b>${g.gunes}</b></div>`;
    if (acik) {
      html += (hvSessizAlarmKullan() && APP_STATE.sabahAlarmSes !== 'ezan' ? `<div>⏰ Alarm <b>${g.alarm}</b>'de çalacak` : `<div>⏰ Ezan <b>${g.alarm}</b>'de okunacak`) +
        (g.kaydi ? (g.erken ? ` <span class="sa-uyari">(seçtiğin ${g.secilen} İmsak'tan önce; sabah vakti girince)</span>`
                            : ` <span class="sa-uyari">(seçtiğin ${g.secilen} güneşe çok yakın/sonra; güneşten ${HV_SABAH_PAY} dk önce)</span>`) : '') + '</div>';
    }
  } else {
    html += `<div>Vakitler yüklenince alarm saati burada görünecek.</div>`;
  }
  if (typeof hvHasNativeNotifications === 'function' && !hvHasNativeNotifications()) {
    html += `<div class="sa-uyari">⚠️ Alarm, telefona kurulu Namaz Dostu uygulamasında çalışır (tarayıcıda çalmaz).</div>`;
  } else if (acik && hvSessizAlarmKullan()) {
    html += `<div class="sa-not">🔔 Telefon sessizdeyken de alarm gibi çalar.</div>`;
  } else if (acik) {
    html += `<div class="sa-not">📵 Telefon sessiz moddaysa bildirim sesi çıkmaz.</div>`;
  }
  el.innerHTML = html;
  try { hvSessizAlarmUI(); } catch (e) {}
}
window.hvSabahAlarmBilgiYaz = hvSabahAlarmBilgiYaz;
/* Sabah vakti panelinden ayara git */
function hvSabahAlarmaGit() {
  try { closePrayerSheet(); } catch (e) {}
  navigateTo('settings');
  setTimeout(() => {
    const g = document.getElementById('sabah-ezani-grup');
    if (g) {
      try { g.scrollIntoView({ block: 'center', behavior: 'smooth' }); } catch (e) {}
      g.classList.add('sa-vurgu');
      setTimeout(() => g.classList.remove('sa-vurgu'), 1800);
    }
  }, 250);
}
window.hvSabahAlarmaGit = hvSabahAlarmaGit;

// Önümüzdeki günlerin vakitlerini telefona bildirim olarak kurar
function scheduleNativePrayerNotifications() {
  if (!hvHasNativeNotifications()) { updateNotifyStatusUI(0); return 0; }

  hvClearNativeNotifications();

  const vakitAcik = !!APP_STATE.notifyEnabled;
  const alarmAcik = !!APP_STATE.sabahAlarm && hvSaatDk(APP_STATE.sabahAlarmSaat) !== null;   // v66.4
  // v74.1: telefon sessizdeyken de çalan sabah alarmı (iOS 26 AlarmKit / Android alarm kanalı) — yeni uygulamalarda
  const sessiz = alarmAcik && hvSessizAlarmKullan();
  const sessizListe = [];
  if (!vakitAcik && !alarmAcik) { hvSessizAlarmGonder(false, []); updateNotifyStatusUI(0); return 0; }

  const sched = hvNativeHandler('schedule-local-notification');
  if (!sched) { updateNotifyStatusUI(0); return 0; }

  // v72.6 — "Ezan bildirimleri hiç kesilmesin": yeni uygulamalar (iOS 1.9.4 / Android 1.6) 'bildirim-plani' köprüsü sunar.
  // O zaman 30 günlük tam plan tek seferde telefona verilir; telefon iPhone'un 64 sınırına göre en yakınları kendisi kurar
  // ve arka planda / her ezanda yenisini ekler. Eski uygulamalarda her şey eskisi gibi (12 gün, tek tek).
  const hvPlanH = hvNativeHandler('bildirim-plani');
  const hvPlan = hvPlanH ? [] : null;
  const hvGunSay = hvPlan ? 30 : HV_NOTIFY_DAYS;
  const hvEnCok = hvPlan ? 400 : HV_NOTIFY_MAX;
  const hvAyetGun = hvPlan ? 30 : HV_NOTIFY_AYET_GUN;
  const kur = hvPlan ? { postMessage: (m) => { hvPlan.push(m); } } : sched;

  const early = parseInt(APP_STATE.notifyOffset, 10) || 0;   // kaç dk kala
  const both = !!APP_STATE.notifyBoth;                        // hem önceden hem vaktinde
  const daysCovered = new Set();
  const lat = APP_STATE.userLocation.lat;
  const lng = APP_STATE.userLocation.lng;
  const now = Date.now();
  let count = 0;

  for (let d = 0; d < hvGunSay && count < hvEnCok; d++) {
    const day = new Date();
    day.setHours(0, 0, 0, 0);
    day.setDate(day.getDate() + d);

    const entry = getCachedDay(lat, lng, day);
    if (!entry || !entry.t) continue;
    const timeOffs = hvKaynakOfset(entry.s);
    const ramazan = /ramazan|ramadan/i.test(entry.h || '');

    // ── v66.4: Sabah ezanı alarmı (seçilen saatte, ezan sesiyle) ──
    if (alarmAcik && count < hvEnCok) {
      const g = hvSabahAlarmGunu(day);
      if (g) {
        const at = new Date(day);
        at.setHours(Math.floor(g.alarmDk / 60), g.alarmDk % 60, 0, 0);
        if (at.getTime() > now + 20000 && sessiz) {
          // sessizde de çalan gerçek alarm: telefonun alarmı gibi (bildirim kurulmaz, iki kez çalmasın)
          if (sessizListe.length < 30) sessizListe.push({ ts: Math.floor(at.getTime() / 1000), baslik: `Sabah namazı · Güneş ${g.gunes}` });
          daysCovered.add(`${day.getFullYear()}${hvPad2(day.getMonth() + 1)}${hvPad2(day.getDate())}`);
        } else if (at.getTime() > now + 20000) {
          const dayKey = `${day.getFullYear()}${hvPad2(day.getMonth() + 1)}${hvPad2(day.getDate())}`;
          try {
            kur.postMessage({
              id: `hv_${dayKey}_sabah`,
              title: '🌅 Sabah Ezanı',
              body: `Sabah namazı vakti — haydi namaza! Güneş ${g.gunes}'de doğuyor.`,
              timestamp: Math.floor(at.getTime() / 1000),
              sound: hvEzanBildirimSesi()
            });
            count++;
            daysCovered.add(dayKey);
          } catch (e) { console.warn('Sabah alarmı kurulamadı:', e); }
        }
      }
    }
    // ── v72.7: Ramazan sahur alarmı — imsaktan 45 dk önce, ezan sesiyle (Ramazan panelinden kapatılabilir) ──
    try {
      let sahurAcik = true;
      try { sahurAcik = localStorage.getItem('hv_sahur_alarm') !== '0'; } catch (e) {}
      const rd = (sahurAcik && typeof hvRamazanDurum === 'function') ? hvRamazanDurum(new Date(day)) : null;
      if (rd && rd.durum === 'icinde' && entry.t.Fajr && count < hvEnCok) {
        const imsakHm = addMinutes(entry.t.Fajr, parseInt(timeOffs.Fajr, 10) || 0);
        const p = imsakHm.split(':');
        const at = new Date(day);
        at.setHours(parseInt(p[0], 10), parseInt(p[1], 10) - 45, 0, 0);
        if (at.getTime() > now + 20000) {
          const dayKey = `${day.getFullYear()}${hvPad2(day.getMonth() + 1)}${hvPad2(day.getDate())}`;
          kur.postMessage({
            id: `hv_${dayKey}_sahur`,
            title: '🌙 Sahur Vakti',
            body: `İmsaka 45 dakika kaldı (${imsakHm}). Sahura kalk, niyet etmeyi unutma.`,
            timestamp: Math.floor(at.getTime() / 1000),
            sound: hvEzanBildirimSesi()
          });
          count++;
          daysCovered.add(dayKey);
        }
      }
    } catch (e) {}

    if (!vakitAcik) continue;

    for (const id of HV_NOTIFY_PRAYERS) {
      if (count >= hvEnCok) break;
      if (id === 'Fajr' && alarmAcik) continue;   // sabahın bildirimi = alarm (iki kez ezan okunmasın)
      const rawTime = entry.t[id];
      if (!rawTime) continue;

      // kullanıcının vakit ince ayarını uygula → vaktin kendisi
      const adjusted = addMinutes(rawTime, parseInt(timeOffs[id], 10) || 0);
      const parts = adjusted.split(':');
      const exactAt = new Date(day);
      exactAt.setHours(parseInt(parts[0], 10), parseInt(parts[1], 10), 0, 0);

      let label = (typeof PRAYER_NAMES !== 'undefined' && PRAYER_NAMES[id]) ? PRAYER_NAMES[id].name : id;
      if (ramazan && id === 'Maghrib') label = 'İftar';
      if (ramazan && id === 'Fajr') label = 'İmsak';

      // Bildirim sesi: Ayarlar → Bildirim Sesi + vakit bazlı ezan tercihi
      // "ezan" → uygulamadaki ezan sesi, "default" → telefon sesi, "none" → sessiz
      let sound = 'default';
      if (APP_STATE.notifySound === 'silent') sound = 'none';
      else if (APP_STATE.notifySound === 'beep') sound = (window.hvIsAndroid && !window.hvAndroidEzanSesleri) ? 'default' : 'bip';
      else if (APP_STATE.notifySound === 'ezan' && getPrayerAdhan(id)) sound = hvEzanBildirimSesi();

      const dayKey = `${day.getFullYear()}${hvPad2(day.getMonth() + 1)}${hvPad2(day.getDate())}`;

      // Kurulacak bildirimler:
      //  • "Hem önceden hem vaktinde" açıksa → önce hatırlatma (sessiz-ötesi kısa), sonra ezan
      //  • kapalıysa → tek bildirim (seçilen zamanda)
      const jobs = [];
      if (both && early > 0) {
        jobs.push({
          sfx: '_pre',
          at: new Date(exactAt.getTime() - early * 60000),
          body: `${label} vaktine ${early} dakika kaldı.`,
          sound: sound === 'none' ? 'none' : 'default'
        });
        jobs.push({ sfx: '', at: exactAt, body: `${label} vakti girdi.`, sound: sound });
      } else {
        jobs.push({
          sfx: '',
          at: new Date(exactAt.getTime() - early * 60000),
          body: early === 0 ? `${label} vakti girdi.` : `${label} vaktine ${early} dakika kaldı.`,
          sound: sound
        });
      }

      for (const job of jobs) {
        if (count >= hvEnCok) break;
        if (job.at.getTime() <= now + 20000) continue; // geçmiş ya da çok yakın
        try {
          kur.postMessage({
            id: `hv_${dayKey}_${id}${job.sfx}`,
            title: 'Namaz Dostu',
            body: job.body,
            timestamp: Math.floor(job.at.getTime() / 1000),
            sound: job.sound
          });
          count++;
          daysCovered.add(dayKey);
        } catch (e) { console.warn('Bildirim kurulamadı:', e); }
      }
    }
  }

  // ── Cuma hatırlatması (sabah 09:00) ──
  if (vakitAcik && APP_STATE.notifyCuma !== false) {
    for (let d = 0; d < hvGunSay && count < hvEnCok + 12; d++) {
      const day = new Date();
      day.setHours(0, 0, 0, 0);
      day.setDate(day.getDate() + d);
      if (day.getDay() !== 5) continue; // 5 = Cuma
      const at = new Date(day);
      at.setHours(9, 0, 0, 0);
      if (at.getTime() <= now + 20000) continue;
      const dayKey = `${day.getFullYear()}${hvPad2(day.getMonth() + 1)}${hvPad2(day.getDate())}`;
      try {
        kur.postMessage({
          id: `hv_cuma_${dayKey}`,
          title: 'Hayırlı Cumalar 🕌',
          body: 'Bugün Cuma. Kehf suresini okumayı ve Peygamber Efendimize salavat getirmeyi unutma.',
          timestamp: Math.floor(at.getTime() / 1000),
          sound: 'default'
        });
        count++;
      } catch (e) {}
    }
  }

  // ── v71.5: Haftalık Kur'an özeti — Pazar 20:00 (bu hafta hiç okumadı/dinlemediyse gelmez) ──
  if (APP_STATE.notifyKuranHafta !== false && typeof window.hvKuranHafta === 'function') {
    try {
      const v = window.hvKuranHafta();
      const at = new Date(); at.setHours(20, 0, 0, 0);
      at.setDate(at.getDate() + ((7 - at.getDay()) % 7));   // bu haftanın Pazar'ı (bugün Pazar ise bugün)
      if ((v.okunan > 0 || v.dinlenen > 0) && at.getTime() > now + 20000) {
        let body;
        if (v.okunan > 0 && v.dinlenen > 0) body = `Bu hafta ${v.okunan} sayfa Kur'an okudun, yaklaşık ${v.dinlenen} sayfa da dinledin. Allah kabul etsin 🤲`;
        else if (v.okunan > 0) body = `Bu hafta ${v.okunan} sayfa Kur'an okudun. Allah kabul etsin 🤲`;
        else body = `Bu hafta yaklaşık ${v.dinlenen} sayfa Kur'an dinledin. Allah kabul etsin 🤲`;
        kur.postMessage({ id: `hv_kuranhafta_${v.hafta}`, title: "📖 Haftalık Kur'an Özeti", body,
          timestamp: Math.floor(at.getTime() / 1000), sound: 'default' });
        count++;
      }
    } catch (e) {}
  }

  // ── Kandil / bayram / arefe / Ramazan hatırlatması (sabah) ──
  if (vakitAcik && APP_STATE.notifyKandil !== false && typeof hvBugunDiniGun === 'function') {
    for (let d = 0; d < hvGunSay && count < hvEnCok + 6; d++) {
      const day = new Date();
      day.setHours(0, 0, 0, 0);
      day.setDate(day.getDate() + d);
      let gunler = [];
      try { gunler = hvBugunDiniGun(day); } catch (e) { gunler = []; }
      const ymd = `${day.getFullYear()}-${hvPad2(day.getMonth() + 1)}-${hvPad2(day.getDate())}`;
      gunler.forEach((g, gi) => {
        if (count >= hvEnCok + 6) return;
        let saat = 9, title = '', body = '';
        if (g.type === 'kandil') {
          saat = 10; title = `🕯️ ${g.name}`;
          body = `Bugün akşam ${g.name}. Kandiliniz mübarek olsun; geceyi dua, tövbe ve ibadetle ihya edin.`;
        } else if (g.type === 'bayram') {
          if (g.date !== ymd) return;   // sadece 1. gün
          saat = 8; title = `🎉 ${g.name}`;
          body = `Bayramınız mübarek olsun! Bayram namazı güneşin doğuşundan yaklaşık 45 dakika sonra kılınır.`;
        } else if (/Arefe/i.test(g.name)) {
          title = `🌙 ${g.name}`;
          body = /Kurban/i.test(g.name)
            ? 'Bugün arefe. Sabah namazından itibaren teşrik tekbirleri başlıyor; oruç tutmak faziletlidir.'
            : 'Bugün arefe. Yarın bayram — fitrenizi vermeyi ve bayram hazırlığını unutmayın.';
        } else if (/Ramazan Başlangıcı/i.test(g.name)) {
          title = '🌙 Hoş geldin Ramazan';
          body = 'Bugün Ramazan\'ın ilk günü. Orucunuz kabul, Ramazanınız mübarek olsun.';
        } else if (/Aşure/i.test(g.name)) {
          title = '🍲 Aşure Günü';
          body = 'Bugün Muharrem\'in 10\'u. Aşure orucu tutmak sünnettir.';
        } else return;
        const at = new Date(day); at.setHours(saat, 0, 0, 0);
        if (at.getTime() <= now + 20000) return;
        const dayKey = `${day.getFullYear()}${hvPad2(day.getMonth() + 1)}${hvPad2(day.getDate())}`;
        try {
          kur.postMessage({ id: `hv_dini_${dayKey}_${gi}`, title: title, body: body,
            timestamp: Math.floor(at.getTime() / 1000), sound: 'default' });
          count++;
        } catch (e) {}
      });
    }
  }

  // ── Günün Âyeti (v65.6): her sabah seçilen saatte, o günün âyeti (Diyanet meali) ──
  if (vakitAcik && APP_STATE.notifyAyet !== false && typeof hvGununAyeti === 'function') {
    const saat = Math.max(0, Math.min(23, parseInt(APP_STATE.notifyAyetSaat, 10) || 8));
    for (let d = 0; d < hvAyetGun; d++) {
      const day = new Date();
      day.setHours(0, 0, 0, 0);
      day.setDate(day.getDate() + d);
      const at = new Date(day); at.setHours(saat, 0, 0, 0);
      if (at.getTime() <= now + 20000) continue;
      let v = null;
      try { v = hvGununAyeti(day); } catch (e) { v = null; }
      if (!v || !v.turkish) continue;
      let metin = String(v.turkish).replace(/\s+/g, ' ').trim();
      if (metin.length > 220) metin = metin.slice(0, 217).replace(/\s+\S*$/, '') + '…';
      const kaynak = (typeof hvKartKaynak === 'function') ? hvKartKaynak(v) : (v.surah + ' Sûresi, ' + v.ayah + '. Âyet');
      const dayKey = `${day.getFullYear()}${hvPad2(day.getMonth() + 1)}${hvPad2(day.getDate())}`;
      try {
        kur.postMessage({ id: `hv_ayet_${dayKey}`, title: '📖 Günün Âyeti', body: `${metin} — ${kaynak}`,
          timestamp: Math.floor(at.getTime() / 1000), sound: 'default' });
        count++;
      } catch (e) {}
    }
  }

  // ── v72: Bildirimler bitmeden hatırlat ──
  // Bildirimler yalnız birkaç gün ileriye kurulabiliyor (iPhone sınırı 64). Kullanıcı uygulamayı o kadar gün açmazsa ezan susar
  // ve neden sustuğunu anlamaz. Kurulu son günden bir gün önce akşam 21:00'de "uygulamayı bir kez aç" hatırlatması kurulur.
  // Uygulama her açıldığında bildirimler yeniden kurulduğu için bu hatırlatma da ileri kayar; düzenli açan kişi hiç görmez.
  try {
    if (daysCovered.size) {
      const son = [...daysCovered].sort().pop();   // YYYYMMDD
      const sonGun = new Date(Number(son.slice(0, 4)), Number(son.slice(4, 6)) - 1, Number(son.slice(6, 8)));
      const at = new Date(sonGun); at.setDate(at.getDate() - 1); at.setHours(21, 0, 0, 0);
      if (at.getTime() <= now + 3600000) { at.setTime(sonGun.getTime()); at.setHours(12, 0, 0, 0); }   // kapsam çok kısaysa son günün öğlesi
      if (at.getTime() > now + 3600000) {
        const gunAd = sonGun.toLocaleDateString('tr-TR', { day: 'numeric', month: 'long', weekday: 'long' });
        kur.postMessage({ id: 'hv_hatirlat_ac', title: '🔔 Ezan bildirimlerin bitmek üzere',
          body: `Vakit bildirimlerin ${gunAd} gününe kadar kurulu. Devam etmesi için Namaz Dostu'nu bir kez açman yeterli.`,
          timestamp: Math.floor(at.getTime() / 1000), sound: 'default' });
        count++;
      }
    }
  } catch (e) {}

  // v74.1: Sûre/Dua Öğren tekrar hatırlatmaları (öğrendikten 1, 3, 7 gün sonra akşam 20:00)
  try {
    const T = JSON.parse(localStorage.getItem('hv_og_tekrar') || '{}');
    Object.keys(T).forEach((k) => {
      const o = T[k];
      if (!o || !o.zaman || o.zaman <= now + 60000 || o.zaman > now + 30 * 864e5 || count >= hvEnCok) return;
      kur.postMessage({ id: 'hv_tekrar_' + k.slice(0, 40), title: '🔁 Tekrar zamanı', body: `${o.ad} — unutmaman için 1 dakikalık tekrar.`,
        timestamp: Math.floor(o.zaman / 1000), sound: 'default' });
      count++;
    });
  } catch (e) {}

  // v72.6: plan modunda hepsi tek mesajla gider (telefon kendisi sırayla kurar)
  if (hvPlan) {
    try { hvPlanH.postMessage(JSON.stringify(hvPlan)); }
    catch (e) { hvPlan.forEach(m => { try { sched.postMessage(m); } catch (e2) {} }); }
  }

  hvSessizAlarmGonder(sessiz, sessizListe);   // v74.1

  try { localStorage.setItem('hv_notif_count', String(count)); } catch (e) {}
  updateNotifyStatusUI(count, daysCovered.size);
  return count;
}
window.scheduleNativePrayerNotifications = scheduleNativePrayerNotifications;

/* v74.1 — Sessizde de çalan sabah alarmı
   Telefonun yeni uygulaması 'sessiz-alarm' köprüsünü sunar (iPhone: iOS 26 AlarmKit, Android: alarm kanalı).
   Açıkken sabah alarmı normal bildirim yerine gerçek alarm olarak kurulur: sessiz modda da çalar, "Kapat" ile susar.
   Ses: 'zil' (yumuşak sabah zili, varsayılan) ya da 'ezan'. */
function hvSessizAlarmDestek() { return !!(window.hvSessizAlarmVar && hvNativeHandler('sessiz-alarm')); }
function hvSessizAlarmKullan() { return hvSessizAlarmDestek() && APP_STATE.sabahSessiz !== false; }
// v74.1: 5 alarm sesi — telefon uygulamasındaki dosya adları
const HV_ALARM_SESLERI = { zil: 'sabah_zil', kus: 'kus_civiltisi', bulbul: 'bulbul', can: 'kristal_can', melodi: 'melodi', klasik: 'klasik_alarm', ezan: 'ezan' };
function hvAlarmSesi() { return HV_ALARM_SESLERI[APP_STATE.sabahAlarmSes] ? APP_STATE.sabahAlarmSes : 'zil'; }
function hvSessizAlarmGonder(acik, liste) {
  if (!hvSessizAlarmDestek()) return;
  const s = hvAlarmSesi();
  // ezan: Ayarlar'da seçilen ezan sesi (ezan, ezan2…)
  const dosya = s === 'ezan' ? (typeof hvEzanBildirimSesi === 'function' ? hvEzanBildirimSesi() : 'ezan') : HV_ALARM_SESLERI[s];
  try { hvNativeHandler('sessiz-alarm').postMessage({ acik: !!acik, ses: s, dosya: dosya, liste: acik ? liste : [] }); } catch (e) {}
}
window.hvSessizAlarmDurum = function (d) {
  try {
    if (d && d.izin === false) showToastNotification('⏰ Alarm izni gerekli', 'Sessizde de çalması için telefon ayarlarından Namaz Dostu\'na "Alarmlar" izni ver.');
  } catch (e) {}
};
window.hvSessizAlarmDestek = hvSessizAlarmDestek;
function hvSessizAlarmUI() {
  const var_ = hvSessizAlarmDestek(), acik = !!APP_STATE.sabahAlarm;
  const r1 = document.getElementById('sabah-sessiz-row'), r2 = document.getElementById('sabah-ses-row'), b = document.getElementById('sabah-zil-dinle');
  if (r1) r1.style.display = var_ && acik ? 'flex' : 'none';
  if (r2) r2.style.display = var_ && acik && APP_STATE.sabahSessiz !== false ? '' : 'none';
  if (b) b.style.display = var_ ? '' : 'none';
  const t = document.getElementById('sabah-sessiz-toggle'); if (t) t.checked = APP_STATE.sabahSessiz !== false;
  const s = document.getElementById('sabah-alarm-ses'); if (s) s.value = hvAlarmSesi();
}
window.hvSessizAlarmUI = hvSessizAlarmUI;
let _hvZilSes = null;
window.hvSabahZilDinle = function () {
  try {
    if (_hvZilSes && !_hvZilSes.paused) { _hvZilSes.pause(); _hvZilSes = null; return; }
    const s = hvAlarmSesi();
    if (s === 'ezan') { if (typeof testAdhanSound === 'function') testAdhanSound(); return; }
    _hvZilSes = new Audio('ses/' + HV_ALARM_SESLERI[s] + '.mp3'); _hvZilSes.play().catch(() => {});
    setTimeout(() => { if (_hvZilSes) { _hvZilSes.pause(); _hvZilSes = null; } }, 12000);
  } catch (e) {}
};

// Ayarlar ekranındaki durum satırı
function updateNotifyStatusUI(count, daysCovered) {
  const el = document.getElementById('notify-native-status');
  if (!el) return;
  if (!hvHasNativeNotifications()) {
    el.className = 'notify-status warn';
    el.textContent = '⚠️ Bu ortamda (tarayıcı) uygulama kapalıyken bildirim gelmez. App Store\'dan kurulu uygulamada arka plan bildirimi çalışır.';
    return;
  }
  if (!APP_STATE.notifyEnabled) {
    el.className = 'notify-status';
    el.textContent = APP_STATE.sabahAlarm
      ? 'Vakit bildirimleri kapalı; yalnızca ⏰ Sabah Ezanı alarmı kurulu.'
      : 'Bildirimler kapalı. Açarsan vakitler telefonuna önceden kurulur ve uygulama kapalıyken de bildirim gelir.';
    return;
  }
  const n = (typeof count === 'number') ? count : parseInt(localStorage.getItem('hv_notif_count') || '0', 10);
  const gun = (typeof daysCovered === 'number' && daysCovered > 0) ? daysCovered : HV_NOTIFY_DAYS;
  el.className = 'notify-status ok';
  el.textContent = n > 0
    ? `✅ Arka plan bildirimi aktif — ${n} hatırlatma kuruldu (yaklaşık ${gun} gün). Uygulama kapalıyken de gelir.`
    : 'Vakitler yüklenince bildirimler otomatik kurulacak.';
}
window.updateNotifyStatusUI = updateNotifyStatusUI;

// Ayarlar → Geri Bildirim Gönder (doğrudan e-posta açar)
function hvSendFeedback() {
  const ver = 'v66.4';
  let ortam = 'Tarayıcı';
  try {
    if (window.hvIsAndroid) ortam = 'Android uygulaması';
    else if (hvHasNativeNotifications()) ortam = 'iPhone uygulaması';
  } catch (e) {}
  const konu = encodeURIComponent('Namaz Dostu — Geri Bildirim');
  const govde = encodeURIComponent(
    'Merhaba,\n\nGörüşüm / önerim / karşılaştığım sorun:\n\n\n\n' +
    '-----------------------------\n' +
    'Sürüm: ' + ver + '\n' +
    'Ortam: ' + ortam + '\n'
  );
  try {
    window.location.href = 'mailto:fahrettinyaldiz@outlook.com?subject=' + konu + '&body=' + govde;
  } catch (e) {
    if (typeof hvShareText === 'function') hvShareText('Namaz Dostu geri bildirim: ');
  }
}
window.hvSendFeedback = hvSendFeedback;

/* ────────────────────────────────────────────────────────────
   PUAN / YORUM İSTEME KARTI
   Yalnızca App Store veya Play'den kurulmuş uygulamada görünür.
   Tarayıcı / ana ekran kısayolu kullanıcılarına hiç çıkmaz.
   5., 20. ve 60. açılışta bir kez sorar; "Puan ver" ya da
   "Bir daha sorma" denince bir daha çıkmaz.
   ──────────────────────────────────────────────────────────── */
const HV_RATE_AT = [4, 12, 30, 70];

// Uygulama mağazadan kurulmuş mu? 'ios' | 'android' | null
function hvNativePlatform() {
  try { if (window.hvIsAndroid) return 'android'; } catch (e) {}
  try { if (hvHasNativeNotifications()) return 'ios'; } catch (e) {}
  return null;
}

function hvStoreUrl(platform) {
  if (platform === 'ios') return 'itms-apps://itunes.apple.com/app/id6800597930?action=write-review';
  if (platform === 'android') return 'market://details?id=com.namazdostu.app';
  return 'https://5jc44jhfj6-jpg.github.io/huzurvakti/indir.html';
}

function hvMaybeAskRating() {
  const platform = hvNativePlatform();
  if (!platform) return;
  let count = 0;
  try {
    if (localStorage.getItem('hv_rated') === '1') return;
    count = (parseInt(localStorage.getItem('hv_open_count') || '0', 10) || 0) + 1;
    localStorage.setItem('hv_open_count', String(count));
  } catch (e) { return; }
  if (HV_RATE_AT.indexOf(count) === -1) return;
  setTimeout(() => { try { hvShowRatingCard(); } catch (e) {} }, 5000);
}

function hvShowRatingCard() {
  if (document.getElementById('hv-rate-modal')) return;
  const wrap = document.createElement('div');
  wrap.id = 'hv-rate-modal';
  wrap.className = 'hv-rate-backdrop';
  wrap.innerHTML =
    '<div class="hv-rate-card">' +
      '<div class="hv-rate-stars">⭐️⭐️⭐️⭐️⭐️</div>' +
      '<div class="hv-rate-title">Namaz Dostu\'nu beğendiniz mi?</div>' +
      '<div class="hv-rate-text">Vereceğiniz puan, uygulamanın daha çok kişiye ulaşmasına yardımcı olur. Sadece 10 saniyenizi alır.</div>' +
      '<button class="hv-rate-btn hv-rate-primary" onclick="hvGoRate()">Puan ver</button>' +
      '<button class="hv-rate-btn hv-rate-ghost" onclick="hvCloseRate(false)">Şimdi değil</button>' +
      '<button class="hv-rate-link" onclick="hvCloseRate(true)">Bir daha sorma</button>' +
    '</div>';
  document.body.appendChild(wrap);
  requestAnimationFrame(() => wrap.classList.add('open'));
}

function hvGoRate() {
  const platform = hvNativePlatform();
  try { localStorage.setItem('hv_rated', '1'); } catch (e) {}
  hvCloseRate(false);
  setTimeout(() => {
    try { window.location.href = hvStoreUrl(platform); } catch (e) {}
  }, 250);
}

function hvCloseRate(never) {
  if (never) { try { localStorage.setItem('hv_rated', '1'); } catch (e) {} }
  const m = document.getElementById('hv-rate-modal');
  if (!m) return;
  m.classList.remove('open');
  setTimeout(() => { if (m && m.parentNode) m.parentNode.removeChild(m); }, 260);
}

// Ayarlar → "Uygulamayı Puanla" (her zaman çalışır, mağaza yorum sayfasını açar)
function hvRateNow() {
  const platform = hvNativePlatform();
  try { localStorage.setItem('hv_rated', '1'); } catch (e) {}
  let url;
  if (platform === 'android') {
    url = 'market://details?id=com.namazdostu.app';
  } else if (platform === 'ios') {
    url = 'itms-apps://itunes.apple.com/app/id6800597930?action=write-review';
  } else {
    url = 'https://apps.apple.com/tr/app/id6800597930?action=write-review';
  }
  try { window.location.href = url; } catch (e) {}
}
window.hvRateNow = hvRateNow;

window.hvShowRatingCard = hvShowRatingCard;
window.hvGoRate = hvGoRate;
window.hvCloseRate = hvCloseRate;

/* ────────────────────────────────────────────────────────────
   DİYANET VAKİTLERİ (birebir resmî tablo)
   Diyanet'in yayımladığı gerçek namaz vakti tabloları çekilir ve
   mevcut aylık önbelleğe (hv_cal_*) 's:"d"' işaretiyle yazılır.
   Böylece vakitler hesaplanmaz, doğrudan Diyanet'ten gelir.
   Servis ~32 günlük veri döndürür; elde 10 günden az kalınca
   arka planda sessizce tazelenir. Erişilemezse Aladhan'a düşülür.
   ──────────────────────────────────────────────────────────── */
const HV_DIYANET_KOK = 'https://ezanvakti.emushaf.net';
const HV_DIYANET_ESIK = 10;   // elde bu kadar günden az kalınca tazele

// Seçili il/ilçenin Diyanet ilçe kimliği (yoksa null)
function hvDiyanetId() {
  try {
    if (typeof TURKEY_LOCATIONS === 'undefined') return null;
    const prov = TURKEY_LOCATIONS.find(p => p.il === APP_STATE.currentCity);
    if (!prov || !prov.ilceler) return null;
    const dist = prov.ilceler.find(d => d.name === APP_STATE.currentDistrict) || prov.ilceler[0];
    if (!dist || !dist.d) return null;
    // Konum gerçekten bu ilçeye yakın mı? (yurt dışı/GPS kayması koruması)
    const u = APP_STATE.userLocation;
    if (u && typeof calculateGreatCircleDistance === 'function') {
      const uzak = calculateGreatCircleDistance(u.lat, u.lng, dist.lat, dist.lng);
      if (isFinite(uzak) && uzak > 60) return null;
    }
    return dist.d;
  } catch (e) { return null; }
}

// "04.09.2026" → "2026-09-04"
function hvDiyanetTarih(t) {
  const p = String(t || '').split('.');
  if (p.length !== 3) return '';
  return p[2] + '-' + p[1] + '-' + p[0];
}

// Elde bugünden itibaren kaç günlük Diyanet verisi var?
function hvDiyanetKapsam(lat, lng) {
  let n = 0;
  const g = new Date(); g.setHours(0, 0, 0, 0);
  for (let i = 0; i < 40; i++) {
    const e = getCachedDay(lat, lng, g);
    if (!e || !e.t || e.s !== 'd') break;
    n++;
    g.setDate(g.getDate() + 1);
  }
  return n;
}

// Diyanet satırlarını mevcut aylık önbellek biçimine yazar
function hvDiyanetSakla(lat, lng, satirlar) {
  const aylar = {};
  satirlar.forEach(r => {
    const tarih = hvDiyanetTarih(r.MiladiTarihKisa);
    if (!tarih || !r.Imsak) return;
    const ay = tarih.slice(0, 7);
    (aylar[ay] = aylar[ay] || []).push({
      date: tarih,
      t: {
        Fajr: r.Imsak, Sunrise: r.Gunes, Dhuhr: r.Ogle,
        Asr: r.Ikindi, Maghrib: r.Aksam, Isha: r.Yatsi, Imsak: r.Imsak
      },
      h: r.HicriTarihUzun || '',
      s: 'd'
    });
  });
  let yazilan = 0;
  Object.keys(aylar).forEach(ay => {
    const yil = parseInt(ay.slice(0, 4), 10);
    const no = parseInt(ay.slice(5, 7), 10);
    const anahtar = calCacheKey(lat, lng, yil, no);
    let mevcut = [];
    try { mevcut = JSON.parse(localStorage.getItem(anahtar) || '[]') || []; } catch (e) { mevcut = []; }
    const harita = {};
    mevcut.forEach(x => { if (x && x.date) harita[x.date] = x; });
    aylar[ay].forEach(x => { harita[x.date] = x; });   // Diyanet verisi üste yazar
    const birlesik = Object.keys(harita).sort().map(k => harita[k]);
    try { localStorage.setItem(anahtar, JSON.stringify(birlesik)); yazilan += aylar[ay].length; } catch (e) {}
  });
  hvTakvimTemizle();   // v66.4: şu anki konumun tablosu asla silinmez
  return yazilan;
}

// Diyanet servisinden vakitleri çeker (başarılıysa true)
async function hvDiyanetCek(ilceId, lat, lng) {
  const ctrl = (typeof AbortController !== 'undefined') ? new AbortController() : null;
  const zaman = ctrl ? setTimeout(() => ctrl.abort(), 12000) : null;
  try {
    const res = await fetch(HV_DIYANET_KOK + '/vakitler/' + ilceId, ctrl ? { signal: ctrl.signal } : undefined);
    if (!res.ok) return false;
    const veri = await res.json();
    if (!Array.isArray(veri) || !veri.length) return false;
    if (!hvAyniKonum(lat, lng)) return false;   // v66.4: bu arada konum değişti
    return hvDiyanetSakla(lat, lng, veri) > 0;
  } catch (e) {
    return false;
  } finally {
    if (zaman) clearTimeout(zaman);
  }
}

async function fetchMonthCalendar(lat, lng, year, month) {
  // v66.4: ağ takılırsa (bazı Wi-Fi'lerde) sonsuza kadar beklemesin → 10 sn sınır
  const ctrl = (typeof AbortController !== 'undefined') ? new AbortController() : null;
  const zaman = ctrl ? setTimeout(() => ctrl.abort(), 10000) : null;
  try {
    const res = await fetch(`https://api.aladhan.com/v1/calendar?latitude=${lat}&longitude=${lng}&method=13&month=${month}&year=${year}`,
      ctrl ? { signal: ctrl.signal } : undefined);
    const json = await res.json();
    if (json && Array.isArray(json.data) && json.data.length) {
      // Bu arada kullanıcı başka şehir seçtiyse eski konumun takvimini yazma
      if (!hvAyniKonum(lat, lng)) return false;
      saveMonthCache(lat, lng, year, month, json.data);
      return true;
    }
    return false;
  } finally {
    if (zaman) clearTimeout(zaman);
  }
}

async function fetchPrayerTimes(lat, lng) {
  const today = new Date();
  // 0) v66.4: Bu konum için hiç tablo yoksa (ilk açılış / yeni şehir) cihazda
  //    hesapla ve hemen göster → internet gelmese bile vakitler asla kaybolmaz.
  if (!getCachedDay(lat, lng, today) && hvAyniKonum(lat, lng)) hvYerelDoldur(lat, lng, 40);
  // 1) Önbellekten ANINDA göster (internet olmasa da çalışır)
  const cached = getCachedDay(lat, lng, today);
  if (cached) applyDayTimings(cached);
  setOfflineBadge(typeof navigator !== 'undefined' && navigator.onLine === false);

  // 1.5) Türkiye içi → Diyanet'in resmî tablosu (birebir aynı vakitler)
  const dId = hvDiyanetId();
  if (dId) {
    const kapsam = hvDiyanetKapsam(lat, lng);
    if (kapsam > HV_DIYANET_ESIK) {
      // Elde yeterli Diyanet verisi var → ağa hiç çıkma
      try { scheduleNativePrayerNotifications(); } catch (e) {}
      return;
    }
    const oldu = await hvDiyanetCek(dId, lat, lng);
    // v66.4: cevap gelene kadar kullanıcı başka şehir seçtiyse bu sonuç artık geçersiz
    if (!hvAyniKonum(lat, lng)) return;
    if (oldu) {
      setOfflineBadge(false);
      const taze = getCachedDay(lat, lng, today);
      if (taze) applyDayTimings(taze);
      try { scheduleNativePrayerNotifications(); } catch (e) { console.warn('Bildirim kurulum hatası:', e); }
      return;
    }
    if (kapsam > 0) {
      // Servise ulaşılamadı ama elde Diyanet verisi var → onu kullan
      setOfflineBadge(typeof navigator !== 'undefined' && navigator.onLine === false);
      try { scheduleNativePrayerNotifications(); } catch (e) {}
      return;
    }
    console.info('Diyanet vakitleri alınamadı → Aladhan yedeğine geçiliyor.');
  }

  // 2) Ağdan aylık takvimi al, önbelleği tazele
  try {
    const ok = await fetchMonthCalendar(lat, lng, today.getFullYear(), today.getMonth() + 1);
    if (!hvAyniKonum(lat, lng)) return;   // konum değişti → eski sonucu bırak
    if (ok) {
      setOfflineBadge(false);
      const fresh = getCachedDay(lat, lng, today);
      if (fresh) applyDayTimings(fresh);
      // Ay sonuna yaklaştıysa sonraki ayı da önceden indir
      // (bildirimler 12 gün ileriye kurulduğu için erken indiriyoruz)
      if (today.getDate() >= 18) {
        const nx = new Date(today.getFullYear(), today.getMonth() + 1, 1);
        try { await fetchMonthCalendar(lat, lng, nx.getFullYear(), nx.getMonth() + 1); } catch (e) {}
        if (!hvAyniKonum(lat, lng)) return;
      }
    } else if (!cached) {
      throw new Error('Takvim boş');
    }
  } catch (err) {
    if (!hvAyniKonum(lat, lng)) return;
    if (!cached) {
      console.warn('Vakit API başarısız, önbellek yok → yedek vakitler:', err);
      renderFallbackPrayerTimes();
    } else {
      console.info('Çevrimdışı: önbellekteki vakitler kullanılıyor.');
      setOfflineBadge(true);
    }
  }

  // 3) Vakitler hazır → telefona arka plan bildirimlerini kur
  try { scheduleNativePrayerNotifications(); } catch (e) { console.warn('Bildirim kurulum hatası:', e); }
}

function updateHijriBadgeUI(day, month, year) {
  const dayEl = document.getElementById('hijri-day-num');
  const monthEl = document.getElementById('hijri-month-name');
  const yearEl = document.getElementById('hijri-year-num');

  if (dayEl) dayEl.textContent = day || "25";
  if (monthEl) monthEl.textContent = month || "Safer";
  if (yearEl) yearEl.textContent = year || "1448";
}

// Home ekranındaki Hicri tarih satırını doldurur (index.html'e eklenen #date-display-hijri)
function updateHijriDateDisplay(text) {
  const el = document.getElementById('date-display-hijri');
  if (el && text) el.textContent = text;
}

// İnternet yoksa cihazdan (Intl - Ümmü'l-Kura takvimi) Hicri tarihi hesaplar
const HIJRI_MONTHS_NUM_TR = ["Muharrem","Safer","Rebiülevvel","Rebiülahir","Cemaziyelevvel","Cemaziyelahir","Recep","Şaban","Ramazan","Şevval","Zilkade","Zilhicce"];
function computeLocalHijriText(dateObj) {
  const d = dateObj || new Date();
  try {
    const parts = new Intl.DateTimeFormat('en-u-ca-islamic-umalqura', {
      day: 'numeric', month: 'numeric', year: 'numeric'
    }).formatToParts(d);
    let day = '', monthNum = 1, year = '';
    parts.forEach(p => {
      if (p.type === 'day') day = p.value;
      if (p.type === 'month') monthNum = parseInt(p.value, 10);
      if (p.type === 'year') year = p.value.replace(/[^0-9]/g, '');
    });
    const monthTr = HIJRI_MONTHS_NUM_TR[(monthNum - 1 + 12) % 12] || '';
    return `${day} ${monthTr} ${year}`;
  } catch (e) {
    return '';
  }
}
window.computeLocalHijriText = computeLocalHijriText;

// v67.0 vakit simgeleri (altın çizgi)
const HV_VAKIT_SIMGE = {
  Fajr: '<path d="M15 4.5a7.5 7.5 0 1 0 4.5 13.4A6 6 0 0 1 15 4.5z"/><path d="M18.5 5.5l.6 1.4 1.4.6-1.4.6-.6 1.4-.6-1.4-1.4-.6 1.4-.6z" class="f"/>',
  Sunrise: '<path d="M3 17.5h18M6.5 17.5a5.5 5.5 0 0 1 11 0"/><path d="M12 7.5v2M5.6 10.3l1.4 1.4M18.4 10.3 17 11.7M3.5 14.5h1.8M18.7 14.5h1.8"/>',
  Dhuhr: '<circle cx="12" cy="12" r="4.2"/><path d="M12 2.8v2.4M12 18.8v2.4M2.8 12h2.4M18.8 12h2.4M5.5 5.5l1.7 1.7M16.8 16.8l1.7 1.7M5.5 18.5l1.7-1.7M16.8 7.2l1.7-1.7"/>',
  Asr: '<circle cx="9.5" cy="10" r="3.6"/><path d="M9.5 3.2v1.6M3.2 10h1.6M5 5.5l1.1 1.1M14 5.5 12.9 6.6"/><path d="M8.5 18.5h9.2a3 3 0 0 0 .3-6 4.2 4.2 0 0 0-8 1.2 2.4 2.4 0 0 0-1.5 4.8z"/>',
  Maghrib: '<path d="M3 15.5h18M6.5 15.5a5.5 5.5 0 0 1 11 0"/><path d="M5 19h14M12 6v3M9.8 7.8 12 10l2.2-2.2"/>',
  Isha: '<path d="M14.5 4a7.5 7.5 0 1 0 5.5 12.7A6 6 0 0 1 14.5 4z"/><path d="M17.5 4.2l.5 1.1 1.1.5-1.1.5-.5 1.1-.5-1.1-1.1-.5 1.1-.5zM20.3 9l.35.8.8.35-.8.35-.35.8-.35-.8-.8-.35.8-.35z" class="f"/>'
};
const HV_VAKIT_RESIM = { Fajr: 'safak', Sunrise: 'gunes', Dhuhr: 'ogle', Asr: 'ikindi', Maghrib: 'aksam', Isha: 'yatsi' };
function renderPrayerCards(timings) {
  const container = document.getElementById('prayer-times-container');
  if (!container) return;

  container.innerHTML = '';
  const order = ['Fajr', 'Sunrise', 'Dhuhr', 'Asr', 'Maghrib', 'Isha'];

  order.forEach(id => {
    const info = PRAYER_NAMES[id];
    const timeVal = timings[id];
    if (!info || !timeVal) return;

    const card = document.createElement('div');
    card.className = 'prayer-card ya-t';
    card.id = `prayer-card-${id}`;
    card.onclick = () => showPrayerTimeDetailsModal(id, info.name, timeVal);
    // v67.0: altın çizgi simge + ad + saat
    // v68.0: altın kemerli Kul Şerif vakit kartı (resim) + ad levhada + saat altta
    card.classList.add('vk');
    card.innerHTML = `
      <span class="vk-kart" style="background-image:url(img/vk_${HV_VAKIT_RESIM[id] || 'ogle'}.webp?v=w3)"><span class="prayer-name">${info.name}</span></span>
      <span class="prayer-time">${timeVal}</span>
    `;
    container.appendChild(card);
  });

  // Ana sayfa üst bilgi çubuğu: Doğuş (Güneş) ve Batış (Akşam)
  const sr = document.getElementById('ip-sunrise');
  if (sr && timings.Sunrise) sr.textContent = timings.Sunrise;
  const ss = document.getElementById('ip-sunset');
  if (ss && timings.Maghrib) ss.textContent = timings.Maghrib;

  window._hvBugunVakitler = timings;
  hvEkVakitleriCiz(timings);
  hvWidgetVerisiGonder();
}

/* Widget köprüsü (v65.1): önümüzdeki 7 günün vakitlerini native tarafa iletir.
   iOS/Android kabuğu 'widget-data' köprüsünü eklediğinde ana ekran widget'ı bunu okur. */
function hvWidgetVerisiGonder() {
  // v69.0: yeni widget köprüsü yeni.js'de (hvWidgetGonder) — tek biçim, tek kanal
  try { if (typeof window.hvWidgetGonder === 'function') window.hvWidgetGonder(); } catch (e) {}
}

/* ── Ek vakitler (v64.8): İşrak / Kuşluk / Kerahet — Diyanet vakitlerinden türetilir ──
   İşrak: güneşin doğuşundan ~45 dk sonra (kerahet çıkışı, kuşluk namazı kılınabilir)
   Zeval: öğle vaktinden ~10 dk önce (güneş tepede — kerahet)
   Akşam öncesi kerahet: akşam ezanından ~45 dk önce */
function hvEkVakitleriCiz(t) {
  const kart = document.getElementById('ek-vakit-kart');
  const kap = document.getElementById('ek-vakit-satirlar');
  const serit = document.getElementById('ozel-gun-serit');
  if (!kart || !kap || !t || !t.Sunrise || !t.Dhuhr || !t.Maghrib) { if (kart) kart.style.display = 'none'; if (serit) serit.style.display = 'none'; return; }
  const israk = addMinutes(t.Sunrise, 45);
  const zeval = addMinutes(t.Dhuhr, -10);
  const aksamOnce = addMinutes(t.Maghrib, -45);
  // Gece: akşamdan ertesi günün imsakına kadar. Gece yarısı = akşam + gece/2, teheccüd = gecenin son üçte biri.
  let gece = '';
  try {
    let imsakYarin = t.Fajr;
    if (APP_STATE.userLocation && typeof getCachedDay === 'function') {
      const yarin = new Date(); yarin.setDate(yarin.getDate() + 1);
      const gy = getCachedDay(APP_STATE.userLocation.lat, APP_STATE.userLocation.lng, yarin);
      if (gy && gy.t && gy.t.Fajr) imsakYarin = gy.t.Fajr;
    }
    if (imsakYarin) {
      const dk = (hm) => { const [h, m] = hm.split(':').map(Number); return h * 60 + m; };
      const aksamDk = dk(t.Maghrib);
      let geceDk = dk(imsakYarin) + 1440 - aksamDk;
      if (geceDk > 1440) geceDk -= 1440;
      const yarisi = addMinutes(t.Maghrib, Math.round(geceDk / 2));
      const teheccud = addMinutes(t.Maghrib, Math.round(geceDk * 2 / 3));
      gece = `
    <div class="ek-vakit-satir"><span class="ek-vakit-ad">🌌 Gece yarısı</span><b>${yarisi}</b></div>
    <div class="ek-vakit-satir"><span class="ek-vakit-ad">🌙 Teheccüd (gecenin son üçte biri)</span><b>${teheccud} – ${imsakYarin}</b></div>`;
    }
  } catch (e) {}
  kap.innerHTML = `
    <div class="ek-vakit-satir"><span class="ek-vakit-ad">🌅 İşrak (Kuşluk başlangıcı)</span><b>${israk}</b></div>
    <div class="ek-vakit-satir"><span class="ek-vakit-ad">☀️ Kuşluk namazı</span><b>${israk} – ${zeval}</b></div>
    <div class="ek-vakit-satir kerahet"><span class="ek-vakit-ad">⛔ Kerahet vakitleri</span><b>${t.Sunrise}–${israk} · ${zeval}–${t.Dhuhr} · ${aksamOnce}–${t.Maghrib}</b></div>${gece}
    <div class="ek-vakit-not">Yaklaşık değerlerdir. Kerahet vakitlerinde nafile namaz kılınmaz. Kuşluk (duhâ) namazı işrak ile zeval arasında, teheccüd gecenin son üçte birinde (imsaktan önce) kılınır.</div>`;
  kart.style.display = '';
  hvEkVakitDurumUygula();
  // Özel gün şeridi (vakit kartlarının hemen altında; yalnızca o günlerde görünür)
  let ozel = '';
  try {
    if (typeof hvBugunDiniGun === 'function') {
      const bugun = new Date();
      const ymd = `${bugun.getFullYear()}-${hvPad2(bugun.getMonth() + 1)}-${hvPad2(bugun.getDate())}`;
      const gunler = hvBugunDiniGun(bugun);
      const bayram = gunler.find(g => g.type === 'bayram' && g.date === ymd);
      if (bayram) ozel += `<div class="ozel-satir bayram"><span>🕌 Bayram namazı</span><b>≈ ${israk}</b></div>`;
      const kandil = gunler.find(g => g.type === 'kandil');
      if (kandil) ozel += `<div class="ozel-satir kandil"><span>🕯️ Bu akşam ${kandil.name}</span><b>Mübarek olsun</b></div>`;
      if (typeof hvRamazanDurum === 'function') {
        const ram = hvRamazanDurum();
        if (ram && ram.durum === 'once' && ram.kalan <= 60) ozel += `<div class="ozel-satir kandil"><span>🌙 Ramazan'a</span><b>${ram.kalan} gün</b></div>`;
        else if (ram && ram.durum === 'icinde') {
          ozel += `<div class="ozel-satir kandil"><span>🌙 Ramazan'ın ${ram.gunNo}. günü</span><b>${ram.kadirKalan !== null && ram.kadirKalan > 0 ? `Kadir Gecesi'ne ${ram.kadirKalan} gün` : ram.kadirKalan === 0 ? 'Bu gece Kadir Gecesi ✨' : `Bayrama ${ram.bayramKalan} gün`}</b></div>`;
        }
      }
    }
  } catch (e) {}
  if (serit) { serit.innerHTML = ozel; serit.style.display = ozel ? '' : 'none'; }
}

/* Diğer Vakitler kartı: v65.5'te İmsakiye sayfasına taşındı ve hep açık (.sabit).
   Aç/kapa mantığı eski (katlanır) kart için duruyor; sabit kartta hiçbir şey yapmaz. */
function hvEkVakitDurumUygula() {
  const kart = document.getElementById('ek-vakit-kart');
  if (!kart || kart.classList.contains('sabit')) return;
  let acik = false;
  try { acik = localStorage.getItem('hv_ek_acik') === '1'; } catch (e) {}
  kart.classList.toggle('acik', acik);
  const b = kart.querySelector('.ek-vakit-ust');
  if (b) b.setAttribute('aria-expanded', acik ? 'true' : 'false');
}
function hvEkVakitAcKapa() {
  const kart = document.getElementById('ek-vakit-kart');
  if (!kart) return;
  const acik = !kart.classList.contains('acik');
  try { localStorage.setItem('hv_ek_acik', acik ? '1' : '0'); } catch (e) {}
  hvEkVakitDurumUygula();
  if (acik) { try { kart.scrollIntoView({ behavior: 'smooth', block: 'nearest' }); } catch (e) {} }
  if (typeof hvVibrate === 'function') hvVibrate(8);
}
window.hvEkVakitAcKapa = hvEkVakitAcKapa;

/* Bugünün vakitlerini metin olarak paylaş (WhatsApp vb.) */
function hvVakitleriPaylas() {
  const t = window._hvBugunVakitler;
  if (!t) return;
  const konum = (document.getElementById('header-location') || {}).textContent || '';
  const tarih = new Date().toLocaleDateString('tr-TR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
  const hicri = (typeof computeLocalHijriText === 'function') ? computeLocalHijriText() : '';
  const satir = (ad, v) => v ? `${ad.padEnd(7, ' ')} ${v}` : '';
  const metin = `🕌 Namaz Vakitleri — ${konum.trim()}\n📅 ${tarih}${hicri ? ' · ' + hicri : ''}\n\n` +
    [satir('İmsak', t.Fajr), satir('Güneş', t.Sunrise), satir('Öğle', t.Dhuhr), satir('İkindi', t.Asr), satir('Akşam', t.Maghrib), satir('Yatsı', t.Isha)].filter(Boolean).join('\n');
  if (typeof hvShareText === 'function') hvShareText(metin);
  else if (navigator.share) navigator.share({ title: 'Namaz Vakitleri', text: metin }).catch(() => {});
}
window.hvVakitleriPaylas = hvVakitleriPaylas;

/* Yakındaki camiler — harita uygulamasında "cami" araması */
function hvYakinCami() {
  // v70.3: önce telefonun ŞU ANKİ konumu (seçili ilçenin merkezi değil), harita aramasını bu noktanın çevresine sınırla
  const ac = (lat, lng) => {
    const varMi = isFinite(lat) && isFinite(lng);
    const platform = (typeof hvNativePlatform === 'function') ? hvNativePlatform() : 'web';
    let url;
    if (platform === 'ios') url = 'maps://?q=Cami' + (varMi ? `&sll=${lat},${lng}&sspn=0.04,0.04&z=15` : '');
    else if (platform === 'android') url = varMi ? `geo:${lat},${lng}?q=cami&z=15` : 'geo:0,0?q=cami';
    else url = varMi ? `https://www.google.com/maps/search/cami/@${lat},${lng},15z` : 'https://www.google.com/maps/search/cami';
    try { const a = document.createElement('a'); a.href = url; a.target = '_blank'; a.rel = 'noopener'; document.body.appendChild(a); a.click(); a.remove(); } catch (e) { location.href = url; }
  };
  const yedek = () => { const u = APP_STATE.gpsKonum || APP_STATE.userLocation || {}; ac(Number(u.lat), Number(u.lng)); };
  if (!navigator.geolocation) return yedek();
  let bitti = false;
  const t = setTimeout(() => { if (!bitti) { bitti = true; yedek(); } }, 6000);
  navigator.geolocation.getCurrentPosition((pos) => {
    if (bitti) return; bitti = true; clearTimeout(t);
    APP_STATE.gpsKonum = { lat: pos.coords.latitude, lng: pos.coords.longitude };
    ac(pos.coords.latitude, pos.coords.longitude);
  }, () => { if (!bitti) { bitti = true; clearTimeout(t); yedek(); } }, { enableHighAccuracy: true, timeout: 5500, maximumAge: 120000 });
  try { if (typeof showToastNotification === 'function') showToastNotification('📍 Konum alınıyor', 'Çevrendeki camiler haritada açılıyor…'); } catch (e) {}
}
window.hvYakinCami = hvYakinCami;

// Show remaining/elapsed time modal when clicking a prayer card
function showPrayerTimeDetailsModal(prayerId, prayerName, timeStr) {
  const now = new Date();
  const [hrs, mins] = timeStr.split(':').map(Number);
  
  const pDate = new Date();
  pDate.setHours(hrs, mins, 0, 0);

  const diffMs = pDate - now;
  const absDiff = Math.abs(diffMs);
  const h = Math.floor(absDiff / (1000 * 60 * 60));
  const m = Math.floor((absDiff % (1000 * 60 * 60)) / (1000 * 60));

  let msg = '';
  if (diffMs > 0) {
    msg = `${prayerName} vaktine ${h > 0 ? h + ' saat ' : ''}${m} dakika var.`;
  } else {
    msg = `${prayerName} vaktinin girmesinden ${h > 0 ? h + ' saat ' : ''}${m} dakika geçti.`;
  }

  // Alttan açılan detay paneli (ezan sesi + hatırlatıcı)
  const sheet = document.getElementById('prayer-sheet');
  if (!sheet) { showToastNotification(`🕌 ${prayerName} (${timeStr})`, msg); return; }
  _sheetPrayerId = prayerId;
  const nm = document.getElementById('sheet-name'), tm = document.getElementById('sheet-time');
  const st = document.getElementById('sheet-status'), cb = document.getElementById('sheet-adhan');
  if (nm) nm.textContent = prayerName;
  if (tm) tm.textContent = timeStr;
  if (st) st.textContent = msg;
  if (cb) cb.checked = getPrayerAdhan(prayerId);
  // v66.4: Sabah vaktinde "⏰ Sabah ezanı alarmı" kısayolu
  const ss = document.getElementById('sheet-sabah-satir');
  if (ss) {
    ss.style.display = prayerId === 'Fajr' ? 'flex' : 'none';
    const sd = document.getElementById('sheet-sabah-durum');
    if (sd) sd.textContent = APP_STATE.sabahAlarm ? ('Açık · ' + (hvSaatGecerli(APP_STATE.sabahAlarmSaat) || '')) : 'Kapalı';
  }
  sheet.style.display = 'flex';
  requestAnimationFrame(() => sheet.classList.add('open'));
}

// ── Vakit bazlı ezan sesi tercihi (varsayılan: açık) ──
let _sheetPrayerId = null;
function getPrayerAdhan(id) {
  try { const v = localStorage.getItem('hv_adhan_' + id); return v === null ? true : v === '1'; } catch (e) { return true; }
}
function closePrayerSheet() {
  const s = document.getElementById('prayer-sheet');
  if (!s) return;
  s.classList.remove('open');
  setTimeout(() => { s.style.display = 'none'; }, 220);
}
function togglePrayerAdhan(on) {
  if (!_sheetPrayerId) return;
  try { localStorage.setItem('hv_adhan_' + _sheetPrayerId, on ? '1' : '0'); } catch (e) {}
  const nm = (PRAYER_NAMES[_sheetPrayerId] && PRAYER_NAMES[_sheetPrayerId].name) || 'Vakit';
  showToastNotification(on ? '🔊 Ezan sesi açık' : '🔇 Ezan sesi kapalı', `${nm} vakti için ezan ${on ? 'çalacak' : 'çalmayacak'}.`);
  setTimeout(scheduleNativePrayerNotifications, 300);
}
function setPrayerReminder() {
  APP_STATE.notifyEnabled = true;
  if (APP_STATE.notifySound === 'silent') APP_STATE.notifySound = 'ezan';
  saveSettings();
  applyStateSettings();
  if (_sheetPrayerId) {
    try { localStorage.setItem('hv_adhan_' + _sheetPrayerId, '1'); } catch (e) {}
    const cb = document.getElementById('sheet-adhan'); if (cb) cb.checked = true;
  }
  if (window.webkit && window.webkit.messageHandlers && window.webkit.messageHandlers['push-permission-request']) {
    window.webkit.messageHandlers['push-permission-request'].postMessage('');
  } else if (typeof Notification !== 'undefined' && Notification.permission !== 'granted') {
    Notification.requestPermission();
  }
  const nm = (PRAYER_NAMES[_sheetPrayerId] && PRAYER_NAMES[_sheetPrayerId].name) || 'Vakit';
  showToastNotification('⏰ Hatırlatıcı kuruldu', `${nm} vakti için ezan bildirimi açıldı.`);
  closePrayerSheet();
}
window.closePrayerSheet = closePrayerSheet;
window.togglePrayerAdhan = togglePrayerAdhan;
window.setPrayerReminder = setPrayerReminder;

function showToastNotification(title, message) {
  let toast = document.getElementById('app-toast');
  if (!toast) {
    toast = document.createElement('div');
    toast.id = 'app-toast';
    toast.className = 'app-toast-box';
    document.body.appendChild(toast);
  }

  toast.innerHTML = `
    <div class="toast-title">${title}</div>
    <div class="toast-desc">${message}</div>
  `;
  toast.classList.add('show');

  setTimeout(() => {
    toast.classList.remove('show');
  }, 4000);
}

function renderFallbackPrayerTimes() {
  let mockTimings = { Fajr: "04:35", Sunrise: "06:12", Dhuhr: "13:18", Asr: "17:02", Maghrib: "20:15", Isha: "21:45" };
  // v66.4: sabit uydurma saatler yerine konuma göre cihazda hesaplanan vakitler
  try {
    const u = APP_STATE.userLocation;
    const h = hvYerelVakit(u.lat, u.lng, new Date(), hvDiyanetId() ? 3 : undefined);
    if (h && h.Fajr) {
      APP_STATE.rawTimes = h; APP_STATE.rawKaynak = 'h';
      mockTimings = applyOffsets(h, 'h');
    }
  } catch (e) {}
  APP_STATE.prayerTimes = mockTimings;

  // API başarısızsa Hicri tarihi cihazdan (Intl) hesapla
  const localHijri = computeLocalHijriText();
  APP_STATE.hijriDateText = localHijri;
  updateHijriDateDisplay(localHijri);
  renderPrayerCards(mockTimings);
  updatePrayerCountdown();
}

/* Gökyüzü cismi: gündüz güneş, gece ay.
   Konum gerçek doğuş/batış saatlerine göre yay çizer:
   doğuşta ufukta doğar, öğlen tepeye çıkar, batışta ufka iner. */
function updateSkyBody() {
  const stage = document.querySelector('.cd-stage');
  if (!stage || !APP_STATE.prayerTimes) return;

  const toMin = (s) => {
    const p = String(s || '').split(':');
    return (parseInt(p[0], 10) || 0) * 60 + (parseInt(p[1], 10) || 0);
  };
  const t = APP_STATE.prayerTimes;
  const sunrise = toMin(t.Sunrise);
  const sunset = toMin(t.Maghrib);
  if (!sunrise || !sunset) return;

  const now = new Date();
  const nowMin = now.getHours() * 60 + now.getMinutes() + now.getSeconds() / 60;

  let isDay, prog;
  if (sunset > sunrise && nowMin >= sunrise && nowMin < sunset) {
    isDay = true;
    prog = (nowMin - sunrise) / (sunset - sunrise);
  } else {
    isDay = false;
    const nightLen = (1440 - sunset) + sunrise;
    const elapsed = nowMin >= sunset ? (nowMin - sunset) : (1440 - sunset + nowMin);
    prog = nightLen > 0 ? elapsed / nightLen : 0;
  }
  prog = Math.max(0, Math.min(1, prog));

  const x = 8 + prog * 84;                              // soldan sağa
  const y = 92 - Math.sin(prog * Math.PI) * 80;         // ufuktan tepeye, sonra ufka

  stage.style.setProperty('--sky-x', x.toFixed(2) + '%');
  stage.style.setProperty('--sky-y', y.toFixed(2) + '%');
  const mode = isDay ? 'day' : 'night';
  if (stage.dataset.sky !== mode) stage.dataset.sky = mode;
}
window.updateSkyBody = updateSkyBody;

function updatePrayerCountdown() {
  if (!APP_STATE.prayerTimes) return;

  const now = new Date();
  const order = ['Fajr', 'Sunrise', 'Dhuhr', 'Asr', 'Maghrib', 'Isha'];
  let nextPrayer = null;
  let nextTimeDate = null;

  for (const id of order) {
    const timeStr = APP_STATE.prayerTimes[id];
    if (!timeStr) continue;

    const [hrs, mins] = timeStr.split(':').map(Number);
    const pDate = new Date();
    pDate.setHours(hrs, mins, 0, 0);

    if (pDate > now) {
      nextPrayer = { id, name: PRAYER_NAMES[id].name };
      nextTimeDate = pDate;
      break;
    }
  }

  if (!nextPrayer) {
    nextPrayer = { id: 'Fajr', name: PRAYER_NAMES['Fajr'].name };
    const [hrs, mins] = APP_STATE.prayerTimes['Fajr'].split(':').map(Number);
    nextTimeDate = new Date();
    nextTimeDate.setDate(nextTimeDate.getDate() + 1);
    nextTimeDate.setHours(hrs, mins, 0, 0);
  }

  // Ramazan modu: Akşam → İftar, İmsak/Sabah → Sahur etiketleri
  const ramazan = isRamazan();
  let labelText = `${HV_YONELME[nextPrayer.id] || nextPrayer.name} Kalan Süre`;
  let pillPrefix = 'Ezan ';
  if (ramazan && nextPrayer.id === 'Maghrib') { labelText = 'İftara Kalan Süre'; pillPrefix = 'İftar '; }
  else if (ramazan && nextPrayer.id === 'Fajr') { labelText = 'Sahurun Bitimine Kalan'; pillPrefix = 'İmsak '; }

  const targetLabel = document.getElementById('countdown-target');
  if (targetLabel) targetLabel.textContent = labelText;

  const nextEl = document.getElementById('countdown-next');
  const ezanSaat = nextTimeDate.toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' });
  if (nextEl) nextEl.textContent = pillPrefix + ezanSaat;
  // v75.1 (D): üstteki etiket "İKİNDİ · 15:24" — vakit adı ve ezan saati tek etikette
  if (targetLabel) {
    const VAD = { Fajr: 'İmsak', Sunrise: 'Güneş', Dhuhr: 'Öğle', Asr: 'İkindi', Maghrib: 'Akşam', Isha: 'Yatsı' };
    const ad = (ramazan && nextPrayer.id === 'Maghrib') ? 'İftar' : (VAD[nextPrayer.id] || nextPrayer.name);
    targetLabel.textContent = (ad + ' · ' + ezanSaat).toLocaleUpperCase('tr-TR');
    targetLabel.setAttribute('aria-label', labelText + ', ' + pillPrefix.trim() + ' ' + ezanSaat);
  }

  // v73.7: geri sayımın sağında Ezan saati, altında önceki vakitten bu yana geçen süre şeridi
  try {
    const ezEt = document.getElementById('ya-ez-etiket'), ezSa = document.getElementById('ya-ez-saat');
    if (ezEt) ezEt.textContent = nextPrayer.id === 'Sunrise' ? 'Güneş' : pillPrefix.trim();   // güneş doğuşunda ezan okunmaz
    if (ezSa) ezSa.textContent = ezanSaat;
    const dolu = document.getElementById('ya-serit-dolu'), dug = document.getElementById('ya-serit-dug');
    if (dolu && dug) {
      const ni = order.indexOf(nextPrayer.id);
      const onceId = ni > 0 ? order[ni - 1] : 'Isha';
      const [ph, pm] = String(APP_STATE.prayerTimes[onceId] || '0:0').split(':').map(Number);
      const once = new Date(nextTimeDate); once.setHours(ph, pm, 0, 0);
      if (once >= nextTimeDate) once.setDate(once.getDate() - 1);
      const oran = Math.max(0, Math.min(1, (now - once) / (nextTimeDate - once)));
      const yuzde = (oran * 100).toFixed(1) + '%';
      dolu.style.width = yuzde; dug.style.left = yuzde;
    }
  } catch (e) {}

  const ramazanBadge = document.getElementById('ramazan-badge');
  if (ramazanBadge) ramazanBadge.style.display = ramazan ? 'inline-flex' : 'none';

  const diffMs = nextTimeDate - now;
  const timerText = document.getElementById('countdown-timer');

  if (diffMs <= 0) {
    if (timerText) timerText.textContent = "00:00:00";
    return;
  }

  const h = Math.floor(diffMs / (1000 * 60 * 60));
  const m = Math.floor((diffMs % (1000 * 60 * 60)) / (1000 * 60));
  const s = Math.floor((diffMs % (1000 * 60)) / 1000);

  if (timerText) {
    timerText.textContent = `${h.toString().padStart(2, '0')}:${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
  }

  const remainEl = document.getElementById('ip-remain');
  if (remainEl) remainEl.textContent = (h > 0 ? h + ' sa ' : '') + m + ' dk';

  // Handle Notifications
  checkPrayerNotification(nextPrayer, nextTimeDate, diffMs);

  const activeIdx = order.indexOf(nextPrayer.id) - 1;
  const currentActiveId = activeIdx >= 0 ? order[activeIdx] : order[order.length - 1];

  // Günün saatine göre zemin tonu (sabah aydınlık kehribar → gece koyu)
  // v70.4: fotoğraf vakte + saate göre (güneşten 75 dk sonra öğle ışığı, akşamdan 50 dk sonra gece),
  // değişirken eski fotoğraf yavaşça kaybolur (ani atlama yok)
  const yeniFoto = hvVakitFotoSec(currentActiveId, now);
  if (document.body.dataset.tod !== currentActiveId || document.body.dataset.foto !== yeniFoto) {
    const eskiFoto = document.body.dataset.foto;
    if (eskiFoto && eskiFoto !== yeniFoto) hvFotoGecis(eskiFoto);
    document.body.dataset.tod = currentActiveId;
    document.body.dataset.foto = yeniFoto;
    try { applyStateSettings(); } catch (e) {}
  }
  hvKonumYansit();

  // Gökyüzündeki güneş/ay konumu (gerçek doğuş-batış saatine göre)
  updateSkyBody();

  const circle = document.getElementById('countdown-progress');
  if (circle) {
    const radius = circle.r.baseVal.value;
    const circumference = 2 * Math.PI * radius;
    circle.style.strokeDasharray = `${circumference} ${circumference}`;
    
    let prevTimeDate = new Date();
    const prevTimeStr = APP_STATE.prayerTimes[currentActiveId];
    if (prevTimeStr) {
      const [pHrs, pMins] = prevTimeStr.split(':').map(Number);
      prevTimeDate.setHours(pHrs, pMins, 0, 0);
      if (currentActiveId === 'Isha' && nextPrayer.id === 'Fajr') {
        prevTimeDate.setDate(prevTimeDate.getDate() - 1);
      }
    } else {
      prevTimeDate.setTime(nextTimeDate.getTime() - 4 * 3600 * 1000);
    }
    
    const totalWindowMs = nextTimeDate - prevTimeDate;
    const progressRatio = Math.max(0, Math.min(1, diffMs / totalWindowMs));
    circle.style.strokeDashoffset = circumference * progressRatio;
  }

  document.querySelectorAll('.prayer-card').forEach(c => {
    c.classList.remove('active');
    const badge = c.querySelector('.active-check-icon');
    if (badge) badge.remove();
  });

  // Aktif vurgu: sıradaki (geri sayılan) vakit — mockup ile uyumlu
  const activeCard = document.getElementById(`prayer-card-${nextPrayer.id}`);
  if (activeCard) {
    activeCard.classList.add('active');
  }
}

// Daily Verse
function loadDailyVerse() {
  if (typeof DAILY_VERSES !== 'undefined' && DAILY_VERSES.length) {
    const randomIndex = Math.floor(Math.random() * DAILY_VERSES.length);
    const v = DAILY_VERSES[randomIndex];

    const ar = document.getElementById('daily-verse-arabic');
    const tr = document.getElementById('daily-verse-turkish');
    const src = document.getElementById('daily-verse-source');

    if (ar) ar.textContent = v.arabic;
    if (tr) tr.textContent = `"${v.turkish}"`;
    if (src) src.textContent = `— ${v.surah} Sûresi, ${v.ayah}. Âyet`;
  }
}


// v72: kıble açısının yön adı — eskiden her yerde "Güneydoğu" yazıyordu (Van'da 191° = Güney-Güneybatı, New York'ta 58° = Kuzeydoğu)
function hvYonAdi(d) {
  const A = ['Kuzey', 'Kuzeydoğu', 'Doğu', 'Güneydoğu', 'Güney', 'Güneybatı', 'Batı', 'Kuzeybatı'];
  return A[Math.round((((Number(d) || 0) % 360) + 360) % 360 / 45) % 8];
}
window.hvYonAdi = hvYonAdi;

// Qibla Compass
function calculateQiblaBearing(lat, lng) {
  const kaabaLat = 21.4225 * Math.PI / 180;
  const kaabaLng = 39.8262 * Math.PI / 180;
  const userLat = lat * Math.PI / 180;
  const userLng = lng * Math.PI / 180;
  const dLng = kaabaLng - userLng;

  const y = Math.sin(dLng);
  const x = Math.cos(userLat) * Math.tan(kaabaLat) - Math.sin(userLat) * Math.cos(dLng);
  let bearing = Math.atan2(y, x) * 180 / Math.PI;
  if (bearing < 0) bearing += 360;
  return bearing;
}

function calculateGreatCircleDistance(lat1, lng1, lat2, lng2) {
  const R = 6371;
  const dLat = (lat2 - lat1) * Math.PI / 180;
  const dLng = (lng2 - lng1) * Math.PI / 180;
  const a = Math.sin(dLat / 2) ** 2 +
    Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) * Math.sin(dLng / 2) ** 2;
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(R * c);
}

let smoothHeading = null;
let lastVibrateTime = 0;
let isDraggingCompass = false;
let startTouchAngle = 0;
let startHeadingAngle = 0;

/* Yalnızca iOS'ta DeviceOrientationEvent.requestPermission vardır ve
   her uygulama açılışında BİR KULLANICI DOKUNUŞU ister. Android ve
   masaüstünde hiç izin gerekmez → onay ekranı gösterilmemeli. */
function hvPusulaIzinGerekli() {
  // v70.8: Yeni Chrome / Android WebView sürümleri de requestPermission eklediği için Android telefonlar
  // yanlışlıkla iPhone yoluna giriyor, izin soruyor ve telefonun pusulasına hiç bağlanmıyordu.
  // İzin penceresi yalnızca iPhone/iPad içindir.
  if (window.NamazDostuBridge || window.hvIsAndroid || /Android/i.test(navigator.userAgent || '')) return false;
  const ios = /iPhone|iPad|iPod/i.test(navigator.userAgent || '') || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  return ios && typeof DeviceOrientationEvent !== 'undefined' &&
         typeof DeviceOrientationEvent.requestPermission === 'function';
}
let hvPusulaBuOturumdaVerildi = false;

/* Kadran çizgileri: her 5° küçük, her 10° orta, her 30° rakamlı.
   Kadranın içine bir kez çizilir, kadranla birlikte döner. */
function hvKadranCiz() {
  const dial = document.getElementById('compass-dial');
  if (!dial || dial.dataset.cizildi === '1') return;
  let html = '<div class="cp-ticks">';
  for (let a = 0; a < 360; a += 5) {
    const buyuk = (a % 30 === 0);
    const orta = (!buyuk && a % 10 === 0);
    const sinif = buyuk ? 'cp-tick buyuk' : (orta ? 'cp-tick orta' : 'cp-tick');
    html += '<i class="' + sinif + '" style="transform:rotate(' + a + 'deg)"></i>';
  }
  for (let a = 0; a < 360; a += 30) {
    if (a % 90 === 0) continue;            // K/D/G/B harfleri zaten var
    html += '<span class="cp-num" style="transform:rotate(' + a + 'deg)">' +
            '<b style="transform:rotate(' + (-a) + 'deg)">' + a + '</b></span>';
  }
  html += '</div>';
  dial.insertAdjacentHTML('afterbegin', html);
  dial.dataset.cizildi = '1';
}

function initQiblaCompass() {
  hvKadranCiz();
  // v66.4: varsa pusulanın aldığı gerçek GPS konumu, yoksa seçili ilçe
  const { lat, lng } = APP_STATE.gpsKonum || APP_STATE.userLocation;
  APP_STATE.qiblaAngle = calculateQiblaBearing(lat, lng);
  const dist = calculateGreatCircleDistance(lat, lng, 21.4225, 39.8262);

  const degVal = document.getElementById('qibla-degree-val');
  const distVal = document.getElementById('kaaba-dist-val');
  const locVal = document.getElementById('qibla-user-loc');

  if (degVal) degVal.textContent = `${Math.round(APP_STATE.qiblaAngle)}° ${hvYonAdi(APP_STATE.qiblaAngle)}`;
  if (distVal) distVal.textContent = `${dist.toLocaleString('tr-TR')} km`;
  if (locVal) locVal.textContent = `${APP_STATE.currentCity}, ${APP_STATE.currentDistrict} ➔ Mekke-i Mükerreme`;

  setupCompassTouchEvents();

  // Başlat düğmesini JS ile de bağla (satır içi onclick tek başına yeterli olmayabilir)
  const baslatBtn = document.getElementById('enable-compass-btn');
  if (baslatBtn && !baslatBtn.dataset.hvBagli) {
    baslatBtn.dataset.hvBagli = '1';
    baslatBtn.addEventListener('click', requestQiblaPermissionFlow);
  }

  // Kayıtlı ince ayarı ekrana yansıt
  const ofs = hvKibleOfset();
  const ofsSl = document.getElementById('kible-ofset-slider');
  const ofsEt = document.getElementById('kible-ofset-val');
  if (ofsSl) ofsSl.value = ofs;
  if (ofsEt) ofsEt.textContent = (ofs > 0 ? '+' : '') + ofs.toFixed(0) + '°';

  const modal = document.getElementById('qibla-permission-modal');
  if (modal) modal.style.display = 'none';

  if (!hvPusulaIzinGerekli()) {
    // Android / masaüstü → izin yok, doğrudan başlat
    startCompassSensors(true);
  } else if (window.hvIosPusulaVar) {
    // v70: iPhone kabuğunda telefonun pusulası — izin penceresi yok
    startCompassSensors(true);
  } else if (hvPusulaBuOturumdaVerildi) {
    // iOS, bu açılışta izin zaten alındı
    startCompassSensors(true);
  } else {
    // iPhone: izin yalnızca kullanıcı dokunuşuyla alınabiliyor.
    // Sayfaya girer girmez onay penceresini aç ki tek dokunuşla bitsin.
    const btn = document.getElementById('enable-compass-btn');
    const st = document.getElementById('compass-status-msg');
    if (btn) { btn.innerHTML = '⚡ PUSULAYI BAŞLAT'; btn.classList.add('vurgu'); }
    if (st) st.innerHTML = '👆 <b>Pusulayı başlatmak için dokunun.</b>';
    hvPusulaUyariSeridi(true);
  }

  // Elde bir yön varsa onu koru — her girişte 0'a sıçratma (ibre "çift" görünüyordu)
  updateQiblaUI(smoothHeading === null ? 0 : smoothHeading);
}

/* Kıble sayfasından çıkınca sensörü bırak (pil + çakışma) */
function hvPusulaDurdur() {
  try { window.removeEventListener('deviceorientation', handleOrientationEvent, true); } catch (e) {}
  try { window.removeEventListener('deviceorientationabsolute', handleOrientationEvent, true); } catch (e) {}
  try { if (window.__hvNativePusula && window.NamazDostuBridge && typeof NamazDostuBridge.stopCompass === 'function') NamazDostuBridge.stopCompass(); } catch (e) {}
  try { if (window.__hvNativePusula && window.hvIosPusulaVar && window.webkit && window.webkit.messageHandlers && window.webkit.messageHandlers.compass) window.webkit.messageHandlers.compass.postMessage('stop'); } catch (e) {}
  window.__hvNativePusula = false;
}

/* v69.1 — ANDROID: telefonun kendi pusula sensörü (uygulama kabuğu, 1.3.3+).
   Android WebView çoğu telefonda yalnızca GÖRECELİ yön veriyordu (gerçek kuzeyi bilmiyor),
   bu yüzden kıble ibresi hiç oynamıyor ya da yanlış yönü gösteriyordu. Kabuk varsa yön
   doğrudan Android'in manyetik pusulasından gelir; manyetik → gerçek kuzey düzeltmesi burada yapılır. */
function hvNativePusulaBaslat() {
  try {
    if (window.NamazDostuBridge && typeof NamazDostuBridge.startCompass === 'function' && NamazDostuBridge.startCompass()) {
      window.__hvNativePusula = true;
      return true;
    }
    // v70 — iPhone kabuğu (1.9.2+): telefonun kendi pusulası, hareket izni istemez
    if (window.hvIosPusulaVar && window.webkit && window.webkit.messageHandlers && window.webkit.messageHandlers.compass) {
      window.webkit.messageHandlers.compass.postMessage('start');
      window.__hvNativePusula = true;
      return true;
    }
  } catch (e) {}
  return false;
}
let hvNativeKalibreUyarildi = false;
let hvPusulaKonumSon = 0;
window.hvNativeHeading = function (h, dogruluk, gercekKuzey) {
  if (!window.__hvNativePusula || APP_STATE.currentPage !== 'qibla') return;
  // v72.6: Android 1.6+ telefonun kendi sapma (GeomagneticField) hesabı için konumu dakikada bir iletir
  try {
    const uk = APP_STATE.gpsKonum || APP_STATE.userLocation;
    if (uk && isFinite(uk.lat) && isFinite(uk.lng) && Date.now() - hvPusulaKonumSon > 60000 &&
        window.NamazDostuBridge && typeof NamazDostuBridge.setKonum === 'function') {
      hvPusulaKonumSon = Date.now();
      NamazDostuBridge.setKonum(Number(uk.lat), Number(uk.lng));
    }
  } catch (e) {}
  // v70.9: telefonun pusulası veri gönderiyorsa tarayıcının yön sensörünü bırak — iki kaynak aynı anda
  // ibreyi farklı yönlere çekiyordu (izin penceresi açılınca 2,5 sn'lik yedek devreye giriyordu)
  if (!window.__hvNativeSon || Date.now() - window.__hvNativeSon > 3000) {
    try { window.removeEventListener('deviceorientation', handleOrientationEvent, true); } catch (e) {}
    try { window.removeEventListener('deviceorientationabsolute', handleOrientationEvent, true); } catch (e) {}
  }
  window.__hvNativeSon = Date.now();
  const n = Number(h);
  if (isNaN(n)) return;
  const u = APP_STATE.gpsKonum || APP_STATE.userLocation || {};
  // v72.6: 3. değer 1 ise telefon zaten GERÇEK kuzeyi verdi (iOS trueHeading / Android GeomagneticField) → sapma eklenmez
  const gercek = Number(gercekKuzey) === 1 ? ((n % 360) + 360) % 360 : (n + hvManyetikSapma(u.lat, u.lng) + 360) % 360;
  // v72: pusulanın hassasiyeti sürekli izlenir (0 güvenilmez · 1 zayıf · 2 orta · 3 iyi).
  // Eskiden yalnız "0" gelince bir kez uyarılıyordu; iPhone ±30-40° saparken "1" gönderiyordu ve kimse uyarılmıyordu.
  hvPusulaHassasiyet(Number(dogruluk));
  handleOrientationEvent({ webkitCompassHeading: gercek });
};
window.hvPusulaDurdur = hvPusulaDurdur;

let hvHassasSon = -1, hvHassasZayifBas = 0;
function hvPusulaHassasiyet(acc) {   // durum yazısı yön tarifine ayrıldığı için uyarı pusulanın altındaki ayrı kutuda durur
  if (isNaN(acc)) return;
  if (acc <= 1) {
    if (!hvHassasZayifBas) hvHassasZayifBas = Date.now();
    if (Date.now() - hvHassasZayifBas < 2500 || hvHassasSon === 1) return;   // kısa dalgalanmada uyarma
    hvHassasSon = 1; hvKibleHassasRozet('zayif');
  } else {
    hvHassasZayifBas = 0;
    const yeni = acc >= 3 ? 3 : 2;
    if (hvHassasSon === yeni) return;
    hvHassasSon = yeni; hvKibleHassasRozet(yeni === 3 ? 'iyi' : 'orta');
  }
}
function hvKibleHassasRozet(d) {
  const kutu = document.getElementById('compass-interactive-box'); if (!kutu) return;
  let r = document.getElementById('kible-hassas'); if (!r) { r = document.createElement('div'); r.id = 'kible-hassas'; kutu.after(r); }
  if (d) r.dataset.d = d; else d = r.dataset.d || 'orta';
  const ofs = hvKibleOfset();
  r.className = 'kible-hassas ' + d;
  r.innerHTML = '<div class="kh-ust"><i></i>Pusula hassasiyeti: <b>' + (d === 'iyi' ? 'İyi' : d === 'orta' ? 'Orta' : 'Zayıf') + '</b></div>' +
    (d === 'zayif' ? '<p>Yön birkaç derece hatalı olabilir. Telefonu havada <b>8 çizer gibi</b> 3-4 kez çevirin; metal eşyadan, mıknatıslı kılıftan ve hoparlörden uzak tutun.</p>' : '') +
    (ofs ? '<p class="kib-ofs-not">İnce ayar ' + (ofs > 0 ? '+' : '') + ofs.toFixed(0) + '° açık — <a href="#" onclick="hvKibleOfsetSifirla();return false;">sıfırla</a></p>' : '');
}

/* Düğmeye dokunuş = kullanıcı hareketi → iOS izni tam burada istenebilir.
   Eskiden burada sadece bir onay penceresi açılıyordu; o pencere fazladan
   bir adımdı ve Android'de hiç gerekmiyordu. */
/* Kendi onay penceremiz kaldırıldı; yerine sayfanın içinde tek bir uyarı
   şeridi var. Böylece kullanıcı yalnızca iPhone'un kendi izin penceresini
   görür (iki üst üste onay yerine tek onay). */
function hvPusulaUyariSeridi(goster) {
  let e = document.getElementById('kible-izin-serit');
  if (!goster) { if (e) e.remove(); return; }
  if (e) return;
  // Ekranın ortasında, kullanıcının önüne çıkan pencere olarak gösterilir —
  // sayfanın üstündeki bir şeridi yaşlı kullanıcılar fark etmiyordu.
  e = document.createElement('div');
  e.id = 'kible-izin-serit';
  e.className = 'kible-izin-katman';
  e.innerHTML =
    '<div class="kible-izin-bildirim" role="dialog" aria-modal="true">' +
      '<div class="kib-ikon">🕋</div>' +
      '<div class="kib-metin"><b>Kâbe yönü için izin gerekiyor</b>' +
      '<span>Pusulanın doğru çalışması için telefonunuzun yön sensörüne erişim izni vermeniz gerekiyor.</span></div>' +
      '<div class="kib-dugmeler">' +
        '<button class="kib-evet">✅ EVET, İZİN VER</button>' +
        '<button class="kib-hayir">Hayır</button>' +
      '</div>' +
    '</div>';
  document.body.appendChild(e);
  e.querySelector('.kib-evet').addEventListener('click', requestQiblaPermissionFlow);
  e.querySelector('.kib-hayir').addEventListener('click', () => {
    hvPusulaUyariSeridi(false);
    const st = document.getElementById('compass-status-msg');
    if (st) st.innerHTML = '👆 Pusulayı başlatmak için <b>⚡ PUSULAYI BAŞLAT</b> düğmesine dokunun.';
  });
  requestAnimationFrame(() => e.classList.add('acik'));
  // Pusulanın kendisine dokunmak da izni başlatsın
  const kutu = document.getElementById('compass-interactive-box');
  if (kutu && !kutu.dataset.izinBagli) {
    kutu.dataset.izinBagli = '1';
    kutu.addEventListener('click', () => {
      if (!hvPusulaBuOturumdaVerildi && hvPusulaIzinGerekli()) requestQiblaPermissionFlow();
    });
  }
}

function requestQiblaPermissionFlow(event) {
  if (event) event.preventDefault();
  try { localStorage.setItem('qibla_permission_granted', 'true'); } catch (e) {}
  const modal = document.getElementById('qibla-permission-modal');
  if (modal) modal.style.display = 'none';
  startCompassSensors(false);
}

function acceptQiblaPermissionFlow() {
  localStorage.setItem('qibla_permission_granted', 'true');
  closeQiblaPermissionModal();

  if (navigator.geolocation) {
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        // v66.4: kıble için GPS ayrı tutulur; seçili şehrin (vakitlerin) konumu EZİLMEZ
        APP_STATE.gpsKonum = { lat: pos.coords.latitude, lng: pos.coords.longitude };
        const degVal = document.getElementById('qibla-degree-val');
        const distVal = document.getElementById('kaaba-dist-val');
        APP_STATE.qiblaAngle = calculateQiblaBearing(pos.coords.latitude, pos.coords.longitude);
        const dist = calculateGreatCircleDistance(pos.coords.latitude, pos.coords.longitude, 21.4225, 39.8262);
        if (degVal) degVal.textContent = `${Math.round(APP_STATE.qiblaAngle)}° ${hvYonAdi(APP_STATE.qiblaAngle)}`;
        if (distVal) distVal.textContent = `${dist.toLocaleString('tr-TR')} km`;
        updateQiblaUI(0);
      },
      (err) => { console.warn('Geolocation error:', err); },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  }

  // Bu fonksiyon kullanıcının dokunuşuyla çalışır → iOS izni burada istenebilir
  startCompassSensors(false);
}

function closeQiblaPermissionModal() {
  const modal = document.getElementById('qibla-permission-modal');
  if (modal) modal.style.display = 'none';
}

function setupCompassTouchEvents() {
  const box = document.getElementById('compass-interactive-box');
  if (!box || box.dataset.touchBound) return;
  box.dataset.touchBound = "true";

  const getAngleFromCenter = (e) => {
    const rect = box.getBoundingClientRect();
    const centerX = rect.left + rect.width / 2;
    const centerY = rect.top + rect.height / 2;
    const clientX = e.touches ? e.touches[0].clientX : e.clientX;
    const clientY = e.touches ? e.touches[0].clientY : e.clientY;
    const rad = Math.atan2(clientY - centerY, clientX - centerX);
    return rad * (180 / Math.PI);
  };

  const handleStart = (e) => {
    // Only treat as drag if moving
    startTouchAngle = getAngleFromCenter(e);
    startHeadingAngle = smoothHeading || 0;
  };

  const handleMove = (e) => {
    isDraggingCompass = true;
    const currentAngle = getAngleFromCenter(e);
    const delta = currentAngle - startTouchAngle;
    const newHeading = (startHeadingAngle - delta + 360) % 360;
    smoothHeading = newHeading; hvPusulaHedef = newHeading;
    const slider = document.getElementById('manual-compass-slider');
    if (slider) slider.value = Math.round(newHeading);
    updateQiblaUI(newHeading);
  };

  const handleEnd = () => {
    setTimeout(() => { isDraggingCompass = false; }, 300);
  };

  box.addEventListener('touchstart', handleStart, { passive: true });
  box.addEventListener('touchmove', handleMove, { passive: true });
  box.addEventListener('touchend', handleEnd);
  box.addEventListener('mousedown', handleStart);
  window.addEventListener('mousemove', handleMove);
  window.addEventListener('mouseup', handleEnd);
}

/* (Bu iki fonksiyonun eski kopyası kaldırıldı — güncel tanımları yukarıda.
   Aynı isim iki kez tanımlanınca sonraki öncekini eziyordu ve pusula her
   girişte eski onay penceresini açıyordu.) */



function startCompassSensors(isAutoStart = false) {
  if (navigator.geolocation) {
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        // v66.4: kıble için GPS ayrı tutulur; seçili şehrin (vakitlerin) konumu EZİLMEZ
        APP_STATE.gpsKonum = { lat: pos.coords.latitude, lng: pos.coords.longitude };
        const degVal = document.getElementById('qibla-degree-val');
        const distVal = document.getElementById('kaaba-dist-val');
        APP_STATE.qiblaAngle = calculateQiblaBearing(pos.coords.latitude, pos.coords.longitude);
        const dist = calculateGreatCircleDistance(pos.coords.latitude, pos.coords.longitude, 21.4225, 39.8262);
        if (degVal) degVal.textContent = `${Math.round(APP_STATE.qiblaAngle)}° ${hvYonAdi(APP_STATE.qiblaAngle)}`;
        if (distVal) distVal.textContent = `${dist.toLocaleString('tr-TR')} km`;
        updateQiblaUI(0);
      },
      (err) => console.warn('Compass geo error:', err),
      { enableHighAccuracy: true, timeout: 5000 }
    );
  }

  const btn = document.getElementById('enable-compass-btn');
  const status = document.getElementById('compass-status-msg');

  // v70: kabukta telefonun kendi pusulası varsa önce o (iPhone'da hareket izni gerekmez)
  if (window.hvIosPusulaVar) {
    hvPusulaDurdur();
    if (hvNativePusulaBaslat()) {
      if (btn) { btn.innerHTML = "✅ CANLI SENSÖR AKTİF"; btn.classList.remove('vurgu'); }
      if (status) status.innerHTML = "✅ <b>Pusula sensörü aktif!</b> Telefonunuzu düz tutarak çevirin. İbre şaşarsa telefonu 8 çizer gibi çevirin.";
      return;
    }
  }
  if (hvPusulaIzinGerekli()) {
    if (isAutoStart && hvPusulaBuOturumdaVerildi) {
      hvPusulaDurdur();
      window.addEventListener('deviceorientation', handleOrientationEvent, true);
      if (btn) { btn.innerHTML = "✅ SENSÖR AKTİF (TELEFONU ÇEVİRİN)"; btn.classList.remove('vurgu'); }
      if (status) status.innerHTML = "✅ <b>Pusula sensörü aktif!</b> Telefonunuzu düz tutarak çevirin.";
    } else if (isAutoStart) {
      if (btn) { btn.innerHTML = "⚡ PUSULAYI BAŞLAT"; btn.classList.add('vurgu'); }
    } else {
      DeviceOrientationEvent.requestPermission()
      .then(permissionState => {
        if (permissionState === 'granted') {
          hvPusulaBuOturumdaVerildi = true;
          hvPusulaUyariSeridi(false);
          try { localStorage.setItem('qibla_permission_granted', 'true'); } catch (e) {}
          hvPusulaDurdur();
          window.addEventListener('deviceorientation', handleOrientationEvent, true);
          if (btn) { btn.innerHTML = "✅ SENSÖR AKTİF (TELEFONU ÇEVİRİN)"; btn.classList.remove('vurgu'); }
          if (status) status.innerHTML = "✅ <b>Pusula sensörü aktif!</b> Telefonunuzu düz tutarak çevirin.";
        } else {
          if (btn) btn.innerHTML = "⚡ PUSULAYI BAŞLAT";
          if (status) status.innerHTML = "⚠️ Yön sensörü izni verilmedi. Pusulayı kullanmak için düğmeye tekrar dokunup izin verin — ya da kıble açınızı kaydırıcıyla elle ayarlayın.";
        }
      })
      .catch(err => {
        // iOS izni yalnızca kullanıcı dokunuşu içinde ister; dokunuş dışında
        // çağrılırsa hata verir. Kayıtlı izni SİLME — sadece düğmeyi göster.
        console.info('Pusula izni dokunuş bekliyor:', err && err.message);
        if (btn) { btn.innerHTML = "⚡ PUSULAYI BAŞLAT"; btn.classList.add('vurgu'); }
        if (status) status.innerHTML = "👆 <b>Pusulayı başlatmak için düğmeye dokunun.</b>";
      });
    }
  } else {
    hvPusulaDurdur();
    if (hvNativePusulaBaslat()) {
      if (btn) btn.innerHTML = "✅ CANLI SENSÖR AKTİF";
      if (status) status.innerHTML = "✅ <b>Pusula sensörü aktif!</b> Telefonunuzu düz tutarak çevirin. İbre şaşarsa telefonu 8 çizer gibi çevirin.";
      // v70.3: telefonun pusulası 2,5 sn içinde veri göndermezse tarayıcı sensörüne de bağlan (yedek)
      window.__hvNativeSon = 0;
      setTimeout(() => {
        if (APP_STATE.currentPage === 'qibla' && !window.__hvNativeSon) {
          if ('ondeviceorientationabsolute' in window) window.addEventListener('deviceorientationabsolute', handleOrientationEvent, true);
          else if (window.DeviceOrientationEvent) window.addEventListener('deviceorientation', handleOrientationEvent, true);
        }
      }, 2500);
      return;
    }
    if ('ondeviceorientationabsolute' in window) {
      window.addEventListener('deviceorientationabsolute', handleOrientationEvent, true);
    } else if (window.DeviceOrientationEvent) {
      window.addEventListener('deviceorientation', handleOrientationEvent, true);
    }
    if (btn) btn.innerHTML = "✅ CANLI SENSÖR AKTİF";
    if (status) status.innerHTML = "✅ <b>Pusula sensörü aktif!</b> Telefonunuzu çevirin veya parmağınızla yönü ayarlayın.";
  }
}

function handleManualCompass(val) {
  const heading = parseFloat(val);
  smoothHeading = heading; hvPusulaHedef = heading;
  updateQiblaUI(heading);
}

/* Ekranın döndürülmüş olması sensör açısını kaydırır; telafi edilmezse
   telefon yatayken pusula 90° şaşar. */
function hvEkranAcisi() {
  try {
    if (screen.orientation && typeof screen.orientation.angle === 'number') return screen.orientation.angle;
    if (typeof window.orientation === 'number') return window.orientation;
  } catch (e) {}
  return 0;
}

/* Kıble açısı GERÇEK kuzeye göre hesaplanır, pusula ise MANYETİK kuzeyi
   gösterir. Aradaki fark (manyetik sapma) Türkiye'de yaklaşık 5-7° doğudur
   ve enlem-boylama göre değişir. Aşağıdaki yaklaşık model Türkiye ve
   çevresi için ±1° içinde kalır; dünya geneli için makul bir tahmindir.
   iOS'ta webkitCompassHeading zaten GERÇEK kuzeye göre gelir → düzeltme
   uygulanmaz. */
function hvManyetikSapma(lat, lng) {
  if (typeof lat !== 'number' || typeof lng !== 'number') return 0;
  // Türkiye ve yakın çevresi dışında bu yaklaşım geçerli değil → düzeltme yapma.
  // (Yurt dışında kullanıcı "Kıble İnce Ayarı" ile kendisi düzeltebilir.)
  if (lat < 34 || lat > 43.5 || lng < 25 || lng > 45.5) return 0;
  // İstanbul, Ankara, İzmir, Antalya, Trabzon, Erzurum, Diyarbakır ölçümlerine
  // göre uyarlandı; Türkiye genelinde sapma ~0.4° içinde kalıyor.
  const d = 6.0 + (lng - 32.0) * 0.112 + (lat - 39.0) * 0.268;
  return Math.max(-30, Math.min(30, d));
}

/* v65.5 — Android yön hesabı (alpha, beta, gamma'nın üçünden).
   Eskiden yön yalnızca alpha'dan alınıyordu (360 − alpha). Telefon dik ya da
   dike yakın tutulunca (beta ≈ 90°) sensör, dönüşü alpha ile gamma arasında
   paylaştırır ("gimbal kilidi"); alpha tek başına bazen ters yöne, bazen hiç
   gitmez — kullanıcı "sağa çeviriyorum sola gidiyor" diyordu.
   Çözüm: cihazın dönüş matrisinden iki yön vektörü alınır —
     • düz tutuşta ekranın üst kenarının baktığı yön,
     • dik tutuşta telefonun ARKA yüzünün baktığı yön (kamera yönü);
   ikisi eğime göre harmanlanır. Dönüş matrisi Euler açılarından bağımsız olduğu
   için dik tutuşta da yön, telefonla birebir aynı miktarda döner. */
function hvPusulaYon(alpha, beta, gamma, ekranAcisi) {
  const r = Math.PI / 180;
  const a = (Number(alpha) || 0) * r, b = (Number(beta) || 0) * r, g = (Number(gamma) || 0) * r;
  const cA = Math.cos(a), sA = Math.sin(a), cB = Math.cos(b), sB = Math.sin(b), cG = Math.cos(g), sG = Math.sin(g);
  // Dönüş matrisi R = Rz(alpha)·Rx(beta)·Ry(gamma); sütunlar = cihaz eksenlerinin dünya (Doğu, Kuzey, Yukarı) bileşenleri
  const xE = cA * cG - sA * sB * sG, xN = sA * cG + cA * sB * sG;          // cihazın sağ kenarı
  const yE = -sA * cB,               yN = cA * cB;                          // cihazın üst kenarı
  const zE = cA * sG + sA * sB * cG, zN = sA * sG - cA * sB * cG, zU = cB * cG; // ekranın baktığı yön
  // Ekran döndürülmüşse (yatay mod) "üst kenar" ekranın üstü olsun
  const t = ((Number(ekranAcisi) || 0) % 360) * r;
  const uE = Math.cos(t) * yE + Math.sin(t) * xE, uN = Math.cos(t) * yN + Math.sin(t) * xN;
  // Arka yüzün yönü = −z
  const bE = -zE, bN = -zN;
  // Eğim: ekran normali ile düşey arasındaki açı (0° = masada düz, 90° = dik)
  const egim = Math.acos(Math.max(-1, Math.min(1, Math.abs(zU)))) / r;
  let w = (egim - 45) / 30; w = Math.max(0, Math.min(1, w)); // 45° altı düz, 75° üstü dik, arası geçiş
  const uL = Math.hypot(uE, uN), bL = Math.hypot(bE, bN);
  let vE = 0, vN = 0;
  if (uL > 1e-6) { vE += (1 - w) * uE / uL; vN += (1 - w) * uN / uL; }
  if (bL > 1e-6) { vE += w * bE / bL;       vN += w * bN / bL; }
  if (Math.hypot(vE, vN) < 0.25) {
    // İki vektör birbirini götürdü (ekran kullanıcıdan öteye bakıyor gibi nadir tutuşlar): ağır basanı kullan
    if (w >= 0.5 && bL > 1e-6) { vE = bE; vN = bN; } else if (uL > 1e-6) { vE = uE; vN = uN; } else return null;
  }
  return ((Math.atan2(vE, vN) / r) % 360 + 360) % 360;
}
window.hvPusulaYon = hvPusulaYon;

function handleOrientationEvent(e) {
  if (isDraggingCompass) return; // parmakla ayar yapılırken sensör devreye girmesin
  // v70.9: telefonun kendi pusulası çalışıyorken tarayıcı olaylarını yok say (çift kaynak çakışması)
  if (e && e.type && window.__hvNativePusula && window.__hvNativeSon && Date.now() - window.__hvNativeSon < 1500) return;

  let compassHeading = null;
  let mutlak = false;

  if (e.webkitCompassHeading != null && !isNaN(e.webkitCompassHeading)) {
    // iOS: gerçek kuzeye göre, ekran yönü zaten telafi edilmiş
    compassHeading = e.webkitCompassHeading;
    mutlak = true;
  } else if (e.alpha != null && !isNaN(e.alpha)) {
    mutlak = (e.absolute === true || e.type === 'deviceorientationabsolute');
    // Android: üç açıdan eğime dayanıklı yön (v65.5); beta/gamma yoksa eski formül
    if (e.beta != null && e.gamma != null && !isNaN(e.beta) && !isNaN(e.gamma)) {
      compassHeading = hvPusulaYon(e.alpha, e.beta, e.gamma, hvEkranAcisi());
      if (compassHeading == null) compassHeading = (360 - e.alpha + hvEkranAcisi()) % 360;
    } else {
      compassHeading = (360 - e.alpha + hvEkranAcisi()) % 360;
    }
    if (mutlak) {
      // Manyetik → gerçek kuzey düzeltmesi
      const u = APP_STATE.userLocation || {};
      compassHeading = (compassHeading + hvManyetikSapma(u.lat, u.lng) + 360) % 360;
    }
  }

  if (compassHeading == null || isNaN(compassHeading)) return;
  compassHeading = ((compassHeading % 360) + 360) % 360;

  // Göreceli sensör gerçek kuzeyi bilmez → yön anlamsız olur.
  // Bu durumda ibreyi oynatmak yerine kullanıcıyı elle ayara yönlendir.
  if (!mutlak) {
    hvPusulaGuvenilmez();
    return;
  }
  hvPusulaGuvenilir();

  /* v73.3: yumuşatma artık ZAMANA göre (saniyede kaç veri geldiğinden bağımsız).
     Eskiden her veri geldiğinde son derecelerin yalnız %2,5–7'si kapatılıyordu. iPhone pusulası
     telefon durunca veri göndermediği için (1° filtresi) ibre hedefe hiç varamıyor, birkaç derece
     geride takılı kalıyordu → "geç geliyor / yanlış gösteriyor". Şimdi son ölçüm HEDEF olur,
     ibre ekran karesi başına hedefe doğru kayar ve veri gelmese de ~0,3 sn'de tam oturur. */
  if (hvPusulaHedef === null) {
    hvPusulaHedef = compassHeading;
  } else {
    let fark = compassHeading - hvPusulaHedef;
    if (fark > 180) fark -= 360;
    if (fark < -180) fark += 360;
    // 0,6° altındaki sensör kıpırtısı hedefi oynatmaz (titreme olmasın)
    if (Math.abs(fark) >= 0.6) hvPusulaHedef = ((compassHeading % 360) + 360) % 360;
  }
  if (smoothHeading === null) smoothHeading = hvPusulaHedef;
  hvPusulaDongu();
}

let hvPusulaHedef = null, hvPusulaKare = 0, hvPusulaZaman = 0;
function hvPusulaDongu() {
  if (hvPusulaKare) return;
  hvPusulaZaman = 0;
  const adim = (t) => {
    hvPusulaKare = 0;
    if (hvPusulaHedef === null || smoothHeading === null) return;
    const dt = hvPusulaZaman ? Math.min(0.1, (t - hvPusulaZaman) / 1000) : 0.016;
    hvPusulaZaman = t;
    let fark = hvPusulaHedef - smoothHeading;
    if (fark > 180) fark -= 360;
    if (fark < -180) fark += 360;
    const ad = Math.abs(fark);
    if (ad < 0.15) {
      smoothHeading = hvPusulaHedef;
    } else {
      const tau = ad > 20 ? 0.07 : 0.12;   // büyük dönüşte hızlı, küçük düzeltmede yumuşak
      smoothHeading += fark * (1 - Math.exp(-dt / tau));
    }
    smoothHeading = ((smoothHeading % 360) + 360) % 360;
    const slider = document.getElementById('manual-compass-slider');
    if (slider) slider.value = Math.round(smoothHeading);
    updateQiblaUI(smoothHeading);
    if (smoothHeading !== hvPusulaHedef && APP_STATE.currentPage === 'qibla') hvPusulaKare = requestAnimationFrame(adim);
  };
  hvPusulaKare = requestAnimationFrame(adim);
}

/* Sensör güvenilmezse bir kez uyar, ibreyi rastgele oynatma */
let hvPusulaUyarildi = false;
function hvPusulaGuvenilmez() {
  if (hvPusulaUyarildi) return;
  hvPusulaUyarildi = true;
  const st = document.getElementById('compass-status-msg');
  if (st) st.innerHTML = '⚠️ <b>Telefonunuz gerçek kuzeyi ölçemiyor.</b> ' +
    'Kıble açınız yukarıda yazıyor — pusulayı parmağınızla ya da kaydırıcıyla ' +
    'o dereceye getirin. (Telefonu 8 çizer gibi birkaç kez çevirmek pusula ' +
    'sensörünü kalibre edip sorunu çözebilir.)';
  const btn = document.getElementById('enable-compass-btn');
  if (btn) btn.innerHTML = '⚠️ SENSÖR GERÇEK KUZEYİ VERMİYOR';
}
function hvPusulaGuvenilir() {
  if (!hvPusulaUyarildi) return;
  hvPusulaUyarildi = false;
  const st = document.getElementById('compass-status-msg');
  if (st) st.innerHTML = '✅ <b>Pusula sensörü aktif!</b> Telefonunuzu düz tutarak çevirin.';
  const btn = document.getElementById('enable-compass-btn');
  if (btn) btn.innerHTML = '✅ CANLI SENSÖR AKTİF';
}

/* Kıble İnce Ayarı — kullanıcı kendi telefonuna göre birkaç derece
   kaydırıp kaydedebilir; değer cihazda kalır. */
function hvKibleOfset() {
  const v = parseFloat(localStorage.getItem('hv_kible_ofset') || '0');
  return isNaN(v) ? 0 : Math.max(-30, Math.min(30, v));
}
function hvKibleOfsetAyarla(v) {
  const n = Math.max(-30, Math.min(30, parseFloat(v) || 0));
  try { localStorage.setItem('hv_kible_ofset', String(n)); } catch (e) {}
  const et = document.getElementById('kible-ofset-val');
  if (et) et.textContent = (n > 0 ? '+' : '') + n.toFixed(0) + '°';
  try { if (document.getElementById('kible-hassas')) hvKibleHassasRozet(); } catch (e) {}
  updateQiblaUI(smoothHeading === null ? 0 : smoothHeading);
}
function hvKibleOfsetSifirla() {
  const sl = document.getElementById('kible-ofset-slider');
  if (sl) sl.value = 0;
  hvKibleOfsetAyarla(0);
}
window.hvKibleOfsetAyarla = hvKibleOfsetAyarla;
window.hvKibleOfsetSifirla = hvKibleOfsetSifirla;

function updateQiblaUI(heading) {
  const dial = document.getElementById('compass-dial');
  const needle = document.getElementById('compass-needle');
  const headVal = document.getElementById('compass-heading-val');

  heading = ((Number(heading) % 360) + 360) % 360;
  if (headVal) headVal.textContent = `${Math.round(heading)}°`;

  /* Kadran SABİT durur — dönen tek şey altın ibredir.
     Böylece kırmızı K harfi her zaman tepede, "HEDEF KÂBE" simgesinin
     tam altında kalır; kullanıcı telefonu çevirip ibreyi oraya getirir. */
  if (dial) {
    dial.style.transform = 'none';
  }

  // Rotate gold needle to point relative to fixed 12 o'clock Kâbe target
  // Needle points straight UP (0°) into 🕋 Kâbe target when heading == qiblaAngle
  const hedefAci = APP_STATE.qiblaAngle + hvKibleOfset();
  let relativeNeedleAngle = hedefAci - heading;

  if (needle) {
    // v65.3: ibre açısını sürekli tut (359°→1° geçişinde tam tur "çiftleme" olmasın)
    // ve çizimi kareye bağla (sensör saniyede 50 kez gelse de ekran 60 fps'de tek çizim)
    const onceki = (typeof window._hvIbreAci === 'number') ? window._hvIbreAci : relativeNeedleAngle;
    let d = ((relativeNeedleAngle - onceki) % 360 + 540) % 360 - 180;
    window._hvIbreAci = onceki + d;
    if (!window._hvIbreKare) {
      window._hvIbreKare = requestAnimationFrame(() => {
        window._hvIbreKare = null;
        needle.style.transform = `translate(-50%, -50%) rotate(${window._hvIbreAci.toFixed(1)}deg)`;
      });
    }
  }

  updateQiblaDirectionPill(hedefAci, heading);
}

function updateQiblaDirectionPill(qiblaAngle, heading) {
  const guidePill = document.getElementById('qibla-direction-pill');
  const statusMsg = document.getElementById('compass-status-msg');

  let diff = (qiblaAngle - heading + 360) % 360;
  if (diff > 180) diff -= 360;

  const absDiff = Math.abs(Math.round(diff));

  // Eskiden 5° ve altı doğrudan "tam kıble" sayılıyordu; bu yüzden
  // 5-4-3-2-1 dereceleri hiç görünmüyordu. Artık yalnızca 1° ve altı
  // "tam", 2-5° arası "az kaldı" olarak gösterilir.
  // İbre ve kadran halkası tam Kâbe'ye oturduğunda ışıldasın
  const tamMi = (absDiff === 0);
  const needleEl = document.getElementById('compass-needle');
  if (needleEl) needleEl.classList.toggle('kible-tam', tamMi);
  const ringEl = document.querySelector('.compass-dial-ring');
  if (ringEl) ringEl.classList.toggle('kible-tam', tamMi);

  if (absDiff === 0) {
    if (guidePill) {
      guidePill.className = 'qibla-pill aligned';
      guidePill.innerHTML = `✨ 🕋 TAM KIBLE YÖNÜNDESİNİZ! ✨`;
    }
    if (statusMsg && !isDraggingCompass) {
      statusMsg.innerHTML = `🎯 <b>HARİKA!</b> Altın ibre şu an tam <b>HEDEF KÂBE</b> simgesiyle çakıştı.`;
      statusMsg.style.color = "#5ce3c7";
    }

    const now = Date.now();
    if (now - lastVibrateTime > 1500 && navigator.vibrate) {
      navigator.vibrate([150, 80, 150]);
      lastVibrateTime = now;
    }
  } else if (absDiff <= 5) {
    // Son birkaç derece — yön okunu koru ama "çok az kaldı" hissi ver
    if (guidePill) {
      guidePill.className = 'qibla-pill yaklasti';
      guidePill.innerHTML = (diff > 0 ? '➡️' : '⬅️') + ` Çok az kaldı — ${absDiff}°`;
    }
    if (statusMsg && !isDraggingCompass) {
      statusMsg.innerHTML = `🔸 <b>Çok az kaldı!</b> ${absDiff}° daha ${diff > 0 ? 'sağa' : 'sola'} dönün.`;
      statusMsg.style.color = "";
    }
    const now = Date.now();
    if (now - lastVibrateTime > 900 && navigator.vibrate) {
      navigator.vibrate(25);
      lastVibrateTime = now;
    }
  } else if (diff > 0) {
    if (guidePill) {
      guidePill.className = 'qibla-pill turn-right';
      guidePill.innerHTML = `➡️ Sağa Dön (${absDiff}°)`;
    }
  } else {
    if (guidePill) {
      guidePill.className = 'qibla-pill turn-left';
      guidePill.innerHTML = `⬅️ Sola Dön (${absDiff}°)`;
    }
  }
}


// Quran Section Engine - Full 114 Surahs
function initQuranSection() {
  const searchInput = document.getElementById('surah-search-input');
  if (searchInput) {
    searchInput.addEventListener('input', (e) => {
      filterSurahList(e.target.value);
    });
  }

  // Load all 114 Surahs list
  APP_STATE.surahList = typeof ALL_114_SURAHS !== 'undefined' ? ALL_114_SURAHS : [];
  renderSurahListItems(APP_STATE.surahList);

  document.getElementById('font-decrease')?.addEventListener('click', () => adjustQuranFontSize(-2));
  document.getElementById('font-increase')?.addEventListener('click', () => adjustQuranFontSize(2));

  document.getElementById('back-to-surahs')?.addEventListener('click', () => {
    document.getElementById('surah-list-view').style.display = 'block';
    document.getElementById('surah-detail-view').style.display = 'none';
    renderQuranTools();

    // Pause audio when returning to list
    const audioPlayer = document.getElementById('surah-audio-player');
    if (audioPlayer) {
      audioPlayer.pause();
      audioPlayer.currentTime = 0;
    }
  });
}

function renderSurahListItems(list) {
  const container = document.getElementById('surah-list-wrap');
  if (!container) return;

  container.innerHTML = '';
  list.forEach(s => {
    const id = s.id || s.number;
    const nameTr = s.name || '';
    const nameAr = s.name_original || s.name_arabic || '';
    const verseCnt = s.verse_count || s.verses_count || '';
    const place = s.revelation_place || 'Mekke';

    const card = document.createElement('div');
    card.className = 'surah-card';
    card.onclick = () => loadSurahDetail(id, s);
    card.innerHTML = `
      <div class="surah-badge-num">${id}</div>
      <div class="surah-info-col">
        <div class="surah-title-tr">${nameTr} Sûresi</div>
        <div class="surah-sub-info">${verseCnt} Âyet • ${place}</div>
      </div>
      <div class="surah-title-ar">${nameAr}</div>
    `;
    container.appendChild(card);
  });
}

function filterSurahList(query) {
  const q = query.toLowerCase().trim();
  if (!q) {
    renderSurahListItems(APP_STATE.surahList);
    return;
  }
  const filtered = APP_STATE.surahList.filter(s => {
    const name = (s.name || '').toLowerCase();
    const idStr = String(s.id || s.number);
    return name.includes(q) || idStr === q;
  });
  renderSurahListItems(filtered);
}

// Load Full Verses of Any Surah (Al Quran Cloud API + Açık Kuran API + Fallbacks)
// Sure fazileti (eski "Önemli Sureler" içeriği artık burada gösteriliyor)
function hvSureFazileti(id) {
  try {
    if (typeof ONEMLI_SURELER === 'undefined') return '';
    const s = ONEMLI_SURELER.find(x => Number(x.id) === Number(id));
    if (!s || !s.fazilet) return '';
    return '<div class="sure-fazilet"><span class="sh-label">⭐ Fazileti</span>' + s.fazilet + '</div>';
  } catch (e) { return ''; }
}
window.hvSureFazileti = hvSureFazileti;

async function loadSurahDetail(id, localSurahObj) {
  document.getElementById('surah-list-view').style.display = 'none';
  document.getElementById('surah-detail-view').style.display = 'block';

  // Setup Audio Player
  const audioPlayer = document.getElementById('surah-audio-player');
  const qariSelect = document.getElementById('qari-select');
  if (audioPlayer && qariSelect) {
    const paddedId = String(id).padStart(3, '0');
    
    const setAudioSource = () => {
      const option = qariSelect.options[qariSelect.selectedIndex];
      const server = option.getAttribute('data-server');
      const qari = option.getAttribute('data-path') || option.value;
      const taban = option.getAttribute('data-taban');   // v72.5: yeni hocalar tam adresle
      audioPlayer.src = taban ? `${taban}${paddedId}.mp3` : `https://${server}.mp3quran.net/${qari}/${paddedId}.mp3`;
      audioPlayer.load();
    };

    setAudioSource();

    qariSelect.onchange = () => {
      const wasPlaying = !audioPlayer.paused;
      const currentTime = audioPlayer.currentTime;
      setAudioSource();
      
      if (wasPlaying) {
        audioPlayer.oncanplay = () => {
          audioPlayer.currentTime = currentTime;
          audioPlayer.play();
          audioPlayer.oncanplay = null;
        };
      }
    };
  }

  const headerCard = document.getElementById('surah-header-card');
  const ayahWrap = document.getElementById('ayah-list-wrap');

  if (headerCard && localSurahObj) {
    const aciklama = (typeof SURE_ACIKLAMA !== 'undefined' && SURE_ACIKLAMA[id]) ? SURE_ACIKLAMA[id] : '';
    headerCard.innerHTML = `
      <div class="detail-ar-name">${localSurahObj.name_original || ''}</div>
      <div class="detail-tr-name">${localSurahObj.name} Sûresi</div>
      <div class="detail-meta">${localSurahObj.verse_count} Ayet • ${localSurahObj.revelation_place}</div>
      ${aciklama ? `<div class="sure-hakkinda"><span class="sh-label">📘 Sure Hakkında</span>${aciklama}</div>` : ''}
      ${hvSureFazileti(id)}
    `;
  }

  if (ayahWrap) ayahWrap.innerHTML = '<div style="text-align:center; padding: 40px; color: var(--text-sub);">Ayetler yükleniyor...</div>';

  // Son okunan sure kaydı
  const prevLast = hvGetLastRead();
  // v68.6.2: kullanıcı "Buraya kadar" ile işaretlediyse sûre açmak kaldığı yeri SİLMEZ
  if (!prevLast || (prevLast.surah !== id && !prevLast.elle && !(prevLast.ayah > 1))) hvSetLastRead(id, localSurahObj ? localSurahObj.name : ('Sure ' + id), 1);

  // 1) Çevrimdışı önbellek (IndexedDB) — varsa ağa hiç çıkmadan göster
  let verses = null;
  let fromCache = false;
  try {
    const cached = await hvIdbGet('surah_' + id);
    if (cached && Array.isArray(cached) && cached.length) { verses = cached; fromCache = true; }
  } catch (e) { /* IDB yoksa sessizce geç */ }

  // 2) Ağdan indir (önbellek yoksa)
  if (!verses) verses = await fetchSurahVerses(id);
  if (verses && !fromCache) hvIdbSet('surah_' + id, verses).catch(() => {});

  renderSurahVerses(id, verses, ayahWrap);
}

// Ağdan sure ayetlerini çeker (önce Al Quran Cloud, sonra Açık Kuran)
async function fetchSurahVerses(id) {
  let verses = null;

  // Türkçe meal uygulamanın içinden (Diyanet meal.js); Arapça + okunuş ağdan
  let yerelMeal = false;
  try { yerelMeal = await hvMealHazir(); } catch (e) {}

  try {
    const res = await fetch(`https://api.alquran.cloud/v1/surah/${id}/editions/quran-uthmani,tr.transliteration${yerelMeal ? '' : ',tr.diyanet'}`);
    const json = await res.json();

    if (json && json.data && json.data.length >= 2) {
      const arAyahs = json.data[0].ayahs;
      const okAyahs = json.data[1].ayahs;
      const trAyahs = (!yerelMeal && json.data[2]) ? json.data[2].ayahs : null;

      verses = arAyahs.map((a, idx) => ({
        verse_number: a.numberInSurah,
        verse: a.text,
        okunusu: okAyahs[idx] ? okAyahs[idx].text : '',
        translation: yerelMeal ? hvMeal(id, a.numberInSurah)
                               : (trAyahs && trAyahs[idx] ? trAyahs[idx].text : '')
      }));
    }
  } catch (e) {
    console.warn('Al Quran Cloud API failed, trying Açık Kuran API:', e);
  }

  // Backup API: Açık Kuran API
  if (!verses) {
    try {
      const res = await fetch(`https://api.acikkuran.com/surah/${id}`);
      const json = await res.json();
      if (json.data && json.data.verses) {
        verses = json.data.verses.map(v => ({
          verse_number: v.verse_number,
          verse: v.verse,
          okunusu: v.transliteration?.text || '',
          translation: v.translation?.text || ''
        }));
      }
    } catch (e) {
      console.warn('Açık Kuran API failed:', e);
    }
  }
  return verses;
}

// Ayet kartlarını basar (yer imi + son okunan butonlarıyla)
function renderSurahVerses(id, verses, ayahWrap) {
  if (!ayahWrap) return;
  if (verses && verses.length > 0) {
    ayahWrap.innerHTML = '';

    // Bismillah header for all surahs except Fatiha (1) and Tevbe (9)
    if (id !== 1 && id !== 9) {
      const bism = document.createElement('div');
      bism.className = 'bismillah-header';
      bism.textContent = "بِسْمِ اللَّهِ الرَّحْمَنِ الرَّحِيمِ";
      ayahWrap.appendChild(bism);
    }

    const marks = hvGetBookmarks();
    const lastRead = hvGetLastRead();
    verses.forEach(v => {
      const key = id + ':' + v.verse_number;
      const isMarked = !!marks[key];
      const isLast = lastRead && lastRead.surah === id && lastRead.ayah === v.verse_number;
      const card = document.createElement('div');
      card.className = 'ayah-card' + (isMarked ? ' ayah-marked' : '');
      card.id = 'ayah-' + v.verse_number;
      card.innerHTML = `
        <div class="ayah-ar-text">${v.verse}</div>
        ${v.okunusu ? `<div class="ayah-okunusu-text">🗣️ <b>Okunuşu:</b> ${window.hvSadeOkunus ? window.hvSadeOkunus(v.okunusu) : v.okunusu}</div>` : ''}
        <div class="ayah-tr-text"><span class="verse-num-badge">${v.verse_number}</span>📖 <b>Anlamı:</b> ${v.translation}</div>
        <div class="ayah-actions">
          <button class="ayah-act-btn ${isMarked ? 'on' : ''}" data-act="mark" onclick="hvToggleBookmark(${id}, ${v.verse_number}, this)">${isMarked ? '⭐ Kaydedildi' : '☆ Yer İmi'}</button>
          <button class="ayah-act-btn ${isLast ? 'on' : ''}" data-act="last" onclick="hvMarkLastRead(${id}, ${v.verse_number}, this)">${isLast ? '📍 Kaldığım Yer' : '📍 Buraya Kadar'}</button>
          <button class="ayah-act-btn" onclick="hvShareAyah(${id}, ${v.verse_number})">📤</button>
        </div>
      `;
      ayahWrap.appendChild(card);
    });
  } else {
    ayahWrap.innerHTML = `
      <div style="text-align:center; padding: 40px; color: var(--text-sub);">
        <p>İnternet bağlantısı yok.</p>
        <p style="font-size:.8rem;margin-top:6px;">Kur'an henüz telefona kaydedilmemiş. İnternete bağlıyken uygulamayı yarım dakika açık tutman yeterli; Kur'an ve meâli kendiliğinden kaydedilir, sonra internetsiz de okunur.</p>
        <button class="gold-primary-btn" style="margin-top: 12px;" onclick="retryLoadSurah(${id})">Tekrar Deneyin</button>
      </div>
    `;
  }
}

/* ────────────────────────────────────────────────────────────
   ÇEVRİMDIŞI KUR'AN — IndexedDB önbelleği, yer imleri, son okunan
   ──────────────────────────────────────────────────────────── */
const HV_IDB_NAME = 'huzurvakti';
const HV_IDB_STORE = 'kv';
function hvIdbOpen() {
  return new Promise((resolve, reject) => {
    if (!('indexedDB' in window)) return reject(new Error('IndexedDB yok'));
    const req = indexedDB.open(HV_IDB_NAME, 1);
    req.onupgradeneeded = () => { req.result.createObjectStore(HV_IDB_STORE); };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}
async function hvIdbGet(key) {
  const db = await hvIdbOpen();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(HV_IDB_STORE, 'readonly');
    const rq = tx.objectStore(HV_IDB_STORE).get(key);
    rq.onsuccess = () => resolve(rq.result);
    rq.onerror = () => reject(rq.error);
  });
}
async function hvIdbSet(key, value) {
  const db = await hvIdbOpen();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(HV_IDB_STORE, 'readwrite');
    tx.objectStore(HV_IDB_STORE).put(value, key);
    tx.oncomplete = () => resolve(true);
    tx.onerror = () => reject(tx.error);
  });
}
async function hvIdbKeys() {
  const db = await hvIdbOpen();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(HV_IDB_STORE, 'readonly');
    const rq = tx.objectStore(HV_IDB_STORE).getAllKeys();
    rq.onsuccess = () => resolve(rq.result || []);
    rq.onerror = () => reject(rq.error);
  });
}
async function hvIdbClear() {
  const db = await hvIdbOpen();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(HV_IDB_STORE, 'readwrite');
    tx.objectStore(HV_IDB_STORE).clear();
    tx.oncomplete = () => resolve(true);
    tx.onerror = () => reject(tx.error);
  });
}
window.hvIdbGet = hvIdbGet; window.hvIdbSet = hvIdbSet; window.hvIdbKeys = hvIdbKeys; window.hvIdbClear = hvIdbClear;

// İndirilmiş sure sayısı
async function hvOfflineSurahCount() {
  try { return (await hvIdbKeys()).filter(k => String(k).startsWith('surah_')).length; } catch (e) { return 0; }
}

// Tüm Kur'an'ı indir (114 sure) — ilerleme göstergeli
let _hvDownloading = false;
async function hvDownloadWholeQuran() {
  if (_hvDownloading) return;
  _hvDownloading = true;
  const bar = document.getElementById('qdl-bar');
  const txt = document.getElementById('qdl-text');
  const btn = document.getElementById('qdl-btn');
  if (btn) btn.disabled = true;
  let done = 0, failed = 0;
  let existing = [];
  try { existing = (await hvIdbKeys()).map(String); } catch (e) {}
  for (let i = 1; i <= 114; i++) {
    if (existing.includes('surah_' + i)) { done++; }
    else {
      const v = await fetchSurahVerses(i);
      if (v && v.length) { try { await hvIdbSet('surah_' + i, v); done++; } catch (e) { failed++; } }
      else failed++;
    }
    const pct = Math.round((i / 114) * 100);
    if (bar) bar.style.width = pct + '%';
    if (txt) txt.textContent = `İndiriliyor… ${i}/114 sure (${pct}%)`;
  }
  _hvDownloading = false;
  if (btn) btn.disabled = false;
  try { if (typeof window.renderQuranTools === 'function') setTimeout(window.renderQuranTools, 50); } catch (e) {}
  if (txt) txt.textContent = failed ? `${done}/114 sure indirildi, ${failed} sure alınamadı. Tekrar deneyin.` : '✅ Kur\'an-ı Kerim tamamen çevrimdışı kullanılabilir (114/114).';
  showToastNotification('📖 Çevrimdışı Kur\'an', failed ? `${done} sure indirildi, ${failed} eksik.` : 'Tüm sureler cihazınıza kaydedildi.');
  renderQuranTools();
}
window.hvDownloadWholeQuran = hvDownloadWholeQuran;

// Yer imleri: { "2:255": {surah:2, ayah:255, name:"Bakara", ts:...} }
function hvGetBookmarks() {
  try { return JSON.parse(localStorage.getItem('hv_bookmarks') || '{}'); } catch (e) { return {}; }
}
function hvSurahName(id) {
  const list = (typeof ALL_114_SURAHS !== 'undefined') ? ALL_114_SURAHS : (APP_STATE.surahList || []);
  const s = list.find(x => (x.id || x.number) === id);
  return s ? s.name : ('Sure ' + id);
}
function hvToggleBookmark(surah, ayah, btn) {
  const marks = hvGetBookmarks();
  const key = surah + ':' + ayah;
  if (marks[key]) { delete marks[key]; }
  else { marks[key] = { surah, ayah, name: hvSurahName(surah), ts: Date.now() }; }
  localStorage.setItem('hv_bookmarks', JSON.stringify(marks));
  const on = !!marks[key];
  if (btn) { btn.classList.toggle('on', on); btn.textContent = on ? '⭐ Kaydedildi' : '☆ Yer İmi'; }
  const card = document.getElementById('ayah-' + ayah);
  if (card) card.classList.toggle('ayah-marked', on);
  showToastNotification(on ? '⭐ Yer imi eklendi' : 'Yer imi kaldırıldı', `${hvSurahName(surah)} ${ayah}. ayet`);
}
window.hvToggleBookmark = hvToggleBookmark;

/* v71.6: Mushaf sırası ve İniş sırası için kaldığın yer AYRI tutulur (sûre listesinde hangi sıra seçiliyse o) */
function hvSiraNuzul() { try { return localStorage.getItem('hv_sure_sira') === 'nuzul'; } catch (e) { return false; } }
function hvLrAnahtar(mod) { return (mod ? mod === 'nuzul' : hvSiraNuzul()) ? 'hv_last_read_nuzul' : 'hv_last_read'; }
function hvGetLastRead(mod) {
  try { return JSON.parse(localStorage.getItem(hvLrAnahtar(mod)) || 'null'); } catch (e) { return null; }
}
function hvSetLastRead(surah, name, ayah, elle) {
  localStorage.setItem(hvLrAnahtar(), JSON.stringify({ surah, name: name || hvSurahName(surah), ayah: ayah || 1, ts: Date.now(), elle: !!elle }));
}
window.hvGetLastRead = hvGetLastRead;

/* v72: Diyanet'in cuma hutbeleri — e-Devlet'teki resmî liste (giriş gerekmez; PDF, Word ve ses) */
const HV_HUTBE_URL = 'https://www.turkiye.gov.tr/diyanet-isleri-cuma-ve-bayram-hutbeleri';
function hvHutbeAc() {
  try { const w = window.open(HV_HUTBE_URL, '_blank'); if (!w) location.href = HV_HUTBE_URL; } catch (e) { location.href = HV_HUTBE_URL; }
}
window.hvHutbeAc = hvHutbeAc;
function hvMarkLastRead(surah, ayah, btn) {
  hvSetLastRead(surah, hvSurahName(surah), ayah, true);
  document.querySelectorAll('.ayah-act-btn[data-act="last"]').forEach(b => { b.classList.remove('on'); b.textContent = '📍 Buraya Kadar'; });
  if (btn) { btn.classList.add('on'); btn.textContent = '📍 Kaldığım Yer'; }
  showToastNotification('📍 Kaldığın yer kaydedildi' + (hvSiraNuzul() ? ' · İniş sırası' : ''), `${hvSurahName(surah)} ${ayah}. ayet`);
}
window.hvMarkLastRead = hvMarkLastRead;

function hvShareAyah(surah, ayah) {
  const card = document.getElementById('ayah-' + ayah);
  const tr = card ? (card.querySelector('.ayah-tr-text')?.textContent || '').replace(/^\s*\d+\s*📖\s*Anlamı:\s*/, '').trim() : '';
  const ar = card ? (card.querySelector('.ayah-ar-text')?.textContent || '').trim() : '';
  const text = `${hvSurahName(surah)} Sûresi, ${ayah}. Âyet\n\n"${tr}"`;
  if (typeof hvOpenShareCard === 'function') {
    hvOpenShareCard({
      badge: '📖 Ayet-i Kerime',
      arabic: ar,
      text: tr,
      source: `${hvSurahName(surah)} Sûresi, ${ayah}. âyet`,
      fallbackText: text
    });
  }
  else if (typeof hvShareText === 'function') hvShareText(text);
  else if (navigator.share) navigator.share({ text }).catch(() => {});
}
window.hvShareAyah = hvShareAyah;

// Belirli sure + ayete git
function openSurahAt(surahId, ayah) {
  navigateTo('quran');
  retryLoadSurah(surahId);
  const listView = document.getElementById('surah-list-view');
  const detailView = document.getElementById('surah-detail-view');
  if (listView) listView.style.display = 'none';
  if (detailView) detailView.style.display = 'block';
  let tries = 0;
  const tick = setInterval(() => {
    const el = document.getElementById('ayah-' + ayah);
    tries++;
    if (el) {
      clearInterval(tick);
      el.scrollIntoView({ behavior: 'smooth', block: 'center' });
      el.classList.add('ayah-flash');
      setTimeout(() => el.classList.remove('ayah-flash'), 2200);
    } else if (tries > 60) clearInterval(tick);
  }, 150);
}
window.openSurahAt = openSurahAt;

// Kuran listesi üstündeki araç kartı (kaldığın yer, yer imleri, çevrimdışı indirme)
async function renderQuranTools() {
  const box = document.getElementById('quran-tools');
  if (!box) return;
  const last = hvGetLastRead();
  const marks = Object.values(hvGetBookmarks()).sort((a, b) => b.ts - a.ts);
  const count = await hvOfflineSurahCount();
  const pct = Math.round((count / 114) * 100);
  const marksHtml = marks.length
    ? `<div class="qt-marks">${marks.slice(0, 12).map(m => `<button class="qt-chip" onclick="openSurahAt(${m.surah}, ${m.ayah})">⭐ ${m.name} ${m.ayah}</button>`).join('')}${marks.length > 12 ? `<span class="qt-more">+${marks.length - 12}</span>` : ''}</div>`
    : `<div class="qt-empty">Henüz yer imi yok. Ayet kartındaki ☆ ile ekleyin.</div>`;
  box.innerHTML = `
    <div class="qt-card">
      <div class="qt-row">
        <div class="qt-title">📍 Kaldığın Yer</div>
        ${last ? `<button class="qt-go" onclick="openSurahAt(${last.surah}, ${last.ayah})">${last.name} ${last.ayah}. ayet →</button>` : `<span class="qt-empty">Henüz okuma yok</span>`}
      </div>
      <div class="qt-row qt-col">
        <div class="qt-title">⭐ Yer İmleri <span class="qt-count">${marks.length}</span></div>
        ${marksHtml}
      </div>
      <div class="qt-row qt-col">
        <div class="qt-title">📥 Çevrimdışı Kur'an <span class="qt-count">${count}/114</span></div>
        <div class="qdl-track"><div id="qdl-bar" class="qdl-bar" style="width:${pct}%"></div></div>
        <div id="qdl-text" class="qdl-text">${count === 114 ? '✅ Tüm sureler cihazınızda — internetsiz okuyabilirsiniz.' : (count ? `${count} sure indirildi. Kalanını indirmek için dokunun.` : 'İnternet varken tüm Kur\'an\'ı indirin, sonra internetsiz okuyun.')}</div>
        <div class="backup-row">
          <button id="qdl-btn" class="gold-primary-btn" onclick="hvDownloadWholeQuran()" ${count === 114 ? 'disabled' : ''}>${count === 114 ? '✅ İndirildi' : '📥 Tüm Kur\'an\'ı İndir'}</button>
          ${count ? `<button class="gold-outline-btn" onclick="hvClearQuranCache()">🗑️ Önbelleği Sil</button>` : ''}
        </div>
      </div>
    </div>`;
}
window.renderQuranTools = renderQuranTools;
async function hvClearQuranCache() {
  try { await hvIdbClear(); showToastNotification('🗑️ Önbellek silindi', 'Çevrimdışı Kur\'an verisi kaldırıldı.'); } catch (e) {}
  renderQuranTools();
}
window.hvClearQuranCache = hvClearQuranCache;

// Retry butonu düzeltmesi: sure nesnesini HTML'e gömmek yerine id ile listeden bulur
function retryLoadSurah(id) {
  let s = null;
  if (typeof ALL_114_SURAHS !== 'undefined') {
    s = ALL_114_SURAHS.find(x => (x.id || x.number) === id) || null;
  }
  if (!s && APP_STATE.surahList) {
    s = APP_STATE.surahList.find(x => (x.id || x.number) === id) || null;
  }
  loadSurahDetail(id, s);
}
window.retryLoadSurah = retryLoadSurah;
window.loadSurahDetail = loadSurahDetail;

function adjustQuranFontSize(delta) {
  APP_STATE.fontSize = Math.max(14, Math.min(36, APP_STATE.fontSize + delta));
  document.documentElement.style.setProperty('--quran-font-size', APP_STATE.fontSize + 'px');

  const valText = document.getElementById('font-size-val');
  if (valText) valText.textContent = APP_STATE.fontSize + 'px';

  const slider = document.getElementById('font-size-slider');
  if (slider) slider.value = APP_STATE.fontSize;

  saveSettings();
}

// Prayer Guide Section
function initPrayerGuideSection() {
  const pillBar = document.getElementById('prayer-pill-bar');
  if (!pillBar || typeof PRAYER_GUIDE_DATA === 'undefined') return;

  pillBar.innerHTML = '';
  const keys = Object.keys(PRAYER_GUIDE_DATA);

  keys.forEach((key, idx) => {
    const item = PRAYER_GUIDE_DATA[key];
    const btn = document.createElement('button');
    btn.className = `prayer-pill-btn ${idx === 0 ? 'active' : ''}`;
    btn.textContent = item.name;
    btn.onclick = () => {
      document.querySelectorAll('.prayer-pill-btn').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      renderPrayerGuideDetails(key);
    };
    pillBar.appendChild(btn);
  });

  renderPrayerGuideDetails(keys[0]);
}

let currentGuideKey = 'sabah';
let currentGuidePartIdx = 0;
let currentGuideViewMode = 'steps';

function switchGuideViewMode(mode) {
  currentGuideViewMode = mode;

  document.querySelectorAll('.guide-switch-btn').forEach(btn => btn.classList.remove('active'));
  const activeBtn = document.getElementById(`guide-tab-${mode}`);
  if (activeBtn) activeBtn.classList.add('active');

  const stepsWrap = document.getElementById('prayer-steps-wrap');
  const duasWrap = document.getElementById('duas-wrap');

  if (mode === 'steps') {
    if (stepsWrap) stepsWrap.style.display = 'block';
    if (duasWrap) duasWrap.style.display = 'none';
  } else if (mode === 'duas') {
    if (stepsWrap) stepsWrap.style.display = 'none';
    if (duasWrap) duasWrap.style.display = 'block';
  } else {
    if (stepsWrap) stepsWrap.style.display = 'block';
    if (duasWrap) duasWrap.style.display = 'block';
  }
}

function switchPrayerPart(key, partIdx) {
  renderPrayerGuideDetails(key, partIdx);
}

function renderPrayerGuideDetails(key, partIdx = 0) {
  const guide = PRAYER_GUIDE_DATA[key];
  if (!guide) return;

  currentGuideKey = key;
  currentGuidePartIdx = partIdx;

  const summaryBox = document.getElementById('rakat-summary-box');
  if (summaryBox) {
    let tagsHtml = guide.parts.map((p, i) => {
      const typeCls = p.type === 'farz' ? 'farz' : p.type === 'vitir' ? 'vitir' : 'sunnet';
      const isSelected = i === partIdx ? 'active-part-btn' : '';
      return `<button class="tag-badge-btn ${typeCls} ${isSelected}" onclick="switchPrayerPart('${key}', ${i})">👉 ${p.description}</button>`;
    }).join('');

    summaryBox.innerHTML = `
      <div class="summary-heading">🕌 ${guide.name} — Toplam ${guide.totalRakat} Rekât</div>
      <div class="rakat-sub-hint">👇 Detaylı kılınışını görmek istediğiniz bölüme tıklayın:</div>
      <div class="rakat-tags-row">${tagsHtml}</div>
    `;
  }

  const activePart = guide.parts[partIdx] || guide.parts[0];
  const stepsWrap = document.getElementById('prayer-steps-wrap');
  if (stepsWrap) {
    const stepsToRender = (activePart && activePart.steps) ? activePart.steps : (guide.steps || []);
    const partTitle = activePart ? activePart.description : guide.name;

    stepsWrap.innerHTML = `
      <div class="active-part-header-banner">
        <span class="banner-badge">📍 Nasıl Kılınır?</span>
        <h3>${partTitle} Kılınış Adımları</h3>
      </div>
      ${stepsToRender.map(s => `
        <div class="step-card">
          <div class="step-circle-num">${s.step}</div>
          <div class="step-body">
            <h4>${s.title}</h4>
            <p>${s.description}</p>
            ${s.arabicText ? `
              <div class="step-dua-block">
                <div class="step-dua-ar">${s.arabicText}</div>
                ${s.okunusuText ? `<div class="step-dua-okunusu">🗣️ <b>Okunuşu:</b> ${s.okunusuText}</div>` : ''}
                ${s.turkishMeaning ? `<div class="step-dua-tr">📖 <b>Anlamı:</b> ${s.turkishMeaning}</div>` : ''}
              </div>
            ` : ''}
          </div>
        </div>
      `).join('')}
    `;
  }

  const duasWrap = document.getElementById('duas-wrap');
  if (duasWrap && typeof PRAYER_DUAS !== 'undefined') {
    let listKeys = ['subhaneke', 'fatiha', 'ettehiyyatu', 'allahummeSalli', 'allahummeBarik', 'rabbenaDuasi'];
    if (key === 'yatsi' || (activePart && activePart.type === 'vitir')) listKeys.push('kunut');

    let duasHtml = listKeys.map(k => {
      const d = PRAYER_DUAS[k];
      if (!d) return '';
      return `
        <div class="dua-full-card">
          <div class="dua-card-title">${d.title}</div>
          <div class="dua-ar-text">${d.arabic}</div>
          ${d.okunusu ? `<div class="dua-okunusu-text">🗣️ <b>Okunuşu:</b> ${d.okunusu}</div>` : ''}
          <div class="dua-tr-text">📖 <b>Anlamı:</b> ${d.turkish}</div>
        </div>
      `;
    }).join('');

    duasWrap.innerHTML = `
      <div class="section-divider-block">
        <div class="divider-line"></div>
        <div class="section-sub-title">📿 Namazda Okunan Temel Dualar ve Sureler</div>
        <div class="divider-line"></div>
      </div>
      ${duasHtml}
    `;
  }

  switchGuideViewMode(currentGuideViewMode);
}

// Settings Controls
function setupSettingsListeners() {
  document.getElementById('city-select')?.addEventListener('change', (e) => {
    const cityName = e.target.value;
    APP_STATE.currentCity = cityName;

    populateDistrictOptions(cityName);

    const firstDistrict = document.getElementById('district-select')?.value || 'Merkez';
    APP_STATE.currentDistrict = firstDistrict;

    const coords = getSelectedCoordinates(cityName, firstDistrict);
    if (coords) {
      APP_STATE.userLocation = coords;
      fetchPrayerTimes(coords.lat, coords.lng);
      if (APP_STATE.currentPage === 'qibla') initQiblaCompass();
    }

    updateLocationHeaderLabel();
    saveSettings();
  });

  document.getElementById('district-select')?.addEventListener('change', (e) => {
    const distName = e.target.value;
    APP_STATE.currentDistrict = distName;

    const coords = getSelectedCoordinates(APP_STATE.currentCity, distName);
    if (coords) {
      APP_STATE.userLocation = coords;
      fetchPrayerTimes(coords.lat, coords.lng);
      if (APP_STATE.currentPage === 'qibla') initQiblaCompass();
    }

    updateLocationHeaderLabel();
    saveSettings();
  });

  // Vakit ince ayarı (dk) — her vakte ayrı düzeltme
  document.querySelectorAll('.offset-input').forEach(inp => {
    inp.addEventListener('change', (e) => {
      let v = parseInt(e.target.value, 10);
      if (isNaN(v)) v = 0;
      v = Math.max(-15, Math.min(15, v));
      e.target.value = v;
      APP_STATE.timeOffsets = APP_STATE.timeOffsets || {};
      APP_STATE.timeOffsets[e.target.dataset.k] = v;
      saveSettings();
      reapplyTimeOffsets();
    });
  });
  document.getElementById('offset-reset-btn')?.addEventListener('click', () => {
    APP_STATE.timeOffsets = {};
    saveSettings();
    applyStateSettings();
    reapplyTimeOffsets();
    showToastNotification('🕰️ Vakit Ayarı', 'Varsayılan (Diyanet) değerlere dönüldü.');
  });

  document.getElementById('tema-modu')?.addEventListener('change', (e) => {
    APP_STATE.temaModu = e.target.value;
    applyStateSettings(); saveSettings();
  });
  document.getElementById('light-toggle')?.addEventListener('change', (e) => {
    APP_STATE.lightTheme = e.target.checked;
    applyStateSettings(); saveSettings();
  });
  document.getElementById('big-text-toggle')?.addEventListener('change', (e) => {
    APP_STATE.bigText = e.target.checked;
    applyStateSettings(); saveSettings();
  });
  document.getElementById('theme-toggle')?.addEventListener('change', (e) => {
    APP_STATE.greenTheme = e.target.checked;
    applyStateSettings();
    saveSettings();
    showToastNotification(APP_STATE.greenTheme ? '🌿 Yeşil Tema (Lüks Gece)' : '🟤 Bakır Tema', 'Tema değiştirildi.');
  });

  document.getElementById('font-size-slider')?.addEventListener('input', (e) => {
    const size = parseInt(e.target.value);
    APP_STATE.fontSize = size;
    applyStateSettings();
    saveSettings();
  });

  document.getElementById('notify-toggle')?.addEventListener('change', (e) => {
    APP_STATE.notifyEnabled = e.target.checked;
    saveSettings();
    if (APP_STATE.notifyEnabled) {
      if (window.webkit && window.webkit.messageHandlers && window.webkit.messageHandlers['push-permission-request']) {
        window.webkit.messageHandlers['push-permission-request'].postMessage('');
      } else if (typeof Notification !== 'undefined' && Notification.permission !== 'granted') {
        Notification.requestPermission();
      }
    }
    // Arka plan bildirimlerini yeniden kur (kapalıysa temizler)
    setTimeout(() => scheduleNativePrayerNotifications(), 400);
  });

  document.getElementById('notify-time')?.addEventListener('change', (e) => {
    APP_STATE.notifyOffset = parseInt(e.target.value);
    saveSettings();
    scheduleNativePrayerNotifications();
    showToastNotification('⏰ Bildirim zamanı güncellendi',
      APP_STATE.notifyOffset === 0 ? 'Tam vaktinde bildirim gelecek.' : `${APP_STATE.notifyOffset} dakika kala bildirim gelecek.`);
  });

  document.getElementById('notify-sound')?.addEventListener('change', (e) => {
    APP_STATE.notifySound = e.target.value;
    saveSettings();
    // Ses tercihi değişince telefondaki bildirimleri yeni sesle yeniden kur
    setTimeout(scheduleNativePrayerNotifications, 300);
  });

  document.getElementById('notify-both')?.addEventListener('change', (e) => {
    APP_STATE.notifyBoth = e.target.checked;
    saveSettings();
    setTimeout(scheduleNativePrayerNotifications, 300);
    showToastNotification(
      e.target.checked ? '🔔 Çift bildirim açık' : '🔔 Tek bildirim',
      e.target.checked ? 'Hem önceden hatırlatma hem vakit girince ezan gelecek.' : 'Sadece seçtiğin zamanda bildirim gelecek.'
    );
  });

  document.getElementById('notify-kandil')?.addEventListener('change', (e) => {
    APP_STATE.notifyKandil = e.target.checked;
    saveSettings();
    setTimeout(scheduleNativePrayerNotifications, 300);
    showToastNotification(
      e.target.checked ? '🕯️ Kandil hatırlatması açık' : '🕯️ Kandil hatırlatması kapalı',
      e.target.checked ? 'Kandil, bayram ve arefe günlerinde sabah bildirim gelecek.' : ''
    );
  });

  document.getElementById('notify-kuranhafta')?.addEventListener('change', (e) => {
    APP_STATE.notifyKuranHafta = e.target.checked;
    saveSettings();
    setTimeout(scheduleNativePrayerNotifications, 300);
    showToastNotification(
      e.target.checked ? "📖 Haftalık Kur'an özeti açık" : "📖 Haftalık Kur'an özeti kapalı",
      e.target.checked ? "Pazar akşamı 20:00'de, o hafta okuduğun/dinlediğin sayfa sayısı gelecek." : ''
    );
  });

  document.getElementById('notify-cuma')?.addEventListener('change', (e) => {
    APP_STATE.notifyCuma = e.target.checked;
    saveSettings();
    setTimeout(scheduleNativePrayerNotifications, 300);
    showToastNotification(
      e.target.checked ? '🕌 Cuma hatırlatması açık' : '🕌 Cuma hatırlatması kapalı',
      e.target.checked ? 'Cuma sabahı 09:00\'da hatırlatma gelecek.' : ''
    );
  });

  // v65.6: Sabah Günün Âyeti bildirimi
  document.getElementById('notify-ayet')?.addEventListener('change', (e) => {
    APP_STATE.notifyAyet = e.target.checked;
    saveSettings();
    setTimeout(scheduleNativePrayerNotifications, 300);
    const saat = String(parseInt(APP_STATE.notifyAyetSaat, 10) || 8).padStart(2, '0') + ':00';
    showToastNotification(
      e.target.checked ? '📖 Günün Âyeti bildirimi açık' : '📖 Günün Âyeti bildirimi kapalı',
      e.target.checked ? `Her sabah ${saat}'de günün âyeti gelecek.` : ''
    );
  });
  // v66.4 — Sabah ezanı alarmı
  document.getElementById('sabah-alarm-toggle')?.addEventListener('change', (e) => {
    APP_STATE.sabahAlarm = e.target.checked;
    if (!hvSaatGecerli(APP_STATE.sabahAlarmSaat)) APP_STATE.sabahAlarmSaat = '06:30';
    saveSettings();
    if (APP_STATE.sabahAlarm) {
      if (window.webkit && window.webkit.messageHandlers && window.webkit.messageHandlers['push-permission-request']) {
        window.webkit.messageHandlers['push-permission-request'].postMessage('');
      } else if (typeof Notification !== 'undefined' && Notification.permission !== 'granted') {
        try { Notification.requestPermission(); } catch (err) {}
      }
    }
    hvSabahAlarmBilgiYaz();
    setTimeout(scheduleNativePrayerNotifications, 400);
    if (APP_STATE.sabahAlarm) {
      const g = hvSabahAlarmGunu(new Date(new Date().setHours(0, 0, 0, 0)));
      showToastNotification('⏰ Sabah Ezanı', `Her sabah ${g ? g.alarm : APP_STATE.sabahAlarmSaat}'de ${hvSessizAlarmKullan() && APP_STATE.sabahAlarmSes !== 'ezan' ? 'alarm çalacak' : 'ezan okunacak'}.`);
    } else {
      showToastNotification('⏰ Sabah Ezanı', 'Sabah ezanı alarmı kapatıldı.');
    }
  });
  // v74.1 — sessizde de çalsın + alarm sesi (yalnız yeni iOS/Android uygulamasında görünür)
  document.getElementById('sabah-sessiz-toggle')?.addEventListener('change', (e) => {
    APP_STATE.sabahSessiz = e.target.checked; saveSettings(); hvSessizAlarmUI();
    if (APP_STATE.sabahAlarm) setTimeout(scheduleNativePrayerNotifications, 300);
    showToastNotification('⏰ Sabah alarmı', e.target.checked ? 'Telefon sessizdeyken de çalacak.' : 'Normal bildirim olarak gelecek (sessizde çalmaz).');
  });
  document.getElementById('sabah-alarm-ses')?.addEventListener('change', (e) => {
    APP_STATE.sabahAlarmSes = HV_ALARM_SESLERI[e.target.value] ? e.target.value : 'zil'; saveSettings();
    try { if (_hvZilSes) { _hvZilSes.pause(); _hvZilSes = null; } window.hvSabahZilDinle(); } catch (err) {}   // seçince kısaca çalsın
    if (APP_STATE.sabahAlarm) setTimeout(scheduleNativePrayerNotifications, 300);
  });
  document.getElementById('sabah-alarm-saat')?.addEventListener('change', (e) => {
    const v = hvSaatGecerli(e.target.value);
    if (!v) { e.target.value = hvSaatGecerli(APP_STATE.sabahAlarmSaat) || '06:30'; return; }
    APP_STATE.sabahAlarmSaat = v;
    saveSettings();
    hvSabahAlarmBilgiYaz();
    if (APP_STATE.sabahAlarm) {
      setTimeout(scheduleNativePrayerNotifications, 300);
      const g = hvSabahAlarmGunu(new Date(new Date().setHours(0, 0, 0, 0)));
      showToastNotification('⏰ Sabah Ezanı', `Alarm saati: ${g ? g.alarm : v}`);
    }
  });

  document.getElementById('notify-ayet-saat')?.addEventListener('change', (e) => {
    APP_STATE.notifyAyetSaat = parseInt(e.target.value, 10) || 8;
    saveSettings();
    setTimeout(scheduleNativePrayerNotifications, 300);
    showToastNotification('📖 Günün Âyeti saati', `Her gün ${String(APP_STATE.notifyAyetSaat).padStart(2, '0')}:00'de gelecek.`);
  });

  const syncQari = (e) => {
    APP_STATE.qari = e.target.value;
    // Hafız ayarı: Kuran Oku (mushaf) ve Kuran Dinle aynı seçimi kullanır.
    // (v66.4: Dua & Sure Öğren'in ayrı hocası var → hv_ogren_qari)
    try {
      if (typeof HV_DINLE_QARILER !== 'undefined' && HV_DINLE_QARILER.some(q => q.id === e.target.value)) {
        localStorage.setItem('hv_dinle_qari', e.target.value);
      }
    } catch (err) {}
    applyStateSettings();
    saveSettings();
    const surahQariSelect = document.getElementById('qari-select');
    if (surahQariSelect && typeof surahQariSelect.onchange === 'function') {
      surahQariSelect.onchange({ target: surahQariSelect });
    }
  };

  document.getElementById('settings-qari-select')?.addEventListener('change', syncQari);
  document.getElementById('settings-ogren-qari-select')?.addEventListener('change', (e) => {
    try { localStorage.setItem('hv_ogren_qari', e.target.value); } catch (err) {}
    showToastNotification('🎙️ Dua & Sure Öğren', 'Hoca: ' + (e.target.options[e.target.selectedIndex] || {}).text);
  });
  document.getElementById('qari-select')?.addEventListener('change', syncQari);

  document.getElementById('auto-gps-btn')?.addEventListener('click', requestGPSLocation);
}

function requestGPSLocation() {
  const statusMsg = document.getElementById('location-status-msg');
  if (statusMsg) {
    statusMsg.textContent = "📡 GPS Konumunuz taranıyor...";
    statusMsg.style.color = "var(--gold-light)";
  }

  if (!navigator.geolocation) {
    if (statusMsg) statusMsg.textContent = "❌ Tarayıcınız GPS desteği vermiyor.";
    return;
  }

  navigator.geolocation.getCurrentPosition(
    (pos) => {
      let lat = pos.coords.latitude;
      let lng = pos.coords.longitude;
      APP_STATE.gpsKonum = { lat, lng };   // kıble için gerçek konum

      if (typeof TURKEY_LOCATIONS !== 'undefined') {
        // v66.4: yalnızca listedeki gerçek ilçelerle eşleştir (listede olmayan "Merkez" seçilmesin)
        const en = hvEnYakinIlce(lat, lng);
        if (en) {
          APP_STATE.currentCity = en.il;
          APP_STATE.currentDistrict = en.ilce;
          // 60 km içindeyse vakitler o ilçenin Diyanet tablosundan gelsin diye
          // konum ilçenin kendi koordinatına oturtulur (şehir listesinden seçmekle aynı).
          if (en.km <= 60) { lat = en.lat; lng = en.lng; }
        }

        const cSelect = document.getElementById('city-select');
        if (cSelect) cSelect.value = APP_STATE.currentCity;
        populateDistrictOptions(APP_STATE.currentCity);

        const dSelect = document.getElementById('district-select');
        if (dSelect) dSelect.value = APP_STATE.currentDistrict;
      }
      APP_STATE.userLocation = { lat, lng };

      updateLocationHeaderLabel();
      fetchPrayerTimes(lat, lng);
      if (APP_STATE.currentPage === 'qibla') initQiblaCompass();

      if (statusMsg) {
        statusMsg.textContent = `✅ GPS Konumu Alındı: ${APP_STATE.currentCity}, ${APP_STATE.currentDistrict}`;
        statusMsg.style.color = "#4cd964";
      }
      saveSettings();
    },
    (err) => {
      console.warn('GPS location permission denied:', err);
      if (statusMsg) {
        statusMsg.textContent = "⚠️ GPS izni alınamadı. Şehir listenizden manuel seçebilirsiniz.";
      }
    },
    { enableHighAccuracy: true, timeout: 12000 }
  );
}

// --- NOTIFICATION LOGIC ---
let notifiedPrayers = JSON.parse(localStorage.getItem('namaz_vakti_notified') || '{}');
let activeAudioObj = null;

function checkPrayerNotification(nextPrayer, nextTimeDate, diffMs) {
  if (!APP_STATE.notifyEnabled) return;

  const targetMs = APP_STATE.notifyOffset * 60 * 1000;
  const dateStr = nextTimeDate.toISOString().split('T')[0];
  const prayerKey = `${dateStr}_${nextPrayer.id}_${APP_STATE.notifyOffset}`;

  // 1.5 seconds window to trigger (to catch it reliably during the 1-second interval)
  if (diffMs <= targetMs && diffMs > targetMs - 1500 && !notifiedPrayers[prayerKey]) {
    notifiedPrayers[prayerKey] = true;
    localStorage.setItem('namaz_vakti_notified', JSON.stringify(notifiedPrayers));
    triggerNotification(nextPrayer, APP_STATE.notifyOffset);
  }
}

function triggerNotification(prayer, offset) {
  const title = "Namaz Dostu — Namaz Hatırlatıcısı";
  const msg = offset === 0 
    ? `${prayer.name} vakti girdi!`
    : `${prayer.name} vaktine ${offset} dakika kaldı.`;

  // 1. Browser API Notification
  if (Notification.permission === 'granted') {
    try {
      new Notification(title, { body: msg, icon: 'icon.png' });
    } catch (e) { console.warn("Notification error:", e); }
  }

  // 2. Play Sound
  if (APP_STATE.notifySound === 'beep') {
    playNotifyAudio(['zil.mp3', 'https://assets.mixkit.co/active_storage/sfx/2869/2869-preview.mp3']);
  } else if (APP_STATE.notifySound === 'ezan') {
    // Vakit bazlı "Ezan sesi açık" tercihine saygı duy
    if (getPrayerAdhan(prayer.id)) playAdhan();
  }
}

// Gerçek ezan sesi (birkaç kaynak; biri çalmazsa diğerine geçer)
// v70: seçilebilir ezan sesleri (2-4: Wikimedia Commons, CC0 / CC BY-SA)
const HV_EZAN_DOSYA = { 1: 'ezan.mp3', 2: 'ses/ezan2.mp3', 3: 'ses/ezan3.mp3', 4: 'ses/ezan4.mp3' };
function hvEzanBildirimSesi() {
  const n = Number(APP_STATE.ezanSesi) || 1;
  if (n === 1 || (window.hvIsAndroid && !window.hvAndroidEzanSesleri)) return 'ezan';   // Android 1.5.3'ten önce tek ezan kanalı vardı
  return 'ezan' + n;
}
window.hvEzanBildirimSesi = hvEzanBildirimSesi;
window.hvEzanSesiSec = function (v) {
  APP_STATE.ezanSesi = Number(v) || 1;
  saveSettings();
  setTimeout(() => { try { scheduleNativePrayerNotifications(); } catch (e) {} }, 300);
  try { if (activeAudioObj) { activeAudioObj.pause(); } } catch (e) {}
  playAdhan();
};
window.hvCanliSec = function (ac) {
  APP_STATE.canliSayac = !!ac;
  saveSettings();
  try { window.webkit.messageHandlers.canli.postMessage(!!ac); } catch (e) {}
};
const ADHAN_URLS = [
  'ezan.mp3',   // uygulamanın kendi ezanı (v64.8) — dış siteye bağımlı değil
  'https://www.islamcan.com/audio/adhan/azan1.mp3',
  'https://www.islamcan.com/audio/adhan/azan2.mp3',
  'https://download.tvquran.com/download/mp3quran/adhan/mishary_rashid.mp3',
  'https://server8.mp3quran.net/afs/001.mp3'
];
function playNotifyAudio(urls, i) {
  i = i || 0;
  if (i >= urls.length) return;
  if (activeAudioObj) { try { activeAudioObj.pause(); activeAudioObj.currentTime = 0; } catch (e) {} }
  activeAudioObj = new Audio(urls[i]);
  activeAudioObj.onerror = () => playNotifyAudio(urls, i + 1);
  activeAudioObj.play().catch(err => {
    console.warn('Audio play blocked/failed, trying next:', err);
    playNotifyAudio(urls, i + 1);
  });
}
function playAdhan() {
  const sec = HV_EZAN_DOSYA[Number(APP_STATE.ezanSesi) || 1] || 'ezan.mp3';
  playNotifyAudio([sec].concat(ADHAN_URLS.filter(u => u !== sec)), 0);
}
window.playAdhan = playAdhan;

// Ayarlardaki "Ezanı Test Et" butonu
function testAdhanSound() {
  const btn = document.getElementById('test-adhan-btn');
  if (btn) { btn.textContent = '🔊 Ezan çalıyor... (durdurmak için tekrar dokun)'; }
  if (activeAudioObj && !activeAudioObj.paused) {
    try { activeAudioObj.pause(); activeAudioObj.currentTime = 0; } catch (e) {}
    if (btn) btn.textContent = '🔊 Ezanı Test Et';
    return;
  }
  playAdhan();
  if (activeAudioObj) {
    activeAudioObj.onended = () => { if (btn) btn.textContent = '🔊 Ezanı Test Et'; };
  }
}
window.testAdhanSound = testAdhanSound;

// Notification Flow
window.acceptNotificationPermissionFlow = function() {
  const notifyModal = document.getElementById('notify-permission-modal');
  if (notifyModal) notifyModal.style.display = 'none';
  
  APP_STATE.notifyEnabled = true;
  saveSettings();
  applyStateSettings();
  
  if (window.webkit && window.webkit.messageHandlers && window.webkit.messageHandlers['push-permission-request']) {
    window.webkit.messageHandlers['push-permission-request'].postMessage('');
  } else if (typeof Notification !== 'undefined' && Notification.permission !== 'granted') {
    Notification.requestPermission();
  }
  // İzin verildikten kısa süre sonra arka plan bildirimlerini kur
  setTimeout(() => { try { scheduleNativePrayerNotifications(); } catch (e) {} }, 1200);
};


/* ═════════════ v70.8 · KIBLE: PUSULA VERİSİ GELMEZSE AÇIKLAMA + GÜNEŞLE KIBLE ═════════════
   Bazı Android telefonlarda manyetik pusula sensörü yok ya da veri göndermiyor → ibre hiç dönmez.
   4 sn içinde geçerli (gerçek kuzeye göre) yön gelmezse kullanıcıya nedenini ve sensörsüz yolu gösterir. */
(function () {
  let giris = 0, webSon = 0, webGoreceli = 0, gosterildi = false;
  const kaydet = (e) => {
    if (APP_STATE.currentPage !== 'qibla') return;
    if (e && e.alpha != null && !isNaN(e.alpha)) {
      if (e.absolute === true || e.type === 'deviceorientationabsolute' || e.webkitCompassHeading != null) webSon = Date.now();
      else webGoreceli = Date.now();
    }
  };
  window.addEventListener('deviceorientationabsolute', kaydet, { passive: true });
  window.addEventListener('deviceorientation', kaydet, { passive: true });

  // Güneşin yatay açısı (kuzeyden saat yönünde) ve yüksekliği — NOAA yaklaşık formülü
  function gunesKonumu(lat, lng, t) {
    const r = Math.PI / 180, d = t / 86400000 + 2440587.5 - 2451545.0;
    const g = (357.529 + 0.98560028 * d) * r, q = 280.459 + 0.98564736 * d;
    const L = (q + 1.915 * Math.sin(g) + 0.020 * Math.sin(2 * g)) * r, e = (23.439 - 0.00000036 * d) * r;
    const ra = Math.atan2(Math.cos(e) * Math.sin(L), Math.cos(L)), dec = Math.asin(Math.sin(e) * Math.sin(L));
    const gmst = (18.697374558 + 24.06570982441908 * d) % 24;
    const H = ((gmst * 15 + lng) * r) - ra, la = lat * r;
    const alt = Math.asin(Math.sin(la) * Math.sin(dec) + Math.cos(la) * Math.cos(dec) * Math.cos(H));
    const az = Math.atan2(-Math.sin(H), Math.tan(dec) * Math.cos(la) - Math.sin(la) * Math.cos(H));
    return { az: (az / r + 360) % 360, alt: alt / r };
  }
  const yonAdi = (a) => ['kuzey', 'kuzeydoğu', 'doğu', 'güneydoğu', 'güney', 'güneybatı', 'batı', 'kuzeybatı'][Math.round(a / 45) % 8];

  function panel() {
    let p = document.getElementById('kible-sensor-yok');
    if (!p) {
      const ref = document.getElementById('compass-status-msg'); if (!ref) return null;
      p = document.createElement('div'); p.id = 'kible-sensor-yok'; p.className = 'kible-sensor-yok';
      ref.parentNode.insertBefore(p, ref);
    }
    return p;
  }
  function goster() {
    const p = panel(); if (!p) return;
    const u = APP_STATE.gpsKonum || APP_STATE.userLocation || {};
    const kible = Math.round(APP_STATE.qiblaAngle || calculateQiblaBearing(u.lat, u.lng));
    const g = gunesKonumu(u.lat, u.lng, Date.now());
    let gunesYazi;
    if (g.alt > 3) {
      let fark = Math.round(((kible - g.az + 540) % 360) - 180);
      const taraf = fark >= 0 ? 'sağına' : 'soluna';
      gunesYazi = `☀️ <b>Güneşle bul:</b> Yüzünü güneşe dön. Kıble, güneşin <b>${Math.abs(fark)}° ${taraf}</b> düşüyor` +
        (Math.abs(fark) <= 15 ? ' (neredeyse tam güneşin olduğu yön).' : Math.abs(fark) >= 80 && Math.abs(fark) <= 100 ? ` (güneşe göre tam ${fark >= 0 ? 'sağ' : 'sol'} kolunun yönü).` : Math.abs(fark) >= 165 ? ' (güneşe sırtını dönünce önün).' : '.');
    } else {
      gunesYazi = '🌙 Güneş şu an ufkun altında. Gündüz bu ekranda güneşe göre kıbleyi de gösteririz.';
    }
    const tani = window.__hvNativePusula ? 'ns' : (window.NamazDostuBridge ? 'nx' : 'w') + (webGoreceli ? '-r' : '');
    const model = ((navigator.userAgent.match(/Android [\d.]+; ([^;)]+)/) || [])[1] || '').trim();
    p.innerHTML = `<b class="ksy-bas">🧭 Bu telefonun pusulasından yön bilgisi alınamıyor.</b>
      <span>Telefonda pusula (manyetik alan) sensörü olmayabilir ya da kapalı olabilir. Bu yüzden ibre dönmüyor.</span>
      <span class="ksy-gunes">${gunesYazi}</span>
      <span>🧭 Kıble açın: kuzeyden saat yönünde <b>${kible}°</b> (${yonAdi(kible)}). Elinde pusula varsa ona göre dönebilirsin; ya da aşağıdaki kadranı parmağınla çevirerek elle ayarla.</span>
      <small>Kod: ${tani}${model ? ' · ' + model : ''}</small>`;
    p.style.display = 'block';
  }
  setInterval(() => {
    try {
      if (APP_STATE.currentPage !== 'qibla') { giris = 0; gosterildi = false; const p = document.getElementById('kible-sensor-yok'); if (p) p.style.display = 'none'; return; }
      if (!giris) { giris = Date.now(); return; }
      const simdi = Date.now();
      const veriVar = (window.__hvNativeSon && simdi - window.__hvNativeSon < 3000) || (webSon && simdi - webSon < 3000);
      const p = document.getElementById('kible-sensor-yok');
      if (veriVar) { if (p) p.style.display = 'none'; gosterildi = false; return; }
      if (simdi - giris > 4000 && (!gosterildi || simdi % 60000 < 1000)) { gosterildi = true; goster(); }
    } catch (e) {}
  }, 1000);
})();
