import type { Metadata } from "next";
import { Trophies } from "@/components/trophies/Trophies";

export const metadata: Metadata = { title: "Trophies" };

export default function TrophiesPage() {
  return <Trophies />;
}
