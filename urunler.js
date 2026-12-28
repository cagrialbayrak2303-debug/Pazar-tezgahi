// Pazar Tezgâhı - 3B ürün modelleri (hepsi kodla üretilir; hazır dosya yok)
// Eksenler tezgâh düzlemine göre: x sağ, y yokuş yukarı, z tezgâhtan dışarı (kameraya doğru). Ürün z=0'a oturur.
(function () {
  const T = THREE, V3 = T.Vector3;

  /* ---------- yardımcılar ---------- */
  function h3(a, b, c) { const n = Math.sin(a * 127.1 + b * 311.7 + c * 74.7) * 43758.5453; return n - Math.floor(n); }
  function gurultu(x, y, z) {
    const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z), xf = x - xi, yf = y - yi, zf = z - zi;
    const s = t => t * t * (3 - 2 * t), u = s(xf), v = s(yf), w = s(zf), L = (a, b, t) => a + (b - a) * t;
    return L(L(L(h3(xi, yi, zi), h3(xi + 1, yi, zi), u), L(h3(xi, yi + 1, zi), h3(xi + 1, yi + 1, zi), u), v),
             L(L(h3(xi, yi, zi + 1), h3(xi + 1, yi, zi + 1), u), L(h3(xi, yi + 1, zi + 1), h3(xi + 1, yi + 1, zi + 1), u), v), w) * 2 - 1;
  }
  const yumusak = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

  // Parametrik yüzey: f(u,v,hedef) -> nokta. Normaller sonlu farkla hesaplanır, dikiş izi kalmaz.
  function yuzey(f, nu, nv, renk) {
    const pos = [], nor = [], uv = [], col = [], idx = [], e = 1e-3;
    const P = new V3(), A = new V3(), B = new V3(), du = new V3(), dv = new V3(), N = new V3(), C = new T.Color();
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
      const u = i / nu, v = j / nv;
      f(u, v, P); pos.push(P.x, P.y, P.z);
      f(u + e, v, A); f(u - e, v, B); du.subVectors(A, B);
      f(u, Math.min(1, v + e), A); f(u, Math.max(0, v - e), B); dv.subVectors(A, B);
      N.crossVectors(du, dv);
      if (N.lengthSq() < 1e-26) N.set(0, 0, 0); else N.normalize();
      nor.push(N.x, N.y, N.z); uv.push(u * 3, v * 2);
      if (renk) { renk(u, v, P, C); col.push(C.r, C.g, C.b); }
    }
    const sat = nu + 1;
    for (const j of [0, nv]) {            // kutuplar: komşu halkanın ortalaması
      const k = j === 0 ? 1 : nv - 1; let sx = 0, sy = 0, sz = 0;
      for (let i = 0; i < sat; i++) { sx += nor[(k * sat + i) * 3]; sy += nor[(k * sat + i) * 3 + 1]; sz += nor[(k * sat + i) * 3 + 2]; }
      const l = Math.hypot(sx, sy, sz) || 1;
      for (let i = 0; i < sat; i++) { const o = (j * sat + i) * 3; if (!nor[o] && !nor[o + 1] && !nor[o + 2]) { nor[o] = sx / l; nor[o + 1] = sy / l; nor[o + 2] = sz / l; } }
    }
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * sat + i, b = a + 1, c = a + sat, d = c + 1; idx.push(a, c, b, b, c, d); }
    // yön denetimi: normaller dışarı baksın, üçgen sarımı normalle uyuşsun
    let cx = 0, cy = 0, cz = 0; const n = pos.length / 3;
    for (let i = 0; i < n; i++) { cx += pos[i * 3]; cy += pos[i * 3 + 1]; cz += pos[i * 3 + 2]; } cx /= n; cy /= n; cz /= n;
    let ic = 0;
    for (let i = 0; i < n; i++) ic += (pos[i * 3] - cx) * nor[i * 3] + (pos[i * 3 + 1] - cy) * nor[i * 3 + 1] + (pos[i * 3 + 2] - cz) * nor[i * 3 + 2] < 0 ? 1 : -1;
    if (ic > 0) for (let i = 0; i < nor.length; i++) nor[i] = -nor[i];
    let ters = 0;
    for (let t = 0; t < idx.length; t += 3) {
      const a = idx[t] * 3, b = idx[t + 1] * 3, c = idx[t + 2] * 3;
      du.set(pos[b] - pos[a], pos[b + 1] - pos[a + 1], pos[b + 2] - pos[a + 2]); dv.set(pos[c] - pos[a], pos[c + 1] - pos[a + 1], pos[c + 2] - pos[a + 2]);
      N.crossVectors(du, dv); if (N.lengthSq() < 1e-12) continue;
      ters += N.x * nor[a] + N.y * nor[a + 1] + N.z * nor[a + 2] < 0 ? 1 : -1;
    }
    if (ters > 0) for (let t = 0; t < idx.length; t += 3) { const x = idx[t + 1]; idx[t + 1] = idx[t + 2]; idx[t + 2] = x; }
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
    g.setAttribute('normal', new T.Float32BufferAttribute(nor, 3));
    g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
    if (renk) g.setAttribute('color', new T.Float32BufferAttribute(col, 3));
    g.setIndex(idx);
    return g;
  }
  // Küre parametresi: kutup +z (kameraya bakar)
  function kureYon(u, v, d) { const f = u * Math.PI * 2, t = v * Math.PI, s = Math.sin(t); return d.set(s * Math.cos(f), s * Math.sin(f), Math.cos(t)); }
  // Torna profili: [t, yarıçap] noktalarından yumuşak eğri
  function profil(noktalar) {
    const egri = new T.SplineCurve(noktalar.map(p => new T.Vector2(p[0], p[1]))), ornek = egri.getSpacedPoints(80);
    return t => {
      t = Math.min(1, Math.max(0, t));
      for (let i = 1; i < ornek.length; i++) if (ornek[i].x >= t) { const a = ornek[i - 1], b = ornek[i], k = (t - a.x) / ((b.x - a.x) || 1); return Math.max(0, a.y + (b.y - a.y) * k); }
      return Math.max(0, ornek[ornek.length - 1].y);
    };
  }
  function ag(geo, mat) { const m = new T.Mesh(geo, mat); m.castShadow = true; m.receiveShadow = true; return m; }
  function yaprakAg(geo, mat) { const m = new T.Mesh(geo, mat); m.castShadow = false; m.receiveShadow = false; return m; }

  /* ---------- dokular ---------- */
  function doku(boy, ciz, tekrar) {
    const c = document.createElement('canvas'); c.width = c.height = boy; ciz(c.getContext('2d'), boy);
    const t = new T.CanvasTexture(c); t.wrapS = t.wrapT = T.RepeatWrapping; if (tekrar) t.repeat.set(tekrar, tekrar); t.anisotropy = 4; return t;
  }
  let _gozenek, _benek, _puruz;
  const gozenek = () => _gozenek || (_gozenek = doku(256, (x, n) => { x.fillStyle = '#909090'; x.fillRect(0, 0, n, n); for (let i = 0; i < 900; i++) { const r = 1 + h3(i, 1, 2) * 2.2; x.fillStyle = 'rgba(40,40,40,' + (0.25 + h3(i, 5, 1) * 0.4) + ')'; x.beginPath(); x.arc(h3(i, 2, 3) * n, h3(i, 3, 4) * n, r, 0, 7); x.fill(); } }, 2));
  const puruz = () => _puruz || (_puruz = doku(256, (x, n) => { const d = x.createImageData(n, n); for (let i = 0; i < n * n; i++) { const v = 128 + (h3(i % n, (i / n) | 0, 7) - 0.5) * 120 + gurultu((i % n) / 18, ((i / n) | 0) / 18, 3) * 50; d.data[i * 4] = d.data[i * 4 + 1] = d.data[i * 4 + 2] = v; d.data[i * 4 + 3] = 255; } x.putImageData(d, 0, 0); }, 2));
  const benek = () => _benek || (_benek = doku(256, (x, n) => { x.fillStyle = '#b0b0b0'; x.fillRect(0, 0, n, n); for (let i = 0; i < 260; i++) { x.fillStyle = 'rgba(60,50,30,' + (0.3 + h3(i, 9, 1) * 0.4) + ')'; x.beginPath(); x.arc(h3(i, 7, 3) * n, h3(i, 8, 4) * n, 0.8 + h3(i, 1, 9) * 1.4, 0, 7); x.fill(); } }, 2));

  const fizik = o => new T.MeshPhysicalMaterial(o), duz = o => new T.MeshStandardMaterial(o);
  const yesil = () => duz({ color: 0x5d9a33, roughness: 0.7, side: T.DoubleSide });
  const golgesiz = m => { m.castShadow = false; return m; };

  /* ---------- modeller ---------- */
  // Her model "tohum" alır: aynı türün kopyaları birbirinin aynısı olmasın diye birkaç biçim üretilir.
  const d = new V3();
  const ton = (c, tohum, guc) => { const h = {}; c.getHSL(h); c.setHSL(h.h + (h3(tohum, 1, 5) - 0.5) * 0.03 * guc, h.s, Math.min(1, Math.max(0, h.l + (h3(tohum, 2, 5) - 0.5) * 0.08 * guc))); return c; };
  function domates(k) {
    const g = new T.Group(), R = 0.4, kayik = 0.02 + h3(k, 4, 4) * 0.025;
    const geo = yuzey((u, v, p) => {
      kureYon(u, v, d); const t = v * Math.PI, f = u * Math.PI * 2;
      // tepede beş hafif dilim çöküntüsü, sap çukuru; gövde basık
      const dilim = 1 - kayik * (0.5 + 0.5 * Math.cos(5 * f + k)) * Math.exp(-Math.pow(t / 1.0, 2));
      const r = R * dilim * (1 - 0.16 * Math.exp(-Math.pow(t / 0.3, 2))) * (1 + 0.02 * gurultu(d.x * 2 + k, d.y * 2, d.z * 2));
      p.set(d.x * r, d.y * r, d.z * r * 0.83 + 0.332);
    }, 56, 36, (u, v, p, c) => { const n = gurultu(p.x * 4 + k, p.y * 4, p.z * 4); c.setHex(0xc41d0e).lerp(new T.Color(0xd9461a), yumusak(0.2, 0.9, n) * 0.5 * (1 - v)); const h = {}; c.getHSL(h); c.setHSL(h.h, h.s, h.l * (0.94 + h3(k, 2, 5) * 0.12)); });
    g.add(ag(geo, fizik({ vertexColors: true, roughness: 0.4, clearcoat: 0.14, clearcoatRoughness: 0.35 })));
    const ym = duz({ color: 0x3f7a2a, roughness: 0.75, side: T.DoubleSide });
    for (let i = 0; i < 5; i++) {
      const boy = 0.2 + h3(k, i, 3) * 0.08;
      const yaprak = yaprakAg(yuzey((u, v, p) => { const w = (0.012 + Math.sin(v * Math.PI) * 0.032) * (1 - v * 0.75); p.set(0.01 + v * boy, (u - 0.5) * 2 * w, 0.025 * Math.sin(u * Math.PI) - v * v * 0.1 + 0.035 * Math.sin(v * 4)); }, 6, 12), ym);
      yaprak.rotation.z = i * 1.2566 + 0.3 + h3(k, i, 8) * 0.4; yaprak.position.z = 0.6; g.add(yaprak);
    }
    const sap = ag(new T.CylinderGeometry(0.016, 0.026, 0.13, 8), duz({ color: 0x4f6f2a, roughness: 0.85 })); sap.rotation.x = Math.PI / 2 - 0.25; sap.position.set(0, 0.015, 0.655); g.add(sap);
    return g;
  }
  function limon(k) {
    const g = new T.Group(), R = 0.3;
    const geo = yuzey((u, v, p) => {
      const t = v * Math.PI, f = u * Math.PI * 2, c = Math.cos(t), s = Math.sin(t), uc = Math.pow(Math.abs(c), 9);
      const n = 1 + 0.03 * gurultu(c * 3 + k, s * Math.cos(f) * 3, s * Math.sin(f) * 3);
      p.set(R * (1.3 * c + 0.2 * Math.sign(c) * uc), R * s * Math.cos(f) * n, R * s * Math.sin(f) * n + R);
    }, 48, 36, (u, v, p, c) => { const uc = Math.pow(Math.abs(Math.cos(v * Math.PI)), 6), n = gurultu(p.x * 5 + k, p.y * 5, p.z * 5); ton(c.setHex(0xf3c416).lerp(new T.Color(0xb9bd2c), Math.min(1, uc * 0.7 + yumusak(0.5, 0.9, n) * 0.3)), k, 1); });
    const m = ag(geo, fizik({ vertexColors: true, roughness: 0.46, clearcoat: 0.2, clearcoatRoughness: 0.45, bumpMap: gozenek(), bumpScale: 0.007 }));
    m.rotation.z = 0.5; g.add(m); return g;
  }
  function patlican(k) {
    const g = new T.Group(), L = 0.84, ic = new T.Group(), egri = 0.03 + h3(k, 2, 2) * 0.05;
    const r = profil([[0, 0], [0.04, 0.115], [0.15, 0.205], [0.32, 0.245], [0.5, 0.238], [0.68, 0.19], [0.82, 0.14], [0.93, 0.115], [1, 0.1]]);
    const geo = yuzey((u, v, p) => { const f = u * Math.PI * 2, a = r(v); p.set(a * Math.cos(f) + egri * Math.sin(Math.PI * v), v * L - L / 2, a * Math.sin(f)); }, 40, 44);
    ic.add(ag(geo, fizik({ color: 0x2c0f3d, roughness: 0.2, clearcoat: 1, clearcoatRoughness: 0.08 })));
    const kr = profil([[0, 0.135], [0.35, 0.125], [0.7, 0.07], [1, 0.035]]);
    ic.add(ag(yuzey((u, v, p) => { const f = u * Math.PI * 2, a = kr(v) * (1 + 0.22 * Math.cos(5 * f) * (1 - v)); p.set(a * Math.cos(f), L / 2 - 0.11 + v * 0.16, a * Math.sin(f)); }, 30, 8), duz({ color: 0x4f7d2f, roughness: 0.8 })));
    const sap = ag(new T.CylinderGeometry(0.03, 0.038, 0.13, 8), duz({ color: 0x5d7a35, roughness: 0.85 })); sap.position.set(0.012, L / 2 + 0.1, 0); sap.rotation.z = -0.2; ic.add(sap);
    ic.rotation.z = -0.6; ic.position.z = 0.245; g.add(ic); return g;
  }
  // Brokoli: gövdeden dallanan onlarca küçük çiçek başı, her biri tanecikli
  let _tanecik;
  function brokoli(k) {
    const g = new T.Group();
    _tanecik = _tanecik || doku(128, (x, n) => { x.fillStyle = '#707070'; x.fillRect(0, 0, n, n); for (let i = 0; i < 900; i++) { const r = 1.6 + h3(i, 1, 2) * 2; const gr = x.createRadialGradient(h3(i, 2, 3) * n, h3(i, 3, 4) * n, 0, h3(i, 2, 3) * n, h3(i, 3, 4) * n, r); gr.addColorStop(0, 'rgba(255,255,255,.9)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = gr; x.fillRect(0, 0, n, n); } }, 3);
    const cm = duz({ vertexColors: true, roughness: 0.95, bumpMap: _tanecik, bumpScale: 0.02 });
    const kure = yuzey((u, v, p) => { kureYon(u, v, d); p.copy(d).multiplyScalar(1 + 0.07 * gurultu(d.x * 6 + k, d.y * 6, d.z * 6)); }, 14, 10,
      (u, v, p, c) => { c.setHex(0x1f5a1c).lerp(new T.Color(0x3f8a2c), yumusak(-0.3, 0.9, p.z) * 0.8); });
    const N = 34, mrk = new V3(0, 0.08, 0.26);
    for (let i = 0; i < N; i++) {
      const z = 1 - (i + 0.5) / N * 0.92, rr = Math.sqrt(1 - z * z), f = i * 2.399963 + k;
      const m = ag(kure, cm), s = 0.085 + h3(i, 4, k) * 0.03;
      m.scale.setScalar(s); m.position.set(mrk.x + rr * Math.cos(f) * 0.25, mrk.y + rr * Math.sin(f) * 0.25, mrk.z + z * 0.21); m.rotation.set(-rr * Math.sin(f) * 0.9, rr * Math.cos(f) * 0.9, 0); g.add(m);
    }
    const sr = profil([[0, 0.075], [0.5, 0.08], [0.85, 0.12], [1, 0.19]]);
    const sap = ag(yuzey((u, v, p) => { const f = u * Math.PI * 2, a = sr(v) * (1 + 0.06 * Math.cos(4 * f)); p.set(a * Math.cos(f), a * Math.sin(f), v * 0.34); }, 20, 10, (u, v, p, c) => c.setHex(0x8fb055).lerp(new T.Color(0x5f8f3a), v)), duz({ vertexColors: true, roughness: 0.85 }));
    sap.position.set(0, -0.3, 0.14); sap.rotation.x = -1.15; g.add(sap);
    return g;
  }
  function havuc(k) {
    const g = new T.Group(), L = 0.92, ic = new T.Group();
    const r = profil([[0, 0.014], [0.04, 0.05], [0.3, 0.105], [0.65, 0.15], [0.88, 0.172], [0.96, 0.15], [1, 0.08]]);
    const geo = yuzey((u, v, p) => { const f = u * Math.PI * 2, bogum = Math.pow(Math.max(0, Math.sin(v * 42 + k)), 12), a = r(v) * (1 - 0.035 * bogum) * (1 + 0.02 * gurultu(v * 9 + k, f, 1)); p.set(a * Math.cos(f) + 0.02 * Math.sin(v * 3 + k), v * L - L / 2, a * Math.sin(f)); }, 30, 60,
      (u, v, p, c) => { const bogum = Math.pow(Math.max(0, Math.sin(v * 42 + k)), 12); ton(c.setHex(0xe8741c).lerp(new T.Color(0xb9530f), bogum * 0.55), k, 1); });
    ic.add(ag(geo, duz({ vertexColors: true, roughness: 0.62 })));
    const ym = duz({ color: 0x3f7f2c, roughness: 0.8, side: T.DoubleSide });
    for (let i = 0; i < 7; i++) {
      const boy = 0.2 + h3(k, i, 6) * 0.08;
      const yap = yaprakAg(yuzey((u, v, p) => { const w = 0.012 + 0.03 * Math.sin(v * Math.PI) * (0.6 + 0.4 * Math.abs(Math.sin(v * 16))); p.set((u - 0.5) * 2 * w, v * boy, 0.03 * Math.sin(v * 2.4) + 0.012 * Math.abs(u - 0.5)); }, 4, 14), ym);
      yap.position.y = L / 2 - 0.03; yap.rotation.z = (i - 3) * 0.24; yap.rotation.y = i * 1.3; ic.add(yap);
    }
    ic.rotation.z = 0.68; ic.position.set(-0.06, -0.07, 0.175); g.add(ic); return g;
  }
  function sarimsak(k) {
    const g = new T.Group(), ic = new T.Group(), H = 0.74;
    const r = profil([[0, 0], [0.04, 0.12], [0.14, 0.26], [0.3, 0.33], [0.46, 0.3], [0.6, 0.19], [0.7, 0.09], [0.8, 0.05], [0.93, 0.04], [1, 0.03]]);
    // dişler: gövdede altı belirgin dilim, aralarında oluk
    const dis = (f, v) => { const govde = yumusak(0.04, 0.22, v) * (1 - yumusak(0.48, 0.66, v)); return 1 - 0.13 * govde * Math.pow(Math.abs(Math.sin(3 * f + k)), 0.35) + 0.09 * govde; };
    const geo = yuzey((u, v, p) => { const f = u * Math.PI * 2, a = r(v) * dis(f, v); p.set(a * Math.cos(f), v * H - H / 2, a * Math.sin(f)); }, 72, 40,
      (u, v, p, c) => { const f = u * Math.PI * 2, oluk = (1 - Math.pow(Math.abs(Math.sin(3 * f + k)), 0.35)) * yumusak(0.04, 0.22, v) * (1 - yumusak(0.48, 0.66, v)), cizgi = 0.5 + 0.5 * Math.sin(f * 40);
        c.setHex(0xe9e2d3).lerp(new T.Color(0x9a7f98), Math.min(1, oluk * 1.6)).lerp(new T.Color(0xcfc6b2), cizgi * 0.22).lerp(new T.Color(0xb39f79), yumusak(0.68, 1, v) * 0.8); });
    ic.add(ag(geo, fizik({ vertexColors: true, roughness: 0.6, sheen: 0.5, sheenColor: new T.Color(0xffffff), sheenRoughness: 0.5 })));
    const kok = ag(new T.CylinderGeometry(0.07, 0.04, 0.03, 10), duz({ color: 0x8a7552, roughness: 1 })); kok.position.y = -H / 2 - 0.005; ic.add(kok);
    ic.rotation.z = -0.5; ic.position.set(0.02, -0.04, 0.33); g.add(ic); return g;
  }
  // Yaban mersini: küçük karton kâsede bir avuç tane
  function mersin(k) {
    const g = new T.Group(), R = 0.092;
    const km = duz({ color: 0x5f7f58, roughness: 0.95, bumpMap: puruz(), bumpScale: 0.004 }), K = 0.33, Y = 0.2, kal = 0.03;
    const kutu = (w, h, dz, x, y, z) => { const m = ag(new T.BoxGeometry(w, h, dz), km); m.position.set(x, y, z); g.add(m); };
    kutu(K * 2, K * 2, kal, 0, 0, kal / 2);
    kutu(kal, K * 2, Y, -K + kal / 2, 0, Y / 2); kutu(kal, K * 2, Y, K - kal / 2, 0, Y / 2); kutu(K * 2, kal, Y, 0, -K + kal / 2, Y / 2); kutu(K * 2, kal, Y, 0, K - kal / 2, Y / 2);
    const geo = yuzey((u, v, p) => { kureYon(u, v, d); p.copy(d).multiplyScalar(R * (1 - 0.12 * Math.exp(-Math.pow(v * Math.PI / 0.32, 2)))); }, 18, 12);
    const m = fizik({ color: 0x2c3f8c, roughness: 0.5, sheen: 1, sheenColor: new T.Color(0xaebcff), sheenRoughness: 0.35 });
    const tac = new T.TorusGeometry(0.026, 0.011, 5, 5), tm = duz({ color: 0x18214a, roughness: 0.7 });
    const yer = [];
    for (let iy = 0; iy < 3; iy++) for (let ix = 0; ix < 3; ix++) yer.push([(ix - 1) * 0.185 + (h3(ix, iy, k) - 0.5) * 0.04, (iy - 1) * 0.185 + (h3(iy, ix, k + 1) - 0.5) * 0.04, 0.12]);
    for (let i = 0; i < 4; i++) yer.push([((i % 2) - 0.5) * 0.19, (((i / 2) | 0) - 0.5) * 0.19, 0.25]);
    yer.push([0.01, -0.01, 0.37]);
    yer.forEach((q, i) => { const b = new T.Group(); b.add(ag(geo, m)); const t = ag(tac, tm); t.position.z = R * 0.9; b.add(t); b.position.set(q[0], q[1], q[2]); b.rotation.set((h3(i, k, 1) - 0.5) * 2.4, (h3(i, k, 2) - 0.5) * 2.4, 0); b.scale.setScalar(0.92 + h3(i, k, 3) * 0.2); g.add(b); });
    return g;
  }
  function patates(k) {
    const g = new T.Group(), R = 0.3;
    const geo = yuzey((u, v, p) => { kureYon(u, v, d); const goz = Math.pow(Math.max(0, gurultu(d.x * 5 + k, d.y * 5, d.z * 5)), 4);
      const r = R * (1 + 0.12 * gurultu(d.x * 1.7 + 3 + k, d.y * 1.7, d.z * 1.7) + 0.03 * gurultu(d.x * 6, d.y * 6 + k, d.z * 6) - 0.06 * goz); p.set(d.x * r * 1.32, d.y * r, d.z * r * 0.82 + 0.25); }, 44, 30,
      (u, v, p, c) => { kureYon(u, v, d); const n = gurultu(d.x * 8 + k, d.y * 8, d.z * 8), goz = Math.pow(Math.max(0, gurultu(d.x * 5 + k, d.y * 5, d.z * 5)), 4); ton(c.setHex(0x9c7545).lerp(new T.Color(0x5f4424), Math.min(1, yumusak(0.4, 0.8, n) * 0.7 + goz * 3)), k, 1.2); });
    const m = ag(geo, duz({ vertexColors: true, roughness: 0.95, bumpMap: puruz(), bumpScale: 0.014 })); m.rotation.z = 0.4; g.add(m); return g;
  }
  function seftali(k) {
    const g = new T.Group(), R = 0.37, al = new V3(0.5, 0.35, 0.75).normalize();
    const geo = yuzey((u, v, p) => { kureYon(u, v, d); const t = v * Math.PI, f = u * Math.PI * 2, df = Math.min(f, Math.PI * 2 - f);
      const r = R * (1 - 0.07 * Math.exp(-Math.pow(df / 0.2, 2)) * Math.sqrt(Math.sin(t))) * (1 - 0.1 * Math.exp(-Math.pow(t / 0.3, 2))); p.copy(d).multiplyScalar(r); }, 52, 36,
      (u, v, p, c) => { kureYon(u, v, d); const kz = yumusak(-0.25, 0.65, d.dot(al) + 0.3 * gurultu(d.x * 3 + k, d.y * 3, d.z * 3)); c.setHex(0xffb23e).lerp(new T.Color(0xd3283a), kz); });
    const m = ag(geo, fizik({ vertexColors: true, roughness: 0.85, sheen: 1, sheenColor: new T.Color(0xffe6d8), sheenRoughness: 0.55 }));
    m.rotation.set(-0.55, 0.35, 0.4); m.position.z = 0.36; g.add(m); return g;
  }
  function armut(k) {
    const g = new T.Group(), L = 0.8, ic = new T.Group();
    const r = profil([[0, 0], [0.03, 0.16], [0.15, 0.27], [0.3, 0.3], [0.47, 0.27], [0.62, 0.18], [0.75, 0.12], [0.88, 0.09], [0.97, 0.05], [1, 0]]);
    const geo = yuzey((u, v, p) => { const f = u * Math.PI * 2, a = r(v); p.set(a * Math.cos(f) + 0.04 * Math.sin(Math.PI * v), v * L - L / 2, a * Math.sin(f)); }, 44, 44,
      (u, v, p, c) => { const kz = yumusak(-0.3, 0.8, Math.cos(u * Math.PI * 2 - 1) + 0.4 * gurultu(u * 12 + k, v * 5, 1)); c.setHex(0xa9c440).lerp(new T.Color(0xe0cf4c), kz); });
    ic.add(ag(geo, fizik({ vertexColors: true, roughness: 0.5, clearcoat: 0.2, clearcoatRoughness: 0.5, bumpMap: benek(), bumpScale: 0.004 })));
    const sap = ag(new T.CylinderGeometry(0.014, 0.02, 0.15, 6), duz({ color: 0x5a3d22, roughness: 0.9 })); sap.position.set(0.02, L / 2 + 0.06, 0); sap.rotation.z = -0.25; ic.add(sap);
    ic.rotation.z = 0.55; ic.position.z = 0.3; g.add(ic); return g;
  }
  // Kese kâğıdı: yatık duran, ağzı iki kat kıvrılmış, kat izli kraft kese
  let _soru;
  function kese(k) {
    const g = new T.Group(), W = 0.34, Hb = 0.4;
    // kat çizgileri: kâğıt üç yerinden keskin kırılmış (her kopyada başka açıda)
    const cizgi = [[0.7 + h3(k, 1, 1) * 0.6, -0.25 + h3(k, 2, 1) * 0.3], [-0.5 - h3(k, 3, 1) * 0.6, 0.15 + h3(k, 4, 1) * 0.3], [0.1 + h3(k, 5, 1) * 0.3, 0.55]];
    const kat = (x, y) => { let t = 0; for (const [e, o] of cizgi) { const m = Math.abs(y - e * x - o) / Math.sqrt(1 + e * e); t += Math.max(0, 1 - m / 0.07); } return Math.min(1, t); };
    const geo = yuzey((u, v, p) => {
      // gövde: şişkin düz torba; kenarlara doğru incelir, ağız tarafı (y+) yassılaşır
      const x = (u - 0.5) * 2, y = (v - 0.5) * 2, kx = 1 - Math.pow(Math.abs(x), 4), ky = 1 - Math.pow(Math.abs(y), 3.5);
      const sis = 0.23 * kx * ky * (0.7 + 0.3 * (1 - (y + 1) / 2)) * (1 + 0.1 * gurultu(x * 1.6 + k, y * 1.6, k));
      p.set(x * W, y * Hb, sis - 0.022 * kat(x, y) * kx * ky + 0.012);
    }, 50, 56, (u, v, p, c) => { const x = (u - 0.5) * 2, y = (v - 0.5) * 2; c.setHex(0xa9824f).lerp(new T.Color(0x7f6038), kat(x, y) * 0.55).lerp(new T.Color(0x8a6a3e), yumusak(0.8, 1, Math.max(Math.abs(x), Math.abs(y))) * 0.6); });
    const km = duz({ vertexColors: true, roughness: 0.93, bumpMap: puruz(), bumpScale: 0.003, side: T.DoubleSide });
    g.add(ag(geo, km));
    // kıvrılmış ağız: iki kat, hafif eğik rulo
    const rulo = ag(new T.CylinderGeometry(0.06, 0.06, W * 2 + 0.02, 12, 1), duz({ color: 0x94703f, roughness: 0.93 })); rulo.rotation.z = Math.PI / 2 + (h3(k, 3, 3) - 0.5) * 0.1; rulo.scale.set(1, 1, 0.55); rulo.position.set(0, Hb - 0.07, 0.075); g.add(rulo);
    _soru = _soru || (() => { const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'); x.font = '900 112px Arial, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = '#3d2710'; x.fillText('?', 64, 70); const t = new T.CanvasTexture(c); t.encoding = T.sRGBEncoding; return t; })();
    const soru = new T.Mesh(new T.PlaneGeometry(0.36, 0.36), new T.MeshStandardMaterial({ map: _soru, transparent: true, roughness: 0.9, depthWrite: false })); soru.position.set(0, -0.08, 0.26); soru.receiveShadow = true; g.add(soru);
    return g;
  }

  const YAPICI = [domates, limon, patlican, brokoli, havuc, sarimsak, mersin, patates, seftali, armut], CESIT = 3;
  const onbellek = {};
  window.Urunler = {
    gurultu, h3, yuzey, doku,
    // tür numarasına göre model (-1 kese kâğıdı); tohum aynı türün farklı biçimlerinden birini seçer
    yap(tur, tohum) { const c = Math.floor(h3(tohum || 0, 9, 9) * CESIT), k = (tur < 0 ? 'kese' : tur) + '-' + c; if (!onbellek[k]) onbellek[k] = tur < 0 ? kese(c + 1) : YAPICI[tur](c + 1); return onbellek[k].clone(); }
  };
})();
