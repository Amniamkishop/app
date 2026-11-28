"use client";

import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import { IoAddOutline, IoCameraOutline, IoChevronBack, IoChevronForward, IoCloseOutline, IoStarOutline } from "react-icons/io5";

export type ProductPhoto = { id: string; url: string; file?: File };

export function ProductPhotoPicker({ photos, onChange, disabled }: { photos: ProductPhoto[]; onChange: (photos: ProductPhoto[]) => void; disabled: boolean }) {
  const fileInput = useRef<HTMLInputElement>(null);
  const blobs = useRef(new Set<string>());
  const [selected, setSelected] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const active = Math.min(selected, Math.max(0, photos.length - 1));
  const photo = photos[active];
  useEffect(() => () => { for (const url of blobs.current) URL.revokeObjectURL(url); }, []);

  function add(files: FileList | null) {
    if (!files || disabled) return;
    setError(null);
    if (photos.length + files.length > 10) { setError("Можно добавить до 10 фотографий."); return; }
    const selectedFiles = Array.from(files);
    if (selectedFiles.some((file) => !["image/jpeg", "image/png", "image/webp", "image/avif"].includes(file.type))) { setError("Выберите фотографии JPG, PNG, WebP или AVIF."); return; }
    if (selectedFiles.some((file) => file.size > 10 * 1024 * 1024)) { setError("Каждая фотография должна быть не больше 10 МБ."); return; }
    const added = selectedFiles.map((file) => { const url = URL.createObjectURL(file); blobs.current.add(url); return { id: crypto.randomUUID(), url, file }; });
    onChange([...photos, ...added]);
    if (!photos.length) setSelected(0);
  }

  return <div className="min-w-0 space-y-3">
    <input ref={fileInput} type="file" accept="image/jpeg,image/png,image/webp,image/avif" multiple disabled={disabled} className="sr-only" tabIndex={-1} aria-label="Выбрать фотографии товара" onChange={(event) => { add(event.target.files); event.target.value = ""; }} />
    <div className="relative overflow-hidden rounded-[1.75rem] border border-border/60 bg-muted/45">
      {photo ? <>
        <div className="relative aspect-[4/3] w-full"><Image src={photo.url} alt={active === 0 ? "Главная фотография товара" : `Фото товара ${active + 1}`} fill unoptimized sizes="(max-width: 768px) 100vw, 640px" className="object-contain p-4 sm:p-6" /></div>
        <span className="absolute top-4 left-4 rounded-full bg-background/90 px-3 py-1.5 text-xs font-medium shadow-sm backdrop-blur">{active === 0 ? "Обложка" : `Фото ${active + 1}`} · {photos.length}</span>
        <button type="button" disabled={disabled} aria-label="Убрать выбранную фотографию" onClick={() => {
          if (blobs.current.has(photo.url)) { URL.revokeObjectURL(photo.url); blobs.current.delete(photo.url); }
          onChange(photos.filter((_, index) => index !== active));
          setSelected(Math.max(0, active - 1));
        }} className="absolute top-3 right-3 flex size-10 items-center justify-center rounded-full bg-background/90 text-foreground shadow-sm backdrop-blur hover:bg-background focus-visible:outline-2 focus-visible:outline-ring disabled:opacity-40"><IoCloseOutline className="size-5" /></button>
        {photos.length > 1 && <>
          <button type="button" aria-label="Предыдущее фото" disabled={disabled || active === 0} onClick={() => setSelected(active - 1)} className="absolute top-1/2 left-3 flex size-10 -translate-y-1/2 items-center justify-center rounded-full bg-background/90 shadow-sm disabled:opacity-30"><IoChevronBack /></button>
          <button type="button" aria-label="Следующее фото" disabled={disabled || active === photos.length - 1} onClick={() => setSelected(active + 1)} className="absolute top-1/2 right-3 flex size-10 -translate-y-1/2 items-center justify-center rounded-full bg-background/90 shadow-sm disabled:opacity-30"><IoChevronForward /></button>
        </>}
        {active > 0 && <button type="button" disabled={disabled} onClick={() => { onChange([photo, ...photos.filter((_, index) => index !== active)]); setSelected(0); }} className="absolute bottom-4 left-1/2 flex -translate-x-1/2 items-center gap-2 whitespace-nowrap rounded-full bg-background/95 px-4 py-2 text-xs font-medium shadow-sm disabled:opacity-40"><IoStarOutline />Сделать обложкой</button>}
      </> : <button type="button" disabled={disabled} onClick={() => fileInput.current?.click()} className="flex min-h-80 w-full flex-col items-center justify-center gap-3 px-6 py-8 text-center transition-colors hover:bg-muted/70 focus-visible:outline-2 focus-visible:-outline-offset-4 focus-visible:outline-ring disabled:opacity-50">
        <span className="mb-2 flex size-16 items-center justify-center rounded-2xl border border-border/60 bg-background shadow-sm"><IoCameraOutline className="size-8 text-foreground/80" /></span>
        <span className="text-lg font-semibold tracking-tight">Добавить фотографии</span>
        <span className="max-w-60 text-sm leading-6 text-muted-foreground">Выберите из галереи.<br />Первое фото станет обложкой товара.</span>
        <span className="mt-3 rounded-full bg-primary px-5 py-2.5 text-sm font-medium text-primary-foreground">Выбрать фото</span>
      </button>}
    </div>
    {photos.length > 0 && <div className="flex w-full min-w-0 max-w-full snap-x snap-proximity gap-2 overflow-x-auto overscroll-x-contain px-1 py-2 [scrollbar-width:thin]" role="region" tabIndex={0} aria-label="Фотографии товара — прокрутите, чтобы увидеть остальные">
      {photos.map((item, index) => <button type="button" key={item.id} disabled={disabled} aria-label={index === 0 ? "Показать обложку" : `Показать фото ${index + 1}`} aria-pressed={active === index} onClick={() => setSelected(index)} className="relative size-18 shrink-0 snap-start overflow-hidden rounded-2xl border border-border bg-muted ring-offset-2 ring-offset-card aria-pressed:ring-2 aria-pressed:ring-primary focus-visible:outline-2 focus-visible:outline-ring disabled:opacity-50">
        <Image src={item.url} alt="" fill sizes="72px" unoptimized className="object-cover" />{index === 0 && <span className="absolute right-1 bottom-1 rounded-full bg-background/95 p-1"><IoStarOutline className="size-3" /></span>}
      </button>)}
      {photos.length < 10 && <button type="button" disabled={disabled} aria-label="Добавить ещё фотографии" onClick={() => fileInput.current?.click()} className="flex size-18 shrink-0 snap-start items-center justify-center rounded-2xl border border-dashed border-border bg-background text-muted-foreground hover:bg-muted focus-visible:outline-2 focus-visible:outline-ring"><IoAddOutline className="size-6" /></button>}
    </div>}
    <div className="flex justify-between gap-3 px-1 text-xs text-muted-foreground"><span>JPG, PNG, WebP, AVIF · до 10 МБ</span><span>{photos.length}/10</span></div>
    {error && <p role="alert" className="px-1 text-sm text-destructive">{error}</p>}
  </div>;
}
