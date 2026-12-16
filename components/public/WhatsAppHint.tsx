import WhatsAppIcon from "@/components/WhatsAppIcon";

/** Small note under phone fields: we contact people on WhatsApp. */
export default function WhatsAppHint() {
  return (
    <p className="mt-1.5 flex items-start gap-1.5 text-xs leading-snug text-gray-500 dark:text-gray-400">
      <WhatsAppIcon size={14} className="mt-px text-[#25D366]" />
      <span>
        De préférence votre numéro <strong className="font-semibold text-gray-600 dark:text-gray-300">WhatsApp</strong> : nous vous
        contacterons par ce biais.
      </span>
    </p>
  );
}
