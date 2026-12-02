import Link from "next/link";

import { PageState } from "@/shared/ui/PageState";

export default function NotFound() {
  return (
    <PageState title="Page introuvable" description="Cette adresse ne correspond à aucune page d’InterviewAI.">
      <Link className="button primary" href="/">Retour à l’entretien</Link>
    </PageState>
  );
}
