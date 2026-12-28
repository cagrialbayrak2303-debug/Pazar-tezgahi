# Pazar Tezgâhı

Telefonda tek parmakla oynanan 3B sıralama bulmacası. Tezgâhtaki kasalarda karışık duran meyve ve sebzeleri türüne göre toplarsın; dolan kasa sıradaki siparişe satılır, kamyonetten yenisi iner.

## Dosyalar

- `index.html` — arayüz, oyun akışı, kayıt
- `oyun-mantik.js` — kurallar, bölüm üretimi, çözücü (çizimden bağımsız)
- `sahne.js` — 3B sahne: tezgâh, kasalar, ışık, gölge, canlandırma
- `urunler.js` — ürün modelleri
- `three.min.js`, `gokyuzu.js` — three.js r147 ve gökyüzü (MIT lisanslı, three.js projesinden)

## Çalıştırma

Derleme yok. Klasörü herhangi bir statik sunucuyla aç:

    python3 -m http.server 8000

Sonra tarayıcıda `http://localhost:8000` adresine git.
