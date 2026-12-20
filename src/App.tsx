import { useEffect } from "react";
import { BrowserRouter, Navigate, Route, Routes, useNavigate } from "react-router-dom";
import { AuthProvider, useAuth } from "./auth/AuthContext";
import { ProtectedRoute } from "./auth/ProtectedRoute";
import { LoginPage } from "./pages/LoginPage";
import { RegisterPage } from "./pages/RegisterPage";
import { RunsPage } from "./pages/RunsPage";

function AppRoutes() {
  const { sessionKey } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    const onUnauthorized = () => navigate("/login", { replace: true });
    window.addEventListener("cueapply:unauthorized", onUnauthorized);
    return () => window.removeEventListener("cueapply:unauthorized", onUnauthorized);
  }, [navigate]);

  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route path="/register" element={<RegisterPage />} />
      <Route
        path="/runs"
        element={
          <ProtectedRoute>
            <RunsPage key={sessionKey} />
          </ProtectedRoute>
        }
      />
      <Route path="*" element={<Navigate to="/runs" replace />} />
    </Routes>
  );
}

export function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <AppRoutes />
      </AuthProvider>
    </BrowserRouter>
  );
}

export default App;