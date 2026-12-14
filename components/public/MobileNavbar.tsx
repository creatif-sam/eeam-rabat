"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { CalendarDays, ChevronUp, Home, LogIn, UserPlus, UsersRound } from "lucide-react";

/** Phone navigation for the public site (bottom bar). Replaces the header menu on small screens. */
const NAV_ITEMS = [
  { href: "/", label: "Accueil", icon: Home },
  { href: "/inscription-membre", label: "Enregistrement", icon: UserPlus },
  { href: "/leadership", label: "Leadership", icon: UsersRound },
  { href: "/evenements", label: "Événements", icon: CalendarDays },
];

const isActive = (pathname: string, href: string) =>
  href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(href + "/");

export default function MobileNavbar({ onLogin }: { onLogin?: () => void }) {
  const [isExpanded, setIsExpanded] = useState(false);
  const router = useRouter();
  const pathname = usePathname() ?? "/";

  return (
    <>
      {/* Space so the last content (footer) isn't hidden behind the bar */}
      <div className="md:hidden h-20" aria-hidden />

      <nav
        aria-label="Navigation principale"
        className="md:hidden fixed bottom-0 left-0 right-0 z-50 bg-white dark:bg-gray-950 border-t border-gray-200 dark:border-gray-800 shadow-lg pb-[env(safe-area-inset-bottom)]"
      >
        <ul className="flex items-stretch justify-around px-1 py-1.5">
          {NAV_ITEMS.map(({ href, label, icon: Icon }) => {
            const active = isActive(pathname, href);
            return (
              <li key={href} className="flex-1">
                <Link
                  href={href}
                  aria-current={active ? "page" : undefined}
                  onClick={() => {
                    setIsExpanded(false);
                    if (active && href === "/") window.scrollTo({ top: 0, behavior: "smooth" });
                  }}
                  className={`relative flex flex-col items-center justify-center gap-1 rounded-lg px-1 py-2 transition-colors ${
                    active
                      ? "text-[#b72736] dark:text-[#e99aa2]"
                      : "text-gray-500 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-800"
                  }`}
                >
                  {active && <span aria-hidden className="absolute top-0 h-0.5 w-8 rounded-full bg-[#b72736]" />}
                  <Icon size={20} strokeWidth={active ? 2.4 : 2} />
                  <span className={`text-[11px] leading-none ${active ? "font-semibold" : "font-medium"}`}>{label}</span>
                </Link>
              </li>
            );
          })}
        </ul>

        {/* Expandable quick actions */}
        <div className={`overflow-hidden transition-all duration-300 ${isExpanded ? "max-h-32 pb-4" : "max-h-0"}`}>
          <div className="px-4 pt-2 border-t border-gray-100 dark:border-gray-800">
            <button
              onClick={() => {
                setIsExpanded(false);
                if (onLogin) onLogin();
                else router.push("/auth/login");
              }}
              className="flex w-full items-center justify-center gap-2 p-3 bg-gradient-to-r from-cyan-500 to-blue-600 text-white rounded-lg text-sm font-medium"
            >
              <LogIn size={16} />
              Connexion
            </button>
          </div>
        </div>

        {/* Expand/collapse */}
        <button
          type="button"
          onClick={() => setIsExpanded(!isExpanded)}
          aria-label={isExpanded ? "Réduire le menu" : "Plus d'options"}
          aria-expanded={isExpanded}
          className="absolute -top-4 left-1/2 -translate-x-1/2 w-8 h-8 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 text-gray-700 dark:text-gray-200 rounded-full shadow-lg flex items-center justify-center"
        >
          <ChevronUp size={16} className={`transition-transform duration-300 ${isExpanded ? "rotate-180" : ""}`} />
        </button>
      </nav>
    </>
  );
}
