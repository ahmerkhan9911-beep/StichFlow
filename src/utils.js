const pad = (n) => String(n).padStart(2, '0');
const iso = (x) => `${x.getFullYear()}-${pad(x.getMonth() + 1)}-${pad(x.getDate())}`;
export const daysFromToday = (n) => { const x = new Date(); x.setDate(x.getDate() + n); return iso(x); };
export const today = () => daysFromToday(0);

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const MONTHS_LONG = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const parts = (s) => (s || '').slice(0, 10).split('-').map(Number);
export const dayMonth = (s) => { if (!s) return ''; const [, m, d] = parts(s); return `${pad(d)} ${MONTHS[(m || 1) - 1]}`; };
export const fmtDate = (s) => { if (!s) return ''; const [y] = parts(s); return `${dayMonth(s)} ${y}`; };
export const fmtDateTime = (s) => {
  if (!s) return '';
  const dt = new Date(s);
  if (Number.isNaN(dt.getTime())) return fmtDate(s);
  return `${pad(dt.getDate())} ${MONTHS[dt.getMonth()]} ${dt.getFullYear()} ${pad(dt.getHours())}:${pad(dt.getMinutes())}`;
};
export const shortDate = (s) => (s ? `${dayMonth(s)} ${String(s).slice(2, 4)}` : '');
export const longToday = () => { const x = new Date(); return `${WEEKDAYS[x.getDay()]}, ${pad(x.getDate())} ${MONTHS_LONG[x.getMonth()]} ${x.getFullYear()}`; };
export const lastSixMonths = () => [...Array(6)].map((_, i) => MONTHS[(new Date().getMonth() + i - 5 + 12) % 12]);

export const money = (v) => 'Rs. ' + Math.round(Number(v) || 0).toLocaleString('en-US');
export const statusClass = (s) => 'st-' + (s || '').toLowerCase().replace(/[ -]/g, '');

export const ORDER_STATUSES = [
  'Pending', 'Approved', 'Rejected', 'Assigned', 'Measurements Review',
  'Cutting', 'Stitching', 'Fitting', 'Quality Check', 'Ready for Delivery',
  'Delivered', 'Completed',
];

export const GARMENTS = ['Shalwar Kameez', 'Kurta', 'Sherwani', 'Waistcoat', 'Three-Piece Suit', 'Business Suit', 'Lehenga', 'Shirt', 'Trouser'];
export const METHODS = ['Cash', 'Bank Transfer', 'JazzCash', 'Easypaisa', 'Card'];

export const STAGES = ['Approved', 'Assigned', 'Cutting', 'Stitching', 'Fitting', 'Quality Check', 'Ready for Delivery', 'Delivered'];
export const stageIndex = (s) => ({
  Pending: -1, Rejected: -1, Approved: 0, Assigned: 1, 'Measurements Review': 1,
  Cutting: 2, Stitching: 3, Fitting: 4, 'Quality Check': 5,
  'Ready for Delivery': 6, Delivered: 7, Completed: 7,
}[s] ?? -1);

export const TAILOR_NEXT = {
  Assigned: ['Measurements Review', 'Cutting'],
  'Measurements Review': ['Cutting'],
  Cutting: ['Stitching'],
  Stitching: ['Fitting'],
  Fitting: ['Quality Check'],
  'Quality Check': ['Ready for Delivery'],
};

export const ADMIN_NEXT = {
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

export const MEAS_FIELDS = ['Shoulder', 'Chest', 'Waist', 'Hips', 'SleeveLength', 'ShirtLength', 'TrouserLength', 'Neck', 'Armhole'];
export const spaced = (f) => f.replace(/([A-Z])/g, ' $1').trim();
export const toUnit = (inches, unit) => {
  const n = Number(inches) || 0;
  return unit === 'cm' ? (n * 2.54).toFixed(1) : n.toFixed(2).replace(/\.00$/, '');
};

export const idOf = (x) => (typeof x === 'object' && x ? (x._id || x.id) : x);
export const isEmail = (v) => /^[^@\s]+@[^@\s]+$/.test(v);

export const matches = (f, text, date, status) =>
  (!f.q || text.join(' ').toLowerCase().includes(f.q.toLowerCase())) &&
  (!f.status || status === f.status) &&
  (!f.from || !date || date >= f.from) &&
  (!f.to || !date || date <= f.to);

const API_ORIGIN = (import.meta.env.VITE_API_URL || 'http://localhost:5000/api').replace(/\/api\/?$/, '');
export const mediaUrl = (url) => {
  if (!url) return null;
  if (/^(https?:|data:)/i.test(url)) return url;
  return `${API_ORIGIN}${url.startsWith('/') ? '' : '/'}${url}`;
};
