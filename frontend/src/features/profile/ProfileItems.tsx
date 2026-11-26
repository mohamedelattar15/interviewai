"use client";

import { useState } from "react";

export interface ExperienceItem {
  role: string;
  organization?: string | null;
  period?: string | null;
  summary?: string | null;
}

export interface EducationItem {
  degree: string;
  institution?: string | null;
  period?: string | null;
}

export interface ProjectItem {
  name: string;
  organization?: string | null;
  period?: string | null;
  summary?: string | null;
  kind?: "project" | "publication";
  reference?: string | null;
}

function ItemCard({
  title,
  subtitle,
  body,
  editing,
  onEdit,
  onRemove,
  children,
}: {
  title: string;
  subtitle: string;
  body: string;
  editing: boolean;
  onEdit: () => void;
  onRemove: () => void;
  children: React.ReactNode;
}) {
  return (
    <div className={`item-card${editing ? " editing" : ""}`}>
      <div className="item-card-head">
        <div>
          <p className="item-title">{title || "Sans titre"}</p>
          {subtitle && <p className="item-meta">{subtitle}</p>}
        </div>
        <div className="row">
          <button type="button" className="icon-button" onClick={onEdit}>
            {editing ? "Terminer" : "Modifier"}
          </button>
          <button type="button" className="icon-button" onClick={onRemove} aria-label="Supprimer">
            ✕
          </button>
        </div>
      </div>
      {editing ? children : body && <p className="item-body clamped">{body}</p>}
    </div>
  );
}

export function ExperienceList({
  items,
  onChange,
}: {
  items: ExperienceItem[];
  onChange: (items: ExperienceItem[]) => void;
}) {
  const [editing, setEditing] = useState<number | null>(null);

  function update(index: number, patch: Partial<ExperienceItem>) {
    onChange(items.map((item, position) => (position === index ? { ...item, ...patch } : item)));
  }

  return (
    <>
      <div className="row between" style={{ marginTop: 10 }}>
        <h3 style={{ margin: 0 }}>Expériences &amp; projets</h3>
        <button
          type="button"
          onClick={() => {
            onChange([...items, { role: "", organization: "", period: "", summary: "" }]);
            setEditing(items.length);
          }}
        >
          + Ajouter
        </button>
      </div>
      {items.length === 0 && <p className="muted">Aucune expérience ou projet pour le moment.</p>}
      <div className="card-grid">
        {items.map((item, index) => (
          <ItemCard
            key={`exp-${index}`}
            title={item.role}
            subtitle={[item.organization, item.period].filter(Boolean).join(" · ")}
            body={item.summary ?? ""}
            editing={editing === index}
            onEdit={() => setEditing(editing === index ? null : index)}
            onRemove={() => {
              onChange(items.filter((_, position) => position !== index));
              setEditing(null);
            }}
          >
            <input
              placeholder="Poste, stage ou nom du projet"
              maxLength={180}
              value={item.role}
              onChange={(event) => update(index, { role: event.target.value })}
            />
            <input
              placeholder="Entreprise, école ou projet académique"
              maxLength={180}
              value={item.organization ?? ""}
              onChange={(event) => update(index, { organization: event.target.value })}
            />
            <input
              placeholder="Période (ex. 2024 - 2025)"
              maxLength={80}
              value={item.period ?? ""}
              onChange={(event) => update(index, { period: event.target.value })}
            />
            <textarea
              rows={3}
              placeholder="Réalisations, technologies, résultats…"
              maxLength={2000}
              value={item.summary ?? ""}
              onChange={(event) => update(index, { summary: event.target.value })}
            />
          </ItemCard>
        ))}
      </div>
    </>
  );
}

export function EducationList({
  items,
  onChange,
}: {
  items: EducationItem[];
  onChange: (items: EducationItem[]) => void;
}) {
  const [editing, setEditing] = useState<number | null>(null);

  function update(index: number, patch: Partial<EducationItem>) {
    onChange(items.map((item, position) => (position === index ? { ...item, ...patch } : item)));
  }

  return (
    <>
      <div className="row between" style={{ marginTop: 16 }}>
        <h3 style={{ margin: 0 }}>Formations</h3>
        <button
          type="button"
          onClick={() => {
            onChange([...items, { degree: "", institution: "", period: "" }]);
            setEditing(items.length);
          }}
        >
          + Ajouter
        </button>
      </div>
      {items.length === 0 && <p className="muted">Aucune formation pour le moment.</p>}
      <div className="card-grid">
        {items.map((item, index) => (
          <ItemCard
            key={`edu-${index}`}
            title={item.degree}
            subtitle={[item.institution, item.period].filter(Boolean).join(" · ")}
            body=""
            editing={editing === index}
            onEdit={() => setEditing(editing === index ? null : index)}
            onRemove={() => {
              onChange(items.filter((_, position) => position !== index));
              setEditing(null);
            }}
          >
            <input
              placeholder="Diplôme ou filière (ex. Master Génie Logiciel)"
              maxLength={180}
              value={item.degree}
              onChange={(event) => update(index, { degree: event.target.value })}
            />
            <input
              placeholder="École / Université"
              maxLength={180}
              value={item.institution ?? ""}
              onChange={(event) => update(index, { institution: event.target.value })}
            />
            <input
              placeholder="Années (ex. 2023 - 2025)"
              maxLength={80}
              value={item.period ?? ""}
              onChange={(event) => update(index, { period: event.target.value })}
            />
          </ItemCard>
        ))}
      </div>
    </>
  );
}


export function ProjectList({
  items,
  onChange,
}: {
  items: ProjectItem[];
  onChange: (items: ProjectItem[]) => void;
}) {
  const [editing, setEditing] = useState<number | null>(null);

  function update(index: number, patch: Partial<ProjectItem>) {
    onChange(items.map((item, position) => (position === index ? { ...item, ...patch } : item)));
  }

  return (
    <>
      <div className="row between" style={{ marginTop: 16 }}>
        <h3 style={{ margin: 0 }}>Projets &amp; publications</h3>
        <button
          type="button"
          onClick={() => {
            onChange([...items, { name: "", summary: "", kind: "project", reference: "" }]);
            setEditing(items.length);
          }}
        >
          + Ajouter
        </button>
      </div>
      {items.length === 0 && (
        <p className="muted">Aucun projet ou publication pour le moment.</p>
      )}
      <div className="card-grid">
        {items.map((item, index) => (
          <ItemCard
            key={`prj-${index}`}
            title={item.name}
            subtitle={item.kind === "publication" ? "Publication" : "Projet"}
            body={[item.summary, item.reference].filter(Boolean).join(" ? ")}
            editing={editing === index}
            onEdit={() => setEditing(editing === index ? null : index)}
            onRemove={() => {
              onChange(items.filter((_, position) => position !== index));
              setEditing(null);
            }}
          >
            <select
              aria-label="Type"
              value={item.kind ?? "project"}
              onChange={(event) =>
                update(index, { kind: event.target.value as "project" | "publication" })
              }
            >
              <option value="project">Projet acad?mique ou personnel</option>
              <option value="publication">Publication scientifique</option>
            </select>
            <input
              placeholder="Nom du projet ou titre de la publication"
              maxLength={180}
              value={item.name}
              onChange={(event) => update(index, { name: event.target.value })}
            />
            <input
              placeholder="Conf?rence, revue ou DOI (publication)"
              maxLength={300}
              value={item.reference ?? ""}
              onChange={(event) => update(index, { reference: event.target.value })}
            />
            <textarea
              rows={3}
              placeholder="Objectif, m?thodes, r?sultats?"
              maxLength={2000}
              value={item.summary ?? ""}
              onChange={(event) => update(index, { summary: event.target.value })}
            />
          </ItemCard>
        ))}
      </div>
    </>
  );
}


export function SkillChips({
  skills,
  onChange,
}: {
  skills: string[];
  onChange: (skills: string[]) => void;
}) {
  const [draft, setDraft] = useState("");

  function commit() {
    const value = draft.trim();
    if (!value) return;
    if (!skills.some((skill) => skill.toLowerCase() === value.toLowerCase())) {
      onChange([...skills, value.slice(0, 80)]);
    }
    setDraft("");
  }

  return (
    <div>
      <div className="skill-editor">
        <input
          aria-label="Ajouter une compétence"
          placeholder="Ex. Python, FastAPI, SQL…"
          maxLength={80}
          value={draft}
          onChange={(event) => setDraft(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Enter" || event.key === ",") {
              event.preventDefault();
              commit();
            }
            if (event.key === "Backspace" && !draft && skills.length > 0) {
              onChange(skills.slice(0, -1));
            }
          }}
          onBlur={commit}
        />
        <button type="button" className="primary" onClick={commit} disabled={!draft.trim()}>
          + Ajouter
        </button>
      </div>
      <p className="skill-hint">Entrée ou virgule pour ajouter · Retour arrière pour retirer la dernière</p>
      {skills.length === 0 ? (
        <p className="chips-empty">Aucune compétence pour le moment.</p>
      ) : (
        <>
          <p className="skill-count">
            {skills.length} compétence{skills.length > 1 ? "s" : ""}
          </p>
          <div className="chips">
            {skills.map((skill) => (
              <span className="chip" key={skill}>
                {skill}
                <button
                  type="button"
                  aria-label={`Retirer ${skill}`}
                  onClick={() => onChange(skills.filter((item) => item !== skill))}
                >
                  ×
                </button>
              </span>
            ))}
          </div>
        </>
      )}
    </div>
  );
}


export function HeadlineField({
  value,
  onChange,
}: {
  value: string;
  onChange: (value: string) => void;
}) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(value);

  function save() {
    onChange(draft.trim());
    setEditing(false);
  }

  if (editing) {
    return (
      <div className="headline-block">
        <label className="headline-label" htmlFor="headline">
          Titre professionnel / statut
        </label>
        <input
          id="headline"
          className="headline-input"
          autoFocus
          maxLength={180}
          placeholder="Étudiant Master, Développeur…"
          value={draft}
          onChange={(event) => setDraft(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Enter") {
              event.preventDefault();
              save();
            }
            if (event.key === "Escape") setEditing(false);
          }}
        />
        <div className="headline-actions">
          <button type="button" className="primary" onClick={save}>
            Valider
          </button>
          <button type="button" onClick={() => setEditing(false)}>
            Annuler
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="headline-block">
      <span className="headline-label">Titre professionnel / statut</span>
      <p className={`headline-text${value ? "" : " empty"}`}>
        {value || "Aucun titre renseigné. Cliquez sur Modifier pour l’ajouter."}
      </p>
      <div className="headline-actions">
        <button
          type="button"
          className="icon-button"
          onClick={() => {
            setDraft(value);
            setEditing(true);
          }}
        >
          Modifier
        </button>
      </div>
    </div>
  );
}
