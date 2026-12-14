/** La demo de escuela solo existe con `DEMO_ESCUELA=on`. */
export function demoEscuela(): boolean {
  return process.env.DEMO_ESCUELA === "on";
}

/** Correos que pueden quedarse como dueños de la demo (vacío = cualquiera). */
export function puedeSerDueno(email: string | null | undefined): boolean {
  const lista = (process.env.DEMO_OWNER_EMAILS ?? "")
    .split(",")
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);
  if (lista.length === 0) return true;
  return lista.includes((email ?? "").trim().toLowerCase());
}
