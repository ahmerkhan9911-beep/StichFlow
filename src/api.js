// REST API client connecting React frontend to Express + JSON (db.json) + 8086 Assembly backend
const BASE = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';
const TOKEN_KEY = 'stitchflow-token';

export const getToken = () => {
  try { return localStorage.getItem(TOKEN_KEY); } catch { return null; }
};
export const setToken = (t) => {
  try { if (t) localStorage.setItem(TOKEN_KEY, t); else localStorage.removeItem(TOKEN_KEY); } catch {}
};

async function request(path, options = {}) {
  const token = getToken();
  const headers = {
    'Content-Type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...(options.headers || {}),
  };
  const res = await fetch(`${BASE}${path}`, { ...options, headers });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(data.error || `Request failed (${res.status})`);
    err.status = res.status;
    throw err;
  }
  return data;
}

export const api = {
  health: () => request('/health'),

  // Auth
  login: (body) => request('/auth/login', { method: 'POST', body: JSON.stringify(body) }),
  register: (body) => request('/auth/register', { method: 'POST', body: JSON.stringify(body) }),
  logout: () => request('/auth/logout', { method: 'POST' }),
  me: () => request('/auth/me'),
  updateProfile: (body) => request('/auth/profile', { method: 'PUT', body: JSON.stringify(body) }),

  // Customers
  listCustomers: () => request('/customers'),
  getCustomer: (id) => request(`/customers/${id}`),
  createCustomer: (body) => request('/customers', { method: 'POST', body: JSON.stringify(body) }),
  updateCustomer: (id, body) => request(`/customers/${id}`, { method: 'PUT', body: JSON.stringify(body) }),
  deleteCustomer: (id) => request(`/customers/${id}`, { method: 'DELETE' }),

  // Tailors
  listTailors: () => request('/tailors'),
  getTailor: (id) => request(`/tailors/${id}`),
  createTailor: (body) => request('/tailors', { method: 'POST', body: JSON.stringify(body) }),
  updateTailor: (id, body) => request(`/tailors/${id}`, { method: 'PUT', body: JSON.stringify(body) }),
  toggleTailor: (id) => request(`/tailors/${id}/toggle`, { method: 'PATCH' }),

  // Designs (JSON with base64 data URL image support)
  listDesigns: () => request('/designs'),
  getDesign: (id) => request(`/designs/${id}`),
  createDesign: (body) => request('/designs', { method: 'POST', body: JSON.stringify(body) }),
  updateDesign: (id, body) => request(`/designs/${id}`, { method: 'PUT', body: JSON.stringify(body) }),
  deleteDesign: (id) => request(`/designs/${id}`, { method: 'DELETE' }),

  // Measurements
  listMeasurements: (params = '') => request(`/measurements${params ? '?' + params : ''}`),
  getMeasurement: (id) => request(`/measurements/${id}`),
  createMeasurement: (body) => request('/measurements', { method: 'POST', body: JSON.stringify(body) }),
  verifyMeasurement: (id, body) => request(`/measurements/${id}/verify`, { method: 'PATCH', body: JSON.stringify(body) }),
  compareMeasurements: (body) => request('/measurements/compare', { method: 'POST', body: JSON.stringify(body) }),

  // Orders
  listOrders: (params = '') => request(`/orders${params ? '?' + params : ''}`),
  getOrder: (id) => request(`/orders/${id}`),
  createOrder: (body) => request('/orders', { method: 'POST', body: JSON.stringify(body) }),
  updateOrder: (id, body) => request(`/orders/${id}`, { method: 'PUT', body: JSON.stringify(body) }),
  deleteOrder: (id) => request(`/orders/${id}`, { method: 'DELETE' }),
  reviewOrder: (id, body) => request(`/orders/${id}/review`, { method: 'PATCH', body: JSON.stringify(body) }),
  assignTailor: (id, body) => request(`/orders/${id}/assign`, { method: 'PATCH', body: JSON.stringify(body) }),
  updateOrderStatus: (id, body) => request(`/orders/${id}/status`, { method: 'PATCH', body: JSON.stringify(body) }),

  // Payments
  listPayments: () => request('/payments'),
  createPayment: (body) => request('/payments', { method: 'POST', body: JSON.stringify(body) }),
  getInvoice: (orderId) => request(`/payments/invoice/${orderId}`),

  // Production & Reports
  productionSummary: () => request('/production/summary'),
  reportsSummary: () => request('/reports/summary'),

  // Notifications
  listNotifications: () => request('/notifications'),
  markRead: (id) => request(`/notifications/${id}/read`, { method: 'PATCH' }),
  markAllRead: () => request('/notifications/read-all', { method: 'PATCH' }),

  // Reviews
  listReviews: (designId) => request(`/reviews${designId ? '?designId=' + designId : ''}`),
  createReview: (body) => request('/reviews', { method: 'POST', body: JSON.stringify(body) }),

  // 8086 Assembly calculations
  asmDashboard: () => request('/asm/dashboard'),
  calcOrder: (body) => request('/asm/orders/calculate', { method: 'POST', body: JSON.stringify(body) }),
  calcPayment: (body) => request('/asm/payments/calculate', { method: 'POST', body: JSON.stringify(body) }),
  asmDemo: (moduleName, body = {}) => request(`/asm/demo/${moduleName}`, { method: 'POST', body: JSON.stringify(body) }),
};
