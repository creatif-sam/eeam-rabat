import type { Metadata } from "next";
import { Suspense } from "react";
import Image from "next/image";
import SiteLayout from "@/components/public/layout/SiteLayout";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { Phone } from "lucide-react";
import { LEADERSHIP_KEY, LEADER_GROUPS, initials, parseLeadership, telHref, type Leader } from "@/lib/site/leadership";

export const metadata: Metadata = {
  title: "Leadership – EEAM Rabat",
  description:
    "Le Corps pastoral et le Conseil Presbytéral de l'Église Évangélique Au Maroc – paroisse de Rabat.",
};

/** Read on the server (service role), so it doesn't depend on what visitors may read. */
async function getLeaders(): Promise<Leader[]> {
  const db = createSupabaseAdminClient() ?? (await createSupabaseServerClient());
  const { data } = await db.from("site_settings").select("value").eq("key", LEADERSHIP_KEY).maybeSingle();
  return parseLeadership(data?.value as string | undefined);
}

function Portrait({ leader, sizes, className }: { leader: Leader; sizes: string; className: string }) {
  return (
    <div className={`relative overflow-hidden bg-gradient-to-br from-[#b72736] via-[#5c141b] to-[#227077] ${className}`}>
      {leader.photo ? (
        <Image
          src={leader.photo}
          alt={`Photo de ${leader.name}`}
          fill
          sizes={sizes}
          className="object-cover object-top transition-transform duration-700 group-hover:scale-[1.04]"
        />
      ) : (
        <span aria-hidden className="absolute inset-0 grid place-items-center text-4xl font-semibold tracking-wide text-white/90">
          {initials(leader.name)}
        </span>
      )}
    </div>
  );
}

/** Corps pastoral: large portrait cards. */
function PastorCard({ leader }: { leader: Leader }) {
  return (
    <article className="group overflow-hidden rounded-[12px] border border-gray-100 dark:border-gray-800 bg-white dark:bg-gray-900 shadow-sm hover:shadow-xl transition-shadow">
      <Portrait leader={leader} sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 380px" className="aspect-[4/5]" />
      <div className="p-5 sm:p-6">
        <h3 className="text-xl font-semibold text-gray-900 dark:text-white">{leader.name}</h3>
        {leader.title && <p className="mt-1 text-sm font-semibold uppercase tracking-wide text-[#b72736] dark:text-[#de6370]">{leader.title}</p>}
        {leader.phone && (
          <a
            href={telHref(leader.phone)}
            className="mt-4 inline-flex items-center gap-2 rounded-[7px] border border-gray-200 dark:border-gray-700 px-3 py-1.5 text-sm font-medium text-gray-700 dark:text-gray-200 hover:border-[#4ec2cd] hover:text-[#227077] dark:hover:text-[#90d9e0] transition-colors"
          >
            <Phone size={14} /> {leader.phone}
          </a>
        )}
      </div>
    </article>
  );
}

/** Conseil Presbytéral: compact cards. */
function CouncilCard({ leader }: { leader: Leader }) {
  return (
    <article className="group text-center">
      <Portrait
        leader={leader}
        sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 220px"
        className="aspect-square rounded-[10px] shadow-sm group-hover:shadow-lg transition-shadow"
      />
      <h3 className="mt-3 text-[15px] font-semibold text-gray-900 dark:text-white leading-snug">{leader.name}</h3>
      {leader.title && <p className="mt-0.5 text-xs font-medium text-[#227077] dark:text-[#68cbd4]">{leader.title}</p>}
      {leader.phone && (
        <a
          href={telHref(leader.phone)}
          className="mt-1.5 inline-flex items-center gap-1 text-xs text-gray-500 dark:text-gray-400 hover:text-[#227077] dark:hover:text-[#90d9e0]"
        >
          <Phone size={11} /> {leader.phone}
        </a>
      )}
    </article>
  );
}

async function LeadershipContent() {
  const leaders = await getLeaders();
  if (!leaders.length) {
    return (
      <p className="mx-auto max-w-md rounded-[12px] border border-dashed border-gray-300 dark:border-gray-700 px-6 py-12 text-center text-gray-500 dark:text-gray-400">
        La présentation de nos responsables arrive bientôt.
      </p>
    );
  }

  return (
    <div className="space-y-16 sm:space-y-20">
      {LEADER_GROUPS.map((group) => {
        const people = leaders.filter((l) => l.group === group.id);
        if (!people.length) return null;
        return (
          <section key={group.id} aria-labelledby={`group-${group.id}`}>
            <div className="mb-8 sm:mb-10 max-w-2xl">
              <p className="text-xs font-bold uppercase tracking-[0.18em] text-[#b72736] dark:text-[#de6370]">
                {group.id === "pasteurs" ? "Conduite spirituelle" : `${people.length} membres`}
              </p>
              <h2 id={`group-${group.id}`} className="mt-2 text-2xl sm:text-3xl font-semibold tracking-tight text-gray-900 dark:text-white">
                {group.heading}
              </h2>
              <p className="mt-2 text-gray-600 dark:text-gray-400">{group.intro}</p>
            </div>
            {group.id === "pasteurs" ? (
              <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
                {people.map((l) => <PastorCard key={l.id} leader={l} />)}
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-x-4 gap-y-8 sm:grid-cols-3 lg:grid-cols-5 sm:gap-x-6">
                {people.map((l) => <CouncilCard key={l.id} leader={l} />)}
              </div>
            )}
          </section>
        );
      })}
    </div>
  );
}

function LeadershipSkeleton() {
  return (
    <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3" aria-hidden>
      {[0, 1, 2].map((i) => (
        <div key={i} className="overflow-hidden rounded-[12px] bg-white dark:bg-gray-900 border border-gray-100 dark:border-gray-800">
          <div className="aspect-[4/5] animate-pulse bg-gray-200 dark:bg-gray-800" />
          <div className="space-y-2 p-5">
            <div className="h-5 w-2/3 animate-pulse rounded bg-gray-200 dark:bg-gray-800" />
            <div className="h-3 w-1/3 animate-pulse rounded bg-gray-200 dark:bg-gray-800" />
          </div>
        </div>
      ))}
    </div>
  );
}

export default function LeadershipPage() {
  return (
    <SiteLayout>
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6 sm:py-8">
        {/* Header band in brand colours */}
        <section className="relative overflow-hidden rounded-[22px] sm:rounded-[28px] bg-[#0d2d30] px-6 py-12 sm:px-12 sm:py-16 text-white">
          <div aria-hidden className="absolute inset-0 bg-gradient-to-r from-[#370c10] via-[#5c141b]/80 to-[#0d2d30]" />
          <div aria-hidden className="absolute -right-20 -bottom-28 h-80 w-80 rounded-full bg-[#4ec2cd]/25 blur-3xl" />
          <div aria-hidden className="absolute -left-16 -top-20 h-64 w-64 rounded-full bg-[#b72736]/30 blur-3xl" />
          <div className="relative max-w-3xl">
            <p className="inline-flex items-center gap-2 rounded-[7px] border border-white/25 bg-white/10 px-3 py-1.5 text-xs sm:text-sm font-semibold backdrop-blur-sm">
              <span className="h-2 w-2 rounded-full bg-[#de6370]" /> EEAM Rabat
            </p>
            <h1 className="mt-5 text-4xl sm:text-5xl font-medium tracking-tight">Leadership</h1>
            <p className="mt-4 text-lg text-white/80 max-w-2xl">
              Celles et ceux qui servent et conduisent la paroisse de Rabat.
            </p>
            <blockquote className="mt-6 border-l-2 border-[#4ec2cd] pl-4 text-sm sm:text-base italic text-white/75">
              « Souvenez-vous de vos conducteurs qui vous ont annoncé la parole de Dieu ; considérez quelle a été la fin de leur vie, et imitez leur foi. »
              <cite className="mt-1 block not-italic text-xs font-semibold text-[#90d9e0]">Hébreux 13:7</cite>
            </blockquote>
          </div>
        </section>

        <div className="py-12 sm:py-16">
          <Suspense fallback={<LeadershipSkeleton />}>
            <LeadershipContent />
          </Suspense>
        </div>
      </div>
    </SiteLayout>
  );
}
