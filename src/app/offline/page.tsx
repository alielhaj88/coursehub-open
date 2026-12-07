import type { Metadata } from "next";
import { Icon } from "@/components/icons";
import { Brand } from "@/components/logo";
import { RetryButton } from "./RetryButton";
import "@/styles/screens/offline.css";

export const metadata: Metadata = { title: "Offline" };

export default function OfflinePage() {
  return (
    <main className="offline">
      <div className="offline-brand"><Brand /></div>
      <section className="panel offline-card" aria-labelledby="offline-h">
        <span className="offline-ic">
          <Icon name="wifiOff" />
        </span>
        <h1 id="offline-h">You&rsquo;re offline.</h1>
        <p>Lessons you&rsquo;ve opened are still here; videos need a connection.</p>
        <div className="offline-actions">
          <RetryButton />
        </div>
      </section>
    </main>
  );
}
