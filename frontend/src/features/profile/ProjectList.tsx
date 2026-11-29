"use client";

import { useState } from "react";

import type { ProjectItem } from "./ProfileItems";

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


