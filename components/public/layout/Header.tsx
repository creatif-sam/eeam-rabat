"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { LogIn, Menu, X } from "lucide-react";
import { usePathname, useRouter } from "next/navigation";
import { ThemeSwitcher } from "@/components/theme-switcher";
import AnnouncementBar from "@/components/public/AnnouncementBar";
import InstallAppButton from "@/components/pwa/InstallAppButton";

const NAV_LINKS = [
  { href: "/", label: "Accueil" },
  { href: "/leadership", label: "Leadership" },
  { href: "/evenements", label: "Événements" },
];

const isActive = (pathname: string, href: string) =>
  href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(href + "/");

export default function Header({ onLogin }: { onLogin?: () => void }) {
  const router = useRouter();
  const pathname = usePathname() ?? "/";
  const [menuOpen, setMenuOpen] = useState(false);

  // Close the phone menu when navigating or pressing Escape
  useEffect(() => setMenuOpen(false), [pathname]);
  useEffect(() => {
    if (!menuOpen) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setMenuOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [menuOpen]);

  return (
    <>
    <AnnouncementBar />
    <header className="relative z-40 bg-white dark:bg-gray-950 border-b border-gray-100 dark:border-gray-800 shadow-sm transition-colors duration-300">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-4">
        <div className="flex items-center justify-between gap-4">
          {/* Logo + Title → homepage */}
          <Link
            href="/"
            aria-label="EEAM Rabat — retour à l'accueil"
            className="flex items-center gap-3 rounded-xl outline-none focus-visible:ring-2 focus-visible:ring-cyan-500 hover:opacity-90 transition-opacity shrink-0"
          >
            <div className="relative w-11 h-11 sm:w-14 sm:h-14">
              <Image
                src="/images/eeam-logo.png"
                alt="EEAM Logo"
                fill
                sizes="56px"
                className="object-contain"
                priority
              />
            </div>

            <div className="leading-tight">
              <span className="block text-lg sm:text-2xl font-bold text-gray-800 dark:text-white">
                EEAM Rabat
              </span>
              <span className="block text-xs sm:text-sm text-gray-600 dark:text-gray-400">
                Intranet Lead
              </span>
            </div>
          </Link>

          {/* Desktop navigation */}
          <nav aria-label="Navigation principale" className="hidden md:flex items-center gap-1 lg:gap-2">
            {NAV_LINKS.map(({ href, label }) => {
              const active = isActive(pathname, href);
              return (
                <Link
                  key={href}
                  href={href}
                  aria-current={active ? "page" : undefined}
                  className={`relative px-3 py-2 text-[15px] font-medium transition-colors rounded-md outline-none focus-visible:ring-2 focus-visible:ring-cyan-500 ${
                    active
                      ? "text-gray-900 dark:text-white"
                      : "text-gray-500 hover:text-gray-900 dark:text-gray-400 dark:hover:text-white"
                  }`}
                >
                  {label}
                  <span
                    aria-hidden
                    className={`absolute left-3 right-3 -bottom-0.5 h-0.5 rounded-full bg-[#b72736] transition-opacity ${active ? "opacity-100" : "opacity-0"}`}
                  />
                </Link>
              );
            })}
          </nav>

          {/* Buttons + Theme Switcher */}
          <div className="flex items-center gap-2 sm:gap-3">
            <ThemeSwitcher />
            <InstallAppButton />

            <button
              onClick={() =>
                onLogin ? onLogin() : router.push("/auth/login")
              }
              className="flex items-center justify-center gap-2
                px-3 py-3 sm:px-6 sm:py-3
                bg-gradient-to-r from-cyan-500 to-blue-600
                text-white rounded-xl shadow-lg
                hover:from-cyan-600 hover:to-blue-700 transition"
              aria-label="Connexion"
            >
              <LogIn size={20} />
              <span className="hidden sm:inline font-medium">
                Connexion
              </span>
            </button>

            {/* Phone menu button */}
            <button
              type="button"
              onClick={() => setMenuOpen((o) => !o)}
              aria-expanded={menuOpen}
              aria-controls="menu-mobile"
              aria-label={menuOpen ? "Fermer le menu" : "Ouvrir le menu"}
              className="md:hidden grid h-11 w-11 place-items-center rounded-xl border border-gray-200 dark:border-gray-700 text-gray-700 dark:text-gray-200"
            >
              {menuOpen ? <X size={20} /> : <Menu size={20} />}
            </button>
          </div>
        </div>
      </div>

      {/* Phone navigation panel */}
      {menuOpen && (
        <nav
          id="menu-mobile"
          aria-label="Navigation principale"
          className="md:hidden absolute inset-x-0 top-full border-b border-gray-100 dark:border-gray-800 bg-white dark:bg-gray-950 shadow-lg motion-safe:animate-in motion-safe:fade-in motion-safe:slide-in-from-top-2"
        >
          <ul className="max-w-7xl mx-auto px-4 py-2">
            {NAV_LINKS.map(({ href, label }) => {
              const active = isActive(pathname, href);
              return (
                <li key={href}>
                  <Link
                    href={href}
                    aria-current={active ? "page" : undefined}
                    onClick={() => setMenuOpen(false)}
                    className={`flex items-center justify-between rounded-[8px] px-3 py-3 text-base font-medium ${
                      active
                        ? "bg-[#fef1f2] text-[#97202d] dark:bg-[#5c141b]/40 dark:text-[#e99aa2]"
                        : "text-gray-700 dark:text-gray-200 hover:bg-gray-50 dark:hover:bg-gray-900"
                    }`}
                  >
                    {label}
                    {active && <span className="h-2 w-2 rounded-full bg-[#b72736]" aria-hidden />}
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>
      )}
    </header>
    </>
  );
}
