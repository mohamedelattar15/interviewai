"use client";

import { useState, type ReactNode } from "react";

import {
  updateDisplayPreferences,
  useDisplayPreferences,
  type ListLayout,
} from "./displayPreferences";

export function ViewPicker<T extends string>({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: ReadonlyArray<{ id: T; label: string }>;
  value: T;
  onChange: (value: T) => void;
}) {
  const { sectionNavigation } = useDisplayPreferences();
  return (
    <div className="view-navigation" data-mode={sectionNavigation}>
      {sectionNavigation !== "buttons" && (
        <label className="view-select">
          <span>{label}</span>
          <select
            value={value}
            onChange={(event) => {
              const option = options.find(({ id }) => id === event.target.value);
              if (option) onChange(option.id);
            }}
          >
            {options.map((option) => <option key={option.id} value={option.id}>{option.label}</option>)}
          </select>
        </label>
      )}

      {sectionNavigation !== "select" && (
        <div className="view-picker" role="group" aria-label={label}>
          {options.map((option) => (
            <button
              key={option.id}
              type="button"
              aria-pressed={value === option.id}
              onClick={() => onChange(option.id)}
            >
              {option.label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

export function ListLayoutPicker({ value }: { value: ListLayout }) {
  return (
    <label className="view-select">
      <span>Affichage</span>
      <select
        value={value}
        onChange={(event) => updateDisplayPreferences({
          listLayout: event.target.value === "cards" ? "cards" : "list",
        })}
      >
        <option value="list">Liste</option>
        <option value="cards">Cartes</option>
      </select>
    </label>
  );
}

export function PageSlice<T>({
  items,
  size,
  label,
  children,
}: {
  items: readonly T[];
  size: number;
  label: string;
  children: (visible: readonly T[]) => ReactNode;
}) {
  const [requestedPage, setPage] = useState(1);
  const count = Math.max(1, Math.ceil(items.length / size));
  const page = Math.min(requestedPage, count);
  const start = (page - 1) * size;

  return (
    <>
      {children(items.slice(start, start + size))}
      {count > 1 && (
        <nav className="page-controls no-print" aria-label={label}>
          <button type="button" disabled={page === 1} onClick={() => setPage(page - 1)}>Précédent</button>
          <span aria-live="polite">{page} / {count}</span>
          <button type="button" disabled={page === count} onClick={() => setPage(page + 1)}>Suivant</button>
        </nav>
      )}
    </>
  );
}
