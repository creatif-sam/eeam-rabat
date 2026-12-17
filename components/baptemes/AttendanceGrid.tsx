"use client";

import { useEffect, useRef } from "react";
import { Check, Trash2, X } from "lucide-react";
import { parseLocalDate } from "@/lib/site/events";
import type { Attendee } from "./bapteme.types";
import type { PersonStats, Status } from "./attendance";

const dot = "grid h-6 w-6 place-items-center rounded-full";

function Mark({ status }: { status: Status }) {
  if (status === "present") return <span className={`${dot} bg-cyan-700 text-white`}><Check size={15} strokeWidth={3} /></span>;
  if (status === "absent") {
    return <span className={`${dot} border-2 border-red-600 text-red-600 dark:border-red-300 dark:text-red-300`}><X size={12} strokeWidth={3.5} /></span>;
  }
  return <span className={`${dot} border-2 border-dashed border-gray-400 dark:border-gray-500`} />;
}

const spoken = { present: "présent", absent: "absent" } as const;

/** The whole register: one row per person, one column per class. Classes to come stay blank. */
export default function AttendanceGrid({
  attendees,
  dates,
  today,
  selected,
  statusFor,
  stats,
  onMark,
  onRemove,
}: {
  attendees: Attendee[];
  dates: string[];
  today: string;
  selected: string | null;
  statusFor: (a: Attendee, date: string) => Status;
  stats: Map<string, PersonStats>;
  onMark: (attendeeId: string, date: string, present: boolean) => void;
  onRemove: (a: Attendee) => void;
}) {
  const box = useRef<HTMLDivElement>(null);
  const current = useRef<HTMLTableCellElement>(null);

  // Long courses: start on the selected class, not on the first one
  useEffect(() => {
    if (box.current && current.current) box.current.scrollLeft = current.current.offsetLeft - box.current.clientWidth / 2;
  }, [selected]);

  const head = "border-b-2 border-gray-900 dark:border-gray-500";
  const row = "border-b border-gray-200 dark:border-gray-800";
  const name = "sticky left-0 bg-white px-3 text-left font-semibold text-gray-900 dark:bg-gray-900 dark:text-white";
  const column = (d: string) => (d === selected ? "bg-cyan-50 dark:bg-cyan-950/60" : "");

  return (
    <div className="space-y-3">
      <div
        ref={box}
        tabIndex={0}
        role="region"
        aria-label="Registre des présences"
        className="relative overflow-x-auto rounded-xl border border-gray-200 bg-white dark:border-gray-800 dark:bg-gray-900"
      >
        <table className="w-full border-separate border-spacing-0 text-[15px]">
          <thead>
            <tr>
              <th scope="col" className={`${name} ${head} z-20 min-w-[8.5rem] py-3`}>Nom</th>
              {dates.map((d) => {
                const on = d === selected;
                const p = parseLocalDate(d);
                const tone = on ? "bg-cyan-950 text-white" : d > today ? "text-gray-500 dark:text-gray-400" : "text-gray-900 dark:text-white";
                return (
                  <th key={d} ref={on ? current : undefined} scope="col" className={`${head} min-w-[3rem] px-1 py-2 font-semibold leading-tight ${tone}`}>
                    {p.getDate()}
                    <span className="block text-sm font-normal">{p.toLocaleDateString("fr-FR", { month: "short" })}</span>
                  </th>
                );
              })}
              <th scope="col" className={`${head} px-3 text-right font-semibold text-gray-900 dark:text-white`}>Taux</th>
              <th scope="col" className={head}><span className="sr-only">Retirer</span></th>
            </tr>
          </thead>
          <tbody>
            {attendees.map((a) => {
              const rate = stats.get(a.id)?.rate ?? null;
              const low = rate !== null && rate < 70;
              return (
                <tr key={a.id}>
                  <th scope="row" className={`${name} ${row} z-10`}>{a.full_name}</th>
                  {dates.map((d) => {
                    const s = statusFor(a, d);
                    const when = parseLocalDate(d).toLocaleDateString("fr-FR", { day: "numeric", month: "long" });
                    return (
                      <td key={d} className={`${row} p-0 ${column(d)}`}>
                        {d <= today && (
                          <button
                            type="button"
                            onClick={() => onMark(a.id, d, s !== "present")}
                            aria-label={`${a.full_name}, ${when} : ${s ? spoken[s] : "à pointer"}`}
                            className="grid h-12 w-full min-w-[3rem] place-items-center hover:bg-gray-100 dark:hover:bg-gray-800"
                          >
                            <Mark status={s} />
                          </button>
                        )}
                      </td>
                    );
                  })}
                  <td className={`${row} whitespace-nowrap px-3 text-right font-bold tabular-nums ${low ? "text-red-600 dark:text-red-300" : "text-gray-900 dark:text-white"}`}>
                    {rate === null ? "–" : `${rate} %`}
                  </td>
                  <td className={`${row} pr-1`}>
                    <button
                      type="button"
                      onClick={() => onRemove(a)}
                      aria-label={`Retirer ${a.full_name}`}
                      className="grid h-11 w-11 place-items-center rounded-lg text-gray-500 hover:bg-red-50 hover:text-red-600 dark:text-gray-400 dark:hover:bg-red-900/20"
                    >
                      <Trash2 size={16} />
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
          <tfoot>
            <tr className="font-bold text-gray-900 dark:text-white">
              <th scope="row" className={`${name} z-10 py-3`}>Présents</th>
              {dates.map((d) => (
                <td key={d} className={`text-center tabular-nums ${column(d)}`}>
                  {d <= today ? attendees.filter((a) => statusFor(a, d) === "present").length : ""}
                </td>
              ))}
              <td />
              <td />
            </tr>
          </tfoot>
        </table>
      </div>
      <p className="flex flex-wrap items-center gap-x-5 gap-y-2 text-sm text-gray-600 dark:text-gray-400">
        <span className="inline-flex items-center gap-2"><Mark status="present" /> Présent</span>
        <span className="inline-flex items-center gap-2"><Mark status="absent" /> Absent</span>
        <span className="inline-flex items-center gap-2"><Mark status={null} /> À pointer</span>
        <span>Case vide : séance à venir. Touchez un rond pour le changer.</span>
      </p>
    </div>
  );
}
