import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono, Barlow_Semi_Condensed } from "next/font/google";
import "./globals.css";
import { themeScript } from "./theme-script";
import { Splash, splashScript } from "@/components/shell/Splash";
import { Providers } from "@/components/providers";
import { loadAllCourses } from "@/lib/content/load";

const geist = Geist({ subsets: ["latin"], variable: "--font-geist" });
const geistMono = Geist_Mono({ subsets: ["latin"], variable: "--font-geist-mono" });
const barlow = Barlow_Semi_Condensed({ subsets: ["latin"], weight: ["500", "600"], variable: "--font-barlow" });

const DESCRIPTION = "Your courses, your progress, on your own map.";
// Link previews need absolute image URLs: the production domain on Vercel, this deployment's URL on previews.
const host = process.env.VERCEL_ENV === "production" ? process.env.VERCEL_PROJECT_PRODUCTION_URL : process.env.VERCEL_URL;

export const metadata: Metadata = {
  metadataBase: new URL(host ? `https://${host}` : `http://localhost:${process.env.PORT ?? 3000}`),
  title: { default: "CourseHub", template: "%s · CourseHub" },
  description: DESCRIPTION,
  applicationName: "CourseHub",
  appleWebApp: { capable: true, title: "CourseHub", statusBarStyle: "black-translucent" },
  openGraph: { type: "website", siteName: "CourseHub", title: "CourseHub", description: DESCRIPTION },
  twitter: { card: "summary_large_image", title: "CourseHub", description: DESCRIPTION },
};
export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#FBFBFA" },
    { media: "(prefers-color-scheme: dark)", color: "#0A0A0B" },
  ],
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning className={`${geist.variable} ${geistMono.variable} ${barlow.variable}`}>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
        <script dangerouslySetInnerHTML={{ __html: splashScript }} />
      </head>
      <body>
        <Splash />
        <Providers courses={loadAllCourses()}>{children}</Providers>
      </body>
    </html>
  );
}
