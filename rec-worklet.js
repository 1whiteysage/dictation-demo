// Забирает звук микрофона кусками и отдаёт странице (моно, частота = частота AudioContext, здесь 16 кГц).
class Rec extends AudioWorkletProcessor {
  process(inputs) {
    const ch = inputs[0] && inputs[0][0];
    if (ch) this.port.postMessage(ch.slice(0));
    return true;
  }
}
registerProcessor("rec", Rec);
