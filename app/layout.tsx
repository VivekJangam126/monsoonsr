import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "MonsoonSR: concept demo",
  description:
    "Concept demo of MonsoonSR, a proposed tool that sharpens coarse rainfall forecasts to a 25 km grid. All rainfall data on the page is simulated. No trained model is running.",
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f4f7fb" },
    { media: "(prefers-color-scheme: dark)", color: "#07111e" },
  ],
};

// Runs before first paint so the saved or system theme applies without a flash.
const themeScript = `(function(){try{var s=localStorage.getItem('monsoonsr-theme');var d=s?s==='dark':window.matchMedia('(prefers-color-scheme: dark)').matches;if(d)document.documentElement.classList.add('dark');}catch(e){}})();`;

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className="h-full antialiased" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body className="min-h-full">{children}</body>
    </html>
  );
}
