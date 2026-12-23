const STATUS_LIST = ['Pending', 'Confirmed', 'Cutting', 'Stitching', 'Fitting', 'Alteration', 'Ready', 'Delivered'];
const MEAS_FIELDS = ['Shoulder', 'Chest', 'Waist', 'Hips', 'SleeveLength', 'ShirtLength', 'TrouserLength', 'Neck', 'Armhole'];

function statusToCode(status) {
  const idx = STATUS_LIST.indexOf(status);
  return idx >= 0 ? idx : 0;
}

function padStatus9(status) {
  return String(status || 'PENDING').toUpperCase().slice(0, 9).padEnd(9, ' ');
}

function splitU32(val) {
  const n = Math.max(0, Math.round(Number(val) || 0)) >>> 0;
  return { lo: n & 0xFFFF, hi: (n >>> 16) & 0xFFFF, value: n };
}

function toWordList(arr) {
  if (!arr || arr.length === 0) return '0';
  return arr.map((x) => Math.max(0, Math.min(65535, Math.round(Number(x) || 0)))).join(', ');
}

function toSignedWordList(arr) {
  if (!arr || arr.length === 0) return '0';
  return arr.map((x) => Math.max(-32768, Math.min(32767, Math.round(Number(x) || 0)))).join(', ');
}

function isEmail(v) {
  return /^[^@\s]+@[^@\s]+$/.test(String(v || ''));
}

function badRequest(res, message) {
  return res.status(400).json({ error: message });
}

function notFound(res, message = 'Record not found.') {
  return res.status(404).json({ error: message });
}

module.exports = {
  STATUS_LIST,
  MEAS_FIELDS,
  statusToCode,
  padStatus9,
  splitU32,
  toWordList,
  toSignedWordList,
  isEmail,
  badRequest,
  notFound,
};
