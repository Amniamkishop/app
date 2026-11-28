import type {
  Metadata,
  Viewport
} from "next";
import {
  Geist,
  Geist_Mono
} from "next/font/google";
import "./globals.css";
import { AppProvider } from "@/provider";
import { Suspense } from "react";
import { BottomNavigation } from "@/components/bottom-navigation";
import { AppHeader } from "@/components/app-header";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
  viewportFit: "cover",
};

export const metadata: Metadata = {
  title: {
    default: "Amniamki Shop - Вейп-шоп с доставкой",
    template: "%s | Amniamki Shop",
  },
  description: "Купить электронные сигареты, вейпы, pod-системы, жидкости и аксессуары с быстрой доставкой. Оригинальная продукция, честные цены, помощь в подборе.",
  keywords: [
    "вейп шоп",
    "купить вейп",
    "электронные сигареты",
    "pod системы",
    "жидкости для вейпа",
    "испарители",
    "картриджи",
    "вейп с доставкой",
  ],
  authors: [{ name: "Amniamki Shop" }],
  creator: "Amniamki Shop",
  publisher: "Amniamki Shop",
  metadataBase: new URL("https://amniamkishop.com"), // заменить на реальный домен
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={`${geistSans.variable} ${geistMono.variable} h-full overscroll-none antialiased`}
    >
      <head>
        <script
          id="restore-color-theme"
          dangerouslySetInnerHTML={{ __html: `try { document.documentElement.classList.toggle("dark", localStorage.getItem("theme") === "dark"); } catch {}` }}
        />
      </head>
      <body className="min-h-full flex flex-col overscroll-none">
        <AppProvider>
          <div className="flex flex-1 flex-col bg-muted text-foreground pb-[calc(96px+env(safe-area-inset-bottom,0px))]">
            <AppHeader className="fixed z-50 mt-10" />
            <div className="mt-34">
              {children}
            </div>
          </div>
          <Suspense fallback={null}>
            <BottomNavigation />
          </Suspense>
        </AppProvider>
      </body>
    </html>
  );
}

