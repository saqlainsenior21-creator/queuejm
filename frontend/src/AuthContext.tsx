import React, { createContext, useContext, useState, useEffect } from 'react';

interface User { id: string; name: string; email: string; role: string; phone?: string; agency_id?: string; }
interface AuthCtx { user: User | null; token: string | null; login: (token: string, user: User) => void; logout: () => void; }

const Ctx = createContext<AuthCtx>({ user: null, token: null, login: () => {}, logout: () => {} });

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(() => { try { return JSON.parse(localStorage.getItem('qjm_user') || 'null'); } catch { return null; } });
  const [token, setToken] = useState<string | null>(() => localStorage.getItem('qjm_token'));

  function login(t: string, u: User) { setToken(t); setUser(u); localStorage.setItem('qjm_token', t); localStorage.setItem('qjm_user', JSON.stringify(u)); }
  function logout() { setToken(null); setUser(null); localStorage.removeItem('qjm_token'); localStorage.removeItem('qjm_user'); }

  return <Ctx.Provider value={{ user, token, login, logout }}>{children}</Ctx.Provider>;
}

export const useAuth = () => useContext(Ctx);

export async function api(path: string, opts: RequestInit = {}, token?: string | null) {
  const res = await fetch(`/api${path}`, {
    ...opts,
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}), ...opts.headers },
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Request failed');
  return data;
}
