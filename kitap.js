/* ═══════════════════════════════════════════════════════════════
   v73.8 — KİTAP GİBİ OKU (meâl, sayfa sayfa)
   • Sûre ekranındaki "Kitap" sekmesiyle açılır; mevcut okuma ekranına dokunmaz.
   • Telefon dik: tek sayfa · yan çevrilince ve bilgisayarda: açık kitap (çift sayfa).
   • Âyetler akışta, numara altın halkada; numara hep kendi âyetinin ilk kelimesiyle aynı satırda.
   • Okuma teması, yazı tipi, kalın/italik ve yazı boyutu okuma ekranıyla ortak (renk.js).
     Kitaba özel: çizgili sayfa (hv_kitap_cizgi).
   • Kaldığın yer hatırlanır (hv_kitap_yer = {s, a}); sayfa ekranda 1,5 sn kalınca
     sonu o sayfada biten âyetler hatme yazılır (yeni.js › hvHatimIsaretle).
   ═══════════════════════════════════════════════════════════════ */
(function () {
  const CIZ = 'hv_kitap_cizgi';
  // v74.6: Kur'an'ı İNİŞ SIRASINA göre okuyan için kitap da o sırayla ilerler; kaldığı yer iki sıra için ayrı tutulur
  const nuzul = () => { try { return localStorage.getItem('hv_sure_sira') === 'nuzul'; } catch (e) { return false; } };
  const yerAnah = () => nuzul() ? 'hv_kitap_yer_nuzul' : 'hv_kitap_yer';
  window.hvKitapYerAnahtar = yerAnah;
  const komsu = (no, yon) => (typeof window.hvSureKomsu === 'function' ? window.hvSureKomsu(no, yon) : ((no + yon >= 1 && no + yon <= 114) ? no + yon : 0));
  const sureSirali = () => { const L = sureler(); if (!nuzul() || !Array.isArray(window.hvNuzulListe)) return L; return window.hvNuzulListe.map((n) => L.find((x) => Number(x.id) === n)).filter(Boolean); };
  const yk = (k, d) => { try { const v = localStorage.getItem(k); return v === null ? d : JSON.parse(v); } catch (e) { return d; } };
  const yz = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} };
  const esc = (t) => String(t == null ? '' : t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const sureler = () => (typeof ALL_114_SURAHS !== 'undefined' ? ALL_114_SURAHS : []);
  const sure = (n) => sureler().find((x) => Number(x.id) === Number(n)) || { id: n, name: '', verse_count: 0, revelation_place: '' };
  const BESMELE = 'Rahmân ve Rahîm olan Allah’ın adıyla.';
  const rgba = (h, a) => { const m = /^#?([0-9a-f]{6})$/i.exec(h || ''); if (!m) return h; const n = parseInt(m[1], 16); return `rgba(${n >> 16 & 255},${n >> 8 & 255},${n & 255},${a})`; };

  /* ── stil ── */
  const CSS = `
#kt{position:fixed;inset:0;z-index:15000;display:flex;flex-direction:column;background:var(--kt-arka);color:var(--kt-ust-yazi);
  padding:env(safe-area-inset-top) env(safe-area-inset-right) env(safe-area-inset-bottom) env(safe-area-inset-left);opacity:0;transition:opacity .2s;-webkit-user-select:none;user-select:none;touch-action:pan-y}
#kt.ac{opacity:1}
#kt button{font:inherit;color:inherit;background:none;border:none;cursor:pointer;-webkit-tap-highlight-color:transparent}
.kt-ust{display:flex;align-items:center;gap:6px;padding:6px 8px;min-height:46px;font-family:Outfit,system-ui,sans-serif}
.kt-ust .kt-ad{flex:1;min-width:0;text-align:center;font-weight:600;font-size:15px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;padding:6px 4px;border-radius:10px}
.kt-ust .kt-ad small{font-weight:400;opacity:.7;font-size:12px;margin-left:6px}
.kt-yb{width:40px;height:40px;border-radius:50%;display:flex;align-items:center;justify-content:center;font-size:20px;flex:none}
.kt-yb:active,.kt-ust .kt-ad:active{background:rgba(255,255,255,.12)}
.kt-yb svg{width:22px;height:22px}
.kt-alan{flex:1;min-height:0;position:relative;display:flex;justify-content:center;align-items:stretch;padding:4px 10px 6px}
.kt-kitap{position:relative;display:flex;width:100%;max-width:1180px;height:100%}
.kt-cift .kt-kitap{box-shadow:0 10px 30px rgba(0,0,0,.35);border-radius:6px}
.kt-sayfa{position:relative;flex:1;min-width:0;display:flex;flex-direction:column;background:var(--kt-kagit);color:var(--kt-yazi);border-radius:5px;
  padding:18px 20px 10px;box-shadow:0 3px 14px rgba(0,0,0,.28);overflow:hidden}
.kt-cift .kt-sayfa{border-radius:5px 0 0 5px;box-shadow:inset -14px 0 18px -14px rgba(60,35,10,.35)}
.kt-cift .kt-sayfa+.kt-sayfa{border-radius:0 5px 5px 0;box-shadow:inset 14px 0 18px -14px rgba(60,35,10,.35)}
.kt-cift .kt-kitap::after{content:'';position:absolute;left:50%;top:0;bottom:0;width:1px;background:rgba(60,35,10,.25)}
.kt-bas{display:flex;justify-content:space-between;gap:8px;font-size:11px;font-style:italic;opacity:.62;border-bottom:1px solid var(--kt-cizgi);padding-bottom:5px;margin-bottom:10px;font-family:Lora,Georgia,serif;white-space:nowrap;overflow:hidden}
.kt-ic{flex:1;min-height:0;overflow:hidden;font-family:var(--kt-font);font-size:var(--kt-fs);line-height:var(--kt-lh);font-weight:var(--kt-kalin);font-style:var(--kt-italik);text-align:left;overflow-wrap:break-word}
.kt-ic p{margin:0}
#kt.kt-yasla .kt-ic p.kt-p{text-align:justify;text-align-last:left;-webkit-hyphens:auto;hyphens:auto}
.kt-no{text-align:center;font-size:12px;opacity:.6;padding-top:6px;font-family:Lora,Georgia,serif}
.kt-bos{background:var(--kt-kagit);opacity:.9}
.kt-s{white-space:nowrap}
.kt-d{display:inline-flex;align-items:center;justify-content:center;min-width:1.55em;height:1.55em;padding:0 .3em;margin:0 .3em 0 .08em;border-radius:.78em;border:1.3px solid var(--kt-vurgu);
  color:var(--kt-vurgu);background:var(--kt-daire);font:700 .66em/1 Lora,Georgia,serif;font-style:normal;vertical-align:.12em;box-sizing:border-box}
.kt-sb{text-align:center;margin:2px 0 12px;font-family:Lora,Georgia,serif;font-style:normal;font-weight:400;line-height:1.3}
.kt-sb .kt-cv{display:inline-block;border:1.5px solid var(--kt-vurgu);padding:7px 18px;border-radius:3px;background:var(--kt-daire)}
.kt-sb h3{margin:0;font-size:16px;letter-spacing:1px;font-weight:700;color:inherit}
.kt-sb small{display:block;font-size:11px;opacity:.7;margin-top:5px;font-style:italic}
.kt-bsm{text-align:center;font-style:italic;opacity:.85;margin:0 0 6px !important}
.kt-cizgili .kt-p{background-image:repeating-linear-gradient(to bottom,transparent 0,transparent calc(var(--kt-lhpx) - 2px),var(--kt-cizgi2) calc(var(--kt-lhpx) - 2px),var(--kt-cizgi2) calc(var(--kt-lhpx) - 1px),transparent calc(var(--kt-lhpx) - 1px),transparent var(--kt-lhpx))}
.kt-alt{display:flex;align-items:center;gap:8px;padding:4px 12px 8px;font-family:Outfit,system-ui,sans-serif;font-size:13px}
.kt-alt input{flex:1;accent-color:var(--kt-vurgu2);min-width:0}
.kt-alt span{min-width:64px;text-align:center;opacity:.85}
.kt-gec{animation:ktGec .22s ease-out}
.kt-gecg{animation:ktGecG .22s ease-out}
@keyframes ktGec{from{opacity:.35;transform:translateX(18px)}to{opacity:1;transform:none}}
@keyframes ktGecG{from{opacity:.35;transform:translateX(-18px)}to{opacity:1;transform:none}}
.kt-olc{position:fixed;left:-9999px;top:0;visibility:hidden;pointer-events:none}
.kt-pan{position:absolute;right:10px;top:calc(env(safe-area-inset-top) + 50px);z-index:3;width:min(300px,calc(100vw - 20px));background:#fffaf0;color:#2b1d14;border-radius:16px;
  box-shadow:0 12px 34px rgba(0,0,0,.35);padding:12px;font-family:Outfit,system-ui,sans-serif;display:none}
.kt-pan.ac{display:block}
.kt-pan .kt-sat{display:flex;align-items:center;gap:8px;padding:8px 4px;border-bottom:1px solid #eadfc8}
.kt-pan .kt-sat:last-child{border-bottom:none}
.kt-pan .kt-sat>span{flex:1;font-size:14px}
.kt-pan .kt-sat b{min-width:28px;text-align:center}
.kt-pan .kt-k{min-width:40px;height:36px;border-radius:10px;border:1.2px solid #d9c49a !important;background:#fbf3e3 !important;font-weight:700}
.kt-pan .kt-an{width:46px;height:26px;border-radius:13px;background:#d8ccb4 !important;position:relative}
.kt-pan .kt-an::after{content:'';position:absolute;left:3px;top:3px;width:20px;height:20px;border-radius:50%;background:#fff;transition:left .15s}
.kt-pan .kt-an.on{background:#b0812e !important}.kt-pan .kt-an.on::after{left:23px}
.kt-pan .kt-genis{width:100%;text-align:left;font-size:14px;padding:4px 0}
.kt-liste{position:absolute;inset:0;z-index:4;background:var(--kt-arka);display:none;flex-direction:column}
.kt-liste.ac{display:flex}
.kt-liste .kt-ls{flex:1;overflow:auto;padding:6px 12px 20px;display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:6px;align-content:start;-webkit-overflow-scrolling:touch}
.kt-liste .kt-ls button{text-align:left;padding:10px 12px;border-radius:12px;background:rgba(255,255,255,.08);font-family:Outfit,system-ui,sans-serif;font-size:14px}
.kt-liste .kt-ls button.on{background:var(--kt-vurgu2);color:#1b120b}
.kt-liste .kt-ls button small{opacity:.65;margin-right:6px}
.kt-liste .kt-ls button em{display:block;font-style:normal;font-size:11.5px;opacity:.62;margin-top:2px;line-height:1.25}
.kt-nz{grid-column:1/-1;font:600 13px Outfit,system-ui,sans-serif;padding:4px 2px}
.kt-sira{display:flex;gap:6px}.kt-sira button{flex:1;padding:9px 8px !important;border-radius:12px;background:rgba(255,255,255,.08) !important;text-align:center !important}.kt-sira button.on{background:var(--kt-vurgu2) !important;color:#1b120b}
.kt-yuk{margin:auto;opacity:.85;font-family:Outfit,system-ui,sans-serif;text-align:center;line-height:1.5}
.kt-tamb{display:none}
.kt-a.kt-sec{background:var(--kt-daire);box-shadow:0 0 0 2px var(--kt-daire);border-radius:4px}
.kt-d.kt-im{background:var(--kt-vurgu);color:var(--kt-kagit-renk,#fffaf0)}
.kt-am{position:fixed;z-index:5;left:50%;bottom:calc(env(safe-area-inset-bottom) + 64px);transform:translateX(-50%);width:min(420px,calc(100vw - 24px));background:#fffaf0;color:#2b1d14;border-radius:18px;
  box-shadow:0 14px 36px rgba(0,0,0,.4);padding:12px;font-family:Outfit,system-ui,sans-serif;animation:ktAm .18s ease-out}
@keyframes ktAm{from{opacity:0;transform:translate(-50%,10px)}to{opacity:1;transform:translate(-50%,0)}}
.kt-am b{display:block;font-size:14px;margin:0 4px 8px}
.kt-am .kt-amd{display:grid;grid-template-columns:repeat(4,1fr);gap:6px}
.kt-am .kt-amd button{display:flex;flex-direction:column;align-items:center;gap:4px;padding:10px 2px;border-radius:12px;background:#f6ecd8 !important;font-size:12px;white-space:nowrap;font-weight:600;color:#4a2e12 !important}
.kt-am .kt-amd button i{font-style:normal;font-size:20px;line-height:1}
.kt-am .kt-amd button.on{background:#e8c879 !important}
.kt-tamvar .kt-tamb{display:flex}
#kt.kt-tam .kt-ust,#kt.kt-tam .kt-alt{position:absolute;left:0;right:0;z-index:2;background:linear-gradient(var(--kt-arka),rgba(0,0,0,0));transition:opacity .35s}
#kt.kt-tam .kt-ust{top:0}
#kt.kt-tam .kt-alt{bottom:0;background:linear-gradient(rgba(0,0,0,0),var(--kt-arka))}
#kt.kt-tam.kt-gizle .kt-ust,#kt.kt-tam.kt-gizle .kt-alt{opacity:0;pointer-events:none}
#kt.kt-tam.kt-gizle{cursor:none}
#kt.kt-tam .kt-alan{padding:14px 18px}`;

  /* ── durum ── */
  const D = { s: 1, sayfalar: [], i: 0, cift: false, olc: null, isTm: 0, okundu: {}, boyutAnah: '' };
  let kok = null;

  function bilgi() {
    const b = (window.hvOkumaGorunumBilgi && window.hvOkumaGorunumBilgi()) || { z: '#fbf3e3', y: '#2b1d14', v: '#a0662a', ton: '#fbf3e3', doku: '', koyu: false, font: '', k: false, i: false, fs: 20 };
    return b;
  }
  function yaslaAcik() { const v = yk('hv_kitap_yasla', null); return v === null ? (window.innerWidth > window.innerHeight && window.innerWidth >= 600) : !!v; }
  function stilUygula() {
    const b = bilgi(), st = kok.style;
    const kisa = window.innerHeight < 520 && window.innerWidth > window.innerHeight;   // yan çevrilmiş telefon: sayfa alçak, yazı biraz küçülür
    const fs = Math.max(12, Math.min(32, Math.round(b.fs * (kisa ? 0.72 : 0.85) * 2) / 2));
    const lh = Math.round(fs * 1.7);
    st.setProperty('--kt-kagit', (b.doku ? b.doku + ', ' : '') + b.ton);
    st.setProperty('--kt-yazi', b.y);
    st.setProperty('--kt-kagit-renk', b.z);
    st.setProperty('--kt-vurgu', b.v);
    st.setProperty('--kt-vurgu2', b.koyu ? b.v : '#e2b45e');
    st.setProperty('--kt-daire', rgba(b.v, b.koyu ? 0.16 : 0.1));
    st.setProperty('--kt-cizgi', rgba(b.y, 0.18));
    st.setProperty('--kt-cizgi2', rgba(b.v, 0.38));
    st.setProperty('--kt-arka', b.koyu ? '#070605' : '#2a1c12');
    st.setProperty('--kt-ust-yazi', '#f3dfb8');
    st.setProperty('--kt-font', b.font || "'Lora', Georgia, serif");
    st.setProperty('--kt-kalin', b.k ? '700' : '400');
    st.setProperty('--kt-italik', b.i ? 'italic' : 'normal');
    st.setProperty('--kt-fs', fs + 'px');
    st.setProperty('--kt-lh', lh + 'px');
    st.setProperty('--kt-lhpx', lh + 'px');
    kok.classList.toggle('kt-cizgili', !!yk(CIZ, false));
    kok.classList.toggle('kt-yasla', yaslaAcik());   // iki yana yasla: varsayılan bilgisayar/yan ekranda açık, dar telefonda kapalı (boşluk açılmasın)
    if (!b.font) { try { if (!document.getElementById('kt-lora')) { const l = document.createElement('link'); l.id = 'kt-lora'; l.rel = 'stylesheet'; l.href = 'https://fonts.googleapis.com/css2?family=Lora:ital,wght@0,400;0,700;1,400;1,700&display=swap'; document.head.appendChild(l); } } catch (e) {} }
    return [fs, b.font, b.k, b.i, b.fs].join('|');
  }

  /* ── âyet listesi (Diyanet gruplu meâlleri tek parça: 2-4) ── */
  function ayetler(s) {
    const M = window.DIYANET_MEAL && window.DIYANET_MEAL[String(s)]; if (!M) return [];
    const G = (window.DIYANET_MEAL_GRUP && window.DIYANET_MEAL_GRUP[String(s)]) || [];
    const out = []; let a = 1;
    while (a <= M.length) {
      const g = G.find((x) => x[0] === a);
      if (g) { out.push({ b: g[0], s: g[1], no: g[0] + '-' + g[1], t: M[a - 1] || '' }); a = g[1] + 1; }
      else { out.push({ b: a, s: a, no: String(a), t: M[a - 1] || '' }); a++; }
    }
    return out;
  }

  /* ── sayfalama: ölçüm sayfası görünen sayfayla aynı boyutta ── */
  function olcSayfa() {
    const ref = kok.querySelector('.kt-sayfa:not(.kt-bos)') || kok.querySelector('.kt-sayfa');
    const r = ref.getBoundingClientRect();
    if (D.olc) D.olc.remove();
    const p = document.createElement('div'); p.className = 'kt-sayfa kt-olc';
    p.style.width = r.width + 'px'; p.style.height = r.height + 'px';
    p.innerHTML = '<div class="kt-bas"><span>x</span></div><div class="kt-ic"></div><div class="kt-no">0</div>';
    kok.appendChild(p); D.olc = p; return p.querySelector('.kt-ic');
  }
  function ayetSpan(a) { const sp = document.createElement('span'); sp.className = 'kt-a'; sp.dataset.b = a.b; sp.dataset.e = a.s; return sp; }
  function sayfala(s) {
    const ic = olcSayfa(), L = ayetler(s), S = sure(s), sayfalar = [];
    const tasti = () => ic.scrollHeight > ic.clientHeight + 1;
    let par = null, bitenler = [], ilk = null;
    const yeniP = () => { par = document.createElement('p'); par.className = 'kt-p'; ic.appendChild(par); };
    const kapat = () => { sayfalar.push({ html: ic.innerHTML, biten: bitenler, ilk }); ic.innerHTML = ''; bitenler = []; ilk = null; yeniP(); };
    // sûre başlığı + besmele
    ic.innerHTML = `<div class="kt-sb"><span class="kt-cv"><h3>${s} · ${esc(String(S.name).toLocaleUpperCase('tr'))} SÛRESİ</h3></span><small>${window.hvSureAnlam && window.hvSureAnlam(s) ? esc(window.hvSureAnlam(s)) + ' · ' : ''}${esc(S.revelation_place)}'de inmiştir · ${S.verse_count} âyet</small></div>` +
      (s !== 1 && s !== 9 ? `<p class="kt-bsm">${BESMELE}</p>` : '');
    yeniP();
    for (const a of L) {
      if (!ilk) ilk = a.b;
      const k = a.t.split(/\s+/).filter(Boolean);
      const sp = ayetSpan(a);
      sp.innerHTML = `<span class="kt-s"><span class="kt-d">${a.no}</span>${esc(k[0] || '')}</span>${k.length > 1 ? ' ' + esc(k.slice(1).join(' ')) : ''} `;
      par.appendChild(sp);
      if (!tasti()) { bitenler.push([a.b, a.s]); continue; }
      // sığmadı: kelime kelime en çok ne sığıyor (ikili arama)
      sp.remove();
      let lo = 0, hi = k.length - 1, en = 0;   // en: bu sayfaya sığan kelime sayısı (0 = hiç)
      const dene = (n) => { sp.innerHTML = `<span class="kt-s"><span class="kt-d">${a.no}</span>${esc(k[0])}</span>${n > 1 ? ' ' + esc(k.slice(1, n).join(' ')) : ''}`; par.appendChild(sp); const t = tasti(); sp.remove(); return !t; };
      while (lo < hi) { const m = (lo + hi + 1) >> 1; if (dene(m)) { lo = m; en = m; } else hi = m - 1; }
      if (en === 0 && dene(1)) en = 1;
      let kalan = k;
      if (en > 0 && en < k.length) {
        dene(en); par.appendChild(sp); kalan = k.slice(en);
        kapat();
        // kalan kelimeler sonraki sayfa(lar)a — çok uzun âyet birden çok sayfaya taşabilir
        while (kalan.length) {
          const sp2 = ayetSpan(a); par.appendChild(sp2);
          sp2.textContent = kalan.join(' ') + ' ';
          if (!tasti()) { bitenler.push([a.b, a.s]); if (!ilk) ilk = a.b; break; }
          let lo2 = 1, hi2 = kalan.length, en2 = 1;
          const dene2 = (n) => { sp2.textContent = kalan.slice(0, n).join(' '); return !tasti(); };
          while (lo2 < hi2) { const m = (lo2 + hi2 + 1) >> 1; if (dene2(m)) { lo2 = m; en2 = m; } else hi2 = m - 1; }
          dene2(en2); kalan = kalan.slice(en2); if (!ilk) ilk = a.b; kapat();
        }
      } else {
        // hiç sığmadı (ya da tamamı sığmadı ama ilk kelime de sığmadı) → âyet yeni sayfadan başlar
        if (ic.textContent.trim()) { if (ilk === a.b) ilk = null; kapat(); }
        ilk = a.b;
        sp.innerHTML = `<span class="kt-s"><span class="kt-d">${a.no}</span>${esc(k[0] || '')}</span>${k.length > 1 ? ' ' + esc(k.slice(1).join(' ')) : ''} `;
        par.appendChild(sp);
        if (tasti()) {   // yeni sayfaya da sığmıyor: bölerek
          sp.remove(); let kal = k.slice(0); let ilkParca = true;
          while (kal.length) {
            const sp3 = ayetSpan(a); par.appendChild(sp3);
            const yaz = (n) => { sp3.innerHTML = ilkParca ? `<span class="kt-s"><span class="kt-d">${a.no}</span>${esc(kal[0])}</span>${n > 1 ? ' ' + esc(kal.slice(1, n).join(' ')) : ''} ` : esc(kal.slice(0, n).join(' ')) + ' '; };
            yaz(kal.length); if (!tasti()) { bitenler.push([a.b, a.s]); break; }
            let lo3 = 1, hi3 = kal.length, en3 = 1;
            while (lo3 < hi3) { const m = (lo3 + hi3 + 1) >> 1; yaz(m); if (!tasti()) { lo3 = m; en3 = m; } else hi3 = m - 1; }
            yaz(en3); kal = kal.slice(en3); ilkParca = false; kapat(); ilk = a.b;
          }
        } else bitenler.push([a.b, a.s]);
      }
    }
    if (ic.textContent.trim()) sayfalar.push({ html: ic.innerHTML, biten: bitenler, ilk });
    return sayfalar.length ? sayfalar : [{ html: '', biten: [], ilk: 1 }];
  }

  /* ── çizim ── */
  function duzen() {
    const w = window.innerWidth, h = window.innerHeight;
    return w > h && w >= 600;
  }
  function iskelet() {
    D.cift = duzen();
    kok.classList.toggle('kt-cift', D.cift);
    const alan = kok.querySelector('.kt-kitap');
    alan.innerHTML = D.cift ? '<div class="kt-sayfa"></div><div class="kt-sayfa"></div>' : '<div class="kt-sayfa"></div>';
  }
  function sayfaHtml(p, no, top) {
    const S = sure(D.s);
    return `<div class="kt-bas"><span>${esc(S.name)} Sûresi</span><span>Kur'an-ı Kerîm Meâli</span></div><div class="kt-ic">${p.html}</div><div class="kt-no">${no} / ${top}</div>`;
  }
  function goster(yon) {
    ayetMenuKapat();
    const P = D.sayfalar, n = P.length; if (!n) return;
    if (D.cift) D.i -= D.i % 2;
    D.i = Math.max(0, Math.min(n - 1, D.i));
    const els = kok.querySelectorAll('.kt-kitap .kt-sayfa');
    els.forEach((el, k) => {
      const p = P[D.i + k];
      el.classList.toggle('kt-bos', !p);
      el.innerHTML = p ? sayfaHtml(p, D.i + k + 1, n) : '';
      if (yon) { el.classList.remove('kt-gec', 'kt-gecg'); void el.offsetWidth; el.classList.add(yon > 0 ? 'kt-gec' : 'kt-gecg'); }
    });
    const S = sure(D.s);
    kok.querySelector('.kt-ad').innerHTML = `${esc(S.name)} Sûresi<small>${nuzul() && window.hvNuzulSira ? 'İniş ' + window.hvNuzulSira(D.s) + '. · ' : ''}${D.s}. sûre ▾</small>`;
    const kay = kok.querySelector('.kt-kay'); kay.max = n; kay.value = D.i + 1;
    kok.querySelector('.kt-say').textContent = D.cift && P[D.i + 1] ? `${D.i + 1}-${D.i + 2} / ${n}` : `${D.i + 1} / ${n}`;
    imIsaretle();
    const p0 = P[D.i], yerA = D.sabit || (p0 && p0.ilk) || 1; yz(yerAnah(), { s: D.s, a: yerA }); D.sabit = 0;   // döndürünce yer kaymasın
    // v74.1: en son kitap modunda okunduysa ana sayfadaki "Kur'an Oku" yine kitabı bu sayfada açar
    try { localStorage.setItem('hv_son_okuma', JSON.stringify({ mod: 'kitap', s: D.s, ts: Date.now() })); } catch (e) {}
    // v77.3: "kaldığın yer" sayfa açılınca değil, sayfa gerçekten okununca (hatimZamanla) ilerler
    hatimZamanla();
  }
  // v77.3: sayfa ancak okunacak kadar açık kalırsa okundu sayılır (≈ 80 ms/kelime · en az 3, en çok 12 sn)
  function sayfaSuresi(i, adet) {
    let kel = 0;
    for (let k = 0; k < adet; k++) { const el = kok && kok.querySelectorAll('.kt-kitap .kt-sayfa')[k]; if (el) kel += String(el.textContent || '').split(/\s+/).filter(Boolean).length; }
    return Math.max(3000, Math.min(12000, kel * 80));
  }
  function hatimZamanla() {
    clearTimeout(D.isTm);
    const s = D.s, i = D.i, adet = D.cift ? 2 : 1;
    D.isTm = setTimeout(() => {
      if (!kok || D.s !== s || D.i !== i || document.visibilityState !== 'visible') return;
      let bas = 0, son = 0;
      for (let k = 0; k < adet; k++) { const p = D.sayfalar[i + k]; if (!p) continue; p.biten.forEach(([b, e]) => { if (!bas || b < bas) bas = b; if (e > son) son = e; }); }
      if (!bas) return;
      const anah = s + ':' + bas + '-' + son; if (D.okundu[anah]) return; D.okundu[anah] = 1;
      try { if (typeof window.hvHatimIsaretle === 'function') window.hvHatimIsaretle(s, bas, son); } catch (e) {}
    }, sayfaSuresi(i, adet));
  }
  function ilkSayfa(a) {   // a. âyeti içeren sayfa
    const P = D.sayfalar; if (!a || a <= 1) return 0;
    for (let k = 0; k < P.length; k++) { const p = P[k]; const son = p.biten.length ? p.biten[p.biten.length - 1][1] : 0; if (son >= a || (p.ilk && p.ilk >= a)) return k; }
    return P.length - 1;
  }
  function yenidenSayfala(hedefAyet, sona) {
    D.boyutAnah = stilUygula();
    iskelet();
    D.sayfalar = sayfala(D.s);
    D.i = sona ? D.sayfalar.length - 1 : ilkSayfa(hedefAyet);
    D.sabit = sona ? 0 : hedefAyet;
    goster(0);
  }
  function simdiki(P) { const y = yk(yerAnah(), null); return (y && y.s === D.s && y.a) || (P && P.ilk) || 1; }
  function sureAc(s, a, sona) {
    s = Math.max(1, Math.min(114, Number(s) || 1));
    D.s = s; D.okundu = {};
    yenidenSayfala(a || 1, sona);
  }

  /* ── gezinme ── */
  function ileri() {
    if (!kok) return;
    const adim = D.cift ? 2 : 1;
    if (D.i + adim < D.sayfalar.length) { D.i += adim; goster(1); return; }
    const son = komsu(D.s, 1); if (son) { sureAc(son, 1); goster(1); }
  }
  function geri() {
    if (!kok) return;
    const adim = D.cift ? 2 : 1;
    if (D.i - adim >= 0) { D.i -= adim; goster(-1); return; }
    if (D.i > 0) { D.i = 0; goster(-1); return; }
    const once = komsu(D.s, -1); if (once) { sureAc(once, 0, true); goster(-1); }
  }
  window.hvKitapIleri = ileri; window.hvKitapGeri = geri;

  /* ── ayar paneli ── */
  function panelCiz() {
    const p = kok.querySelector('.kt-pan'), b = bilgi(), cz = !!yk(CIZ, false);
    p.innerHTML = `
      <div class="kt-sat"><span>Yazı boyutu</span><button class="kt-k" onclick="hvKitapBoyut(-1)">A−</button><b>${b.fs}</b><button class="kt-k" onclick="hvKitapBoyut(1)">A+</button></div>
      <div class="kt-sat"><span>İki yana yasla</span><button class="kt-an ${yaslaAcik() ? 'on' : ''}" onclick="hvKitapYasla()" aria-label="İki yana yasla"></button></div>
      <div class="kt-sat"><span>Çizgili sayfa</span><button class="kt-an ${cz ? 'on' : ''}" onclick="hvKitapCizgi()" aria-label="Çizgili sayfa"></button></div>
      <div class="kt-sat"><button class="kt-genis" onclick="hvKitapRenk()">🎨 Renk, yazı tipi, kalın/italik ›</button></div>`;
  }
  window.hvKitapPanel = (kapat) => { const p = kok && kok.querySelector('.kt-pan'); if (!p) return; const ac = kapat ? false : !p.classList.contains('ac'); if (ac) panelCiz(); p.classList.toggle('ac', ac); };
  window.hvKitapBoyut = (d) => {
    const P = D.sayfalar[D.i], a = simdiki(P);
    try { if (window.hvOkumaBoyut) window.hvOkumaBoyut(d); else if (typeof adjustQuranFontSize === 'function') adjustQuranFontSize(d * 2); } catch (e) {}
    yenidenSayfala(a); panelCiz();
  };
  window.hvKitapYasla = () => { yz('hv_kitap_yasla', !yaslaAcik()); stilUygula(); panelCiz(); };
  window.hvKitapCizgi = () => { yz(CIZ, !yk(CIZ, false)); stilUygula(); panelCiz(); };
  window.hvKitapRenk = () => { window.hvKitapPanel(true); try { window.hvOkumaRenk(); } catch (e) {} };
  // okuma görünümü panelinde (renk.js) yapılan her değişiklik kitaba da anında yansısın
  let yansiT = 0;
  function yansit() {
    if (!kok) return;
    clearTimeout(yansiT);
    yansiT = setTimeout(() => {
      if (!kok) return;
      const once = D.boyutAnah, yeni = stilUygula();
      if (yeni !== once) { const P = D.sayfalar[D.i]; yenidenSayfala(simdiki(P)); }
    }, 120);
  }
  ['hvOkumaRenkSec', 'hvOkumaRenkHazir', 'hvOkumaFont', 'hvOkumaStil', 'hvOkumaKaristir', 'hvOkumaBoyut', 'hvOkumaGeceSec', 'hvOkumaGeceAc', 'hvOkumaRenkKapat', 'hvOkumaFontSifir', 'hvOkumaRenkUygula'].forEach((ad) => {
    const sar = () => { const f = window[ad]; if (typeof f !== 'function' || f._kt) return; const g = function () { const r = f.apply(this, arguments); try { yansit(); } catch (e) {} return r; }; g._kt = 1; window[ad] = g; };
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', () => setTimeout(sar, 0)); else setTimeout(sar, 0);
  });
  try { if (document.fonts && document.fonts.addEventListener) document.fonts.addEventListener('loadingdone', yansitYazi); } catch (e) {}
  function yansitYazi() { if (!kok) return; const P = D.sayfalar[D.i]; clearTimeout(yansiT); yansiT = setTimeout(() => { if (kok) yenidenSayfala(simdiki(P)); }, 150); }

  /* ── sûre listesi ── */
  window.hvKitapListe = (kapat) => {
    const l = kok && kok.querySelector('.kt-liste'); if (!l) return;
    if (kapat) { l.classList.remove('ac'); return; }
    l.querySelector('.kt-ls').innerHTML = `<div class="kt-nz kt-sira"><button class="${nuzul() ? '' : 'on'}" onclick="hvKitapSira('mushaf')">📖 Mushaf sırası</button><button class="${nuzul() ? 'on' : ''}" onclick="hvKitapSira('nuzul')">🕰️ İniş sırası</button></div>` + sureSirali().map((x, n) => `<button class="${Number(x.id) === D.s ? 'on' : ''}" onclick="hvKitapSureSec(${x.id})"><small>${nuzul() ? (n + 1) : x.id}</small>${esc(x.name)}<em>${esc(window.hvSureAnlam ? window.hvSureAnlam(x.id) : '')}</em></button>`).join('');
    l.classList.add('ac');
    const on = l.querySelector('.on'); if (on) on.scrollIntoView({ block: 'center' });
  };
  // v74.6: kitabın içinden sıra seçimi (uygulamanın genel "Mushaf / İniş sırası" ayarıyla aynı)
  window.hvKitapSira = (m) => { try { localStorage.setItem('hv_sure_sira', m === 'nuzul' ? 'nuzul' : 'mushaf'); } catch (e) {} window.hvKitapListe(); goster(0); };
  window.hvKitapSureSec = (s) => { window.hvKitapListe(true); sureAc(s, 1); };

  /* ── tam ekran (bilgisayar / tablet): üst ve alt çubuk 2,5 sn hareketsizlikte kaybolur, fare oynayınca geri gelir ── */
  const tamEl = () => document.fullscreenElement || document.webkitFullscreenElement;
  const tamDestek = () => !!(document.documentElement.requestFullscreen || document.documentElement.webkitRequestFullscreen);
  let gizT = 0;
  function cubukGoster() {
    if (!kok) return; kok.classList.remove('kt-gizle'); clearTimeout(gizT);
    if (kok.classList.contains('kt-tam')) gizT = setTimeout(() => { if (kok && !kok.querySelector('.kt-pan.ac') && !kok.querySelector('.kt-liste.ac')) kok.classList.add('kt-gizle'); }, 2500);
  }
  function tamDegisti() {
    if (!kok) return;
    const ac = tamEl() === kok; kok.classList.toggle('kt-tam', ac);
    if (!ac) { kok.classList.remove('kt-gizle'); clearTimeout(gizT); } else cubukGoster();
    boyutDegisti();   // çubuklar yer değiştirdi: sayfa boyu değişti, yeniden sayfala
  }
  window.hvKitapTam = () => {
    if (!kok) return;
    try {
      if (tamEl()) (document.exitFullscreen || document.webkitExitFullscreen).call(document);
      else (kok.requestFullscreen || kok.webkitRequestFullscreen).call(kok);
    } catch (e) {}
  };
  document.addEventListener('fullscreenchange', tamDegisti); document.addEventListener('webkitfullscreenchange', tamDegisti);

  /* ── âyete dokununca: yer imi · kaldığım yer · paylaş · kopyala (okuma ekranıyla aynı kayıtlar) ── */
  const imler = () => { try { return JSON.parse(localStorage.getItem('hv_bookmarks') || '{}'); } catch (e) { return {}; } };
  function imIsaretle() {
    if (!kok) return; const M = imler();
    kok.querySelectorAll('.kt-kitap .kt-a').forEach((el) => { const d = el.querySelector('.kt-d'); if (d) d.classList.toggle('kt-im', !!M[D.s + ':' + el.dataset.b]); });
  }
  function ayetMenuKapat() { if (!kok) return; const m = kok.querySelector('.kt-am'); if (m) m.remove(); kok.querySelectorAll('.kt-sec').forEach((x) => x.classList.remove('kt-sec')); }
  function ayetMenu(b, e) {
    ayetMenuKapat(); D.am = { b, e };
    kok.querySelectorAll(`.kt-kitap .kt-a[data-b="${b}"]`).forEach((x) => x.classList.add('kt-sec'));
    const on = !!imler()[D.s + ':' + b], ad = sure(D.s).name, no = b === e ? b : b + '-' + e;
    const m = document.createElement('div'); m.className = 'kt-am';
    m.innerHTML = `<b>${esc(ad)} Sûresi · ${no}. âyet</b><div class="kt-amd">
      <button class="${on ? 'on' : ''}" onclick="hvKitapAyetIs('imi')"><i>${on ? '⭐' : '☆'}</i>${on ? 'Kaydedildi' : 'Yer imi'}</button>
      <button onclick="hvKitapAyetIs('son')"><i>📍</i>Kaldığım yer</button>
      <button onclick="hvKitapAyetIs('pay')"><i>↗</i>Paylaş</button>
      <button onclick="hvKitapAyetIs('kop')"><i>⧉</i>Kopyala</button></div>`;
    m.addEventListener('click', (ev) => ev.stopPropagation());
    kok.appendChild(m);
    try { if (navigator.vibrate) navigator.vibrate(8); } catch (x) {}
  }
  window.hvKitapAyetIs = (is) => {
    const a = D.am; if (!a) return; const s = D.s, b = a.b;
    if (is === 'imi') {
      try { hvToggleBookmark(s, b, null); } catch (e) {} imIsaretle(); ayetMenu(a.b, a.e);
      // v76.6: yer imi eklenince menü kendiliğinden kapansın
      if (imler()[s + ':' + b]) setTimeout(() => { if (D.am && D.am.b === b && D.s === s) ayetMenuKapat(); }, 700);
      return;
    }
    ayetMenuKapat();
    if (is === 'son') { try { hvMarkLastRead(s, b, null); } catch (e) {} }
    else if (is === 'pay') {
      // v76.6: meâl kitaptan doğrudan alınır (eskiden okuma ekranı açık değilse kartta yazı boş çıkıyordu)
      const M = (window.DIYANET_MEAL && window.DIYANET_MEAL[String(s)]) || [], e2 = a.e || b;
      const tr = []; for (let i = b; i <= e2; i++) { const t = String(M[i - 1] || '').trim(); if (t && tr[tr.length - 1] !== t) tr.push(t); }
      const kay = `${sure(s).name} Sûresi, ${b === e2 ? b : b + '-' + e2}. âyet`;
      try {
        if (tr.length && typeof window.hvOpenShareCard === 'function') window.hvOpenShareCard({ badge: '📖 Ayet-i Kerime', arabic: '', text: tr.join(' '), source: kay, fallbackText: `${kay}\n\n"${tr.join(' ')}"` });
        else window.hvShareAyah(s, b);
      } catch (e) {}
    }
    else if (is === 'kop') {
      const M = (window.DIYANET_MEAL && window.DIYANET_MEAL[String(s)]) || [];
      const metin = `${M[b - 1] || ''}\n— ${sure(s).name} Sûresi, ${b === a.e ? b : b + '-' + a.e}. âyet`;
      const bitti = () => { try { hvToast('⧉ Kopyalandı', `${sure(s).name} ${b}. âyet`); } catch (e) {} };
      try { navigator.clipboard.writeText(metin).then(bitti, bitti); } catch (e) { bitti(); }
    }
  };

  /* ── aç / kapa ── */
  let gecmis = false;
  function kapat(gecmistenMi) {
    if (!kok) return;
    clearTimeout(D.isTm);
    window.removeEventListener('resize', boyutDegisti); window.removeEventListener('keydown', tus); window.removeEventListener('popstate', geriTus);
    try { if (tamEl()) (document.exitFullscreen || document.webkitExitFullscreen).call(document); } catch (e) {}
    const k = kok; kok = null; D.olc = null; k.classList.remove('ac'); setTimeout(() => k.remove(), 200);
    if (gecmis && !gecmistenMi) { gecmis = false; try { history.back(); } catch (e) {} } else gecmis = false;
  }
  window.hvKitapKapat = () => kapat(false);
  function geriTus() { if (kok) kapat(true); }
  let bT = 0;
  function boyutDegisti() { clearTimeout(bT); bT = setTimeout(() => { if (!kok) return; const P = D.sayfalar[D.i]; yenidenSayfala(simdiki(P)); }, 220); }
  function tus(e) {
    if (!kok) return;
    if (e.key === 'ArrowRight' || e.key === 'PageDown' || e.key === ' ') { e.preventDefault(); ileri(); }
    else if (e.key === 'ArrowLeft' || e.key === 'PageUp') { e.preventDefault(); geri(); }
    else if (e.key === 'f' || e.key === 'F') { e.preventDefault(); window.hvKitapTam(); }
    else if (e.key === 'Escape' && !tamEl()) kapat(false);
  }
  window.hvKitapAc = async (s) => {
    try { if (typeof hvKrOyna === 'function') hvKrOyna(true); } catch (e) {}
    if (!document.getElementById('kt-stil')) { const st = document.createElement('style'); st.id = 'kt-stil'; st.textContent = CSS; document.head.appendChild(st); }
    if (kok) kapat(true);
    kok = document.createElement('div'); kok.id = 'kt'; kok.lang = 'tr';
    kok.innerHTML = `
      <div class="kt-ust">
        <button class="kt-yb" onclick="hvKitapKapat()" aria-label="Kapat"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M15 5l-7 7 7 7"/></svg></button>
        <button class="kt-ad" onclick="hvKitapListe()"></button>
        <button class="kt-yb kt-tamb" onclick="hvKitapTam()" aria-label="Tam ekran" title="Tam ekran (F)"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/></svg></button>
        <button class="kt-yb" onclick="hvKitapPanel()" aria-label="Görünüm" style="font:600 17px Lora,serif">Aa</button>
      </div>
      <div class="kt-alan"><div class="kt-kitap"><div class="kt-sayfa"><div class="kt-yuk">Meâl yükleniyor…</div></div></div></div>
      <div class="kt-alt"><button class="kt-yb" onclick="hvKitapGeri()" aria-label="Önceki sayfa">‹</button><input class="kt-kay" type="range" min="1" value="1" aria-label="Sayfa"><span class="kt-say"></span><button class="kt-yb" onclick="hvKitapIleri()" aria-label="Sonraki sayfa">›</button></div>
      <div class="kt-pan"></div>
      <div class="kt-liste"><div class="kt-ust"><button class="kt-yb" onclick="hvKitapListe(true)" aria-label="Geri"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M15 5l-7 7 7 7"/></svg></button><div class="kt-ad" style="pointer-events:none">Sûre seç</div><span class="kt-yb"></span></div><div class="kt-ls"></div></div>`;
    document.body.appendChild(kok);
    if (tamDestek() && window.innerWidth >= 600) kok.classList.add('kt-tamvar');
    kok.addEventListener('mousemove', cubukGoster); kok.addEventListener('touchstart', cubukGoster, { passive: true });
    stilUygula();
    requestAnimationFrame(() => kok && kok.classList.add('ac'));
    try { history.pushState({ kt: 1 }, ''); gecmis = true; } catch (e) {}
    window.addEventListener('resize', boyutDegisti); window.addEventListener('keydown', tus); window.addEventListener('popstate', geriTus);
    // dokunma: sola kaydır = ileri, sağa = geri; sayfanın sağ/sol kenarına dokunmak da çevirir
    const alan = kok.querySelector('.kt-alan'); let x0 = 0, y0 = 0, t0 = 0;
    // v76.6: âyete BASILI TUTUNCA da menü (yer imi · paylaş · kopyala) açılır
    let uzunT = 0, uzunOldu = false;
    const uzunIptal = () => { clearTimeout(uzunT); uzunT = 0; };
    alan.addEventListener('touchstart', (e) => {
      const t = e.touches[0]; x0 = t.clientX; y0 = t.clientY; t0 = Date.now(); uzunOldu = false; uzunIptal();
      const ay = e.target.closest && e.target.closest('.kt-a');
      if (ay && e.touches.length === 1) uzunT = setTimeout(() => { uzunT = 0; uzunOldu = true; window.hvKitapPanel(true); ayetMenu(Number(ay.dataset.b), Number(ay.dataset.e)); }, 450);
    }, { passive: true });
    alan.addEventListener('touchmove', (e) => { const t = e.touches[0]; if (Math.abs(t.clientX - x0) > 10 || Math.abs(t.clientY - y0) > 10) uzunIptal(); }, { passive: true });
    alan.addEventListener('touchcancel', uzunIptal, { passive: true });
    alan.addEventListener('contextmenu', (e) => { e.preventDefault(); const ay = e.target.closest && e.target.closest('.kt-a'); if (ay && !uzunOldu) { uzunOldu = true; ayetMenu(Number(ay.dataset.b), Number(ay.dataset.e)); setTimeout(() => { uzunOldu = false; }, 400); } });
    alan.addEventListener('touchend', (e) => {
      uzunIptal();
      if (uzunOldu) { e.preventDefault(); setTimeout(() => { uzunOldu = false; }, 400); return; }
      const t = e.changedTouches[0], dx = t.clientX - x0, dy = t.clientY - y0;
      if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy) * 1.3) { if (dx < 0) ileri(); else geri(); e.preventDefault(); }
    });
    alan.addEventListener('click', (e) => {
      if (uzunOldu) return;   // v76.6: basılı tutma menüyü açtı, ardından gelen tıklama kapatmasın
      const panelAcikti = !!kok.querySelector('.kt-pan.ac'); window.hvKitapPanel(true);
      if (kok.querySelector('.kt-am')) { ayetMenuKapat(); return; }
      if (panelAcikti) return;
      const ay = e.target.closest && e.target.closest('.kt-a');
      if (ay) { ayetMenu(Number(ay.dataset.b), Number(ay.dataset.e), e); return; }   // âyete dokununca: yer imi, paylaş, kopyala
      const r = alan.getBoundingClientRect(), x = (e.clientX - r.left) / r.width;
      if (x > 0.7) ileri(); else if (x < 0.3) geri();
    });
    kok.querySelector('.kt-kay').addEventListener('input', (e) => { D.i = Number(e.target.value) - 1; goster(0); });
    // meâl hazır olunca
    // v74.2: meâl ilk kez iniyorsa bekleme yazısı; 12 sn'de gelmezse "tekrar dene"
    const yukT = setTimeout(() => { const y = kok && kok.querySelector('.kt-yuk'); if (y) y.innerHTML = 'Meâl telefona kaydediliyor…<br><small>İlk seferde internet gerekir. Bağlantını kontrol et.</small><br><button onclick="hvKitapKapat();setTimeout(()=>hvKitapAc(' + (Number(s) || 0) + '),300)" style="margin-top:12px;padding:8px 14px;border-radius:12px;background:#f6dca6;color:#3b2410;font-weight:700">↻ Tekrar dene</button>'; }, 12000);
    try { if (!window.DIYANET_MEAL && typeof hvMealHazir === 'function') await hvMealHazir(); } catch (e) {}
    clearTimeout(yukT);
    if (!kok) return;
    if (!window.DIYANET_MEAL) { kok.querySelector('.kt-yuk').textContent = 'Meâl yüklenemedi. İnternete bağlanıp tekrar dene.'; return; }
    const yer = yk(yerAnah(), null), hedef = Number(s) || (yer && yer.s) || 1;
    sureAc(hedef, yer && yer.s === hedef ? yer.a : 1);
  };
})();
