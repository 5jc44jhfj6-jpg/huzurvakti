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
  /* v77.1 · HER ÂYETİN KONUSU: 114 sûre, 6236 âyet, pasaj pasaj elle ayrıldı (sûrenin akışına göre; ör. Tekvîr 1-14 kıyamet sahnesi → Ölüm ve Âhiret).
     Biçim: sûre başına "başlangıçÂyetiKod" listesi — bir sonraki başlangıca kadar geçerli. Kelime arama artık kullanılmıyor (saçma eşleşiyordu). */
  const AYET_KONU_KOD = {"nm": ["Namaz", "🕌"], "or": ["Oruç", "🌙"], "zk": ["Zekât ve Sadaka", "🤲"], "hc": ["Hac", "🕋"], "du": ["Dua", "🙏"], "zi": ["Zikir ve Kalp Huzuru", "📿"], "tv": ["Allah'ın Birliği", "☝️"], "ah": ["Ölüm ve Âhiret", "⏳"], "kr": ["Kur'an Hakkında", "📖"], "pg": ["Peygamberimiz", "🌹"], "tk": ["Tevekkül", "🕊️"], "sb": ["Sabır", "🌿"], "zo": ["Zorluk ve Kolaylık", "🌅"], "to": ["Tövbe ve Bağışlanma", "💧"], "su": ["Şükür", "✨"], "ri": ["Rızık", "🌾"], "ab": ["Anne ve Baba", "👪"], "ev": ["Evlilik ve Aile", "💍"], "ye": ["Yetim, Yoksul ve Komşu", "🏘️"], "ad": ["Adalet", "⚖️"], "em": ["Emanet ve Söz", "🤝"], "ti": ["Helal Kazanç ve Ticaret", "🪙"], "gs": ["Güzel Söz ve Davranış", "💬"], "ki": ["Kibir ve Alçakgönüllülük", "🌱"], "af": ["Affetmek ve Öfke", "🌊"], "gi": ["Gıybet, Zan ve Alay", "🤐"], "is": ["İsraf ve Ölçülülük", "🍃"], "do": ["Doğruluk ve Şahitlik", "🧭"], "ic": ["İçki ve Kumar", "🚫"], "il": ["İlim ve Okumak", "🎓"], "ya": ["Yaratılış ve Kâinat", "🌌"], "ks": ["Peygamber Kıssaları", "📜"], "in": ["İnkâr ve Münafıklık", "⚠️"], "ek": ["Ehl-i Kitap", "📚"], "cs": ["Savaş ve Cihad", "🛡️"], "hk": ["Miras ve Hukuk", "🏛️"], "hh": ["Helal ve Haram", "🍇"], "im": ["İman ve Takva", "💚"]};
  const AYET_KONU = "1du|1im 6in 21tv 23kr 25ah 26in 28ya 30ks 40ek 49ks 74ek 122ks 142nm 152zi 153sb 158hc 159in 163tv 164ya 165tv 168hh 174in 177im 178hk 183or 186du 187or 188ti 189hc 190cs 196hc 201du 202hc 204in 208im 214zo 215zk 216cs 219ic 220ye 221ev 238nm 240ev 243ks 254zk 255tv 256im 258ks 261zk 275ti 284tv 285im 286du|1kr 8du 10in 14im 18tv 21ek 26tv 28im 31pg 33ks 64ek 81ks 83im 86in 92zk 93ek 96hc 98ek 102im 111ek 121cs 130ti 133im 134af 135to 137im 139cs 159af 160tk 161cs 173tk 174cs 176in 181ek 190ya 192du 195im 200sb|1ev 2ye 11hk 15hk 17to 19ev 29ti 31to 32hk 34ev 36ab 37in 43nm 44ek 58em 60in 71cs 86gs 87tv 88in 92hk 94cs 101nm 104cs 105ad 116tv 127ev 131tv 135ad 136im 137in 153ek 163ks 166kr 167ek 172im 176hk|1hh 5ev 6nm 7em 8ad 9im 12ek 20ks 27ks 33hk 41ek 51in 59ek 87hh 89em 90ic 93im 94hc 98im 101im 106do 109ks|1ya 4in 12tv 25in 27ah 33pg 37in 51to 56tv 59tv 68in 71tv 74ks 91kr 95ya 104kr 118hh 122in 141is 142hh 151im 154kr 158im 161tv|1kr 4ah 10ks 23du 24ks 26im 31is 32hh 34ah 54ya 59ks 172tv 175in 187ah 189tv 199af 200im 203kr 205zi|1im 5cs 20im 29im 30in 41cs 49in 56cs|1cs 17nm 19im 25cs 30ek 36hk 38cs 51tk 52cs 58zk 61in 71im 73in 88cs 90in 111im 113ks 115tv 117to 119do 120cs 122il 123cs 124in 128pg|1kr 3ya 7ah 11in 15kr 21in 24ah 31tv 37kr 42ah 57kr 59hh 61tv 62im 65tv 71ks 94im 98ks 104tv|1kr 5tv 9sb 12kr 25ks 111im 114nm 115sb 116ks 120tk|1kr 4ks 102pg 109ks|1kr 2ya 5in 8tv 12ya 14tv 19im 25in 26ri 27zi 30kr|1kr 5ks 7su 8ks 18ah 24gs 28in 31nm 32su 35du 42ah|1in 16ya 26ks 45ah 49to 51ks 85ya 87kr 94pg|1tv 3ya 22in 41sb 43kr 45tv 51tv 56in 61tv 63kr 65ya 70tv 75ya 80su 84ah 90ad 91em 93im 101kr 106im 112su 114hh 120ks 124ek 125gs 126sb|1pg 2ek 9kr 11im 22tv 23ab 25to 26ye 27is 31ev 33hk 34em 35ti 36il 37ki 39tv 49ah 53gs 54tv 61ks 66su 71ah 73pg 78nm 80du 82kr 83in 85il 86kr 90in 101ks 105kr 110du|1kr 9ks 23im 25ks 27kr 28im 29ah 32ks 45ah 54in 60ks 99ah 109kr 110tv|1ks 59ah 64tv 66ah 73in 88tv 96im|1kr 9ks 25du 29ks 99ah 113kr 114il 115ks 128in 130sb 131im 132nm 133in|1in 16tv 30ya 34ah 36in 48ks 92im 95ah 107pg 108tv|1ah 3in 5ya 8in 17ah 25hc 38cs 42ks 49pg 58cs 61ya 67tv 77nm 78im|1im 12ya 23ks 51im 63in 78tv 93du 99ah 116tv 118du|1hk 11gi 27gs 30ev 35tv 36nm 39in 41ya 47in 51im 58ev 62pg|1tv 4in 11ah 20pg 21ah 35ks 41in 45ya 55tv 61ya 63gs 68to 72gs 74du 75gs 77du|1kr 10ks 192kr 213pg 221in|1kr 7ks 59tv 67ah 76kr 82ah 91tv|1ks 47kr 58in 62ah 71ya 74ah 76ks 85pg 88tv|1zo 12in 14ks 41tv 45nm 46ek 50in 56sb 60ri 61tv 64ah 65in 69sb|1tv 8in 11ah 17zi 19ya 28tv 33ri 38zk 40tv 43ah 46ya 52kr 54ya 55ah 58sb|1im 6in 8ah 10ya 12ks 13tv 14ab 16il 17nm 18ki 20su 22tk 23in 25tv 31su 33ah|1kr 4ya 10ah 15nm 18ah 23ks 26in|1tk 4hk 7ks 9cs 21pg 22cs 28ev 35im 36pg 41zi 45pg 49ev 56pg 57gi 59ev 60in 63ah 69do 72em|1tv 3ah 10ks 22tv 28pg 31ah 34ri 40ah 43kr 51ah|1tv 4in 9ya 15tv 19il 27ya 28il 29im 31kr 36ah 40tv|1kr 13ks 33ya 45ah 69kr 71su 74in 77ah|1tv 11ah 75ks 149tv 171pg|1in 17ks 49ah 65pg 71ks|1tv 7su 9il 10sb 11im 21ya 22kr 24ah 36tk 42ah 43tv 53to 60ah|1to 4in 7du 10ah 21ks 55sb 56ah 60du 61ya 69ah 79su 82ks|1kr 6tv 9ya 13ks 19ah 30im 33gs 37ya 41kr 47ah|1tv 7kr 8tv 13im 16ah 27ri 29ya 36im 40af 44ah 49ev 51kr|1kr 5in 9ya 15in 26ks 29in 46ks 66ah 81tv|1kr 9ah 17ks 34ah 58kr|1ya 7in 12ya 14af 16ek 21ah|1tv 7kr 15ab 17ah 21ks 33ah 35sb|1im 4cs 10ah 16in 33cs 36zk|1pg 11in 18cs 28pg|1pg 6do 7im 9ad 11gi 13ki 14im|1ah 36ks 38ya 39sb 41ah|1ah 15im 20ri 24ks 47ya 50tv 57ri 59in|1ah 29in 48sb|1pg 19tv 31to 33ah 42tv 56ah|1ah 9ks 43ah|1kr 5ya 31ah|1ah 57ya 75kr 83ah|1tv 7zk 13in 16im 18zk 20ah 21im 22zo 25ks 28im|1ev 5in 7gi 11gs 12zk 14in 22im|1cs 9im 11in 18im 21tv|1im 10ev 13im|1do 5ks 7kr 10cs 14ks|1pg 5ek 9nm|1in 9zk|1tv 5ah 11tk 14ev 16zk|1ev 2tk 4ev 7zo 8ks 11kr 12ya|1ev 7ah 8to 9cs 10ks|1ah 3ya 6ah 12im 15ri 16tv 23su 25ah|1pg 8in 17ks 34ah 48sb 51kr|1ks 13ah 38kr|1ah 19nm 36ah|1ks 10to 13ya 21ks|1ks 16nm 20pg|1nm 9sb 11ah 20nm|1pg 8ah 11in 26ah 49kr|1ah 16kr 20ah|1ya 4ah 8ye 11ah 23kr 24sb 25zi 27ah|1ah 20ya 29ah|1ah 6ya 17ah|1ah 15ks 27ya 34ah|1pg 17ya 33ah|1ah 15kr|1ah|1ti 7ah|1ah 20in|1ks 11ah 12tv 17ks 21kr|1ya 11kr 15sb|1zi 6kr 9im 16ah 18kr|1ah 17ya 21pg|1ah 6ks 15ye 21ah|1ya 11ye 19ah|1im 11ks|1ya 5zk|1zo 9ye 11su|1zo|1ya 7ah|1il 6in 19nm|1kr|1ek 6ah|1ah|1ah|1ah|1ah|1im|1gi|1ks|1ri|1ye|1pg|1tv|1to|1in|1tv|1du|1du";
  const _ak = {};
  AYET_KONU.split('|').forEach((t, i) => { _ak[i + 1] = t.split(' ').map((x) => { const m = /^(\d+)([a-z]+)$/.exec(x); return [Number(m[1]), m[2]]; }); });
  function ayetKonu(s, a) {
    const L = _ak[Number(s)]; if (!L) return null; let c = null;
    for (const [b, k] of L) { if (b <= a) c = k; else break; }
    const d = AYET_KONU_KOD[c]; return d ? { ad: d[0], ik: d[1] } : null;
  }
  window.hvAyetKonu = ayetKonu;
  const kucuk = (t) => String(t || '').toLocaleLowerCase('tr').replace(/[’]/g, "'");
  function konuBul(s, a) {
    const K = window.HV_KONU || [];
    for (const k of K) for (const r of (k.y || [])) if (r[0] === s && a >= r[1] && a <= r[2]) return { ad: k.ad, ik: k.ik, kesin: true };
    const ak = ayetKonu(s, a);   // v77.1: âyet konusu tablosu
    if (ak) { const k0 = K.find((x) => x.ad === ak.ad); return { ad: ak.ad, ik: (k0 && k0.ik) || ak.ik, kesin: false }; }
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
    // v77.1: önce birebir aynı ad; benzer ad yalnız kullanıcının kendi açtığı klasörde (ör. "Peygamber Kıssaları" artık "Peygamberimiz"e düşmez)
    let k = L.find((x) => kucuk(x.ad) === kucuk(konu.ad)) || L.find((x) => { if (x.oto) return false; const a = ilkKelime(x.ad); return a.length >= 4 && (a === ik || (a.length >= 5 && ik.startsWith(a))); });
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

  /* v77.1 · Bir kereye mahsus: OTOMATİK açılmış klasörlerdeki yer imleri yeni konu tablosuna göre yeniden yerleşir.
     Kullanıcının kendi açtığı klasörlere ve elle taşınanlara dokunulmaz; boşalan otomatik klasör silinir. */
  function yenidenYerlestir() {
    try {
      if (localStorage.getItem('hv_im_konu_v2') === '1') return;
      const m = hvGetBookmarks(), L = klasorler(), oto = new Set(L.filter((k) => k.oto).map((k) => k.id));
      let n = 0;
      Object.values(m).forEach((x) => {
        if (!x.kl || !oto.has(x.kl) || x.elle) return;
        const konu = konuBul(Number(x.surah), Number(x.ayah)); if (!konu) return;
        const k = klasorIcin(konu, true); if (k.id !== x.kl) { x.kl = k.id; n++; }
      });
      localStorage.setItem('hv_bookmarks', JSON.stringify(m));
      const dolu = new Set(Object.values(m).map((x) => x.kl));
      const L2 = klasorler().filter((k) => !k.oto || dolu.has(k.id));
      localStorage.setItem(KLA, JSON.stringify(L2));
      localStorage.setItem('hv_im_konu_v2', '1');
    } catch (e) {}
  }
  const basla = () => { bagla(); setTimeout(yenidenYerlestir, 1200); };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', () => setTimeout(basla, 60)); else setTimeout(basla, 60);
})();
