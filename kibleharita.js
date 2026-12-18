/* v77.4 — Haritada Kıble
   Pusula kullanmaz: bulunduğun yerin uydu fotoğrafı üstüne Kâbe'ye giden çizgi çizilir.
   Kullanıcı çizginin binasına/sokağına göre nasıl gittiğine bakıp odada o yöne döner.
   Web Mercator açıları korur → ekranda "yukarı = kuzey" iken çizgi açısı doğrudan kıble açısıdır.
   Uydu görüntüsü: Esri World Imagery (ücretsiz, atıflı). Kütüphane yok. */
(function () {
  const T = 256, ZMIN = 15, ZMAX = 19;
  const URL = (z, x, y) => 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/' + z + '/' + y + '/' + x;
  let z = 18, cx = 0, cy = 0, nokta = null, gpsNokta = null, kutu = null, katman = null, svg = null, kare = 0, hataSay = 0;
  const tiles = new Map();

  const proj = (lat, lng, zz) => {
    const n = T * Math.pow(2, zz), s = Math.sin(lat * Math.PI / 180);
    return { x: (lng + 180) / 360 * n, y: (0.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI)) * n };
  };
  const unproj = (x, y, zz) => {
    const n = T * Math.pow(2, zz);
    return { lat: Math.atan(Math.sinh(Math.PI * (1 - 2 * y / n))) * 180 / Math.PI, lng: x / n * 360 - 180 };
  };
  const aci = () => (nokta && typeof calculateQiblaBearing === 'function') ? calculateQiblaBearing(nokta.lat, nokta.lng) : (window.APP_STATE ? APP_STATE.qiblaAngle : 0);

  function ciz() {
    kare = 0; if (!kutu) return;
    const W = kutu.clientWidth, H = kutu.clientHeight; if (!W || !H) return;
    const sol = cx - W / 2, ust = cy - H / 2, n = Math.pow(2, z);
    const x0 = Math.floor(sol / T), x1 = Math.floor((sol + W) / T), y0 = Math.max(0, Math.floor(ust / T)), y1 = Math.min(n - 1, Math.floor((ust + H) / T));
    const gerek = new Set();
    for (let x = x0; x <= x1; x++) for (let y = y0; y <= y1; y++) {
      const k = z + '/' + x + '/' + y; gerek.add(k);
      let im = tiles.get(k);
      if (!im) {
        im = new Image(); im.className = 'khr-t'; im.alt = ''; im.draggable = false; im.decoding = 'async';
        im.onerror = () => { im.style.visibility = 'hidden'; if (++hataSay > 3) uyari('Harita yüklenemedi — internet bağlantını kontrol et.'); };
        im.onload = () => { hataSay = 0; };
        im.src = URL(z, ((x % n) + n) % n, y); tiles.set(k, im); katman.appendChild(im);
      }
      im.style.transform = 'translate(' + (x * T - sol) + 'px,' + (y * T - ust) + 'px)';
    }
    tiles.forEach((im, k) => { if (!gerek.has(k)) { im.remove(); tiles.delete(k); } });
    // kıble çizgisi + Kâbe işareti
    if (!nokta) { svg.innerHTML = ''; return; }
    const p = proj(nokta.lat, nokta.lng, z), px = p.x - sol, py = p.y - ust, q = aci() * Math.PI / 180;
    const dx = Math.sin(q), dy = -Math.cos(q), m = 26;
    // ışının görünür alandan çıktığı yer (Kâbe simgesi oraya)
    let t = Infinity;
    if (dx > 1e-6) t = Math.min(t, (W - m - px) / dx); if (dx < -1e-6) t = Math.min(t, (m - px) / dx);
    if (dy > 1e-6) t = Math.min(t, (H - m - 18 - py) / dy); if (dy < -1e-6) t = Math.min(t, (m - py) / dy);
    if (!isFinite(t) || t < 0) t = 0;
    const kx = px + dx * t, ky = py + dy * t;
    svg.setAttribute('viewBox', '0 0 ' + W + ' ' + H);
    svg.innerHTML =
      '<line x1="' + px + '" y1="' + py + '" x2="' + (px + dx * 4000) + '" y2="' + (py + dy * 4000) + '" stroke="rgba(0,0,0,.45)" stroke-width="8" stroke-linecap="round"/>' +
      '<line x1="' + px + '" y1="' + py + '" x2="' + (px + dx * 4000) + '" y2="' + (py + dy * 4000) + '" stroke="#ffd24a" stroke-width="4.5" stroke-dasharray="14 8" stroke-linecap="round"/>' +
      (t > 40 ? '<circle cx="' + kx + '" cy="' + ky + '" r="19" fill="#fffaf0" stroke="#d9a94e" stroke-width="3"/><text x="' + kx + '" y="' + (ky + 7) + '" text-anchor="middle" font-size="19">🕋</text>' : '') +
      '<circle cx="' + px + '" cy="' + py + '" r="20" fill="rgba(66,133,244,.28)"/><circle cx="' + px + '" cy="' + py + '" r="9" fill="#4285f4" stroke="#fff" stroke-width="3"/>';
  }
  const yenile = () => { if (!kare) kare = requestAnimationFrame(ciz); };

  function merkezle() { if (!nokta) return; const p = proj(nokta.lat, nokta.lng, z); cx = p.x; cy = p.y; yenile(); }
  function zoom(d) {
    const yz = Math.max(ZMIN, Math.min(ZMAX, z + d)); if (yz === z) return;
    const f = Math.pow(2, yz - z); cx *= f; cy *= f; z = yz;
    tiles.forEach(im => im.remove()); tiles.clear(); yenile();
  }
  function bilgi() {
    const b = document.getElementById('khr-bilgi'); if (!b || !nokta) return;
    const a = aci(), km = typeof calculateGreatCircleDistance === 'function' ? calculateGreatCircleDistance(nokta.lat, nokta.lng, 21.4225, 39.8262) : null;
    b.innerHTML = '🕋 Kıble <b>' + Math.round(a) + '° · ' + (typeof hvYonAdi === 'function' ? hvYonAdi(a) : '') + '</b>' + (km ? ' · Kâbe\'ye ' + Number(km).toLocaleString('tr-TR') + ' km' : '') +
      '<br>Sarı çizgi Kâbe\'ye gider. Çizginin <b>binana ve sokağına göre</b> nasıl gittiğine bak; odanda da o yöne dön.' +
      '<small>Mavi nokta yanlış yerdeyse haritada <b>evine dokun</b>. Pusula kullanılmaz; gece de, perde kapalıyken de doğrudur.</small>';
  }
  function uyari(m) { const u = document.getElementById('khr-uyari'); if (u) { u.textContent = m || ''; u.style.display = m ? 'block' : 'none'; } }

  function konumAl() {
    uyari('Konumun alınıyor…');
    if (!navigator.geolocation) { uyari('Konum alınamadı — haritada evine dokun.'); return; }
    navigator.geolocation.getCurrentPosition((pos) => {
      gpsNokta = { lat: pos.coords.latitude, lng: pos.coords.longitude };
      try { APP_STATE.gpsKonum = { lat: gpsNokta.lat, lng: gpsNokta.lng }; } catch (e) {}
      nokta = { lat: gpsNokta.lat, lng: gpsNokta.lng }; uyari(''); merkezle(); bilgi();
    }, () => { uyari('Konum alınamadı — haritada evine dokunarak noktayı yerleştir.'); }, { enableHighAccuracy: true, timeout: 12000, maximumAge: 30000 });
  }

  function kur() {
    const sayfa = document.querySelector('#page-qibla .hero-frame-box'); if (!sayfa || document.getElementById('khr-sekme')) return;
    const sar = sayfa.querySelector('.qibla-wrapper'); if (!sar) return;
    const s = document.createElement('div'); s.id = 'khr-sekme'; s.className = 'khr-sekme';
    s.innerHTML = '<button data-m="p" class="on" onclick="hvKibleMod(\'p\')">🧭 Pusula</button><button data-m="h" onclick="hvKibleMod(\'h\')">🗺️ Harita</button>';
    sar.before(s);
    const h = document.createElement('div'); h.id = 'khr'; h.className = 'khr'; h.style.display = 'none';
    h.innerHTML = '<div class="khr-kutu" id="khr-kutu"><div class="khr-katman"></div><svg class="khr-svg"></svg>' +
      '<div class="khr-k">K</div><div class="khr-btn"><button onclick="hvKibleHaritaZoom(1)" aria-label="Yakınlaştır">+</button><button onclick="hvKibleHaritaZoom(-1)" aria-label="Uzaklaştır">−</button></div>' +
      '<button class="khr-ben" onclick="hvKibleHaritaBen()">◎ Konumum</button><div class="khr-atif">Uydu: Esri, Maxar, Earthstar Geographics</div></div>' +
      '<div id="khr-uyari" class="khr-uyari" style="display:none"></div><div id="khr-bilgi" class="khr-bilgi"></div>';
    sar.after(h);
    kutu = h.querySelector('#khr-kutu'); katman = kutu.querySelector('.khr-katman'); svg = kutu.querySelector('.khr-svg');
    // sürükle / dokun
    let bas = null, oynadi = false;
    kutu.addEventListener('pointerdown', (e) => { if (e.target.closest('button')) return; bas = { x: e.clientX, y: e.clientY, cx, cy }; oynadi = false; try { kutu.setPointerCapture(e.pointerId); } catch (x) {} });
    kutu.addEventListener('pointermove', (e) => { if (!bas) return; const dx = e.clientX - bas.x, dy = e.clientY - bas.y; if (Math.abs(dx) + Math.abs(dy) > 6) oynadi = true; if (oynadi) { cx = bas.cx - dx; cy = bas.cy - dy; yenile(); } });
    kutu.addEventListener('pointerup', (e) => {
      if (bas && !oynadi) {   // dokunuş → mavi noktayı oraya taşı
        const r = kutu.getBoundingClientRect(), W = kutu.clientWidth, H = kutu.clientHeight;
        nokta = unproj(cx - W / 2 + (e.clientX - r.left), cy - H / 2 + (e.clientY - r.top), z); uyari(''); bilgi(); yenile();
      }
      bas = null;
    });
    kutu.addEventListener('pointercancel', () => { bas = null; });
    window.addEventListener('resize', yenile);
  }

  window.hvKibleMod = function (m) {
    kur();
    const sar = document.querySelector('#page-qibla .qibla-wrapper'), h = document.getElementById('khr'); if (!sar || !h) return;
    document.querySelectorAll('#khr-sekme button').forEach(b => b.classList.toggle('on', b.dataset.m === m));
    sar.style.display = m === 'h' ? 'none' : ''; h.style.display = m === 'h' ? 'block' : 'none';
    if (m === 'h') {
      if (!nokta) {
        const u = (window.APP_STATE && (APP_STATE.gpsKonum || APP_STATE.userLocation)) || null;
        if (u && isFinite(u.lat)) { nokta = { lat: Number(u.lat), lng: Number(u.lng) }; }
        konumAl();
      }
      merkezle(); bilgi(); setTimeout(yenile, 60);
    }
  };
  window.hvKibleHaritaZoom = zoom;
  window.hvKibleHaritaBen = () => { if (gpsNokta) { nokta = { lat: gpsNokta.lat, lng: gpsNokta.lng }; bilgi(); merkezle(); } else konumAl(); };

  const bekle = () => { if (document.querySelector('#page-qibla .qibla-wrapper')) kur(); };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', bekle); else bekle();
})();
