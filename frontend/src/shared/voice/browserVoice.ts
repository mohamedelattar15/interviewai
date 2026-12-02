import type { Language } from "@/shared/api/interviews";

interface SpeechAlternativeLike {
  transcript: string;
}

interface SpeechResultLike extends ArrayLike<SpeechAlternativeLike> {
  isFinal: boolean;
}

interface SpeechResultEvent extends Event {
  resultIndex: number;
  results: ArrayLike<SpeechResultLike>;
}

interface SpeechErrorEvent extends Event {
  error: string;
}

interface RecognitionLike {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((event: SpeechResultEvent) => void) | null;
  onerror: ((event: SpeechErrorEvent) => void) | null;
  onend: (() => void) | null;
  onstart: (() => void) | null;
  start(): void;
  stop(): void;
  abort(): void;
}

type RecognitionConstructor = new () => RecognitionLike;

declare global {
  interface Window {
    SpeechRecognition?: RecognitionConstructor;
    webkitSpeechRecognition?: RecognitionConstructor;
  }
}

export interface SpeechInputController {
  start(): void;
  stop(): void;
}

export interface SpeechCapabilities {
  recognition: boolean;
  voice: boolean;
  reason?: string;
}

const SPEECH_TAGS: Record<Language, string> = {
  en: "en-US",
  fr: "fr-FR",
  es: "es-ES",
  ar: "ar-MA",
};

export function voicePrefix(language: Language): string {
  return SPEECH_TAGS[language].slice(0, 2);
}

export function speechCapabilities(language: Language): SpeechCapabilities {
  const recognition = speechInputAvailable();
  const voice = speechOutputAvailable() && hasVoice(language);
  return {
    recognition,
    voice,
    reason: !recognition ? "unsupported" : !voice ? "no_voice" : undefined,
  };
}

export function speechInputAvailable(): boolean {
  return typeof window !== "undefined" && Boolean(window.SpeechRecognition ?? window.webkitSpeechRecognition);
}

export function speechOutputAvailable(): boolean {
  return typeof window !== "undefined" && "speechSynthesis" in window;
}

export function hasVoice(language: Language): boolean {
  if (!speechOutputAvailable()) return false;
  const prefix = voicePrefix(language);
  return window.speechSynthesis.getVoices().some((voice) => voice.lang.toLowerCase().startsWith(prefix));
}

export function subscribeVoicesChanged(onChange: () => void): () => void {
  if (!speechOutputAvailable() || typeof window.speechSynthesis.addEventListener !== "function") {
    return () => undefined;
  }
  window.speechSynthesis.addEventListener("voiceschanged", onChange);
  return () => window.speechSynthesis.removeEventListener("voiceschanged", onChange);
}

export function speak(text: string, language: Language): Promise<void> {
  return new Promise((resolve, reject) => {
    if (!speechOutputAvailable()) return reject(new Error("Synthèse vocale indisponible."));
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = SPEECH_TAGS[language];
    const prefix = voicePrefix(language);
    utterance.voice =
      window.speechSynthesis.getVoices().find((voice) => voice.lang.toLowerCase().startsWith(prefix)) ?? null;
    utterance.onend = () => resolve();
    utterance.onerror = () => reject(new Error("La question n'a pas pu être lue à voix haute."));
    window.speechSynthesis.cancel();
    window.speechSynthesis.speak(utterance);
  });
}

export function cancelSpeech(): void {
  if (speechOutputAvailable()) window.speechSynthesis.cancel();
}

export function createSpeechInput(
  language: Language,
  onText: (text: string) => void,
  onError: (message: string) => void,
  initialText = "",
): SpeechInputController | null {
  const Constructor = window.SpeechRecognition ?? window.webkitSpeechRecognition;
  if (!Constructor) return null;
  const recognition = new Constructor();
  recognition.lang = SPEECH_TAGS[language];
  recognition.continuous = true;
  recognition.interimResults = true;
  let shouldListen = false;
  let running = false;
  let restartTimer: number | undefined;
  let finalText = initialText;
  let networkFailures = 0;

  recognition.onresult = (event) => {
    if (!shouldListen) return;
    networkFailures = 0;
    let interim = "";
    for (let index = event.resultIndex; index < event.results.length; index += 1) {
      const result = event.results[index];
      if (result.isFinal) finalText = `${finalText} ${result[0].transcript}`.trim();
      else interim += result[0].transcript;
    }
    onText(`${finalText} ${interim}`.trim());
  };
  recognition.onerror = (event) => {
    if (!shouldListen || event.error === "no-speech") return;
    if (event.error === "network") {
      networkFailures += 1;
      if (networkFailures < 3) return;
    }
    shouldListen = false;
    const errors: Record<string, string> = {
      "not-allowed": "Accès au microphone refusé. Autorisez-le ou répondez par écrit.",
      "service-not-allowed": "Le navigateur bloque son service vocal. Répondez par écrit.",
      network: "Le service vocal est injoignable. Vérifiez votre connexion ou répondez par écrit.",
      "audio-capture": "Aucun microphone n'est disponible. Répondez par écrit.",
    };
    onError(errors[event.error] ?? "La reconnaissance vocale s'est interrompue. Réessayez ou répondez par écrit.");
  };
  recognition.onend = () => {
    running = false;
    if (!shouldListen) return;
    restartTimer = window.setTimeout(() => {
      if (shouldListen) launch();
    }, networkFailures ? 400 : 250);
  };

  function launch() {
    shouldListen = true;
    try {
      recognition.start();
      running = true;
    } catch {
      shouldListen = false;
      onError("La reconnaissance vocale ne peut pas démarrer. Vérifiez le micro ou répondez par écrit.");
    }
  }
  return {
    start() {
      if (running) return;
      launch();
    },
    stop() {
      shouldListen = false;
      window.clearTimeout(restartTimer);
      if (running) recognition.abort();
    },
  };
}
