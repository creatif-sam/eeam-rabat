/**
 * One-tap WhatsApp: opens a chat with the message already written, sent from
 * the WhatsApp of whoever is confirming. No WhatsApp API or token involved,
 * so the app never knows whether the message was actually sent.
 */
import { fmtLongDate, parseLocalDate } from "@/lib/site/events"
import { formatHour } from "@/lib/counselling/schedule"

/** Moroccan numbers as typed on the form → digits for wa.me ("06 12…", "+212 6…", "00212 6…", "612…"). */
export function whatsappNumber(phone: string) {
  let digits = phone.replace(/\D/g, "").replace(/^00/, "")
  if (digits.startsWith("2120")) digits = `212${digits.slice(4)}` // "+212 (0)6…"
  else if (digits.length === 10 && digits.startsWith("0")) digits = `212${digits.slice(1)}`
  else if (digits.length === 9 && /^[5-7]/.test(digits)) digits = `212${digits}`
  return digits
}

export function whatsappUrl(phone: string, text?: string) {
  return `https://wa.me/${whatsappNumber(phone)}${text ? `?text=${encodeURIComponent(text)}` : ""}`
}

export function confirmationMessage(b: { fullName: string; date: string; time: string; pastor: string | null }) {
  return [
    `Bonjour ${b.fullName},`,
    "",
    "Votre entretien pastoral à l'EEAM Rabat est confirmé\u00a0:",
    "",
    `Date : ${fmtLongDate(parseLocalDate(b.date))}`,
    `Heure : ${formatHour(b.time)}`,
    ...(b.pastor ? [`Pasteur : ${b.pastor}`] : []),
    "",
    "En cas d'empêchement, merci de répondre à ce message.",
  ].join("\n")
}
