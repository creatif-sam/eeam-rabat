"use client";

import { useEffect, useMemo, useState } from "react";
import { CalendarDays, CalendarPlus, Clock, Download, MapPin, Repeat, Sparkles } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import PublicCalendar from "@/components/public/PublicCalender";
import { downloadIcs, googleCalendarUrl } from "@/lib/site/add-to-calendar";
import {
  EVENT_COLUMNS,
  expandEvents,
  fmtTime,
  fmtTimeRange,
  sameDay,
  toDateStr,
  type DbEvent,
  type Occurrence,
} from "@/lib/site/events";

const DEFAULT_COLOR = "bg-cyan-600";
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

function startOfDay(d: Date) {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate());
}

/** Big date block on the brand gradient. */
function DateBlock({ date }: { date: Date }) {
  return (
    <div className="flex w-20 sm:w-24 shrink-0 flex-col items-center justify-center rounded-[10px] bg-gradient-to-br from-[#b72736] via-[#7a1a24] to-[#227077] py-4 text-white shadow-md">
      <span className="text-[11px] font-semibold uppercase tracking-[0.15em] text-white/75">
        {date.toLocaleDateString("fr-FR", { weekday: "short" }).replace(".", "")}
      </span>
      <span className="text-4xl sm:text-5xl font-semibold leading-none tabular-nums">{date.getDate()}</span>
      <span className="mt-1 text-xs font-medium uppercase tracking-wide text-white/85">
        {date.toLocaleDateString("fr-FR", { month: "short" }).replace(".", "")}
      </span>
    </div>
  );
}

function SpotlightCard({ ev, today }: { ev: Occurrence; today: Date }) {
  const daysAway = Math.round((ev.date.getTime() - today.getTime()) / 86_400_000);
  const when = daysAway === 0 ? "Aujourd'hui" : daysAway === 1 ? "Demain" : `Dans ${daysAway} jours`;
  return (
    <article className="group flex gap-4 sm:gap-5 rounded-[14px] border border-gray-100 dark:border-gray-800 bg-white dark:bg-gray-900 p-4 sm:p-5 shadow-sm hover:shadow-xl transition-shadow">
      <DateBlock date={ev.date} />
      <div className="min-w-0 flex-1">
        <p className="text-xs font-bold uppercase tracking-[0.14em] text-[#b72736] dark:text-[#de6370]">{when}</p>
        <h3 className="mt-1 text-lg sm:text-xl font-semibold leading-snug text-gray-900 dark:text-white">{ev.title}</h3>
        <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-sm text-gray-600 dark:text-gray-400">
          <span className="inline-flex items-center gap-1.5"><Clock size={14} className="text-[#227077] dark:text-[#68cbd4]" /> {fmtTimeRange(ev)}</span>
          {ev.location && <span className="inline-flex items-center gap-1.5"><MapPin size={14} className="text-[#227077] dark:text-[#68cbd4]" /> {ev.location}</span>}
        </div>
        {ev.description && <p className="mt-2 text-sm leading-relaxed text-gray-500 dark:text-gray-400 line-clamp-2">{ev.description}</p>}
        <div className="mt-3.5 flex flex-wrap gap-2">
          <a
            href={googleCalendarUrl(ev)}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 rounded-[7px] bg-[#227077] hover:bg-[#1b5a5f] px-3 py-1.5 text-xs font-semibold text-white transition-colors"
          >
            <CalendarPlus size={14} /> Google Agenda
          </a>
          <button
            type="button"
            onClick={() => downloadIcs(ev)}
            className="inline-flex items-center gap-1.5 rounded-[7px] border border-gray-200 dark:border-gray-700 px-3 py-1.5 text-xs font-semibold text-gray-700 dark:text-gray-200 hover:border-[#4ec2cd] transition-colors"
          >
            <Download size={14} /> Agenda du téléphone (.ics)
          </button>
        </div>
      </div>
    </article>
  );
}

function SpotlightSkeleton() {
  return (
    <div className="grid gap-4 lg:grid-cols-3" aria-hidden>
      {[0, 1, 2].map((i) => (
        <div key={i} className="flex gap-4 rounded-[14px] border border-gray-100 dark:border-gray-800 bg-white dark:bg-gray-900 p-4">
          <div className="h-28 w-20 animate-pulse rounded-[10px] bg-gray-200 dark:bg-gray-800" />
          <div className="flex-1 space-y-2 pt-1">
            <div className="h-3 w-1/3 animate-pulse rounded bg-gray-200 dark:bg-gray-800" />
            <div className="h-5 w-3/4 animate-pulse rounded bg-gray-200 dark:bg-gray-800" />
            <div className="h-3 w-1/2 animate-pulse rounded bg-gray-200 dark:bg-gray-800" />
          </div>
        </div>
      ))}
    </div>
  );
}

export default function EventsShowcase() {
  const [events, setEvents] = useState<DbEvent[] | null>(null);

  useEffect(() => {
    const supabase = createClient();
    const from = new Date();
    from.setDate(1);
    supabase
      .from("events")
      .select(EVENT_COLUMNS)
      .or(`event_date.gte.${toDateStr(from)},is_recurring.eq.true`)
      .then(({ data }) => setEvents((data ?? []) as DbEvent[]));
  }, []);

  const view = useMemo(() => {
    if (!events) return null;
    const today = startOfDay(new Date());
    const monthStart = new Date(today.getFullYear(), today.getMonth(), 1);
    const monthEnd = new Date(today.getFullYear(), today.getMonth() + 1, 0);
    const dow = (today.getDay() + 6) % 7; // Monday = 0
    const monday = new Date(today.getFullYear(), today.getMonth(), today.getDate() - dow);
    const sunday = new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() + 6);
    const horizon = new Date(today.getFullYear(), today.getMonth(), today.getDate() + 120);

    const upcoming = expandEvents(events, today, horizon);
    // Spotlight: one-off events first (special occasions), then anything upcoming
    const special = upcoming.filter((o) => !o.is_recurring);
    const seen = new Set<string>();
    const spotlight = [...special, ...upcoming].filter((o) => (seen.has(o.key) ? false : (seen.add(o.key), true))).slice(0, 3);

    const week = expandEvents(events, monday, sunday);
    const days = Array.from({ length: 7 }, (_, i) => {
      const d = new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() + i);
      return { date: d, items: week.filter((o) => sameDay(o.date, d)) };
    });

    return {
      today,
      spotlight,
      days,
      monthCount: expandEvents(events, monthStart, monthEnd).length,
      weekCount: week.filter((o) => o.date >= today).length,
      recurringCount: events.filter((e) => e.is_recurring).length,
      monthLabel: cap(today.toLocaleDateString("fr-FR", { month: "long" })),
    };
  }, [events]);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-14 sm:space-y-20">
      {/* Header band */}
      <section className="relative overflow-hidden rounded-[22px] sm:rounded-[28px] bg-[#0d2d30] px-6 py-12 sm:px-12 sm:py-16 text-white">
        <div aria-hidden className="absolute inset-0 bg-gradient-to-r from-[#370c10] via-[#5c141b]/80 to-[#0d2d30]" />
        <div aria-hidden className="absolute -right-20 -bottom-28 h-80 w-80 rounded-full bg-[#4ec2cd]/25 blur-3xl" />
        <div aria-hidden className="absolute -left-16 -top-20 h-64 w-64 rounded-full bg-[#b72736]/30 blur-3xl" />
        <div className="relative flex flex-col lg:flex-row lg:items-end lg:justify-between gap-8">
          <div className="max-w-2xl">
            <p className="inline-flex items-center gap-2 rounded-[7px] border border-white/25 bg-white/10 px-3 py-1.5 text-xs sm:text-sm font-semibold backdrop-blur-sm">
              <span className="h-2 w-2 rounded-full bg-[#de6370]" /> Agenda de la paroisse
            </p>
            <h1 className="mt-5 text-4xl sm:text-5xl font-medium tracking-tight">Événements</h1>
            <p className="mt-4 text-lg text-white/80">
              Cultes, cellules, réunions et grands rendez-vous de l&apos;EEAM Rabat. Ajoutez-les à votre agenda en un geste.
            </p>
          </div>
          <dl className="grid grid-cols-3 gap-3 sm:gap-4 lg:w-[420px]">
            {[
              { label: view ? view.monthLabel : "Ce mois-ci", value: view?.monthCount },
              { label: "Cette semaine", value: view?.weekCount },
              { label: "Rendez-vous réguliers", value: view?.recurringCount },
            ].map((s) => (
              <div key={s.label} className="rounded-[12px] border border-white/15 bg-white/10 px-3 py-3 sm:px-4 backdrop-blur-md">
                <dt className="text-[11px] sm:text-xs text-white/70 leading-tight">{s.label}</dt>
                <dd className="mt-1 text-2xl sm:text-3xl font-medium text-[#90d9e0] tabular-nums">{s.value ?? "–"}</dd>
              </div>
            ))}
          </dl>
        </div>
      </section>

      {/* Spotlight */}
      <section aria-labelledby="a-ne-pas-manquer">
        <div className="mb-6 flex items-end justify-between gap-4">
          <div>
            <p className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-[0.18em] text-[#b72736] dark:text-[#de6370]">
              <Sparkles size={14} /> Prochainement
            </p>
            <h2 id="a-ne-pas-manquer" className="mt-2 text-2xl sm:text-3xl font-semibold tracking-tight text-gray-900 dark:text-white">
              À ne pas manquer
            </h2>
          </div>
          <a href="#calendrier" className="hidden sm:inline-flex items-center gap-1.5 text-sm font-semibold text-[#227077] dark:text-[#68cbd4] hover:underline">
            <CalendarDays size={16} /> Tout le calendrier
          </a>
        </div>
        {!view ? (
          <SpotlightSkeleton />
        ) : view.spotlight.length ? (
          <div className="grid gap-4 lg:grid-cols-3">
            {view.spotlight.map((ev) => <SpotlightCard key={ev.key} ev={ev} today={view.today} />)}
          </div>
        ) : (
          <p className="rounded-[12px] border border-dashed border-gray-300 dark:border-gray-700 px-6 py-10 text-center text-gray-500 dark:text-gray-400">
            Aucun événement programmé pour le moment.
          </p>
        )}
      </section>

      {/* This week */}
      {view && (
        <section aria-labelledby="cette-semaine">
          <div className="mb-6">
            <p className="text-xs font-bold uppercase tracking-[0.18em] text-[#227077] dark:text-[#68cbd4]">
              Du {view.days[0].date.getDate()} au{" "}
              {view.days[6].date.toLocaleDateString("fr-FR", { day: "numeric", month: "long" })}
            </p>
            <h2 id="cette-semaine" className="mt-2 text-2xl sm:text-3xl font-semibold tracking-tight text-gray-900 dark:text-white">
              Cette semaine
            </h2>
          </div>
          <div className="-mx-4 px-4 sm:mx-0 sm:px-0 overflow-x-auto">
            <ol className="grid min-w-[720px] grid-cols-7 gap-2 sm:gap-3">
              {view.days.map(({ date, items }) => {
                const isToday = sameDay(date, view.today);
                const past = date < view.today;
                return (
                  <li
                    key={date.toISOString()}
                    className={`flex min-h-[170px] flex-col rounded-[12px] border p-2.5 sm:p-3 transition-colors ${
                      isToday
                        ? "border-[#4ec2cd] bg-[#edfbfd] dark:bg-[#0d2d30]/60 dark:border-[#28868f]"
                        : "border-gray-100 dark:border-gray-800 bg-white dark:bg-gray-900"
                    } ${past ? "opacity-55" : ""}`}
                  >
                    <div className="mb-2 flex items-baseline justify-between">
                      <span className="text-[11px] font-semibold uppercase tracking-wide text-gray-500 dark:text-gray-400">
                        {date.toLocaleDateString("fr-FR", { weekday: "short" }).replace(".", "")}
                      </span>
                      <span
                        className={`grid h-7 w-7 place-items-center rounded-full text-sm font-semibold tabular-nums ${
                          isToday ? "bg-[#227077] text-white" : "text-gray-800 dark:text-gray-200"
                        }`}
                      >
                        {date.getDate()}
                      </span>
                    </div>
                    <ul className="space-y-1.5">
                      {items.map((o) => (
                        <li key={o.key} className="rounded-[7px] bg-gray-50 dark:bg-gray-800/70 px-2 py-1.5">
                          <p className="flex items-center gap-1.5 text-[11px] font-semibold text-gray-500 dark:text-gray-400">
                            <span className={`h-1.5 w-1.5 shrink-0 rounded-full ${o.color || DEFAULT_COLOR}`} />
                            {o.start_time ? fmtTime(o.start_time) : "Journée"}
                            {o.is_recurring && <Repeat size={10} className="opacity-70" aria-label="Récurrent" />}
                          </p>
                          <p className="mt-0.5 text-xs font-medium leading-snug text-gray-800 dark:text-gray-100 line-clamp-2">{o.title}</p>
                        </li>
                      ))}
                      {!items.length && <li className="pt-6 text-center text-[11px] text-gray-300 dark:text-gray-600">—</li>}
                    </ul>
                  </li>
                );
              })}
            </ol>
          </div>
        </section>
      )}

      {/* Full calendar */}
      <section id="calendrier" aria-labelledby="calendrier-titre" className="scroll-mt-6">
        <div className="mb-6">
          <p className="text-xs font-bold uppercase tracking-[0.18em] text-[#b72736] dark:text-[#de6370]">Mois par mois</p>
          <h2 id="calendrier-titre" className="mt-2 text-2xl sm:text-3xl font-semibold tracking-tight text-gray-900 dark:text-white">
            Le calendrier
          </h2>
        </div>
        <div className="rounded-[16px] overflow-hidden bg-white dark:bg-gray-900 shadow-sm border border-gray-100 dark:border-gray-800">
          <PublicCalendar />
        </div>
      </section>
    </div>
  );
}
