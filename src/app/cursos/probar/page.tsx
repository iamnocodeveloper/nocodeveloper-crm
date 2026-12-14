"use client";

import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

type Mensaje = { id: string; direction: "in" | "out"; text: string | null };

const IDEAS = ["¿Qué cursos hay en la noche?", "Trabajo todo el día, ¿puedo estudiar?", "¿Cuánto cuesta enfermería?"];

export default function ProbarPage() {
  const [mensajes, setMensajes] = useState<Mensaje[]>([]);
  const [texto, setTexto] = useState("");
  const [aviso, setAviso] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);
  const fin = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const leer = () =>
      fetch("/api/demo/chat")
        .then((r) => r.json())
        .then((d: { mensajes?: Mensaje[] }) => d.mensajes && setMensajes(d.mensajes))
        .catch(() => {});
    void leer();
    const t = setInterval(leer, 5000);
    return () => clearInterval(t);
  }, []);

  // Con llaves: en navegadores nuevos scrollIntoView devuelve una promesa y React
  // la tomaría como función de limpieza.
  useEffect(() => {
    void fin.current?.scrollIntoView({ block: "nearest" });
  }, [mensajes.length]);

  async function enviar(mensaje: string) {
    if (!mensaje.trim() || enviando) return;
    setEnviando(true);
    setTexto("");
    setAviso(null);
    setMensajes((m) => [...m, { id: "enviando", direction: "in", text: mensaje }]);
    try {
      const r = await fetch("/api/demo/chat", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ mensaje }),
      });
      const d = (await r.json()) as { mensajes?: Mensaje[]; aviso?: string | null };
      if (d.mensajes) setMensajes(d.mensajes);
      setAviso(d.aviso ?? null);
    } catch {
      setAviso("No se pudo enviar. Intenta de nuevo.");
    } finally {
      setEnviando(false);
    }
  }

  return (
    <div className="mx-auto max-w-lg">
      <h1 className="font-serif text-3xl italic">Habla con el asistente</h1>
      <p className="mt-1 text-sm text-text-2">
        Escribe como si fueras un alumno. La conversación aparece en la Bandeja del personal. No usa
        WhatsApp.
      </p>

      <div className="mt-4 h-[46dvh] overflow-y-auto rounded-2xl border border-border p-4">
        {mensajes.length === 0 && <p className="text-sm text-text-3">Todavía no hay mensajes.</p>}
        {mensajes.map((m) => (
          <div key={m.id} className={`mb-2 flex ${m.direction === "in" ? "justify-end" : "justify-start"}`}>
            <p
              className={`max-w-[85%] whitespace-pre-wrap rounded-2xl px-3.5 py-2 text-sm ${
                m.direction === "in" ? "bg-brand text-brand-fg" : "bg-subtle"
              }`}
            >
              {m.text}
            </p>
          </div>
        ))}
        {enviando && <p className="text-sm text-text-3">Escribiendo…</p>}
        <div ref={fin} />
      </div>
      {aviso && <p className="mt-2 text-sm text-destructive">{aviso}</p>}

      <div className="mt-3 flex flex-wrap gap-2">
        {IDEAS.map((i) => (
          <button
            key={i}
            type="button"
            onClick={() => void enviar(i)}
            className="rounded-full border border-border-strong px-3 py-1.5 text-xs text-text-2 hover:text-foreground"
          >
            {i}
          </button>
        ))}
      </div>

      <form
        className="mt-3 flex gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          void enviar(texto);
        }}
      >
        <Input
          value={texto}
          onChange={(e) => setTexto(e.target.value)}
          maxLength={500}
          placeholder="Escribe tu pregunta…"
          aria-label="Tu mensaje"
        />
        <Button type="submit" disabled={enviando}>
          Enviar
        </Button>
      </form>
    </div>
  );
}
