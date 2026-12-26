import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { api, getToken, setToken } from './api';

const Ctx = createContext(null);

export function StoreProvider({ children }) {
  const [user, setUserState] = useState(null);
  const [authReady, setAuthReady] = useState(false);
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);

  const loadNotifications = useCallback(async () => {
    if (!getToken()) { setNotifications([]); setUnreadCount(0); return; }
    try {
      const data = await api.listNotifications();
      setNotifications(data.notifications || []);
      setUnreadCount(data.unreadCount || 0);
    } catch {
      /* ignore transient */
    }
  }, []);

  const restoreSession = useCallback(async () => {
    const token = getToken();
    if (!token) {
      setUserState(null);
      setAuthReady(true);
      return;
    }
    try {
      const data = await api.me();
      setUserState(data.user);
    } catch {
      setToken(null);
      setUserState(null);
    } finally {
      setAuthReady(true);
    }
  }, []);

  useEffect(() => { restoreSession(); }, [restoreSession]);
  useEffect(() => { if (user) loadNotifications(); }, [user, loadNotifications]);

  const loginSuccess = useCallback((token, loggedInUser) => {
    setToken(token);
    setUserState(loggedInUser);
  }, []);

  const logout = useCallback(() => {
    api.logout().catch(() => {});
    setToken(null);
    setUserState(null);
    setNotifications([]);
    setUnreadCount(0);
  }, []);

  const setUser = useCallback((nextUser) => {
    if (!nextUser) logout();
    else setUserState(nextUser);
  }, [logout]);

  return (
    <Ctx.Provider value={{
      user,
      authReady,
      setUser,
      loginSuccess,
      logout,
      api,
      notifications,
      unreadCount,
      loadNotifications,
      restoreSession,
    }}>
      {children}
    </Ctx.Provider>
  );
}

export const useStore = () => useContext(Ctx);
