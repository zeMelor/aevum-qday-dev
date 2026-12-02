import type { SVGProps } from 'react';

type IconProps = SVGProps<SVGSVGElement>;

/** Custom geometric mark for AevumPay clearinghouse emblem */
export function AevumMark(props: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" {...props}>
      <rect x="3" y="3" width="18" height="18" />
      <path d="M7.5 16.5L12 7l4.5 9.5" />
      <path d="M9.25 13.5h5.5" />
    </svg>
  );
}

export function IconWallet(props: IconProps) {
  return (
    <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.5" {...props}>
      <path d="M2.5 5.5h15v10h-15z" />
      <path d="M2.5 5.5l2-2h11v2" />
      <path d="M13.5 9.5h4v3h-4z" />
    </svg>
  );
}

export function IconRefresh(props: IconProps) {
  return (
    <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.5" {...props}>
      <path d="M16 10a6 6 0 1 1-1.76-4.24" />
      <path d="M16 4v3.5h-3.5" />
    </svg>
  );
}

export function IconExternal(props: IconProps) {
  return (
    <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" {...props}>
      <path d="M9.5 2.5h4v4" />
      <path d="M13.5 2.5L7 9" />
      <path d="M11.5 9v4.5h-9v-9H7" />
    </svg>
  );
}

export function IconShield(props: IconProps) {
  return (
    <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.5" {...props}>
      <path d="M10 2.5L3.5 5v4.8c0 3.7 2.7 6.3 6.5 7.7 3.8-1.4 6.5-4 6.5-7.7V5L10 2.5z" />
      <path d="M7.2 10.1l2 2 3.8-4" />
    </svg>
  );
}

export function IconAlert(props: IconProps) {
  return (
    <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.5" {...props}>
      <path d="M10 3L2.5 16.5h15L10 3z" />
      <path d="M10 8v4" />
      <path d="M10 14.2v.6" />
    </svg>
  );
}

export function IconLock(props: IconProps) {
  return (
    <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.5" {...props}>
      <rect x="4" y="9" width="12" height="8.5" />
      <path d="M6.5 9V6.5a3.5 3.5 0 0 1 7 0V9" />
      <path d="M10 12.2v2.3" />
    </svg>
  );
}

export function IconStream(props: IconProps) {
  return (
    <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.5" {...props}>
      <path d="M2.5 6h10" />
      <path d="M10.5 3.5L13 6l-2.5 2.5" />
      <path d="M2.5 10h14.5" />
      <path d="M14.5 7.5L17 10l-2.5 2.5" />
      <path d="M2.5 14h8" />
    </svg>
  );
}

export function IconAudit(props: IconProps) {
  return (
    <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.5" {...props}>
      <rect x="3.5" y="2.5" width="13" height="15" />
      <path d="M6.5 6.5h7" />
      <path d="M6.5 10h7" />
      <path d="M6.5 13.5h4" />
    </svg>
  );
}

export function IconIdentity(props: IconProps) {
  return (
    <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.5" {...props}>
      <rect x="2.5" y="4" width="15" height="12" />
      <circle cx="7" cy="9.5" r="1.75" />
      <path d="M4.8 13.5c.5-1.2 1.3-1.8 2.2-1.8s1.7.6 2.2 1.8" />
      <path d="M11.5 8h4" />
      <path d="M11.5 11.5h3" />
    </svg>
  );
}

export function IconLedger(props: IconProps) {
  return (
    <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.5" {...props}>
      <path d="M3 4h14M3 8h14M3 12h14M3 16h10" />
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
