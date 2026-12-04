"use client";

import { useSyncExternalStore } from "react";
import { EXPRESS_CRITERIA, type ExpressCriterion, type ExpressQuestion } from "./expressQuestions";

export interface ExpressAttempt {
  id: string;
  question: ExpressQuestion;
  answer: string;
  checked: ExpressCriterion[];
  createdAt: string;
}

const PREFIX = "interviewai.express.attempt.";
const CHANGE_EVENT = "interviewai:express";

function isExpressAttempt(value: unknown): value is ExpressAttempt {
  if (!value || typeof value !== "object") return false;
  const { id, question, answer, checked, createdAt } = value as Partial<ExpressAttempt>;
  return typeof id === "string" &&
    typeof question?.id === "string" && typeof question.text === "string" &&
    (question.language === "fr" || question.language === "en") && Object.hasOwn(EXPRESS_CRITERIA, question.type) &&
    typeof answer === "string" && Array.isArray(checked) &&
    typeof createdAt === "string" && Number.isFinite(Date.parse(createdAt));
}

function getSnapshot() {
  try {
    const records = Object.keys(localStorage)
      .filter((key) => key.startsWith(PREFIX))
      .sort()
      .map((key) => localStorage.getItem(key));
    return JSON.stringify(records);
  } catch {
    return "[]";
  }
}

function parseAttempts(snapshot: string): ExpressAttempt[] {
  const attempts = (JSON.parse(snapshot) as (string | null)[]).flatMap((record) => {
    if (!record) return [];
    try {
      const attempt: unknown = JSON.parse(record);
      return isExpressAttempt(attempt) ? [attempt] : [];
    } catch {
      return [];
    }
  });
  return attempts.sort((a, b) => b.createdAt.localeCompare(a.createdAt) || b.id.localeCompare(a.id));
}

function subscribe(onChange: () => void) {
  function onStorage(event: StorageEvent) {
    if (event.key === null || event.key.startsWith(PREFIX)) onChange();
  }
  window.addEventListener("storage", onStorage);
  window.addEventListener(CHANGE_EVENT, onChange);
  return () => {
    window.removeEventListener("storage", onStorage);
    window.removeEventListener(CHANGE_EVENT, onChange);
  };
}

export function useExpressAttempts() {
  return parseAttempts(useSyncExternalStore(subscribe, getSnapshot, () => "[]"));
}

export function latestExpressAttempt(questionId: string) {
  return parseAttempts(getSnapshot()).find((attempt) => attempt.question.id === questionId) ?? null;
}

export function saveExpressAttempt(attempt: ExpressAttempt) {
  localStorage.setItem(`${PREFIX}${attempt.id}`, JSON.stringify(attempt));
  window.dispatchEvent(new Event(CHANGE_EVENT));
}

export function removeExpressAttempt(id: string) {
  localStorage.removeItem(`${PREFIX}${id}`);
  window.dispatchEvent(new Event(CHANGE_EVENT));
}
