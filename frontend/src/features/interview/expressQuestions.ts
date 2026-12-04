import questionBank from "../../../../shared/interview_questions.json";
import type { InterviewType } from "@/shared/api/interviews";

export type ExpressLanguage = "fr" | "en";

export interface ExpressQuestion {
  id: string;
  language: ExpressLanguage;
  type: InterviewType;
  text: string;
  offerId?: string;
}

export const EXPRESS_TYPES: Record<InterviewType, string> = {
  technical: "Technique",
  hr: "RH / motivation",
  behavioral: "Comportemental",
};

export const EXPRESS_CRITERIA = {
  technical: [
    { id: "relevance", label: "Je réponds directement à la question." },
    { id: "reasoning", label: "J’explique pourquoi cette démarche est adaptée." },
    { id: "evidence", label: "Je donne un exemple ou un moyen de vérifier le résultat." },
  ],
  hr: [
    { id: "structure", label: "Mon idée principale arrive dès le début." },
    { id: "relevance", label: "Je relie ma réponse à la question posée." },
    { id: "evidence", label: "J’appuie ma réponse sur un exemple précis." },
  ],
  behavioral: [
    { id: "situation", label: "Je situe le contexte et ma responsabilité." },
    { id: "action", label: "Je décris les actions que j’ai menées." },
    { id: "result", label: "J’explique le résultat ou ce que j’ai appris." },
  ],
} as const;

export type ExpressCriterion = (typeof EXPRESS_CRITERIA)[InterviewType][number]["id"];

export function expressQuestions(language: ExpressLanguage, type: InterviewType): ExpressQuestion[] {
  return questionBank[language][type].map((text) => ({ id: `${language}:${type}:${text}`, language, type, text }));
}

export function offerPracticeQuestion(language: ExpressLanguage, offerId: string, skill: string): ExpressQuestion {
  const text = language === "fr"
    ? `Décrivez une situation où vous avez utilisé cette compétence : ${skill}. Qu’avez-vous fait et quel résultat avez-vous obtenu ?`
    : `Describe a situation where you used this skill: ${skill}. What did you do, and what was the outcome?`;
  return { id: `offer:${offerId}:${language}:${skill}`, language, type: "behavioral", text, offerId };
}

export function findExpressQuestion(id: string | null): ExpressQuestion | undefined {
  if (!id) return undefined;
  const offer = /^offer:([^:]+):(fr|en):(.+)$/u.exec(id);
  if (offer) {
    const [, offerId, language, skill] = offer;
    return offerPracticeQuestion(language === "en" ? "en" : "fr", offerId, skill);
  }
  for (const language of ["fr", "en"] as const) {
    for (const type of Object.keys(EXPRESS_TYPES) as InterviewType[]) {
      const question = expressQuestions(language, type).find((item) => item.id === id);
      if (question) return question;
    }
  }
}
