/* ══════════════════════════════════════════════════════════════
   NAMAZ DOSTU — Service Worker (v67.0)
   iOS/Safari uyumlu çevrimdışı çekirdek:
   • Çekirdek dosyalar kurulumda önbelleğe alınır (tek tek; biri
     başarısız olsa bile diğerleri kaydolur).
   • v66.4 — "Wi-Fi'de açılmıyor, mobil veride açılıyor" düzeltmesi:
     Bazı Wi-Fi ağlarında bağlantı hata vermeden ASILI kalıyordu.
     Eski sürüm her dosyayı önce ağdan istediği için uygulama açılış
     ekranında dakikalarca bekliyordu. Artık:
       – Sayfa açılışı: ağ 3,5 sn içinde cevap vermezse önbellekteki
         sayfa açılır (ağ cevabı gelince arka planda önbellek tazelenir).
       – Sürüm etiketli kendi dosyalarımız (app.js?v=… gibi) değişmez →
         doğrudan önbellekten, ağa hiç takılmadan.
       – Etiketsiz kendi dosyalarımız (arka plan resmi, ezan sesi):
         önbellekten anında, arka planda tazelenir.
       – Yazı tipleri (Google Fonts): önce önbellek.
       – Dış servisler (vakit/Kur'an API): ağ takılırsa 10 sn sonra
         önbellekteki son cevap kullanılır.
       – Ses akışları (Range istekleri) tarayıcıya bırakılır; kendi
         ezan/zil sesimiz çevrimdışıyken önbellekten parça parça verilir.
   ══════════════════════════════════════════════════════════════ */
const CACHE_NAME = 'namaz-dostu-v74.6';

// Sürüm etiketli çekirdek dosyalar (sayfanın gerçekte istediği URL'ler)
const V = '82.0';
const CORE_ASSETS = [
  './',
  './index.html',
  './styles.css?v=' + V,
  './yeni.css?v=' + V,
  './kuran-yerel.js?v=' + V,
  './cities.js?v=' + V,
  './data.js?v=' + V,
  './ayethavuz.js?v=' + V,
  './content.js?v=' + V,
  './hadisler.js?v=' + V,
  './app.js?v=' + V,
  './features.js?v=' + V,
  './mealzaman.js?v=' + V,
  './mealses.js?v=' + V,
  './yeni.js?v=' + V,
  './ilmihal.js?v=' + V,
  './kissa.js?v=' + V,
  './kibleharita.js?v=' + V,
  './teheccud.js?v=' + V,
  './kavram.js?v=' + V,
  './notlar.js?v=' + V,
  './renk.js?v=' + V,
  './konular.js?v=' + V,
  './okuma.js?v=' + V,
  './kitap.js?v=' + V,
  './mushafkitap.js?v=' + V,
  './hesap.js?v=' + V,
  './sohbet.js?v=' + V,
  './ogren.js?v=' + V,
  './imkonu.js?v=' + V,
  './ic.js?v=' + V,
  './duaogren.js?v=' + V,
  './gunluk.js?v=' + V,
  './zikir.js?v=' + V,
  './sorular.js?v=' + V,
  './aksam.js?v=' + V,
  './ortakhatim.js?v=' + V,
  './fon.js?v=' + V,
  './medya.js?v=' + V,
  './img/th_ay.webp?v=1', './img/uc_fener.webp?v=1', './img/zk_halka.webp?v=1', './img/uc_cerceve.webp?v=1',
  './ic.css?v=' + V,
  './img/mdl.webp?v=i1', './img/mdk.webp?v=i1',
  './manifest.json',
  './icon-192.png?v=60',
  './icon-512.png?v=60',
  './apple-touch-icon.png?v=' + V,
  './favicon-32.png?v=' + V,
  './bg-mosque.jpg',
  './zil.mp3',
  './ezan.mp3',   // kendi ezan sesi — çevrimdışı da çalar (v64.8)
  // v67.0 yeni arayüz görselleri
  './img/acilis.jpg',
  './img/kr_rahle2.webp', './img/ay_ust.webp', './img/ay_profil.webp', './img/ay_konum.webp', './img/ay_zil.webp', './img/ay_alarm.webp', './img/ay_kum.webp', './img/ay_mikrofon.webp', './img/ay_palet.webp', './img/ay_sandik.webp', './img/ay_kart.webp', './img/ay_bilgi.webp', './img/ay_mektup.webp', './img/tk_ust.webp', './img/tk_namaz.webp', './img/tk_kaza.webp', './img/tk_oruc.webp', './img/tk_hatim.webp', './img/tk_imsak.webp', './img/tk_takvim.webp', './img/tk_alev.webp', './img/tk_rahle.webp', './img/tk_r1.webp', './img/tk_r2.webp', './img/tk_r3.webp', './img/tk_r4.webp', './img/tk_r5.webp', './img/tk_r6.webp', './img/tk_r7.webp', './img/tk_r8.webp', './img/tk_r9.webp', './img/og_ust.webp', './img/og_k_namaz.webp', './img/og_k_kuran.webp', './img/og_k_dua.webp', './img/og_k_cocuk.webp', './img/og_fener.webp', './img/og_teheccud.webp', './img/og_soru.webp', './img/og_hac.webp', './img/og_kandil.webp', './img/og_nedir.webp', './img/og_iman.webp', './img/og_peygamber.webp', './img/og_siyer.webp', './img/og_hadis.webp', './img/og_kelime.webp', './img/og_sozluk.webp', './img/og_yarisma.webp', './img/og_zekat.webp', './img/kr_one_36.webp', './img/kr_one_67.webp', './img/kr_one_18.webp', './img/kr_one_55.webp', './img/kr_one_56.webp', './img/kr_one_48.webp', './img/ik2_sureler.webp', './img/ik2_cuzler.webp', './img/ik2_mushaf.webp', './img/ik2_hatim.webp', './img/ik2_imler.webp', './img/ik2_konular.webp', './img/ik2_notlar.webp', './img/ik2_duvar.webp', './img/ik_df1.webp', './img/ik_df3.webp', './img/ik_df4.webp',
  './img/sus_klasik_ust.webp', './img/sus_klasik_alt.webp', './img/sus_klasik_sol.webp', './img/sus_klasik_sag.webp', './img/sus_klasik_kartus.webp',
  './img/acilis2.jpg?v=1',
  './img/ikon_k_dua.png',
  './img/ikon_k_kible.png',
  './img/ikon_k_takip.png',
  './img/ikon_k_zikir.png',
  './img/ikon_n_ayar.png',
  './img/ikon_n_bugun.png',
  './img/ikon_n_kuran.png',
  './img/ikon_n_ogren.png',
  './img/ikon_n_takip.png',
  './img/kart_anlayarak.jpg',
  './img/kart_dinle.jpg',
  './img/kart_dua.jpg',
  './img/kart_kuran.jpg',
  './img/kr_oku.webp?v=w8',
  './img/kr_dinle.webp?v=w8',
  './img/ik_sureler.webp?v=w6',
  './img/ik_cuzler.webp?v=w6',
  './img/ik_mushaf.webp?v=w6',
  './img/ik_hatim.webp?v=w6',
  './img/ik_hedef.webp?v=w6',
  './img/ik_imler.webp?v=w6',
  './img/ik_konular.webp?v=w6',
  './img/ik_notlar.webp?v=w6',
  './img/ik_duvar.webp?v=w6',
  './img/kr_zemin.webp?v=w6',
  './img/ak_aksam.webp?v=a1',
  './img/ak_gece.webp?v=a1',
  './img/ak_ikindi.webp?v=a1',
  './img/ak_ogle.webp?v=a1',
  './img/ak_sabah.webp?v=a1',
  './img/ak_safak.webp?v=a1',
  './img/ak_kusluk.webp?v=a1',
  './img/ak_maske.webp?v=a1',
  './img/gb_safak.webp?v=a2',
  './img/gb_sabah.webp?v=a2',
  './img/gb_kusluk.webp?v=a2',
  './img/gb_ogle.webp?v=a2',
  './img/gb_ikindi.webp?v=a2',
  './img/gb_aksam.webp?v=a2',
  './img/gb_gece.webp?v=a2',
  // v68.0 altın kemerli vakit kartları (internetsiz de görünsün)
  './img/vk_ak_safak.webp?v=a1',
  './img/vk_ak_gunes.webp?v=a1',
  './img/vk_ak_ogle.webp?v=a1',
  './img/vk_ak_ikindi.webp?v=a1',
  './img/vk_ak_aksam.webp?v=a1',
  './img/vk_ak_yatsi.webp?v=a1',
  './img/sayac-serit-l.webp?v=s1',
  './img/sayac-serit-r.webp?v=s1',
  './img/sayac-serit-c.webp?v=s1',
  './img/sayac-serit-f.webp?v=s1',
  './img/kt_oku.jpg',
  './img/kt_dinle.jpg'
];

const SAYFA_SURE = 3500;   // sayfa açılışında ağı en fazla bu kadar bekle (ms)
const DOSYA_SURE = 8000;   // eski sürümü elimizde olan dosya için ağ bekleme sınırı
const DIS_SURE = 10000;    // dış servisler için ağ bekleme sınırı
const KAPSAM = new URL('./', self.location.href).pathname;   // uygulamanın klasörü (/huzurvakti/)

// ─── Kurulum: çekirdek dosyaları tek tek önbelleğe al ───
// v73.6: Değişmemiş dosya (aynı adres, aynı etiket) eski sürümün önbelleğinden kopyalanır,
// yeniden indirilmez. Yalnızca sayfanın kendisi (index.html, manifest) her sürümde tazelenir.
// Meâl (meal.js) eski önbellekteyse kalıcı meâl önbelleğine taşınır.
const KALICI = ['hv-kuran-1', 'hv-meal-1'];
const TAZE = ['./', './index.html', './manifest.json'];
self.addEventListener('install', (event) => {
  self.skipWaiting();
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE_NAME);
    const eskiler = (await caches.keys()).filter((n) => n !== CACHE_NAME && KALICI.indexOf(n) < 0);
    async function eskide(url) {
      for (const n of eskiler) {
        try { const c = await caches.open(n); const h = await c.match(url); if (h) return h; } catch (e) {}
      }
      return null;
    }
    await Promise.allSettled(CORE_ASSETS.map(async (url) => {
      if (TAZE.indexOf(url) < 0) {
        const h = await eskide(url);
        if (h) { await cache.put(url, h); return; }
      }
      await cache.add(new Request(url, TAZE.indexOf(url) >= 0 ? { cache: 'reload' } : {}));
    }));
    try {
      const mc = await caches.open('hv-meal-1');
      if (!(await mc.match('./meal.js', { ignoreSearch: true }))) {
        for (const n of eskiler) {
          const c = await caches.open(n);
          const m = await c.match('./meal.js', { ignoreSearch: true });
          if (m) { await mc.put('./meal.js', m); break; }
        }
      }
    } catch (e) {}
  })());
});

// ─── Aktivasyon: eski önbellekleri temizle ───
// v74.6: sonradan inen her şey (fotoğraflar, sesler, yazı tipleri, vakit cevapları) güncellemede SİLİNMEZ:
// eski önbellekteki dosyalar yeni önbelleğe taşınır (yalnız eski sürüm kodu — ?v=… etiketli js/css — ve sayfa taşınmaz).
async function tasi(eskiler) {
  const yeni = await caches.open(CACHE_NAME);
  for (const n of eskiler) {
    try {
      const c = await caches.open(n);
      for (const req of await c.keys()) {
        try {
          const u = new URL(req.url);
          if (u.origin === self.location.origin) {
            if (/\/$|\.html$|manifest\.json$|sw\.js$/.test(u.pathname)) continue;
            if (/\.(js|css)$/.test(u.pathname) && /[?&]v=/.test(u.search)) continue;
          }
          if (await yeni.match(req)) continue;
          const h = await c.match(req); if (h) await yeni.put(req, h);
        } catch (e) {}
      }
    } catch (e) {}
  }
}
// v75.4: eski sürümlerin ?v= etiketli js/css kopyaları silinir (her güncellemede önbellek şişmesin)
async function eskiSurumTemizle() {
  try {
    const c = await caches.open(CACHE_NAME);
    const tut = new Set(CORE_ASSETS.map((u) => new URL(u, self.location.href).href));
    for (const req of await c.keys()) {
      try {
        const u = new URL(req.url);
        if (u.origin !== self.location.origin) continue;
        if (!/\.(js|css)$/.test(u.pathname) || !/[?&]v=/.test(u.search)) continue;
        if (tut.has(u.href)) continue;
        await c.delete(req);
      } catch (e) {}
    }
  } catch (e) {}
}
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then(async (names) => { await tasi(names.filter((n) => n !== CACHE_NAME && KALICI.indexOf(n) < 0)); await eskiSurumTemizle(); return names; })
      .then((names) => Promise.all(
        names.filter((n) => n !== CACHE_NAME && KALICI.indexOf(n) < 0).map((n) => caches.delete(n))   // v73.6: internetsiz Kur'an ve meâl silinmesin
      ))
      .then(() => self.clients.claim())
  );
});

// ─── Yardımcılar ───
// Ağ isteği; "ms" içinde başlık gelmezse zaman aşımı hatası verir
// (ağ isteği arka planda sürer, gelirse önbelleğe yine yazılır).
function zamanli(istek, ms) {
  return new Promise((resolve, reject) => {
    const t = setTimeout(() => reject(new Error('zaman-asimi')), ms);
    fetch(istek).then(
      (r) => { clearTimeout(t); resolve(r); },
      (e) => { clearTimeout(t); reject(e); }
    );
  });
}

function sakla(istek, cevap) {
  if (!cevap || cevap.status !== 200 || cevap.type === 'opaque') return;
  const kopya = cevap.clone();
  caches.open(CACHE_NAME).then((c) => c.put(istek, kopya)).catch(() => {});
}

// Önbellekteki tam dosyadan "Range: bytes=a-b" isteğine 206 parça cevabı üretir
// (Safari, ses dosyalarını yalnızca parça parça oynatır).
async function parcaCevap(istek, tam) {
  try {
    const aralik = istek.headers.get('range') || '';
    const m = /bytes=(\d*)-(\d*)/.exec(aralik);
    const tampon = await tam.arrayBuffer();
    const boy = tampon.byteLength;
    let bas = 0, son = boy - 1;
    if (m) {
      if (m[1] === '' && m[2] !== '') { bas = Math.max(0, boy - parseInt(m[2], 10)); }
      else {
        bas = parseInt(m[1] || '0', 10);
        if (m[2] !== '') son = Math.min(parseInt(m[2], 10), boy - 1);
      }
    }
    if (bas > son || bas >= boy) {
      return new Response(null, { status: 416, headers: { 'Content-Range': 'bytes */' + boy } });
    }
    const parca = tampon.slice(bas, son + 1);
    return new Response(parca, {
      status: 206,
      statusText: 'Partial Content',
      headers: {
        'Content-Type': tam.headers.get('Content-Type') || 'audio/mpeg',
        'Content-Range': 'bytes ' + bas + '-' + son + '/' + boy,
        'Content-Length': String(parca.byteLength),
        'Accept-Ranges': 'bytes'
      }
    });
  } catch (e) {
    return Response.error();
  }
}

function sayfaYedek(istek) {
  return caches.match(istek, { ignoreSearch: true })
    .then((h) => h || caches.match('./index.html', { ignoreSearch: true }))
    .then((h) => h || caches.match('./', { ignoreSearch: true }));
}

// 1) Sayfa açılışı: ağ öncelikli ama en fazla SAYFA_SURE bekle
function sayfaAc(event) {
  const istek = event.request;
  let anahtar = istek;
  try { const u = new URL(istek.url); anahtar = new Request(u.origin + u.pathname); } catch (e) {}

  const ag = fetch(istek).then((cevap) => {
    if (cevap && cevap.ok && !cevap.redirected) {
      const kopya = cevap.clone();
      caches.open(CACHE_NAME).then((c) => c.put(anahtar, kopya)).catch(() => {});
    }
    return cevap;
  });
  // Cevap geç gelse bile önbelleğe yazılabilsin diye SW'yi ayakta tut
  try { event.waitUntil(ag.then(() => null, () => null)); } catch (e) {}

  return new Promise((resolve) => {
    let bitti = false;
    const bitir = (c) => { if (!bitti && c) { bitti = true; resolve(c); } };
    const t = setTimeout(() => { sayfaYedek(istek).then(bitir); }, SAYFA_SURE);
    ag.then((cevap) => {
      if (bitti) return;
      if (cevap && cevap.status >= 500) {
        // sunucu hatası → elde önceki sayfa varsa onu aç
        sayfaYedek(istek).then((h) => { clearTimeout(t); bitir(h || cevap); });
        return;
      }
      clearTimeout(t); bitir(cevap);
    }).catch(() => {
      sayfaYedek(istek).then((h) => { clearTimeout(t); bitir(h || Response.error()); });
    });
  });
}

// 2) Kendi dosyalarımız
async function kendiDosya(event, url) {
  const istek = event.request;
  const c = await caches.open(CACHE_NAME);

  // Ses dosyası parça isteği (Range): önce ağ; ağ yoksa önbellekten 206 parça
  if (istek.headers.has('range')) {
    const tam = await c.match(istek, { ignoreSearch: true });
    if (!tam) return fetch(istek);
    try { return await zamanli(istek, DOSYA_SURE); }
    catch (e) { return parcaCevap(istek, tam); }
  }

  // meal.js (1 MB, içerik değişmez): kalıcı meâl önbelleğinde tutulur, güncellemede silinmez (v73.6)
  if (url.pathname.endsWith('/meal.js')) {
    const mc = await caches.open('hv-meal-1');
    const h = (await mc.match('./meal.js', { ignoreSearch: true })) || (await c.match(istek, { ignoreSearch: true }));
    if (h) return h;
    const cevap = await fetch(istek);
    if (cevap && cevap.status === 200) { const kopya = cevap.clone(); mc.put('./meal.js', kopya).catch(() => {}); }
    return cevap;
  }

  // Birebir aynı sürüm önbellekte varsa → anında
  const tam = await c.match(istek);
  if (tam) {
    if (!url.search) {
      // Etiketsiz dosya (ör. bg-mosque.jpg): arka planda sessizce tazele
      try { event.waitUntil(fetch(istek).then((r) => sakla(istek, r)).catch(() => {})); } catch (e) {}
    }
    return tam;
  }

  // Elde aynı dosyanın ESKİ sürümü var mı? Varsa ağ takılırsa onu ver.
  const eski = await c.match(istek, { ignoreSearch: true });
  if (eski) {
    try {
      const cevap = await zamanli(istek, DOSYA_SURE);
      if (cevap && cevap.status === 200) { sakla(istek, cevap); return cevap; }
      return eski;
    } catch (e) {
      return eski;
    }
  }

  // Hiç yok → ağdan al, önbelleğe yaz
  const cevap = await fetch(istek);
  sakla(istek, cevap);
  return cevap;
}

// 3) Yazı tipleri: önce önbellek
async function yaziTipi(istek) {
  const h = await caches.match(istek);
  if (h) return h;
  try {
    const cevap = await fetch(istek);
    sakla(istek, cevap);
    return cevap;
  } catch (e) {
    return Response.error();
  }
}

// 4) Dış servisler (API): ağ, takılırsa/yoksa önbellekteki son cevap
async function disServis(istek) {
  const h = await caches.match(istek);
  try {
    const cevap = h ? await zamanli(istek, DIS_SURE) : await fetch(istek);
    sakla(istek, cevap);
    return cevap;
  } catch (e) {
    return h || Response.error();
  }
}

// ─── İstek yakalama ───
self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;

  let url;
  try { url = new URL(req.url); } catch (e) { return; }
  if (url.protocol !== 'https:' && url.protocol !== 'http:') return;

  const sameOrigin = url.origin === self.location.origin;
  // v81.2: Aynı adresteki başka klasörler (ör. /meal-sesi/ ses deposu) uygulamanın parçası değil:
  // tarayıcıya bırak, önbelleğe alma (yoksa dinlenen her sûre telefonda yer kaplar)
  if (sameOrigin && !url.pathname.startsWith(KAPSAM)) return;

  const isNavigation = req.mode === 'navigate' ||
    (req.headers.get('accept') || '').includes('text/html');

  if (sameOrigin && isNavigation) {
    event.respondWith(sayfaAc(event));
    return;
  }

  if (sameOrigin) {
    event.respondWith(kendiDosya(event, url).catch(() =>
      caches.match(req, { ignoreSearch: true }).then((h) => h || Response.error())
    ));
    return;
  }

  // Dış ses/video akışları (Kur'an dinleme vb.): hiç karışma, tarayıcı kendisi yönetsin
  const ses = req.headers.has('range') || req.destination === 'audio' || req.destination === 'video' ||
    /\.(mp3|m4a|aac|ogg|wav|mp4)$/i.test(url.pathname);
  if (ses) return;
  // v77.4: Haritada Kıble uydu karoları önbelleğe alınmaz (tarayıcı kendisi yönetsin)
  if (url.hostname === 'server.arcgisonline.com') return;

  if (url.hostname === 'fonts.googleapis.com' || url.hostname === 'fonts.gstatic.com') {
    event.respondWith(yaziTipi(req));
    return;
  }

  if (isNavigation) return;   // dış sitelere gidiş: dokunma

  event.respondWith(disServis(req));
});
