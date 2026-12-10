// Розпізнавання в окремому потоці браузера: tinyasr (WebAssembly) + одна модель.
// Сторінка запускає один такий потік з початковою моделлю tinyasr (en, ru, uk).
// Звук не залишає пристрій: мережа потрібна лише щоб узяти файли з цієї ж папки.
let x = null, models = 0;
const enc = new TextEncoder(), dec = new TextDecoder();
const mem = () => new Uint8Array(x.memory.buffer); // буфер змінюється, коли пам'ять росте: брати щоразу заново

// Сервер може віддати *.gz як є або вже розпакованим (Content-Encoding: gzip).
// Тому дивимось на перші два байти: 1f 8b — це ще gzip.
async function gunzip(url) {
  const r = await fetch(url);
  if (!r.ok) throw new Error(url + ": " + r.status);
  let data = new Uint8Array(await r.arrayBuffer());
  if (data[0] === 0x1f && data[1] === 0x8b) {
    const stream = new Blob([data]).stream().pipeThrough(new DecompressionStream("gzip"));
    data = new Uint8Array(await new Response(stream).arrayBuffer());
  }
  return data;
}

function put(bytes) {
  const p = x.tinyasr_alloc(bytes.length);
  mem().set(bytes, p);
  return p;
}

function cstr(p) {
  const m = mem();
  let e = p;
  while (m[e]) e++;
  return dec.decode(m.subarray(p, e));
}

// Спершу швидкий модуль (relaxed SIMD); якщо браузер його не розуміє, беремо звичайний.
async function instantiate(base) {
  const imports = { env: { now: () => performance.now() / 1000 } };
  let last = null;
  for (const name of ["tinyasr-relaxed.wasm", "tinyasr.wasm"]) {
    try { return await WebAssembly.instantiateStreaming(fetch(base + name), imports); }
    catch (e) { last = e; }
  }
  throw last;
}

async function load(base, model) {
  const [mod, asr, vad] = await Promise.all([
    instantiate(base),
    gunzip(base + model),
    gunzip(base + "models/silero_vad.onnx.gz"),
  ]);
  x = mod.instance.exports;
  const a = put(asr), v = put(vad), err = x.tinyasr_alloc(256);
  models = x.tinyasr_load(a, asr.length, v, vad.length, err, 256);
  if (!models) throw new Error("tinyasr_load: " + cstr(err));
  x.tinyasr_dealloc(a, asr.length); // бібліотека скопіювала файли до себе
  x.tinyasr_dealloc(v, vad.length);
  x.tinyasr_dealloc(err, 256);
  return {};
}

// Запис цілком: один прохід з повним контекстом, промінь за замовчуванням (4).
function recognize(pcm, lang) {
  const t0 = performance.now();
  const p = x.tinyasr_alloc(pcm.length * 4);
  new Float32Array(x.memory.buffer, p, pcm.length).set(pcm);
  const l = put(enc.encode(lang + "\0"));
  const f = x.tinyasr_file_new(models, p, pcm.length, l, 0);
  const words = [];
  for (let r; (r = x.tinyasr_file_next(f));) words.push(...JSON.parse(cstr(r)));
  x.tinyasr_file_free(f);
  x.tinyasr_dealloc(p, pcm.length * 4);
  x.tinyasr_dealloc(l, lang.length + 1);
  let text = "";
  for (const w of words) text += (text && !w.join ? " " : "") + w.text;
  return { text, ms: performance.now() - t0 };
}

onmessage = async ev => {
  const m = ev.data;
  try {
    if (m.type === "load") postMessage({ id: m.id, ...(await load(m.base, m.model)) });
    else if (m.type === "recognize") postMessage({ id: m.id, ...recognize(m.pcm, m.lang) });
  } catch (e) {
    postMessage({ id: m.id, error: String(e) });
  }
};
