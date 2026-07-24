import { Space_Grotesk, Inter, IBM_Plex_Mono, Geist, Noto_Sans } from "next/font/google";
import "./globals.css";
import { cn } from "@/lib/utils";

const notoSansHeading = Noto_Sans({subsets:['latin'],variable:'--font-heading'});

const geist = Geist({subsets:['latin'],variable:'--font-sans'});

const display = Space_Grotesk({
  subsets: ["latin"],
  variable: "--font-display",
  weight: ["500", "700"],
});

const body = Inter({
  subsets: ["latin"],
  variable: "--font-body",
  weight: ["400", "500", "600"],
});

const mono = IBM_Plex_Mono({
  subsets: ["latin"],
  variable: "--font-mono",
  weight: ["400", "500"],
});

export const metadata = {
  title: "Pemantau Lowongan — Sistem Informasi",
  description:
    "Daftar lowongan magang Sistem Informasi dari MagangHub Kemnaker, diperbarui otomatis.",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html
      lang="id"
      className={cn(display.variable, body.variable, mono.variable, "font-sans", geist.variable, notoSansHeading.variable)}>
      <body>{children}</body>
    </html>
  );
}
