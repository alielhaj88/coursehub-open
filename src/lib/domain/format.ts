export const dayKey = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
/** A calendar day ("YYYY-MM-DD") as a local-noon timestamp: formats to that same day in any timezone. */
export const atLocalNoon = (day: string) => `${day}T12:00:00`;
export const fmtDate = (iso: string | Date) => new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });   // "Oct 14, 2026"
export const fmtMonthYear = (iso: string | Date) => new Date(iso).toLocaleDateString("en-US", { month: "short", year: "numeric" });             // "Jun 2026"
export const fmtLongDay = (d: Date) => d.toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" });                     // "Friday, December 4"
export const fmtClock = (sec: number) => `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, "0")}`;                                      // 130 -> "2:10"
export const plural = (n: number, one: string, many = one + "s") => (n === 1 ? one : many);
