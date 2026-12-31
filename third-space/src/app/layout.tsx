import type { Metadata, Viewport } from "next";
import { Bricolage_Grotesque, Poppins } from "next/font/google";
import "./globals.css";
import { isLegalGateOpen, siteUrl } from "@/config/site";
import { getDict } from "@/lib/locale";

// One family for everything (the design file: Poppins with Devanagari support, free under the OFL).
// "optional": the font never swaps in late, so slow connections get no layout shift (it is cached for the next page).
const poppins = Poppins({
  variable: "--font-poppins",
  subsets: ["latin", "devanagari"],
  weight: ["400", "500", "600", "700"],
  display: "optional",
});

// Headings: Bricolage Grotesque (free, SIL OFL), a wide bold grotesque for the large display type. Body and Devanagari stay in Poppins.
const bricolage = Bricolage_Grotesque({
  variable: "--font-bricolage",
  subsets: ["latin"],
  weight: ["600", "700", "800"],
  display: "swap", // the large headlines are the look of the site, so they must not be skipped on a first visit (next/font sizes the fallback to match, so little moves)
});

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getDict();
  return {
    metadataBase: new URL(siteUrl()),
    title: { default: t.home.metaTitle, template: "%s" },
    description: t.home.metaDescription,
    openGraph: { siteName: "THIRD SPACE", locale: "en_IN", type: "website" },
  };
}

export const viewport: Viewport = { themeColor: "#5B5CE2", width: "device-width", initialScale: 1 };

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const { locale } = await getDict();
  return (
    <html lang={locale === "hi" ? "hi-Latn" : "en-IN"} className={`${poppins.variable} ${bricolage.variable}`}>
      <body className="min-h-dvh font-sans" data-gate={isLegalGateOpen() ? "open" : "closed"}>
        {children}
      </body>
    </html>
  );
}
