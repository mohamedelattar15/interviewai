"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, type ReactNode } from "react";
import { updateDisplayPreferences, useDisplayPreferences } from "./displayPreferences";

const NAVIGATION = [
  {
    label: "Entraînement",
    links: [
      { href: "/", label: "Entretien", icon: "mic" },
      { href: "/history", label: "Historique", icon: "clock" },
    ],
  },
  {
    label: "Préparation",
    links: [
      { href: "/profile", label: "Profil et CV", icon: "user" },
      { href: "/job", label: "Offres d’emploi", icon: "briefcase" },
    ],
  },
  {
    label: "Paramètres",
    links: [
      { href: "/settings", label: "Préférences", icon: "sliders" },
      { href: "/dashboard", label: "Usage IA", icon: "chart" },
    ],
  },
] as const;

type NavigationLink = (typeof NAVIGATION)[number]["links"][number];

function NavIcon({ name }: { name: NavigationLink["icon"] }) {
  const props = { width: 18, height: 18, viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 2, strokeLinecap: "round" as const, strokeLinejoin: "round" as const, "aria-hidden": true };
  if (name === "mic") return <svg {...props}><path d="M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3Z"/><path d="M19 10v2a7 7 0 0 1-14 0v-2"/><line x1="12" x2="12" y1="19" y2="22"/></svg>;
  if (name === "user") return <svg {...props}><path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>;
  if (name === "briefcase") return <svg {...props}><rect width="20" height="14" x="2" y="7" rx="2"/><path d="M16 21V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16"/></svg>;
  if (name === "clock") return <svg {...props}><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>;
  if (name === "sliders") return <svg {...props}><path d="M4 7h8m4 0h4M4 17h4m4 0h8"/><circle cx="14" cy="7" r="2"/><circle cx="10" cy="17" r="2"/></svg>;
  return <svg {...props}><line x1="18" x2="18" y1="20" y2="10"/><line x1="12" x2="12" y1="20" y2="4"/><line x1="6" x2="6" y1="20" y2="14"/></svg>;
}

export function AppShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { density, sidebar, theme } = useDisplayPreferences();
  const currentPage = NAVIGATION.flatMap(({ links }) => [...links]).find(({ href }) => href === pathname);
  const isSidebarExpanded = sidebar === "expanded";

  useEffect(() => {
    const colorScheme = window.matchMedia("(prefers-color-scheme: dark)");
    function syncTheme() {
      document.documentElement.dataset.theme =
        theme === "dark" ? "azure" : theme === "system" && colorScheme.matches ? "dark" : "light";
    }
    syncTheme();
    if (theme === "system") {
      colorScheme.addEventListener("change", syncTheme);
      return () => colorScheme.removeEventListener("change", syncTheme);
    }
  }, [theme]);

  return (
    <div className="app-shell" data-density={density} data-sidebar={sidebar}>
      <a className="skip-link" href="#main-content">Aller au contenu</a>
      <aside className="sidebar">
        <div className="sidebar-top">
          <Link className="brand" href="/">
            <span className="brand-mark" aria-hidden="true">
              IA
            </span>
            <span className="brand-name">InterviewAI</span>
          </Link>
          <button
            className="sidebar-toggle"
            type="button"
            aria-label={isSidebarExpanded ? "Réduire le menu principal" : "Développer le menu principal"}
            aria-controls="desktop-navigation"
            aria-expanded={isSidebarExpanded}
            onClick={() => updateDisplayPreferences({ sidebar: isSidebarExpanded ? "collapsed" : "expanded" })}
          >
            <span aria-hidden="true">{isSidebarExpanded ? "‹" : "›"}</span>
          </button>
          <select
            className="mobile-nav"
            aria-label="Navigation principale"
            value={currentPage?.href ?? ""}
            onChange={(event) => {
              const target = event.target.value;
              if (NAVIGATION.some(({ links }) => links.some(({ href }) => href === target))) router.push(target);
            }}
          >
            {!currentPage && <option value="" disabled>Aller à…</option>}
            {NAVIGATION.map(({ label, links }) => (
              <optgroup key={label} label={label}>
                {links.map(({ href, label }) => <option key={href} value={href}>{label}</option>)}
              </optgroup>
            ))}
          </select>
        </div>
        <nav className="nav" id="desktop-navigation" aria-label="Navigation principale">
          {NAVIGATION.map(({ label, links }) => (
            <div key={label} className="nav-group" role="group" aria-label={label}>
              <p className="nav-group-label" aria-hidden="true">{label}</p>
              {links.map((link) => {
                const active = pathname === link.href;
                return (
                  <Link
                    key={link.href}
                    href={link.href}
                    className={`nav-link${active ? " active" : ""}`}
                    aria-current={active ? "page" : undefined}
                  >
                    <NavIcon name={link.icon} />
                    <span className="nav-link-label">{link.label}</span>
                  </Link>
                );
              })}
            </div>
          ))}
        </nav>
      </aside>
      <main className="page-shell" id="main-content" tabIndex={-1}>
        {pathname === "/admin/llm" && (
          <nav className="container breadcrumb" aria-label="Fil d’Ariane">
            <ol>
              <li><Link href="/dashboard">Usage IA</Link></li>
              <li aria-current="page">Observabilité LLM</li>
            </ol>
          </nav>
        )}
        {children}
      </main>
    </div>
  );
}
