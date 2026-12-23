const VERSION = 6;
const SIZE = VERSION * 4 + 17;
const DATA_CODEWORDS = 136;
const ECC_CODEWORDS_PER_BLOCK = 18;
const BLOCK_COUNT = 2;

function gfMultiply(a, b) {
  let result = 0;
  while (b) {
    if (b & 1) result ^= a;
    a <<= 1;
    if (a & 0x100) a ^= 0x11d;
    b >>>= 1;
  }
  return result;
}

function reedSolomonGenerator(degree) {
  let polynomial = [1];
  let root = 1;
  for (let i = 0; i < degree; i += 1) {
    const next = new Array(polynomial.length + 1).fill(0);
    for (let j = 0; j < polynomial.length; j += 1) {
      next[j] ^= polynomial[j];
      next[j + 1] ^= gfMultiply(polynomial[j], root);
    }
    polynomial = next;
    root = gfMultiply(root, 2);
  }
  return polynomial;
}

function errorCorrection(data) {
  const generator = reedSolomonGenerator(ECC_CODEWORDS_PER_BLOCK);
  const blocks = [];
  for (let block = 0; block < BLOCK_COUNT; block += 1) {
    const part = data.slice(block * 68, (block + 1) * 68);
    const remainder = new Array(ECC_CODEWORDS_PER_BLOCK).fill(0);
    for (const value of part) {
      const factor = value ^ remainder[0];
      remainder.copyWithin(0, 1);
      remainder[remainder.length - 1] = 0;
      for (let i = 0; i < remainder.length; i += 1) remainder[i] ^= gfMultiply(generator[i + 1], factor);
    }
    blocks.push({ data: part, ecc: remainder });
  }
  const interleaved = [];
  for (let i = 0; i < 68; i += 1) for (const block of blocks) interleaved.push(block.data[i]);
  for (let i = 0; i < ECC_CODEWORDS_PER_BLOCK; i += 1) for (const block of blocks) interleaved.push(block.ecc[i]);
  return interleaved;
}

function encodeBytes(text) {
  const bytes = [...new TextEncoder().encode(text)];
  if (bytes.length > 134) throw new Error('Authenticator setup link is too long for the QR code.');
  const bits = [];
  const appendBits = (value, length) => {
    for (let i = length - 1; i >= 0; i -= 1) bits.push((value >>> i) & 1);
  };
  appendBits(0b0100, 4);
  appendBits(bytes.length, 8);
  for (const byte of bytes) appendBits(byte, 8);
  for (let i = 0; i < Math.min(4, DATA_CODEWORDS * 8 - bits.length); i += 1) bits.push(0);
  while (bits.length % 8) bits.push(0);
  const words = [];
  for (let i = 0; i < bits.length; i += 8) {
    let word = 0;
    for (let j = 0; j < 8; j += 1) word = (word << 1) | bits[i + j];
    words.push(word);
  }
  for (let pad = 0; words.length < DATA_CODEWORDS; pad += 1) words.push(pad % 2 === 0 ? 0xec : 0x11);
  return errorCorrection(words);
}

function formatInformation(mask) {
  const data = (0b01 << 3) | mask; // Error-correction level L.
  let remainder = data << 10;
  for (let bit = 14; bit >= 10; bit -= 1) if ((remainder >>> bit) & 1) remainder ^= 0x537 << (bit - 10);
  return ((data << 10) | remainder) ^ 0x5412;
}

function buildMatrix(text) {
  const modules = Array.from({ length: SIZE }, () => new Array(SIZE).fill(false));
  const functionModules = Array.from({ length: SIZE }, () => new Array(SIZE).fill(false));
  const setFunction = (x, y, dark) => {
    if (x < 0 || y < 0 || x >= SIZE || y >= SIZE) return;
    modules[y][x] = Boolean(dark);
    functionModules[y][x] = true;
  };
  const finder = (left, top) => {
    for (let dy = -1; dy <= 7; dy += 1) for (let dx = -1; dx <= 7; dx += 1) {
      const x = left + dx;
      const y = top + dy;
      const inside = dx >= 0 && dx <= 6 && dy >= 0 && dy <= 6;
      const distance = Math.max(Math.abs(dx - 3), Math.abs(dy - 3));
      const dark = inside && (distance === 3 || distance <= 1);
      setFunction(x, y, dark);
    }
  };
  finder(0, 0);
  finder(SIZE - 7, 0);
  finder(0, SIZE - 7);

  for (let i = 8; i < SIZE - 8; i += 1) {
    setFunction(i, 6, i % 2 === 0);
    setFunction(6, i, i % 2 === 0);
  }
  for (let dy = -2; dy <= 2; dy += 1) for (let dx = -2; dx <= 2; dx += 1) {
    const distance = Math.max(Math.abs(dx), Math.abs(dy));
    setFunction(34 + dx, 34 + dy, distance === 2 || distance === 0);
  }

  for (let i = 0; i <= 5; i += 1) setFunction(8, i, false);
  setFunction(8, 7, false); setFunction(8, 8, false); setFunction(7, 8, false);
  for (let i = 9; i < 15; i += 1) setFunction(14 - i, 8, false);
  for (let i = 0; i < 8; i += 1) setFunction(SIZE - 1 - i, 8, false);
  for (let i = 8; i < 15; i += 1) setFunction(8, SIZE - 15 + i, false);
  setFunction(8, SIZE - 8, true);

  const stream = encodeBytes(text);
  let bitIndex = 0;
  let upward = true;
  for (let right = SIZE - 1; right >= 1; right -= 2) {
    if (right === 6) right = 5;
    for (let offset = 0; offset < SIZE; offset += 1) {
      const y = upward ? SIZE - 1 - offset : offset;
      for (let side = 0; side < 2; side += 1) {
        const x = right - side;
        if (functionModules[y][x]) continue;
        const byte = stream[Math.floor(bitIndex / 8)] || 0;
        const dataBit = bitIndex < stream.length * 8 ? (byte >>> (7 - (bitIndex % 8))) & 1 : 0;
        modules[y][x] = Boolean(dataBit ^ (((x + y) % 2) === 0 ? 1 : 0));
        bitIndex += 1;
      }
    }
    upward = !upward;
  }

  const format = formatInformation(0);
  for (let i = 0; i <= 5; i += 1) modules[i][8] = Boolean((format >>> i) & 1);
  modules[7][8] = Boolean((format >>> 6) & 1);
  modules[8][8] = Boolean((format >>> 7) & 1);
  modules[8][7] = Boolean((format >>> 8) & 1);
  for (let i = 9; i < 15; i += 1) modules[8][14 - i] = Boolean((format >>> i) & 1);
  for (let i = 0; i < 8; i += 1) modules[8][SIZE - 1 - i] = Boolean((format >>> i) & 1);
  for (let i = 8; i < 15; i += 1) modules[SIZE - 15 + i][8] = Boolean((format >>> i) & 1);
  modules[SIZE - 8][8] = true;
  return modules;
}

export function makeQrSvg(text, accessibleLabel = 'Authenticator setup QR code') {
  const modules = buildMatrix(text);
  const quiet = 4;
  const extent = SIZE + quiet * 2;
  let path = '';
  for (let y = 0; y < SIZE; y += 1) for (let x = 0; x < SIZE; x += 1) {
    if (modules[y][x]) path += `M${x + quiet} ${y + quiet}h1v1h-1z`;
  }
  return `<svg class="auth-qr" viewBox="0 0 ${extent} ${extent}" role="img" aria-label="${accessibleLabel}" xmlns="http://www.w3.org/2000/svg"><rect width="100%" height="100%" fill="#fff"/><path d="${path}" fill="#132a3a" shape-rendering="crispEdges"/></svg>`;
}
