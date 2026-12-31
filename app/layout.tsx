import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import "./globals.css";
import { Providers } from "./providers";

// Kept in the project so a build never depends on Google answering
const body = localFont({
  variable: "--font-body-face",
  src: "./fonts/SpaceGrotesk.woff2",
  weight: "300 700"
});

const display = localFont({
  variable: "--font-display-face",
  src: [
    { path: "./fonts/BarlowCondensed-Medium.woff2", weight: "500" },
    { path: "./fonts/BarlowCondensed-SemiBold.woff2", weight: "600" },
    { path: "./fonts/BarlowCondensed-Bold.woff2", weight: "700" }
  ]
});

const mono = localFont({
  variable: "--font-code",
  src: "./fonts/JetBrainsMono.woff2",
  weight: "100 800"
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
