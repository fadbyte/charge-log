export function IconGear() {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="12" cy="12" r="3" />
      <path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1Z" />
    </svg>
  );
}

export function IconHome() {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="currentColor"
        d="M12.48 3.15a.75.75 0 0 0-.96 0L3.15 10.2a.75.75 0 0 0 .48 1.32H5.1V20.1c0 .58.47 1.05 1.05 1.05h3.7v-5.7h4.3v5.7h3.7c.58 0 1.05-.47 1.05-1.05v-8.58h1.47a.75.75 0 0 0 .48-1.32L12.48 3.15Z"
      />
    </svg>
  );
}

export function IconInsights() {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="currentColor"
        d="M4 13.15c0-.9.73-1.63 1.63-1.63h1.24c.9 0 1.63.73 1.63 1.63V19.1c0 .9-.73 1.63-1.63 1.63H5.63C4.73 20.73 4 20 4 19.1v-5.95Zm7.15-5.2c0-.9.73-1.63 1.63-1.63h1.24c.9 0 1.63.73 1.63 1.63v11.15c0 .9-.73 1.63-1.63 1.63h-1.24c-.9 0-1.63-.73-1.63-1.63V7.95Zm7.15-3.05c0-.9.73-1.63 1.63-1.63h1.24c.9 0 1.63.73 1.63 1.63V19.1c0 .9-.73 1.63-1.63 1.63h-1.24c-.9 0-1.63-.73-1.63-1.63V4.9Z"
      />
    </svg>
  );
}

export function IconSearch() {
  return (
    <svg width="18" height="18" viewBox="0 0 20 20" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round">
      <circle cx="8.8" cy="8.8" r="5.8" />
      <path d="m13.2 13.2 4 4" />
    </svg>
  );
}

export function IconCheck() {
  return (
    <svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="m2.2 6.3 2.5 2.5 5.1-5.4" />
    </svg>
  );
}

export function IconDismiss() {
  return (
    <svg width="9" height="9" viewBox="0 0 10 10" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
      <path d="m2 2 6 6M8 2 2 8" />
    </svg>
  );
}

export function IconAdd() {
  return (
    <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round">
      <path d="M7 2.5v9M2.5 7h9" />
    </svg>
  );
}

export function IconPlus() {
  return (
    <svg width="13" height="13" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2.8" strokeLinecap="round">
      <path d="M12 5v14M5 12h14" />
    </svg>
  );
}

export function IconBack() {
  return (
    <svg width="12" height="20" viewBox="0 0 12 20" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M10 2 2 10l8 8" />
    </svg>
  );
}

export function IconChevronRight() {
  return (
    <svg width="8" height="14" viewBox="0 0 8 14" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d="m1.2 1.2 5.4 5.8-5.4 5.8" />
    </svg>
  );
}

export function IconChevron({ direction }: { direction: "up" | "down" }) {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" style={{ transform: direction === "up" ? "rotate(180deg)" : undefined }}>
      <path d="m6 9 6 6 6-6" />
    </svg>
  );
}

export function IconCarPlus() {
  return (
    <svg width="38" height="38" viewBox="0 0 36 36" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
      <g transform="translate(-0.5 4)">
        <path d="M4 21v-3.2c0-1.3.8-2.3 2-2.7l3.2-1 3.3-4c.6-.7 1.4-1.1 2.3-1.1h5.4c1 0 1.9.4 2.5 1.1l2.6 3.2 2.3.8c1.4.5 2.4 1.6 2.4 3v3.9c0 .6-.4 1-1 1h-1.6" />
        <path d="M2.6 22h1.2" />
        <path d="M10.6 22h10.8" />
        <path d="M28.4 22h1" />
        <circle cx="8.3" cy="22" r="2.6" />
        <circle cx="23.7" cy="22" r="2.6" />
      </g>
      <path d="M30.2 3.6v6M27.2 6.6h6" strokeWidth="1.8" />
    </svg>
  );
}

export function IconCar({ size = 30 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
      <path d="M4 21v-3.2c0-1.3.8-2.3 2-2.7l3.2-1 3.3-4c.6-.7 1.4-1.1 2.3-1.1h5.4c1 0 1.9.4 2.5 1.1l2.6 3.2 2.3.8c1.4.5 2.4 1.6 2.4 3v3.9c0 .6-.4 1-1 1h-1.6" />
      <path d="M10.6 22h10.8" />
      <circle cx="8.3" cy="22" r="2.6" />
      <circle cx="23.7" cy="22" r="2.6" />
    </svg>
  );
}

export function IconCameraAdd() {
  return (
    <svg width="34" height="34" viewBox="0 0 32 32" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
      <path d="M5 11.5c0-1.1.9-2 2-2h2.6l1.5-2.3c.3-.5.9-.7 1.4-.7h7c.5 0 1.1.2 1.4.7l1.5 2.3H25c1.1 0 2 .9 2 2V23c0 1.1-.9 2-2 2H7c-1.1 0-2-.9-2-2V11.5Z" />
      <circle cx="16" cy="17" r="4.3" />
      <path d="M24 5.5v4M22 7.5h4" strokeWidth="1.6" />
    </svg>
  );
}

export function IconClock() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="12" cy="12" r="8.2" />
      <path d="M12 7.6V12l2.8 1.8" />
    </svg>
  );
}

export function IconCamera() {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
      <path d="M4.2 8.2h2.7l1.3-2h7.6l1.3 2h2.7A1.6 1.6 0 0 1 21.4 9.8v8.2a1.6 1.6 0 0 1-1.6 1.6H4.2a1.6 1.6 0 0 1-1.6-1.6V9.8a1.6 1.6 0 0 1 1.6-1.6Z" />
      <circle cx="12" cy="13.6" r="3.1" />
    </svg>
  );
}
