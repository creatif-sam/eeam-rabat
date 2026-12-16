"use client";

import { usePathname } from "next/navigation";
import WhatsAppIcon from "@/components/WhatsAppIcon";

/** Pages where the floating button would get in the way (members area, sign-in). */
const HIDDEN_PREFIXES = ["/dashboard", "/auth", "/profile"];

export default function WhatsAppButton() {
  const pathname = usePathname() ?? "/";
  if (HIDDEN_PREFIXES.some((p) => pathname === p || pathname.startsWith(p + "/"))) return null;

  // Public pages have a bottom navigation bar on phones: sit just above it

  return (
    <a
      href="https://wa.me/212707507100"
      target="_blank"
      rel="noopener noreferrer"
      aria-label="Nous écrire sur WhatsApp"
      title="Nous écrire sur WhatsApp"
      className={`group fixed right-4 sm:right-6 sm:bottom-6 z-40 flex items-center justify-center rounded-full bg-[#25D366] text-white
        h-12 w-12 sm:h-[52px] sm:w-[52px] shadow-md shadow-black/15 ring-1 ring-black/5
        opacity-90 hover:opacity-100 hover:shadow-lg transition
        focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#25D366] focus-visible:ring-offset-2
        bottom-[5.25rem]`}
    >
      <WhatsAppIcon size={28} />
      <span className="pointer-events-none absolute right-full mr-3 hidden whitespace-nowrap rounded-md bg-gray-900 px-2.5 py-1 text-xs font-medium text-white opacity-0 shadow transition-opacity group-hover:opacity-100 sm:block">
        Nous écrire sur WhatsApp
      </span>
    </a>
  );
}
