# Диктування в браузері

Демо-сторінка розпізнавання мовлення: українська, російська, англійська.
Розпізнавання працює в браузері. Звук нікуди не надсилається.

## Звідки файли

- Рушій і модель: [tinyasr](https://github.com/dkaraush/tinyasr), коміт `f23187c8fe49c6a6bb6ddf4ff887a8dfa25d9784`.
- `tinyasr.wasm`, `tinyasr-relaxed.wasm`: збірка `web/wasm` з незмінених вихідних кодів цього коміту
  (`cargo build --release --target wasm32-unknown-unknown`, `target-feature=+simd128`, другий файл також `+relaxed-simd`).
- `models/`: модель `en-ru-uk` і Silero VAD, стиснені gzip.

## Ліцензія

GPL-3.0-or-later, текст у файлі `LICENSE`.
