"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

/** El QR cambia cada pocos segundos: se vuelve a pedir la página. */
export function Refrescar() {
  const router = useRouter();
  useEffect(() => {
    const t = setInterval(() => router.refresh(), 3000);
    return () => clearInterval(t);
  }, [router]);
  return null;
}
