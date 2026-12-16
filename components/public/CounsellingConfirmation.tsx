"use client";

import { useEffect, useRef } from "react";
import Link from "next/link";
import { CalendarPlus, Check, Clock, Download, MapPin, UserRound } from "lucide-react";
import WhatsAppIcon from "@/components/WhatsAppIcon";
import { downloadIcs, googleCalendarUrl } from "@/lib/site/add-to-calendar";
import { fmtLongDate, parseLocalDate, type Occurrence } from "@/lib/site/events";
import { SLOT_MINUTES, formatHour } from "@/lib/counselling/schedule";

/** Same number as the floating WhatsApp button. */
const CHURCH_WHATSAPP = "212707507100";
const PLACE = "EEAM Rabat";

export type CounsellingReceipt = {
  fullName: string;
  phone: string;
  email: string;
  date: string; // YYYY-MM-DD
  time: string; // HH:MM
  /** null when the visitor chose "Indifférent" */
  pastor: string | null;
};

function addMinutes(time: string, minutes: number) {
  const [h, m] = time.split(":").map(Number);
  const total = h * 60 + m + minutes;
  return `${String(Math.floor(total / 60)).padStart(2, "0")}:${String(total % 60).padStart(2, "0")}`;
}

/** The appointment as a calendar entry. The visitor's reason is never included. */
function toCalendarEvent(r: CounsellingReceipt): Occurrence {
  return {
    id: "entretien",
    key: `entretien-${r.date}-${r.time.replace(":", "")}`,
    title: "Entretien pastoral (à confirmer)",
    description: "Demande envoyée à l'EEAM Rabat. Le rendez-vous est définitif après confirmation.",
    event_date: r.date,
    dateStr: r.date,
    date: parseLocalDate(r.date),
    start_time: r.time,
    end_time: addMinutes(r.time, SLOT_MINUTES),
    location: PLACE,
    color: null,
    is_recurring: false,
    recurring_type: null,
    recurring_end_date: null,
  };
}

/** Shown once a counselling request has been saved: what was booked, its status, and what to do next. */
export default function CounsellingConfirmation({ receipt }: { receipt: CounsellingReceipt }) {
  const heading = useRef<HTMLHeadingElement>(null);
  const event = toCalendarEvent(receipt);
  const day = fmtLongDate(event.date);
  const hour = formatHour(receipt.time);

  // The form was long: bring the result into view, and announce it to screen readers
  useEffect(() => {
    heading.current?.focus({ preventScroll: true });
    heading.current?.scrollIntoView({ behavior: "smooth", block: "center" });
  }, []);

  const changeMessage =
    `Bonjour, j'ai demandé un entretien pastoral le ${day.toLowerCase()} à ${hour}, au nom de ${receipt.fullName}. ` +
    "Je souhaite modifier ou annuler ce rendez-vous.";

  const button =
    "inline-flex w-full items-center justify-center gap-2 rounded-[8px] px-4 py-3 text-sm font-semibold transition-colors " +
    "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-500 focus-visible:ring-offset-2 dark:focus-visible:ring-offset-gray-900";
  const outline = "border border-gray-300 dark:border-gray-700 text-gray-700 dark:text-gray-200 hover:bg-gray-50 dark:hover:bg-gray-800";

  return (
    <div className="space-y-6">
      <div className="flex items-start gap-3.5">
        <span className="mt-0.5 grid h-10 w-10 shrink-0 place-items-center rounded-full bg-emerald-600 text-white">
          <Check size={22} strokeWidth={3} />
        </span>
        <div className="min-w-0">
          <h2 ref={heading} tabIndex={-1} className="text-xl sm:text-2xl font-semibold text-gray-900 dark:text-white outline-none">
            Demande bien reçue
          </h2>
          <p className="mt-1 text-gray-600 dark:text-gray-400 break-words">Merci, {receipt.fullName}.</p>
        </div>
      </div>

      <div className="rounded-[12px] border border-gray-200 dark:border-gray-700 overflow-hidden">
        <div className="bg-[#0d2d30] px-5 py-5 text-white">
          <p className="text-lg sm:text-xl font-semibold">{day}</p>
          <p className="mt-0.5 text-3xl sm:text-4xl font-semibold tabular-nums text-[#90d9e0]">{hour}</p>
        </div>
        <dl className="space-y-3 px-5 py-4 text-[15px] text-gray-800 dark:text-gray-200">
          <div className="flex items-center gap-3">
            <UserRound size={17} className="shrink-0 text-gray-400" aria-hidden />
            <dt className="sr-only">Pasteur</dt>
            <dd>{receipt.pastor ?? "Le pasteur disponible ce jour-là"}</dd>
          </div>
          <div className="flex items-center gap-3">
            <MapPin size={17} className="shrink-0 text-gray-400" aria-hidden />
            <dt className="sr-only">Lieu</dt>
            <dd>{PLACE}</dd>
          </div>
        </dl>
        <div className="flex items-start gap-3 border-t border-amber-200 dark:border-amber-900 bg-amber-50 dark:bg-amber-900/20 px-5 py-4 text-amber-900 dark:text-amber-200">
          <Clock size={17} className="mt-0.5 shrink-0" aria-hidden />
          <div className="min-w-0 text-sm">
            <p className="font-semibold">En attente de confirmation</p>
            <p className="mt-0.5 break-words">
              Nous vous contacterons au <span className="whitespace-nowrap">{receipt.phone}</span>
              {receipt.email ? ` ou à ${receipt.email}` : ""}. Le rendez-vous est définitif après notre confirmation.
            </p>
          </div>
        </div>
      </div>

      <div className="grid gap-2.5 sm:grid-cols-2">
        <a
          href={googleCalendarUrl(event)}
          target="_blank"
          rel="noopener noreferrer"
          className={`${button} bg-[#227077] text-white hover:bg-[#1b5a5f]`}
        >
          <CalendarPlus size={17} /> Ajouter à Google Agenda
        </a>
        <button type="button" onClick={() => downloadIcs(event)} className={`${button} ${outline}`}>
          <Download size={17} /> Ajouter à mon téléphone
        </button>
        <a
          href={`https://wa.me/${CHURCH_WHATSAPP}?text=${encodeURIComponent(changeMessage)}`}
          target="_blank"
          rel="noopener noreferrer"
          className={`${button} ${outline} sm:col-span-2`}
        >
          <WhatsAppIcon size={19} className="text-[#25D366]" /> Modifier ou annuler par WhatsApp
        </a>
      </div>

      <p className="text-center">
        <Link href="/" className="text-sm font-medium text-gray-500 dark:text-gray-400 underline underline-offset-4 hover:text-gray-800 dark:hover:text-gray-200">
          Retour à l&apos;accueil
        </Link>
      </p>
    </div>
  );
}
