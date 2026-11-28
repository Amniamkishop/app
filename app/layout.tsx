import type {
  Metadata,
  Viewport
} from "next";
import {
  Geist,
  Geist_Mono
} from "next/font/google";
import "./globals.css";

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
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">
        {children}
      </body>
    </html>
  );
}
