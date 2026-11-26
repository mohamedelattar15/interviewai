"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { FormEvent, useState } from "react";

import { login, register } from "@/shared/api/auth";

export function AuthForm({ mode }: { mode: "login" | "register" }) {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const isRegister = mode === "register";

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError("");
    setMessage("");
    try {
      if (isRegister) {
        await register(email, password);
        setMessage("Si l’inscription est possible, vous pouvez vous connecter.");
      } else {
        await login(email, password);
        router.push("/");
      }
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "La demande a échoué.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="container narrow">
      <section className="card">
        <p className="eyebrow">{isRegister ? "Créer un compte" : "Connexion"}</p>
        <h1>{isRegister ? "Bienvenue" : "Ravi de vous revoir"}</h1>
        <p className="intro">Accès local de développement, sans vérification par e-mail.</p>
        <form className="form" onSubmit={submit} style={{ marginTop: 20 }}>
          <label htmlFor="email">Adresse e-mail</label>
          <input
            id="email"
            type="email"
            autoComplete="email"
            required
            maxLength={320}
            value={email}
            onChange={(event) => setEmail(event.target.value)}
          />
          <label htmlFor="password">Mot de passe</label>
          <p className="hint">Au moins 12 caractères.</p>
          <input
            id="password"
            type="password"
            autoComplete={isRegister ? "new-password" : "current-password"}
            minLength={12}
            maxLength={128}
            required
            value={password}
            onChange={(event) => setPassword(event.target.value)}
          />
          {error && <p className="notice" role="alert">{error}</p>}
          {message && <p className="success-note" role="status">{message}</p>}
          <button className="primary" disabled={busy}>
            {busy ? "Patientez…" : isRegister ? "Créer le compte" : "Se connecter"}
          </button>
        </form>
        <p className="muted" style={{ marginTop: 18 }}>
          {isRegister ? "Vous avez déjà un compte ? " : "Pas encore de compte ? "}
          <Link href={isRegister ? "/login" : "/register"}>
            {isRegister ? "Se connecter" : "Créer un compte"}
          </Link>
        </p>
        <p className="privacy-note" style={{ marginTop: 12 }}>
          Prototype local : les comptes et sessions restent dans PostgreSQL. Utilisez une adresse de test et un mot
          de passe unique.
        </p>
      </section>
    </div>
  );
}
