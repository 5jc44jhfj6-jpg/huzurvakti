/* ═══════════════════════════════════════════════════════════════
   v72.7 — İNTERNETSİZ KUR'AN
   Kur'an'ın Arapçası (Osmanî/Hafs) ve Latin okunuşu uygulamanın
   kendi sunucusundaki kuran.json dosyasından gelir (~0,7 MB sıkıştırılmış).
   Dosya açılıştan bir süre sonra arka planda bir kez iner ve telefonda
   saklanır; sonra 114 sûre, Mushaf sayfaları ve tek âyetler internetsiz açılır.

   Nasıl: uygulamanın alquran.cloud'a yaptığı istekler burada yakalanır.
   İstenen baskı Arapça (quran-uthmani) ve/veya okunuş (tr.transliteration)
   ise cevap yerel dosyadan aynı biçimde üretilir. Başka bir baskı istenirse
   (ör. tr.yazir) ya da yerel dosya yoksa istek eskisi gibi internete gider.
   Kaynak: alquran.cloud (Tanzil Osmanî metni) — aynı veri, sadece yerelde.
   ═══════════════════════════════════════════════════════════════ */
(function () {
  if (window.__hvKuranYerel) return;
  window.__hvKuranYerel = true;

  const DOSYA = 'kuran.json?v=1';
  const ONBELLEK = 'hv-kuran-1';
  const BASKI = { 'quran-uthmani': 'a', 'tr.transliteration': 'o' };
  const asilFetch = window.fetch.bind(window);
  let veriSozu = null;

  function gecerli(v) {
    return v && Array.isArray(v.s) && v.s.length === 114 && Array.isArray(v.a) && v.a.length === 6236 &&
      Array.isArray(v.o) && v.o.length === 6236 && Array.isArray(v.j) && Array.isArray(v.p);
  }

  async function yukle() {
    if (veriSozu) return veriSozu;
    veriSozu = (async () => {
      // 1) telefonda saklı kopya
      try {
        if (window.caches) {
          const c = await caches.open(ONBELLEK);
          const r = await c.match(DOSYA);
          if (r) { const v = await r.json(); if (gecerli(v)) return v; }
        }
      } catch (e) {}
      // 2) sunucudan indir ve sakla
      const r = await asilFetch(DOSYA);
      if (!r.ok) throw new Error('kuran.json yok');
      const kopya = r.clone();
      const v = await r.json();
      if (!gecerli(v)) throw new Error('kuran.json bozuk');
      try { if (window.caches) { const c = await caches.open(ONBELLEK); await c.put(DOSYA, kopya); } } catch (e) {}
      return v;
    })();
    veriSozu.catch(() => { veriSozu = null; });   // başarısızsa sonra yeniden denensin
    return veriSozu;
  }
  window.hvKuranYerelYukle = yukle;

  function baslar(v) {
    if (!v._bas) {
      const b = [0];
      for (let i = 0; i < 114; i++) b.push(b[i] + v.s[i][4]);
      v._bas = b;
    }
    return v._bas;
  }
  function sureNo(v, g) { const b = baslar(v); let s = 1; while (b[s] <= g) s++; return s; }
  function sureBilgi(v, n) {
    const m = v.s[n - 1];
    return { number: n, name: m[0], englishName: m[1], englishNameTranslation: m[2], revelationType: m[3], numberOfAyahs: m[4] };
  }
  function baskiBilgi(ed) {
    const ar = ed === 'quran-uthmani';
    return { identifier: ed, language: ar ? 'ar' : 'tr', name: ed, englishName: ed, format: 'text',
      type: ar ? 'quran' : 'transliteration', direction: ar ? 'rtl' : 'ltr' };
  }
  function ayet(v, g, ed, s) {
    return { number: g + 1, text: v[BASKI[ed]][g], numberInSurah: g - baslar(v)[s - 1] + 1,
      juz: v.j[g], manzil: 0, page: v.p[g], ruku: 0, hizbQuarter: 0, sajda: false };
  }
  function cevap(data) {
    return new Response(JSON.stringify({ code: 200, status: 'OK', data: data }),
      { status: 200, headers: { 'Content-Type': 'application/json' } });
  }

  async function yerelCevap(u) {
    let m, eds, n, tek = false, tur, s0, a0;
    if ((m = u.match(/\/v1\/surah\/(\d+)\/editions\/([\w.,-]+)/))) { n = +m[1]; eds = m[2].split(','); tur = 'sure'; }
    else if ((m = u.match(/\/v1\/surah\/(\d+)\/([\w.-]+)$/))) { n = +m[1]; eds = [m[2]]; tek = true; tur = 'sure'; }
    else if ((m = u.match(/\/v1\/page\/(\d+)\/([\w.-]+)$/))) { n = +m[1]; eds = [m[2]]; tur = 'sayfa'; }
    else if ((m = u.match(/\/v1\/ayah\/(\d+):(\d+)\/([\w.-]+)$/))) { s0 = +m[1]; a0 = +m[2]; eds = [m[3]]; tur = 'ayet'; }
    else return null;
    if (!eds.length || !eds.every(e => BASKI[e])) return null;   // yerelde olmayan baskı → internet
    const v = await yukle();
    const b = baslar(v);
    if (tur === 'sure') {
      if (!(n >= 1 && n <= 114)) return null;
      const liste = eds.map(ed => {
        const ay = [];
        for (let g = b[n - 1]; g < b[n]; g++) ay.push(ayet(v, g, ed, n));
        return Object.assign(sureBilgi(v, n), { ayahs: ay, edition: baskiBilgi(eds[0] === ed ? ed : ed) });
      });
      return cevap(tek ? liste[0] : liste);
    }
    if (tur === 'sayfa') {
      const ay = [], sureler = {};
      for (let g = 0; g < v.p.length; g++) {
        if (v.p[g] !== n) continue;
        const s = sureNo(v, g);
        const o = ayet(v, g, eds[0], s);
        o.surah = sureBilgi(v, s);
        sureler[s] = o.surah;
        ay.push(o);
      }
      if (!ay.length) return null;
      return cevap({ number: n, ayahs: ay, surahs: sureler, edition: baskiBilgi(eds[0]) });
    }
    if (tur === 'ayet') {
      if (!(s0 >= 1 && s0 <= 114) || !(a0 >= 1 && a0 <= v.s[s0 - 1][4])) return null;
      const g = b[s0 - 1] + a0 - 1;
      const o = ayet(v, g, eds[0], s0);
      o.surah = sureBilgi(v, s0);
      o.edition = baskiBilgi(eds[0]);
      return cevap(o);
    }
    return null;
  }

  window.fetch = function (girdi, ayar) {
    try {
      const u = typeof girdi === 'string' ? girdi : ((girdi && girdi.url) || '');
      if (u.indexOf('api.alquran.cloud/v1/') >= 0) {
        return yerelCevap(u).then(r => r || asilFetch(girdi, ayar)).catch(() => asilFetch(girdi, ayar));
      }
    } catch (e) {}
    return asilFetch(girdi, ayar);
  };

  /* v74.6 · Uygulamanın tamamı internetsiz çalışsın: fotoğraflar (namaz adımları, duvar kâğıdı küçükleri, sûre şeritleri,
     paylaşım arka planları, kartlar) ve ezan sesleri de arka planda bir kez indirilir (sürüm başına bir kez, sırayla, yavaşça).
     Büyük duvar kâğıdı (HD) dosyaları indirilmez; onlar seçilince iner. */
  async function gorselleriIndir() {
    try {
      const V = String(window.HV_SURUM || '1');
      if (localStorage.getItem('hv_onbellek_v') === V) return;
      if (navigator.connection && (navigator.connection.saveData || /2g/.test(navigator.connection.effectiveType || ''))) return;
      const L = [], iki = (n) => String(n).padStart(2, '0');
      for (let i = 1; i <= 55; i++) if (i < 23 || i > 25) L.push('img/pk_k_' + iki(i) + '.jpg?v=3');
      for (let i = 1; i <= 12; i++) L.push('img/pk_k_t' + i + '.jpg?v=3');   // v78.0: yeni tezhipler
      for (let i = 1; i <= 10; i++) L.push('img/pk_k_n' + i + '.jpg?v=3');   // v78.0: yeni doğa
      for (let i = 1; i <= 14; i++) L.push('img/pk_k_e' + i + '.jpg?v=3');   // v78.0: ebru
      for (let i = 1; i <= 13; i++) L.push('img/pk_k_m' + i + '.jpg?v=3');   // v78.0: minyatür   // v77.6: yeni 55'li set   // v76.5: paylaşım arka planı küçükleri
      ['01', '04', '06', '11', '12', '13', '15', '16', '17', '18'].forEach((n) => L.push('img/pk_' + n + '.jpg?v=3'));   // v77.6
      ['01_niyet', '02_tekbir', '03_tekbir_yakin', '04_kiyam', '05_ruku', '06_dogrulma', '07_secde', '08_celse', '09_tahiyyat', '10_selam_sag', '11_selam_sol', '12_dua']
        .forEach((n) => { L.push('img/namaz_' + n + '.jpg'); L.push('img/namaz_k_' + n + '.jpg?v=3'); });
      ['safak', 'sabah', 'ogle', 'ikindi', 'aksam', 'gece', 'yatsi'].forEach((n) => L.push('img/paylas_' + n + '.jpg'));
      ['kart_cocuk.jpg', 'kart_gece.jpg', 'an_e.jpg', 'an_ikili.jpg', 'an_k.jpg', 'zikir_bg.jpg'].forEach((n) => L.push('img/' + n));
      ['ezan2', 'ezan3', 'ezan4'].forEach((n) => L.push('ses/' + n + '.mp3'));
      for (const u of L) {
        if (document.visibilityState === 'hidden') await new Promise((r) => setTimeout(r, 4000));
        try { const r = await asilFetch(u); if (r && r.ok) await r.blob(); } catch (e) {}
        await new Promise((r) => setTimeout(r, 120));
      }
      localStorage.setItem('hv_onbellek_v', V);
    } catch (e) {}
  }
  window.hvGorselleriIndir = gorselleriIndir;

  // Açılışı yavaşlatmasın: 20 sn sonra arka planda bir kez indir (zaten telefondaysa hiçbir şey olmaz)
  // v73.6: Arapça indikten sonra Diyanet meâli de (meal.js) arka planda telefona kaydedilir;
  // böylece hiç sûre açmamış biri de internetsizken okuyabilir.
  // v74.2: meâl açılıştan 4 sn sonra belleğe alınır (telefonda kayıtlıysa anında) → Kitap, Öğren, yer imleri beklemez
  window.addEventListener('load', () => { setTimeout(() => { try { if (window.hvMealHazir) window.hvMealHazir(); } catch (e) {} }, 4000); });
  window.addEventListener('load', () => { setTimeout(() => {
    yukle().catch(() => {}).then(() => fetch('meal.js?v=' + (window.HV_SURUM || '1')).then((r) => r.blob()).catch(() => {})).then(gorselleriIndir);
  }, 20000); });
})();
