// Consistent 12-status workflow matching StitchFlow Pro requirements
const STATUS_LIST = [
  'Pending',              // 0
  'Approved',             // 1
  'Rejected',             // 2
  'Assigned',             // 3
  'Measurements Review',  // 4
  'Cutting',              // 5
  'Stitching',            // 6
  'Fitting',              // 7
  'Quality Check',        // 8
  'Ready for Delivery',   // 9
  'Delivered',            // 10
  'Completed',            // 11
];

const MEAS_FIELDS = [
  'Shoulder',
  'Chest',
  'Waist',
  'Hips',
  'SleeveLength',
  'ShirtLength',
  'TrouserLength',
  'Neck',
  'Armhole',
];

// Controlled status transitions by role
const TAILOR_ALLOWED_TRANSITIONS = {
  Assigned: ['Measurements Review', 'Cutting'],
  'Measurements Review': ['Cutting'],
  Cutting: ['Stitching'],
  Stitching: ['Fitting'],
  Fitting: ['Quality Check'],
  'Quality Check': ['Ready for Delivery'],
};

const ADMIN_ALLOWED_TRANSITIONS = {
  Pending: ['Approved', 'Rejected'],
  Approved: ['Assigned', 'Rejected'],
  Assigned: ['Measurements Review', 'Cutting', 'Rejected'],
  'Measurements Review': ['Cutting', 'Assigned'],
  Cutting: ['Stitching'],
  Stitching: ['Fitting'],
  Fitting: ['Quality Check', 'Stitching'],
  'Quality Check': ['Ready for Delivery', 'Fitting'],
  'Ready for Delivery': ['Delivered'],
  Delivered: ['Completed'],
};

function canTransition(role, fromStatus, toStatus) {
  if (role === 'Customer') return false;
  if (role === 'Admin') {
    return (ADMIN_ALLOWED_TRANSITIONS[fromStatus] || []).includes(toStatus);
  }
  if (role === 'Tailor') {
    return (TAILOR_ALLOWED_TRANSITIONS[fromStatus] || []).includes(toStatus);
  }
  return false;
}

function nextTailorStatus(current) {
  const list = TAILOR_ALLOWED_TRANSITIONS[current] || [];
  return list[0] || null;
}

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

// Convert centimeters to canonical inches (rounded to 0.25" for exact 8086 integer math)
function toInches(val, unit = 'in') {
  const n = Number(val) || 0;
  if (n <= 0) return 0;
  const inches = unit === 'cm' ? n / 2.54 : n;
  return Math.round(inches * 4) / 4;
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
  TAILOR_ALLOWED_TRANSITIONS,
  ADMIN_ALLOWED_TRANSITIONS,
  canTransition,
  nextTailorStatus,
  statusToCode,
  padStatus9,
  splitU32,
  toWordList,
  toSignedWordList,
  toInches,
  isEmail,
  badRequest,
  notFound,
};
