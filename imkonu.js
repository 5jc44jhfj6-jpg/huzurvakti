/* ═══════════════════════════════════════════════════════════════
   v74.1 — YER İMİ: KONUSUNA GÖRE OTOMATİK KLASÖR
   Yer imi eklenince âyetin konusu bulunur ve o konunun klasörüne konur (klasör yoksa açılır):
     1) "Konulara Göre Kur'an" listesinde (konular.js · HV_KONU) o âyet varsa → o konu (kesin)
     2) yoksa Diyanet meâlindeki kelimelere bakılır (aşağıdaki anahtar kelimeler) → en çok tutan konu
     3) hiçbiri tutmazsa → Klasörsüz, kullanıcıya sorulur
   Kullanıcının kendi açtığı klasörün adı konuya benziyorsa (ör. "Yaratılış") yeni klasör açılmaz, oraya konur.
   ═══════════════════════════════════════════════════════════════ */
(function () {
  // konu adı → meâlde aranacak kelime kökleri (küçük harf, Türkçe)
  const ANAHTAR = {
    'Namaz': ['namaz', 'secde', 'rükû', 'kıyam', 'kıble'],
    'Oruç': ['oruç', 'ramazan'],
    'Zekât ve Sadaka': ['zekât', 'sadaka', 'infak', 'harcayan', 'harcarlar', 'harcayın', 'yedirir', 'bağış'],
    'Hac': ['hac', 'umre', 'kâbe', 'mescid-i haram', 'arafat', 'kurban'],
    'Dua': ['rabbimiz', 'dua', 'yalvar', 'dileyin', 'dilerim', 'bağışla bizi'],
    'Zikir ve Kalp Huzuru': ['zikr', 'anarak', 'tesbih', 'kalpler', 'huzur'],
    "Allah'ın Birliği": ['tek ilâh', 'ilâh yoktur', 'birdir', 'ortak koşma', 'ortağı yok', 'şirk', 'tevhid'],
    'Ölüm ve Âhiret': ['âhiret', 'ahiret', 'kıyamet', 'ölüm', 'diriltil', 'hesap gün', 'cennet', 'cehennem', 'mahşer', 'diriliş', 'zerre', 'mükâfat', 'karşılığını'],
    "Kur'an Hakkında": ["kur'an", 'kitabı indir', 'indirdik', 'âyetler', 'vahy', 'öğüt'],
    'Peygamberimiz': ['muhammed', 'resûl', 'peygamber', 'elçi', 'rahmet olarak gönderdik'],
    'Tevekkül': ['tevekkül', 'güvensin', 'güvenin', 'güvenip'],
    'Sabır': ['sabr', 'sabır', 'sabret', 'sabırlı', 'dayanın'],
    'Zorluk ve Kolaylık': ['zorluk', 'kolaylık', 'güçlük', 'darlık', 'sıkıntı', 'imtihan', 'dene'],
    'Tövbe ve Bağışlanma': ['tövbe', 'bağışla', 'mağfiret', 'affet', 'günah'],
    'Şükür': ['şükr', 'şükür', 'nimet', 'nankör'],
    'Rızık': ['rızık', 'rızk', 'geçim', 'yiyecek', 'bolluk'],
    'Anne ve Baba': ['anne', 'baba', 'ana-baba', 'anaya', 'babaya', 'ebeveyn'],
    'Evlilik ve Aile': ['evlen', ' eşler', ' eşleri', ' eşin', 'zevce', 'nikâh', 'boşan', 'çocuklar', 'aile'],
    'Yetim, Yoksul ve Komşu': ['yetim', 'yoksul', 'düşkün', 'komşu', 'yolcu', 'muhtaç'],
    'Adalet': ['adalet', 'adil', 'hak ile', 'zulm', 'zulüm', 'hükmed'],
    'Emanet ve Söz': ['emanet', 'söz', 'ahid', 'ahd', 'yemin'],
    'Helal Kazanç ve Ticaret': ['ticaret', 'alışveriş', 'faiz', 'ölçü', 'tartı', 'helâl', 'kazan'],
    'Güzel Söz ve Davranış': ['güzel söz', 'güzellikle', 'yumuşak söz', 'iyilik'],
    'Kibir ve Alçakgönüllülük': ['kibir', 'büyüklen', 'böbürlen', 'alçakgönüllü', 'tevazu'],
    'Affetmek ve Öfke': ['öfke', 'affed', 'bağışlayın', 'hoş gör', ' kin '],
    'Gıybet, Zan ve Alay': ['gıybet', ' zan', 'zannın', 'alay', 'çekiştir', 'kusur arama', 'lakap'],
    'İsraf ve Ölçülülük': ['israf', 'saçıp', 'cimri', 'ölçülü'],
    'Doğruluk ve Şahitlik': ['doğruluk', 'doğru söz', 'şahit', 'şahitlik', 'yalan'],
    'İçki ve Kumar': ['şarap', 'içki', 'kumar', 'sarhoş'],
    'İlim ve Okumak': ['ilim', 'bilgi', ' oku', 'okuyun', 'kalem', 'düşün', 'akıl', 'bilenler', 'öğren'],
    'Yaratılış ve Kâinat': ['yarat', 'gökler', 'göğü', 'yeryüz', 'yeri ', 'güneş', ' ay ', 'yıldız', 'gece ile gündüz', 'gece ve gündüz', 'dağlar', 'deniz', 'yağmur', 'topraktan', 'çamur', 'nutfe', 'sudan', 'kâinat', 'gökyüzü', 'bitki', 'hayvan']
  };
  const kucuk = (t) => String(t || '').toLocaleLowerCase('tr').replace(/[’]/g, "'");
  function konuBul(s, a) {
    const K = window.HV_KONU || [];
    for (const k of K) for (const r of (k.y || [])) if (r[0] === s && a >= r[1] && a <= r[2]) return { ad: k.ad, ik: k.ik, kesin: true };
    let m = ''; try { m = kucuk(typeof hvMeal === 'function' ? hvMeal(s, a) : ''); } catch (e) {}
    if (!m) return null;
    m = ' ' + m + ' ';
    let en = null, puan = 0;
    Object.keys(ANAHTAR).forEach((ad) => {
      let p = 0;
      ANAHTAR[ad].forEach((w) => { let i = -1, n = 0; while ((i = m.indexOf(w, i + 1)) >= 0 && n < 3) { n++; } p += n * (w.length > 5 ? 1.4 : 1); });
      if (p > puan) { puan = p; en = ad; }
    });
    if (!en || puan < 1) return null;
    const k = K.find((x) => x.ad === en);
    return { ad: en, ik: (k && k.ik) || '📁', kesin: false };
  }
  window.hvImKonuBul = konuBul;

  // Konu → kullanıcının klasörü (benzer adlı varsa o, yoksa yeni)
  const KLA = 'hv_im_klasorler';
  const klasorler = () => { try { const v = JSON.parse(localStorage.getItem(KLA) || '[]'); return Array.isArray(v) ? v : []; } catch (e) { return []; } };
  const ilkKelime = (t) => kucuk(t).replace(/[^a-zçğıöşüâîû' ]/g, ' ').trim().split(/\s+/)[0] || '';
  function klasorIcin(konu, olustur) {
    const L = klasorler(), ik = ilkKelime(konu.ad);
    let k = L.find((x) => kucuk(x.ad) === kucuk(konu.ad)) || L.find((x) => { const a = ilkKelime(x.ad); return a.length >= 4 && (ik.startsWith(a.slice(0, 5)) || a.startsWith(ik.slice(0, 5))); });
    if (k || !olustur) return k || null;
    k = { id: 'k' + Date.now().toString(36) + Math.random().toString(36).slice(2, 4), ad: konu.ad, ik: konu.ik, oto: 1 };
    L.push(k); try { localStorage.setItem(KLA, JSON.stringify(L)); } catch (e) {}
    return k;
  }
  function ata(s, a, id) {
    try { const m = hvGetBookmarks(), key = s + ':' + a; if (!m[key]) return; m[key].kl = id; localStorage.setItem('hv_bookmarks', JSON.stringify(m)); } catch (e) {}
  }

  /* Yer imi eklenince: konusunu bul → klasöre koy → altta küçük "… klasörüne eklendi · Değiştir" */
  function bagla() {
    const sor = window.hvImKlasorSor;
    if (typeof sor !== 'function' || sor._oto) return;
    window.hvImKlasorSor = function (s, a, tasi) {
      if (tasi) return sor.apply(this, arguments);   // 📁 ile elle taşıma: her zaman sor
      const otoAcik = (() => { try { return localStorage.getItem('hv_im_oto') !== '0'; } catch (e) { return true; } })();
      const yap = () => {
        const konu = otoAcik ? konuBul(s, a) : null;
        if (!konu) return sor.call(this, s, a, 0);
        const k = klasorIcin(konu, true); ata(s, a, k.id);
        bilgi(s, a, k);
        try { if (APP_STATE.currentPage === 'yerimleri' && window.hvImKlasorSec) window.hvImKlasorSec(''); } catch (e) {}
      };
      if (!window.DIYANET_MEAL && typeof hvMealHazir === 'function') hvMealHazir().then(yap, yap); else yap();
    };
    window.hvImKlasorSor._oto = 1;
  }
  function bilgi(s, a, k) {
    let p = document.getElementById('ik-oto'); if (p) p.remove();
    p = document.createElement('div'); p.id = 'ik-oto'; p.className = 'ik-oto';
    p.innerHTML = `<span>⭐ ${esc(hvSurahName(s))} ${a} → <b>${esc(k.ik)} ${esc(k.ad)}</b></span><button>Değiştir</button>`;
    p.querySelector('button').onclick = () => { p.remove(); window.hvImKlasorSor(s, a, 1); };
    document.body.appendChild(p);
    requestAnimationFrame(() => p.classList.add('gor'));
    setTimeout(() => { p.classList.remove('gor'); setTimeout(() => p.remove(), 300); }, 4500);
  }
  const esc = (t) => String(t == null ? '' : t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  /* Mevcut klasörsüz yer imlerini tek dokunuşla düzenle */
  window.hvImOtoDuzenle = async () => {
    try { if (!window.DIYANET_MEAL && typeof hvMealHazir === 'function') await hvMealHazir(); } catch (e) {}
    const m = hvGetBookmarks(), L = klasorler(); let n = 0;
    Object.values(m).forEach((x) => {
      if (x.kl && L.some((k) => k.id === x.kl)) return;
      const konu = konuBul(x.surah, x.ayah); if (!konu) return;
      const k = klasorIcin(konu, true); x.kl = k.id; n++;
    });
    try { localStorage.setItem('hv_bookmarks', JSON.stringify(m)); } catch (e) {}
    try { hvToast(n ? '📁 Düzenlendi' : 'Düzenlenecek yer imi yok', n ? `${n} yer imi konusunun klasörüne kondu.` : ''); } catch (e) {}
    try { if (window.hvImKlasorSec) window.hvImKlasorSec(''); } catch (e) {}
  };
  window.hvImOtoAyar = () => {
    let acik = true; try { acik = localStorage.getItem('hv_im_oto') !== '0'; localStorage.setItem('hv_im_oto', acik ? '0' : '1'); } catch (e) {}
    try { hvToast(acik ? 'Otomatik klasör kapalı' : 'Otomatik klasör açık', acik ? 'Yer imi eklerken klasörü sen seçersin.' : 'Yer imi konusunun klasörüne kendiliğinden gider.'); } catch (e) {}
    try { if (window.hvImKlasorSec) window.hvImKlasorSec(''); } catch (e) {}
  };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', () => setTimeout(bagla, 60)); else setTimeout(bagla, 60);
})();
