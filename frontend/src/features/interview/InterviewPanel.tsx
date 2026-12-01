"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";

import { InterviewSessionView } from "./InterviewSessionView";
import { STATUS_LABELS } from "./InterviewSetup";
import { InterviewSetup } from "./InterviewSetup";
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
  const [profileSummary, setProfileSummary] = useState("");
  const [activeJob, setActiveJob] = useState<string | null>(null);
  const [activeJobSkills, setActiveJobSkills] = useState<string[]>([]);
  const [resumableId, setResumableId] = useState<string | null>(null);
  const [recentImprovements, setRecentImprovements] = useState<string[]>([]);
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
    const hasWork = Boolean(confirmedTranscript.trim()) || status === "listening";
    if (
      hasWork &&
      !window.confirm("Terminer l’entretien ? La réponse en cours ne sera pas envoyée.")
    ) {
      return;
    }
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
            .then((list) => {
              setJobs(list);
              const active = list.find((job) => job.is_active) ?? list[0];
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
      <InterviewSetup
        capabilities={capabilities}
        consent={consent}
        consentPending={consentPending}
        busy={busy}
        status={status}
        error={error}
        notice={notice}
        hasProfileContext={hasProfileContext}
        jobsCount={jobs.length}
        profileSummary={profileSummary}
        activeJob={activeJob}
        activeJobSkills={activeJobSkills}
        resumableId={resumableId}
        recentImprovements={recentImprovements}
        language={language}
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
    <InterviewSessionView
      turn={turn}
      status={status}
      questionIndex={questionIndex}
      confirmedTranscript={confirmedTranscript}
      inputMethod={inputMethod}
      busy={busy}
      error={error}
      notice={notice}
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
      onFinish={() => void finishInterview()}
    />
  );
}
