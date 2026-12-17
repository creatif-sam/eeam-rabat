"use client";

import { parseLocalDate } from "@/lib/site/events";

export type SessionSummary = { date: string; present: number; counted: number; taken: boolean };

/** Every class of the course with its attendance; tap one to open it. */
export default function SessionsAside({
  sessions,
  selected,
  today,
  onSelect,
}: {
  sessions: SessionSummary[];
  selected: string | null;
  today: string;
  onSelect: (date: string) => void;
}) {
  return (
    <ul>
      {sessions.map((s) => {
        const active = s.date === selected;
        const missing = !s.taken && s.date < today;
        const label = s.taken ? `${s.present} / ${s.counted}` : s.date > today ? "à venir" : missing ? "appel non fait" : "aujourd'hui";
        const tone = active
          ? "bg-cyan-950 text-white"
          : `hover:bg-gray-100 dark:hover:bg-gray-800 ${s.date > today ? "text-gray-500 dark:text-gray-400" : "text-gray-900 dark:text-gray-100"}`;
        return (
          <li key={s.date}>
            <button
              type="button"
              onClick={() => onSelect(s.date)}
              aria-current={active ? "date" : undefined}
              className={`flex min-h-11 w-full items-center gap-3 rounded-lg px-3 text-left text-[15px] transition-colors ${tone}`}
            >
              <span className="w-[4.5rem] shrink-0 font-semibold">
                {parseLocalDate(s.date).toLocaleDateString("fr-FR", { day: "numeric", month: "short" })}
              </span>
              <span aria-hidden className={`h-2 flex-1 overflow-hidden rounded-full ${active ? "bg-white/20" : "bg-gray-200 dark:bg-gray-700"}`}>
                <span
                  className={`block h-full ${active ? "bg-cyan-500" : "bg-cyan-700 dark:bg-cyan-500"}`}
                  style={{ width: `${s.taken && s.counted ? (s.present / s.counted) * 100 : 0}%` }}
                />
              </span>
              <span className={`shrink-0 text-right tabular-nums ${missing && !active ? "text-red-600 dark:text-red-300" : ""}`}>{label}</span>
            </button>
          </li>
        );
      })}
    </ul>
  );
}
