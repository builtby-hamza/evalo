import { quality, type Quality } from "@/lib/chess/review";

const shapes: Partial<Record<Quality, string>> = {
  Good: "m2.5 12 3-3 4 4 9-9 3 3-12 12z",
  Excellent: "M2 10h4v11H2z M8 10l4-5 1-4c2 0 3.5 1.5 3 4l-.7 3.5H20c1.6 0 2.5 1.4 2 3l-2 7.6a2.5 2.5 0 0 1-2.4 1.9H12l-4-1z",
  Best: "m12 1.5 3.2 6.6 7.3 1.1-5.3 5.1 1.3 7.3-6.5-3.4-6.5 3.4 1.3-7.3-5.3-5.1 7.3-1.1z",
  Book: "M1 4q5-2 10 1.5V21q-5-3.6-10-2z M23 4q-5-2-10 1.5V21q5-3.6 10-2z",
  Miss: "m5 2 7 7 7-7 3 3-7 7 7 7-3 3-7-7-7 7-3-3 7-7-7-7z",
};

export function QualityBadge({ category, className = "", decorative = false }: {
  category: Quality;
  className?: string;
  decorative?: boolean;
}) {
  const path = shapes[category];
  return (
    <span
      className={`quality-badge ${className}`}
      data-quality={category}
      style={{ backgroundColor: quality[category].color }}
      title={category}
      aria-hidden={decorative || undefined}
      role={decorative ? undefined : "img"}
      aria-label={decorative ? undefined : category}
    >
      {path ? (
        <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
          <path d={path} />
        </svg>
      ) : quality[category].symbol}
    </span>
  );
}
