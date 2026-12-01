import "@cloudscape-design/global-styles/index.css";
import "./globals.css";
import type { Metadata } from "next";
import { Noto_Sans } from "next/font/google";
import Providers from "./providers";

const noto = Noto_Sans({ subsets: ["latin"], weight: ["400", "500", "600", "700"], variable: "--font-noto" });

export const metadata: Metadata = {
  title: "Route 53 | Global",
  description: "A functional clone of the Amazon Route 53 console (demo project).",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={noto.variable}>
      <body>
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
