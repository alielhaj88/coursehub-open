import "@/styles/screens/cert.css";
import { Brand } from "@/components/logo";

export default function CertificateNotFound() {
  return (
    <div className="pub">
      <header className="pub-top"><Brand /><span>Personal course record</span></header>
      <main className="pub-main"><div className="pub-msg"><h1>This certificate doesn&apos;t exist.</h1></div></main>
    </div>
  );
}
