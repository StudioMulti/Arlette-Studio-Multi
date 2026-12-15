import type { ReactNode } from "react";
import Footer from "@/components/Footer";
import s from "./style.module.css";

/**
 * Yellow page with logo, white card and buggy illustration: the login page and the
 * password pages (/wachtwoord-vergeten, /wachtwoord-herstellen) share it. These
 * routes sit outside AppShell, so the shell brings its own <main>.
 */
export default function LoginShell({ children }: { children: ReactNode }) {
  return (
    <div className={s.loginMain}>
      <main className={s.content}>
        <img className={s.logo} src="/assets/logo_small.svg" alt="Arlette" />
        {children}
        <img className={s.illustration} src="/assets/loginBuggy.svg" alt="" />
      </main>
      <Footer className={s.footer} />
    </div>
  );
}
