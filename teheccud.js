/* v77.6 — Teheccüd Namazı
   • Ana sayfa bandı: yatsı girdiği andan imsaka kadar vakit şeridinde görünür
     (vakit girmeden önce "Bu gece Teheccüd · 02:25 – 06:44 · 7 sa sonra", içinde "Teheccüd vakti girdi · imsaka …").
     Teheccüd başlangıcı = akşam + gecenin (akşam→imsak) üçte ikisi; yani gecenin son üçte biri (uygulamanın İmsakiye hesabıyla aynı).
   • Teheccüd sayfası: İsrâ 79 (Diyanet meali), vakti, rekât sayısı, adım adım kılınışı, dualar (dokununca Arapça + okunuş).
   Kaynak: Diyanet İlmihali / Hanefî fıkhı; İslam ve İhsan, Yeni Şafak, Milliyet rehberleri karşılaştırıldı. */
(function () {
  const e = (x) => (typeof hvEsc === 'function' ? hvEsc(x) : String(x));
  const p2 = (n) => String(n).padStart(2, '0');
  const hm = (d) => p2(d.getHours()) + ':' + p2(d.getMinutes());

  function gunVakit(gun) {
    try {
      const u = APP_STATE.userLocation; if (!u) return null;
      const g = getCachedDay(u.lat, u.lng, gun); if (!g || !g.t) return null;
      return applyOffsets(g.t, g.s);
    } catch (x) { return null; }
  }
  const an = (gun, s) => { if (!s) return null; const [h, m] = String(s).split(':').map(Number); const d = new Date(gun); d.setHours(h, m, 0, 0); return d; };

  /* Bu gecenin teheccüd bilgisi. Yatsıdan imsaka kadar dolu döner, gündüz null. */
  function durum(simdi) {
    simdi = simdi || new Date();
    const bugun = new Date(simdi); bugun.setHours(0, 0, 0, 0);
    const dun = new Date(bugun); dun.setDate(dun.getDate() - 1);
    const yarin = new Date(bugun); yarin.setDate(yarin.getDate() + 1);
    const tB = gunVakit(bugun); if (!tB) return null;
    let aksam, yatsi, imsak;
    const imsakBugun = an(bugun, tB.Fajr);
    if (imsakBugun && simdi < imsakBugun) {            // gece yarısından sonra: dünün gecesi
      const tD = gunVakit(dun) || tB;   // dünün vakitleri önbellekte yoksa bugününki (1-2 dk fark)
      aksam = an(dun, tD.Maghrib); yatsi = an(dun, tD.Isha); imsak = imsakBugun;
    } else {
      const tY = gunVakit(yarin);
      aksam = an(bugun, tB.Maghrib); yatsi = an(bugun, tB.Isha);
      imsak = tY ? an(yarin, tY.Fajr) : (imsakBugun ? new Date(imsakBugun.getTime() + 864e5) : null);
    }
    if (!aksam || !yatsi || !imsak) return null;
    const bas = new Date(aksam.getTime() + Math.round((imsak - aksam) * 2 / 3 / 60000) * 60000);
    return { aksam, yatsi, bas, imsak, gece: simdi >= yatsi && simdi < imsak, girdi: simdi >= bas && simdi < imsak };
  }
  window.hvTeheccudDurum = durum;

  const sure = (ms) => { const dk = Math.max(0, Math.round(ms / 60000)); const s = Math.floor(dk / 60), d = dk % 60; return s ? (s + ' sa' + (d ? ' ' + d + ' dk' : '')) : (d + ' dk'); };

  /* ── Ana sayfa bandı ── */
  function bant() {
    const serit = document.getElementById('ozel-gun-serit'); if (!serit) return;
    const d = durum();
    let b = serit.querySelector('.th-bant');
    const ua = serit.querySelector('.ua-bant');
    const h0 = serit.offsetHeight;
    if (d && d.gece) {
      const simdi = new Date();
      const bas = d.girdi ? 'Teheccüd vakti girdi' : 'Bu gece Teheccüd';
      const alt = d.girdi ? 'İmsaka ' + sure(d.imsak - simdi) + ' · ' + hm(d.imsak) + '\'e kadar'
        : hm(d.bas) + ' – ' + hm(d.imsak) + ' · ' + sure(d.bas - simdi) + ' sonra';
      const html = '<span class="th-ay">🌙</span><span class="th-m"><b>' + bas + '</b><small>' + alt + '</small></span><span class="th-g">Nasıl kılınır ›</span>';
      if (!b) {
        b = document.createElement('button'); b.type = 'button'; b.className = 'th-bant';
        b.onclick = () => { try { navigateTo('teheccud'); } catch (x) {} };
        serit.prepend(b);
      }
      if (b.innerHTML !== html) b.innerHTML = html;
      b.setAttribute('aria-label', bas + '. ' + alt);
      if (ua) ua.style.display = 'none';
      serit.style.display = '';
    } else {
      if (b) b.remove();
      if (ua) ua.style.display = '';
      if (!serit.children.length) serit.style.display = 'none';
    }
    if (serit.offsetHeight !== h0) setTimeout(() => { try { if (window.hvYaAyetSigdir) window.hvYaAyetSigdir(); } catch (x) {} }, 60);
  }
  window.hvTeheccudBant = bant;
  // Şerit her yeniden çizildiğinde bant da yerine konsun; ayrıca dakikada bir kalan süre güncellensin
  const kur = () => {
    try {
      if (typeof hvEkVakitleriCiz === 'function' && !hvEkVakitleriCiz.__th) {
        const eski = hvEkVakitleriCiz;
        const yeni = function (t) { const r = eski.apply(this, arguments); try { bant(); } catch (x) {} return r; };
        yeni.__th = true; window.hvEkVakitleriCiz = yeni;
      }
    } catch (x) {}
    bant(); setInterval(bant, 30000);
    document.addEventListener('visibilitychange', () => { if (!document.hidden) bant(); });
    if (window.FEATURE_ROUTES) window.FEATURE_ROUTES['teheccud'] = ciz;
  };

  /* ── Teheccüd sayfası ── */
  const DUA = (ad) => { try { return (typeof SIFIRDAN_NAMAZ_DUALARI !== 'undefined' ? SIFIRDAN_NAMAZ_DUALARI : []).find(x => x.ad === ad) || null; } catch (x) { return null; } };
  const d = (ad, yazi) => DUA(ad) ? '<button class="th-dua" onclick="hvThDua(this,\'' + ad.replace(/'/g, "\\'") + '\')">' + e(yazi || ad) + '</button>' : '<b>' + e(yazi || ad) + '</b>';
  window.hvThDua = function (btn, ad) {
    const li = btn.closest('li') || btn.parentNode;
    const var_ = li.querySelector('.th-dua-ac[data-ad="' + ad + '"]');
    if (var_) { var_.remove(); btn.classList.remove('on'); return; }
    const x = DUA(ad); if (!x) return;
    const k = document.createElement('div'); k.className = 'th-dua-ac'; k.dataset.ad = ad;
    k.innerHTML = x.satirlar.filter(s => !s.not || !/cenaze/i.test(s.not)).map(s => '<div class="th-ar" dir="rtl" lang="ar">' + s.ar + '</div><div class="th-ok">' + e(s.ok) + (s.not ? ' <i>(' + e(s.not) + ')</i>' : '') + '</div>').join('');
    li.appendChild(k); btn.classList.add('on');
  };
  const ayet = (s, a, yazi, etiket) => '<div class="pb-sec" onclick="hvAyetSecGit ? hvAyetSecGit(' + s + ',' + a + ') : openSurahAt(' + s + ',' + a + ')"><p data-s="' + s + '" data-a="' + a + '">' + e(yazi) + '</p><small>' + e(etiket) + ' ›</small></div>';

  function ciz() {
    const c = document.getElementById('teheccud-content'); if (!c) return;
    const simdi = durum();
    const t = (simdi && simdi.gece) ? simdi : durum(new Date(new Date().setHours(23, 59, 0, 0)));   // içinde bulunulan ya da bu akşamın gecesi
    const geceSatir = t ? '<div class="th-vakit"><div><small>Bu gece teheccüd vakti</small><b>' + hm(t.bas) + ' – ' + hm(t.imsak) + '</b></div><div><small>Yatsı</small><b>' + hm(t.yatsi) + '</b></div></div>' +
      (simdi && simdi.girdi ? '<div class="th-simdi">🌙 Şu an teheccüd vakti — imsaka ' + sure(simdi.imsak - new Date()) + '</div>' : '') : '';
    c.innerHTML =
      '<div class="pb-bas th-bas"><div class="pb-ar">صَلَاةُ التَّهَجُّد</div><h2>Teheccüd Namazı</h2><div class="pb-lk">Gece namazı · Peygamberimizin ﷺ hiç terk etmediği namaz</div></div>' +
      '<div class="pb-kart"><div class="pb-bk">Kur\'an\'da</div>' +
        ayet(17, 79, 'Gecenin bir kısmında da uyanarak sana mahsus fazla bir ibadet olmak üzere teheccüd namazı kıl ki, Rabbin seni Makam-ı Mahmud\'a ulaştırsın.', 'İsrâ 17/79') +
        '<div class="pb-ays">' +
          '<button class="pb-ay" onclick="hvAyetSecGit(73,2)">Müzzemmil 73/2-4</button>' +
          '<button class="pb-ay" onclick="hvAyetSecGit(32,16)">Secde 32/16</button>' +
          '<button class="pb-ay" onclick="hvAyetSecGit(51,17)">Zâriyât 51/17-18</button>' +
        '</div></div>' +
      (geceSatir ? '<div class="pb-kart"><div class="pb-bk">Bu gece</div>' + geceSatir + '<p class="th-not">Gecenin son üçte biri: akşamdan imsaka kadar olan sürenin son üçte biri. Bulunduğun yerin vakitlerine göre her gece yeniden hesaplanır.</p></div>' : '') +
      '<div class="pb-kart"><div class="pb-bk">Bilinmesi gerekenler</div>' +
        '<div class="th-bilgi"><b>Nedir?</b><p>Gece bir süre uyuduktan sonra kalkılarak kılınan nafile (sünnet) namazdır. Peygamberimiz ﷺ bu namazı hiç terk etmezdi.</p></div>' +
        '<div class="th-bilgi"><b>Vakti</b><p>Yatsıdan sonra bir miktar uyuyup kalkınca kılınır; imsak vaktine kadar devam eder. En faziletli zamanı gecenin son üçte biridir.</p></div>' +
        '<div class="th-bilgi"><b>En faziletli vakit hangisi?</b><p>Gecenin <b>son üçte biri</b>dir. Peygamberimiz ﷺ şöyle buyurmuştur: <i>"Rabbimiz her gece, gecenin son üçte biri kalınca dünya semasına iner ve: Bana dua eden yok mu, duasını kabul edeyim; benden isteyen yok mu, vereyim; benden bağışlanma dileyen yok mu, bağışlayayım, buyurur."</i> <small class="th-kaynak">(Buhârî, Müslim)</small></p>' +
        '<p class="th-ek">Bir hadiste de Allah\'a en sevimli gece namazının Hz. Dâvûd\'un namazı olduğu bildirilir: Gecenin yarısını uyur, üçte birini namazla geçirir, altıda birini yine uyurdu. <small class="th-kaynak">(Buhârî, Müslim)</small></p></div>' +
        '<div class="th-bilgi"><b>Kaç rekât?</b><p>En az 2 rekâttır. İkişer ikişer kılınır ve her iki rekâtta selam verilir. Genellikle 8 rekât tavsiye edilir; 12 rekâta kadar kılınabilir.</p></div>' +
      '</div>' +
      '<div class="pb-kart"><div class="pb-bk">Nasıl kılınır? · 2 rekât</div>' +
        '<div class="th-rekat"><h3><span>1</span>Birinci rekât</h3><ol class="th-adim">' +
          '<li><b>Niyet:</b> "Niyet ettim Allah rızası için iki rekât teheccüd namazı kılmaya"</li>' +
          '<li><b>İftitah tekbiri:</b> "Allâhu Ekber" denilerek eller bağlanır</li>' +
          '<li>' + d('Sübhâneke') + ' okunur</li>' +
          '<li>' + d('Eûzü – Besmele', 'Eûzü – Besmele') + ' çekilir</li>' +
          '<li><b>Fâtiha</b> okunur</li>' +
          '<li><b>Zamm-ı sûre:</b> en az 3 kısa âyet ya da 1 uzun âyet okunur</li>' +
          '<li><b>Rükû:</b> 3 kez "Sübhâne Rabbiye\'l-azîm" ' + d('Rükû – Secde Tesbihleri', 'tesbihler') + '</li>' +
          '<li><b>Doğrulma:</b> "Semiallâhu limen hamideh", sonra "Rabbenâ leke\'l-hamd"</li>' +
          '<li><b>Secde:</b> 3 kez "Sübhâne Rabbiye\'l-a\'lâ"; kısa oturuş; ikinci secde</li>' +
        '</ol></div>' +
        '<div class="th-rekat"><h3><span>2</span>İkinci rekât</h3><ol class="th-adim">' +
          '<li>Ayağa kalkılır; <b>Sübhâneke ve Eûzü okunmaz</b>, yalnız <b>Besmele</b> çekilir</li>' +
          '<li><b>Fâtiha</b> ve <b>zamm-ı sûre</b> okunur</li>' +
          '<li><b>Rükû</b>, doğrulma ve <b>iki secde</b> birinci rekâttaki gibi yapılır</li>' +
          '<li><b>Oturuşta:</b> ' + d('Ettehiyyâtü') + ', ' + d('Allâhümme Salli') + ', ' + d('Allâhümme Bârik') + ', ' + d('Rabbenâ Âtinâ') + ' ve ' + d('Rabbenâğfirlî') + ' okunur</li>' +
          '<li><b>Selam:</b> önce sağa, sonra sola "Esselâmü aleyküm ve rahmetullâh"</li>' +
        '</ol></div>' +
        '<p class="th-not">💡 4, 6 ya da 8 rekât kılacaksan bu iki rekâtı aynı şekilde tekrarla. Duaların adına dokununca Arapçası ve okunuşu açılır.</p>' +
      '</div>' +
      '<div class="pb-kart pb-ders"><div class="pb-bk">Namazdan sonra</div><ul class="pb-ul">' +
        '<li>Dua ve istiğfar edilir; gecenin bu vakti duaların kabulüne en yakın vakittir.</li>' +
        '<li>Vitir namazını yatsıda kılmadıysan teheccüdden sonra kılarsın.</li>' +
      '</ul></div>' +
      '<div class="ilm-not">Kaynak: Diyanet İlmihali (Hanefî). Âyet meâlleri Diyanet İşleri Başkanlığı\'na aittir. Teheccüd saati yaklaşık değerdir.</div>';
    // seçili âyet meâli Diyanet'ten (yedek metin zaten yazılı)
    try { (window.hvMealHazir ? hvMealHazir() : Promise.resolve()).then(() => c.querySelectorAll('.pb-sec p[data-s]').forEach(p => { const m = window.hvMeal ? hvMeal(+p.dataset.s, +p.dataset.a) : ''; if (m) p.textContent = m; })); } catch (x) {}
  }
  window.hvTeheccudCiz = ciz;

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', () => setTimeout(kur, 50)); else setTimeout(kur, 50);
})();
