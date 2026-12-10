/* ═══════════════════════════════════════════════════════════════
   v74.1 — HESAP VE BULUT YEDEĞİ (isteğe bağlı)
   • Ayarlar › "👤 Hesap ve Yedek": Apple ile giriş (iPhone uygulaması), Google ile giriş (iPhone, Android, tarayıcı).
   • Giriş yapınca yer imleri, hatim, namaz/kaza/oruç takibi, zikirler ve ayarlar hesaba yedeklenir;
     telefon değişse ya da uygulama silinip kurulsa da geri gelir. Giriş yapmayan için hiçbir şey değişmez.
   • SDK yok: Firebase Auth + Firestore'un REST adresleri kullanılır (uygulama hafif kalsın).
     Girişin kendisi telefonun içinde yapılır (iOS: Giris.swift, Android: Giris.kt) → kimlik jetonu buraya gelir.
   • Kayıt: kullanicilar/{uid} belgesi = { veri: JSON metni, ts: zaman, cihaz }. Kurallar: yalnız sahibi okur/yazar.
   • Hesap bilgisi 'nd_hesap' anahtarında tutulur (hv_ ile başlamaz → yedeğe/eşitlemeye girmez).
   ═══════════════════════════════════════════════════════════════ */
(function () {
  /* Firebase ayarları (konsoldan). apiKey boşken bölüm hiç görünmez. */
  const C = Object.assign({
    apiKey: 'AIzaSyCAwouJBqjZF75LtuFO9kQmMFc0TDZRtF4',
    projectId: 'namaz-dostu-f6d0f',
    googleWeb: '926550179159-v5anqs65krmg82vvie5r28sfv0e96ecp.apps.googleusercontent.com',   // OAuth "Web" istemci kimliği (tarayıcı + Android)
    googleIos: '926550179159-kmjpq3pit77vbc9ihq1tlfaecedpovgb.apps.googleusercontent.com'    // OAuth "iOS" istemci kimliği (iPhone uygulaması)
  }, window.HV_FIREBASE || {});
  const hazir = () => !!(C.apiKey && C.projectId);
  const HK = 'nd_hesap', ES = 'nd_hesap_es';
  const oku = (k) => { try { return JSON.parse(localStorage.getItem(k) || 'null'); } catch (e) { return null; } };
  const yaz = (k, v) => { try { if (v == null) localStorage.removeItem(k); else localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} };
  const toast = (a, b) => { try { (window.hvToast || window.showToastNotification)(a, b || ''); } catch (e) {} };
  const esc = (t) => String(t == null ? '' : t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const yerel = () => { try { return !!(window.webkit && window.webkit.messageHandlers && window.webkit.messageHandlers.giris); } catch (e) { return false; } };
  // iPhone kabuğu: eski sürümde 'giris' köprüsü yok ama başka köprüler var → yine 'ios' say (web Google düğmesi uygulama içinde çalışmaz)
  const iosKabuk = () => { try { return !!(window.webkit && window.webkit.messageHandlers); } catch (e) { return false; } };
  const platform = () => ((window.hvIsAndroid || window.NamazDostuBridge) ? 'android' : ((yerel() || iosKabuk()) ? 'ios' : 'web'));
  const cihazAdi = () => platform() === 'ios' ? 'iPhone' : platform() === 'android' ? 'Android' : (/iPad|Tablet/i.test(navigator.userAgent) ? 'Tablet' : 'Bilgisayar');

  /* ── eşitlenecek veriler: yedekleme ile aynı anahtarlar, cihaza özel olanlar hariç ── */
  // v74.8: cihaza özel / kendiliğinden değişen anahtarlar eşitlenmez (gereksiz "hangi kayıtlar kalsın" uyarısı çıkmasın)
  const HARIC = /^(hv_cal_|hv_acilislar|hv_notif_count|hv_open_count|hv_sw_|hv_son_kontrol|hv_kitap_yasla|hv_hatirlat|hv_rated|hv_adhan_|hv_kible_ofset|hv_last_hadis_idx|hv_ayet_gun|hv_kart_son|hv_mp2_|hv_dinle_pos|hv_tasima|hv_qari_v|hv_tema_v|hv_dongu_son|hv_onbellek|hv_og_geri_|hv_tanitim|hv_puan_ts|hv_konum_kuruldu|hv_konum_atla|hv_ek_acik|namaz_vakti_notified|namaz_vakti_v25_prompted|qibla_permission)|cache|onbellek|stok/i;
  function topla() {
    const d = {};
    try {
      Object.keys(localStorage).sort().forEach((k) => {
        if (HARIC.test(k)) return;
        if (/^(hv_|namaz_vakti|qibla_)/.test(k)) d[k] = localStorage.getItem(k);
      });
    } catch (e) {}
    return d;
  }
  function ozet(o) {
    const s = JSON.stringify(o); let h = 5381;
    for (let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) | 0;
    return (h >>> 0).toString(36) + ':' + s.length;
  }
  const anlamli = (o) => Object.keys(o).filter((k) => !/^namaz_vakti|^hv_tema_|^hv_qari_/.test(k)).length >= 4;

  /* ── Firebase REST ── */
  async function istek(url, ayar) {
    const r = await fetch(url, ayar);
    let j = null; try { j = await r.json(); } catch (e) {}
    if (!r.ok) { const m = (j && j.error && (j.error.message || j.error.status)) || ('HTTP ' + r.status); const er = new Error(m); er.kod = r.status; throw er; }
    return j;
  }
  async function idpGiris(s) {
    let pb = `id_token=${encodeURIComponent(s.idToken)}&providerId=${encodeURIComponent(s.saglayici)}`;
    if (s.nonce) pb += `&nonce=${encodeURIComponent(s.nonce)}`;
    const j = await istek(`https://identitytoolkit.googleapis.com/v1/accounts:signInWithIdp?key=${C.apiKey}`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ postBody: pb, requestUri: location.origin && location.origin.startsWith('http') ? location.origin : 'http://localhost', returnIdpCredential: true, returnSecureToken: true })
    });
    return { uid: j.localId, eposta: j.email || s.eposta || '', ad: j.displayName || s.ad || j.fullName || '', saglayici: s.saglayici,
      rt: j.refreshToken, it: j.idToken, bitis: Date.now() + (Number(j.expiresIn) || 3600) * 1000 };
  }
  async function jeton() {
    const h = oku(HK); if (!h) throw new Error('Giriş yok');
    if (h.it && h.bitis - Date.now() > 90000) return h.it;
    const j = await istek(`https://securetoken.googleapis.com/v1/token?key=${C.apiKey}`, {
      method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: 'grant_type=refresh_token&refresh_token=' + encodeURIComponent(h.rt)
    });
    h.it = j.id_token; h.rt = j.refresh_token || h.rt; h.bitis = Date.now() + (Number(j.expires_in) || 3600) * 1000; yaz(HK, h);
    return h.it;
  }
  const belge = () => `https://firestore.googleapis.com/v1/projects/${C.projectId}/databases/(default)/documents/kullanicilar/${oku(HK).uid}`;
  async function bulutOku() {
    const t = await jeton();
    try {
      const j = await istek(belge(), { headers: { Authorization: 'Bearer ' + t } });
      const f = j.fields || {};
      return { veri: f.veri ? JSON.parse(f.veri.stringValue || '{}') : {}, ts: Number(f.ts && f.ts.integerValue) || 0, cihaz: (f.cihaz && f.cihaz.stringValue) || '' };
    } catch (e) { if (e.kod === 404) return null; throw e; }
  }
  async function bulutYaz(veri, canliTut) {
    const t = await jeton(), ts = Date.now();
    await istek(belge(), {
      method: 'PATCH', keepalive: !!canliTut, headers: { Authorization: 'Bearer ' + t, 'Content-Type': 'application/json' },
      body: JSON.stringify({ fields: { veri: { stringValue: JSON.stringify(veri) }, ts: { integerValue: String(ts) }, cihaz: { stringValue: cihazAdi() } } })
    });
    return ts;
  }

  /* ── eşitleme ── */
  let calisiyor = false;
  // Kullanıcı bir şeyle meşgul mü? (kitap açık, ses çalıyor, yazı yazıyor) → sayfa yenilemesi bekletilir
  function mesgul() {
    try {
      const kt = document.getElementById('kt'); if (kt && kt.offsetParent !== null) return true;
      if ([...document.querySelectorAll('audio,video')].some((a) => !a.paused)) return true;
      const ae = document.activeElement; if (ae && /^(INPUT|TEXTAREA)$/.test(ae.tagName)) return true;
      if (document.getElementById('nd-panel')) return true;
    } catch (e) {}
    return false;
  }
  let yenileBekliyor = false;
  function yenile() {
    if (mesgul()) { yenileBekliyor = true; return; }
    yenileBekliyor = false;
    toast('☁️ Kayıtların güncellendi', 'Diğer cihazdaki değişiklikler geldi.');
    setTimeout(() => location.reload(), 900);
  }
  function uygula(b, zorla) {
    // aynı kaydı art arda uygulama (sonsuz yenilenme olmasın); elle seçimde her zaman uygula
    try { if (!zorla && sessionStorage.getItem('nd_uyg_ts') === String(b.ts)) return false; sessionStorage.setItem('nd_uyg_ts', String(b.ts)); } catch (e) {}
    Object.keys(b.veri || {}).forEach((k) => { if (/^(hv_|namaz_vakti|qibla_)/.test(k) && !HARIC.test(k) && typeof b.veri[k] === 'string') { try { localStorage.setItem(k, b.veri[k]); } catch (e) {} } });
    esYaz(b.ts, topla());
    yenile();
    return true;
  }
  // son eşitlemedeki her kaydın özeti tutulur → hangi kaydı bu cihaz, hangisini öbür cihaz değiştirdi anlaşılır
  const anahtarOz = (v) => { const h = {}; Object.keys(v).forEach((k) => { h[k] = ozet(v[k]); }); return h; };
  const esYaz = (ts, v) => yaz(ES, { ts, oz: ozet(v), h: anahtarOz(v) });
  // v74.9: iki cihazda da değişiklik varsa SORMADAN birleştir
  function birlestir(yerel, bulut, es) {
    const taban = es && es.h, s = {};
    const dizi = (x) => { try { const a = JSON.parse(x); return Array.isArray(a) ? a : null; } catch (e) { return null; } };
    const birles = (l, c) => {   // ikisi de liste ise (yer imleri vb.) ikisini topla
      const a = dizi(l), b = dizi(c); if (!a || !b) return null;
      const gor = new Set(a.map((x) => JSON.stringify(x))), r = a.slice();
      b.forEach((x) => { const j = JSON.stringify(x); if (!gor.has(j)) { gor.add(j); r.push(x); } });
      return JSON.stringify(r);
    };
    new Set([...Object.keys(yerel), ...Object.keys(bulut)]).forEach((k) => {
      const l = yerel[k], c = bulut[k];
      if (l === c) { if (l !== undefined) s[k] = l; return; }
      if (!taban) {   // eski kayıt / ilk giriş: bulut esas, sadece bu cihazda olanlar korunur, listeler toplanır
        if (c === undefined) { s[k] = l; return; }
        if (l === undefined) { s[k] = c; return; }
        s[k] = birles(l, c) || c; return;
      }
      const t = taban[k];
      const yDeg = l === undefined ? t !== undefined : ozet(l) !== t;
      const bDeg = c === undefined ? t !== undefined : ozet(c) !== t;
      let v;
      if (yDeg && !bDeg) v = l;
      else if (!yDeg) v = c;
      else v = (l !== undefined && c !== undefined && birles(l, c)) || (l !== undefined ? l : c);   // ikisi de değiştirdi
      if (v !== undefined) s[k] = v;
    });
    return s;
  }
  async function birlestirVeUygula(b) {
    const once = topla(), s = birlestir(once, b.veri || {}, oku(ES));
    Object.keys(s).forEach((k) => { if (s[k] !== once[k]) { try { localStorage.setItem(k, s[k]); } catch (e) {} } });
    Object.keys(once).forEach((k) => { if (!(k in s)) { try { localStorage.removeItem(k); } catch (e) {} } });
    const yeni = topla();
    if (ozet(yeni) !== ozet(b.veri || {})) { const ts = await bulutYaz(yeni); esYaz(ts, yeni); } else esYaz(b.ts, yeni);
    if (ozet(yeni) !== ozet(once)) yenile();
  }
  async function yukle(canliTut) {
    const v = topla(); const ts = await bulutYaz(v, canliTut);
    esYaz(ts, v); ciz();
    return ts;
  }
  async function esitle(neden) {
    if (!hazir() || !oku(HK) || calisiyor || !navigator.onLine) return;
    if (neden !== 'elle' && document.getElementById('nd-panel')) return;   // soru penceresi açıkken otomatik eşitleme beklesin
    calisiyor = true;
    try {
      const es = oku(ES), v = topla(), degisti = !es || ozet(v) !== es.oz;
      const b = await bulutOku();
      if (!es) {   // bu cihazda ilk giriş
        if (b && ozet(b.veri) === ozet(v)) { esYaz(b.ts, v); calisiyor = false; ciz(); return; }
        if (b && anlamli(b.veri) && anlamli(v) && ozet(b.veri) !== ozet(v)) { await birlestirVeUygula(b); calisiyor = false; ciz(); return; }
        if (b && Object.keys(b.veri || {}).length && !anlamli(v)) { uygula(b); return; }   // bu cihaz boş, bulutta kayıt var → bulutu al
        if (b && anlamli(b.veri)) { uygula(b); return; }
        await yukle(); if (neden === 'giris') toast('☁️ Yedeklendi', 'Kayıtların artık hesabında saklanıyor.');
      } else if (b && b.ts > es.ts) {   // başka cihazda değişmiş
        // arka planda (okurken/dinlerken) asla sayfayı yenileme: uygulama yeniden açılınca/geri dönülünce alınır
        if (neden === 'degisti' || neden === 'aralik') { calisiyor = false; return; }
        if (!degisti) { uygula(b); return; }
        await birlestirVeUygula(b); calisiyor = false; ciz(); return;
      } else if (degisti || !b) {
        await yukle(neden === 'gizlendi');
      }
    } catch (e) {
      if (/INVALID_REFRESH_TOKEN|TOKEN_EXPIRED|USER_NOT_FOUND|USER_DISABLED/.test(e.message)) { yaz(HK, null); yaz(ES, null); ciz(); toast('Oturum kapandı', 'Hesabına yeniden giriş yapman gerekiyor.'); }
      else console.warn('Eşitleme:', e.message);
    }
    calisiyor = false; ciz();
  }
  window.hvHesapEsitle = () => esitle('elle').then(() => { if (oku(HK)) toast('☁️ Eşitlendi', ''); });

  /* ── giriş ── */
  let bekleyen = null;   // 'sil' → Apple yeniden doğrulaması hesabı silmek için
  window.hvHesapGiris = (tur) => {
    if (!hazir()) return;
    const P = platform();
    if (P === 'web') { webGoogle(); return; }
    const istemci = tur === 'google' ? (P === 'android' ? C.googleWeb : C.googleIos) : '';
    try { window.webkit.messageHandlers.giris.postMessage({ tur, istemci, webIstemci: C.googleWeb }); } catch (e) {}
    durumYaz('Giriş penceresi açılıyor…');
  };
  window.hvGirisSonuc = async (s) => {
    if (!s || s.hata) { durumYaz(s && s.hata && s.hata !== 'iptal' ? '❌ ' + s.hata : ''); bekleyen = null; return; }
    if (bekleyen === 'sil') { bekleyen = null; silBitir(s); return; }
    durumYaz('Giriş yapılıyor…');
    try {
      const h = await idpGiris(s);
      yaz(HK, h); yaz(ES, null);
      durumYaz(''); ciz();
      toast('👤 Giriş yapıldı', h.eposta || '');
      esitle('giris');
    } catch (e) { durumYaz('❌ Giriş olmadı: ' + e.message); }
  };
  function webGoogle() {
    if (!C.googleWeb) return;
    const bas = () => {
      try {
        window.google.accounts.id.initialize({ client_id: C.googleWeb, callback: (r) => { panelKapat(); window.hvGirisSonuc({ saglayici: 'google.com', idToken: r.credential }); } });
        panel(`<b>Google ile giriş</b><p>Hesabını seç:</p><div id="nd-g-dugme" style="display:flex;justify-content:center;margin:10px 0"></div>`);
        window.google.accounts.id.renderButton(document.getElementById('nd-g-dugme'), { theme: 'outline', size: 'large', text: 'signin_with', locale: 'tr' });
      } catch (e) { durumYaz('❌ Google girişi açılamadı'); }
    };
    if (window.google && window.google.accounts) return bas();
    const s = document.createElement('script'); s.src = 'https://accounts.google.com/gsi/client'; s.async = true; s.onload = bas;
    s.onerror = () => durumYaz('❌ Google girişi açılamadı (internet?)'); document.head.appendChild(s);
  }

  window.hvHesapCikis = () => {
    panel(`<b>Çıkış yapılsın mı?</b><p>Kayıtların bu telefonda kalır ve hesabında da saklanmaya devam eder. Tekrar giriş yapınca eşitlenir.</p>
      <div class="nd-p-dg"><button class="gold-outline-btn" onclick="hvHesapPanelKapat()">Vazgeç</button><button class="gold-primary-btn" onclick="hvHesapCikisEvet()">Çıkış yap</button></div>`);
  };
  window.hvHesapCikisEvet = async () => {
    panelKapat();
    try { if (oku(HK)) await esitle('cikis'); } catch (e) {}
    yaz(HK, null); yaz(ES, null); ciz(); toast('Çıkış yapıldı', '');
  };

  /* ── hesabı sil (App Store ve Play kuralı: uygulamanın içinden silinebilmeli) ── */
  window.hvHesapSil = () => {
    panel(`<b>Hesabın silinsin mi?</b><p>Hesabın ve bulutta saklanan bütün kayıtların kalıcı olarak silinir. Bu telefondaki kayıtlar silinmez. Bu işlem geri alınamaz.</p>
      <div class="nd-p-dg"><button class="gold-outline-btn" onclick="hvHesapPanelKapat()">Vazgeç</button><button class="gold-primary-btn nd-kirmizi" onclick="hvHesapSilEvet()">Hesabı sil</button></div>`);
  };
  window.hvHesapSilEvet = () => {
    panelKapat();
    const h = oku(HK); if (!h) return;
    if (h.saglayici === 'apple.com' && platform() === 'ios') {   // Apple: silmeden önce yeniden doğrula (erişim izni de geri alınır)
      bekleyen = 'sil'; durumYaz('Apple doğrulaması…');
      try { window.webkit.messageHandlers.giris.postMessage({ tur: 'apple' }); } catch (e) { bekleyen = null; }
      return;
    }
    silBitir(null);
  };
  async function silBitir(s) {
    durumYaz('Hesap siliniyor…');
    try {
      let t;
      if (s && s.idToken) { const h2 = await idpGiris(s); yaz(HK, Object.assign(oku(HK) || {}, h2)); t = h2.it; } else t = await jeton();
      if (s && s.kod) {
        try {
          await istek(`https://identitytoolkit.googleapis.com/v2/accounts:revokeToken?key=${C.apiKey}`, {
            method: 'POST', headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ providerId: 'apple.com', tokenType: 'CODE', token: s.kod, idToken: t })
          });
        } catch (e) { console.warn('Apple izni geri alınamadı:', e.message); }
      }
      try { await istek(belge(), { method: 'DELETE', headers: { Authorization: 'Bearer ' + t } }); } catch (e) { if (e.kod !== 404) throw e; }
      await istek(`https://identitytoolkit.googleapis.com/v1/accounts:delete?key=${C.apiKey}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ idToken: t }) });
      yaz(HK, null); yaz(ES, null); durumYaz(''); ciz();
      toast('🗑️ Hesabın silindi', 'Bulut kayıtların da silindi.');
    } catch (e) { durumYaz('❌ Silinemedi: ' + e.message); }
  }

  /* ── iki cihazda farklı kayıt varsa sor ── */
  function secimSor(b) {
    const tarih = b.ts ? new Date(b.ts).toLocaleString('tr-TR', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' }) : '';
    panel(`<b>Hangi kayıtlar kalsın?</b><p>Hesabında ${esc(b.cihaz || 'başka bir cihaz')}dan ${esc(tarih)} tarihli kayıtlar var. Bu telefondakiler ondan farklı.</p>
      <div class="nd-p-dg nd-p-dikey"><button class="gold-primary-btn" onclick="hvHesapSec('bulut')">☁️ Hesabımdakileri getir</button>
      <button class="gold-outline-btn" onclick="hvHesapSec('yerel')">📱 Bu telefondakileri kullan</button></div>`);
    window.hvHesapSec = async (n) => {
      panelKapat();
      if (n === 'bulut') uygula(b, true);
      else { try { await yukle(); toast('☁️ Yedeklendi', 'Hesabındaki kayıtlar bu telefondakilerle güncellendi.'); } catch (e) { toast('❌ Yedeklenemedi', e.message); } }
    };
  }

  /* ── arayüz ── */
  const CSS = `
.nd-hesap{padding:14px 16px !important}
.nd-hesap .nd-h-ust{display:flex;align-items:center;gap:12px;margin-bottom:8px}
.nd-hesap .nd-h-av{width:44px;height:44px;border-radius:50%;display:flex;align-items:center;justify-content:center;font-size:20px;font-weight:700;background:var(--gold,#b0812e);color:#fff;flex:none}
.nd-hesap .nd-h-ad b{display:block}.nd-hesap .nd-h-ad small{color:var(--text-sub);font-size:.8rem}
.nd-hesap .nd-g{display:flex;align-items:center;justify-content:center;gap:10px;width:100%;padding:12px;border-radius:12px;font-weight:600;font-size:1rem;margin-top:8px;cursor:pointer;border:1.2px solid #d6d6d6}
.nd-hesap .nd-g-apple{background:#000;color:#fff;border-color:#000}
.nd-hesap .nd-g-google{background:#fff;color:#1f1f1f}
.nd-hesap .nd-g svg{width:20px;height:20px}
.nd-hesap .nd-sil{background:none;border:none;color:#b3261e;font-size:.85rem;margin-top:10px;cursor:pointer;text-decoration:underline}
.nd-hesap .nd-durum{font-size:.85rem;margin-top:8px;color:var(--text-sub)}
#nd-panel{position:fixed;inset:0;z-index:21000;background:rgba(10,6,3,.5);display:flex;align-items:center;justify-content:center;padding:20px}
#nd-panel .nd-p-ic{background:var(--bg-card,#fffaf0);color:var(--text-main,#2b1d14);border-radius:18px;padding:20px;max-width:380px;width:100%;box-shadow:0 16px 40px rgba(0,0,0,.35)}
#nd-panel .nd-p-ic b{font-size:1.08rem}#nd-panel .nd-p-ic p{font-size:.92rem;line-height:1.5;margin:8px 0 14px}
#nd-panel .nd-p-dg{display:flex;gap:10px;justify-content:flex-end}#nd-panel .nd-p-dikey{flex-direction:column}
#nd-panel .nd-kirmizi{background:#b3261e !important;border-color:#b3261e !important;color:#fff !important}`;
  const APPLE = '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M16.37 12.6c-.02-2.2 1.8-3.26 1.88-3.31-1.03-1.5-2.62-1.7-3.18-1.73-1.35-.14-2.64.8-3.33.8-.69 0-1.74-.78-2.87-.76-1.47.02-2.83.86-3.59 2.18-1.54 2.66-.39 6.6 1.1 8.76.73 1.05 1.6 2.24 2.74 2.2 1.1-.05 1.52-.71 2.85-.71 1.33 0 1.7.71 2.87.69 1.19-.02 1.94-1.07 2.66-2.13.84-1.22 1.19-2.41 1.2-2.47-.03-.01-2.3-.88-2.33-3.52zM14.2 6.13c.6-.74 1.01-1.75.9-2.77-.87.04-1.93.58-2.55 1.31-.55.64-1.04 1.68-.91 2.67.97.07 1.96-.49 2.56-1.21z"/></svg>';
  const GOOGLE = '<svg viewBox="0 0 24 24"><path fill="#4285F4" d="M22.5 12.27c0-.79-.07-1.54-.2-2.27H12v4.3h5.9a5.04 5.04 0 0 1-2.19 3.31v2.75h3.54c2.07-1.91 3.25-4.72 3.25-8.09z"/><path fill="#34A853" d="M12 23c2.96 0 5.45-.98 7.26-2.65l-3.54-2.75c-.98.66-2.24 1.05-3.72 1.05-2.86 0-5.28-1.93-6.15-4.53H2.2v2.84A10.98 10.98 0 0 0 12 23z"/><path fill="#FBBC05" d="M5.85 14.12a6.6 6.6 0 0 1 0-4.24V7.04H2.2a11 11 0 0 0 0 9.92l3.65-2.84z"/><path fill="#EA4335" d="M12 5.35c1.61 0 3.06.55 4.2 1.64l3.14-3.14A10.96 10.96 0 0 0 12 1 10.98 10.98 0 0 0 2.2 7.04l3.65 2.84C6.72 7.28 9.14 5.35 12 5.35z"/></svg>';
  function panel(html) {
    panelKapat();
    const p = document.createElement('div'); p.id = 'nd-panel';
    p.innerHTML = `<div class="nd-p-ic">${html}</div>`;
    p.addEventListener('click', (e) => { if (e.target === p) panelKapat(); });
    document.body.appendChild(p);
  }
  function panelKapat() { const p = document.getElementById('nd-panel'); if (p) p.remove(); }
  window.hvHesapPanelKapat = panelKapat;
  let durumMetni = '';
  function durumYaz(t) { durumMetni = t || ''; const d = document.getElementById('nd-durum'); if (d) d.textContent = durumMetni; }

  function kutu() {
    let g = document.getElementById('nd-hesap-grup');
    if (g) return g;
    const yedek = document.getElementById('backup-export-btn');
    const ref = yedek && yedek.closest('.settings-group'); if (!ref) return null;
    g = document.createElement('div'); g.className = 'settings-group'; g.id = 'nd-hesap-grup';
    g.innerHTML = '<div class="group-title">👤 Hesap ve Bulut Yedeği</div><div class="settings-card-box nd-hesap" id="nd-hesap"></div>';
    ref.parentNode.insertBefore(g, ref);
    return g;
  }
  function ciz() {
    if (!hazir()) return;
    if (!document.getElementById('nd-stil')) { const st = document.createElement('style'); st.id = 'nd-stil'; st.textContent = CSS; document.head.appendChild(st); }
    if (!kutu()) return;
    const k = document.getElementById('nd-hesap'), h = oku(HK), es = oku(ES), P = platform();
    if (!h) {
      const appleVar = P === 'ios' && window.hvGirisApple;
      const googleVar = P === 'web' ? !!C.googleWeb : (window.hvGirisVar && (P === 'android' ? !!C.googleWeb : !!C.googleIos));
      k.innerHTML = `<div class="offset-hint">İstersen giriş yap: yer imlerin, hatmin, namaz/kaza/oruç takibin, zikirlerin ve ayarların hesabına yedeklensin. Telefonun değişse ya da uygulamayı silip kursan da kaldığın yerden devam edersin. Giriş yapmadan da her şey aynen çalışır.</div>
        ${appleVar ? `<button class="nd-g nd-g-apple" onclick="hvHesapGiris('apple')">${APPLE}<span>Apple ile giriş yap</span></button>` : ''}
        ${googleVar ? `<button class="nd-g nd-g-google" onclick="hvHesapGiris('google')">${GOOGLE}<span>Google ile giriş yap</span></button>` : ''}
        ${!appleVar && !googleVar ? '<div class="offset-hint">Apple / Google ile giriş, Namaz Dostu uygulamasının yeni sürümüyle geliyor. Güncelleme gelince burada görünecek.</div>' : ''}
        <div class="nd-durum" id="nd-durum">${esc(durumMetni)}</div>`;
      return;
    }
    const harf = (h.ad || h.eposta || '?').trim().charAt(0).toLocaleUpperCase('tr') || '?';
    const kim = h.saglayici === 'apple.com' ? 'Apple' : 'Google';
    const son = es && es.ts ? new Date(es.ts).toLocaleString('tr-TR', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' }) : 'henüz yok';
    k.innerHTML = `<div class="nd-h-ust"><span class="nd-h-av">${esc(harf)}</span><span class="nd-h-ad"><b>${esc(h.ad || h.eposta || 'Hesabım')}</b><small>${esc(kim)} ile giriş${h.eposta && h.ad ? ' · ' + esc(h.eposta) : ''}</small></span></div>
      <div class="offset-hint">☁️ Kayıtların otomatik yedekleniyor. Son yedek: <b>${esc(son)}</b></div>
      <div class="backup-row"><button class="gold-primary-btn" onclick="hvHesapEsitle()">🔄 Şimdi eşitle</button><button class="gold-outline-btn" onclick="hvHesapCikis()">Çıkış yap</button></div>
      <button class="nd-sil" onclick="hvHesapSil()">Hesabımı sil</button>
      <div class="nd-durum" id="nd-durum">${esc(durumMetni)}</div>`;
  }
  window.hvHesapCiz = ciz;

  /* ── otomatik: açılışta, uygulamadan çıkarken ve 3 dakikada bir (değiştiyse) ── */
  function basla() {
    if (!hazir()) return;
    ciz();
    // Ayarlar sayfası her açıldığında güncel görünsün
    try { const n = window.navigateTo; if (typeof n === 'function' && !n._nd) { window.navigateTo = function (p) { const r = n.apply(this, arguments); if (p === 'settings') setTimeout(ciz, 50); return r; }; window.navigateTo._nd = 1; } } catch (e) {}
    setTimeout(() => esitle('acilis'), 4000);
    // v74.8: otomatik eşitleme — GÖNDERME her an (sayfa yenilenmez); ALMA sadece açılışta / uygulamaya geri dönünce
    setInterval(() => {
      if (!oku(HK) || document.visibilityState !== 'visible') return;
      const es = oku(ES); if (es && ozet(topla()) !== es.oz) esitle('aralik');
    }, 60000);
    // bir şey değişince (yer imi, takip…) 5 sn sonra hemen gönder
    let degTimer = null;
    try {
      const asil = Storage.prototype.setItem;
      Storage.prototype.setItem = function (k, v) {
        const r = asil.apply(this, arguments);
        try {
          if (this === window.localStorage && /^(hv_|namaz_vakti|qibla_)/.test(k) && !HARIC.test(k) && oku(HK)) {
            clearTimeout(degTimer); degTimer = setTimeout(() => esitle('degisti'), 5000);
          }
        } catch (e) {}
        return r;
      };
    } catch (e) {}
    document.addEventListener('visibilitychange', () => {
      if (!oku(HK)) return;
      if (document.visibilityState === 'hidden') { const es = oku(ES); if (es && ozet(topla()) !== es.oz) esitle('gizlendi'); }
      else if (yenileBekliyor) yenile(); else esitle('dondu');
    });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', () => setTimeout(basla, 300)); else setTimeout(basla, 300);
})();
