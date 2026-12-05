import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { apiRequest, ApiError, configureApiAuth } from "@/services/api/client";
import type { AuthSession, UserProfile } from "@/services/api/types";
import {
  createDevPreviewSession,
  isDevPreviewAvailable,
  setDevPreviewEnabled,
} from "@/services/devMocks/previewData";

const SESSION_KEY = "ss_auth_session_v1";

interface AuthContextValue {
  session: AuthSession | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  sessionExpired: boolean;
  authEndpointUnavailable: boolean;
  login: (email: string, password: string) => Promise<void>;
  register: (payload: { email: string; password: string; fullName: string }) => Promise<void>;
  requestPasswordReset: (email: string) => Promise<string>;
  logout: () => Promise<void>;
  enterDevPreviewSession: (email?: string) => boolean;
  clearSessionExpiredNotice: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

function loadStoredSession(): AuthSession | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.sessionStorage.getItem(SESSION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as AuthSession;
    if (parsed.isDevPreview && !import.meta.env.DEV) {
      window.sessionStorage.removeItem(SESSION_KEY);
      return null;
    }
    if (!parsed.accessToken || !parsed.user?.email) return null;
    return parsed;
  } catch {
    return null;
  }
}

function persistSession(session: AuthSession | null): void {
  if (typeof window === "undefined") return;
  try {
    if (!session) {
      window.sessionStorage.removeItem(SESSION_KEY);
    } else {
      window.sessionStorage.setItem(SESSION_KEY, JSON.stringify(session));
    }
  } catch {
    // Ignore storage errors
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<AuthSession | null>(() => loadStoredSession());
  const [isLoading, setIsLoading] = useState(false);
  const [sessionExpired, setSessionExpired] = useState(false);
  const [authEndpointUnavailable, setAuthEndpointUnavailable] = useState(false);

  const handleUnauthorized = useCallback(() => {
    setSession(null);
    persistSession(null);
    setSessionExpired(true);
  }, []);

  useEffect(() => {
    configureApiAuth(
      () => (session?.isDevPreview ? null : session?.accessToken ?? null),
      handleUnauthorized
    );
  }, [session, handleUnauthorized]);

  // Verify stored non-preview session against backend /api/v1/auth/me when available
  useEffect(() => {
    if (!session || session.isDevPreview) return;
    const controller = new AbortController();
    apiRequest<UserProfile>("/api/v1/auth/me", { signal: controller.signal })
      .then((user) => {
        setSession((prev) => (prev ? { ...prev, user } : prev));
      })
      .catch((err) => {
        if (err instanceof ApiError && err.isUnauthorized) {
          handleUnauthorized();
        }
      });
    return () => controller.abort();
  }, [handleUnauthorized]); // verify once on mount

  const login = useCallback(async (email: string, password: string) => {
    setIsLoading(true);
    setSessionExpired(false);
    setAuthEndpointUnavailable(false);
    try {
      const result = await apiRequest<{
        access_token: string;
        expires_at?: string | null;
        user: { id: string | number; email: string; full_name?: string; is_active?: boolean };
      }>("/api/v1/auth/login", {
        method: "POST",
        body: { email, password },
        skipAuth: true,
      });

      const nextSession: AuthSession = {
        accessToken: result.access_token,
        expiresAt: result.expires_at ?? null,
        user: {
          id: String(result.user.id),
          email: result.user.email,
          fullName: result.user.full_name,
          isActive: result.user.is_active ?? true,
        },
      };
      setSession(nextSession);
      persistSession(nextSession);
    } catch (error) {
      if (error instanceof ApiError && error.isUnavailableEndpoint) {
        setAuthEndpointUnavailable(true);
        throw new ApiError({
          message:
            "Authentication endpoint (/api/v1/auth/login) is not yet implemented on the backend.",
          status: error.status,
          isUnavailableEndpoint: true,
        });
      }
      throw error;
    } finally {
      setIsLoading(false);
    }
  }, []);

  const register = useCallback(
    async (payload: { email: string; password: string; fullName: string }) => {
      setIsLoading(true);
      setAuthEndpointUnavailable(false);
      try {
        const result = await apiRequest<{
          access_token: string;
          expires_at?: string | null;
          user: { id: string | number; email: string; full_name?: string; is_active?: boolean };
        }>("/api/v1/auth/register", {
          method: "POST",
          body: {
            email: payload.email,
            password: payload.password,
            full_name: payload.fullName,
          },
          skipAuth: true,
        });

        const nextSession: AuthSession = {
          accessToken: result.access_token,
          expiresAt: result.expires_at ?? null,
          user: {
            id: String(result.user.id),
            email: result.user.email,
            fullName: result.user.full_name ?? payload.fullName,
            isActive: result.user.is_active ?? true,
          },
        };
        setSession(nextSession);
        persistSession(nextSession);
      } catch (error) {
        if (error instanceof ApiError && error.isUnavailableEndpoint) {
          setAuthEndpointUnavailable(true);
          throw new ApiError({
            message:
              "Registration endpoint (/api/v1/auth/register) is not yet implemented on the backend.",
            status: error.status,
            isUnavailableEndpoint: true,
          });
        }
        throw error;
      } finally {
        setIsLoading(false);
      }
    },
    []
  );

  const requestPasswordReset = useCallback(async (email: string) => {
    setIsLoading(true);
    try {
      const response = await apiRequest<{ message?: string }>("/api/v1/auth/forgot-password", {
        method: "POST",
        body: { email },
        skipAuth: true,
      });
      return (
        response.message ??
        "If an account exists for that email, recovery instructions have been sent."
      );
    } catch (error) {
      if (error instanceof ApiError && error.isUnavailableEndpoint) {
        setAuthEndpointUnavailable(true);
        throw new ApiError({
          message:
            "Password recovery endpoint (/api/v1/auth/forgot-password) is not yet implemented on the backend.",
          status: error.status,
          isUnavailableEndpoint: true,
        });
      }
      throw error;
    } finally {
      setIsLoading(false);
    }
  }, []);

  const logout = useCallback(async () => {
    const current = session;
    setSession(null);
    persistSession(null);
    setDevPreviewEnabled(false);
    if (current && !current.isDevPreview) {
      try {
        await apiRequest("/api/v1/auth/logout", { method: "POST" });
      } catch {
        // Session already cleared locally
      }
    }
  }, [session]);

  const enterDevPreviewSession = useCallback((email?: string) => {
    if (!isDevPreviewAvailable()) return false;
    const devSession = createDevPreviewSession(email);
    if (!devSession) return false;
    setDevPreviewEnabled(true);
    setSessionExpired(false);
    setSession(devSession);
    persistSession(devSession);
    return true;
  }, []);

  const clearSessionExpiredNotice = useCallback(() => setSessionExpired(false), []);

  const value = useMemo<AuthContextValue>(
    () => ({
      session,
      isAuthenticated: Boolean(session),
      isLoading,
      sessionExpired,
      authEndpointUnavailable,
      login,
      register,
      requestPasswordReset,
      logout,
      enterDevPreviewSession,
      clearSessionExpiredNotice,
    }),
    [
      session,
      isLoading,
      sessionExpired,
      authEndpointUnavailable,
      login,
      register,
      requestPasswordReset,
      logout,
      enterDevPreviewSession,
      clearSessionExpiredNotice,
    ]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth must be used inside AuthProvider");
  }
  return ctx;
}
