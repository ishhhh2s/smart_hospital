import { createContext, useCallback, useContext, useMemo, useState } from 'react';
import api, { clearSession, readSession, writeSession } from '../api/client';

const AuthContext = createContext(null);
export const useAuth = () => useContext(AuthContext);

export const HOME = { patient: '/patient', doctor: '/doctor', receptionist: '/receptionist', admin: '/admin' };

export function AuthProvider({ children }) {
  const [session, setSession] = useState(() => readSession());

  // Step 1 – Login (returns a token that still needs the role to be confirmed)
  const login = useCallback(async (email, password, remember) => {
    const { data } = await api.post('/auth/login', { email, password, remember });
    writeSession(data.token, data.user, remember);
    setSession({ token: data.token, user: data.user, remember });
    return data.user;
  }, []);

  // Step 2 – Select Role
  const selectRole = useCallback(async (role) => {
    const { data } = await api.post('/auth/select-role', { role, remember: session.remember });
    writeSession(data.token, data.user, session.remember);
    setSession({ token: data.token, user: data.user, remember: session.remember });
    return data.user;
  }, [session.remember]);

  const logout = useCallback(() => {
    clearSession();
    setSession({ token: null, user: null, remember: false });
  }, []);

  const value = useMemo(() => ({ user: session.token ? session.user : null, login, selectRole, logout }), [session, login, selectRole, logout]);
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
