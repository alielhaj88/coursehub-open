import { z } from "zod";

/** A course created in the app by a visitor, sent from their device with the server's seal (see private/device.ts). */
export const LocalCourse = z.object({
  meta: z.record(z.string(), z.unknown()),
  hashes: z.record(z.string(), z.string().max(64)),
  sig: z.string().max(100),
  bodies: z.record(z.string(), z.string().max(80_000)),
}).strict();
export type LocalCourse = z.infer<typeof LocalCourse>;
