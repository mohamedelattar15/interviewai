"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import {
  getConsent,
  getProfile,
  listJobDescriptions,
  saveConsent,
  type ConsentStatus,
  type JobDescriptionSummary,
} from "@/shared/api/candidate";
import {
  createInterview,
  endInterview,
  submitAnswer,
  startInterview,
  type Difficulty,
  type InputMethod,
  type InterviewTurn,
  type InterviewType,
  type Language,
} from "@/shared/api/interviews";
import {
  createSpeechInput,
  hasVoice,
  speechCapabilities,
  speechInputAvailable,
  speechOutputAvailable,
  speak,
  subscribeVoicesChanged,
  type SpeechCapabilities,
  type SpeechInputController,
} from "@/shared/voice/browserVoice";

type Status = "idle" | "starting" | "speaking" | "listening" | "reviewing" | "submitting" | "error" | "finished";
type PendingAnswer = Parameters<typeof submitAnswer>[1];

const STATUS_LABELS: Record<Status, string> = {
  idle: "Prêt",
  starting: "Préparation",
  speaking: "Question lue à voix haute",
  listening: "À vous de répondre",
  reviewing: "Relisez votre réponse",
  submitting: "Envoi en cours",
  error: "Action requise",
  finished: "Entretien terminé",
};

export function InterviewPanel({
  language,
  resume,
}: {
  language: Language;
  resume?: { interviewId: string; turn: InterviewTurn; questionIndex: number } | null;
}) {
  const [status, setStatus] = useState<Status>("idle");
  const [turn, setTurn] = useState<InterviewTurn | null>(null);
  const [questionIndex, setQuestionIndex] = useState(0);
  const [maxQuestions, setMaxQuestions] = useState(3);
  const [interviewType, setInterviewType] = useState<InterviewType>("technical");
  const [difficulty, setDifficulty] = useState<Difficulty>("intermediate");
  const [jobs, setJobs] = useState<JobDescriptionSummary[]>([]);
  const [selectedJobId, setSelectedJobId] = useState<string>("");
  const [hasProfileContext, setHasProfileContext] = useState<boolean | null>(null);
  const [finishedSessionId, setFinishedSessionId] = useState<string | null>(null);
  const [rawTranscript, setRawTranscript] = useState("");
  const [confirmedTranscript, setConfirmedTranscript] = useState("");
  const [inputMethod, setInputMethod] = useState<InputMethod>("speech");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [capabilities, setCapabilities] = useState<SpeechCapabilities | null>(null);
  const [consent, setConsent] = useState<ConsentStatus | null>(null);
  const sessionId = useRef<string | null>(null);
  const recognition = useRef<SpeechInputController | null>(null);
  const answerStartedAt = useRef(new Date().toISOString());
  const pendingAnswer = useRef<PendingAnswer | null>(null);

  function resumeListening() {
    const controller = recognition.current;
    if (controller) {
      setError("");
      setStatus("listening");
      controller.restart();
      return;
    }
    if (!turn) return;
    beginListening(turn.language, true);
  }

  function stopListening() {
    recognition.current?.stop();
    recognition.current = null;
  }

  function beginListening(selectedLanguage: Language, resume = false) {
    stopListening();
    if (!speechInputAvailable()) {
      setInputMethod("typed");
      setStatus("reviewing");
      return;
    }
    const previousRaw = resume ? rawTranscript : "";
    const previousConfirmed = resume ? confirmedTranscript : "";
    const controller = createSpeechInput(
      selectedLanguage,
      (text) => {
        setRawTranscript(text);
        const newText = text.slice(previousRaw.length).trim();
        setConfirmedTranscript(resume ? `${previousConfirmed} ${newText}`.trim() : text);
      },
      (message) => {
        setError(message);
        setStatus("reviewing");
      },
      previousRaw,
    );
    if (!controller) {
      setInputMethod("typed");
      setStatus("reviewing");
      return;
    }
    recognition.current = controller;
    setInputMethod("speech");
    answerStartedAt.current = new Date().toISOString();
    setStatus("listening");
    controller.start();
  }

  async function playTurn(nextTurn: InterviewTurn, nextIndex: number) {
    stopListening();
    setTurn(nextTurn);
    setQuestionIndex(nextIndex);
    setRawTranscript("");
    setConfirmedTranscript("");
    setError("");
    answerStartedAt.current = new Date().toISOString();
    if (nextTurn.kind === "closing") {
      setStatus("finished");
      setFinishedSessionId(sessionId.current);
      if (speechOutputAvailable() && hasVoice(nextTurn.language)) {
        void speak(nextTurn.text, nextTurn.language).catch(() => undefined);
      }
      return;
    }
    if (speechOutputAvailable() && hasVoice(nextTurn.language)) {
      try {
        setStatus("speaking");
        await speak(nextTurn.text, nextTurn.language);
      } catch {
        setError("La voix de synthèse est indisponible. Vous pouvez répondre par écrit.");
      }
    } else {
      setError("La voix n'est pas disponible dans ce navigateur. Répondez par écrit.");
    }
    beginListening(nextTurn.language);
  }

  async function start() {
    setStatus("starting");
    setError("");
    setFinishedSessionId(null);
    try {
      const created = await createInterview({
        language,
        interview_type: interviewType,
        difficulty,
        max_questions: maxQuestions,
      });
      sessionId.current = created.id;
      const result = await startInterview(created.id, selectedJobId || null);
      setMaxQuestions(result.progress.max_questions);
      await playTurn(result.turn, result.progress.question_index);
    } catch (cause) {
      sessionId.current = null;
      setError(
        cause instanceof Error
          ? `${cause.message} (l'entretien n'a pas démarré, vous pouvez réessayer)`
          : "Impossible de démarrer l'entretien.",
      );
      setStatus("error");
    }
  }

  async function sendPendingAnswer() {
    if (!sessionId.current || !pendingAnswer.current) return;
    setStatus("submitting");
    setError("");
    try {
      const result = await submitAnswer(sessionId.current, pendingAnswer.current);
      pendingAnswer.current = null;
      await playTurn(result.turn, result.progress.question_index);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Envoi impossible. Réessayez.");
      setStatus("error");
    }
  }

  function confirmAnswer() {
    if (!turn || !sessionId.current || !confirmedTranscript.trim() || status === "submitting") return;
    stopListening();
    pendingAnswer.current = {
      event_id: crypto.randomUUID(),
      question_id: turn.question_id,
      transcript_raw: rawTranscript,
      transcript_confirmed: confirmedTranscript.trim(),
      input_method: inputMethod,
      started_at: answerStartedAt.current,
      completed_at: new Date().toISOString(),
    };
    void sendPendingAnswer();
  }

  async function finishInterview() {
    stopListening();
    pendingAnswer.current = null;
    const id = sessionId.current;
    sessionId.current = null;
    setTurn(null);
    setStatus("idle");
    setNotice("Entretien arrêté. Vous pouvez en démarrer un nouveau.");
    if (id) {
      await endInterview(id).catch(() => undefined);
    }
  }

  const busy = status === "starting" || status === "speaking" || status === "submitting";
  const consentPending = consent === null || consent.processing !== "granted";

  useEffect(() => {
    if (!resume) return;
    sessionId.current = resume.interviewId;
    void playTurn(resume.turn, resume.questionIndex);
    // Resume only once, for the payload provided on the first render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const updateCapabilities = () => setCapabilities(speechCapabilities(language));
    updateCapabilities();
    return subscribeVoicesChanged(updateCapabilities);
  }, [language]);

  useEffect(() => {
    void getConsent()
      .then((loaded) => {
        setConsent(loaded);
        return Promise.all([
          listJobDescriptions()
            .then(setJobs)
            .catch(() => undefined),
          getProfile()
            .then((profile) => {
              setHasProfileContext(Boolean(profile.headline || profile.skills.length > 0));
            })
            .catch(() => undefined),
        ]);
      })
      .catch((cause: unknown) => {
        setConsent(null);
        setError(
          cause instanceof Error
            ? cause.message
            : "Impossible de charger l’avis de confidentialité. Connectez-vous puis rechargez la page.",
        );
      });
  }, []);

  async function acceptNotice() {
    setError("");
    try {
      setConsent(await saveConsent("processing", "granted"));
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Enregistrement du consentement impossible.");
    }
  }

  async function decideRetention(decision: "granted" | "declined") {
    try {
      setConsent(await saveConsent("history_retention", decision));
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Enregistrement impossible.");
    }
  }

  if (!sessionId.current) {
    return (
      <div className="stack" style={{ marginTop: 20 }}>
        <p className="notice">
          {!capabilities
            ? "Vérification des capacités du navigateur…"
            : capabilities.recognition
              ? "Reconnaissance vocale disponible."
              : "Reconnaissance vocale indisponible : répondez par écrit."}{" "}
          {capabilities &&
            (capabilities.voice
              ? "Les questions seront lues à voix haute."
              : "Aucune voix détectée : les questions seront affichées à l’écrit.")}
        </p>
        <p className="muted">
          Certains navigateurs envoient l’audio de reconnaissance à un service distant. L’entretien est tour par
          tour : la question suivante arrive après chaque réponse confirmée.
        </p>
        {hasProfileContext === false || (hasProfileContext !== null && jobs.length === 0) ? (
          <p className="notice">
            Astuce : ajoutez votre CV et l’offre d’emploi visée dans{" "}
            <Link href="/profile">Profil &amp; CV</Link> pour obtenir des questions ciblées.
          </p>
        ) : null}
        {consent && consent.processing !== "granted" && (
          <div className="consent-box">
            <strong>Avis de confidentialité</strong>
            <div className="consent-text">{consent.notice_text}</div>
            <button className="primary" onClick={() => void acceptNotice()}>
              J’ai lu l’avis et j’accepte
            </button>
          </div>
        )}
        {consent?.processing === "granted" && consent.history_retention === null && (
          <div className="consent-box">
            <strong>Conserver l’historique ?</strong>
            <p className="muted">
              Vos réponses et rapports resteront consultables après l’entretien. Sinon, ils sont supprimés à la
              fin.
            </p>
            <div className="row">
              <button onClick={() => void decideRetention("granted")}>Conserver</button>
              <button onClick={() => void decideRetention("declined")}>Ne pas conserver</button>
            </div>
          </div>
        )}
        <div className="grid-2">
          <div>
            <label className="transcript-label" htmlFor="interview-type">
              Type d’entretien
            </label>
            <select
              id="interview-type"
              value={interviewType}
              disabled={busy}
              onChange={(event) => setInterviewType(event.target.value as InterviewType)}
            >
              <option value="technical">Technique</option>
              <option value="hr">RH</option>
              <option value="behavioral">Comportemental</option>
            </select>
          </div>
          <div>
            <label className="transcript-label" htmlFor="interview-difficulty">
              Niveau
            </label>
            <select
              id="interview-difficulty"
              value={difficulty}
              disabled={busy}
              onChange={(event) => setDifficulty(event.target.value as Difficulty)}
            >
              <option value="beginner">Débutant</option>
              <option value="intermediate">Intermédiaire</option>
              <option value="advanced">Avancé</option>
            </select>
          </div>
          <div>
            <label className="transcript-label" htmlFor="max-questions">
              Nombre de questions
            </label>
            <select
              id="max-questions"
              value={maxQuestions}
              disabled={busy}
              onChange={(event) => setMaxQuestions(Number(event.target.value))}
            >
              <option value={3}>3 questions</option>
              <option value={5}>5 questions</option>
              <option value={7}>7 questions</option>
              <option value={10}>10 questions</option>
            </select>
          </div>
          {jobs.length > 0 && (
            <div>
              <label className="transcript-label" htmlFor="job-select">
                Offre d’emploi cible
              </label>
              <select
                id="job-select"
                value={selectedJobId}
                disabled={busy}
                onChange={(event) => setSelectedJobId(event.target.value)}
              >
                <option value="">Dernière offre enregistrée</option>
                {jobs.map((job) => (
                  <option key={job.id} value={job.id}>
                    {job.title}
                    {job.company ? ` — ${job.company}` : ""}
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>
        <div className="row">
          <button
            className="primary"
            onClick={() => void start()}
            disabled={busy || consentPending}
          >
            {status === "starting" ? "Préparation…" : "Commencer l’entretien"}
          </button>
        </div>
        {error && <p className="notice" role="status">{error}</p>}
        {notice && <p className="success-note" role="status">{notice}</p>}
      </div>
    );
  }

  return (
    <>
      {turn && (
        <div className="stack" style={{ marginTop: 20 }}>
          <div>
            <div className="row between">
              <span className="muted">
                Question {Math.min(questionIndex, maxQuestions)} sur {maxQuestions}
              </span>
              <span className={`status status-${status}`}>{STATUS_LABELS[status]}</span>
            </div>
            <div className="progress-track" aria-hidden="true">
              <div
                className="progress-fill"
                style={{ width: `${Math.min(questionIndex, maxQuestions) * (100 / maxQuestions)}%` }}
              />
            </div>
          </div>
          <p className="question">{turn.text}</p>
          {status === "finished" && (
            <div className="actions">
              {finishedSessionId && (
                <Link className="button primary" href={`/history?session=${finishedSessionId}`}>
                  Voir mon rapport
                </Link>
              )}
              <button
                onClick={() => {
                  sessionId.current = null;
                  setFinishedSessionId(null);
                  setTurn(null);
                  setStatus("idle");
                }}
              >
                Nouvel entretien
              </button>
            </div>
          )}
          {status !== "finished" && (
            <>
              <div>
                <label className="transcript-label" htmlFor="transcript">
                  Votre réponse
                </label>
                <p className="hint">Relisez et corrigez la transcription avant l’envoi.</p>
                <textarea
                  id="transcript"
                  rows={7}
                  value={confirmedTranscript}
                  onChange={(event) => setConfirmedTranscript(event.target.value)}
                  disabled={busy}
                  placeholder={
                    inputMethod === "speech"
                      ? "La transcription apparaîtra ici…"
                      : "Saisissez votre réponse ici…"
                  }
                />
              </div>
              <div className="actions">
                {status === "listening" && (
                  <button
                    onClick={() => {
                      stopListening();
                      setStatus("reviewing");
                    }}
                  >
                    Arrêter l’écoute
                  </button>
                )}
                {(status === "reviewing" || status === "error") &&
                  !pendingAnswer.current &&
                  speechInputAvailable() && <button onClick={resumeListening}>Reprendre l’écoute</button>}
                {status !== "listening" &&
                  status !== "submitting" &&
                  status !== "speaking" &&
                  status !== "starting" && (
                    <button
                      onClick={() => {
                        stopListening();
                        setInputMethod("typed");
                        setStatus("reviewing");
                      }}
                    >
                      Saisir la réponse
                    </button>
                  )}
                <button
                  className="primary"
                  onClick={confirmAnswer}
                  disabled={busy || !confirmedTranscript.trim()}
                >
                  {status === "submitting" ? "Envoi…" : "Confirmer la réponse"}
                </button>
                {status === "error" && pendingAnswer.current && (
                  <button onClick={() => void sendPendingAnswer()}>Réessayer l’envoi</button>
                )}
                <button onClick={() => void finishInterview()}>Terminer</button>
              </div>
            </>
          )}
        </div>
      )}
      {error && <p className="notice" role="status">{error}</p>}
      {notice && <p className="success-note" role="status">{notice}</p>}
    </>
  );
}
