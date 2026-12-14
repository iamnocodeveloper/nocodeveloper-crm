import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import QRCode from "qrcode";
import { abrirHilo, guardarMensaje } from "./hilo";
import { pensarRespuesta } from "./ia";
import { institutoId } from "./agendar";

/**
 * WhatsApp por QR con Baileys, SOLO para la demo y con un número de prueba. Es
 * una conexión no oficial: WhatsApp puede bloquear el número. Por eso la IA
 * contesta únicamente a los números que el dueño escriba.
 */

const DIR = path.join(process.env.MEDIA_DIR ? path.dirname(process.env.MEDIA_DIR) : ".", "baileys");
const AUTH = path.join(DIR, "sesion");
const AJUSTES = path.join(DIR, "ajustes.json");

export type EstadoQr = "apagado" | "conectando" | "esperando_qr" | "conectado";

type Socket = Awaited<ReturnType<typeof crearSocket>>;

type Sesion = {
  sock: Socket | null;
  estado: EstadoQr;
  qr: string | null;
  numero: string | null;
  generacion: number;
};

const g = globalThis as unknown as { __demoQr?: Sesion };
const sesion: Sesion = (g.__demoQr ??= {
  sock: null, estado: "apagado", qr: null, numero: null, generacion: 0,
});

export type AjustesQr = { iaActiva: boolean; numeros: string[] };

export async function leerAjustes(): Promise<AjustesQr> {
  try {
    return JSON.parse(await readFile(AJUSTES, "utf8")) as AjustesQr;
  } catch {
    return { iaActiva: false, numeros: [] };
  }
}

export async function guardarAjustes(a: AjustesQr): Promise<void> {
  await mkdir(DIR, { recursive: true });
  await writeFile(AJUSTES, JSON.stringify(a));
}

export function estadoQr() {
  return { estado: sesion.estado, qr: sesion.qr, numero: sesion.numero };
}

async function crearSocket() {
  const baileys = await import("baileys");
  const { state, saveCreds } = await baileys.useMultiFileAuthState(AUTH);
  const sock = baileys.makeWASocket({
    auth: state,
    browser: baileys.Browsers.appropriate("Chrome"),
    markOnlineOnConnect: false,
    syncFullHistory: false,
  });
  sock.ev.on("creds.update", saveCreds);
  return sock;
}

export async function conectarQr(): Promise<void> {
  if (sesion.estado !== "apagado") return;
  sesion.estado = "conectando";
  const generacion = ++sesion.generacion;
  try {
    const sock = await crearSocket();
    const { DisconnectReason } = await import("baileys");
    sesion.sock = sock;

    sock.ev.on("connection.update", (u) => {
      if (generacion !== sesion.generacion) return;
      if (u.qr) {
        void QRCode.toDataURL(u.qr, { margin: 1, width: 320 }).then((img) => {
          sesion.qr = img;
          sesion.estado = "esperando_qr";
        });
      }
      if (u.connection === "open") {
        sesion.estado = "conectado";
        sesion.qr = null;
        sesion.numero = sock.user?.id.split(/[:@]/)[0] ?? null;
      }
      if (u.connection === "close") {
        const codigo = (u.lastDisconnect?.error as { output?: { statusCode?: number } } | undefined)
          ?.output?.statusCode;
        sesion.sock = null;
        sesion.qr = null;
        sesion.numero = null;
        sesion.estado = "apagado";
        if (codigo === DisconnectReason.loggedOut) {
          void rm(AUTH, { recursive: true, force: true });
        } else if (codigo === DisconnectReason.restartRequired) {
          void conectarQr();
        }
      }
    });

    sock.ev.on("messages.upsert", ({ messages, type }) => {
      if (type !== "notify") return;
      for (const m of messages) {
        void recibir(m).catch((err) => console.warn(`[demo-qr] mensaje sin procesar: ${err}`));
      }
    });
  } catch (err) {
    console.error(`[demo-qr] no pude conectar: ${err}`);
    sesion.estado = "apagado";
  }
}

type Entrante = {
  key: { remoteJid?: string | null; remoteJidAlt?: string | null; fromMe?: boolean | null; id?: string | null };
  message?: { conversation?: string | null; extendedTextMessage?: { text?: string | null } | null } | null;
  pushName?: string | null;
};

async function recibir(m: Entrante): Promise<void> {
  const jid = m.key.remoteJid ?? "";
  // Solo chats de persona a persona: ni grupos, ni estados, ni canales.
  if (m.key.fromMe || !(jid.endsWith("@s.whatsapp.net") || jid.endsWith("@lid"))) return;
  const texto = m.message?.conversation ?? m.message?.extendedTextMessage?.text;
  if (!texto) return;
  const organizationId = await institutoId();
  if (!organizationId) return;

  const conNumero = jid.endsWith("@lid") ? (m.key.remoteJidAlt ?? "") : jid;
  const phone = conNumero.endsWith("@s.whatsapp.net") ? conNumero.split(/[:@]/)[0]! : null;
  const hilo = await abrirHilo({
    organizationId, waIdentity: `qr:${jid}`, phone, nombre: m.pushName || phone || "WhatsApp",
  });
  const nuevo = await guardarMensaje({
    organizationId, conversationId: hilo.conversationId, direccion: "in",
    texto: texto.slice(0, 4000), waMessageId: `qr.${m.key.id}`,
  });
  if (!nuevo || !hilo.aiEnabled) return;

  const ajustes = await leerAjustes();
  const permitido = phone && ajustes.numeros.some((n) => phone.endsWith(n));
  if (!ajustes.iaActiva || !permitido) return;

  const r = await pensarRespuesta(organizationId, hilo.conversationId);
  if (!r.ok) return;
  await new Promise((ok) => setTimeout(ok, 2000));
  await enviarQr(jid, r.texto);
  await guardarMensaje({
    organizationId, conversationId: hilo.conversationId, direccion: "out", texto: r.texto, ia: true,
  });
}

export async function enviarQr(jid: string, texto: string): Promise<void> {
  if (!sesion.sock || sesion.estado !== "conectado") throw new Error("WhatsApp por QR desconectado");
  await sesion.sock.sendMessage(jid, { text: texto });
}

export async function desconectarQr(): Promise<void> {
  const sock = sesion.sock;
  sesion.generacion++;
  sesion.sock = null;
  sesion.estado = "apagado";
  sesion.qr = null;
  sesion.numero = null;
  await sock?.logout().catch(() => {});
  await rm(AUTH, { recursive: true, force: true });
}

/** Al arrancar: si ya había sesión guardada, reconecta sin pedir el QR. */
export async function reanudarQr(): Promise<void> {
  try {
    await readFile(path.join(AUTH, "creds.json"));
  } catch {
    return;
  }
  await conectarQr();
}
