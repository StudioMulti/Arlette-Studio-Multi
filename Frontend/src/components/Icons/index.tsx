import type { SVGProps } from "react";

type IconProps = SVGProps<SVGSVGElement>;

export function EditIcon(props: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" {...props}>
      <path d="M3 17.2V21h3.8L17.8 10 14 6.2zM20.7 7a1 1 0 0 0 0-1.4l-2.3-2.3a1 1 0 0 0-1.4 0l-1.8 1.8L19 8.9z" />
    </svg>
  );
}

export function CloseIcon(props: IconProps) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" {...props}>
      <path d="M4 4 20 20M20 4 4 20" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" />
    </svg>
  );
}

/** Checkmark in front of each promise ("Waarom kiezen voor de Buggytheek"), unless an admin uploaded their own. */
export function CheckIcon(props: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round"
         strokeLinejoin="round" aria-hidden="true" {...props}>
      <path d="M3 13l6 6L21 5" />
    </svg>
  );
}

/** Calendar, for date fields. */
export function CalendarIcon(props: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true" {...props}>
      <rect x="3" y="5" width="18" height="16" rx="2" />
      <path d="M3 10h18M8 3v4M16 3v4" />
    </svg>
  );
}

/** Grey "no photo" picture. */
export function PhotoPlaceholder({ label, ...props }: IconProps & { label: string }) {
  return (
    <svg viewBox="0 0 48 48" role="img" aria-label={label} {...props}>
      <rect width="48" height="48" rx="8" fill="var(--buggy-placeholder-bg)" />
      <circle cx="15" cy="16" r="5" fill="var(--buggy-placeholder-icon)" />
      <path d="M5 39 17 27 24 33 35 21 44 30" fill="none" stroke="var(--buggy-placeholder-icon)" strokeWidth="5" strokeLinejoin="round" />
    </svg>
  );
}
