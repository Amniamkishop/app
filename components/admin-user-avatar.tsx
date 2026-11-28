"use client";

import Image from "next/image";
import { useState } from "react";
import { IoPersonOutline } from "react-icons/io5";

export function AdminUserAvatar({ src }: { src: string | null }) {
  const [failed, setFailed] = useState<string | null>(null);
  return (
    <div className="flex size-9 items-center justify-center overflow-hidden rounded-full bg-secondary text-secondary-foreground">
      {src && src !== failed ? <Image src={src} width={36} height={36} alt="Аватар пользователя" unoptimized className="size-full object-cover" onError={() => setFailed(src)} /> : <IoPersonOutline className="size-5" aria-label="Нет аватарки" />}
    </div>
  );
}
