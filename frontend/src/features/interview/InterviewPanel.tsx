"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";

import { InterviewSessionView } from "./InterviewSessionView";
import { InterviewSetup, type InterviewStatus } from "./InterviewSetup";
import { ConfirmDialog } from "@/shared/ui/ConfirmDialog";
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
  getInterview,
  getReport,
  listInterviews,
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
  cancelSpeech,
  hasVoice,
  speechCapabilities,
  speechInputAvailable,
  speechOutputAvailable,
  speak,
  subscribeVoicesChanged,
  type SpeechCapabilities,
  type SpeechInputController,
} from "@/shared/voice/browserVoice";

type PendingAnswer = Parameters<typeof submitAnswer>[1];

export function InterviewPanel({
  language,
  onLanguageChange,
  resumeId,
}: {
  language: Language;
  onLanguageChange?: (language: Language) => void;
  resumeId?: string | null;
}) {
  const [status, setStatus] = useState<InterviewStatus>(resumeId ? "starting" : "idle");
  const [turn, setTurn] = useState<InterviewTurn | null>(null);
  const [showFinishDialog, setShowFinishDialog] = useState(false);
  const [questionIndex, setQuestionIndex] = useState(0);
  const [maxQuestions, setMaxQuestions] = useState(3);
  const [interviewType, setInterviewType] = useState<InterviewType>("technical");
  const [difficulty, setDifficulty] = useState<Difficulty>("intermediate");
  const [jobs, setJobs] = useState<JobDescriptionSummary[]>([]);
  const [selectedJobId, setSelectedJobId] = useState<string | null>(null);
  const [hasProfileContext, setHasProfileContext] = useState<boolean | null>(null);
  const [profileSummary, setProfileSummary] = useState("");
  const [activeJob, setActiveJob] = useState<string | null>(null);
  const [activeJobSkills, setActiveJobSkills] = useState<string[]>([]);
  const [resumableId, setResumableId] = useState<string | null>(null);
  const [recentImprovements, setRecentImprovements] = useState<string[]>([]);
  const [rawTranscript, setRawTranscript] = useState("");
  const [confirmedTranscript, setConfirmedTranscript] = useState("");
  const [inputMethod, setInputMethod] = useState<InputMethod>("speech");
  const [error, setError] = useState("");
  const [capabilities, setCapabilities] = useState<SpeechCapabilities | null>(null);
  const [consent, setConsent] = useState<ConsentStatus | null>(null);
  const sessionId = useRef<string | null>(null);
  const recognition = useRef<SpeechInputController | null>(null);
  const answerStartedAt = useRef(new Date().toISOString());
  const pendingAnswer = useRef<PendingAnswer | null>(null);
  const mounted = useRef(false);

  function resumeListening() {
    if (!turn || pendingAnswer.current) return;
    setError("");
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
        const raw = text.slice(0, 5000);
        setRawTranscript(raw);
        const newText = raw.slice(previousRaw.length).trim();
        const reviewed = resume ? `${previousConfirmed} ${newText}`.trim() : raw;
        setConfirmedTranscript(reviewed.slice(0, 5000));
      },
      (message) => {
        stopListening();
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
    setStatus("listening");
    controller.start();
  }

  async function playTurn(nextTurn: InterviewTurn, nextIndex: number) {
    if (!mounted.current) return;
    stopListening();
    setTurn(nextTurn);
    setQuestionIndex(nextIndex);
    setRawTranscript("");
    setConfirmedTranscript("");
    setError("");
    answerStartedAt.current = new Date().toISOString();
    if (nextTurn.kind === "closing") {
      setStatus("finished");
      setResumableId((previous) => previous === sessionId.current ? null : previous);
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
        if (mounted.current) setError("La question est disponible à l’écrit.");
      }
    } else {
      setError("La question est disponible à l’écrit.");
    }
    if (mounted.current) beginListening(nextTurn.language);
  }

  async function start() {
    setStatus("starting");
    setError("");
    try {
      const created = await createInterview({
        language,
        interview_type: interviewType,
        difficulty,
        max_questions: maxQuestions,
      });
      sessionId.current = created.id;
      const result = await startInterview(created.id, selectedJobId);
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
      setMaxQuestions(result.progress.max_questions);
      await playTurn(result.turn, result.progress.question_index);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Envoi impossible. Réessayez.");
      setStatus("error");
    }
  }

  function confirmAnswer() {
    if (!turn || !sessionId.current || !confirmedTranscript.trim() || pendingAnswer.current) return;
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

  function requestFinish() {
    if (!sessionId.current || busy) return;
    if (confirmedTranscript.trim() || status === "listening") {
      if (status === "listening") {
        stopListening();
        setStatus("reviewing");
      }
      setShowFinishDialog(true);
      return;
    }
    void finishInterview();
  }

  async function finishInterview() {
    const id = sessionId.current;
    if (!id || busy) return;
    setShowFinishDialog(false);
    stopListening();
    setStatus("ending");
    setError("");
    try {
      const result = await endInterview(id);
      pendingAnswer.current = null;
      setMaxQuestions(result.progress.max_questions);
      await playTurn(result.turn, result.progress.question_index);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Impossible de terminer l’entretien. Réessayez.");
      setStatus("error");
    }
  }

  function resetInterview() {
    cancelSpeech();
    sessionId.current = null;
    setTurn(null);
    setError("");
    setStatus("idle");
  }

  const busy = status === "starting" || status === "speaking" || status === "submitting" || status === "ending";
  const consentPending = consent === null || consent.processing !== "granted";

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      recognition.current?.stop();
      recognition.current = null;
      cancelSpeech();
    };
  }, []);

  useEffect(() => {
    if (!resumeId) return;
    let cancelled = false;
    void getInterview(resumeId)
      .then((interview) => {
        if (cancelled) return;
        if (interview.status !== "active" || !interview.current_turn || !interview.progress) {
          throw new Error("Cet entretien ne peut plus être repris.");
        }
        sessionId.current = interview.id;
        setTurn(interview.current_turn);
        setQuestionIndex(interview.progress.question_index);
        setMaxQuestions(interview.progress.max_questions);
        answerStartedAt.current = new Date().toISOString();
        setInputMethod("typed");
        setStatus("reviewing");
      })
      .catch((cause: unknown) => {
        if (cancelled) return;
        setError(cause instanceof Error ? cause.message : "Impossible de reprendre cet entretien.");
        setStatus("error");
      });
    return () => { cancelled = true; };
  }, [resumeId]);

  useEffect(() => {
    const updateCapabilities = () => setCapabilities(speechCapabilities(language));
    updateCapabilities();
    return subscribeVoicesChanged(updateCapabilities);
  }, [language]);

  useEffect(() => {
    if (resumeId) return;
    void getConsent()
      .then((loaded) => {
        setConsent(loaded);
        return Promise.all([
          listJobDescriptions()
            .then((list) => {
              setJobs(list);
              const active = list.find((job) => job.is_active) ?? list[0];
              setSelectedJobId(active?.id ?? null);
              setActiveJob(active ? `${active.title}${active.company ? ` — ${active.company}` : ""}` : null);
              setActiveJobSkills(active?.analysis?.required_skills.slice(0, 6) ?? []);
            })
            .catch(() => undefined),
          getProfile()
            .then((profile) => {
              setHasProfileContext(Boolean(profile.headline || profile.skills.length > 0));
              setProfileSummary(
                [profile.headline, profile.skills.slice(0, 6).join(", ")].filter(Boolean).join(" · "),
              );
            })
            .catch(() => undefined),
          listInterviews()
            .then((list) => {
              const ongoing = list.find((item) => item.status === "active");
              setResumableId(ongoing?.id ?? null);
              const latestDone = list.find((item) => item.status === "complete");
              if (latestDone) {
                return getReport(latestDone.id)
                  .then((rep) => setRecentImprovements(rep.improvement_areas.slice(0, 3)))
                  .catch(() => undefined);
              }
            })
            .catch(() => undefined),
        ]);
      })
      .catch((cause: unknown) => {
        setConsent(null);
        setError(
          cause instanceof Error
            ? cause.message
            : "Impossible de charger l’avis de confidentialité. Rechargez la page.",
        );
      });
  }, [resumeId]);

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
  if (resumeId && !sessionId.current) {
    return (
      <div className="stack">
        <p role="status">{error || "Chargement de l’entretien en cours…"}</p>
        <Link href="/?mode=simulation">Retour à la préparation</Link>
      </div>
    );
  }

  if (!turn) {
    return (
      <InterviewSetup
        capabilities={capabilities}
        consent={consent}
        consentPending={consentPending}
        busy={busy}
        status={status}
        error={error}
        hasProfileContext={hasProfileContext}
        jobsCount={jobs.length}
        profileSummary={profileSummary}
        activeJob={activeJob}
        activeJobSkills={activeJobSkills}
        resumableId={resumableId}
        recentImprovements={recentImprovements}
        language={language}
        onLanguageChange={onLanguageChange}
        interviewType={interviewType}
        difficulty={difficulty}
        maxQuestions={maxQuestions}
        onInterviewTypeChange={setInterviewType}
        onDifficultyChange={setDifficulty}
        onMaxQuestionsChange={setMaxQuestions}
        onAcceptNotice={acceptNotice}
        onDecideRetention={decideRetention}
        onStart={start}
      />
    );
  }

  return (
    <>
    <InterviewSessionView
      turn={turn}
      status={status}
      questionIndex={questionIndex}
      maxQuestions={maxQuestions}
      canUseMicrophone={speechInputAvailable()}
      confirmedTranscript={confirmedTranscript}
      inputMethod={inputMethod}
      busy={busy}
      error={error}
      hasPendingAnswer={Boolean(pendingAnswer.current)}
      onTranscriptChange={setConfirmedTranscript}
      onStopListening={() => {
        stopListening();
        setStatus("reviewing");
      }}
      onResumeListening={resumeListening}
      onSwitchToTyping={() => {
        stopListening();
        setInputMethod("typed");
        setStatus("reviewing");
      }}
      onConfirm={confirmAnswer}
      onRetryPending={() => void sendPendingAnswer()}
      onFinish={requestFinish}
      finishedActions={status === "finished" && (
        <>
          <Link className="button primary" href={`/history?session=${sessionId.current}`}>
            Voir l’entretien dans l’historique
          </Link>
          {resumeId ? <Link href="/?mode=simulation">Nouvel entretien</Link> : (
            <button onClick={resetInterview}>Nouvel entretien</button>
          )}
        </>
      )}
    />
      {showFinishDialog && (
        <ConfirmDialog
          title="Terminer l’entretien ?"
          description="La réponse en cours ne sera pas envoyée."
          confirmLabel="Terminer l’entretien"
          onCancel={() => setShowFinishDialog(false)}
          onConfirm={() => void finishInterview()}
        />
      )}
    </>
  );
}
