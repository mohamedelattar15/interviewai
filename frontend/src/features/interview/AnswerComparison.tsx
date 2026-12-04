import styles from "./InterviewAnswerReview.module.css";

export function AnswerComparison({ original, revised, language }: {
  original: string;
  revised: string;
  language: string;
}) {
  return (
    <div className={styles.responses}>
      <div>
        <strong>Première réponse</strong>
        <p lang={language}>{original}</p>
      </div>
      <div>
        <strong>Nouvelle réponse</strong>
        <p lang={language}>{revised}</p>
      </div>
    </div>
  );
}
