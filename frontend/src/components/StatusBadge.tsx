import type { Congestion } from "../api";

const labels: Record<Congestion, string> = {
  livre: "Livre",
  moderado: "Atenção · moderado",
  intenso: "Urgente · intenso",
};

export function StatusBadge({ level }: { level: Congestion }) {
  return (
    <span className={`status-badge status-badge--${level}`} data-level={level}>
      {labels[level]}
    </span>
  );
}
