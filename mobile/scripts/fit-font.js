/**
 * Writes assets/fonts from the Anek Devanagari package with tighter line measurements.
 *
 * The original reserves 1.01 em above and 0.69 em below the baseline. At normal line heights Android
 * then cuts the top off Hindi vowel signs, and text sits too high in buttons. These values fit the
 * letters (highest sign 1906, of 2000 units) and centre capitals in the line. Shapes are unchanged.
 *
 * Run `node scripts/fit-font.js` after updating the font package, then rebuild the app.
 */
const fs = require('fs');
const path = require('path');

const ASCENT = 1960;
const DESCENT = 800;
const source = path.join(__dirname, '../node_modules/@expo-google-fonts/anek-devanagari');
const target = path.join(__dirname, '../assets/fonts');

const checksum = (font, start, length) => {
  let sum = 0;
  for (let i = start; i < start + length; i += 4) {
    sum = (sum + (i + 4 <= font.length ? font.readUInt32BE(i) : 0)) >>> 0;
  }
  return sum;
};

fs.mkdirSync(target, { recursive: true });
for (const weight of ['400Regular', '500Medium', '600SemiBold', '700Bold']) {
  const font = fs.readFileSync(path.join(source, weight, `AnekDevanagari_${weight}.ttf`));
  const tables = {};
  for (let i = 0; i < font.readUInt16BE(4); i++) {
    const entry = 12 + i * 16;
    tables[font.toString('latin1', entry, entry + 4)] = {
      entry,
      start: font.readUInt32BE(entry + 8),
      length: font.readUInt32BE(entry + 12),
    };
  }
  const { hhea, head, 'OS/2': os2 } = tables;
  font.writeInt16BE(ASCENT, hhea.start + 4);
  font.writeInt16BE(-DESCENT, hhea.start + 6);
  font.writeInt16BE(ASCENT, os2.start + 68);
  font.writeInt16BE(-DESCENT, os2.start + 70);
  font.writeUInt16BE(ASCENT, os2.start + 74);
  font.writeUInt16BE(DESCENT, os2.start + 76);

  font.writeUInt32BE(0, head.start + 8);
  for (const table of [hhea, os2, head]) {
    font.writeUInt32BE(checksum(font, table.start, (table.length + 3) & ~3), table.entry + 4);
  }
  font.writeUInt32BE((0xb1b0afba - checksum(font, 0, font.length)) >>> 0, head.start + 8);
  fs.writeFileSync(path.join(target, `Anek-${weight}.ttf`), font);
}
