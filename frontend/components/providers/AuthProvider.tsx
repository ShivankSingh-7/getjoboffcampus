'use client';

import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { apiFetch, setCsrfToken } from '@/lib/api';
import type { UserDTO } from '@/lib/types';

interface AuthContextValue {
  user: UserDTO | null;
  loading: boolean;
  emailAlertsAvailable: boolean;
  savedIds: Set<string>;
  refreshUser: () => Promise<void>;
  setUserFromAuth: (user: UserDTO, csrfToken?: string) => void;
  logout: () => Promise<void>;
  toggleBookmark: (targetType: 'job' | 'resource', targetId: string) => Promise<boolean>;
  isSaved: (targetType: 'job' | 'resource', targetId: string) => boolean;
}

const AuthContext = createContext<AuthContextValue>({
  user: null,
  loading: true,
  emailAlertsAvailable: false,
  savedIds: new Set(),
  refreshUser: async () => undefined,
  setUserFromAuth: () => undefined,
  logout: async () => undefined,
  toggleBookmark: async () => false,
  isSaved: () => false,
});

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<UserDTO | null>(null);
  const [loading, setLoading] = useState(true);
  const [emailAlertsAvailable, setEmailAlertsAvailable] = useState(false);
  const [savedIds, setSavedIds] = useState<Set<string>>(new Set());

  const loadBookmarks = useCallback(async () => {
    const res = await apiFetch<{
      ids: Array<{ targetType: 'job' | 'resource'; targetId: string }>;
    }>('/me/bookmarks');
    if (res.ok && res.data?.ids) {
      setSavedIds(new Set(res.data.ids.map((i) => `${i.targetType}:${i.targetId}`)));
    }
  }, []);

  const refreshUser = useCallback(async () => {
    setLoading(true);
    const res = await apiFetch<{ user: UserDTO; emailAlertsAvailable?: boolean }>('/auth/me');
    if (res.ok && res.data?.user) {
      setUser(res.data.user);
      setEmailAlertsAvailable(Boolean(res.data.emailAlertsAvailable));
      await loadBookmarks();
    } else {
      setUser(null);
      setSavedIds(new Set());
    }
    setLoading(false);
  }, [loadBookmarks]);

  useEffect(() => {
    void refreshUser();
  }, [refreshUser]);

  const setUserFromAuth = useCallback(
    (nextUser: UserDTO, csrfToken?: string) => {
      if (csrfToken) setCsrfToken(csrfToken);
      setUser(nextUser);
      void loadBookmarks();
    },
    [loadBookmarks]
  );

  const logout = useCallback(async () => {
    await apiFetch('/auth/logout', { method: 'POST' });
    setCsrfToken(null);
    setUser(null);
    setSavedIds(new Set());
  }, []);

  const isSaved = useCallback(
    (targetType: 'job' | 'resource', targetId: string) => savedIds.has(`${targetType}:${targetId}`),
    [savedIds]
  );

  const toggleBookmark = useCallback(
    async (targetType: 'job' | 'resource', targetId: string) => {
      if (!user) return false;
      const key = `${targetType}:${targetId}`;
      const currentlySaved = savedIds.has(key);

      if (currentlySaved) {
        const res = await apiFetch(`/me/bookmarks/${targetType}/${targetId}`, {
          method: 'DELETE',
        });
        if (res.ok) {
          setSavedIds((prev) => {
            const next = new Set(prev);
            next.delete(key);
            return next;
          });
          return false;
        }
        return true;
      }

      const res = await apiFetch('/me/bookmarks', {
        method: 'POST',
        body: JSON.stringify({ targetType, targetId }),
      });
      if (res.ok) {
        setSavedIds((prev) => {
          const next = new Set(prev);
          next.add(key);
          return next;
        });
        return true;
      }
      return false;
    },
    [savedIds, user]
  );

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        emailAlertsAvailable,
        savedIds,
        refreshUser,
        setUserFromAuth,
        logout,
        toggleBookmark,
        isSaved,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
