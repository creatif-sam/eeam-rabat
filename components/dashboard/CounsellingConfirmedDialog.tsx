"use client"

import { useEffect, useRef, useState } from "react"
import { AlertTriangle, CheckCircle, MailCheck, X } from "lucide-react"
import WhatsAppIcon from "@/components/WhatsAppIcon"
import { confirmationMessage, whatsappUrl } from "@/lib/counselling/whatsapp"

/** "unknown" = dialog reopened later, nothing was emailed this time */
export type EmailStatus = "sent" | "failed" | "none" | "unknown"

export type ConfirmedBooking = {
  fullName: string
  phone: string
  email: string | null
  date: string
  time: string
  pastor: string | null
}

/** After confirming: says what really went out, and offers the ready-made WhatsApp message. */
export default function CounsellingConfirmedDialog({
  booking,
  email,
  onClose,
}: {
  booking: ConfirmedBooking
  email: EmailStatus
  onClose: () => void
}) {
  const [message, setMessage] = useState(() => confirmationMessage(booking))
  const send = useRef<HTMLAnchorElement>(null)

  useEffect(() => {
    send.current?.focus()
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose()
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [onClose])

  return (
    <div className="fixed inset-0 z-[60] flex items-end sm:items-center justify-center bg-black/50 backdrop-blur-sm sm:p-4" onClick={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="counselling-confirmed-title"
        onClick={(e) => e.stopPropagation()}
        className="w-full sm:max-w-md max-h-[92vh] overflow-y-auto rounded-t-2xl sm:rounded-2xl border border-gray-200 dark:border-gray-800 bg-white dark:bg-gray-900 shadow-2xl"
      >
        <div className="flex items-start justify-between gap-3 border-b border-gray-100 dark:border-gray-800 p-5">
          <div className="min-w-0">
            <h2 id="counselling-confirmed-title" className="flex items-center gap-2 text-base font-semibold text-gray-900 dark:text-white">
              <CheckCircle size={18} className="shrink-0 text-emerald-600" />
              {email === "unknown" ? "Message de confirmation" : "Entretien confirmé"}
            </h2>
            <p className="mt-0.5 break-words text-sm text-gray-500 dark:text-gray-400">{booking.fullName} · {booking.phone}</p>
          </div>
          <button type="button" onClick={onClose} aria-label="Fermer" className="shrink-0 rounded-lg p-1.5 text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-800">
            <X size={18} />
          </button>
        </div>

        <div className="space-y-4 p-5">
          {email === "sent" && (
            <p className="flex items-start gap-2 text-sm text-emerald-700 dark:text-emerald-400">
              <MailCheck size={17} className="mt-px shrink-0" />
              <span className="min-w-0 break-words">E-mail de confirmation envoyé à {booking.email}.</span>
            </p>
          )}
          {(email === "failed" || email === "none") && (
            <p className="flex items-start gap-2 rounded-lg border border-amber-200 dark:border-amber-800 bg-amber-50 dark:bg-amber-900/20 px-3 py-2.5 text-sm text-amber-800 dark:text-amber-300">
              <AlertTriangle size={17} className="mt-px shrink-0" />
              {email === "failed"
                ? "L'e-mail n'a pas pu être envoyé. Prévenez la personne sur WhatsApp."
                : "Pas d'adresse e-mail : la personne n'est pas encore prévenue. Envoyez-lui ce message."}
            </p>
          )}

          <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">
            Message WhatsApp
            <textarea
              rows={12}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              className="mt-1.5 w-full resize-y rounded-lg border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-950 px-3 py-2.5 text-sm font-normal leading-relaxed text-gray-900 dark:text-gray-100 outline-none focus:border-cyan-500 focus:ring-2 focus:ring-cyan-500/20"
            />
          </label>

          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <button type="button" onClick={onClose} className="rounded-lg px-4 py-2.5 text-sm font-medium text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-800">
              Fermer
            </button>
            <a
              ref={send}
              href={whatsappUrl(booking.phone, message)}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center justify-center gap-2 rounded-lg bg-[#227077] hover:bg-[#1b5a5f] px-4 py-2.5 text-sm font-semibold text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-500 focus-visible:ring-offset-2"
            >
              <WhatsAppIcon size={19} /> Envoyer sur WhatsApp
            </a>
          </div>
        </div>
      </div>
    </div>
  )
}
