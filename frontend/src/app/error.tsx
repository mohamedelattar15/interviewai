"use client";

import Link from "next/link";

import { PageState } from "@/shared/ui/PageState";

export default function ErrorPage({ reset }: { reset: () => void }) {
  return (
    <PageState title="Impossible d’afficher cette page" description="Réessayez ou retournez à l’entretien.">
      <button className="primary" type="button" onClick={reset}>Réessayer</button>
      <Link href="/">Retour à l’entretien</Link>
    </PageState>
  );
}
