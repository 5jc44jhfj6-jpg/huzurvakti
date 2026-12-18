/* ═══════════════════════════════════════════════════════════════
   v75.6 — MUSHAF KİTAP GÖRÜNÜMÜ (Arapça, 604 sayfa)
   • Kur'an sekmesindeki "Mushaf" kutusu bunu açar; basılı mushafla aynı sayfalar.
   • Krem kâğıt, altın çerçeve; telefon dik: tek sayfa · yan/PC: açık kitap (çift sayfa).
   • Sola kaydır / sağ kenara dokun = sonraki sayfa (Kitap modu ile aynı).
   • Eski Mushaf ekranı (dinle, meâl, hatim düğmesi) duruyor: "Dinle" düğmesi sayfanın Arapçasını çalar ve sesli Mushaf ekranını açar.
   • Sayfa 1,5 sn açık kalınca okunan âyetler hatme/günlük hedefe yazılır (hvHatimIsaretle).
   ═══════════════════════════════════════════════════════════════ */
(function () {
  const SON = 604;
  const CUZ = [1, 22, 42, 62, 82, 102, 121, 142, 162, 182, 201, 222, 242, 262, 282, 302, 322, 342, 362, 382, 402, 422, 442, 462, 482, 502, 522, 542, 562, 582];
  const cuzBul = (p) => { let c = 1; CUZ.forEach((b, i) => { if (p >= b) c = i + 1; }); return c; };
  const al = (k, d) => { try { const v = localStorage.getItem(k); return v === null ? d : v; } catch (e) { return d; } };
  const yaz = (k, v) => { try { localStorage.setItem(k, String(v)); } catch (e) {} };
  const arNum = (n) => String(n).replace(/[0-9]/g, (d) => '٠١٢٣٤٥٦٧٨٩'[d]);
  const sureAd = (n) => { try { return hvSureAdi(n); } catch (e) { return String(n); } };
  const imler = () => { try { return JSON.parse(localStorage.getItem('hv_mushaf_marks') || '[]'); } catch (e) { return []; } };
  let kok = null, p = 1, cift = false, hatimT = null, gecmis = false, boyut = Number(al('hv_mk_boyut', '0')) || 0;

  const CSS = `
#mk{position:fixed;inset:0;z-index:15000;display:flex;flex-direction:column;background:radial-gradient(120% 90% at 50% 0%,#4a321c,#2a1b0f 60%,#1c120a);color:#f3dfb8;
  padding:env(safe-area-inset-top) env(safe-area-inset-right) env(safe-area-inset-bottom) env(safe-area-inset-left);opacity:0;transition:opacity .2s;-webkit-user-select:none;user-select:none}
#mk.ac{opacity:1}
#mk button{font:inherit;color:inherit;background:none;border:none;cursor:pointer;-webkit-tap-highlight-color:transparent}
.mk-ust{display:flex;align-items:center;gap:4px;padding:6px 8px;min-height:48px;font-family:Outfit,system-ui,sans-serif}
.mk-yb{width:40px;height:40px;border-radius:50%;display:flex;align-items:center;justify-content:center;font-size:19px;flex:none}
.mk-yb:active{background:rgba(255,255,255,.12)}
.mk-yb svg{width:22px;height:22px}
.mk-ad{flex:1;min-width:0;text-align:center;padding:4px;border-radius:10px;line-height:1.15}
.mk-ad b{display:block;font:600 16px var(--ya-serif,Lora,serif);color:#f6dca6;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.mk-ad small{font-size:11.5px;color:#cdb48c}
.mk-alan{flex:1;min-height:0;display:flex;justify-content:center;padding:2px 10px 4px;touch-action:pan-y}
.mk-kitap{display:flex;flex-direction:row-reverse;width:100%;max-width:1100px;height:100%;filter:drop-shadow(0 10px 22px rgba(0,0,0,.45))}
.mk-sayfa{position:relative;flex:1;min-width:0;background:linear-gradient(90deg,#f3e6c9,#fbf4e2 9%,#fdf8ec 50%,#fbf4e2 91%,#f3e6c9);color:#2a1a0c;border-radius:6px;padding:16px 14px 12px;display:flex;flex-direction:column;overflow:hidden}
.mk-cift .mk-sayfa:first-child{border-radius:0 6px 6px 0;box-shadow:inset 16px 0 20px -16px rgba(60,35,10,.4)}
.mk-cift .mk-sayfa:last-child{border-radius:6px 0 0 6px;box-shadow:inset -16px 0 20px -16px rgba(60,35,10,.4)}
.mk-cer{position:absolute;inset:7px;border:1.6px solid #c99a4b;border-radius:4px;pointer-events:none;box-shadow:inset 0 0 0 3px #fdf8ec,inset 0 0 0 4.2px rgba(201,154,75,.75)}
.mk-bas{position:relative;display:flex;justify-content:space-between;font:600 11px Outfit,system-ui,sans-serif;color:#9a6b2c;padding:2px 8px 6px;letter-spacing:.02em}
.mk-metin{position:relative;flex:1;min-height:0;overflow:hidden;direction:rtl;text-align:justify;text-align-last:center;font-family:'Amiri Quran','Amiri',serif;line-height:2.05;padding:0 6px;color:#24170a}
.mk-metin.tas{overflow-y:auto}
.mk-sb{display:block;text-align:center!important;text-align-last:center!important;word-spacing:0;letter-spacing:0;margin:4px 0 4px;padding:3px 0;font-size:.82em;color:#8a531f;border:1.4px solid #d6b06a;border-radius:6px;background:linear-gradient(90deg,rgba(226,189,115,.08),rgba(226,189,115,.32),rgba(226,189,115,.08))}
.mk-bes{display:block;text-align:center;font-size:.92em;color:#3a2714;margin:2px 0}
.mk-n{display:inline-flex;align-items:center;justify-content:center;min-width:1.45em;height:1.45em;margin:0 .15em;padding:0 .1em;border-radius:50%;border:1.2px solid #c99a4b;color:#8a531f;font-size:.62em;line-height:1;vertical-align:.12em}
.mk-alt{position:relative;text-align:center;font:600 12px var(--ya-serif,Lora,serif);color:#9a6b2c;padding-top:4px}
.mk-alt i{font-style:normal;color:#c99a4b}
.mk-im{position:absolute;top:0;left:14px;width:16px;height:26px;background:#b8432f;clip-path:polygon(0 0,100% 0,100% 100%,50% 76%,0 100%);display:none}
.mk-sayfa.im .mk-im{display:block}
.mk-yuk{margin:auto;font:15px Outfit,system-ui,sans-serif;color:#8a6a45;text-align:center;direction:ltr}
.mk-yuk button{margin-top:10px;padding:7px 14px;border-radius:999px;border:1.2px solid #c99a4b!important;color:#8a531f!important}
.mk-alt2{display:flex;align-items:center;gap:6px;padding:4px 10px 8px;font-family:Outfit,system-ui,sans-serif}
.mk-kay{flex:1;accent-color:#d9ad55}
.mk-say{font-size:12.5px;color:#e8cf9f;min-width:64px;text-align:center}
.mk-dug{padding:7px 12px;border-radius:999px;background:rgba(243,212,138,.14)!important;border:1px solid rgba(226,189,115,.45)!important;font-size:12.5px;font-weight:600;white-space:nowrap;color:#f6dca6!important}
.mk-cevir{animation:mkC .28s ease}
.mk-cevir.geri{animation-name:mkG}
@keyframes mkC{from{transform:translateX(-18px);opacity:.35}to{transform:none;opacity:1}}
@keyframes mkG{from{transform:translateX(18px);opacity:.35}to{transform:none;opacity:1}}
.mk-pan{position:absolute;left:0;right:0;top:0;bottom:0;z-index:5;background:rgba(20,12,6,.55);display:none;align-items:flex-end}
.mk-pan.ac{display:flex}
.mk-pk{width:100%;max-height:78%;display:flex;flex-direction:column;background:#2a1c11;border-radius:22px 22px 0 0;padding:12px 14px calc(14px + env(safe-area-inset-bottom));border-top:1.5px solid rgba(226,189,115,.5)}
.mk-pk h4{margin:2px 0 10px;font:600 17px var(--ya-serif,Lora,serif);color:#f6dca6;text-align:center}
.mk-git{display:flex;gap:8px;margin-bottom:10px}
.mk-git input{flex:1;min-width:0;padding:10px 12px;border-radius:12px;border:1px solid rgba(226,189,115,.45);background:#3a2817;color:#fff;font-size:15px}
.mk-git button{padding:0 16px;border-radius:12px;background:linear-gradient(#f0d184,#c99a3c)!important;color:#2a1a0a!important;font-weight:700}
.mk-sl{overflow-y:auto;-webkit-overflow-scrolling:touch;display:grid;grid-template-columns:1fr 1fr;gap:6px}
.mk-sl button{display:flex;justify-content:space-between;align-items:center;padding:9px 10px;border-radius:11px;background:rgba(255,255,255,.05)!important;font-size:13.5px;text-align:left}
.mk-sl button small{color:#c9a96e;font-size:11.5px;margin-left:6px}
.mk-sl button.on{background:rgba(226,189,115,.22)!important}
.mk-boy{display:flex;align-items:center;justify-content:center;gap:14px;margin-bottom:10px}
.mk-boy button{width:46px;height:40px;border-radius:12px;background:rgba(255,255,255,.07)!important;font:600 16px Lora,serif}
body.dark-theme .mk-sayfa{background:linear-gradient(90deg,#2a1d12,#33241a 9%,#382819 50%,#33241a 91%,#2a1d12);color:#f3e3c4}
body.dark-theme .mk-cer{border-color:#8a6430;box-shadow:inset 0 0 0 3px #382819,inset 0 0 0 4.2px rgba(138,100,48,.7)}
body.dark-theme .mk-metin,body.dark-theme .mk-bes{color:#f3e3c4}
body.dark-theme .mk-sb,body.dark-theme .mk-n{color:#f0cf86}
`;

  const sablon = () => `<div class="mk-sayfa"><div class="mk-cer"></div><i class="mk-im"></i>
      <div class="mk-bas"><span class="mk-s"></span><span class="mk-c"></span></div>
      <div class="mk-metin"><div class="mk-yuk">Sayfa yükleniyor…</div></div>
      <div class="mk-alt"><i>❖</i> <span class="mk-no"></span> <i>❖</i></div></div>`;

  async function sayfaCiz(el, sp) {
    el.classList.toggle('im', imler().indexOf(sp) >= 0);
    el.querySelector('.mk-no').textContent = arNum(sp);
    el.querySelector('.mk-c').textContent = cuzBul(sp) + '. Cüz';
    const m = el.querySelector('.mk-metin');
    let rows;
    try { rows = await hvMushafSayfaGetir(sp); } catch (e) {
      if (!kok) return;
      m.innerHTML = `<div class="mk-yuk">Sayfa yüklenemedi.<br><small>İlk açılışta internet gerekir.</small><br><button onclick="hvMushafKitapGit(${p})">↻ Tekrar dene</button></div>`;
      return;
    }
    if (!kok || !el.isConnected) return;
    const sn = rows.map((r) => r.s).filter((x, i, a) => a.indexOf(x) === i);
    el.querySelector('.mk-s').textContent = sn.map(sureAd).join(' · ');
    let h = '';
    rows.forEach((r) => {
      let t = r.ar;
      if (r.v === 1) {
        h += `<span class="mk-sb">${r.sar}</span>`;
        if (r.s !== 1 && r.s !== 9) { const b = hvBesmeleAyir(t); if (b.besmele) { h += `<span class="mk-bes">${b.besmele}</span>`; t = b.kalan; } }
      }
      const k = t.lastIndexOf(' ');   // numara son kelimeden ayrılıp tek başına alt satıra düşmesin
      h += `${k > 0 ? t.slice(0, k + 1) : ''}<span style="white-space:nowrap">${k > 0 ? t.slice(k + 1) : t}<span class="mk-n">${arNum(r.v)}</span></span> `;
    });
    m.innerHTML = h;
    sigdir(m);
    el._rows = rows;
  }

  // yazıyı sayfaya sığdır: en büyük boyuttan küçült; kullanıcı büyüttüyse sayfa içinde kaydırılır
  function sigdir(m) {
    const gen = m.clientWidth || 300;
    let f = Math.max(17, Math.min(30, Math.round(gen / 15)));
    m.classList.remove('tas'); m.style.fontSize = f + 'px';
    while (f > 10 && m.scrollHeight > m.clientHeight + 1) { f -= 0.5; m.style.fontSize = f + 'px'; }
    if (boyut > 0) { m.style.fontSize = (f + boyut * 2) + 'px'; m.classList.add('tas'); }
  }

  function goster(yon) {
    if (!kok) return;
    cift = window.innerWidth > window.innerHeight && window.innerWidth >= 640;
    if (cift && p % 2 === 0) p -= 1;   // açık kitapta sağda tek, solda çift sayfa (mushaf düzeni)
    p = Math.max(1, Math.min(SON, p));
    yaz('hv_mushaf_page', p);
    const k = kok.querySelector('.mk-kitap');
    k.classList.toggle('mk-cift', cift);
    k.innerHTML = sablon() + (cift ? sablon() : '');
    k.classList.remove('mk-cevir', 'geri'); void k.offsetWidth;
    if (yon) { k.classList.add('mk-cevir'); if (yon < 0) k.classList.add('geri'); }
    const s = k.querySelectorAll('.mk-sayfa');
    sayfaCiz(s[0], p);
    if (cift) { if (p + 1 <= SON) sayfaCiz(s[1], p + 1); else s[1].style.visibility = 'hidden'; }
    const sonP = cift ? Math.min(SON, p + 1) : p;
    kok.querySelector('.mk-say').textContent = cift && sonP !== p ? `${p}-${sonP} / ${SON}` : `${p} / ${SON}`;
    kok.querySelector('.mk-kay').value = p;
    let ilk = 1; HV_SURE_SAYFA.forEach((b, i) => { if (b <= p) ilk = i + 1; });
    kok.querySelector('.mk-ad').innerHTML = `<b>${sureAd(ilk)}</b><small>Sayfa ${p} · ${cuzBul(p)}. Cüz</small>`;
    kok.querySelector('.mk-imb').textContent = imler().indexOf(p) >= 0 ? '★' : '☆';
    // ileri sayfaları önceden indir (internetsiz okumak için)
    setTimeout(() => { for (let i = 1; i <= 3; i++) if (p + i <= SON) hvMushafSayfaGetir(p + i).catch(() => {}); }, 600);
    // 1,5 sn açık kalınca okunan âyetleri hatme yaz
    clearTimeout(hatimT);
    hatimT = setTimeout(() => {
      if (!kok || typeof window.hvHatimIsaretle !== 'function') return;
      kok.querySelectorAll('.mk-sayfa').forEach((el) => {
        const g = {}; (el._rows || []).forEach((r) => { g[r.s] = g[r.s] ? [Math.min(g[r.s][0], r.v), Math.max(g[r.s][1], r.v)] : [r.v, r.v]; });
        Object.keys(g).forEach((s) => { try { window.hvHatimIsaretle(Number(s), g[s][0], g[s][1]); } catch (e) {} });
      });
    }, 12000);   /* v77.3: sayfa 12 sn açık kalınca okundu (1,5 sn çok kısaydı) */
  }

  const ileri = () => { const adim = cift ? 2 : 1; if (p + adim > SON) return; p += adim; goster(1); };
  const geri = () => { const adim = cift ? 2 : 1; if (p <= 1) return; p -= adim; goster(-1); };
  window.hvMushafKitapGit = (x) => { p = Number(x) || 1; panel(false); goster(0); };

  function panel(tur) {
    const pn = kok && kok.querySelector('.mk-pan'); if (!pn) return;
    if (!tur) { pn.classList.remove('ac'); return; }
    let ilk = 1; HV_SURE_SAYFA.forEach((b, i) => { if (b <= p) ilk = i + 1; });
    if (tur === 'liste') {
      pn.innerHTML = `<div class="mk-pk" onclick="event.stopPropagation()"><h4>Sayfaya ya da sûreye git</h4>
        <div class="mk-git"><input type="number" inputmode="numeric" min="1" max="604" placeholder="Sayfa no (1-604)" id="mk-gi"><button onclick="hvMushafKitapGit(document.getElementById('mk-gi').value)">Git</button></div>
        <div class="mk-sl">${HV_SURE_SAYFA.map((b, i) => `<button class="${i + 1 === ilk ? 'on' : ''}" onclick="hvMushafKitapGit(${b})"><span>${i + 1}. ${sureAd(i + 1).replace(/ Sûresi$/, '')}</span><small>s.${b}</small></button>`).join('')}</div></div>`;
      setTimeout(() => { const o = pn.querySelector('.mk-sl .on'); if (o) o.scrollIntoView({ block: 'center' }); }, 30);
    } else {
      pn.innerHTML = `<div class="mk-pk" onclick="event.stopPropagation()"><h4>Yazı boyutu</h4>
        <div class="mk-boy"><button onclick="hvMushafKitapBoyut(-1)">A−</button><span>${boyut ? '+' + boyut : 'Sayfaya sığdır'}</span><button onclick="hvMushafKitapBoyut(1)">A+</button></div>
        <div style="text-align:center;font-size:12.5px;color:#c9a96e">Büyütünce sayfanın içinde kaydırarak okursun.</div></div>`;
    }
    pn.classList.add('ac');
  }
  window.hvMushafKitapPanel = panel;
  window.hvMushafKitapBoyut = (d) => { boyut = Math.max(0, Math.min(6, boyut + d)); yaz('hv_mk_boyut', boyut); panel('boyut'); kok.querySelectorAll('.mk-metin').forEach(sigdir); };
  window.hvMushafKitapIm = () => {
    let m = imler(); m = m.indexOf(p) >= 0 ? m.filter((x) => x !== p) : m.concat([p]).sort((a, b) => a - b);
    yaz('hv_mushaf_marks', JSON.stringify(m));
    kok.querySelector('.mk-imb').textContent = m.indexOf(p) >= 0 ? '★' : '☆';
    kok.querySelector('.mk-sayfa').classList.toggle('im', m.indexOf(p) >= 0);
  };
  window.hvMushafKitapKlasik = () => { kapat(false); try { navigateTo('mushaf'); } catch (e) {} };
  // v75.6: "Dinle" → bu sayfanın ARAPÇASI hemen çalmaya başlar (meâl değil), sonra sesli Mushaf ekranı açılır
  window.hvMushafKitapDinle = () => {
    const el = kok && kok.querySelector('.mk-sayfa');
    const rows = el && el._rows;
    try { localStorage.setItem('hv_mushaf_mode', 'ar'); } catch (e) {}
    yaz('hv_mushaf_page', p);
    let calsin = false;
    try {
      if (rows && rows.length && typeof hvMvCal === 'function') {
        hvMvSira = rows.map((r) => r.n); hvMvRef = {}; rows.forEach((r) => { hvMvRef[r.n] = [r.s, r.v]; });
        hvMvCal(0);   // dokunuşun içinde başlasın (iPhone ses izni için)
        calsin = true;
      }
    } catch (e) {}
    kapat(true);
    try { history.replaceState(null, ''); } catch (e) {}
    try { navigateTo('mushaf'); } catch (e) {}
    if (!calsin) { setTimeout(() => { try { hvMushafGit(p, true); } catch (e) {} }, 300); return; }
    // ekran çizilince çalan âyet kaldığı yerden işaretlensin (çizim konumu sıfırlar)
    let son = 0, tur = 0;
    const t = setInterval(() => {
      tur++;
      try {
        if (hvMvKonum >= 0) son = hvMvKonum;
        const hazir = document.querySelector('#mushaf-root #mv-body .mv-ayah');
        if (hazir && hvMvKonum === -1) {
          hvMvKonum = son; hvMvCalisiyor = true;
          hvMvVurgula(hvMvSira[son]); hvMvDugmeTazele();
          clearInterval(t); return;
        }
      } catch (e) {}
      if (tur > 60) clearInterval(t);
    }, 100);
  };

  function kapat(sessiz) {
    if (!kok) return;
    clearTimeout(hatimT);
    window.removeEventListener('resize', boyutDegisti); window.removeEventListener('keydown', tus); window.removeEventListener('popstate', geriTus);
    const k = kok; kok = null; k.classList.remove('ac'); setTimeout(() => k.remove(), 200);
    if (gecmis && !sessiz) { gecmis = false; try { history.back(); } catch (e) {} } else gecmis = false;
    try { const pk = document.getElementById('page-kurandua'); if (pk && pk.classList.contains('active')) navigateTo('kurandua'); } catch (e) {}   // son okunan bilgisi tazelensin
  }
  window.hvMushafKitapKapat = () => kapat(false);
  function geriTus() { if (kok) { gecmis = false; kapat(true); } }
  let rT = null; function boyutDegisti() { clearTimeout(rT); rT = setTimeout(() => goster(0), 150); }
  function tus(e) { if (e.key === 'ArrowLeft') ileri(); else if (e.key === 'ArrowRight') geri(); else if (e.key === 'Escape') kapat(false); }

  window.hvMushafKitapAc = (sayfa) => {
    if (!document.getElementById('mk-stil')) { const st = document.createElement('style'); st.id = 'mk-stil'; st.textContent = CSS; document.head.appendChild(st); }
    if (kok) kapat(true);
    p = Number(sayfa) || parseInt(al('hv_mushaf_page', '1'), 10) || 1;
    kok = document.createElement('div'); kok.id = 'mk'; kok.lang = 'ar';
    kok.innerHTML = `
      <div class="mk-ust">
        <button class="mk-yb" onclick="hvMushafKitapKapat()" aria-label="Kapat"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M15 5l-7 7 7 7"/></svg></button>
        <button class="mk-ad" onclick="hvMushafKitapPanel('liste')"></button>
        <button class="mk-yb mk-imb" onclick="hvMushafKitapIm()" aria-label="Yer imi">☆</button>
        <button class="mk-yb" onclick="hvMushafKitapPanel('boyut')" aria-label="Yazı boyutu" style="font:600 17px Lora,serif">Aa</button>
      </div>
      <div class="mk-alan"><div class="mk-kitap"></div></div>
      <div class="mk-alt2"><input class="mk-kay" type="range" min="1" max="${SON}" value="1" aria-label="Sayfa"><span class="mk-say"></span><button class="mk-dug" onclick="hvMushafKitapDinle()">🎧 Dinle</button></div>
      <div class="mk-pan" onclick="hvMushafKitapPanel(false)"></div>`;
    document.body.appendChild(kok);
    requestAnimationFrame(() => kok && kok.classList.add('ac'));
    try { history.pushState({ mk: 1 }, ''); gecmis = true; } catch (e) {}
    window.addEventListener('resize', boyutDegisti); window.addEventListener('keydown', tus); window.addEventListener('popstate', geriTus);
    const alan = kok.querySelector('.mk-alan'); let x0 = 0, y0 = 0;
    alan.addEventListener('touchstart', (e) => { const t = e.touches[0]; x0 = t.clientX; y0 = t.clientY; }, { passive: true });
    alan.addEventListener('touchend', (e) => {
      const t = e.changedTouches[0], dx = t.clientX - x0, dy = t.clientY - y0;
      if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy) * 1.3) { if (dx < 0) ileri(); else geri(); e.preventDefault(); }
    });
    alan.addEventListener('click', (e) => {
      const r = alan.getBoundingClientRect(), x = (e.clientX - r.left) / r.width;
      if (x > 0.75) ileri(); else if (x < 0.25) geri();
    });
    kok.querySelector('.mk-kay').addEventListener('change', (e) => { p = Number(e.target.value); goster(0); });
    kok.querySelector('.mk-kay').addEventListener('input', (e) => { kok.querySelector('.mk-say').textContent = e.target.value + ' / ' + SON; });
    goster(0);
  };
})();
