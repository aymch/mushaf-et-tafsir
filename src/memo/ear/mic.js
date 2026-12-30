// In the thread of the sound: what the microphone gives, a tenth of a second at a time, goes straight to worker.js, so that
// nothing is lost while the page is busy drawing.
/* global AudioWorkletProcessor, registerProcessor, sampleRate */
registerProcessor('mic', class extends AudioWorkletProcessor {
  constructor() {
    super();
    this.piece = new Float32Array(Math.round(sampleRate / 10)); this.filled = 0;
    this.port.onmessage = e => { this.out = e.data; };
  }

  process([[sound]]) {
    if (!sound || !this.out) return true;
    for (const x of sound) {
      this.piece[this.filled++] = x;
      if (this.filled === this.piece.length) { this.out.postMessage(this.piece); this.filled = 0; }
    }
    return true;
  }
});
