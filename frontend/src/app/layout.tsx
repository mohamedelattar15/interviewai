import type { Metadata } from "next";
import type { ReactNode } from "react";
import { AppShell } from "@/shared/ui/AppShell";
import { DISPLAY_STORAGE_KEY } from "@/shared/ui/displayPreferenceKey";
import "./styles.css";

export const metadata: Metadata = {
  title: "InterviewAI | Entraînement aux entretiens",
  description: "Entraînez-vous aux entretiens avec un interviewer IA.",
};

export default function RootLayout({ children }: Readonly<{ children: ReactNode }>) {
  return (
    <html lang="fr" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: `(() => {
          let theme;
          try { theme = JSON.parse(localStorage.getItem(${JSON.stringify(DISPLAY_STORAGE_KEY)}))?.theme; } catch {}
          document.documentElement.dataset.theme = theme === "dark"
            ? "azure" : theme === "light" || !matchMedia("(prefers-color-scheme: dark)").matches
              ? "light" : "dark";
        })();` }} />
      </head>
      <body>
        <AppShell>{children}</AppShell>
      </body>
    </html>
  );
}
