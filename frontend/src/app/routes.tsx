import { createBrowserRouter, Navigate, useLocation, useNavigate } from "react-router";
import {
  Dashboard,
  Notifications,
  POS,
  Orders,
  Reports,
  Settings,
  Stock,
} from "../pages/admin/AdminPages";
import { Brand } from "../components/ui";
import { ChangePasswordForm } from "../components/ChangePasswordForm";
import { useAuth } from "../hooks/useAuth";
import { RoleLayout } from "../layouts/RoleLayout";
import { LoginPage, RegisterPage, RoleChooser, SplashPage } from "../pages/auth/AuthPages";
import {
  CreateOrder,
  OrderDetail,
  ShopDashboard,
  ShopNotifications,
  ShopOrders,
  ShopStock,
} from "../pages/shop/ShopPages";
import { ShopSettings } from "../pages/shop/ShopSettings";
import { ShopChangePassword } from "../pages/shop/ShopChangePassword";
import { ReceiptPage } from "../pages/shared/ReceiptPage";
import { AdminUsersPage } from "../pages/admin/AdminUsersPage";
import type { Role } from "../types";

function PasswordChangeRequired() {
  const { logout } = useAuth();
  const navigate = useNavigate();

  const exit = async () => {
    try {
      await logout();
    } finally {
      navigate("/login", { replace: true });
    }
  };

  return (
    <main className="auth-page">
      <section className="auth-card password-required-card">
        <Brand />
        <h1>Ganti password sementara</h1>
        <p>Password akun Anda baru saja diatur ulang oleh admin. Buat password pribadi sebelum melanjutkan menggunakan MettaMart.</p>
        <ChangePasswordForm />
        <button type="button" className="secondary wide" onClick={exit}>Keluar dari akun</button>
      </section>
    </main>
  );
}

function ProtectedRole({ role }: { role: Role }) {
  const { session, loading } = useAuth();
  const location = useLocation();
  if (loading) return <div className="splash"><Brand /><span className="spinner" /><p>Memeriksa sesi...</p></div>;
  if (!session)
    return <Navigate to={`/login/${role}`} replace state={{ from: location.pathname }} />;
  if (session.role !== role) return <Navigate to={`/${session.role}`} replace />;
  if (session.mustChangePassword) return <PasswordChangeRequired />;
  return <RoleLayout role={role} />;
}

function SessionRedirect() {
  const { session, loading } = useAuth();
  if (loading) return <div className="splash"><Brand /><span className="spinner" /><p>Memeriksa sesi...</p></div>;
  return session ? <Navigate to={`/${session.role}`} replace /> : <SplashPage />;
}

function NotFound() {
  const { session } = useAuth();
  return (
    <main className="not-found">
      <Brand />
      <strong>404</strong>
      <h1>Halaman tidak ditemukan</h1>
      <p>Alamat yang Anda buka tidak tersedia atau sudah dipindahkan.</p>
      <a className="primary" href={session ? `/${session.role}` : "/login"}>
        Kembali ke beranda
      </a>
    </main>
  );
}

function RoleNotFound() {
  const { session } = useAuth();
  return (
    <section className="role-not-found">
      <strong>404</strong>
      <h1>Halaman tidak ditemukan</h1>
      <p>Halaman ini tidak tersedia untuk peran Anda.</p>
      <a className="primary" href={`/${session?.role}`}>
        Kembali ke dashboard
      </a>
    </section>
  );
}

export const router = createBrowserRouter([
  { path: "/", Component: SessionRedirect },
  { path: "/login", Component: RoleChooser },
  { path: "/login/:role", Component: LoginPage },
  { path: "/register/:role", Component: RegisterPage },
  {
    path: "/admin",
    element: <ProtectedRole role="admin" />,
    children: [
      { index: true, Component: Dashboard },
      { path: "stock", Component: Stock },
      { path: "pos", Component: POS },
      { path: "orders", Component: Orders },
      { path: "orders/:code/receipt", Component: ReceiptPage },
      { path: "notifications", Component: Notifications },
      { path: "reports", Component: Reports },
      { path: "settings", Component: Settings },
      { path: "change-password", element: <ShopChangePassword role="admin" /> },
      { path: "users", Component: AdminUsersPage },
      { path: "*", Component: RoleNotFound },
    ],
  },
  {
    path: "/parent",
    element: <ProtectedRole role="parent" />,
    children: [
      { index: true, element: <ShopDashboard role="parent" /> },
      { path: "stock", element: <ShopStock role="parent" /> },
      { path: "order", element: <CreateOrder role="parent" /> },
      { path: "orders", element: <ShopOrders role="parent" /> },
      { path: "orders/:code", element: <OrderDetail role="parent" /> },
      { path: "orders/:code/receipt", Component: ReceiptPage },
      { path: "notifications", Component: ShopNotifications },
      { path: "settings", element: <ShopSettings role="parent" /> },
      { path: "change-password", element: <ShopChangePassword role="parent" /> },
      { path: "*", Component: RoleNotFound },
    ],
  },
  {
    path: "/student",
    element: <ProtectedRole role="student" />,
    children: [
      { index: true, element: <ShopDashboard role="student" /> },
      { path: "stock", element: <ShopStock role="student" /> },
      { path: "order", element: <CreateOrder role="student" /> },
      { path: "orders", element: <ShopOrders role="student" /> },
      { path: "orders/:code", element: <OrderDetail role="student" /> },
      { path: "orders/:code/receipt", Component: ReceiptPage },
      { path: "notifications", Component: ShopNotifications },
      { path: "settings", element: <ShopSettings role="student" /> },
      { path: "change-password", element: <ShopChangePassword role="student" /> },
      { path: "*", Component: RoleNotFound },
    ],
  },
  { path: "*", Component: NotFound },
]);
