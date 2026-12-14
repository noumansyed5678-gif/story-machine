import type { Metadata } from "next";
import { Fraunces, Noto_Naskh_Arabic, Noto_Sans_Arabic, Nunito } from "next/font/google";
import "./globals.css";

const storyFont = Fraunces({
  variable: "--font-story",
  subsets: ["latin"],
});

const uiFont = Nunito({
  variable: "--font-ui",
  subsets: ["latin"],
});

// Arabic fonts, used when the page is switched to Arabic.
const storyFontArabic = Noto_Naskh_Arabic({
  variable: "--font-story-ar",
  subsets: ["arabic"],
});

const uiFontArabic = Noto_Sans_Arabic({
  variable: "--font-ui-ar",
  subsets: ["arabic"],
});

export const metadata: Metadata = {
  title: "The Sleepy Story Machine",
  description: "Give it a spark, get a bedtime story to read aloud.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${storyFont.variable} ${uiFont.variable} ${storyFontArabic.variable} ${uiFontArabic.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">{children}</body>
    </html>
  );
}
