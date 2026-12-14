"use client"

import { useRef, useState } from "react"
import { ArrowDown, ArrowUp, ExternalLink, ImagePlus, Loader2, Pencil, Phone, Plus, Save, Trash2, X } from "lucide-react"
import { toast } from "sonner"
import { saveLeadership, uploadLeaderPhoto } from "@/app/dashboard/site/actions"
import { compressImage } from "@/lib/site/compress-image"
import { LEADER_GROUPS, LEADER_LIMITS, initials, type Leader, type LeaderGroup } from "@/lib/site/leadership"

const inputCls =
  "w-full rounded-lg border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-950 px-3 py-2 text-sm text-gray-900 dark:text-gray-100 outline-none focus:border-cyan-500 focus:ring-2 focus:ring-cyan-500/20"

const newId = () => (typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID() : String(Date.now()))

function Avatar({ leader, size = 44 }: { leader: Pick<Leader, "name" | "photo">; size?: number }) {
  return leader.photo ? (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={leader.photo} alt="" width={size} height={size} className="shrink-0 rounded-lg object-cover object-top" style={{ width: size, height: size }} />
  ) : (
    <span
      className="grid shrink-0 place-items-center rounded-lg bg-gradient-to-br from-[#b72736] to-[#227077] text-xs font-semibold text-white"
      style={{ width: size, height: size }}
    >
      {initials(leader.name) || "?"}
    </span>
  )
}

/** Add / edit one person. */
function LeaderForm({
  initial,
  onCancel,
  onDone,
}: {
  initial: Leader
  onCancel: () => void
  onDone: (l: Leader) => void
}) {
  const [draft, setDraft] = useState(initial)
  const [uploading, setUploading] = useState(false)
  const file = useRef<HTMLInputElement>(null)
  const set = (k: keyof Leader) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) =>
    setDraft((d) => ({ ...d, [k]: e.target.value }))

  async function pickPhoto(f: File | undefined) {
    if (!f) return
    if (!f.type.startsWith("image/")) return void toast.error("Choisissez une image (JPG, PNG ou WebP).")
    setUploading(true)
    try {
      const body = new FormData()
      body.set("file", await compressImage(f, 900, 600 * 1024))
      const result = await uploadLeaderPhoto(body)
      if (!result.ok) return void toast.error(result.error)
      setDraft((d) => ({ ...d, photo: result.url }))
    } catch {
      toast.error("Impossible de lire cette image. Essayez une autre photo.")
    } finally {
      setUploading(false)
      if (file.current) file.current.value = ""
    }
  }

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault()
        if (!draft.name.trim()) return void toast.error("Le nom est obligatoire.")
        onDone({ ...draft, name: draft.name.trim(), title: draft.title.trim(), phone: draft.phone.trim() })
      }}
      className="space-y-4 rounded-xl border border-cyan-200 dark:border-cyan-900 bg-cyan-50/40 dark:bg-cyan-900/10 p-4"
    >
      <div className="flex items-center gap-4">
        <div className="relative">
          <Avatar leader={draft} size={72} />
          {uploading && (
            <span className="absolute inset-0 grid place-items-center rounded-lg bg-black/40">
              <Loader2 size={20} className="animate-spin text-white" />
            </span>
          )}
        </div>
        <div className="flex flex-wrap gap-2">
          <input ref={file} type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" onChange={(e) => void pickPhoto(e.target.files?.[0])} />
          <button
            type="button"
            onClick={() => file.current?.click()}
            disabled={uploading}
            className="inline-flex items-center gap-1.5 rounded-lg border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 px-3 py-1.5 text-sm font-medium text-gray-700 dark:text-gray-200 hover:bg-gray-50 dark:hover:bg-gray-800 disabled:opacity-50"
          >
            <ImagePlus size={15} /> {draft.photo ? "Changer la photo" : "Ajouter une photo"}
          </button>
          {draft.photo && (
            <button type="button" onClick={() => setDraft((d) => ({ ...d, photo: "" }))} className="rounded-lg px-3 py-1.5 text-sm text-gray-500 hover:text-gray-800 dark:hover:text-gray-200">
              Retirer
            </button>
          )}
          <p className="w-full text-xs text-gray-500 dark:text-gray-400">Photo portrait conseillée, visage en haut.</p>
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <label className="block text-xs font-medium text-gray-600 dark:text-gray-400">
          Nom complet *
          <input required maxLength={LEADER_LIMITS.name} value={draft.name} onChange={set("name")} className={`${inputCls} mt-1`} placeholder="Ex. : Pasteur Jessica Mbala" />
        </label>
        <label className="block text-xs font-medium text-gray-600 dark:text-gray-400">
          Titre / responsabilité
          <input maxLength={LEADER_LIMITS.title} value={draft.title} onChange={set("title")} className={`${inputCls} mt-1`} placeholder="Ex. : Pasteur principal, Trésorier" />
        </label>
        <label className="block text-xs font-medium text-gray-600 dark:text-gray-400">
          Numéro de téléphone <span className="font-normal">(facultatif, visible sur le site)</span>
          <input type="tel" maxLength={LEADER_LIMITS.phone} value={draft.phone} onChange={set("phone")} className={`${inputCls} mt-1`} placeholder="+212 6XX XXX XXX" />
        </label>
        <label className="block text-xs font-medium text-gray-600 dark:text-gray-400">
          Groupe
          <select value={draft.group} onChange={set("group")} className={`${inputCls} mt-1`}>
            {LEADER_GROUPS.map((g) => <option key={g.id} value={g.id}>{g.label}</option>)}
          </select>
        </label>
      </div>

      <div className="flex flex-col-reverse sm:flex-row gap-2 sm:justify-end">
        <button type="button" onClick={onCancel} className="rounded-lg px-3.5 py-2 text-sm font-medium text-gray-600 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-800">
          Annuler
        </button>
        <button type="submit" disabled={uploading} className="rounded-lg bg-cyan-600 hover:bg-cyan-700 px-3.5 py-2 text-sm font-semibold text-white disabled:opacity-50">
          Valider
        </button>
      </div>
    </form>
  )
}

/** Site public → Leadership: Corps pastoral and Conseil Presbytéral. */
export default function LeadershipSettings({ initialLeaders }: { initialLeaders: Leader[] }) {
  const [leaders, setLeaders] = useState(initialLeaders)
  const [saved, setSaved] = useState(initialLeaders)
  const [editing, setEditing] = useState<string | null>(null) // leader id, or "new:<group>"
  const [saving, setSaving] = useState(false)
  const dirty = JSON.stringify(leaders) !== JSON.stringify(saved)

  function move(id: string, dir: -1 | 1) {
    setLeaders((list) => {
      const group = list.find((l) => l.id === id)?.group
      const ids = list.filter((l) => l.group === group).map((l) => l.id)
      const pos = ids.indexOf(id)
      const swapWith = ids[pos + dir]
      if (!swapWith) return list
      const a = list.findIndex((l) => l.id === id)
      const b = list.findIndex((l) => l.id === swapWith)
      const next = [...list]
      ;[next[a], next[b]] = [next[b], next[a]]
      return next
    })
  }

  async function save() {
    setSaving(true)
    const result = await saveLeadership(leaders)
    setSaving(false)
    if (!result.ok) return void toast.error(result.error)
    setLeaders(result.data)
    setSaved(result.data)
    toast.success("Leadership enregistré. La page est déjà à jour.")
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center gap-2 justify-between">
        <p className="text-sm text-gray-600 dark:text-gray-400">
          Présentés sur la page <strong>Leadership</strong> du site, dans cet ordre.
        </p>
        <a href="/leadership" target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 text-sm font-medium text-cyan-700 dark:text-cyan-400 hover:underline">
          <ExternalLink size={14} /> Voir la page
        </a>
      </div>

      {LEADER_GROUPS.map((group) => {
        const people = leaders.filter((l) => l.group === group.id)
        return (
          <section key={group.id} className="rounded-2xl border border-gray-100 dark:border-gray-800 bg-white dark:bg-gray-900 shadow-sm overflow-hidden">
            <header className="flex items-center gap-3 px-4 sm:px-5 py-3.5 border-b border-gray-100 dark:border-gray-800">
              <h3 className="flex-1 text-sm font-semibold text-gray-900 dark:text-white">
                {group.label} <span className="font-normal text-gray-400">· {people.length}</span>
              </h3>
              <button
                type="button"
                onClick={() => setEditing(`new:${group.id}`)}
                className="inline-flex items-center gap-1.5 rounded-lg bg-cyan-600 hover:bg-cyan-700 px-3 py-1.5 text-sm font-medium text-white"
              >
                <Plus size={15} /> Ajouter
              </button>
            </header>

            <div className="p-4 sm:p-5 space-y-3">
              {editing === `new:${group.id}` && (
                <LeaderForm
                  initial={{ id: newId(), group: group.id as LeaderGroup, name: "", title: "", phone: "", photo: "" }}
                  onCancel={() => setEditing(null)}
                  onDone={(l) => {
                    setLeaders((list) => [...list, l])
                    setEditing(null)
                  }}
                />
              )}

              {people.length === 0 && editing !== `new:${group.id}` && (
                <p className="py-3 text-sm text-gray-500 dark:text-gray-400">Personne pour l&apos;instant.</p>
              )}

              <ul className="divide-y divide-gray-100 dark:divide-gray-800">
                {people.map((l, i) =>
                  editing === l.id ? (
                    <li key={l.id} className="py-3">
                      <LeaderForm
                        initial={l}
                        onCancel={() => setEditing(null)}
                        onDone={(updated) => {
                          setLeaders((list) => list.map((x) => (x.id === l.id ? updated : x)))
                          setEditing(null)
                        }}
                      />
                    </li>
                  ) : (
                    <li key={l.id} className="flex items-center gap-3 py-2.5">
                      <Avatar leader={l} />
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-medium text-gray-900 dark:text-gray-100">{l.name}</p>
                        <p className="truncate text-xs text-gray-500 dark:text-gray-400">
                          {l.title || "Sans titre"}
                          {l.phone && (
                            <span className="ml-2 inline-flex items-center gap-1">
                              <Phone size={10} /> {l.phone}
                            </span>
                          )}
                        </p>
                      </div>
                      <div className="flex shrink-0 items-center">
                        <button type="button" onClick={() => move(l.id, -1)} disabled={i === 0} aria-label={`Monter ${l.name}`} className="rounded-lg p-1.5 text-gray-400 hover:bg-gray-100 hover:text-gray-700 dark:hover:bg-gray-800 disabled:opacity-25">
                          <ArrowUp size={15} />
                        </button>
                        <button type="button" onClick={() => move(l.id, 1)} disabled={i === people.length - 1} aria-label={`Descendre ${l.name}`} className="rounded-lg p-1.5 text-gray-400 hover:bg-gray-100 hover:text-gray-700 dark:hover:bg-gray-800 disabled:opacity-25">
                          <ArrowDown size={15} />
                        </button>
                        <button type="button" onClick={() => setEditing(l.id)} aria-label={`Modifier ${l.name}`} className="rounded-lg p-1.5 text-gray-400 hover:bg-cyan-50 hover:text-cyan-600 dark:hover:bg-cyan-900/20">
                          <Pencil size={15} />
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            toast(`Retirer ${l.name} ?`, {
                              action: { label: "Retirer", onClick: () => setLeaders((list) => list.filter((x) => x.id !== l.id)) },
                              cancel: { label: "Annuler", onClick: () => {} },
                            })
                          }
                          aria-label={`Retirer ${l.name}`}
                          className="rounded-lg p-1.5 text-gray-400 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-900/20"
                        >
                          <Trash2 size={15} />
                        </button>
                      </div>
                    </li>
                  )
                )}
              </ul>
            </div>
          </section>
        )
      })}

      <div className="sticky bottom-20 md:bottom-4 z-10 flex items-center justify-end gap-3">
        {dirty && (
          <button
            type="button"
            onClick={() => setLeaders(saved)}
            disabled={saving}
            className="inline-flex items-center gap-1 rounded-lg bg-white dark:bg-gray-900 px-3 py-2 text-sm text-gray-600 dark:text-gray-300 shadow border border-gray-200 dark:border-gray-700"
          >
            <X size={14} /> Annuler les changements
          </button>
        )}
        <button
          type="button"
          onClick={() => void save()}
          disabled={!dirty || saving || editing !== null}
          className="inline-flex items-center gap-2 rounded-lg bg-cyan-600 px-5 py-2.5 text-sm font-semibold text-white shadow-lg hover:bg-cyan-700 disabled:opacity-50 disabled:shadow-none"
        >
          {saving ? <Loader2 size={16} className="animate-spin" /> : <Save size={16} />}
          {dirty ? "Enregistrer" : "Enregistré"}
        </button>
      </div>
    </div>
  )
}
