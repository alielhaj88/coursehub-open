const P = {
  course: '<path d="M4 1.9 6.15 5.6h-4.3z"/><path d="m6.9 6.9 2.3 2.2"/><circle cx="11.4" cy="11.2" r="2.35"/>',
  today: '<rect x="2.5" y="3.25" width="11" height="10.25" rx="2"/><path d="M2.5 6.75h11M5.5 1.75v3M10.5 1.75v3"/>',
  library: '<path d="M3.5 12.5V3.25a1 1 0 0 1 1-1h8v9.25h-8a1 1 0 0 0 0 2.5h8"/>',
  trophy: '<path d="M5 2.5h6V6a3 3 0 0 1-6 0zM5 3.75H2.75v.75A2.5 2.5 0 0 0 5.1 7M11 3.75h2.25v.75A2.5 2.5 0 0 1 10.9 7M8 9v3.5M5.5 13.5h5"/>',
  practice: '<circle cx="8" cy="8" r="5.75"/><path d="M8 2.25a5.75 5.75 0 0 1 5.75 5.75"/><circle cx="8" cy="8" r="1.75"/>',
  cards: '<rect x="2.25" y="4.25" width="9" height="9.5" rx="1.5"/><path d="M5 2.25h7.25a1.5 1.5 0 0 1 1.5 1.5V11"/>',
  code: '<path d="m5.5 4.5-3.5 3.5 3.5 3.5M10.5 4.5l3.5 3.5-3.5 3.5M9 3 7 13"/>',
  steps: '<path d="M2.5 13.5h3.5v-3.5h3.5v-3.5h3.5v-4"/>',
  search: '<circle cx="7" cy="7" r="4.5"/><path d="m10.5 10.5 3 3"/>',
  settings: '<path d="M2.5 5h5.5M11.5 5h2M2.5 11h2M8 11h5.5"/><circle cx="9.75" cy="5" r="1.75"/><circle cx="6.25" cy="11" r="1.75"/>',
  video: '<rect x="1.75" y="3.75" width="9" height="8.5" rx="1.5"/><path d="m10.75 7 3.5-2v6l-3.5-2"/>',
  reading: '<path d="M8 4.25c-1.4-1-3.2-1.5-5.5-1.5v9.5c2.3 0 4.1.5 5.5 1.5 1.4-1 3.2-1.5 5.5-1.5v-9.5c-2.3 0-4.1.5-5.5 1.5zM8 4.25v9.5"/>',
  quiz: '<circle cx="8" cy="8" r="5.75"/><path d="M6.4 6.3a1.7 1.7 0 0 1 3.2.6c0 1.1-1.6 1.4-1.6 2.4M8 11.1v.05"/>',
  hint: '<path d="M6 11.25h4M6.5 13.5h3M6 11.25c0-1.5-2-2.3-2-4.75a4 4 0 0 1 8 0c0 2.45-2 3.25-2 4.75"/>',
  exercise: '<path d="m9.5 3.5 3 3M3 13l.7-3.1 7.1-7.1a1.4 1.4 0 0 1 2 0l.4.4a1.4 1.4 0 0 1 0 2l-7.1 7.1z"/>',
  user: '<circle cx="8" cy="5.5" r="2.5"/><path d="M3 13.5c.8-2.4 2.7-3.5 5-3.5s4.2 1.1 5 3.5"/>',
  gift: '<rect x="2.5" y="6" width="11" height="7.5" rx="1"/><path d="M2.5 9h11M8 6v7.5M8 6C6.6 3.2 4.4 3.4 4.7 5c.2.9 3.3 1 3.3 1zm0 0c1.4-2.8 3.6-2.6 3.3-1-.2.9-3.3 1-3.3 1z"/>',
  cert: '<circle cx="8" cy="6.5" r="4"/><path d="M5.6 9.7 4.75 14 8 12.4l3.25 1.6-.85-4.3"/><circle cx="8" cy="6.5" r="1.6"/>',
  right: '<path d="m6.5 4 4 4-4 4"/>',
  left: '<path d="m9.5 4-4 4 4 4"/>',
  down: '<path d="m4 6.5 4 4 4-4"/>',
  arrowRight: '<path d="M3 8h10M9 4l4 4-4 4"/>',
  external: '<path d="M9.5 2.5h4v4M13.5 2.5 8 8M12 9.5v3a1 1 0 0 1-1 1H3.5a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1h3"/>',
  check: '<path d="m3.5 8.5 3 3 6-7"/>',
  x: '<path d="m4 4 8 8M12 4l-8 8"/>',
  plus: '<path d="M8 3v10M3 8h10"/>',
  lock: '<rect x="3" y="7" width="10" height="6.5" rx="1.5"/><path d="M5.5 7V5a2.5 2.5 0 0 1 5 0v2"/>',
  grip: '<circle cx="6" cy="4" r=".6"/><circle cx="10" cy="4" r=".6"/><circle cx="6" cy="8" r=".6"/><circle cx="10" cy="8" r=".6"/><circle cx="6" cy="12" r=".6"/><circle cx="10" cy="12" r=".6"/>',
  chat: '<path d="M2.5 4.25a1.5 1.5 0 0 1 1.5-1.5h8a1.5 1.5 0 0 1 1.5 1.5v5.5a1.5 1.5 0 0 1-1.5 1.5H7.25L4.5 13.5v-2.25a2 2 0 0 1-2-2z"/><path d="M5.5 6h5M5.5 8.25h3"/>',
  bot: '<rect x="3.25" y="5" width="9.5" height="7.5" rx="2.5"/><path d="M8 5V3.25M1.75 7.75v2M14.25 7.75v2"/><circle cx="8" cy="2.4" r=".7" fill="currentColor" stroke="none"/><circle cx="6" cy="8.75" r=".85" fill="currentColor" stroke="none"/><circle cx="10" cy="8.75" r=".85" fill="currentColor" stroke="none"/>',
  send: '<path d="M8 13V3.25M4 7.25l4-4 4 4"/>',
  stop: '<rect x="4.5" y="4.5" width="7" height="7" rx="1.5" fill="currentColor" stroke="none"/>',
  sidebar: '<rect x="2.25" y="2.75" width="11.5" height="10.5" rx="2.25"/><path d="M6.25 2.75v10.5"/>',
  note: '<path d="M3.5 2.5h6l3 3v8h-9zM9.5 2.5v3h3M5.5 8.5h5M5.5 11h3.5"/>',
  edit: '<path d="M10 3.5 12.5 6M3 13l.6-2.9L10.9 2.8a1 1 0 0 1 1.4 0l.9.9a1 1 0 0 1 0 1.4L5.9 12.4z"/>',
  sun: '<circle cx="8" cy="8" r="2.75"/><path d="M8 1.75v1.5M8 12.75v1.5M1.75 8h1.5M12.75 8h1.5M3.6 3.6l1 1M11.4 11.4l1 1M3.6 12.4l1-1M11.4 4.6l1-1"/>',
  moon: '<path d="M13 9.6A5.5 5.5 0 0 1 6.4 3a5.5 5.5 0 1 0 6.6 6.6z"/>',
  share: '<path d="M8 2.5v8M5 5.5l3-3 3 3M3.5 9v3.5a1 1 0 0 0 1 1h7a1 1 0 0 0 1-1V9"/>',
  download: '<path d="M8 2.5v8M5 7.5l3 3 3-3M3 13.5h10"/>',
  more: '<circle cx="3.5" cy="8" r=".75"/><circle cx="8" cy="8" r=".75"/><circle cx="12.5" cy="8" r=".75"/>',
  flag: '<path d="M3.5 14V2.5M3.5 3h8l-1.5 2.75L11.5 8.5h-8"/>',
  play: '<path d="M5 3.4v9.2a.6.6 0 0 0 .9.5l7.3-4.6a.6.6 0 0 0 0-1L5.9 2.9a.6.6 0 0 0-.9.5z" fill="currentColor" stroke="none"/>',
  refresh: '<path d="M13 4v3h-3M3 12V9h3M12.3 7A4.5 4.5 0 0 0 4.1 5.5M3.7 9a4.5 4.5 0 0 0 8.2 1.5"/>',
  database: '<ellipse cx="8" cy="3.75" rx="5" ry="1.75"/><path d="M3 3.75v8.5c0 1 2.2 1.75 5 1.75s5-.8 5-1.75v-8.5M3 8c0 1 2.2 1.75 5 1.75S13 9 13 8"/>',
  archive: '<rect x="2.5" y="2.75" width="11" height="3.25" rx="1"/><path d="M3.5 6v6.5a1 1 0 0 0 1 1h7a1 1 0 0 0 1-1V6M6.5 9h3"/>',
  sort: '<path d="M2.5 4.5h11M4.5 8h7M6.5 11.5h3"/>',
  videoOff: '<path d="M7 3.75h2.25a1.5 1.5 0 0 1 1.5 1.5v2.1M10.75 10.6v.15a1.5 1.5 0 0 1-1.5 1.5h-6a1.5 1.5 0 0 1-1.5-1.5v-5.5a1.5 1.5 0 0 1 1.3-1.49M10.75 7l3.5-2v6l-2.1-1.2M2 2l12 12"/>',
  wifiOff: '<path d="M2 2l12 12M5.2 8.6a4 4 0 0 1 2.3-1M10.2 7.9c.4.2.7.4 1 .7M2.8 6.2a7.5 7.5 0 0 1 2-1.3M8.6 4.3c1.7.2 3.3.9 4.6 2M7 11.2a1.5 1.5 0 0 1 2 0"/>',
} as const;

export type IconName = keyof typeof P;

export function Icon({ name, className, title }: { name: IconName; className?: string; title?: string }) {
  return (
    <svg
      className={className ? `ic ${className}` : "ic"}
      viewBox="0 0 16 16"
      aria-hidden={title ? undefined : true}
      role={title ? "img" : undefined}
      dangerouslySetInnerHTML={{ __html: (title ? `<title>${title}</title>` : "") + P[name] }}
    />
  );
}

export const typeIcon = { video: "video", mixed: "video", reading: "reading", check: "quiz", exercise: "exercise" } as const;
export const typeLabel = { video: "Video", mixed: "Video + reading", reading: "Reading", check: "Check", exercise: "Exercise" } as const;
