import { AnswerComparison } from "./AnswerComparison";
import type { ExpressAttempt } from "./expressAttempts";
import { EXPRESS_CRITERIA } from "./expressQuestions";
import styles from "./ExpressPractice.module.css";

export function ExpressComparison({ before, after }: { before: ExpressAttempt; after: ExpressAttempt }) {
  return (
    <>
      <AnswerComparison original={before.answer} revised={after.answer} language={after.question.language} />
      <table className={styles.criteriaTable}>
        <caption>Critères cochés lors de l’auto-évaluation</caption>
        <thead><tr><th scope="col">Critère</th><th scope="col">Avant</th><th scope="col">Après</th></tr></thead>
        <tbody>
          {EXPRESS_CRITERIA[after.question.type].map(({ id, label }) => (
            <tr key={id}>
              <th scope="row">{label}</th>
              <td>{before.checked.includes(id) ? "Oui" : "—"}</td>
              <td className={after.checked.includes(id) && !before.checked.includes(id) ? styles.newCheck : undefined}>
                {after.checked.includes(id) ? "Oui" : "—"}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </>
  );
}
