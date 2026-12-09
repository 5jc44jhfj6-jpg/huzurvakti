/* ═══════════════════════════════════════════════════════════════
   v74.1 — SÛRE / DUA ÖĞREN: ADIM ADIM (5 adım)
   Dua & Sûre Öğren'de bir sûre/dua açılınca artık önce "🎓 Adım adım" gelir (eski "Tamamı" ve "Parça" duruyor).
     1 Dinle        : tamamını hocadan 2 kez dinle (okunan kelime dolar)
     2 Âyet âyet    : her âyet kendi ekranında, büyük Arapça + okunuş + anlam; Dinle · Yavaş · 3 kez · Sen oku
     3 Birleştir    : 1 → 1+2 → 1+2+3 … hepsi
     4 Kendini dene : okunuş gizli (baş harfler), takılınca kelimeye dokun; Takıldım / Bildim
     5 Tamam        : "öğrendim" işaretlenir; yarın, 3 gün, 1 hafta sonra kısa tekrar (Öğren listesinde + bildirim)
   Veri ve ses features.js'teki hvEzKayit / hvOgOynat ile aynı (yeni indirme yok).
   Kayıt: hv_ogad_<anahtar> = {adim, i, k, takil:[]}, tekrar takvimi hv_og_tekrar = {anahtar:{tur, ad, zaman, seviye}}.
   ═══════════════════════════════════════════════════════════════ */
(function () {
  const ADIMLAR = [
    ['🎧', 'Hepsi bir arada', 'Son olarak tamamını baştan sona dinle ve hocayla birlikte oku.'],
    ['🧩', 'Âyet âyet', 'Her âyeti ayrı ayrı öğren: dinle, yavaşlat, tekrar et, sonra sen oku.'],
    ['🔗', 'Birleştir', 'Öğrendiklerini ekleyerek oku: 1, sonra 1+2, sonra 1+2+3…'],
    ['🎯', 'Kendini dene', 'Okunuş gizli. Arapçaya bakarak sesli oku; takıldığın kelimeye dokun.'],
    ['🌟', 'Tamam', '']
  ];
  const TEKRAR_GUN = [1, 3, 7];
  // v74.2: sıra âyet âyet başlar, "hepsi bir arada" en sonda (iç numaralar: 1 hepsi, 2 âyet, 3 birleştir, 4 dene, 5 tamam)
  const SIRA = [2, 3, 4, 1, 5];
  const yer = (a) => SIRA.indexOf(a) + 1;
  const yk = (k, d) => { try { const v = localStorage.getItem(k); return v === null ? d : JSON.parse(v); } catch (e) { return d; } };
  const yz = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} };
  const esc = (t) => String(t == null ? '' : t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const K = () => (typeof hvEzKayit !== 'undefined' ? hvEzKayit : null);
  const P = () => (K() ? K().parcalar : []);
  const anah = () => 'hv_ogad_' + K().anahtar;
  let S = null;   // {adim, i, k, takil:[], dinleme, acik:{}}
  function durumYukle() { const d = yk(anah(), null) || {}; S = { adim: d.adim || 2, i: d.i || 0, k: d.k || 1, takil: d.takil || [], dinleme: 0, acik: {}, tur: 0 }; }
  function durumYaz() { yz(anah(), { adim: S.adim, i: S.i, k: S.k, takil: S.takil }); }
  const sesVar = () => P().some((p) => p.ses);

  /* ── ses ── */
  let calan = '';   // hangi düğme çalıyor
  function dur() { try { hvOgDurdur(); } catch (e) {} yavasKapat(); calan = ''; dugmeTazele(); }
  function yavasKapat() { try { const s = hvOgSesNesnesi(); s.defaultPlaybackRate = 1; s.playbackRate = 1; } catch (e) {} }
  function liste(idx, yavas) {
    return idx.map((i) => { const p = P()[i]; if (!p || !p.ses) return null; const x = Object.assign({ i }, p.ses); if (yavas) { x.kisa = false; if (typeof x.bas !== 'number') x.bas = 0; } return x; }).filter(Boolean);
  }
  function cal(ad, idx, ayar) {
    if (calan === ad) { dur(); return; }
    dur();
    const L = liste(idx, ayar && ayar.yavas); if (!L.length) return;
    if (ayar && ayar.yavas) { try { const s = hvOgSesNesnesi(); s.defaultPlaybackRate = 0.75; s.playbackRate = 0.75; s.preservesPitch = true; } catch (e) {} }
    hvOgOynat(L, {
      tekrar: (ayar && ayar.tekrar) || 1,
      onBasla: () => { calan = ad; dugmeTazele(); },
      onSira: (k, x) => vurgula(x.i),
      onIlerle: (oran, k) => { const x = L[k]; if (x) doldur(oran, x.i); },
      onBitti: () => { const f = ayar && ayar.bitti; yavasKapat(); calan = ''; dugmeTazele(); vurgula(-1); if (f) f(); },
      onDur: () => { yavasKapat(); calan = ''; dugmeTazele(); vurgula(-1); },
      onHata: () => { yavasKapat(); calan = ''; dugmeTazele(); try { hvToast('🔇 Ses açılamadı', 'İnternet bağlantını kontrol et.'); } catch (e) {} }
    });
  }
  function vurgula(i) {
    document.querySelectorAll('#ad-kok .ad-ayet').forEach((e) => { const on = Number(e.dataset.i) === i; e.classList.toggle('calan', on); if (!on && i >= 0) e.querySelectorAll('.gecti').forEach((w) => { if (Number(e.dataset.i) > i) w.classList.remove('gecti'); }); });
    if (i < 0) document.querySelectorAll('#ad-kok .gecti').forEach((w) => w.classList.remove('gecti'));
    const el = document.querySelector(`#ad-kok .ad-ayet[data-i="${i}"]`); if (el && document.querySelectorAll('#ad-kok .ad-ayet').length > 1) { try { el.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); } catch (e) {} }
  }
  const harf = (x) => Math.max(1, String(x.textContent || '').replace(/[ؐ-ًؚ-ٰٟۖ-ۭـ\s'’`\-·.,;:!?()"“”]/g, '').length);
  function doldur(oran, i) {
    const r = Math.max(0, Math.min(1, oran || 0));
    document.querySelectorAll(`#ad-kok .ad-ayet[data-i="${i}"] .ad-ar, #ad-kok .ad-ayet[data-i="${i}"] .ad-ok`).forEach((el) => {
      const w = [...el.querySelectorAll('.ad-w')]; if (!w.length) return;
      if (!el._h || el._h.length !== w.length) el._h = w.map(harf);
      const top = el._h.reduce((a, b) => a + b, 0), konum = r * top; let bas = 0;
      w.forEach((x, m) => { x.classList.toggle('gecti', r > 0 && bas <= konum); bas += el._h[m]; });
    });
  }
  function dugmeTazele() { document.querySelectorAll('#ad-kok [data-ses]').forEach((b) => b.classList.toggle('on', b.dataset.ses === calan)); }
  const kel = (t) => String(t || '').trim().split(/\s+/).filter(Boolean).map((k) => `<span class="ad-w">${esc(k)}</span>`).join(' ');
  function ayetHtml(i, ek) {
    const p = P()[i]; if (!p) return '';
    return `<div class="ad-ayet ${ek || ''}" data-i="${i}" onclick="hvAdAyetDokun(${i})">
      <div class="ad-ar" dir="rtl">${kel(p.ar)}</div>
      ${p.ok ? `<div class="ad-ok">${kel(p.ok)}</div>` : ''}
      ${p.tr && (ek === 'tek' || i === 0 || (P()[i - 1] || {}).tr !== p.tr) ? `<div class="ad-tr">${esc(p.tr)}</div>` : ''}</div>`;
  }
  window.hvAdAyetDokun = (i) => { if (S && S.adim === 3) cal('tek' + i, [i]); };

  /* ── çizim ── */
  function cubuk() {
    const y = yer(S.adim);
    // v74.3: adımlar adıyla görünür, istediğine dokunup geri/ileri gidilir
    const KISA = { 2: 'Âyet âyet', 3: 'Birleştir', 4: 'Dene', 1: 'Hepsi', 5: 'Bitti' };
    return `<div class="ad-cubuk">${SIRA.map((a, n) => `<i class="${n + 1 < y ? 'on' : n + 1 === y ? 'su' : ''}" onclick="hvAdAdim(${a})" title="${ADIMLAR[a - 1][1]}"></i>`).join('')}</div>
      <div class="ad-sekme">${SIRA.map((a, n) => `<button class="${a === S.adim ? 'on' : n + 1 < y ? 'gecti' : ''}" onclick="hvAdAdim(${a})">${n + 1}. ${KISA[a]}</button>`).join('')}</div>
      <div class="ad-bas"><b>${ADIMLAR[S.adim - 1][0]} ${y}. adım · ${ADIMLAR[S.adim - 1][1]}</b>${ADIMLAR[S.adim - 1][2] ? `<small>${ADIMLAR[S.adim - 1][2]}</small>` : ''}</div>`;
  }
  function sesYok() { return sesVar() ? '' : '<div class="ad-not">Bu dua Kur\'an\'dan olmadığı için hoca sesi yok. Okunuşa bakarak sesli tekrar et.</div>'; }
  function ciz() {
    const kutu = document.getElementById('ez-step'); if (!kutu || !K() || !S) return;
    const N = P().length;
    let h = cubuk() + sesYok();
    if (S.adim === 1) {
      h += `<div class="ad-tum">${P().map((_, i) => ayetHtml(i)).join('')}</div>
        <div class="ad-kont"><button data-ses="tum" onclick="hvAdCal('tum')">▶ Tamamını dinle</button><button data-ses="tumy" onclick="hvAdCal('tumy')">🐢 Yavaş</button></div>
        <div class="ad-ipucu">Hocayla birlikte sesli oku. Takılmadan okuyabiliyorsan öğrendin demektir.</div>
        <button class="ad-ileri" onclick="hvAdBitir()">✓ Hepsini okudum, bitir</button>`;
    } else if (S.adim === 2) {
      const i = Math.min(S.i, N - 1);
      h += `<div class="ad-no">${P()[i].besmele ? 'Besmele' : (P()[i].no ? P()[i].no + '. âyet' : (i + 1) + '. parça')} · ${i + 1} / ${N}</div>
        <div class="ad-nokta">${P().map((_, n) => `<b class="${n < i ? 'on' : n === i ? 'su' : ''}" onclick="hvAdGit(${n})"></b>`).join('')}</div>
        ${ayetHtml(i, 'tek')}
        ${sesVar() ? `<div class="ad-kont4"><button data-ses="d" onclick="hvAdCal('d')"><i>▶</i>Dinle</button><button data-ses="y" onclick="hvAdCal('y')"><i>🐢</i>Yavaş</button><button data-ses="u" onclick="hvAdCal('u')"><i>🔁</i>3 kez</button><button data-ses="s" onclick="hvAdCal('s')"><i>🗣️</i>Sen oku</button></div>
          <div class="ad-senoku" id="ad-senoku"></div>` : ''}
        <div class="ad-iki"><button class="ad-geri" onclick="hvAdGit(${i - 1})" ${i === 0 ? 'disabled' : ''}>←</button><button class="ad-ileri" onclick="hvAdGit(${i + 1})">${i === N - 1 ? 'Hepsini öğrendim → Birleştir' : 'Bu âyeti öğrendim →'}</button></div>`;
    } else if (S.adim === 3) {
      const k = Math.max(1, Math.min(S.k, N));
      // v74.2: düğmeler hep üstte (aşağı inmeye gerek yok); okunan âyetler altında, sıradakiler en altta soluk
      h += `<div class="ad-no">Şimdi: ${k === 1 ? '1' : Array.from({ length: k }, (_, n) => n + 1).join(' + ')} birlikte · ${k} / ${N}</div>
        <div class="ad-ust-dug">
          ${sesVar() ? `<div class="ad-kont"><button data-ses="b" onclick="hvAdCal('b')">▶ Bunları dinle</button><button data-ses="by" onclick="hvAdCal('by')">🐢 Yavaş</button></div>` : ''}
          <div class="ad-iki"><button class="ad-geri" onclick="hvAdBirGeri()" title="Bir âyet geri">←</button><button class="ad-ileri" onclick="hvAdBirlestir()">${k >= N ? 'Akıcı okudum → Kendini dene' : 'Akıcı okudum, bir âyet ekle →'}</button></div>
        </div>
        <div class="ad-ipucu">Önce dinle, sonra kendin sesli oku. Bir âyete dokunursan yalnız o okunur.</div>
        <div class="ad-tum">${P().map((_, i) => ayetHtml(i, i < k - 1 ? '' : i === k - 1 ? 'yeni' : 'soluk')).join('')}</div>`;
    } else if (S.adim === 4) {
      const sira = S.tur ? S.takil.slice() : P().map((_, n) => n);
      if (!S.sira || S.sira.join() !== sira.join()) { S.sira = sira; S.j = 0; }
      const i = S.sira[Math.min(S.j, S.sira.length - 1)], p = P()[i];
      const gizli = String(p.ok || '').trim().split(/\s+/).filter(Boolean).map((w, n) => {
        const acik = S.acik[i + ':' + n];
        const bas = w.match(/^[^A-Za-zÇĞİÖŞÜÂÎÛçğıöşüâîû]*[A-Za-zÇĞİÖŞÜÂÎÛçğıöşüâîû]?/)[0];
        return acik ? `<span class="ad-g acik">${esc(w)}</span>` : `<span class="ad-g" onclick="hvAdAc(${i},${n})">${esc(bas)}<u>${'·'.repeat(Math.max(1, Math.min(6, w.length - bas.length)))}</u></span>`;
      }).join(' ');
      h += `<div class="ad-no">${S.tur ? '🔁 Takıldıkların · ' : ''}${S.j + 1} / ${S.sira.length}</div>
        <div class="ad-ayet tek" data-i="${i}"><div class="ad-ar" dir="rtl">${kel(p.ar)}</div><div class="ad-gizli">${gizli || '<i>Okunuş yok</i>'}</div></div>
        <div class="ad-ipucu">Arapçaya bakıp sesli oku. Takıldığın kelimeye dokun → açılır.</div>
        <div class="ad-kont"><button onclick="hvAdHepsiniAc(${i})">👁️ Göster</button>${p.ses ? `<button data-ses="t" onclick="hvAdCal('t')">▶ Dinle</button>` : ''}</div>
        <div class="ad-iki"><button class="ad-takil" onclick="hvAdDene(false)">😕 Takıldım</button><button class="ad-ileri" onclick="hvAdDene(true)">✓ Bildim</button></div>`;
    } else {
      const T = yk('hv_og_tekrar', {})[K().anahtar];
      h += `<div class="ad-bitti"><div class="ad-yildiz">🌟</div><h3>${esc(K().baslik)} öğrendin!</h3>
        <p>Kalıcı olması için kısa tekrarlar hatırlatılacak (her biri 1 dakika).</p>
        <div class="ad-takvim">${TEKRAR_GUN.map((g, n) => `<div class="${T && T.seviye > n ? 'on' : ''}"><b>${g === 1 ? 'Yarın' : g === 3 ? '3 gün' : '1 hafta'}</b>${T && T.seviye > n ? '✓ yapıldı' : 'sonra'}</div>`).join('')}</div>
        <button class="ad-ileri" onclick="hvAdAdim(4)">🎯 Bir kez daha dene</button>
        <button class="ad-ikincil" onclick="renderEzber()">← Listeye dön</button></div>`;
    }
    kutu.innerHTML = `<div id="ad-kok">${h}</div>`;
    dugmeTazele();
  }

  /* ── eylemler ── */
  window.hvAdCal = (n) => {
    const N = P().length, hepsi = P().map((_, i) => i);
    if (n === 'tum' || n === 'tumy') cal(n, hepsi, { yavas: n === 'tumy', bitti: () => { S.dinleme++; ciz(); } });
    else if (n === 'd') cal(n, [S.i]);
    else if (n === 'y') cal(n, [S.i], { yavas: true });
    else if (n === 'u') cal(n, [S.i], { tekrar: 3 });
    else if (n === 's') senOku(3);
    else if (n === 'b' || n === 'by') cal(n, hepsi.slice(0, Math.min(S.k, N)), { yavas: n === 'by' });
    else if (n === 't') { const i = S.sira[S.j]; cal(n, [i]); }
  };
  // Sen oku: hoca okur → aynı süre kadar sessiz bekler (sen tekrar et) → 3 tur
  function senOku(tur) {
    if (calan === 's') { dur(); const k = document.getElementById('ad-senoku'); if (k) k.innerHTML = ''; return; }
    const i = S.i; let kalan = tur, t0 = 0;
    const tur1 = () => {
      const k = document.getElementById('ad-senoku'); if (k) k.innerHTML = `<span>🎧 Dinle… (${tur - kalan + 1}/${tur})</span>`;
      t0 = Date.now();
      cal('s_ic', [i], { bitti: () => {
        if (!S || S.adim !== 2 || S.i !== i) return;
        const sure = Math.max(2500, Math.min(20000, Date.now() - t0));
        calan = 's'; dugmeTazele();
        const k2 = document.getElementById('ad-senoku');
        if (k2) { k2.innerHTML = `<span>🗣️ Şimdi sen oku…</span><div class="ad-sure"><i style="animation-duration:${sure}ms"></i></div>`; }
        clearTimeout(window._adSO);
        window._adSO = setTimeout(() => { if (calan !== 's') return; kalan--; if (kalan > 0) tur1(); else { calan = ''; dugmeTazele(); const k3 = document.getElementById('ad-senoku'); if (k3) k3.innerHTML = '<span>✓ Güzel! İstersen bir tur daha.</span>'; } }, sure);
      } });
      calan = 's'; dugmeTazele();
    };
    tur1();
  }
  window.hvAdAdim = (n) => { dur(); if (n === 2 && S.adim !== 2 && S.i >= P().length) S.i = P().length - 1; S.adim = Math.max(1, Math.min(5, n)); if (n === 3) S.k = Math.max(1, S.k || 1); if (n === 4) { S.tur = 0; S.j = 0; S.acik = {}; S.takil = []; S.sira = null; } durumYaz(); ciz(); ust(); };
  window.hvAdBirGeri = () => { dur(); if (S.k > 1) { S.k--; durumYaz(); ciz(); } else { S.i = P().length - 1; hvAdAdim(2); } };
  window.hvAdBitir = () => { dur(); bitir(); };
  window.hvAdGit = (i) => { dur(); const N = P().length; if (i >= N) { hvAdAdim(3); S.k = 1; durumYaz(); ciz(); return; } S.i = Math.max(0, i); durumYaz(); ciz(); };
  window.hvAdBirlestir = () => { dur(); const N = P().length; if (S.k >= N) { hvAdAdim(4); return; } S.k++; durumYaz(); ciz(); try { const u = document.querySelector('#ad-kok .ad-ust-dug'); if (u) u.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); } catch (e) {} };
  window.hvAdAc = (i, n) => { S.acik[i + ':' + n] = 1; ciz(); };
  window.hvAdHepsiniAc = (i) => { String(P()[i].ok || '').split(/\s+/).forEach((_, n) => { S.acik[i + ':' + n] = 1; }); ciz(); };
  window.hvAdDene = (bildi) => {
    dur();
    const i = S.sira[S.j];
    if (!bildi && S.takil.indexOf(i) < 0) S.takil.push(i);
    if (bildi && S.tur) S.takil = S.takil.filter((x) => x !== i);
    S.j++;
    if (S.j >= S.sira.length) {
      if (S.takil.length && !S.tur) { S.tur = 1; S.sira = null; S.acik = {}; try { hvToast('🔁 Takıldıkların tekrar', S.takil.length + ' âyet bir daha gelecek.'); } catch (e) {} }
      else if (S.takil.length && S.tur) { S.sira = null; S.acik = {}; }
      else { hvAdAdim(1); try { hvToast('🎧 Son adım', 'Şimdi hepsi bir arada.'); } catch (e) {} return; }
    }
    durumYaz(); ciz();
  };
  function bitir() {
    S.adim = 5; durumYaz();
    try { if (!hvEzOgrenildiMi(K().anahtar)) hvEzOgrendimDegistir(); } catch (e) {}
    const T = yk('hv_og_tekrar', {}), o = T[K().anahtar];
    if (!o) T[K().anahtar] = { tur: K().tur, ad: K().baslik, seviye: 0, zaman: gunSonra(TEKRAR_GUN[0]) };
    else if (o.zaman <= Date.now() + 3600000 && o.seviye < TEKRAR_GUN.length) { o.seviye++; o.zaman = o.seviye < TEKRAR_GUN.length ? gunSonra(TEKRAR_GUN[o.seviye] - TEKRAR_GUN[o.seviye - 1]) : 0; }
    yz('hv_og_tekrar', T);
    try { if (typeof scheduleNativePrayerNotifications === 'function') setTimeout(scheduleNativePrayerNotifications, 500); } catch (e) {}
    ciz(); ust();
  }
  function gunSonra(g) { const d = new Date(); d.setDate(d.getDate() + g); d.setHours(20, 0, 0, 0); return d.getTime(); }

  /* Ekranın üstündeki görünüm düğmeleri: 🎓 Adım adım · 📖 Tamamı · 🧩 Parça */
  function ust() {
    const sw = document.querySelector('.ez-gorunum'); if (!sw) return;
    if (!document.getElementById('ez-g-adim')) {
      const b = document.createElement('button'); b.id = 'ez-g-adim'; b.className = 'seg-btn'; b.innerHTML = '🎓 Adım adım';
      b.onclick = () => window.hvEzGorunumSec('adim'); sw.insertBefore(b, sw.firstChild);
      const t = document.getElementById('ez-g-tam'); if (t) t.innerHTML = '📖 Tamamı';
      const p = document.getElementById('ez-g-parca'); if (p) p.innerHTML = '🧩 Parça';
    }
    const adim = window._adGorunum === 'adim';
    sw.querySelectorAll('.seg-btn').forEach((x) => x.classList.toggle('active', adim ? x.id === 'ez-g-adim' : x.id === (hvEzGorunum === 'parca' ? 'ez-g-parca' : 'ez-g-tam')));
  }
  function bagla() {
    const eskiAc = window.hvEzAc, eskiG = window.hvEzGorunumSec;
    if (typeof eskiAc !== 'function' || eskiAc._ad) return;
    window.hvEzAc = async function () {
      const r = await eskiAc.apply(this, arguments);
      try {
        if (!K() || !document.getElementById('ez-step')) return r;
        durumYukle(); window._adGorunum = yk('hv_ogad_gorunum', 'adim');
        ust();
        if (window._adGorunum === 'adim') ciz();
        // sesler sonradan hazır olursa (internet yavaş) düğmeler gelsin
        const k0 = K(); setTimeout(() => { if (K() === k0 && window._adGorunum === 'adim' && !calan && document.getElementById('ad-kok')) ciz(); }, 2500);
      } catch (e) { console.warn('Adım adım:', e); }
      return r;
    };
    window.hvEzAc._ad = 1;
    window.hvEzGorunumSec = function (g) {
      dur();
      if (g === 'adim') { window._adGorunum = 'adim'; yz('hv_ogad_gorunum', 'adim'); if (!S) durumYukle(); ciz(); ust(); return; }
      window._adGorunum = g; yz('hv_ogad_gorunum', g);
      const r = eskiG.apply(this, arguments); ust(); return r;
    };
    // Listeye dönerken sesi durdur
    const eskiR = window.renderEzber;
    try { const n = window.navigateTo; if (typeof n === 'function' && !n._ad) { window.navigateTo = function (id) { if (id !== 'ezber' && calan) dur(); const r = n.apply(this, arguments); if (id === 'ezber') setTimeout(tekrarKarti, 60); return r; }; window.navigateTo._ad = 1; } } catch (e) {}
    if (typeof eskiR === 'function' && !eskiR._ad) { window.renderEzber = function () { if (calan) dur(); const son = K(); const r = eskiR.apply(this, arguments); setTimeout(tekrarKarti, 30); if (son) setTimeout(() => listeyeKonumlan(son), 120); return r; }; window.renderEzber._ad = 1; }
  }

  /* v74.4: "Listeye dön" → liste başına değil, açtığın sûrenin/duanın olduğu yere */
  function listeyeKonumlan(k) {
    try {
      const ad = k.baslik, b = [...document.querySelectorAll('#ezber-root [onclick*="hvEzAc"]')].filter((x) => !x.closest('.ez2-devam, .ad-tekrar') && !x.classList.contains('ez2-devam')).find((x) => (x.getAttribute('onclick') || '').indexOf("'" + ad.replace(/'/g, "\\'") + "'") >= 0 || (x.getAttribute('onclick') || '').indexOf(ad) >= 0);
      if (!b) return;
      b.scrollIntoView({ block: 'center', behavior: 'auto' });
      b.classList.add('ad-son-acilan'); setTimeout(() => b.classList.remove('ad-son-acilan'), 1800);
    } catch (e) {}
  }

  /* Öğren listesinin üstünde: tekrar zamanı gelenler */
  function tekrarKarti() {
    const kok = document.getElementById('ezber-root'); if (!kok || document.getElementById('ad-tekrar')) return;
    const T = yk('hv_og_tekrar', {}), simdi = Date.now();
    const gelen = Object.keys(T).filter((k) => T[k].zaman && T[k].zaman <= simdi + 6 * 3600000);
    if (!gelen.length) return;
    const d = document.createElement('div'); d.id = 'ad-tekrar'; d.className = 'ad-tekrar';
    d.innerHTML = `<b>🔁 Bugün tekrar zamanı</b><small>Unutmaman için 1 dakikalık tekrar</small>
      <div>${gelen.map((k) => `<button onclick="hvAdTekrarAc('${k}')">${esc(T[k].ad)}</button>`).join('')}</div>`;
    kok.insertBefore(d, kok.firstChild);
  }
  window.hvAdTekrarAc = async (k) => {
    const T = yk('hv_og_tekrar', {})[k]; if (!T) return;
    yz('hv_ogad_gorunum', 'adim');
    await window.hvEzAc(T.tur, T.ad);
    try { S.adim = 4; S.tur = 0; S.j = 0; S.acik = {}; S.takil = []; S.sira = null; durumYaz(); ciz(); ust(); } catch (e) {}
  };
  window.hvAdTekrarlar = () => yk('hv_og_tekrar', {});

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', () => setTimeout(bagla, 50)); else setTimeout(bagla, 50);
})();
