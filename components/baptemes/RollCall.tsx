"use client";

import { Check, ChevronLeft, ChevronRight, Plus } from "lucide-react";
import { parseLocalDate } from "@/lib/site/events";
import type { Attendee } from "./bapteme.types";
import { markOf, type Marks, type PersonStats } from "./attendance";

const navBtn =
  "grid h-11 w-11 shrink-0 place-items-center rounded-lg border border-white/25 text-white transition-colors hover:bg-white/10 disabled:opacity-30 disabled:hover:bg-transparent";
const choice = "min-h-12 rounded-lg border px-3 text-[15px] font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-40";
const idle = "border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-900 text-gray-800 dark:text-gray-200 hover:border-cyan-500";

function dayTitle(date: string) {
  const s = parseLocalDate(date).toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long" });
  return s.charAt(0).toUpperCase() + s.slice(1);
}

const plural = (n: number, word: string) => `${word}${n > 1 ? "s" : ""}`;

/** One class: who is here, who isn't. Big targets, meant for a phone held in one hand. */
export default function RollCall({
  date,
  index,
  total,
  today,
  attendees,
  marks,
  stats,
  countedAbsent,
  onPrev,
  onNext,
  onMark,
  onMarkRest,
  onAddParticipant,
}: {
  date: string;
  index: number;
  total: number;
  today: string;
  attendees: Attendee[];
  marks: Marks;
  stats: Map<string, PersonStats>;
  /** Not marked on a past class where attendance was taken: read as absent */
  countedAbsent: Set<string>;
  onPrev?: () => void;
  onNext?: () => void;
  onMark: (attendeeId: string, present: boolean) => void;
  onMarkRest: () => void;
  onAddParticipant: () => void;
}) {
  const future = date > today;
  const values = attendees.map((a) => markOf(marks, a.id, date));
  const present = values.filter((v) => v === true).length;
  const absent = values.filter((v) => v === false).length;
  const left = attendees.length - present - absent;
  const pct = (n: number) => `${attendees.length ? (n / attendees.length) * 100 : 0}%`;

  return (
    <section aria-label="Appel" className="overflow-hidden rounded-xl border border-gray-200 bg-white dark:border-gray-800 dark:bg-gray-900">
      <div className="bg-cyan-950 p-4 text-white sm:p-5">
        <div className="flex items-center gap-2">
          <button type="button" onClick={onPrev} disabled={!onPrev} aria-label="Séance précédente" className={navBtn}>
            <ChevronLeft size={22} />
          </button>
          <div className="min-w-0 flex-1 text-center">
            <h3 className="text-xl font-bold leading-tight sm:text-2xl">{dayTitle(date)}</h3>
            <p className="mt-0.5 text-[15px] text-cyan-200">
              Séance {index + 1} sur {total}
              {date === today ? " · aujourd'hui" : future ? " · à venir" : ""}
            </p>
          </div>
          <button type="button" onClick={onNext} disabled={!onNext} aria-label="Séance suivante" className={navBtn}>
            <ChevronRight size={22} />
          </button>
        </div>
        {!future && attendees.length > 0 && (
          <>
            <div aria-hidden className="mt-4 flex h-2.5 overflow-hidden rounded-full bg-white/15">
              <div className="bg-cyan-500 transition-[width] duration-300 motion-reduce:transition-none" style={{ width: pct(present) }} />
              <div className="bg-red-300 transition-[width] duration-300 motion-reduce:transition-none" style={{ width: pct(absent) }} />
            </div>
            <p aria-live="polite" className="mt-2.5">
              <strong>{present}</strong> {plural(present, "présent")} · <strong>{absent}</strong> {plural(absent, "absent")} · <strong>{left}</strong> à pointer
            </p>
          </>
        )}
      </div>

      {attendees.length === 0 ? (
        <div className="px-5 py-10 text-center">
          <p className="font-medium text-gray-800 dark:text-gray-200">Aucun participant dans cette classe</p>
          <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">Ajoutez-les pour pouvoir faire l&apos;appel.</p>
        </div>
      ) : (
        <>
          {future && (
            <p className="border-b border-gray-200 bg-gray-50 px-4 py-3 text-sm text-gray-600 dark:border-gray-800 dark:bg-gray-800/50 dark:text-gray-400">
              Cette séance n&apos;a pas encore eu lieu. L&apos;appel s&apos;ouvrira ce jour-là.
            </p>
          )}
          <ul className="divide-y divide-gray-200 dark:divide-gray-800">
            {attendees.map((a) => {
              const v = markOf(marks, a.id, date);
              const s = stats.get(a.id);
              const warn = (s?.missedInARow ?? 0) > 1;
              let note = "Pas encore d'appel";
              if (v === undefined && countedAbsent.has(a.id)) note = "Non pointé, compté absent";
              else if (warn) note = `${s!.missedInARow} absences de suite`;
              else if (s?.counted) note = `${s.present} ${plural(s.present, "présence")} sur ${s.counted}`;
              return (
                <li key={a.id} className="flex items-center gap-2.5 px-4 py-2.5">
                  <div className="min-w-0 flex-1">
                    <p className="break-words text-[17px] font-semibold leading-snug text-gray-900 dark:text-white">{a.full_name}</p>
                    <p className={`text-sm ${warn ? "text-red-600 dark:text-red-300" : "text-gray-500 dark:text-gray-400"}`}>{note}</p>
                  </div>
                  <button
                    type="button"
                    disabled={future}
                    aria-pressed={v === true}
                    aria-label={`${a.full_name} : présent`}
                    onClick={() => onMark(a.id, true)}
                    className={`${choice} ${v === true ? "border-cyan-700 bg-cyan-700 text-white" : idle}`}
                  >
                    Présent
                  </button>
                  <button
                    type="button"
                    disabled={future}
                    aria-pressed={v === false}
                    aria-label={`${a.full_name} : absent`}
                    onClick={() => onMark(a.id, false)}
                    className={`${choice} ${v === false ? "border-red-600 bg-red-600 text-white" : idle}`}
                  >
                    Absent
                  </button>
                </li>
              );
            })}
          </ul>
        </>
      )}

      <div className="flex flex-col gap-2.5 border-t border-gray-200 p-4 dark:border-gray-800 sm:flex-row">
        {!future && left > 0 && (
          <button
            type="button"
            onClick={onMarkRest}
            className="inline-flex min-h-12 flex-1 items-center justify-center gap-2 rounded-lg bg-cyan-700 px-4 text-[15px] font-semibold text-white transition-colors hover:bg-cyan-800"
          >
            <Check size={18} /> {present + absent === 0 ? "Tous présents" : "Les autres sont présents"}
          </button>
        )}
        <button
          type="button"
          onClick={onAddParticipant}
          className={`inline-flex min-h-12 flex-1 items-center justify-center gap-2 rounded-lg border px-4 text-[15px] font-semibold transition-colors ${idle}`}
        >
          <Plus size={18} /> Participant
        </button>
      </div>
    </section>
  );
}
