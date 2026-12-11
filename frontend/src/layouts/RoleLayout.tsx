import { useEffect, useState } from "react";
import { Link, NavLink, Outlet, useLocation, useNavigate } from "react-router";
import { Brand, Icon, type IconName } from "../components/ui";
import { useAuth } from "../hooks/useAuth";
import type { Role } from "../types";
import { fetchNotifications, markNotificationRead, type AppNotification } from "../services/notifications";
import "./RoleLayout.css";

const navigation: Record<Role, { to: string; label: string; icon: IconName }[]> = {
  admin: [
    { to: "/admin", label: "Dashboard", icon: "home" },
    { to: "/admin/stock", label: "Kelola Stok", icon: "box" },
    { to: "/admin/pos", label: "POS Koperasi", icon: "bag" },
    { to: "/admin/orders", label: "Pesanan", icon: "bag" },
    { to: "/admin/notifications", label: "Notifikasi", icon: "bell" },
    { to: "/admin/reports", label: "Laporan", icon: "chart" },
    { to: "/admin/settings", label: "Pengaturan", icon: "settings" },
    { to: "/admin/users", label: "Pengguna", icon: "users" },
  ],
  parent: [
    { to: "/parent", label: "Beranda", icon: "home" },
    { to: "/parent/stock", label: "Stok Barang", icon: "box" },
    { to: "/parent/orders", label: "Pesanan", icon: "bag" },
    { to: "/parent/settings", label: "Pengaturan", icon: "settings" },
  ],
  student: [
    { to: "/student", label: "Beranda", icon: "home" },
    { to: "/student/stock", label: "Stok Barang", icon: "box" },
    { to: "/student/orders", label: "Pesanan Saya", icon: "bag" },
    { to: "/student/settings", label: "Pengaturan", icon: "settings" },
  ],
};

export function RoleLayout({ role }: { role: Role }) {
  const { session, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [menuOpen, setMenuOpen] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [notificationError, setNotificationError] = useState("");
  const isPasswordPage = role !== "admin" && location.pathname.replace(/\/+$/, "") === `/${role}/change-password`;

  useEffect(() => {
    if (isPasswordPage) return;
    let active = true;
    fetchNotifications()
      .then((rows) => { if (active) setNotifications(rows); })
      .catch(() => { if (active) setNotificationError("Notifikasi gagal dimuat."); });
    return () => { active = false; };
  }, [role, isPasswordPage]);

  // Keep the bell badge synchronized with reads performed on the full notification page.
  useEffect(() => {
    const onNotificationRead = (event: Event) => {
      const id = (event as CustomEvent<{ id: number }>).detail?.id;
      if (typeof id === "number") {
        setNotifications((current) => current.map((item) => item.id === id ? { ...item, is_read: true } : item));
      } else {
        fetchNotifications().then(setNotifications).catch(() => undefined);
      }
    };
    window.addEventListener("mettamart:notification-read", onNotificationRead);
    return () => window.removeEventListener("mettamart:notification-read", onNotificationRead);
  }, []);

  const unreadCount = notifications.filter((item) => !item.is_read).length;
  const items = navigation[role];

  const openNotification = async (notice: AppNotification) => {
    if (!notice.is_read) {
      try {
        await markNotificationRead(notice.id);
        setNotifications((current) => current.map((item) => item.id === notice.id ? { ...item, is_read: true } : item));
      } catch {
        setNotificationError("Status notifikasi gagal diperbarui. Coba lagi.");
        return;
      }
    }
    setNotificationsOpen(false);
    if (notice.target_code) {
      navigate(role === "admin" ? "/admin/orders" : `/${role}/orders/${notice.target_code}`);
    } else {
      navigate(`/${role}/notifications`);
    }
  };

  const exit = async () => {
    try {
      await logout();
    } catch {
      // Local auth state is cleared even if the server session has already expired.
    } finally {
      navigate("/login", { replace: true, state: { message: "Anda berhasil keluar." } });
    }
  };

  if (isPasswordPage) {
    return <div className="shop-password-standalone"><Outlet /></div>;
  }

  return (
    <div className={`role-shell role-shell--${role}`}>
      <header className="role-mobile-header">
        <button aria-label="Buka menu" onClick={() => setMenuOpen(true)}>
          <Icon name="menu" />
        </button>
        <Brand compact />
        <span className="role-avatar">{session?.name.charAt(0)}</span>
      </header>
      <aside className={`role-sidebar ${menuOpen ? "open" : ""}`}>
        <button className="sidebar-close" onClick={() => setMenuOpen(false)}>×</button>
        <Brand />
        <div className="role-label">
          {role === "admin" ? "Administrator" : role === "parent" ? "Orang Tua" : "Murid"}
        </div>
        <nav>
          {items.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.to.split("/").length === 2}
              onClick={() => setMenuOpen(false)}
            >
              <Icon name={item.icon} />
              <span>{item.label}</span>
              {role === "admin" && item.label === "Notifikasi" && unreadCount > 0 && <em>{unreadCount > 99 ? "99+" : unreadCount}</em>}
            </NavLink>
          ))}
        </nav>
        <div className="role-account">
          <Link
            className="role-account-link"
            to={`/${role}/settings`}
            onClick={() => setMenuOpen(false)}
            aria-label="Buka akun"
            title="Akun"
          >
            <span className="role-avatar">{session?.name.charAt(0)}</span>
            <div>
              <b>{session?.name}</b>
              <small>{session?.email}</small>
              <small className="role-account-hint">Pengaturan akun</small>
            </div>
          </Link>
          <button className="role-logout" aria-label="Keluar" title="Keluar" onClick={() => setConfirm(true)}>
            <Icon name="logout" size={24} />
          </button>
        </div>
      </aside>
      {menuOpen && <button className="menu-scrim" onClick={() => setMenuOpen(false)} aria-label="Tutup menu" />}
      <main className="role-content">
        {role !== "admin" && location.pathname.replace(/\/+$/, "") === `/${role}` && (
          <div className="notification-toolbar">
          <div className="notification-bell-wrap">
            <button
              type="button"
              className={`notification-bell ${notificationsOpen ? "is-open" : ""}`}
              aria-label={unreadCount ? `Notifikasi, ${unreadCount} belum dibaca` : "Notifikasi"}
              aria-expanded={notificationsOpen}
              aria-haspopup="true"
              onClick={() => { const nextOpen = !notificationsOpen; setNotificationsOpen(nextOpen); if (nextOpen) fetchNotifications().then(setNotifications).catch(() => setNotificationError("Notifikasi gagal dimuat.")); }}
            >
              <Icon name="bell" size={21} />
              {unreadCount > 0 && <span className="notification-bell-count">{unreadCount > 99 ? "99+" : unreadCount}</span>}
            </button>
            {notificationsOpen && (
              <section className="notification-popover" aria-label="Notifikasi terbaru">
                <div className="notification-popover__heading">
                  <b>Notifikasi</b>
                  <span>{unreadCount} belum dibaca</span>
                </div>
                {notificationError && <p className="notification-popover__error" role="alert">{notificationError}</p>}
                {!notifications.length && !notificationError && <p className="notification-popover__empty">Belum ada notifikasi.</p>}
                {notifications.slice(0, 6).map((notice) => (
                  <button
                    type="button"
                    className={`notification-popover__item ${notice.is_read ? "is-read" : "is-unread"}`}
                    key={notice.id}
                    onClick={() => openNotification(notice)}
                  >
                    <span className="notification-popover__dot" aria-hidden="true" />
                    <span className="notification-popover__copy">
                      <b>{notice.title}</b>
                      <small>{notice.message}</small>
                      <time>{new Date(notice.created_at).toLocaleString("id-ID", { dateStyle: "short", timeStyle: "short" })}</time>
                    </span>
                  </button>
                ))}
                <button
                  type="button"
                  className="notification-popover__all"
                  onClick={() => { setNotificationsOpen(false); navigate(`/${role}/notifications`); }}
                >
                  Lihat semua notifikasi
                </button>
              </section>
            )}
          </div>
          </div>
        )}
        <Outlet />
      </main>
      <nav className="role-bottom-nav">
        {items.slice(0, role === "admin" ? 4 : 5).map((item) => (
          <NavLink key={item.to} to={item.to} end={item.to.split("/").length === 2}>
            <Icon name={item.icon} />
            <span>{item.label.replace(" Barang", "").replace(" Saya", "")}</span>
          </NavLink>
        ))}
      </nav>
      {confirm && (
        <div className="modal-backdrop">
          <div className="modal confirm-modal">
            <h2>Keluar dari MettaMart?</h2>
            <p>Sesi akun Anda akan diakhiri dan Anda akan kembali ke halaman login.</p>
            <div>
              <button className="secondary-btn" onClick={() => setConfirm(false)}>Batal</button>
              <button className="primary" onClick={exit}>Ya, Keluar</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
