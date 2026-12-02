import type { ReactNode } from "react";

export function InlineMessage({
  children,
  tone = "info",
}: {
  children: ReactNode;
  tone?: "info" | "error" | "success";
}) {
  const className = { info: "muted", error: "notice", success: "success-note" }[tone];
  return <p className={className} role={tone === "error" ? "alert" : "status"}>{children}</p>;
}

export function PageState({
  title,
  description,
  children,
}: {
  title: string;
  description: string;
  children?: ReactNode;
}) {
  return (
    <div className="container narrow compact">
      <section className="card page-state" aria-labelledby="page-state-title">
        <h1 id="page-state-title">{title}</h1>
        <p className="intro">{description}</p>
        {children && <div className="row">{children}</div>}
      </section>
    </div>
  );
}
