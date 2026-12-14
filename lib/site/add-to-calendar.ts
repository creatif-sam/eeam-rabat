/** "Add to my calendar": Google Calendar link and .ics download for one event occurrence. Browser only for downloadIcs. */
import { toDateStr, type Occurrence } from "@/lib/site/events";

function compactDateTime(dateStr: string, time: string | null) {
  const hhmm = (time ?? "00:00").slice(0, 5).replace(":", "");
  return `${dateStr.replace(/-/g, "")}T${hhmm}00`;
}

function endDateTime(ev: Occurrence) {
  if (ev.end_time) return compactDateTime(ev.dateStr, ev.end_time);
  // Default to one hour when no end time is set
  const [h, m] = (ev.start_time ?? "00:00").split(":").map(Number);
  const end = new Date(ev.date.getFullYear(), ev.date.getMonth(), ev.date.getDate(), h + 1, m || 0);
  return compactDateTime(toDateStr(end), `${end.getHours()}:${String(end.getMinutes()).padStart(2, "0")}`.padStart(5, "0"));
}

export function googleCalendarUrl(ev: Occurrence) {
  const params = new URLSearchParams({
    action: "TEMPLATE",
    text: ev.title,
    dates: `${compactDateTime(ev.dateStr, ev.start_time)}/${endDateTime(ev)}`,
    // Interpret the times above as Morocco local time
    ctz: "Africa/Casablanca",
    details: ev.description ?? "",
    location: ev.location ?? "",
  });
  return `https://calendar.google.com/calendar/render?${params.toString()}`;
}

function icsEscape(s: string) {
  return s.replace(/\\/g, "\\\\").replace(/\n/g, "\\n").replace(/,/g, "\\,").replace(/;/g, "\\;");
}

export function downloadIcs(ev: Occurrence) {
  const now = new Date().toISOString().replace(/[-:]/g, "").split(".")[0] + "Z";
  const ics = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//EEAM Rabat//Calendrier//FR",
    "BEGIN:VEVENT",
    `UID:${ev.key}@eeam-rabat`,
    `DTSTAMP:${now}`,
    `DTSTART;TZID=Africa/Casablanca:${compactDateTime(ev.dateStr, ev.start_time)}`,
    `DTEND;TZID=Africa/Casablanca:${endDateTime(ev)}`,
    `SUMMARY:${icsEscape(ev.title)}`,
    ev.description ? `DESCRIPTION:${icsEscape(ev.description)}` : "",
    ev.location ? `LOCATION:${icsEscape(ev.location)}` : "",
    "END:VEVENT",
    "END:VCALENDAR",
  ]
    .filter(Boolean)
    .join("\r\n");

  const url = URL.createObjectURL(new Blob([ics], { type: "text/calendar;charset=utf-8" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = `${ev.title.replace(/[^\w\-]+/g, "_").slice(0, 60) || "evenement"}.ics`;
  a.click();
  URL.revokeObjectURL(url);
}
