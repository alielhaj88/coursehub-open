/** Shared by the panel's state (railPref.ts) and the script that sets it before paint (app/theme-script.ts). */
export const STREAK_KEY = "coursehub:streak-panel";
export type StreakChoice = "hidden" | "shown" | null;

/** What someone chose, else hidden for visitors and shown with an account. */
export const streakHidden = (choice: StreakChoice, visitor: boolean) => (choice ? choice === "hidden" : visitor);
