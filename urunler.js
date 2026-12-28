// Pazar Tezgâhı - 3B ürün modelleri (hepsi kodla üretilir; hazır dosya yok — oyuncak tarzı)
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

  /* ---------- modeller: oyuncak tarzı ---------- */
  // Bilerek gerçekçi değil: tombul oranlar, pürüzsüz parlak "kil" yüzey, doygun tek renk, iri ve okunaklı ayrıntı.
  const d = new V3(), C1 = new T.Color(), C2 = new T.Color();
  const kil = (renk, o) => fizik(Object.assign({ color: renk, roughness: 0.36, clearcoat: 0.55, clearcoatRoughness: 0.2, envMapIntensity: 0.55 }, o));
  const boyali = o => fizik(Object.assign({ vertexColors: true, roughness: 0.36, clearcoat: 0.55, clearcoatRoughness: 0.2, envMapIntensity: 0.55 }, o));
  let _yesil, _kahve, _kureGeo, _yaprakGeo;
  const yesilKil = () => _yesil || (_yesil = kil(0x2f9a2e, { roughness: 0.5, clearcoat: 0.3, clearcoatRoughness: 0.35, envMapIntensity: 0.5 }));
  const kahveKil = () => _kahve || (_kahve = kil(0x7a4a22, { roughness: 0.6, clearcoat: 0.2 }));
  const kureGeo = () => _kureGeo || (_kureGeo = new T.SphereGeometry(1, 28, 20));
  // sivri uçlu kalın yaprak: tabanı (0,0)'da, +x'e uzanır
  const yaprakGeo = () => { if (_yaprakGeo) return _yaprakGeo; const g = new T.SphereGeometry(1, 20, 14), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), t = (x + 1) / 2; p.setY(i, p.getY(i) * (1 - 0.62 * t * t)); p.setX(i, x + 1); } g.computeVertexNormals(); return (_yaprakGeo = g); };
  function kure(rx, ry, rz, mat) { const m = ag(kureGeo(), mat); m.scale.set(rx, ry, rz); return m; }
  function yaprak(boy, en, mat) { const m = ag(yaprakGeo(), mat || yesilKil()); m.scale.set(boy / 2, en / 2, 0.028); return m; }
  function boya(geo, f) { const p = geo.attributes.position, c = new Float32Array(p.count * 3), r = new T.Color(); for (let i = 0; i < p.count; i++) { f(p.getX(i), p.getY(i), p.getZ(i), r); c[i * 3] = r.r; c[i * 3 + 1] = r.g; c[i * 3 + 2] = r.b; } geo.setAttribute('color', new T.BufferAttribute(c, 3)); return geo; }
  // torna: [yarıçap, boy] noktalarından yumuşak dönel gövde (ekseni yerel y)
  function torna(nokta, dilim) { const e = new T.SplineCurve(nokta.map(q => new T.Vector2(q[0], q[1]))).getPoints(56); e.forEach(q => { if (q.x < 0) q.x = 0; }); e[0].x = 0; e[e.length - 1].x = 0; return new T.LatheGeometry(e, dilim || 44); }
  // yatık duran ürün: yerel y ekseni tezgâh düzleminde "aci" yönüne bakar, gövde yerden "yukseklik" kadar kalkar
  function yatik(g, aci, yukseklik) { const e = new T.Group(); e.rotation.z = aci - Math.PI / 2; e.position.z = yukseklik; g.add(e); return e; }
  const ara = (a, b, t) => C1.setHex(a).lerp(C2.setHex(b), Math.min(1, Math.max(0, t)));

  function domates(k) {
    const g = new T.Group(), R = 0.41, H = 0.8;
    const zAt = ro => { const t = Math.asin(Math.pow(Math.min(1, ro / R), 1 / 0.82)); return Math.cos(t) * R * H * (1 - 0.1 * Math.exp(-Math.pow(t / 0.38, 2))) + R * H; };
    const geo = new T.SphereGeometry(1, 56, 36), p = geo.attributes.position;
    for (let i = 0; i < p.count; i++) {          // küre kutbu +y'de gelir: +z'ye çevrilip omuzları dolgun, tepesi hafif çukur gövdeye dönüştürülür
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i), t = Math.acos(Math.max(-1, Math.min(1, y))), s0 = Math.sin(t), s = Math.pow(s0, 0.82), q = s0 > 1e-5 ? s / s0 : 0;
      p.setXYZ(i, x * q * R, -z * q * R, y * R * H * (1 - 0.1 * Math.exp(-Math.pow(t / 0.38, 2))) + R * H);
    }
    geo.computeVertexNormals(); boya(geo, (x, y, z, c) => c.copy(ara(0x9a100a, 0xe02a1c, Math.pow(z / (2 * R * H), 0.7))));
    g.add(ag(geo, boyali({ roughness: 0.34, clearcoat: 0.6, clearcoatRoughness: 0.18 })));
    const ro = 0.15, egim = Math.atan2(zAt(ro - 0.06) - zAt(ro + 0.06), 0.12), bas = 0.3 + k * 0.45;
    for (let i = 0; i < 5; i++) { const kol = new T.Group(), y = yaprak(0.27, 0.125); y.scale.z = 0.03; y.rotation.y = egim; y.position.set(ro - 0.13, 0, zAt(ro - 0.02) + 0.02); kol.add(y); kol.rotation.z = bas + i / 5 * Math.PI * 2; g.add(kol); }
    const gobek = kure(0.075, 0.075, 0.04, yesilKil()); gobek.position.z = zAt(0) + 0.014; g.add(gobek);
    const sap = ag(new T.CapsuleGeometry(0.034, 0.07, 6, 14), yesilKil()); sap.rotation.x = Math.PI / 2 - 0.28; sap.position.set(0, 0.014, zAt(0) + 0.078); g.add(sap);
    return g;
  }
  function limon(k) {
    const g = new T.Group(), e = yatik(g, 0.12 + (k - 2) * 0.28, 0.27);
    const geo = torna([[0, -0.4], [0.045, -0.385], [0.07, -0.33], [0.2, -0.22], [0.275, 0], [0.2, 0.22], [0.07, 0.33], [0.045, 0.385], [0, 0.4]]);
    boya(geo, (x, y, z, c) => c.copy(ara(0xffd426, 0xe2ae00, Math.pow(Math.abs(y) / 0.4, 2.2))));
    e.add(ag(geo, boyali()));
    const uc = kure(0.03, 0.022, 0.03, yesilKil()); uc.position.y = 0.4; e.add(uc);
    return g;
  }
  function patlican(k) {
    const g = new T.Group(), e = yatik(g, 0.55 + (k - 2) * 0.2, 0.26);
    const geo = torna([[0, -0.37], [0.15, -0.345], [0.245, -0.22], [0.26, -0.06], [0.2, 0.1], [0.135, 0.23], [0.11, 0.3], [0, 0.31]]);
    boya(geo, (x, y, z, c) => c.copy(ara(0x3a1763, 0x6a34a0, (y + 0.37) / 0.6)));
    e.add(ag(geo, boyali({ roughness: 0.28, clearcoat: 0.7, clearcoatRoughness: 0.14 })));
    const kep = kure(0.135, 0.07, 0.135, yesilKil()); kep.position.y = 0.3; e.add(kep);
    for (let i = 0; i < 5; i++) { const a = i / 5 * Math.PI * 2 + 0.6, y = kure(0.05, 0.1, 0.03, yesilKil()); y.position.set(Math.cos(a) * 0.115, 0.235, Math.sin(a) * 0.115); y.rotation.y = -a + Math.PI / 2; y.rotation.order = 'YXZ'; y.rotation.x = 0.28; e.add(y); }
    const sap = ag(new T.CapsuleGeometry(0.04, 0.1, 6, 14), yesilKil()); sap.position.set(0.02, 0.41, 0.01); sap.rotation.z = -0.25; e.add(sap);
    return g;
  }
  function brokoli(k) {
    const g = new T.Group(), a0 = k * 0.7;
    const sapM = kil(0x9fd06a, { roughness: 0.5, clearcoat: 0.3 }), k1 = kil(0x35a23a, { roughness: 0.5, clearcoat: 0.28 }), k2 = kil(0x2b8a33, { roughness: 0.5, clearcoat: 0.28 });
    const sap = ag(new T.CapsuleGeometry(0.1, 0.24, 6, 16), sapM); sap.position.set(0.02, -0.28, 0.13); sap.rotation.z = 0.08; sap.rotation.x = -0.2; g.add(sap);
    const orta = kure(0.2, 0.2, 0.19, k1); orta.position.set(0, 0.06, 0.32); g.add(orta);
    for (let i = 0; i < 6; i++) { const a = a0 + i / 6 * Math.PI * 2, r = 0.15 + (i % 2) * 0.012, m = kure(r, r, r * 0.95, i % 2 ? k2 : k1); m.position.set(Math.cos(a) * 0.21, 0.06 + Math.sin(a) * 0.2, 0.22); g.add(m); }
    for (let i = 0; i < 3; i++) { const a = a0 + 0.5 + i / 3 * Math.PI * 2, m = kure(0.1, 0.1, 0.095, i === 1 ? k1 : k2); m.position.set(Math.cos(a) * 0.12, 0.06 + Math.sin(a) * 0.12, 0.44); g.add(m); }
    return g;
  }
  function havuc(k) {
    const g = new T.Group(), e = yatik(g, 2.15 + (k - 2) * 0.2, 0.165), R = y => 0.06 + (y + 0.33) / 0.57 * 0.1;
    const geo = torna([[0, -0.41], [0.035, -0.4], [0.06, -0.33], [0.14, 0.08], [0.162, 0.22], [0.13, 0.29], [0, 0.3]]);
    boya(geo, (x, y, z, c) => c.copy(ara(0xff8a24, 0xf26a12, (y + 0.41) / 0.71)));
    e.add(ag(geo, boyali()));
    const cizgi = kil(0xc9500a, { roughness: 0.5, clearcoat: 0.2 });
    [[-0.14, 0.02], [0.0, -0.03], [0.13, 0.03]].forEach(([y, x]) => { const m = golgesiz(kure(0.045, 0.009, 0.012, cizgi)); m.position.set(x, y, R(y) - 0.004); e.add(m); });
    for (let i = -1; i <= 1; i++) { const y = yaprak(0.2 - Math.abs(i) * 0.03, 0.085); y.rotation.z = Math.PI / 2 - i * 0.5; y.position.set(i * 0.02, 0.27, 0.03); e.add(y); }
    return g;
  }
  function sarimsak(k) {
    const g = new T.Group(), govde = new T.Group();
    const geo = torna([[0, 0], [0.19, 0.015], [0.3, 0.13], [0.3, 0.25], [0.2, 0.39], [0.085, 0.49], [0.05, 0.58], [0.045, 0.645], [0, 0.655]], 48), p = geo.attributes.position;
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), f = Math.atan2(z, x), w = 1 + 0.055 * Math.cos(6 * f) * Math.sin(Math.min(1, y / 0.45) * Math.PI); p.setX(i, x * w); p.setZ(i, z * w); }
    geo.computeVertexNormals();
    boya(geo, (x, y, z, c) => { const f = Math.atan2(z, x); c.copy(ara(0xf7f1e6, 0xd8c3e2, (0.5 - 0.5 * Math.cos(6 * f)) * 0.55 * Math.sin(Math.min(1, y / 0.45) * Math.PI))); if (y > 0.5) c.lerp(C2.setHex(0xc7a070), Math.min(1, (y - 0.5) / 0.1)); });
    govde.add(ag(geo, boyali({ roughness: 0.42, clearcoat: 0.4 })));
    const kok = kure(0.07, 0.025, 0.07, kil(0xb9925e, { roughness: 0.7, clearcoat: 0.1 })); kok.position.y = 0.005; govde.add(kok);
    govde.rotation.x = Math.PI / 2 - 0.78; govde.rotation.order = 'ZXY'; govde.rotation.z = (k - 2) * 0.35; govde.position.set(0, -0.17, 0.2); g.add(govde);
    return g;
  }
  function mersin(k) {
    const g = new T.Group(), mavi = kil(0x3d50c6, { roughness: 0.42, clearcoat: 0.45 }), koyu = kil(0x1f2766, { roughness: 0.6, clearcoat: 0.15 });
    const a0 = k * 0.9, yer = [[Math.cos(a0) * 0.2, Math.sin(a0) * 0.2, 0.175, 0.175], [Math.cos(a0 + 2.09) * 0.2, Math.sin(a0 + 2.09) * 0.2, 0.175, 0.175], [Math.cos(a0 + 4.19) * 0.2, Math.sin(a0 + 4.19) * 0.2, 0.175, 0.175], [0, 0, 0.44, 0.165]];
    const yp = yaprak(0.24, 0.12); yp.position.set(Math.cos(a0 + 1.05) * 0.24, Math.sin(a0 + 1.05) * 0.24, 0.03); yp.rotation.z = a0 + 1.05; g.add(yp);
    yer.forEach(([x, y, z, r], i) => {
      const m = kure(r, r, r, mavi); m.position.set(x, y, z); g.add(m);
      const yon = d.set(i < 3 ? x * 1.4 : 0.15, i < 3 ? y * 1.4 - 0.1 : -0.25, 1).normalize().clone(), tac = new T.Group();
      const halka = golgesiz(ag(new T.TorusGeometry(r * 0.3, r * 0.1, 8, 20), koyu)); tac.add(halka);
      const ic = golgesiz(kure(r * 0.26, r * 0.26, r * 0.06, koyu)); ic.position.z = -r * 0.03; tac.add(ic);
      tac.position.set(x, y, z).addScaledVector(yon, r * 0.965); tac.quaternion.setFromUnitVectors(new V3(0, 0, 1), yon); g.add(tac);
    });
    return g;
  }
  function patates(k) {
    const g = new T.Group(), geo = new T.SphereGeometry(1, 40, 28), p = geo.attributes.position;
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), w = 1 + 0.13 * gurultu(x * 1.3 + k * 3, y * 1.3, z * 1.3) + 0.06 * x * y; p.setXYZ(i, x * 0.37 * w, y * 0.27 * w, z * 0.24 * w); }
    geo.computeVertexNormals(); boya(geo, (x, y, z, c) => c.copy(ara(0xb07f43, 0xd9aa68, (z + 0.24) / 0.48)));
    const m = ag(geo, boyali({ roughness: 0.6, clearcoat: 0.14, clearcoatRoughness: 0.5 })); g.add(m);
    const goz = kil(0x7c4f24, { roughness: 0.7, clearcoat: 0.05 });
    [[-0.17, 0.05], [0.04, -0.09], [0.19, 0.07], [-0.02, 0.12]].forEach(([x, y], i) => { const r = 0.024 + (i % 2) * 0.008, b = golgesiz(kure(r, r * 0.8, 0.012, goz)); b.position.set(x, y, 0.235 * Math.sqrt(Math.max(0.2, 1 - (x / 0.37) ** 2 - (y / 0.27) ** 2))); g.add(b); });
    g.children.forEach(c => { c.position.z += 0.24; }); const don = new T.Group(); don.rotation.z = 0.2 + k * 0.55; while (g.children.length) don.add(g.children[0]); g.add(don);
    return g;
  }
  function seftali(k) {
    const g = new T.Group(), R = 0.35, don = new T.Group(), geo = new T.SphereGeometry(1, 48, 32), p = geo.attributes.position;
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), yarik = z > -0.2 ? 0.07 * Math.exp(-Math.pow(x / 0.13, 2)) * Math.min(1, (z + 0.2) / 0.4) : 0, w = 1 - yarik - 0.06 * Math.exp(-((x * x + (y - 0.75) ** 2) / 0.06)) * (z > 0 ? 1 : 0); p.setXYZ(i, x * R * w, y * R * w, z * R * 0.92 * w + R * 0.92); }
    geo.computeVertexNormals(); boya(geo, (x, y, z, c) => c.copy(ara(0xffa63f, 0xe9412f, yumusak(-0.05, 0.3, -x * 0.8 + y * 0.35) * 0.95)));
    don.add(ag(geo, boyali({ roughness: 0.46, clearcoat: 0.32, clearcoatRoughness: 0.35 })));
    const sap = ag(new T.CapsuleGeometry(0.026, 0.07, 6, 12), kahveKil()); sap.position.set(0, 0.27, 0.57); sap.rotation.x = 0.9; don.add(sap);
    const yp = yaprak(0.26, 0.13); yp.position.set(0.02, 0.27, 0.56); yp.rotation.z = 0.5; yp.rotation.y = 0.25; don.add(yp);
    don.rotation.z = (k - 2) * 0.5; g.add(don);
    return g;
  }
  function armut(k) {
    const g = new T.Group(), e = yatik(g, 1.15 + (k - 2) * 0.25, 0.265);
    const geo = torna([[0, -0.37], [0.17, -0.345], [0.265, -0.21], [0.27, -0.06], [0.195, 0.09], [0.125, 0.22], [0.1, 0.29], [0.07, 0.335], [0, 0.345]]);
    boya(geo, (x, y, z, c) => c.copy(ara(0xa8c62a, 0xdbe05a, (y + 0.37) / 0.7)));
    e.add(ag(geo, boyali({ roughness: 0.4, clearcoat: 0.45 })));
    const sap = ag(new T.CapsuleGeometry(0.024, 0.09, 6, 12), kahveKil()); sap.position.set(0.012, 0.4, 0.01); sap.rotation.z = -0.2; e.add(sap);
    const yp = yaprak(0.2, 0.1); yp.position.set(0.01, 0.36, 0.03); yp.rotation.z = 0.35; e.add(yp);
    return g;
  }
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
