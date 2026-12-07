import type { Metadata } from "next";
import { Callback } from "@/components/settings/Callback";

export const metadata: Metadata = { title: "Signing in" };

export default function CallbackPage() {
  return <Callback />;
}
