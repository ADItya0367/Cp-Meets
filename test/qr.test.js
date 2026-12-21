const { test } = require('node:test');
const assert = require('node:assert/strict');
const qrcode = require('qrcode-generator');
const jsQR = require('jsqr');

test('QR codes for meeting links can be scanned back', () => {
  for (const url of ['https://cp-meets.onrender.com/abc-defg-hij', 'http://localhost:3000/zzz-yyyy-xxx', 'https://meet.example.in/qwe-rtyu-iop']) {
    const q = qrcode(0, 'M'); q.addData(url); q.make();
    const n = q.getModuleCount(), scale = 8, quiet = 4, size = (n + quiet * 2) * scale, img = new Uint8ClampedArray(size * size * 4).fill(255);
    for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (q.isDark(r, c))
      for (let y = 0; y < scale; y++) for (let x = 0; x < scale; x++) { const i = (((r + quiet) * scale + y) * size + (c + quiet) * scale + x) * 4; img[i] = img[i + 1] = img[i + 2] = 0; }
    const res = jsQR(img, size, size);
    assert.equal(res && res.data, url);
  }
});
