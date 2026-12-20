/** Which shell item a pathname belongs to: "today" | "library" | "practice" | "trophies" | "settings" | a course id. */
export function activeFromPath(pathname: string | null): string | undefined {
  if (!pathname || pathname === "/") return "today";
  const [first, second] = pathname.split("/").filter(Boolean);
  if (first === "courses" && second) return second;
  if (first === "import") return "library";
  if (first === "library" || first === "trophies" || first === "settings" || first === "practice") return first;
  return undefined;
}

export const initials = (name: string) => {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return "";
  const a = parts[0][0], b = parts.length > 1 ? parts[parts.length - 1][0] : "";
  return (a + b).toUpperCase();
};
