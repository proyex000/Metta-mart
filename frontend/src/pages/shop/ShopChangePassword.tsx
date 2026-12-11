import { Link } from "react-router";
import { Brand, Icon } from "../../components/ui";
import { ChangePasswordForm } from "../../components/ChangePasswordForm";
import type { Role } from "../../types";
import "./ShopChangePassword.css";

type ShopRole = Exclude<Role, "admin">;

export function ShopChangePassword({ role }: { role: ShopRole }) {
  return (
    <main className="shop-password-page">
      <section className="shop-password-card">
        <Link className="shop-password-back" to={`/${role}/settings`}>
          <Icon name="back" size={16} />
          Kembali ke Pengaturan
        </Link>
        <Brand />
        <h1>Ubah Password</h1>
        <p>Perbarui password akun MettaMart Anda untuk menjaga keamanan akun.</p>
        <ChangePasswordForm />
      </section>
    </main>
  );
}
