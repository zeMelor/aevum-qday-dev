import type { SVGProps } from 'react';

type IconProps = SVGProps<SVGSVGElement>;

/** Clean minimalist monochrome emblem for PayClear */
export function AevumMark(props: IconProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.85"
      strokeLinecap="round"
      strokeLinejoin="round"
      {...props}
    >
      <circle cx="12" cy="12" r="9.25" />
      <path d="M9.6 16.4V7.8h3.1a2.55 2.55 0 0 1 0 5.1H9.6" />
    </svg>
  );
}

export function IconSearch(props: IconProps) {
  return (
    <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.5" {...props}>
      <circle cx="9" cy="9" r="5.5" />
      <path d="M13.2 13.2L16.5 16.5" />
    </svg>
  );
}

export function IconWallet(props: IconProps) {
  return (
    <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.5" {...props}>
      <rect x="2.5" y="5" width="15" height="10.5" rx="1.5" />
      <path d="M13.5 9.25h4v2.5h-4z" />
    </svg>
  );
}

export function IconRefresh(props: IconProps) {
  return (
    <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.5" {...props}>
      <path d="M15.8 10a5.8 5.8 0 1 1-1.7-4.1" />
      <path d="M15.8 4.2v3.3h-3.3" />
    </svg>
  );
}

export function IconExternal(props: IconProps) {
  return (
    <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.4" {...props}>
      <path d="M9.5 3h3.5v3.5" />
      <path d="M13 3L7 9" />
      <path d="M11 9.5V13H3V5h3.5" />
    </svg>
  );
}

export function IconShield(props: IconProps) {
  return (
    <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.5" {...props}>
      <path d="M10 2.8L4 5.2v4.6c0 3.5 2.5 5.9 6 7.4 3.5-1.5 6-3.9 6-7.4V5.2L10 2.8z" />
      <path d="M7.5 10.1l1.8 1.8 3.4-3.6" />
    </svg>
  );
}

export function IconAlert(props: IconProps) {
  return (
    <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.5" {...props}>
      <circle cx="10" cy="10" r="7" />
      <path d="M10 6.5v4.2" />
      <path d="M10 13.3v.6" />
    </svg>
  );
}

export function IconLock(props: IconProps) {
  return (
    <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.5" {...props}>
      <rect x="4.5" y="9" width="11" height="8" rx="1.5" />
      <path d="M7 9V6.8a3 3 0 0 1 6 0V9" />
    </svg>
  );
}

export function IconStream(props: IconProps) {
  return (
    <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.5" {...props}>
      <path d="M3 6.5h11" />
      <path d="M11.8 4.2L14 6.5l-2.2 2.3" />
      <path d="M17 13.5H6" />
      <path d="M8.2 11.2L6 13.5l2.2 2.3" />
    </svg>
  );
}

export function IconAudit(props: IconProps) {
  return (
    <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.5" {...props}>
      <rect x="4" y="3" width="12" height="14" rx="1.5" />
      <path d="M7 7h6M7 10h6M7 13h3.5" />
    </svg>
  );
}

export function IconIdentity(props: IconProps) {
  return (
    <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.5" {...props}>
      <circle cx="10" cy="7.2" r="2.7" />
      <path d="M4.8 16c.8-2.6 2.8-3.8 5.2-3.8s4.4 1.2 5.2 3.8" />
    </svg>
  );
}

export function IconLedger(props: IconProps) {
  return (
    <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.5" {...props}>
      <path d="M3.5 14.5l4-4 3 2.5 6-6.5" />
      <path d="M13 6.5h3.5V10" />
    </svg>
  );
}

export function IconClose(props: IconProps) {
  return (
    <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" {...props}>
      <path d="M4 4l8 8M12 4l-8 8" />
    </svg>
  );
}

export function IconPlus(props: IconProps) {
  return (
    <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" {...props}>
      <path d="M8 3v10M3 8h10" />
    </svg>
  );
}

export function IconBell(props: IconProps) {
  return (
    <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.5" {...props}>
      <path d="M5.5 13.5h9l-1-1.5V8.8a3.5 3.5 0 0 0-7 0V12l-1 1.5z" />
      <path d="M8.5 15.8a1.6 1.6 0 0 0 3 0" />
    </svg>
  );
}

export function IconSlash(props: IconProps) {
  return (
    <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.5" {...props}>
      <circle cx="10" cy="10" r="6.8" />
      <path d="M5.3 14.7L14.7 5.3" />
    </svg>
  );
}

export function IconDownload(props: IconProps) {
  return (
    <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.5" {...props}>
      <path d="M10 3.5v9.5" />
      <path d="M6.5 9.8L10 13.3l3.5-3.5" />
      <path d="M4 15.8h12" />
    </svg>
  );
}

export function IconReceipt(props: IconProps) {
  return (
    <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.5" {...props}>
      <path d="M4.5 3h11v14l-2-1.5-1.75 1.5L10 15.5 8.25 17 6.5 15.5l-2 1.5V3z" />
      <path d="M7.5 7h5M7.5 10h5M7.5 13h3" />
    </svg>
  );
}

export function IconRotate(props: IconProps) {
  return (
    <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.5" {...props}>
      <path d="M4.5 8.5A6 6 0 0 1 15 6.3" />
      <path d="M15.5 3.5v3.2h-3.2" />
      <path d="M15.5 11.5A6 6 0 0 1 5 13.7" />
      <path d="M4.5 16.5v-3.2h3.2" />
    </svg>
  );
}

export function IconCopy(props: IconProps) {
  return (
    <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.5" {...props}>
      <rect x="7" y="7" width="9" height="9" rx="1.2" />
      <path d="M13 7V4.8A1.2 1.2 0 0 0 11.8 3.6H4.8A1.2 1.2 0 0 0 3.6 4.8v7A1.2 1.2 0 0 0 4.8 13H7" />
    </svg>
  );
}
