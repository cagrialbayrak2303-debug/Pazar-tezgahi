// Pazar Tezgâhı - oyun mantığı, 2. sürüm (ekrandan bağımsız; tarayıcıda ve testte aynı dosya çalışır)
// Bölüm (L): değişmeyen kurallar  -> { sira, tir, kap, kilit }
// Durum (D): oyun sırasında değişen -> { T: kasalar, m: hizmet edilen müşteriler (bit), ti: sıradaki kamyonet kasası, s: satış sayısı }
// Ürün değeri: tür numarası; 100 eklenmişse "gizli" (üstü açılana kadar ? görünür)
(function (g) {
  const KAP = 4, PENCERE = 3, GIZ = 100;

  function rastgele(tohum) {
    let a = tohum >>> 0;
    return function () {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  const tip = x => x % GIZ;
  const kopya = T => T.map(k => k.slice());

  function ustSeri(k) {
    if (!k.length) return 0;
    const t = k[k.length - 1];
    let n = 1;
    while (n < k.length && k[k.length - 1 - n] === t) n++;
    return n;
  }
  // Dolu kasa: 4'lük kasada 4 aynı ürün (dar kasa hiç dolmaz, yalnız ara depo olur)
  function dolu(L, i, k) {
    if (L.kap[i] !== KAP || k.length !== KAP) return false;
    const t = tip(k[0]);
    return tip(k[1]) === t && tip(k[2]) === t && tip(k[3]) === t;
  }
  function acik(L, D, i) { return L.kilit[i] <= D.s; }

  function hamleSayisi(L, D, a, b) {
    if (a === b || !acik(L, D, a) || !acik(L, D, b)) return 0;
    const A = D.T[a], B = D.T[b];
    if (!A.length || dolu(L, a, A)) return 0;
    const bos = L.kap[b] - B.length;
    if (bos <= 0) return 0;
    if (B.length && B[B.length - 1] !== A[A.length - 1]) return 0;
    return Math.min(ustSeri(A), bos);
  }

  // Sıranın önündeki, tezgâhtan alışveriş yapabilen müşteriler
  function pencere(L, D) {
    const o = [];
    if (!L.sira) return o;
    const n = L.pencere || PENCERE;
    for (let c = 0; c < L.sira.length && o.length < n; c++) if (!((D.m >> c) & 1)) o.push(c);
    return o;
  }

  // Bir hamle: taşı, altından çıkan gizli ürünü aç, dolan kasayı sat, kamyonetten yenisini indir.
  // kare verilirse her aşamanın görüntüsü sırayla eklenir (ekran bunları oynatır).
  function adim(L, D, a, b, kare) {
    const n = hamleSayisi(L, D, a, b);
    if (!n) return null;
    const T = kopya(D.T);
    let m = D.m, ti = D.ti, s = D.s;
    for (let i = 0; i < n; i++) T[b].push(T[a].pop());
    const A = T[a];
    if (A.length && A[A.length - 1] >= GIZ) A[A.length - 1] -= GIZ;
    const doldu = dolu(L, b, T[b]);
    if (doldu) T[b] = T[b].map(tip);
    if (kare) kare.push({ T: kopya(T), m, ti, s, olay: { tur: 'tasi', a, b, n, doldu } });
    if (L.sira) {
      for (;;) {
        let oldu = false;
        const p = pencere(L, { m });
        dis: for (const c of p) {
          for (let i = 0; i < T.length; i++) {
            if (L.kilit[i] <= s && dolu(L, i, T[i]) && tip(T[i][0]) === L.sira[c]) {
              T[i] = []; m |= (1 << c); s++;
              if (kare) kare.push({ T: kopya(T), m, ti, s, olay: { tur: 'sat', i, c } });
              if (ti < L.tir.length) {
                T[i] = L.tir[ti].slice(); ti++;
                if (kare) kare.push({ T: kopya(T), m, ti, s, olay: { tur: 'teslim', i } });
              }
              oldu = true;
              break dis;
            }
          }
        }
        if (!oldu) break;
      }
    }
    return { T, m, ti, s };
  }

  function bitti(L, D) {
    if (L.sira) return D.m === Math.pow(2, L.sira.length) - 1;
    return D.T.every((k, i) => k.length === 0 || dolu(L, i, k));
  }

  // İşe yarar hamleler (aynı boydaki boş kasaya tek tür ürünü taşımak sayılmaz)
  function hamleler(L, D) {
    const out = [], T = D.T;
    for (let a = 0; a < T.length; a++) {
      const A = T[a];
      if (!A.length || !acik(L, D, a) || dolu(L, a, A)) continue;
      const gorulen = [];
      for (let b = 0; b < T.length; b++) {
        const n = hamleSayisi(L, D, a, b);
        if (!n) continue;
        if (!T[b].length) {
          if (ustSeri(A) === A.length && L.kap[b] <= L.kap[a]) continue;
          if (gorulen.includes(L.kap[b])) continue;
          gorulen.push(L.kap[b]);
        }
        out.push([a, b, n]);
      }
    }
    return out;
  }

  function anahtar(L, D) {
    return D.T.map((k, i) => k.join(',') + '/' + L.kap[i] + (L.kilit[i] > D.s ? 'k' : '')).sort().join('|') + '#' + D.m;
  }

  // Derinlik öncelikli çözücü: bölümün çözülebildiğini kanıtlar
  function coz(L, D0, sinir, r) {
    const gorulen = new Set(), yol = [];
    let dugum = 0;
    function git(D) {
      if (bitti(L, D)) return true;
      if (++dugum > sinir) return false;
      const key = anahtar(L, D);
      if (gorulen.has(key)) return false;
      gorulen.add(key);
      const hs = hamleler(L, D), T = D.T;
      const puan = h => (T[h[1]].length ? T[h[1]].length + h[2] : -1) + (r ? r() * 1.5 : 0);
      const sirali = hs.map(h => [puan(h), h]).sort((x, y) => y[0] - x[0]).map(x => x[1]); hs.length = 0; hs.push(...sirali);
      for (const [a, b] of hs) {
        yol.push([a, b]);
        if (git(adim(L, D, a, b))) return true;
        yol.pop();
        if (dugum > sinir) return false;
      }
      return false;
    }
    return git(D0) ? yol.slice() : null;
  }

  // Üç yıldız sınırı: çözücüyü farklı sıralamalarla çalıştır, en kısa yolun %15 fazlası
  function sinirBul(L, D, ilk, tohum) {
    let en = ilk.length, yol = ilk;
    const r = rastgele(tohum);
    for (let k = 0; k < 40; k++) { const y = coz(L, D, 4000, r); if (y && y.length < en) { en = y.length; yol = y; } }
    return { par: Math.ceil(en * 1.1), yol };
  }

  // Bölüm planı: hangi bölümde hangi kural var
  function plan(s) {
    if (s <= 5) { const tur = [0, 2, 3, 3, 4, 5][s]; return { mod: 'klasik', tur, kasa: s === 1 ? 3 : tur + 2 }; }
    const p = { mod: 'sira' };
    p.B = s < 8 ? 3 : s < 14 ? 4 : s < 24 ? 5 : 6;
    p.tur = Math.min(p.B + (s < 10 ? 1 : 2) + (s >= 30 ? 1 : 0) + (s >= 38 ? 1 : 0), 10);   // 30'dan sonra şeftali, 38'den sonra armut da gelir
    p.M = Math.min(5 + Math.floor((s - 6) * 0.45), 12);
    p.gizli = s >= 11 ? Math.min(0.22 + (s - 11) * 0.012, 0.4) : 0;
    p.dar = s >= 16;
    p.kilit = s >= 21 ? (s >= 30 ? 2 : 1) : 0;
    p.taze = s >= 26;
    return p;
  }
  // Yeni kuralın ilk göründüğü bölümler
  const TANITIM = { 6: 'sira', 11: 'gizli', 16: 'dar', 21: 'kilit', 26: 'taze' };

  function karistir(dizi, r) {
    for (let i = dizi.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [dizi[i], dizi[j]] = [dizi[j], dizi[i]]; }
    return dizi;
  }

  function uretKlasik(p, tohum) {
    for (let dene = 0; dene < 80; dene++) {
      const r = rastgele(tohum + dene * 7919);
      const havuz = [];
      for (let t = 0; t < p.tur; t++) for (let i = 0; i < KAP; i++) havuz.push(t);
      karistir(havuz, r);
      const T = [];
      for (let k = 0; k < p.kasa; k++) T.push(k < p.tur ? havuz.slice(k * KAP, k * KAP + KAP) : []);
      if (T.some(k => k.length && ustSeri(k) >= 3)) continue;
      const sira = []; for (let t = 0; t < p.tur; t++) sira.push(t); karistir(sira, r);
      const L = { sira, tir: [], kap: T.map(() => KAP), kilit: T.map(() => 0), pencere: p.tur }; // ilk bölümlerde bütün fişler açık
      const D = { T, m: 0, ti: 0, s: 0 };
      const yol = coz(L, D, 30000);
      if (!yol) continue;
      const sb = sinirBul(L, D, yol, tohum + 5);
      return { L, D, par: sb.par, taze: null, cozum: sb.yol.length };
    }
    return null;
  }

  // Müşteri sıralı bölüm: her müşteri 4'lük bir kasa ister; mal tezgâhta ve kamyonette karışık durur
  function uretSira(p0, tohum) {
    for (let dene = 0; dene < 200; dene++) {
      const p = Object.assign({}, p0);
      if (dene >= 90) p.dar = false;          // çözüm bulunamazsa kuralları adım adım gevşet
      if (dene >= 140) p.kilit = 0;
      const r = rastgele(tohum + dene * 7919);
      const sira = [];
      const kacin = Math.min(p.B, p.tur - 1);
      for (let j = 0; j < p.M; j++) {
        let t;
        do { t = Math.floor(r() * p.tur); } while (sira.slice(Math.max(0, j - kacin), j).includes(t));
        sira.push(t);
      }
      const C = sira.map(t => [t, t, t, t]);
      // Tezgâhtaki kasaları kendi aralarında karıştır
      const bas = [];
      for (let i = 0; i < p.B; i++) bas.push(...C[i]);
      karistir(bas, r);
      for (let i = 0; i < p.B; i++) C[i] = bas.slice(i * KAP, i * KAP + KAP);
      // Komşu teslimatlar arasında ürün değiş tokuşu
      const tur = Math.round(p.M * (dene < 60 ? 2.2 : 1.2));
      for (let k = 0; k < tur; k++) {
        const i = Math.floor(r() * p.M), j = Math.min(p.M - 1, i + 1 + Math.floor(r() * 2));
        if (i === j || (i < p.B && j < p.B)) continue;
        const x = Math.floor(r() * KAP), y = Math.floor(r() * KAP);
        [C[i][x], C[j][y]] = [C[j][y], C[i][x]];
      }
      if (C.some(k => ustSeri(k) >= 3)) continue;
      const kap = [], kilit = [];
      for (let i = 0; i < p.B; i++) { kap.push(KAP); kilit.push(0); }
      kap.push(KAP, p.dar ? 3 : KAP); kilit.push(0, 0);
      if (p.kilit) kilit[Math.floor(r() * p.B)] = p.kilit;
      if (p.gizli) C.forEach((k, ci) => { if (ci < p.B && kilit[ci]) return; for (let x = 0; x < KAP - 1; x++) if (r() < p.gizli) k[x] += GIZ; });
      const T = C.slice(0, p.B).map(k => k.slice());
      T.push([], []);
      const L = { sira, tir: C.slice(p.B), kap, kilit };
      const D = { T, m: 0, ti: 0, s: 0 };
      const yol = coz(L, D, 25000);
      if (!yol) continue;
      const sb = sinirBul(L, D, yol, tohum + dene + 5);
      let taze = null;
      if (p.taze && p.M >= 6) {
        // acelesi olan müşteri: öne geldiği andan satıldığı ana kadar geçen hamlenin 1,5 katı süre
        const c = 3 + Math.floor(r() * 2);
        let E = D, n = 0, n0 = null, n1 = null;
        for (const [a, b] of sb.yol) { if (n0 === null && pencere(L, E).includes(c)) n0 = n; E = adim(L, E, a, b); n++; if ((E.m >> c) & 1) { n1 = n; break; } }
        if (n0 !== null && n1 !== null) taze = { musteri: c, butce: Math.min(15, Math.max(6, Math.ceil((n1 - n0) * 1.2) + 2)) };
      }
      return { L, D, par: sb.par, taze, cozum: sb.yol.length, deneme: dene };
    }
    return null;
  }

  function uret(s) {
    const p = plan(s);
    const u = p.mod === 'klasik' ? uretKlasik(p, s * 1000003 + 11) : uretSira(p, s * 1000003 + 11);
    if (u) u.plan = p;
    return u;
  }
  // Günün pazarı: tarihten üretilir, o gün herkese aynı bölüm
  function uretGun(tarih) {
    const p = { mod: 'sira', B: 5, tur: 7, M: 10, gizli: 0.35, dar: true, kilit: 0, taze: false };
    const u = uretSira(p, tarih * 31 + 5);
    if (u) u.plan = p;
    return u;
  }

  const PT = { KAP, PENCERE, GIZ, TANITIM, tip, ustSeri, dolu, acik, hamleSayisi, pencere, adim, bitti, hamleler, coz, plan, uret, uretGun, rastgele };
  g.PT = PT;
  if (typeof module !== 'undefined' && module.exports) module.exports = PT;
})(typeof globalThis !== 'undefined' ? globalThis : this);
