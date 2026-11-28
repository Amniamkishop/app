"use client";

import { Suspense, useEffect, type ReactNode } from "react";
import { usePathname, useRouter } from "next/navigation";
import { backButton, closingBehavior, initFp, isTMA, swipeBehavior, viewport } from "@tma.js/sdk";
import { TelegramAuth } from "./telegram-auth";

export function TelegramProvider({ children }: { children: ReactNode }) {
  return <>{children}<TelegramAuth /><Suspense fallback={null}><TelegramRuntime /></Suspense></>;
}

function TelegramRuntime() {
  const pathname = usePathname();
  const router = useRouter();

  useEffect(() => {
    if (!isTMA()) return;

    const result = initFp();
    if (result._tag === "Left") {
      console.error(result.left);
      return;
    }

    const controller = new AbortController();

    if (closingBehavior.mount.isAvailable()) closingBehavior.mount();
    if (closingBehavior.enableConfirmation.isAvailable()) closingBehavior.enableConfirmation();
    if (swipeBehavior.mount.isAvailable()) swipeBehavior.mount();
    if (swipeBehavior.disableVertical.isAvailable()) swipeBehavior.disableVertical();

    void (async () => {
      if (viewport.mount.isAvailable()) {
        await viewport.mount({ abortSignal: controller.signal, timeout: 5000 });
        if (!controller.signal.aborted && viewport.requestFullscreen.isAvailable()) {
          await viewport.requestFullscreen({ abortSignal: controller.signal, timeout: 5000 });
        } else if (!controller.signal.aborted && viewport.expand.isAvailable()) {
          viewport.expand();
        }
      }
    })().catch((error: unknown) => {
      if (controller.signal.aborted) return;

      // A client can advertise the API version but still reject fullscreen.
      if (
        error instanceof Error &&
        error.name === "FullscreenFailedError" &&
        error.message === "UNSUPPORTED"
      ) {
        if (viewport.expand.isAvailable()) viewport.expand();
        return;
      }

      console.error(error);
    });

    return () => {
      controller.abort();
      closingBehavior.unmount();
      swipeBehavior.unmount();
      result.right();
    };
  }, []);

  useEffect(() => {
    if (!isTMA()) return;
    if (backButton.mount.isAvailable()) backButton.mount();

    if (pathname === "/") {
      if (backButton.hide.isAvailable()) backButton.hide();
    } else if (backButton.show.isAvailable()) {
      backButton.show();
    }

    const off = backButton.onClick.isAvailable()
      ? backButton.onClick(() => router.push("/"))
      : undefined;

    return () => {
      off?.();
      backButton.unmount();
    };
  }, [pathname, router]);

  return null;
}
