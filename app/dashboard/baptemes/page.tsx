"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ArrowLeft, Loader2, Pencil, Plus, Table2 } from "lucide-react";
import { toast } from "sonner";
import { createClient } from "@/lib/supabase/client";
import { parseLocalDate, toDateStr } from "@/lib/site/events";
import type { Attendee, Baptism, ParcoursType, PresenceRecord } from "@/components/baptemes/bapteme.types";
import { isArchived } from "@/components/baptemes/bapteme.types";
import { defaultSession, indexMarks, markOf, sessionDatesOf, statsOf, statusOf, takenDates } from "@/components/baptemes/attendance";
import RollCall from "@/components/baptemes/RollCall";
import SessionsAside from "@/components/baptemes/SessionsAside";
import AttendanceGrid from "@/components/baptemes/AttendanceGrid";
import AddParticipant, { type NewParticipant } from "@/components/baptemes/AddParticipant";
import CreateSessionModal, { type CreateForm } from "@/components/baptemes/CreateSessionModal";
import EditSessionModal, { type EditForm } from "@/components/baptemes/EditSessionModal";

const PARCOURS: { id: ParcoursType; label: string }[] = [
  { id: "bapteme", label: "Baptême" },
  { id: "affermissement", label: "Affermissement" },
];

const OUTLINE =
  "inline-flex min-h-11 items-center justify-center gap-2 rounded-lg border border-gray-300 bg-white px-4 text-[15px] font-semibold text-gray-800 transition-colors hover:border-cyan-500 dark:border-gray-600 dark:bg-gray-900 dark:text-gray-200";

const blankForm = (parcours_type: ParcoursType): CreateForm => ({
  title: "",
  description: "",
  coordinator: "",
  address: "",
  parcours_type,
  date_debut: "",
  date_fin: "",
});

const longDate = (d: string) =>
  parseLocalDate(d.slice(0, 10)).toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric" });

function datesProblem(start?: string | null, end?: string | null) {
  if (!start || !end) return "Renseignez la date de début et la date de fin.";
  return end.slice(0, 10) < start.slice(0, 10) ? "La date de fin doit être après la date de début." : null;
}

/** Classes of one course: in progress (meeting today first, then the most recent), then archives. */
function sortClasses(list: Baptism[], parcours: ParcoursType, today: string) {
  const mine = list.filter((c) => c.parcours_type === parcours);
  const meetsToday = (c: Baptism) => Number(sessionDatesOf(c.date_debut, c.date_fin).includes(today));
  const recent = (a: Baptism, b: Baptism) => (b.date_debut ?? "").localeCompare(a.date_debut ?? "");
  return {
    active: mine.filter((c) => !isArchived(c)).sort((a, b) => meetsToday(b) - meetsToday(a) || recent(a, b)),
    archived: mine.filter(isArchived).sort(recent),
  };
}

export default function BaptemesTab() {
  const [supabase] = useState(createClient);
  const today = toDateStr(new Date());

  const [classes, setClasses] = useState<Baptism[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [parcours, setParcours] = useState<ParcoursType>("bapteme");
  const [classId, setClassId] = useState<string | null>(null);

  const [attendees, setAttendees] = useState<Attendee[]>([]);
  const [records, setRecords] = useState<PresenceRecord[]>([]);
  const [loadingClass, setLoadingClass] = useState(false);
  const [session, setSession] = useState<string | null>(null);
  const [view, setView] = useState<"appel" | "grille">("appel");
  const [adding, setAdding] = useState(false);

  const [createForm, setCreateForm] = useState<CreateForm | null>(null);
  const [editForm, setEditForm] = useState<EditForm | null>(null);
  const [saving, setSaving] = useState(false);

  const groups = useMemo(() => sortClasses(classes, parcours, today), [classes, parcours, today]);
  const all = [...groups.active, ...groups.archived];
  const current = all.find((c) => c.id === classId) ?? all[0] ?? null;
  const currentId = current?.id ?? null;
  const dates = useMemo(() => sessionDatesOf(current?.date_debut, current?.date_fin), [current?.date_debut, current?.date_fin]);

  // ── Loading ───────────────────────────────────────────────────────────────
  const loadClasses = useCallback(async () => {
    const { data, error } = await supabase.from("baptisms").select("*").order("date_demande", { ascending: false });
    setLoadError(!!error);
    if (!error) setClasses((data ?? []) as Baptism[]);
    setLoading(false);
  }, [supabase]);

  useEffect(() => {
    void loadClasses();
  }, [loadClasses]);

  // A slow answer for a class the user has already left must not overwrite the new one
  const wanted = useRef<string | null>(null);
  const loadClass = useCallback(
    async (id: string) => {
      wanted.current = id;
      const [people, presence] = await Promise.all([
        supabase
          .from("baptism_attendees")
          .select("id, baptism_id, full_name, phone, email, note, created_at")
          .eq("baptism_id", id)
          .order("full_name"),
        supabase
          .from("baptism_presence_records")
          .select("id, baptism_id, attendee_id, session_date, present")
          .eq("baptism_id", id),
      ]);
      if (wanted.current !== id) return;
      if (people.error || presence.error) toast.error("Impossible de charger cette classe. Rechargez la page.");
      setAttendees((people.data ?? []) as Attendee[]);
      setRecords((presence.data ?? []) as PresenceRecord[]);
      setLoadingClass(false);
    },
    [supabase]
  );

  useEffect(() => {
    setAttendees([]);
    setRecords([]);
    setAdding(false);
    if (!currentId) return;
    setLoadingClass(true);
    void loadClass(currentId);
  }, [currentId, loadClass]);

  useEffect(() => {
    setSession(defaultSession(dates, today));
  }, [currentId, dates, today]);

  // ── Attendance ────────────────────────────────────────────────────────────
  const marks = useMemo(() => indexMarks(records, dates), [records, dates]);
  const taken = useMemo(() => takenDates(marks), [marks]);
  const statusFor = useCallback((a: Attendee, d: string) => statusOf(a, d, marks, taken, today), [marks, taken, today]);
  const stats = useMemo(
    () => new Map(attendees.map((a) => [a.id, statsOf(dates.map((d) => statusFor(a, d)))])),
    [attendees, dates, statusFor]
  );
  const summaries = useMemo(
    () =>
      dates.map((date) => {
        const statuses = attendees.map((a) => statusFor(a, date));
        return {
          date,
          taken: taken.has(date),
          present: statuses.filter((s) => s === "present").length,
          counted: date === today ? attendees.length : statuses.filter((s) => s !== null).length,
        };
      }),
    [dates, attendees, statusFor, taken, today]
  );

  /** Shown at once and saved behind; put back if the save fails. */
  async function mark(ids: string[], date: string, present: boolean) {
    if (!currentId || !ids.length) return;
    const baptism_id = currentId;
    const touched = (r: PresenceRecord) => r.session_date.slice(0, 10) === date && ids.includes(r.attendee_id);
    const before = records.filter(touched);
    const rows = ids.map((attendee_id) => ({ baptism_id, attendee_id, session_date: date, present }));
    setRecords((prev) => [...prev.filter((r) => !touched(r)), ...rows.map((r) => ({ ...r, id: `${r.attendee_id}-${date}` }))]);
    const { error } = await supabase
      .from("baptism_presence_records")
      .upsert(rows, { onConflict: "baptism_id,attendee_id,session_date" });
    if (!error) return;
    console.error("[baptemes] presence:", error.message);
    if (wanted.current === baptism_id) setRecords((prev) => [...prev.filter((r) => !touched(r)), ...before]);
    toast.error("La présence n'a pas été enregistrée. Réessayez.");
  }

  function markRest() {
    if (!session) return;
    const date = session;
    const rest = attendees.filter((a) => markOf(marks, a.id, date) === undefined).map((a) => a.id);
    if (date === today) return void mark(rest, date, true);
    // On a past class, "not marked" may have meant absent: ask first
    toast(`Marquer ${rest.length} ${rest.length > 1 ? "personnes présentes" : "personne présente"} le ${longDate(date)} ?`, {
      action: { label: "Confirmer", onClick: () => void mark(rest, date, true) },
      cancel: { label: "Annuler", onClick: () => {} },
    });
  }

  // ── Participants ──────────────────────────────────────────────────────────
  async function addParticipant(p: NewParticipant) {
    if (!currentId) return false;
    const name = p.full_name.trim();
    const { error } = await supabase
      .from("baptism_attendees")
      .insert({ baptism_id: currentId, full_name: name, phone: p.phone.trim() || null, email: p.email.trim() || null });
    if (error) {
      console.error("[baptemes] add:", error.message);
      toast.error("Le participant n'a pas été ajouté. Réessayez.");
      return false;
    }
    toast.success(`${name} : ajouté à la classe.`);
    await loadClass(currentId);
    return true;
  }

  function removeParticipant(a: Attendee) {
    const remove = async () => {
      const { error } = await supabase.from("baptism_attendees").delete().eq("id", a.id);
      if (error) return void toast.error("Impossible de retirer ce participant.");
      setAttendees((prev) => prev.filter((x) => x.id !== a.id));
      setRecords((prev) => prev.filter((r) => r.attendee_id !== a.id));
    };
    toast(`Retirer ${a.full_name} de la classe ?`, {
      description: "Ses présences ne seront plus visibles.",
      action: { label: "Retirer", onClick: () => void remove() },
      cancel: { label: "Annuler", onClick: () => {} },
    });
  }

  // ── Classes ───────────────────────────────────────────────────────────────
  async function createClass() {
    if (!createForm) return;
    const problem = createForm.title.trim() ? datesProblem(createForm.date_debut, createForm.date_fin) : "Donnez un nom à la classe.";
    if (problem) return void toast.error(problem);
    setSaving(true);
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) {
      setSaving(false);
      return void toast.error("Session expirée. Reconnectez-vous.");
    }
    const { data, error } = await supabase
      .from("baptisms")
      .insert({
        full_name: createForm.title.trim(),
        email: null,
        phone: null,
        age: null,
        temoignage: createForm.description || null,
        address: createForm.address || null,
        conseiller: createForm.coordinator || null,
        parcours_type: createForm.parcours_type,
        date_debut: createForm.date_debut,
        date_fin: createForm.date_fin,
        creator_id: user.id,
        creator_email: user.email,
      })
      .select("id")
      .single();
    setSaving(false);
    if (error) {
      console.error("[baptemes] create:", error.message);
      return void toast.error("La classe n'a pas été créée. Réessayez.");
    }
    toast.success("Classe créée. Ajoutez maintenant les participants.");
    await loadClasses();
    setParcours(createForm.parcours_type);
    setClassId(data.id);
    setCreateForm(null);
  }

  async function saveClass() {
    if (!editForm) return;
    const problem = editForm.full_name.trim() ? datesProblem(editForm.date_debut, editForm.date_fin) : "Donnez un nom à la classe.";
    if (problem) return void toast.error(problem);
    setSaving(true);
    const { error } = await supabase
      .from("baptisms")
      .update({
        full_name: editForm.full_name.trim(),
        email: editForm.email,
        phone: editForm.phone || null,
        temoignage: editForm.temoignage || null,
        parcours_type: editForm.parcours_type,
        date_debut: editForm.date_debut,
        date_fin: editForm.date_fin,
        date_bapteme: editForm.date_bapteme || null,
        ceremony_location: editForm.ceremony_location || null,
        conseiller: editForm.conseiller || null,
      })
      .eq("id", editForm.id);
    setSaving(false);
    if (error) {
      console.error("[baptemes] save:", error.message);
      return void toast.error("Les modifications n'ont pas été enregistrées.");
    }
    toast.success("Classe mise à jour.");
    setClasses((prev) => prev.map((c) => (c.id === editForm.id ? { ...c, ...editForm } : c)));
    setParcours(editForm.parcours_type);
    setClassId(editForm.id);
    setEditForm(null);
  }

  // ── Render ────────────────────────────────────────────────────────────────
  if (loading) {
    return (
      <div className="flex h-64 items-center justify-center">
        <Loader2 className="animate-spin text-cyan-600" size={32} />
      </div>
    );
  }

  const index = session ? dates.indexOf(session) : -1;
  const place = current?.ceremony_location || current?.address;
  const facts = current
    ? [
        isArchived(current) && "Archivée",
        current.conseiller && `Coordinateur : ${current.conseiller}`,
        place,
        current.date_bapteme && `Baptême le ${longDate(current.date_bapteme)}`,
      ].filter(Boolean)
    : [];

  return (
    <div className="mx-auto max-w-[1200px] space-y-5">
      <header className="flex flex-wrap items-center gap-x-5 gap-y-3">
        <h1 className="flex-1 text-2xl font-bold text-gray-900 dark:text-white md:text-3xl">Baptêmes</h1>
        <div role="group" aria-label="Parcours" className="order-last flex gap-1 rounded-[10px] bg-gray-200 p-1 max-sm:w-full max-sm:[&>button]:flex-1 dark:bg-gray-800 sm:order-none">
          {PARCOURS.map((p) => (
            <button
              key={p.id}
              type="button"
              aria-pressed={parcours === p.id}
              onClick={() => {
                setParcours(p.id);
                setClassId(null);
              }}
              className={`min-h-11 rounded-[7px] px-3.5 text-[15px] font-semibold transition-colors ${
                parcours === p.id
                  ? "bg-white text-gray-900 shadow-sm dark:bg-gray-700 dark:text-white"
                  : "text-gray-600 dark:text-gray-400"
              }`}
            >
              {p.label}
            </button>
          ))}
        </div>
        <button type="button" onClick={() => setCreateForm(blankForm(parcours))} className={OUTLINE}>
          <Plus size={18} /> Nouvelle classe
        </button>
      </header>

      {loadError ? (
        <p className="rounded-xl border border-red-300 bg-red-50 p-4 text-red-700 dark:border-red-800 dark:bg-red-900/20 dark:text-red-300">
          Impossible de charger les classes.{" "}
          <button type="button" onClick={() => void loadClasses()} className="font-semibold underline">
            Réessayer
          </button>
        </p>
      ) : !current ? (
        <div className="rounded-xl border border-dashed border-gray-300 px-5 py-14 text-center dark:border-gray-700">
          <p className="font-semibold text-gray-900 dark:text-white">
            Aucune classe {parcours === "bapteme" ? "de baptême" : "d'affermissement"}
          </p>
          <p className="mt-1 text-gray-600 dark:text-gray-400">Créez la première avec « Nouvelle classe ».</p>
        </div>
      ) : (
        <>
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0 max-sm:flex-1">
              {all.length > 1 ? (
                <select
                  aria-label="Choisir la classe"
                  value={current.id}
                  onChange={(e) => setClassId(e.target.value)}
                  className="min-h-11 w-full max-w-full rounded-lg border border-gray-300 bg-white px-3 text-lg font-bold text-gray-900 dark:border-gray-600 dark:bg-gray-900 dark:text-white"
                >
                  {groups.active.length > 0 && (
                    <optgroup label="En cours">
                      {groups.active.map((c) => <option key={c.id} value={c.id}>{c.full_name}</option>)}
                    </optgroup>
                  )}
                  {groups.archived.length > 0 && (
                    <optgroup label="Archives">
                      {groups.archived.map((c) => <option key={c.id} value={c.id}>{c.full_name}</option>)}
                    </optgroup>
                  )}
                </select>
              ) : (
                <h2 className="break-words text-xl font-bold text-gray-900 dark:text-white">{current.full_name}</h2>
              )}
              {facts.length > 0 && <p className="mt-1.5 text-[15px] text-gray-600 dark:text-gray-400">{facts.join(" · ")}</p>}
            </div>
            <button
              type="button"
              onClick={() => setEditForm({ ...current, ceremony_location: current.ceremony_location ?? "" })}
              aria-label="Modifier la classe"
              className={`${OUTLINE} shrink-0 max-sm:px-3.5`}
            >
              <Pencil size={16} /> <span className="max-sm:hidden">Modifier la classe</span>
            </button>
          </div>

          {adding && <AddParticipant onAdd={addParticipant} onClose={() => setAdding(false)} />}

          {loadingClass ? (
            <div className="flex justify-center py-20">
              <Loader2 className="animate-spin text-cyan-600" size={30} />
            </div>
          ) : !session || index < 0 ? (
            <p className="rounded-xl border border-amber-300 bg-amber-50 p-4 text-amber-900 dark:border-amber-800 dark:bg-amber-900/20 dark:text-amber-200">
              Cette classe n&apos;a pas de dates. Ajoutez une date de début et de fin avec « Modifier la classe » pour faire l&apos;appel.
            </p>
          ) : view === "grille" && attendees.length > 0 ? (
            <div className="space-y-4">
              <div className="flex flex-wrap gap-2.5">
                <button type="button" onClick={() => setView("appel")} className={OUTLINE}>
                  <ArrowLeft size={17} /> Retour à l&apos;appel
                </button>
                <button type="button" onClick={() => setAdding(true)} className={OUTLINE}>
                  <Plus size={18} /> Participant
                </button>
              </div>
              <AttendanceGrid
                attendees={attendees}
                dates={dates}
                today={today}
                selected={session}
                statusFor={statusFor}
                stats={stats}
                onMark={(id, d, present) => void mark([id], d, present)}
                onRemove={removeParticipant}
              />
            </div>
          ) : (
            <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_300px]">
              <RollCall
                date={session}
                index={index}
                total={dates.length}
                today={today}
                attendees={attendees}
                marks={marks}
                stats={stats}
                countedAbsent={new Set(attendees.filter((a) => statusFor(a, session) === "absent").map((a) => a.id))}
                onPrev={index > 0 ? () => setSession(dates[index - 1]) : undefined}
                onNext={index < dates.length - 1 ? () => setSession(dates[index + 1]) : undefined}
                onMark={(id, present) => void mark([id], session, present)}
                onMarkRest={markRest}
                onAddParticipant={() => setAdding(true)}
              />
              <section aria-label="Séances">
                <div className="mb-2 flex items-center justify-between gap-3">
                  <h3 className="text-lg font-bold text-gray-900 dark:text-white">Les séances</h3>
                  {attendees.length > 0 && (
                    <button type="button" onClick={() => setView("grille")} className={OUTLINE}>
                      <Table2 size={17} /> Voir la grille
                    </button>
                  )}
                </div>
                <SessionsAside sessions={summaries} selected={session} today={today} onSelect={setSession} />
              </section>
            </div>
          )}
        </>
      )}

      {createForm && (
        <CreateSessionModal form={createForm} saving={saving} onFormChange={setCreateForm} onSubmit={createClass} onClose={() => setCreateForm(null)} />
      )}
      {editForm && (
        <EditSessionModal editForm={editForm} saving={saving} onFormChange={setEditForm} onSubmit={saveClass} onClose={() => setEditForm(null)} />
      )}
    </div>
  );
}
