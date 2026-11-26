"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

import { getCurrentUser, logout, type CurrentUser } from "@/shared/api/auth";
import { deleteAccount } from "@/shared/api/candidate";

export default function AccountPage() {
  const [user, setUser] = useState<CurrentUser | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    void getCurrentUser().then(setUser).catch((cause: unknown) => {
      setError(cause instanceof Error ? cause.message : "Session introuvable.");
    });
  }, []);

  async function signOut() {
    try {
      await logout();
      window.location.assign("/login");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "La déconnexion a échoué.");
    }
  }

  async function removeAccount() {
    if (!window.confirm("Supprimer définitivement votre compte, vos entretiens et vos CV ?")) return;
    try {
      await deleteAccount();
      window.location.assign("/register");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "La suppression a échoué.");
    }
  }

  return (
    <div className="container narrow">
      <section className="card">
        <p className="eyebrow">Compte</p>
        <h1>Votre espace</h1>
        {user ? (
          <p className="intro">
            Connecté en tant que <strong>{user.email}</strong>
          </p>
        ) : (
          <p className="intro">{error || "Vérification de la session…"}</p>
        )}
        {error && user && <p className="notice" role="alert">{error}</p>}
        <div className="stack" style={{ marginTop: 20 }}>
          {user ? (
            <>
              <div className="row">
                <button className="primary" onClick={() => void signOut()}>
                  Se déconnecter
                </button>
              </div>
              <div className="consent-box">
                <strong>Supprimer mes données</strong>
                <p className="muted">
                  Supprime définitivement le compte, les entretiens, le profil, les CV et les checkpoints.
                </p>
                <div className="row">
                  <button type="button" onClick={() => void removeAccount()}>
                    Supprimer mon compte
                  </button>
                </div>
              </div>
            </>
          ) : (
            <Link href="/login">Aller ? la connexion</Link>
          )}
        </div>
      </section>
    </div>
  );
}
