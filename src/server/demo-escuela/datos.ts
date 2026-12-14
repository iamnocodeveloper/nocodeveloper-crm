/**
 * DEMO «Instituto Nocturno NoCodeveloper»: estudios superiores en horario de noche
 * para adultos. Institución ficticia; precios y fechas son de ejemplo.
 */

export const INSTITUTO = "Instituto Nocturno NoCodeveloper";

export type Curso = {
  slug: string;
  nombre: string;
  area: string;
  nivel: string;
  duracion: string;
  horario: string;
  inicio: string;
  modalidad: "Presencial" | "Semipresencial" | "En línea";
  mensualidad: number;
  inscripcion: number;
  cupos: number;
  requisitos: string;
  resumen: string;
};

export const CURSOS: Curso[] = [
  {
    slug: "bachillerato-adultos",
    nombre: "Bachillerato para adultos",
    area: "Educación media superior",
    nivel: "Bachillerato",
    duracion: "18 meses",
    horario: "Lun a jue, 19:00 – 22:00",
    inicio: "11 de enero de 2027",
    modalidad: "Semipresencial",
    mensualidad: 1450,
    inscripcion: 900,
    cupos: 25,
    requisitos: "18 años cumplidos y certificado de secundaria.",
    resumen: "Termina la preparatoria sin dejar de trabajar y abre la puerta a la universidad.",
  },
  {
    slug: "tsu-administracion",
    nombre: "Técnico Superior en Administración",
    area: "Negocios",
    nivel: "Técnico superior",
    duracion: "2 años",
    horario: "Lun a jue, 18:30 – 21:30",
    inicio: "18 de enero de 2027",
    modalidad: "Presencial",
    mensualidad: 2200,
    inscripcion: 1500,
    cupos: 30,
    requisitos: "Bachillerato terminado.",
    resumen: "Gestión de equipos, finanzas y operación de pequeñas y medianas empresas.",
  },
  {
    slug: "tsu-desarrollo-web",
    nombre: "Técnico Superior en Desarrollo Web",
    area: "Tecnología",
    nivel: "Técnico superior",
    duracion: "2 años",
    horario: "Lun, mié y vie, 19:00 – 22:00",
    inicio: "18 de enero de 2027",
    modalidad: "Semipresencial",
    mensualidad: 2600,
    inscripcion: 1500,
    cupos: 20,
    requisitos: "Bachillerato terminado y computadora propia.",
    resumen: "Programación, bases de datos e inteligencia artificial aplicada, desde cero.",
  },
  {
    slug: "auxiliar-enfermeria",
    nombre: "Auxiliar de Enfermería",
    area: "Salud",
    nivel: "Técnico",
    duracion: "15 meses",
    horario: "Lun a vie, 18:00 – 21:00",
    inicio: "1 de febrero de 2027",
    modalidad: "Presencial",
    mensualidad: 2400,
    inscripcion: 1700,
    cupos: 24,
    requisitos: "Secundaria o bachillerato, examen de admisión y certificado médico.",
    resumen: "Cuidados básicos, primeros auxilios y prácticas en clínica.",
  },
  {
    slug: "contabilidad-nominas",
    nombre: "Contabilidad y Nóminas",
    area: "Negocios",
    nivel: "Diplomado",
    duracion: "6 meses",
    horario: "Mar y jue, 19:00 – 21:30",
    inicio: "12 de enero de 2027",
    modalidad: "En línea",
    mensualidad: 1600,
    inscripcion: 800,
    cupos: 35,
    requisitos: "Manejo básico de hojas de cálculo.",
    resumen: "Registro contable, impuestos y cálculo de nómina con casos reales.",
  },
  {
    slug: "ingles-adultos",
    nombre: "Inglés para adultos",
    area: "Idiomas",
    nivel: "Curso (6 niveles)",
    duracion: "4 meses por nivel",
    horario: "Lun y mié, 19:00 – 21:00",
    inicio: "11 de enero de 2027",
    modalidad: "Semipresencial",
    mensualidad: 950,
    inscripcion: 400,
    cupos: 18,
    requisitos: "Ninguno: se hace examen de ubicación.",
    resumen: "Grupos pequeños, mucha conversación y enfoque en el trabajo.",
  },
  {
    slug: "electricidad-residencial",
    nombre: "Electricidad residencial",
    area: "Oficios",
    nivel: "Curso técnico",
    duracion: "5 meses",
    horario: "Vie 18:00 – 22:00 y sáb 9:00 – 13:00",
    inicio: "15 de enero de 2027",
    modalidad: "Presencial",
    mensualidad: 1300,
    inscripcion: 600,
    cupos: 16,
    requisitos: "18 años cumplidos.",
    resumen: "Instalaciones seguras en casa y negocio, con taller práctico.",
  },
];

export function cursoPorSlug(slug: string | undefined): Curso | undefined {
  return CURSOS.find((c) => c.slug === slug);
}

export const pesos = (n: number) => `$${n.toLocaleString("es-MX")} MXN`;

export const ETAPA_INFO = "Información enviada";

export const ETAPAS: { name: string; kind: "open" | "won" | "lost" }[] = [
  { name: "Nuevo interesado", kind: "open" },
  { name: ETAPA_INFO, kind: "open" },
  { name: "Cita agendada", kind: "open" },
  { name: "Visitó el instituto", kind: "open" },
  { name: "Documentos en trámite", kind: "open" },
  { name: "Inscrito", kind: "won" },
  { name: "No continúa", kind: "lost" },
];
