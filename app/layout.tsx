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
  title: "EasyPOS",
  // Only the public pages in the sitemap opt into indexing.
  robots: { index: false, follow: false },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="my"
      suppressHydrationWarning
      className={`${archivo.variable} ${poppins.variable} ${myanmar.variable} h-full antialiased`}
    >
      <head>
        {/* Resolve before first paint. Only the login and shop shells consume these attributes. */}
        <script dangerouslySetInnerHTML={{ __html: `(function(){
          var root=document.documentElement, mode;
          try { mode=localStorage.getItem('easypos.appearance'); } catch {}
          if(mode!=='light' && mode!=='dark') mode='system';
          root.dataset.appearance=mode;
          root.dataset.theme=mode==='system'?(matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light'):mode;
        })()` }} />
      </head>
      <body className="min-h-full flex flex-col font-sans">
        <RegisterPwa />
        {children}
      </body>
    </html>
  );
}
