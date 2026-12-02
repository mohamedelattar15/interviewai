# InterviewAI — Guide des pages et des fonctionnalités

Application locale d'entraînement aux entretiens : questions lues à voix haute, réponses dictées ou écrites, évaluation qualitative et rapport de pratique.

Ce document décrit ce que contient chaque page, les actions disponibles et les limites connues.

---

## Vue d'ensemble

| Page | Route | Accès | Rôle |
|---|---|---|---|
| Entretien | `/` | Connecté (ou mode local) | Lancer et suivre un entretien |
| Profil & CV | `/profile` | Connecté | Décrire son parcours, importer un CV |
| Offre | `/job` | Connecté | Enregistrer l'annonce visée |
| Historique | `/history` | Connecté | Relire ses entretiens et rapports |
| Dashboard | `/dashboard` | Connecté | Suivre sa consommation IA |
| Compte | `/account` | Connecté | Se déconnecter, supprimer ses données |
| Connexion | `/login` | Public | Se connecter |
| Inscription | `/register` | Public | Créer un compte |
| Observabilité LLM | `/admin/llm` | Rôle administrateur | Métriques globales d'usage |

Navigation commune : barre supérieure collante (Entretien, Profil & CV, Offre, Historique, Dashboard).

---

## 1. Entretien — `/`

Le cœur de l'application.

**Préparation**
- Choix de la **langue** : français, anglais, espagnol, arabe.
- Choix du **type d'entretien** : technique, RH / motivation, comportemental.
- Choix du **niveau** : débutant, intermédiaire, avancé.
- Choix du **nombre de questions** : 3, 5, 8 ou 10.
- Détection des capacités du navigateur : reconnaissance vocale et voix de synthèse.
- Avis de confidentialité à accepter avant le premier entretien.
- Choix sur la **conservation de l'historique** : conserver ou supprimer à la fin.
- **Récapitulatif de préparation** : offre active, type, niveau, langue et profil disponible, avec les informations manquantes signalées sans bloquer le démarrage.

**Déroulé**
- La question est lue à voix haute, puis le micro s'ouvre automatiquement.
- Barre de progression et statut (écoute, relecture, envoi).
- Transcription éditable avant confirmation ; repli en saisie écrite si la voix est indisponible.
- Boutons : arrêter l'écoute, reprendre l'écoute, saisir la réponse, confirmer, réessayer l'envoi, terminer.
- Le même `event_id` est réutilisé en cas de nouvel essai : aucune réponse en double.
- Une relance maximum par question, imposée par le code ; la relance vise un exemple concret, une justification ou le résultat manquant.
- Indicateur « Micro ouvert — parlez » pendant l'écoute.
- Confirmation avant de terminer si une réponse n'est pas envoyée.
- Bouton « Continuer par écrit » proposé après un refus de microphone.

**Reprise**
- Un entretien en cours se reprend depuis l'historique via `/?resume=<id>`.

**Limites** : reconnaissance vocale dépendante du navigateur (Chrome et Edge recommandés) ; un CV scanné sans texte n'est pas exploité.

---

## 2. Profil & CV — `/profile`

**Import du CV**
- Envoi d'un PDF (5 Mo maximum), stocké dans un dossier privé.
- Statut visible : envoyé, analysé, texte illisible, analyse échouée.
- Extraction par IA : titre, compétences, expériences, formations, projets et publications.
- Aperçu du résultat marqué « non vérifié », puis bouton « Appliquer au profil ».
- Doublons de compétences et d'expériences supprimés ; dates incomplètes signalées.
- Liste « À compléter après application » : titre, compétences, dates, projets manquants.
- **Assistant de rédaction** : reformulation d'un titre, résumé, expérience, projet ou compétence, proposée avant application, sans inventer de faits.
- **Complétude du profil** : indicateur par section avec conseils, sans jugement de compétence.
- Un CV scanné affiche un message explicite : l'OCR n'est pas pris en charge, la saisie manuelle reste possible.
- Suppression du CV possible à tout moment.

**Informations**
- Titre professionnel affiché comme texte, modifiable en place.
- Compétences en puces : ajout par Entrée ou virgule, retrait individuel, compteur.
- Enregistrement du profil.

**Parcours**
- **Expériences** en cartes : poste, organisation, période, résumé (3 lignes affichées).
- **Formations** en cartes : diplôme, établissement, période.
- **Projets & publications** : type projet ou publication, référence (conférence, revue, DOI), résumé.
- Ajout, modification et suppression par carte ; enregistrement du parcours.

**Limites** : saisie manuelle toujours possible ; les PDF sans couche texte nécessitent une saisie manuelle (pas d'OCR).

---

## 3. Offre — `/job`

- Formulaire d'annonce : intitulé, entreprise, description avec compteur de caractères.
- Validation : description de 20 caractères minimum.
- Liste des offres en cartes, avec la mention « Utilisée par l'entretien » sur l'offre active.
- Actions par offre : **Aperçu** (texte dépliable), **Modifier** (édition sur place), **Utiliser** (rendre active), **Supprimer**.
- La première offre créée devient active ; si l'offre active est supprimée, la plus récente prend le relais.
- L'entretien utilise l'offre active pour cibler ses questions.

---

## 4. Historique — `/history`

- Liste des entretiens du compte en cartes : date, statut, langue, type, nombre de questions.
- Lien « Reprendre → » sur les entretiens en cours.
- Détail au clic : questions posées et réponses confirmées.
- **Rapport de pratique** pour les entretiens terminés : résumé, points forts, axes d'amélioration, réponses sans évaluation exploitable, limitations.
- Seuls les entretiens du compte connecté sont visibles.

---

## 5. Dashboard — `/dashboard`

Suivi personnel de la consommation IA, à partir des appels réellement enregistrés.

- **Période** : aujourd'hui, 7 jours, 30 jours, tout ; heure de mise à jour.
- **Indicateurs** : requêtes, tokens (entrée/sortie), coût estimé, latence moyenne, taux de succès.
- **Graphiques** : requêtes dans le temps, tokens par période (entrée/sortie), coût estimé dans le temps.
- **Requêtes récentes** : date, tâche, modèle, tokens, latence, coût, statut.
- **Par modèle** : requêtes, tokens et coût.
- Les valeurs manquantes restent vides plutôt que d'afficher un chiffre inventé ; les coûts sont des estimations selon une grille de prix datée.

---

## 6. Compte — `/account`

- Identité connectée (e-mail).
- Déconnexion.
- Suppression définitive du compte : entretiens, profil, offres, CV, fichiers et checkpoints.

---

## 7. Connexion et inscription — `/login`, `/register`

- Formulaire e-mail / mot de passe (12 caractères minimum).
- Messages d'erreur sans révéler si un compte existe.
- Limitation du nombre de tentatives par minute.
- En mode personnel local (`LOCAL_NO_AUTH=true`, développement uniquement), la connexion est ignorée.

---

## 8. Observabilité LLM — `/admin/llm`

Réservée au rôle administrateur.

- Résumé par période : appels, tokens, coût estimé, latence moyenne, échecs.
- Liste paginée des appels : tâche, modèle, tentative, tokens, latence, statut, code d'erreur.
- Aucun prompt, réponse, CV ni transcription n'est affiché ou stocké dans ces métriques.

---

## Fonctionnalités transverses

- **Authentification** : cookie HttpOnly révocable, sessions en base, contrôle de propriété sur chaque route.
- **Consentement** : avis versionné ; entretien et CV bloqués sans accord.
- **Limites** : nombre de questions, relances, durée, réponses par session, entretiens par jour, débit par minute.
- **Évaluation** : en arrière-plan, quatre niveaux qualitatifs, aucun score numérique, vocabulaire de recrutement rejeté.
- **Suppression** : entretien ou compte, avec fichiers et checkpoints.
- **Journalisation** : lignes JSON avec identifiant de requête, secrets et contenus sensibles masqués.
- **Multilingue** : français, anglais, espagnol, arabe (banques de questions de secours par langue et par type).

## Limites connues

- Espagnol et arabe non validés par un corpus ni par des locuteurs natifs.
- Matrice navigateurs partiellement renseignée (`docs/BROWSER_MATRIX.md`).
- Avis de confidentialité à faire réviser juridiquement avant tout utilisateur réel.
- Pas d'OCR pour les CV scannés.
- Limiteur de débit en mémoire, donc par processus.
