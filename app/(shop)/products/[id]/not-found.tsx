import Link from "next/link";

export default function ProductNotFound() {
  return <main className="space-y-4 p-8 text-center"><h1 className="text-xl font-bold">Товар недоступен</h1><p className="text-muted-foreground">Возможно, он закончился или был скрыт.</p><Link href="/" className="inline-flex rounded-full bg-primary px-6 py-3 font-semibold text-primary-foreground">В каталог</Link></main>;
}
