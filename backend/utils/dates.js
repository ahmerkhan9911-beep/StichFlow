const pad = (n) => String(n).padStart(2, '0');
const iso = (x) => `${x.getFullYear()}-${pad(x.getMonth() + 1)}-${pad(x.getDate())}`;

function daysFromToday(n) {
  const x = new Date();
  x.setDate(x.getDate() + n);
  return iso(x);
}

function today() {
  return daysFromToday(0);
}

// Convert 'YYYY-MM-DD' into a small unsigned 16-bit day index relative to 2020-01-01
// so 8086 16-bit registers can compare ANY dates from 2020 to 2199 with CMP/JA/JB/JE!
const EPOCH_MS = Date.UTC(2020, 0, 1);
function dateToDay16(isoDate) {
  if (!isoDate || typeof isoDate !== 'string') return 0;
  const parts = isoDate.split('-').map(Number);
  if (parts.length !== 3 || parts.some(Number.isNaN)) return 0;
  const ms = Date.UTC(parts[0], parts[1] - 1, parts[2]);
  const diff = Math.round((ms - EPOCH_MS) / 86400000);
  return Math.max(0, Math.min(65535, diff));
}

function nextId(list) {
  return Math.max(0, ...list.map((x) => Number(x.id) || 0)) + 1;
}

module.exports = { daysFromToday, today, dateToDay16, nextId };
