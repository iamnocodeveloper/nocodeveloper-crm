import { count, eq, like, sql } from "drizzle-orm";
import type { getDb } from "@/lib/db";
import { schema } from "@/lib/db";
import { newId } from "@/lib/db/ids";
import { addDaysISO, todayInTz, weekdayKeyOf, zonedWallClockToUtc } from "@/lib/time/slots";
import { CURSOS, ETAPAS, INSTITUTO, pesos } from "./datos";

/**
 * Siembra el instituto de demostración en una base VACÍA. Si ya hay un
 * negocio no toca nada: lo que se capture probando la demo se conserva.
 */

type Db = ReturnType<typeof getDb>;

const HORA = 3_600_000;
const TZ = "America/Mexico_City";

type Alumno = {
  phone: string;
  name: string;
  curso: string;
  etapa: string;
  trabaja: string;
  horasAtras: number;
  chat: [dir: "in" | "out", text: string][];
  /** Cita a N días de lunes a viernes, a esa hora. */
  cita?: { dias: number; hora: string };
};

const ALUMNOS: Alumno[] = [
  {
    phone: "5215500010001", name: "Laura Méndez", curso: "auxiliar-enfermeria", etapa: "Cita agendada",
    trabaja: "Cajera, turno matutino", horasAtras: 3, cita: { dias: 1, hora: "18:00" },
    chat: [
      ["in", "Hola, ¿todavía hay lugar en enfermería? Trabajo en las mañanas."],
      ["out", "¡Hola Laura! Sí, quedan lugares. Las clases son de lunes a viernes de 18:00 a 21:00 y empiezan el 1 de febrero."],
      ["in", "Me interesa, ¿puedo ir a conocer?"],
      ["out", "Claro, te agendé una cita de orientación. Trae tu identificación y tu certificado."],
    ],
  },
  {
    phone: "5215500010002", name: "Miguel Ángel Ruiz", curso: "tsu-desarrollo-web", etapa: "Información enviada",
    trabaja: "Repartidor", horasAtras: 6,
    chat: [
      ["in", "¿Necesito saber programar para desarrollo web?"],
      ["out", "No, Miguel: empezamos desde cero. Solo pedimos bachillerato y tu computadora."],
      ["in", "¿Cuánto es al mes?"],
    ],
  },
  {
    phone: "5215500010003", name: "Rosa Elena Vargas", curso: "bachillerato-adultos", etapa: "Documentos en trámite",
    trabaja: "Trabaja en casa", horasAtras: 28,
    chat: [
      ["in", "Ya tengo mi certificado de secundaria, ¿se lo mando por aquí?"],
      ["out", "Sí Rosa, mándanos foto clara por ambos lados y lo revisa control escolar."],
    ],
  },
  {
    phone: "5215500010004", name: "Javier Ortega", curso: "tsu-administracion", etapa: "Visitó el instituto",
    trabaja: "Supervisor de almacén", horasAtras: 50,
    chat: [
      ["out", "Javier, gracias por visitarnos ayer. ¿Te quedó alguna duda?"],
      ["in", "¿Se puede pagar la inscripción en dos partes?"],
    ],
  },
  {
    phone: "5215500010005", name: "Daniela Fuentes", curso: "ingles-adultos", etapa: "Inscrito",
    trabaja: "Recepcionista", horasAtras: 72,
    chat: [
      ["in", "Listo, ya pagué la inscripción de inglés 🙌"],
      ["out", "¡Bienvenida Daniela! Tu examen de ubicación es el 8 de enero a las 19:00."],
    ],
  },
  {
    phone: "5215500010006", name: "Héctor Salinas", curso: "electricidad-residencial", etapa: "Nuevo interesado",
    trabaja: "Albañil", horasAtras: 1,
    chat: [["in", "Buenas noches, ¿el curso de electricidad es nada más fin de semana?"]],
  },
  {
    phone: "5215500010007", name: "Patricia Núñez", curso: "contabilidad-nominas", etapa: "Cita agendada",
    trabaja: "Auxiliar de oficina", horasAtras: 10, cita: { dias: 2, hora: "19:30" },
    chat: [
      ["in", "¿El diplomado de nóminas es 100% en línea?"],
      ["out", "Sí Patricia, martes y jueves de 19:00 a 21:30, en vivo y con grabación."],
      ["in", "Quiero platicar con alguien de admisiones."],
    ],
  },
  {
    phone: "5215500010008", name: "Ernesto Cabrera", curso: "bachillerato-adultos", etapa: "No continúa",
    trabaja: "Turno de noche", horasAtras: 120,
    chat: [
      ["in", "No puedo en las noches, trabajo de velador."],
      ["out", "Entendemos, Ernesto. Te avisaremos si abrimos grupo sabatino."],
    ],
  },
];

const RESPUESTAS: { atajo: string; texto: string }[] = [
  { atajo: "horarios", texto: "Hola {nombre}, nuestras clases son en horario nocturno o sabatino, pensadas para quien trabaja. ¿Qué curso te interesa?" },
  { atajo: "requisitos", texto: "{nombre}, para inscribirte necesitas: identificación, último certificado de estudios, comprobante de domicilio y 2 fotos." },
  { atajo: "cita", texto: "{nombre}, ¿te agendo una orientación? Atendemos de lunes a viernes de 17:00 a 21:00 y sábados de 9:00 a 13:00." },
  { atajo: "becas", texto: "Hay 15% de descuento por inscripción anticipada y 10% por recomendar a un compañero, {nombre}." },
];

const PREGUNTAS: [string, string][] = [
  ["¿En qué horario son las clases?", "En las noches entre semana y, en algunos cursos, sábados por la mañana."],
  ["¿Qué documentos piden?", "Identificación, último certificado de estudios, comprobante de domicilio y 2 fotos."],
  ["¿Hay becas o descuentos?", "15% por inscripción anticipada (antes del 20 de diciembre) y 10% por recomendado."],
  ["¿Puedo pagar en partes?", "La inscripción se puede pagar en dos partes; las mensualidades vencen el día 10."],
  ["¿Puedo estudiar si trabajo?", "Sí: el instituto está pensado para adultos que trabajan."],
  ["¿Cómo agendo una visita?", "Desde la web, en «Cursos», o por WhatsApp. Atendemos L-V 17:00-21:00 y sábados 9:00-13:00."],
];

/** Fecha del N-ésimo día de lunes a viernes a partir de mañana. */
function diaHabil(now: Date, n: number): string {
  let fecha = todayInTz(now, TZ);
  let restantes = n;
  while (restantes > 0) {
    fecha = addDaysISO(fecha, 1);
    const dia = weekdayKeyOf(fecha, TZ);
    if (dia && dia !== "sat" && dia !== "sun") restantes--;
  }
  return fecha;
}

/** La demo nació como «Horizonte»: renombra lo sembrado sin tocar lo demás. */
export async function renombrarDemo(db: Db): Promise<void> {
  const antes = "Instituto Nocturno Horizonte";
  await db
    .update(schema.organization)
    .set({
      name: INSTITUTO,
      metadata: sql`replace(${schema.organization.metadata}, '"name":"Horizonte"', '"name":"NoCodeveloper"')`,
    })
    .where(eq(schema.organization.name, antes));
  await db
    .update(schema.kbEntry)
    .set({ content: sql`replace(${schema.kbEntry.content}, ${antes}, ${INSTITUTO})` })
    .where(like(schema.kbEntry.content, `%${antes}%`));
  await db
    .update(schema.agentProfile)
    .set({ greeting: sql`replace(${schema.agentProfile.greeting}, ${antes}, ${INSTITUTO})` })
    .where(like(schema.agentProfile.greeting, `%${antes}%`));
}

export async function seedEscuela(db: Db): Promise<boolean> {
  const [orgs] = await db.select({ n: count() }).from(schema.organization);
  if ((orgs?.n ?? 0) > 0) return false;

  const now = new Date();
  await db.transaction(async (tx) => {
    const organizationId = newId("organization");
    await tx.insert(schema.organization).values({
      id: organizationId,
      name: INSTITUTO,
      slug: "principal",
      metadata: JSON.stringify({
        branding: { name: "NoCodeveloper", accent: "#4f46e5", currency: "MXN", favicon: null },
      }),
    });

    const etapas = ETAPAS.map((e, i) => ({
      id: newId("stage"), organizationId, name: e.name, kind: e.kind, position: i,
    }));
    await tx.insert(schema.pipelineStage).values(etapas);
    const etapaId = new Map(etapas.map((e) => [e.name, e.id]));

    const tarde = [{ start: "17:00", end: "21:00" }];
    await tx.insert(schema.calendarSettings).values({
      id: newId("calendarSettings"),
      organizationId,
      weeklyHours: {
        mon: tarde, tue: tarde, wed: tarde, thu: tarde, fri: tarde,
        sat: [{ start: "09:00", end: "13:00" }],
      },
      slotMinutes: 30,
      bufferMinutes: 0,
      minNoticeHours: 2,
      maxDaysAhead: 14,
      timezone: TZ,
      connector: "enlace-fijo",
    });

    await tx.insert(schema.agentProfile).values({
      id: newId("agentProfile"),
      organizationId,
      name: "Nocti",
      tone: "Amable, paciente y claro. Trata a la persona de tú.",
      instructions:
        "Orienta a adultos que trabajan sobre los cursos nocturnos y ofrece agendar una orientación. Usa solo precios y fechas del conocimiento.",
      escalationRules:
        "Pasa a una persona si preguntan por revalidación de materias, pagos atrasados o lo piden.",
      greeting: `¡Hola! Soy Nocti, del ${INSTITUTO}. ¿Qué te gustaría estudiar?`,
    });

    await tx.insert(schema.kbEntry).values([
      {
        id: newId("kbEntry"), organizationId, kind: "block" as const,
        content: `${INSTITUTO} (institución ficticia de demostración): estudios superiores en horario nocturno para adultos.`,
      },
      ...CURSOS.map((c) => ({
        id: newId("kbEntry"), organizationId, kind: "qa" as const,
        question: `¿Qué incluye y cuánto cuesta «${c.nombre}»?`,
        answer: `${c.resumen} Duración: ${c.duracion}. Horario: ${c.horario}. Inicio: ${c.inicio}. Modalidad: ${c.modalidad}. Inscripción ${pesos(c.inscripcion)}, mensualidad ${pesos(c.mensualidad)}. Requisitos: ${c.requisitos}`,
      })),
      ...PREGUNTAS.map(([question, answer]) => ({
        id: newId("kbEntry"), organizationId, kind: "qa" as const, question, answer,
      })),
    ]);

    await tx.insert(schema.quickReply).values(
      RESPUESTAS.map((r) => ({ id: newId("quickReply"), organizationId, ...r }))
    );

    let position = 0;
    for (const a of ALUMNOS) {
      const curso = CURSOS.find((c) => c.slug === a.curso)!;
      const contactId = newId("contact");
      await tx.insert(schema.contact).values({
        id: contactId, organizationId, phone: a.phone, waIdentity: a.phone,
        name: a.name, nameSource: "manual",
        notes: `Curso de interés: ${curso.nombre}.`,
        ficha: { curso: curso.nombre, ocupacion: a.trabaja },
      });

      const conversationId = newId("conversation");
      const ultimo = new Date(now.getTime() - a.horasAtras * HORA);
      const ultimoEntrante = a.chat[a.chat.length - 1]![0] === "in";
      await tx.insert(schema.conversation).values({
        id: conversationId, organizationId, contactId,
        lastInboundAt: ultimo, lastMessageAt: ultimo,
        unreadCount: ultimoEntrante ? 1 : 0,
      });
      for (const [i, [dir, text]] of a.chat.entries()) {
        const at = new Date(ultimo.getTime() - (a.chat.length - 1 - i) * 4 * 60_000);
        const id = newId("message");
        await tx.insert(schema.message).values({
          id, organizationId, conversationId,
          waMessageId: `wamid.demo.${id}`,
          direction: dir, type: "text", text,
          status: dir === "in" ? "delivered" : "read",
          origin: "operator", waTimestamp: at, createdAt: at,
        });
      }

      const leadId = newId("lead");
      await tx.insert(schema.lead).values({
        id: leadId, organizationId, contactId,
        stageId: etapaId.get(a.etapa)!, position: position++,
        amountCents: curso.inscripcion * 100, currency: "MXN",
        lastActivityAt: ultimo,
      });

      if (a.cita) {
        const cuando = zonedWallClockToUtc(diaHabil(now, a.cita.dias), a.cita.hora, TZ)!;
        await tx.insert(schema.booking).values({
          id: newId("booking"), organizationId, kind: "session", source: "manual",
          contactId, conversationId, leadId,
          scheduledAt: cuando, durationMinutes: 30, connector: "enlace-fijo",
          notes: `Orientación: ${curso.nombre}`,
        });
      }
    }
  });
  return true;
}
