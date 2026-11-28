import type { ReactNode } from "react";
import { TelegramProvider } from "./telegram-provider";
import { Toaster } from "@/components/ui/toast";

export function AppProvider({ children }: { children: ReactNode }) {
  return <TelegramProvider><Toaster>{children}</Toaster></TelegramProvider>;
}
