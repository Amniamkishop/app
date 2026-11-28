import type { ReactNode } from "react";

export function ShopPlaceholder({ icon, title, description }: { icon: ReactNode; title: string; description: string }) {
  return (
    <main className="flex flex-1 items-center justify-center bg-muted px-6 py-16">
      <section className="mx-auto max-w-sm text-center">
        <div className="mx-auto mb-6 flex size-20 items-center justify-center rounded-3xl border border-border bg-card/90 text-4xl text-primary shadow-sm">{icon}</div>
        <h1 className="text-2xl font-semibold tracking-tight text-foreground">{title}</h1>
        <p className="mt-3 text-sm leading-6 text-muted-foreground">{description}</p>
      </section>
    </main>
  );
}
