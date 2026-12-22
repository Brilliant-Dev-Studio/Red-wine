import type { Metadata, Viewport } from "next";
import { Archivo, Noto_Sans_Myanmar, Poppins } from "next/font/google";
import { RegisterPwa } from "./_components/register-pwa";
import "./globals.css";

const archivo = Archivo({
  variable: "--font-archivo",
  subsets: ["latin"],
  axes: ["wdth"],
});

// Landing page Latin + numerals. Pairs with Noto Sans Myanmar's round forms.
const poppins = Poppins({
  variable: "--font-poppins",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
});

// Noto Sans Myanmar: even, rounded strokes in four weights. Its marks stack
// far above and below the line, so it needs generous leading and zero
// tracking (see .lp in globals.css) — tight leading is what clipped it before.
const myanmar = Noto_Sans_Myanmar({
  variable: "--font-myanmar",
  subsets: ["myanmar"],
  weight: ["400", "500", "600", "700"],
});

export const viewport: Viewport = { themeColor: "#c2164f" };

export const metadata: Metadata = {
  applicationName: "EasyPOS",
  appleWebApp: { capable: true, title: "EasyPOS", statusBarStyle: "default" },
  title: "EasyPOS — လက်လီဆိုင် နဲ့ အွန်လိုင်းရှော့ပ်အတွက် POS",
  description:
    "လက်လီဆိုင် နဲ့ အွန်လိုင်းရှော့ပ်တွေအတွက် POS — အရောင်း၊ အွန်လိုင်း အော်ဒါ၊ stock၊ ဝန်ထမ်း တစ်နေရာတည်းမှာ။",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${archivo.variable} ${poppins.variable} ${myanmar.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col font-sans">
        <RegisterPwa />
        {children}
      </body>
    </html>
  );
}
