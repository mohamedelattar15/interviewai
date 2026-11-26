import type { Metadata } from "next";
import type { ReactNode } from "react";
import { AppShell } from "@/shared/ui/AppShell";
import "./styles.css";

export const metadata: Metadata = {
  title: "InterviewAI | Entraînement aux entretiens",
  description: "Entraînez-vous aux entretiens avec un interviewer IA.",
};

export default function RootLayout({ children }: Readonly<{ children: ReactNode }>) {
  return (
    <html lang="fr">
      <body>
        <AppShell>{children}</AppShell>
      </body>
    </html>
  );
}
