const pad = (n) => String(n).padStart(2, '0');
const iso = (x) => `${x.getFullYear()}-${pad(x.getMonth() + 1)}-${pad(x.getDate())}`;
export const daysFromToday = (n) => { const x = new Date(); x.setDate(x.getDate() + n); return iso(x); };
export const today = () => daysFromToday(0);

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const MONTHS_LONG = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const parts = (s) => s.split('-').map(Number);
export const dayMonth = (s) => { if (!s) return ''; const [, m, d] = parts(s); return `${pad(d)} ${MONTHS[m - 1]}`; };
export const fmtDate = (s) => (s ? `${dayMonth(s)} ${parts(s)[0]}` : '');
export const shortDate = (s) => (s ? `${dayMonth(s)} ${s.slice(2, 4)}` : '');
export const longToday = () => { const x = new Date(); return `${WEEKDAYS[x.getDay()]}, ${pad(x.getDate())} ${MONTHS_LONG[x.getMonth()]} ${x.getFullYear()}`; };
export const lastSixMonths = () => [...Array(6)].map((_, i) => MONTHS[(new Date().getMonth() + i - 5 + 12) % 12]);

export const money = (v) => 'Rs. ' + Math.round(Number(v) || 0).toLocaleString('en-US');
export const statusClass = (s) => 'st-' + (s || '').toLowerCase().replace(/[ -]/g, '');

export const STAGES = ['Confirmed', 'Cutting', 'Stitching', 'Fitting', 'Ready', 'Delivered'];
export const stageIndex = (s) => ({ Pending: -1, Confirmed: 0, Cutting: 1, Stitching: 2, Fitting: 3, Alteration: 3, Ready: 4, Delivered: 5 }[s] ?? -1);

export const MEAS_FIELDS = ['Shoulder', 'Chest', 'Waist', 'Hips', 'SleeveLength', 'ShirtLength', 'TrouserLength', 'Neck', 'Armhole'];
export const spaced = (f) => f.replace(/([A-Z])/g, ' $1').trim();

export const nextId = (list) => Math.max(0, ...list.map((x) => x.id)) + 1;
export const isEmail = (v) => /^[^@\s]+@[^@\s]+$/.test(v);

// Table filtering (search / status / date range), same rules as the old site.js
export const matches = (f, text, date, status) =>
  (!f.q || text.join(' ').toLowerCase().includes(f.q.toLowerCase())) &&
  (!f.status || status === f.status) &&
  (!f.from || !date || date >= f.from) &&
  (!f.to || !date || date <= f.to);
