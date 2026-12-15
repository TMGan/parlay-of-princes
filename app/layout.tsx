import type { Metadata, Viewport } from "next";
import { Barlow_Condensed, JetBrains_Mono, Space_Grotesk } from "next/font/google";
import "./globals.css";
import { Providers } from "./providers";

const body = Space_Grotesk({
  variable: "--font-body-face",
  subsets: ["latin"],
  weight: ["400", "500", "600"]
});

const display = Barlow_Condensed({
  variable: "--font-display-face",
  subsets: ["latin"],
  weight: ["500", "600", "700"]
});

const mono = JetBrains_Mono({
  variable: "--font-code",
  subsets: ["latin"],
  weight: ["400", "500"]
});

const description =
"A free weekly picks league for friends. Lock three picks and a King Lock against real sportsbook odds and climb the standings.";

export const metadata: Metadata = {
  title: "Parlay of Princes",
  description,
  keywords: ["sports picks", "parlay", "leaderboard", "odds", "fantasy league"],
  metadataBase: new URL("https://parlay-of-princes.example.com"),
  openGraph: {
    title: "Parlay of Princes",
    description,
    url: "https://parlay-of-princes.example.com",
    siteName: "Parlay of Princes",
    type: "website"
  },
  twitter: {
    card: "summary_large_image",
    title: "Parlay of Princes",
    description
  }
};

export const viewport: Viewport = {
  themeColor: "#141415"
};

export default function RootLayout({
  children
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body className={`${body.variable} ${mono.variable} ${display.variable} antialiased min-h-screen bg-background text-foreground`}>
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
