"use client";

import { useState } from "react";
import { Loader2 } from "lucide-react";
import { inputCls } from "./bapteme.types";

export type NewParticipant = { full_name: string; phone: string; email: string };

const BLANK: NewParticipant = { full_name: "", phone: "", email: "" };

/** Stays open after each save, so a whole class can be entered in one go. */
export default function AddParticipant({ onAdd, onClose }: { onAdd: (p: NewParticipant) => Promise<boolean>; onClose: () => void }) {
  const [form, setForm] = useState(BLANK);
  const [saving, setSaving] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (saving || !form.full_name.trim()) return;
    setSaving(true);
    const ok = await onAdd(form);
    setSaving(false);
    if (!ok) return;
    setForm(BLANK);
    document.getElementById("participant-full_name")?.focus();
  }

  const field = (k: keyof NewParticipant, label: string, type: string) => (
    <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">
      {label}
      <input
        id={`participant-${k}`}
        type={type}
        required={k === "full_name"}
        autoFocus={k === "full_name"}
        maxLength={150}
        value={form[k]}
        onChange={(e) => setForm({ ...form, [k]: e.target.value })}
        className={`${inputCls} mt-1`}
      />
    </label>
  );

  return (
    <form onSubmit={submit} className="space-y-3 rounded-xl border border-cyan-300 bg-cyan-50 p-4 dark:border-cyan-800 dark:bg-cyan-950/50">
      <p className="font-semibold text-gray-900 dark:text-white">Nouveau participant</p>
      <div className="grid gap-3 sm:grid-cols-3">
        {field("full_name", "Nom complet", "text")}
        {field("phone", "Téléphone (facultatif)", "tel")}
        {field("email", "E-mail (facultatif)", "email")}
      </div>
      <div className="flex justify-end gap-2">
        <button type="button" onClick={onClose} className="min-h-11 rounded-lg px-4 text-sm font-medium text-gray-700 hover:bg-white dark:text-gray-300 dark:hover:bg-gray-800">
          Terminé
        </button>
        <button type="submit" disabled={saving} className="inline-flex min-h-11 items-center gap-2 rounded-lg bg-cyan-700 px-4 text-sm font-semibold text-white hover:bg-cyan-800 disabled:opacity-60">
          {saving && <Loader2 size={15} className="animate-spin" />} Ajouter
        </button>
      </div>
    </form>
  );
}
