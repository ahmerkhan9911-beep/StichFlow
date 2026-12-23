// Minimal REST API client connecting the React frontend to the 8086 Assembly Express backend.
const BASE = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';

async function request(path, options = {}) {
  const res = await fetch(`${BASE}${path}`, {
    headers: { 'Content-Type': 'application/json', ...(options.headers || {}) },
    ...options,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || `Request failed (${res.status})`);
  }
  return data;
}

export const api = {
  health: () => request('/health'),
  getDb: () => request('/db'),
  resetDb: () => request('/db/reset', { method: 'POST' }),

  login: (body) => request('/auth/login', { method: 'POST', body: JSON.stringify(body) }),
  register: (body) => request('/auth/register', { method: 'POST', body: JSON.stringify(body) }),

  createCustomer: (body) => request('/customers', { method: 'POST', body: JSON.stringify(body) }),
  updateCustomer: (id, body) => request(`/customers/${id}`, { method: 'PUT', body: JSON.stringify(body) }),
  deleteCustomer: (id) => request(`/customers/${id}`, { method: 'DELETE' }),

  createMeasurement: (body) => request('/measurements', { method: 'POST', body: JSON.stringify(body) }),
  compareMeasurements: (body) => request('/asm/measurements/compare', { method: 'POST', body: JSON.stringify(body) }),

  createDesign: (body) => request('/designs', { method: 'POST', body: JSON.stringify(body) }),
  deleteDesign: (id) => request(`/designs/${id}`, { method: 'DELETE' }),

  createOrder: (body) => request('/orders', { method: 'POST', body: JSON.stringify(body) }),
  updateOrder: (id, body) => request(`/orders/${id}`, { method: 'PUT', body: JSON.stringify(body) }),
  deleteOrder: (id) => request(`/orders/${id}`, { method: 'DELETE' }),
  calcOrder: (body) => request('/asm/orders/calculate', { method: 'POST', body: JSON.stringify(body) }),

  createPayment: (body) => request('/payments', { method: 'POST', body: JSON.stringify(body) }),
  calcPayment: (body) => request('/asm/payments/calculate', { method: 'POST', body: JSON.stringify(body) }),

  advanceProduction: (id) => request(`/production/${id}/advance`, { method: 'POST' }),
  productionSummary: () => request('/asm/production/summary'),

  createFitFix: (body) => request('/fitfix', { method: 'POST', body: JSON.stringify(body) }),
  updateFitFixStatus: (id, status) => request(`/fitfix/${id}/status`, { method: 'PATCH', body: JSON.stringify({ status }) }),

  dashboard: () => request('/asm/dashboard'),
  demo: (moduleName, body = {}) => request(`/asm/demo/${moduleName}`, { method: 'POST', body: JSON.stringify(body) }),
};
