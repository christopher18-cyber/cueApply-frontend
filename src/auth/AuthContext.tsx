import {
  createContext,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import { loginUser, registerUser, type AuthResponse } from "../api/auth";
import { getToken, setToken } from "../api/client";

type SessionUser = Omit<AuthResponse, "token">;

interface AuthContextValue {
  user: SessionUser | null;
  sessionKey: number;
  isAuthenticated: boolean;
  login: (email: string, password: string) => Promise<void>;
  register: (fullName: string, email: string, password: string) => Promise<void>;
  logout: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  // CHANGED: remember the user after a page refresh
  const [user, setUser] = useState<SessionUser | null>(() => {
    const saved = localStorage.getItem("cueapply_user");
    return saved ? (JSON.parse(saved) as SessionUser) : null;
  });
  const [sessionKey, setSessionKey] = useState(0);
  const [hasToken, setHasToken] = useState(() => Boolean(getToken()));

  function applyAuth(res: AuthResponse) {
    setToken(res.token);
    setHasToken(true);
    const sessionUser = {
      candidate_id: res.candidate_id,
      email: res.email,
      full_name: res.full_name,
    };
    localStorage.setItem("cueapply_user", JSON.stringify(sessionUser)); // CHANGED
    setUser(sessionUser);
    setSessionKey((k) => k + 1);
  }

  function logout() {
    setToken(null);
    localStorage.removeItem("cueapply_user"); // CHANGED
    setHasToken(false);
    setUser(null);
    setSessionKey((k) => k + 1);
  }

  useEffect(() => {
    const onUnauthorized = () => logout();
    window.addEventListener("cueapply:unauthorized", onUnauthorized);
    return () => window.removeEventListener("cueapply:unauthorized", onUnauthorized);
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        sessionKey,
        isAuthenticated: hasToken && user !== null, // CHANGED
        login: async (email, password) =>
          applyAuth(await loginUser({ email, password })),
        register: async (full_name, email, password) =>
          applyAuth(await registerUser({ full_name, email, password })),
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside AuthProvider");
  return ctx;
}