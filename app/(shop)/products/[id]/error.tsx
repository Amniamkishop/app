"use client";

export default function ProductError({ reset }: { reset: () => void }) {
  return <main className="space-y-4 p-8 text-center"><p role="alert">Не удалось загрузить товар.</p><button type="button" onClick={reset} className="rounded-full bg-primary px-6 py-3 font-semibold text-primary-foreground">Попробовать снова</button></main>;
}
