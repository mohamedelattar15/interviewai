import Link from "next/link";
import type { ReactNode } from "react";

const LINKS = [
  { href: "/", label: "Entretien" },
  { href: "/profile", label: "Profil & CV" },
  { href: "/job", label: "Offre" },
  { href: "/history", label: "Historique" },
  { href: "/dashboard", label: "Dashboard" },
];

export function AppShell({ children }: { children: ReactNode }) {
  return (
    <div className="app-shell">
      <header className="topbar">
        <Link className="brand" href="/">
          <span className="brand-mark" aria-hidden="true">
            IA
          </span>
          InterviewAI
        </Link>
        <nav className="nav" aria-label="Navigation principale">
          {LINKS.map((link) => (
            <Link key={link.href} href={link.href}>
              {link.label}
            </Link>
          ))}
        </nav>
      </header>
      <main className="page-shell">{children}</main>
    </div>
  );
}
