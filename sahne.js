// Pazar Tezgâhı - 3B sahne: gökyüzü modelinden gelen ışık, güneş gölgesi, yansımalar
// Tezgâh düzlemi: x sağ, y yokuş yukarı, z düzlemden dışarı. Tezgâh geriye yatık bir sergi tahtasıdır; ürünler kasada aşağı doğru yaslanır.
(function () {
  const T = THREE, V3 = T.Vector3, U = window.Urunler;
  T.ColorManagement.legacyMode = false;
  const YATIS = 0.72;            // tezgâhın dikeyden geriye yatışı (radyan)
  const BAKIS = 0.6;             // kameranın tezgâh normalinden aşağı kayması: kasaların ön yüzü ve ürünlerin yanı görünür
  const GUNES = new V3(-0.6, 0.62, 0.5).normalize();   // güneşin yönü (dünya)
  const EN = 1.24, DUVAR = 0.1, ARA = 0.26, SATIR_ARA = 0.75, DUVAR_Y = 0.36, TABAN = 0.06, ADIM = 0.9; // ADIM: bir gözün boyu

  const S = { hazir: false }; window.Sahne = S;
  let renderer, scene, cam, gunes, kok, golgeTente, sacak, ortu, etek, canvas, alan = null, simdiki = {};
  let tepsiler = [], imza = '', sinir = null, istek = 0, kesim = null;
  const urunler = new Map(), olenler = [], dokuBellek = {};
  const uW = new V3(), nW = new V3(), isik = new V3();   // dünya: yokuş yukarı, normal; tezgâh uzayında ışık yönü

  /* ---------- dokular ---------- */
  function odunDoku(taban, koyu, budak) {
    return U.doku(512, (x, n) => {
      x.fillStyle = taban; x.fillRect(0, 0, n, n);
      for (let i = 0; i < 300; i++) {
        const px = U.h3(i, 1, 1) * n, w = 0.6 + U.h3(i, 2, 1) * 2.2;
        x.strokeStyle = koyu; x.globalAlpha = 0.05 + U.h3(i, 3, 1) * 0.16; x.lineWidth = w; x.beginPath(); x.moveTo(px, 0);
        for (let y = 0; y <= n; y += 32) x.lineTo(px + Math.sin(y / 110 + i) * 3 + U.gurultu(i, y / 140, 0) * 4, y);
        x.stroke();
      }
      x.globalAlpha = 1;
      for (let k = 0; k < (budak || 0); k++) { const kx = U.h3(k, 8, 2) * n, ky = U.h3(k, 9, 2) * n; const g = x.createRadialGradient(kx, ky, 1, kx, ky, 14); g.addColorStop(0, 'rgba(60,35,15,.6)'); g.addColorStop(1, 'rgba(60,35,15,0)'); x.fillStyle = g; x.beginPath(); x.ellipse(kx, ky, 8, 16, 0, 0, 7); x.fill(); }
    });
  }
  function kumasDoku() {
    return U.doku(128, (x, n) => {
      x.fillStyle = '#808080'; x.fillRect(0, 0, n, n);
      for (let i = 0; i < n; i += 4) { x.fillStyle = 'rgba(255,255,255,' + (0.08 + U.h3(i, 1, 5) * 0.2) + ')'; x.fillRect(i + (U.h3(i, 4, 5) < 0.3 ? 1 : 0), 0, 2, n); x.fillStyle = 'rgba(0,0,0,' + (0.08 + U.h3(i, 2, 5) * 0.2) + ')'; x.fillRect(0, i + (U.h3(i, 6, 5) < 0.3 ? 1 : 0), n, 2); }
      const d = x.getImageData(0, 0, n, n); for (let i = 0; i < n * n; i++) { const g = (U.h3(i % n, (i / n) | 0, 3) - 0.5) * 50; d.data[i * 4] += g; d.data[i * 4 + 1] += g; d.data[i * 4 + 2] += g; } x.putImageData(d, 0, 0);
    });
  }
  function seritDoku(a, b, adet) {
    return U.doku(256, (x, n) => { for (let i = 0; i < adet; i++) { x.fillStyle = i % 2 ? a : b; x.fillRect(i * n / adet, 0, n / adet + 1, n); } const d = x.getImageData(0, 0, n, n); for (let i = 0; i < n * n; i++) { const g = (U.h3(i % n, (i / n) | 0, 6) - 0.5) * 26; d.data[i * 4] += g; d.data[i * 4 + 1] += g; d.data[i * 4 + 2] += g; } x.putImageData(d, 0, 0); });
  }
  // Yumuşak koyu leke: temas gölgesi ve kasa altı kararması
  function lekeDoku(kose) {
    return U.doku(128, (x, n) => {
      x.clearRect(0, 0, n, n);
      if (kose) { x.shadowColor = 'rgba(0,0,0,1)'; x.shadowBlur = 20; x.fillStyle = 'rgba(0,0,0,1)'; x.fillRect(26, 26, n - 52, n - 52); }
      else { const g = x.createRadialGradient(n / 2, n / 2, 2, n / 2, n / 2, n / 2); g.addColorStop(0, 'rgba(0,0,0,1)'); g.addColorStop(0.45, 'rgba(0,0,0,.55)'); g.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = g; x.fillRect(0, 0, n, n); }
    });
  }
  // Kasa tabanı kenar kararması: duvar diplerinde gölge birikir
  function cerceveDoku() {
    return U.doku(128, (x, n) => { x.clearRect(0, 0, n, n); for (const [a, b, c, d2] of [[0, 0, 0, 22], [0, n, 0, n - 22], [0, 0, 22, 0], [n, 0, n - 22, 0]]) { const g = x.createLinearGradient(a, b, c, d2); g.addColorStop(0, 'rgba(0,0,0,.75)'); g.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = g; x.fillRect(0, 0, n, n); } });
  }
  const renkDoku = t => { t.encoding = T.sRGBEncoding; return t; };
  const leke = (w, h, d, op, renk) => { const m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ map: d, transparent: true, depthWrite: false, color: renk === undefined ? 0x000000 : renk, opacity: op })); m.renderOrder = 2; return m; };

  /* ---------- kurulum ---------- */
  S.baslat = function (c) {
    canvas = c;
    try { renderer = new T.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' }); } catch (e) { return false; }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.outputEncoding = T.sRGBEncoding; renderer.toneMapping = T.ACESFilmicToneMapping; renderer.toneMappingExposure = 0.6;
    renderer.physicallyCorrectLights = true; renderer.shadowMap.enabled = true; renderer.shadowMap.type = T.PCFSoftShadowMap; renderer.localClippingEnabled = true;
    scene = new T.Scene(); scene.background = new T.Color(0x16181a);
    cam = new T.PerspectiveCamera(21, 1, 0.5, 600);

    // Gökyüzü: fiziksel saçılma modeli. Ortam ışığı ve yansımalar bu gökyüzünden süzülür.
    const gok = new T.Sky(); gok.scale.setScalar(4000);
    const gu = gok.material.uniforms; gu.turbidity.value = 3.2; gu.rayleigh.value = 1.3; gu.mieCoefficient.value = 0.004; gu.mieDirectionalG.value = 0.82; gu.sunPosition.value.copy(GUNES);
    const ortam = new T.Scene(); ortam.add(gok);
    // Ufkun altı: ufuk parlaklığına yakın, pazar yeri zemini tonunda yarım küre (yansımada keskin ufuk çizgisi kalmasın)
    const altKure = new T.Mesh(new T.SphereGeometry(900, 24, 12, 0, Math.PI * 2, Math.PI / 2 - 0.04, Math.PI / 2 + 0.04), new T.MeshBasicMaterial({ color: 0xb8b3a6, side: T.BackSide })); ortam.add(altKure);
    const pm = new T.PMREMGenerator(renderer); scene.environment = pm.fromScene(ortam, 0.05, 1, 6000).texture; pm.dispose();

    gunes = new T.DirectionalLight(0xfff0d8, 3.0); gunes.castShadow = true;
    gunes.shadow.mapSize.set(2048, 2048); gunes.shadow.bias = -0.0004; gunes.shadow.normalBias = 0.02;
    scene.add(gunes); scene.add(gunes.target);
    // kenar ışığı: arkadan gelen soğuk, gölgesiz ince ışık; ürünlerin kenarını örtüden ayırır
    const kenar = new T.DirectionalLight(0xbfe6ff, 0.7); kenar.position.set(4, 3.2, -4.5); scene.add(kenar);

    kok = new T.Group(); kok.rotation.x = -YATIS; scene.add(kok); kok.updateMatrixWorld(true);
    uW.set(0, 1, 0).transformDirection(kok.matrixWorld); nW.set(0, 0, 1).transformDirection(kok.matrixWorld);
    isik.copy(GUNES).negate().transformDirection(new T.Matrix4().copy(kok.matrixWorld).invert());

    // Tezgâh örtüsü: kırışıklı branda bezi; ön kenardan aşağı sarkar
    const km = kumasDoku(); km.repeat.set(110, 110);
    const og = new T.PlaneGeometry(64, 64, 256, 256), op = og.attributes.position;
    for (let i = 0; i < op.count; i++) {
      const x = op.getX(i), y = op.getY(i);
      op.setZ(i, 0.07 * U.gurultu(x * 0.55 + 0.3 * Math.sin(y * 0.4), y * 0.16, 1) + 0.04 * U.gurultu(x * 1.5, y * 0.5, 4) + 0.014 * U.gurultu(x * 4, y * 2.2, 7) - 0.125);
    }
    og.setAttribute('color', new T.Float32BufferAttribute(new Float32Array(op.count * 3), 3)); og.computeVertexNormals();
    kesim = new T.Plane(new V3(0, 1, 0), 0);
    ortu = new T.Mesh(og, new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, bumpMap: km, bumpScale: 0.014, clippingPlanes: [kesim] }));
    ortu.receiveShadow = true; kok.add(ortu);
    // Örtünün tezgâh önünden sarkan eteği: pililer gerçek geometri
    const eg = new T.PlaneGeometry(64, 9, 320, 12), ep = eg.attributes.position;
    for (let i = 0; i < ep.count; i++) { const x = ep.getX(i), y = ep.getY(i), asagi = (4.5 - y) / 9; ep.setZ(i, (0.16 * Math.sin(x * 2.1 + Math.sin(x * 0.7) * 2) + 0.06 * Math.sin(x * 6.3)) * Math.min(1, asagi * 3)); }
    eg.setAttribute('color', new T.Float32BufferAttribute(new Float32Array(ep.count * 3), 3)); eg.computeVertexNormals();
    const em = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, bumpMap: km, bumpScale: 0.014, side: T.DoubleSide });
    etek = new T.Mesh(eg, em); etek.receiveShadow = true; kok.add(etek);
    // tezgâhın ön kenarı: örtünün altındaki kalas (kenarı yuvarlatır)
    const kg = new T.CylinderGeometry(0.13, 0.13, 64, 14, 64); kg.setAttribute('color', new T.Float32BufferAttribute(new Float32Array(kg.attributes.position.count * 3), 3));
    const kalas = new T.Mesh(kg, em); kalas.rotation.z = Math.PI / 2; kalas.receiveShadow = true; etek.userData.kalas = kalas; kok.add(kalas);

    // Tente: kadraj üstünde asılı saçak görünür; tezgâha düşen gölgesi kadraj dışındaki bezden gelir
    golgeTente = new T.Mesh(new T.BufferGeometry(), new T.MeshBasicMaterial({ colorWrite: false, depthWrite: false, side: T.DoubleSide }));
    golgeTente.castShadow = true; golgeTente.frustumCulled = false; kok.add(golgeTente);
    sacak = new T.Mesh(new T.BufferGeometry(), new T.MeshStandardMaterial({ roughness: 0.85, side: T.DoubleSide }));
    sacak.frustumCulled = false; sacak.matrixAutoUpdate = false; scene.add(sacak);

    S.malzeme = {
      odun: new T.MeshStandardMaterial({ roughness: 0.78 }), odunIc: new T.MeshStandardMaterial({ roughness: 0.88 }),
      civi: new T.MeshStandardMaterial({ color: 0x4a4a4a, roughness: 0.5, metalness: 0.8 }),
      plastik: new T.MeshStandardMaterial({ color: 0x263a52, roughness: 0.38 }), plastikIc: new T.MeshStandardMaterial({ color: 0x1b2a3c, roughness: 0.5 }),
      branda: new T.MeshStandardMaterial({ map: renkDoku(seritDoku('#c9cdc6', '#2a6a8f', 8)), roughness: 0.62, side: T.DoubleSide })
    };
    dokuBellek.yuvarlak = lekeDoku(false); dokuBellek.koseli = lekeDoku(true); dokuBellek.cerceve = cerceveDoku();
    S.gorunum({ ortu: 'petrol', kasa: 'cam', tente: false });
    S.hazir = true; return true;
  };

  /* ---------- görünümler (dükkândan alınır) ---------- */
  const ORTU = { petrol: [0x0d4248, 0x176066], bordo: [0x4a1220, 0x70202f], hardal: [0x7d5c0e, 0xa67f1d], lacivert: [0x18233f, 0x2a3a60], kareli: [0xc9c2b4, 0xe2dcd0] };
  const KASA = { cam: ['#cfa066', '#6b4520', '#a67a47', '#7a5630'], ceviz: ['#80532e', '#3b2210', '#6a4526', '#38230f'], beyaz: ['#e3dccd', '#8f8676', '#8f8473', '#5f5646'] };
  S.gorunum = function (g) {
    if (!S.malzeme) return;
    if (g.ortu !== simdiki.ortu && ORTU[g.ortu]) {
      const [a, b] = ORTU[g.ortu], c = new T.Color(), c2 = new T.Color(b);
      for (const ag of [ortu, etek, etek.userData.kalas]) { const op = ag.geometry.attributes.position, col = ag.geometry.attributes.color; for (let i = 0; i < op.count; i++) { const k = 0.5 + 0.5 * U.gurultu(op.getX(i) * 0.13, op.getY(i) * 0.13, 9); c.setHex(a).lerp(c2, k); col.setXYZ(i, c.r, c.g, c.b); } col.needsUpdate = true; }
      let t = null;
      if (g.ortu === 'kareli') { t = dokuBellek.kareli || (dokuBellek.kareli = renkDoku(U.doku(64, (x, n) => { x.fillStyle = '#efe9df'; x.fillRect(0, 0, n, n); x.fillStyle = 'rgba(176,44,52,.42)'; x.fillRect(0, 0, n / 2, n); x.fillRect(0, 0, n, n / 2); }))); t.repeat.set(230, 230); }
      for (const ag of [ortu, etek]) { ag.material.map = t; ag.material.needsUpdate = true; }
      simdiki.ortu = g.ortu;
    }
    if (g.kasa !== simdiki.kasa && KASA[g.kasa]) {
      const k = KASA[g.kasa], anahtar = 'kasa-' + g.kasa;
      const d = dokuBellek[anahtar] || (dokuBellek[anahtar] = [renkDoku(odunDoku(k[0], k[1], 2)), renkDoku(odunDoku(k[2], k[3], 0))]);
      S.malzeme.odun.map = d[0]; S.malzeme.odun.bumpMap = d[0]; S.malzeme.odun.bumpScale = 0.008; S.malzeme.odunIc.map = d[1]; S.malzeme.odun.needsUpdate = S.malzeme.odunIc.needsUpdate = true; simdiki.kasa = g.kasa;
    }
    if (!!g.tente !== simdiki.tente || !sacak.material.map) {
      simdiki.tente = !!g.tente;
      sacak.material.map = g.tente ? (dokuBellek.cizgili || (dokuBellek.cizgili = renkDoku(seritDoku('#e9e1d0', '#c8382d', 2)))) : (dokuBellek.duz || (dokuBellek.duz = renkDoku(seritDoku('#cdbf9f', '#c6b896', 2))));
      sacak.material.needsUpdate = true;
    }
  };

  /* ---------- kasalar ---------- */
  function uvKaydir(geo, k) { const uv = geo.attributes.uv, a = U.h3(k, 3, 9), b = U.h3(k, 7, 4); for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 0.5 + a, uv.getY(i) + b); }
  let kutuSay = 0;
  function tepsiYap(kap) {
    const g = new T.Group(), boy = kap * ADIM + DUVAR * 2, M = S.malzeme, dar = kap < 4;
    const dis = dar ? M.plastik : M.odun, ic = dar ? M.plastikIc : M.odunIc;
    const kutu = (w, h, d, x, y, z, m) => { const geo = new T.BoxGeometry(w, h, d); uvKaydir(geo, kutuSay++); const k = new T.Mesh(geo, m); k.position.set(x, y, z); k.castShadow = k.receiveShadow = true; g.add(k); return k; };
    // taban: her göz ayrı tahta, aralarında gerçek boşluk
    for (let j = 0; j < kap; j++) kutu(EN - DUVAR * 2 + 0.02, ADIM - (dar ? 0 : 0.035), TABAN, 0, -boy / 2 + DUVAR + ADIM * (j + 0.5), TABAN / 2, ic);
    // yan tahtalar: altta ve üstte iki çıta, arası aralık
    for (const sx of [-1, 1]) { const x = sx * (EN / 2 - DUVAR / 2); kutu(DUVAR, boy, 0.15, x, 0, 0.075, dis); kutu(DUVAR, boy, 0.15, x, 0, DUVAR_Y - 0.075, dis); }
    for (const sy of [-1, 1]) { const y = sy * (boy / 2 - DUVAR / 2); kutu(EN - DUVAR * 2, DUVAR, 0.15, 0, y, 0.075, dis); kutu(EN - DUVAR * 2, DUVAR, 0.15, 0, y, DUVAR_Y - 0.075, dis); }
    for (const sx of [-1, 1]) for (const sy of [-1, 1]) {   // köşe dikmeleri ve çivi başları
      kutu(DUVAR + 0.03, DUVAR + 0.03, DUVAR_Y + 0.04, sx * (EN / 2 - DUVAR / 2), sy * (boy / 2 - DUVAR / 2), (DUVAR_Y + 0.04) / 2, dis);
      if (!dar) { const cv = new T.Mesh(new T.CylinderGeometry(0.018, 0.018, 0.012, 8), M.civi); cv.rotation.x = Math.PI / 2; cv.position.set(sx * (EN / 2 - DUVAR / 2), sy * (boy / 2 - DUVAR / 2), DUVAR_Y + 0.046); g.add(cv); }
    }
    if (dar) {   // depo kasası: plastik, göz ayrımı kabartma, ön yüzde yazı
      for (let j = 1; j < kap; j++) kutu(EN - DUVAR * 2, 0.04, 0.05, 0, -boy / 2 + DUVAR + ADIM * j, TABAN + 0.025, dis);
      const yazi = dokuBellek.depo || (dokuBellek.depo = (() => { const c = document.createElement('canvas'); c.width = 256; c.height = 64; const x = c.getContext('2d'); x.font = '900 54px Arial, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = 'rgba(225,235,245,.92)'; x.fillText('DEPO', 128, 34); const t = new T.CanvasTexture(c); t.encoding = T.sRGBEncoding; return t; })());
      const e = new T.Mesh(new T.PlaneGeometry(0.78, 0.2), new T.MeshStandardMaterial({ map: yazi, transparent: true, roughness: 0.6, depthWrite: false })); e.position.set(0, -boy / 2 - 0.003, DUVAR_Y / 2); e.rotation.x = Math.PI / 2; g.add(e);
    }
    // kasa içi: duvar diplerinde biriken gölge
    const ci = leke(EN - DUVAR * 2, boy - DUVAR * 2, dokuBellek.cerceve, 0.5); ci.position.z = TABAN + 0.004; g.add(ci);
    // kasanın örtüye oturduğu yerdeki kararma ve seçim halesi
    const alt = leke(EN + 0.7, boy + 0.7, dokuBellek.koseli, 0.5); alt.position.set(0.06, -0.05, 0.008); alt.renderOrder = 1; g.add(alt);
    const hale = leke(EN + 1.0, boy + 1.0, dokuBellek.koseli, 0, 0xffd23f); hale.material.blending = T.AdditiveBlending; hale.position.z = 0.012; g.add(hale);
    g.userData = { kap, boy, dx: 0, sars: null, hale, haleHedef: 0 };
    return g;
  }
  // Branda: kasadan geniş, dikmelerin üstünden aşar, kenarları yere iner ve kıvrılır
  function brandaYap(boy) {
    const pay = 0.34, w = EN + pay * 2, h = boy + pay * 2, geo = new T.PlaneGeometry(w, h, 34, 70), p = geo.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), kx = Math.abs(x) / (EN / 2);
      const tumsek = 0.16 * Math.pow(Math.max(0, Math.cos((y + boy / 2) / ADIM * Math.PI)), 2) * (0.5 + 0.5 * U.gurultu(1, y * 1.3, 3)) * Math.max(0, 1 - kx * kx);
      const ust = DUVAR_Y + 0.14 + tumsek + 0.04 * U.gurultu(x * 2.4, y * 2.4, 2) + 0.025 * Math.abs(U.gurultu(x * 6, y * 3, 5));
      const dis = Math.min(1, Math.max(0, Math.max(Math.abs(x) - EN / 2, Math.abs(y) - boy / 2)) / pay);   // 0 kasa kenarı, 1 branda ucu
      const dus = dis * dis * (3 - 2 * dis);
      p.setZ(i, ust * (1 - dus) + 0.014 + 0.06 * Math.abs(Math.sin(x * 8 + y * 10)) * dus * (1 - dus) * 4);
    }
    geo.computeVertexNormals();
    const m = new T.Mesh(geo, S.malzeme.branda); m.castShadow = m.receiveShadow = true; return m;
  }
  function tepsileriKur(kasalar) {
    tepsiler.forEach(t => t && kok.remove(t));
    const n = kasalar.length, adim = EN + ARA, tamBoy = 4 * ADIM + DUVAR * 2;
    // tek sıra mı iki sıra mı: dört ve üstü kasada iki sıra ekranı doldurur
    const birim = st => { const su = st === 1 ? n : Math.ceil(n / 2), W = su * EN + (su - 1) * ARA, H = st * tamBoy + (st - 1) * SATIR_ARA; return alan ? Math.min(alan.w / W, alan.h / (H * 0.9)) : 1 / W; };
    const satir = n <= 3 ? 1 : n >= 7 ? 2 : birim(2) >= birim(1) * 0.8 ? 2 : 1, sutun = satir === 1 ? n : Math.ceil(n / 2);
    // depo kasası her zaman sıranın sonunda durur
    const dizi = kasalar.map((k, i) => i).sort((a, b) => (kasalar[a].kap < 4) - (kasalar[b].kap < 4) || a - b);
    let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
    tepsiler = new Array(n);
    dizi.forEach((i, yer) => {
      const k = kasalar[i], r = yer < sutun ? 0 : 1, ci = r === 0 ? yer : yer - sutun, adet = r === 0 ? Math.min(sutun, n) : n - sutun;
      const t = tepsiYap(k.kap), alt = satir === 1 ? -tamBoy / 2 : (r === 0 ? SATIR_ARA / 2 : -SATIR_ARA / 2 - tamBoy);
      t.position.set((ci - (adet - 1) / 2) * adim, alt + t.userData.boy / 2, 0.0);
      t.rotation.z = (U.h3(i, n, 4) - 0.5) * 0.02; t.userData.i = i; t.userData.x0 = t.position.x; kok.add(t); tepsiler[i] = t;
      x0 = Math.min(x0, t.position.x - EN / 2); x1 = Math.max(x1, t.position.x + EN / 2); y0 = Math.min(y0, alt); y1 = Math.max(y1, alt + tamBoy);
    });
    sinir = { x0, x1, y0, y1 };
  }
  // ürünler gözün alt ucuna yaslanır
  function yuvaYeri(i, j, hedef) { const t = tepsiler[i]; return hedef.set(t.userData.x0, t.position.y - t.userData.boy / 2 + DUVAR + ADIM * (j + 0.5) - 0.03, TABAN); }

  /* ---------- kamera ---------- */
  const _v = new V3();
  function ekrana(x, y, z, W, H) { _v.set(x, y, z); kok.localToWorld(_v); _v.project(cam); return [(_v.x * 0.5 + 0.5) * W, (1 - (_v.y * 0.5 + 0.5)) * H]; }
  function kutu2(b, z1, W, H) {
    let ax = 1e9, bx = -1e9, ay = 1e9, by = -1e9;
    for (const x of [b.x0, b.x1]) for (const y of [b.y0, b.y1]) for (const z of [0, z1]) { const p = ekrana(x, y, z, W, H); ax = Math.min(ax, p[0]); bx = Math.max(bx, p[0]); ay = Math.min(ay, p[1]); by = Math.max(by, p[1]); }
    return { x: ax, y: ay, w: bx - ax, h: by - ay };
  }
  const _r = new T.Raycaster(), _d = new T.Plane();
  function tezgahaIn(px, py, W, H) {   // ekran noktasının tezgâh düzlemindeki karşılığı
    _r.setFromCamera(new T.Vector2(px / W * 2 - 1, -(py / H * 2 - 1)), cam);
    _d.setFromNormalAndCoplanarPoint(nW, kok.localToWorld(new V3(0, 0, 0)));
    const p = new V3(); _r.ray.intersectPlane(_d, p); return kok.worldToLocal(p || new V3());
  }
  function yerlestir() {
    if (!sinir || !alan) return;
    const W = canvas.clientWidth, H = canvas.clientHeight;
    renderer.setSize(W, H, false); cam.aspect = W / H;
    const hedef = kok.localToWorld(new V3((sinir.x0 + sinir.x1) / 2, (sinir.y0 + sinir.y1) / 2, 0.2));
    const yon = nW.clone().multiplyScalar(Math.cos(BAKIS)).addScaledVector(uW, -Math.sin(BAKIS));
    const kur = d => { cam.position.copy(hedef).addScaledVector(yon, d); cam.up.copy(uW); cam.lookAt(hedef); cam.clearViewOffset(); cam.updateProjectionMatrix(); cam.updateMatrixWorld(true); return kutu2(sinir, 0.55, W, H); };
    let a = 6, b = 260;
    for (let k = 0; k < 32; k++) { const d = (a + b) / 2, q = kur(d); const birim = q.w / (sinir.x1 - sinir.x0); if (q.w <= alan.w && q.h <= alan.h && birim <= 112) b = d; else a = d; }
    const q = kur(b), bosluk = Math.max(0, alan.h - q.h);
    cam.setViewOffset(W, H, q.x + q.w / 2 - (alan.x + alan.w / 2), q.y - (alan.y + bosluk * 0.4), W, H); cam.updateProjectionMatrix();
    S.birimPx = q.w / (sinir.x1 - sinir.x0);

    // tezgâhın ön kenarı: en alttaki kasanın biraz altı. Örtü orada biter, etek dünyada dikine aşağı sarkar.
    const yKenar = sinir.y0 - 1.0;
    kesim.setFromNormalAndCoplanarPoint(uW, kok.localToWorld(new V3(0, yKenar, 0)));
    etek.rotation.set(YATIS, 0, 0); etek.position.set(0, yKenar - 4.5 * Math.cos(YATIS), -0.13 - 4.5 * Math.sin(YATIS));   // etek dünyada dikine sarkar, yüzü kameraya bakar
    etek.userData.kalas.position.set(0, yKenar, -0.13);

    // tente gölgesi: oyun alanının hemen üstünden başlar
    const ust = tezgahaIn(W / 2, alan.y - 26, W, H), hz = 4.2, ya = ust.y + hz * isik.y / isik.z, dalga = 1.0, sk = new T.Shape();
    sk.moveTo(-60, ya + 70); sk.lineTo(-60, ya);
    for (let x = -60; x < 60; x += dalga) sk.absarc(x + dalga / 2, ya, dalga / 2, Math.PI, Math.PI * 2, false);
    sk.lineTo(60, ya + 70);
    golgeTente.geometry.dispose(); golgeTente.geometry = new T.ShapeGeometry(sk, 8); golgeTente.position.z = hz;
    sacakKur(W, H);

    // güneş gölge kutusu: kasaların çevresi ve tentenin ilgili kısmı (dar tutulur ki gölge keskin kalsın)
    gunes.position.copy(hedef).addScaledVector(GUNES, 60); gunes.target.position.copy(hedef); gunes.target.updateMatrixWorld();
    const gz = new T.OrthographicCamera(); gz.position.copy(gunes.position); gz.lookAt(hedef); gz.updateMatrixWorld(true);
    const ters = new T.Matrix4().copy(gz.matrixWorld).invert(), nk = [], ustY = tezgahaIn(W / 2, 0, W, H).y + 0.5, m = 1.6;
    for (const x of [sinir.x0 - m, sinir.x1 + m + 1.2]) { for (const y of [yKenar - 0.6, ustY]) nk.push(new V3(x, y, 0), new V3(x, y, 2.2)); nk.push(new V3(x, ya, hz), new V3(x, ustY + hz * isik.y / isik.z + 1, hz)); }
    let l = 1e9, r = -1e9, bt = 1e9, tp = -1e9, yk = 1e9, uz = -1e9;
    for (const p of nk) { kok.localToWorld(p); p.applyMatrix4(ters); l = Math.min(l, p.x); r = Math.max(r, p.x); bt = Math.min(bt, p.y); tp = Math.max(tp, p.y); yk = Math.min(yk, -p.z); uz = Math.max(uz, -p.z); }
    const sc = gunes.shadow.camera; sc.left = l; sc.right = r; sc.top = tp; sc.bottom = bt; sc.near = Math.max(1, yk - 4); sc.far = uz + 4; sc.updateProjectionMatrix();
  }
  // Ekranın üst kenarından sarkan tente saçağı: kameranın önünde, gerçek ışıkla aydınlanan bez
  function sacakKur(W, H) {
    const D = 9, yon = cam.getWorldDirection(new V3());
    const nokta = (px, py) => { _r.setFromCamera(new T.Vector2(px / W * 2 - 1, -(py / H * 2 - 1)), cam); return _r.ray.origin.clone().addScaledVector(_r.ray.direction, D / _r.ray.direction.dot(yon)); };
    const o = nokta(0, 0), sag = nokta(1, 0).sub(o), asagi = nokta(0, 1).sub(o);
    const r = 15, alt = S.sacakAlt || 44, sk = new T.Shape(), adet = Math.ceil((W + 40) / (r * 2));
    sk.moveTo(-20, 40); sk.lineTo(-20, -alt);
    for (let k = 0; k < adet; k++) sk.absarc(-20 + r + k * r * 2, -alt, r, Math.PI, Math.PI * 2, false);
    sk.lineTo(-20 + adet * r * 2, 40);
    const geo = new T.ShapeGeometry(sk, 10), uv = geo.attributes.uv, p = geo.attributes.position;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, p.getX(i) / (r * 4), p.getY(i) / 60);
    for (let i = 0; i < p.count; i++) p.setZ(i, 4 * Math.sin(p.getX(i) / r * Math.PI * 0.5));   // saçak hafif dalgalı
    geo.computeVertexNormals();
    sacak.geometry.dispose(); sacak.geometry = geo;
    const yn = new V3().crossVectors(sag, asagi).normalize().multiplyScalar(-sag.length());
    sacak.matrix.makeBasis(sag, asagi.clone().negate(), yn).setPosition(o); sacak.matrixWorldNeedsUpdate = true;
  }
  S.kutular = function () {
    const W = canvas.clientWidth, H = canvas.clientHeight;
    return tepsiler.map(t => { const b = t.userData.boy / 2; return kutu2({ x0: t.position.x - EN / 2, x1: t.position.x + EN / 2, y0: t.position.y - b, y1: t.position.y + b }, 0.5, W, H); });
  };

  /* ---------- ürünler ---------- */
  function modelKur(rec) {
    if (rec.model) rec.grup.remove(rec.model);
    const giz = rec.v >= 100;
    rec.model = U.yap(giz ? -1 : rec.v % 100, rec.id);
    rec.model.rotation.z += giz ? (U.h3(rec.id, 3, 1) - 0.5) * 0.24 : (U.h3(rec.id, 1, 7) - 0.5) * 0.8;
    rec.model.scale.setScalar(giz ? 1 : 0.94 + U.h3(rec.id, 5, 2) * 0.12);
    rec.grup.add(rec.model);
  }
  const yay = t => 1 - Math.pow(1 - t, 3);
  function git(rec, hedef, anim, ops) {
    ops = ops || {};
    if (!anim) { rec.pos.copy(hedef); rec.tw = null; return; }
    rec.tw = { p0: rec.pos.clone(), p1: hedef.clone(), t0: performance.now() + (ops.gecikme || 0), sure: ops.sure || 250, kemer: ops.kemer || 0 };
  }
  function olcek(rec, s0, s1, sure, tepe, gecikme) { rec.sw = { s0, s1, t0: performance.now() + (gecikme || 0), sure, tepe: tepe || 0 }; }

  // durum: { kasalar: [{ kap, kilitli, urunler: [{id, v}] }] }
  // ops.ucus: satılan ürünlerin uçacağı nokta; ops.kaynak: teslimatın geldiği nokta; ops.acGecikme: kese kâğıdının açılma gecikmesi
  S.diz = function (durum, anim, ops) {
    ops = ops || {};
    const yeniImza = durum.kasalar.map(k => k.kap).join('');
    if (yeniImza !== imza) { imza = yeniImza; tepsileriKur(durum.kasalar); yerlestir(); }
    const canli = new Set(), h = new V3();
    durum.kasalar.forEach((k, i) => {
      const t = tepsiler[i], u = t.userData;
      if (k.kilitli && !u.branda) { u.branda = brandaYap(u.boy); t.add(u.branda); u.acilis = false; }
      if (!k.kilitli && u.branda) { const b = u.branda; u.branda = null; if (anim) { u.acilis = true; olenler.push({ nesne: b, ana: t, t0: performance.now() + (ops.brandaGecikme || 0), sure: 520, topla: true, tepsi: i }); } else { t.remove(b); u.acilis = false; } }
      k.urunler.forEach((ur, j) => {
        canli.add(ur.id);
        let rec = urunler.get(ur.id);
        yuvaYeri(i, j, h);
        if (!rec) {
          rec = { id: ur.id, v: ur.v, grup: new T.Group(), pos: new V3(), tw: null, sw: null, kalkik: false, leke: leke(0.86, 0.86, dokuBellek.yuvarlak, 0.5) };
          modelKur(rec); urunler.set(ur.id, rec); kok.add(rec.grup); kok.add(rec.leke);
          if (anim) {
            const gec = (k.urunler.length - 1 - j) * 70;
            if (ops.kaynak) { rec.pos.set(ops.kaynak.x, ops.kaynak.y, 1.4); olcek(rec, 0.3, 1, 480, 0, gec); } else rec.pos.set(h.x, sinir.y1 + 5 + j * 0.4, 0.9);
            git(rec, h, true, { sure: 480, gecikme: gec, kemer: ops.kaynak ? 1.3 : 0 });
          } else rec.pos.copy(h);
        } else {
          if (rec.v !== ur.v) { rec.v = ur.v; if (anim && ops.acGecikme) rec.acZaman = performance.now() + ops.acGecikme; else { rec.acZaman = 0; modelKur(rec); if (anim) olcek(rec, 0.4, 1, 320, 0.25); } }
          const fark = rec.i !== i || rec.j !== j;
          if (fark || rec.kalkik || rec.pos.distanceToSquared(h) > 1e-6) git(rec, h, anim, { kemer: fark ? 0.95 : 0, sure: fark ? 270 : 150 });
        }
        rec.i = i; rec.j = j; rec.kalkik = false; rec.gizle = k.kilitli || !!u.acilis;
      });
    });
    for (const [id, rec] of urunler) if (!canli.has(id)) {
      urunler.delete(id); kok.remove(rec.leke);
      if (anim) olenler.push({ nesne: rec.grup, ana: kok, t0: performance.now() + (rec.j || 0) * 55, sure: 400, p0: rec.pos.clone(), p1: ops.ucus ? new V3(ops.ucus.x, ops.ucus.y, 1.0) : new V3(rec.pos.x, rec.pos.y + 7, 1.2), ucus: true }); else kok.remove(rec.grup);
    }
    iste();
  };
  // Seçili kasanın üstteki n ürününü kaldır, kasanın altında sarı hale yak
  S.sec = function (i, n) {
    const h = new V3(), tum = [...urunler.values()];
    tepsiler.forEach((t, k) => { t.userData.haleHedef = k === i ? 0.85 : 0; });
    for (const rec of tum) {
      const adet = i >= 0 && rec.i === i ? tum.filter(r => r.i === i).length : 0;
      const kalk = i >= 0 && rec.i === i && rec.j >= adet - n;
      if (kalk !== rec.kalkik) { rec.kalkik = kalk; yuvaYeri(rec.i, rec.j, h); if (kalk) { h.z += 0.85; h.y += 0.2; } git(rec, h, true, { sure: 160 }); }
    }
    iste();
  };
  // Yeni oyuna geçerken sahnedeki ürünleri ve kasaları sıfırla
  S.temizle = function () {
    for (const r of urunler.values()) { kok.remove(r.grup); kok.remove(r.leke); } urunler.clear();
    for (const o of olenler) o.ana.remove(o.nesne); olenler.length = 0;
    imza = '';
  };
  S.salla = function (i) { const t = tepsiler[i]; if (t) { t.userData.sars = performance.now(); iste(); } };
  S.zipla = function (i, gecikme) { for (const rec of urunler.values()) if (rec.i === i) olcek(rec, 1, 1, 380, 0.16, gecikme); iste(); };
  // kazanınca boş kasalar sırayla hafifçe zıplar
  S.kutla = function () { const t0 = performance.now(); tepsiler.forEach((t, k) => { t.userData.zip = t0 + k * 70; }); iste(); };
  S.ekrandan = function (px, py) { return tezgahaIn(px, py, canvas.clientWidth, canvas.clientHeight); };
  S.alanAyarla = function (a) { alan = a; imza = ''; };   // sıradaki dizilişte kasalar yeni alana göre yerleşir
  S.mesgul = function () { if (olenler.length) return true; for (const r of urunler.values()) if (r.tw || r.sw || r.acZaman) return true; return tepsiler.some(t => t.userData.sars || t.userData.zip || Math.abs(t.userData.hale.material.opacity - t.userData.haleHedef) > 0.02); };

  // Her ürünün küçük resmi: aynı ışık ve aynı modelle çizilir, arayüzde kullanılır
  S.kucukResimler = function (adet) {
    const boy = 160, sahne = new T.Scene(), kam = new T.PerspectiveCamera(22, 1, 0.1, 50), sonuc = {};
    sahne.environment = scene.environment;
    const g2 = new T.DirectionalLight(0xfff0d8, 3.0); g2.position.set(-3, 4, 5); sahne.add(g2);
    kam.position.set(0, -0.75, 2.55); kam.up.set(0, 1, 0); kam.lookAt(0, 0, 0.3);
    const c2 = document.createElement('canvas'); c2.width = c2.height = boy; const x2 = c2.getContext('2d');
    const eskiAlfa = renderer.getClearAlpha(); renderer.setClearColor(0x000000, 0); renderer.setSize(boy, boy, false);
    const cek = (m, ad) => { sahne.add(m); renderer.render(sahne, kam); x2.clearRect(0, 0, boy, boy); x2.drawImage(renderer.domElement, 0, 0, boy, boy); sonuc[ad] = c2.toDataURL('image/png'); sahne.remove(m); };
    for (let t = -1; t < adet; t++) cek(U.yap(t, 1), t);
    kam.position.set(0, -4.2, 7.4); kam.lookAt(0, 0, 0.2);
    for (const ad of ['dar', 'branda']) {
      const m = tepsiYap(ad === 'dar' ? 3 : 4); if (ad === 'branda') m.add(brandaYap(m.userData.boy));
      if (ad === 'dar') for (let j = 0; j < 2; j++) { const u = U.yap(j === 0 ? 1 : 0, 3); u.position.set(0, -m.userData.boy / 2 + DUVAR + ADIM * (j + 0.5), TABAN); m.add(u); }
      m.rotation.z = -0.35; m.scale.setScalar(ad === 'dar' ? 0.8 : 0.6); cek(m, ad);
    }
    renderer.setClearColor(0x000000, eskiAlfa);
    return sonuc;
  };

  /* ---------- çizim döngüsü (yalnızca hareket varken çalışır) ---------- */
  function iste() { if (!istek) istek = requestAnimationFrame(dongu); }
  function dongu() {
    istek = 0; const t = performance.now(); let aktif = false;
    for (const tp of tepsiler) {
      if (!tp) continue;
      const u = tp.userData;
      if (u.sars) { const k = (t - u.sars) / 280; if (k >= 1) { u.sars = null; u.dx = 0; } else { u.dx = Math.sin(k * Math.PI * 4) * 0.1 * (1 - k); aktif = true; } tp.position.x = u.x0 + u.dx; }
      if (u.zip) { const k = (t - u.zip) / 360; if (k >= 1) { u.zip = null; tp.position.z = 0; } else { tp.position.z = k > 0 ? 0.22 * Math.sin(k * Math.PI) : 0; aktif = true; } }
      const hm = u.hale.material, fark = u.haleHedef - hm.opacity; if (Math.abs(fark) > 0.02) { hm.opacity += fark * 0.3; aktif = true; } else hm.opacity = u.haleHedef;
    }
    for (const r of urunler.values()) {
      let sars = 0;
      if (r.acZaman) {   // kese kâğıdı: taşıma bitince kısa sarsılır ve açılır
        if (t >= r.acZaman) { r.acZaman = 0; modelKur(r); olcek(r, 0.4, 1, 340, 0.28); } else { const kalan = r.acZaman - t; if (kalan < 170) sars = Math.sin(kalan / 13) * 0.13; }
        aktif = true;
      }
      if (r.tw) { const k = (t - r.tw.t0) / r.tw.sure; if (k >= 1) { r.pos.copy(r.tw.p1); r.tw = null; } else { if (k > 0) { r.pos.lerpVectors(r.tw.p0, r.tw.p1, yay(k)); r.pos.z += r.tw.kemer * Math.sin(Math.PI * k); } aktif = true; } }
      let s = 1;
      if (r.sw) { const k = (t - r.sw.t0) / r.sw.sure; if (k >= 1) r.sw = null; else { s = k < 0 ? r.sw.s0 : r.sw.s0 + (r.sw.s1 - r.sw.s0) * yay(k) + r.sw.tepe * Math.sin(Math.PI * k); aktif = true; } }
      const tp = tepsiler[r.i], dx = tp ? tp.userData.dx : 0, dz = tp ? tp.position.z : 0;
      r.grup.rotation.z = sars; r.grup.position.set(r.pos.x + dx, r.pos.y, r.pos.z + dz); r.grup.scale.setScalar(r.kalkik ? s * 1.1 : s); r.grup.visible = !r.gizle;
      // temas gölgesi: ürün tabana değdiği yerde koyu, kalktıkça genişleyip solar
      const yuk = Math.max(0, r.pos.z - TABAN), kk = Math.min(1, yuk / 1.1);
      r.leke.visible = !r.gizle; r.leke.position.set(r.pos.x + dx + yuk * 0.35, r.pos.y - yuk * 0.25, TABAN + 0.009 + dz); r.leke.scale.setScalar(s * (1 + kk * 0.7)); r.leke.material.opacity = 0.55 * (1 - kk * 0.75);
    }
    for (let i = olenler.length - 1; i >= 0; i--) {
      const o = olenler[i], k = (t - o.t0) / o.sure;
      if (k >= 1) {
        o.ana.remove(o.nesne); olenler.splice(i, 1); aktif = true;
        if (o.topla) { if (tepsiler[o.tepsi]) tepsiler[o.tepsi].userData.acilis = false; for (const r of urunler.values()) if (r.i === o.tepsi) r.gizle = false; }
        continue;
      }
      aktif = true;
      if (k < 0) continue;
      if (o.ucus) { const e = k * k * (3 - 2 * k); o.nesne.position.lerpVectors(o.p0, o.p1, e); o.nesne.position.z += 1.5 * Math.sin(k * Math.PI); o.nesne.scale.setScalar(1 - 0.62 * e); }
      if (o.topla) {   // branda yana doğru toplanır; %65'ten sonra altındaki ürünler görünür
        const e = k * k; o.nesne.scale.set(1 - 0.85 * e, 1 - 0.3 * e, 1 + 0.6 * Math.sin(k * Math.PI)); o.nesne.position.x = e * (EN * 0.75); o.nesne.position.z = 0.25 * Math.sin(k * Math.PI);
        if (k > 0.65) for (const r of urunler.values()) if (r.i === o.tepsi) r.gizle = false;
      }
    }
    renderer.render(scene, cam);
    if (aktif) iste();
  }
  S.kamera = () => cam; S.isleyici = () => renderer;
  S.ciz = function () { if (S.hazir) { if (istek) cancelAnimationFrame(istek); dongu(); } };
})();
