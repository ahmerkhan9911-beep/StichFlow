import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { seed } from './data/sampleData';
import { api } from './api';
import { money, today, daysFromToday, dayMonth } from './utils';

const Ctx = createContext(null);
const KEY = 'stitchflow-v1';
const load = () => {
  try { const s = JSON.parse(sessionStorage.getItem(KEY)); if (s?.db) return s; } catch { /* storage unavailable */ }
  return { db: seed(), user: null };
};

export function StoreProvider({ children }) {
  const [state, setState] = useState(load);
  const [asmSummary, setAsmSummary] = useState(null);
  const [asmProduction, setAsmProduction] = useState(null);
  const [backendStatus, setBackendStatus] = useState('loading');

  useEffect(() => {
    try { sessionStorage.setItem(KEY, JSON.stringify(state)); } catch { /* quota / private mode */ }
  }, [state]);

  const applyServerState = useCallback((payload) => {
    if (payload?.db) setState((s) => ({ ...s, db: payload.db }));
    if (payload?.summary) setAsmSummary(payload.summary);
    if (payload?.production) setAsmProduction(payload.production);
  }, []);

  const refresh = useCallback(async () => {
    try {
      const data = await api.getDb();
      applyServerState(data);
      setBackendStatus('connected');
      return data;
    } catch {
      setBackendStatus('offline');
      return null;
    }
  }, [applyServerState]);

  const refreshAsm = useCallback(async () => {
    try {
      const data = await api.dashboard();
      if (data?.summary) setAsmSummary(data.summary);
      if (data?.production) setAsmProduction(data.production);
      setBackendStatus('connected');
    } catch {
      setBackendStatus('offline');
    }
  }, []);

  useEffect(() => { refresh(); }, [refresh]);

  // update(draft => ...) : kept for compatibility
  const update = (fn) => setState((s) => { const db = structuredClone(s.db); fn(db); return { ...s, db }; });
  const setUser = (user) => setState((s) => ({ ...s, user }));

  return (
    <Ctx.Provider value={{
      db: state.db,
      user: state.user,
      update,
      setUser,
      api,
      refresh,
      refreshAsm,
      applyServerState,
      asmSummary,
      asmProduction,
      backendStatus,
      ...helpers(state.db),
    }}>
      {children}
    </Ctx.Provider>
  );
}

export const useStore = () => useContext(Ctx);

function helpers(db) {
  const getCustomer = (id) => db.customers.find((c) => c.id === Number(id));
  const customerName = (id) => getCustomer(id)?.name ?? 'Unknown';
  const getDesign = (id) => db.designs.find((d) => d.id === Number(id));
  const getOrder = (id) => db.orders.find((o) => o.id === Number(id));
  const paid = (orderId) => db.payments.filter((p) => p.orderId === orderId).reduce((a, p) => a + p.amount, 0);
  const balance = (o) => o.totalAmount - paid(o.id);
  const isOverdue = (o) => o.deliveryDate < today() && o.status !== 'Delivered';
  const isDue48 = (o) => o.status !== 'Delivered' && o.deliveryDate >= today() && o.deliveryDate <= daysFromToday(2);

  const alerts = () => {
    const list = [];
    const add = (category, level, message, to) => list.push({ category, level, message, to });
    db.orders.filter(isOverdue).forEach((o) => add('Overdue Order', 'danger', `${o.orderNumber} (${customerName(o.customerId)}) was due ${dayMonth(o.deliveryDate)}.`, `/Orders/Details/${o.id}`));
    db.orders.filter(isDue48).forEach((o) => add('Due within 48 hours', 'warning', `${o.orderNumber} (${customerName(o.customerId)}) is due ${dayMonth(o.deliveryDate)}.`, `/Orders/Details/${o.id}`));
    db.orders.filter((o) => o.status !== 'Delivered' && balance(o) > 0 && (o.status === 'Ready' || o.deliveryDate <= daysFromToday(2)))
      .forEach((o) => add('Pending Payment', 'info', `${o.orderNumber} has ${money(balance(o))} outstanding.`, `/Payments/Create?orderId=${o.id}`));
    db.orders.filter((o) => o.status === 'Fitting' || o.status === 'Alteration').forEach((o) => add('Pending Fitting', 'warning', `${o.orderNumber} is waiting for fitting/alteration.`, '/FitFix'));
    db.orders.filter((o) => ['Cutting', 'Stitching', 'Confirmed'].includes(o.status) && o.deliveryDate <= daysFromToday(1))
      .forEach((o) => add('Production Delay', 'danger', `${o.orderNumber} is still in ${o.status} close to its deadline.`, '/Production'));
    return list;
  };

  return { getCustomer, customerName, getDesign, getOrder, paid, balance, isOverdue, isDue48, alerts };
}
