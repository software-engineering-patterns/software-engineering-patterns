---
title: Parálisis por análisis
slug: parálisis-por-análisis
category: anti-patterns
kind: anti-pattern
summary: Un equipo sigue analizando, modelando y debatiendo en busca de un diseño completo y correcto, y nunca avanza lo suficiente en la construcción como para aprender qué necesita de verdad.
aliases:
  - Sobreanálisis
  - Analysis Paralysis
  - Paralysis by analysis
  - Overanalysis
tags:
  - project-management
  - decision-making
  - process
  - agile
related:
  - gran-diseño-por-adelantado
  - spike
  - tiempo-acotado
  - esqueleto-ambulante
  - producto-mínimo-viable
  - registro-de-decisiones-de-arquitectura
  - diseño-por-comité
  - discusión-del-cobertizo-para-bicicletas
---
# Parálisis por análisis

## Resumen

La [parálisis por análisis](https://en.wikipedia.org/wiki/Analysis_paralysis) ocurre cuando un proyecto pasa tanto tiempo intentando entender y especificar el problema por completo que nunca empieza a resolverlo, o empieza tan tarde que el análisis ya está obsoleto cuando llega el código. Los documentos de requisitos crecen, los modelos se hacen más abstractos, cada decisión abre tres preguntas nuevas, y la confianza del equipo baja en lugar de subir. El trabajo parece responsable, porque es cuidadoso, pero no produce retroalimentación, y sin retroalimentación el análisis deja de converger.

Brown, Malveau, McCormick y Mowbray ubican su raíz en la creencia de que el problema se puede conocer por completo de antemano: que con suficiente análisis, puedes dejar bien el diseño antes de escribir cualquier código. En la mayor parte del software, las cosas más importantes que aprendes vienen de construir y entregar, así que el análisis sin construcción termina dando vueltas en el mismo lugar.

## También conocido como

Sobreanálisis, y «muerte por planificación» en la conversación. La frase es anterior al software; describe la toma de decisiones individual y organizacional en general. En el software está muy ligada a las fases pesadas por adelantado, como una etapa extendida de requisitos o de diseño en un [modelo en cascada](https://en.wikipedia.org/wiki/Waterfall_model).

Mantenla separada de sus vecinos. El [Gran diseño por adelantado](../gran-diseño-por-adelantado/) es un *método*: hacer el diseño antes de la construcción. La parálisis por análisis es el *modo de fallo* en el que esa fase de diseño nunca termina. La [Discusión del cobertizo para bicicletas](../discusión-del-cobertizo-para-bicicletas/) es pasar un tiempo desproporcionado en decisiones triviales; la parálisis por análisis puede involucrar decisiones importantes que simplemente nunca se toman. El [Diseño por comité](../diseño-por-comité/) trata de demasiadas personas dándole forma a un diseño; a menudo causa parálisis por análisis, pero una sola persona perfeccionista puede producir parálisis por su cuenta.

## Síntomas

- **La fase de análisis se sigue extendiendo.** Los hitos de «requisitos completos» o «arquitectura aprobada» se recorren una y otra vez, mientras no existe software que funcione.
- **Los documentos crecen, las decisiones no.** La especificación tiene cientos de páginas, pero las preguntas clave (qué base de datos, qué clientes primero, cuál es el flujo central) siguen «abiertas».
- **Los modelos se hacen más abstractos con el tiempo.** En lugar de describir el problema en sus propios términos, el diseño se convierte en frameworks genéricos que «gestionarán cualquier caso». Esta deriva hacia la abstracción es una de las señales más fiables.
- **Las preguntas nuevas llegan más rápido que las respuestas.** Cada revisión plantea casos límite que requieren más análisis, y nadie tiene la autoridad ni los criterios para decir «es suficiente».
- **Miedo a lo irreversible.** Cada decisión se trata como permanente, así que cada decisión necesita más evidencia.
- **Se proponen spikes pero no se hacen.** La gente debate qué mostraría un prototipo en lugar de construir uno en una tarde.
- **El equipo no puede hacer una demo de nada.** Los interesados han visto diapositivas y diagramas, pero nada que funcione.
- **Los requisitos originales ya están desactualizados** antes de que se apruebe el análisis, así que el análisis vuelve a empezar.

## Causas

- **El supuesto de que el problema se puede conocer por completo.** Los problemas de software a menudo son [problemas perversos](https://en.wikipedia.org/wiki/Wicked_problem): solo los entiendes probando soluciones. El análisis por sí solo no puede cerrar esa brecha.
- **El miedo a la culpa.** En las organizaciones que castigan los errores visibles, el análisis interminable es un lugar seguro donde esconderse. Un diseño que nunca se termina nunca está equivocado.
- **Ningún dueño de las decisiones.** Cuando nadie es responsable de tomar una decisión, el consenso se convierte en el umbral, y el consenso sobre preguntas abiertas rara vez llega. La dinámica del [Diseño por comité](../diseño-por-comité/) lo empeora.
- **El perfeccionismo.** El objetivo pasa a ser el mejor diseño posible en lugar de un diseño lo bastante bueno para aprender de él. Aplica el antiguo dicho de que [lo perfecto es enemigo de lo bueno](https://en.wikipedia.org/wiki/Perfect_is_the_enemy_of_good).
- **Contratos y compuertas de aprobación.** Los contratos de precio fijo y las compuertas por fase que requieren una especificación completa empujan a los equipos a seguir especificando hasta que cada riesgo esté «cubierto».
- **Inexperiencia con la entrega incremental.** Los equipos que nunca han entregado una porción delgada e iterado pueden no creer que funcione, así que se refugian en el análisis.
- **Alcance poco claro.** Si nadie ha decidido qué entra en la primera versión, hay que analizar cada funcionalidad posible.

## Consecuencias

- **Sin retroalimentación, no hay aprendizaje.** Solo descubres que las personas usuarias querían algo distinto, o que la tecnología elegida no aguanta la carga, después de construir. Retrasar la construcción retrasa ese descubrimiento.
- **Se queman el calendario y el presupuesto sin producto.** Los proyectos con parálisis por análisis pueden consumir grandes cantidades de tiempo y dinero y después cancelarse antes de entregar nada.
- **Diseños sobregeneralizados.** El análisis que intenta cubrir cada caso produce frameworks y puntos de extensión que nadie necesita, lo que es [generalidad especulativa](../generalidad-especulativa/) a escala arquitectónica.
- **La moral se desploma.** Los ingenieros quieren construir. Meses de reuniones sin código causan frustración y rotación.
- **Implementación apresurada.** Cuando la fecha límite por fin obliga a empezar, la fase de construcción se comprime, y el análisis cuidadoso se abandona bajo presión, a veces convirtiendo el proyecto en una [Marcha de la muerte](../marcha-de-la-muerte/).
- **Se erosiona la confianza de los interesados.** Los patrocinadores que solo han visto documentos durante un año difícilmente le van a dar al equipo el beneficio de la duda cuando lleguen los problemas.

## Ejemplo

Una red de clínicas quiere reserva de citas en línea. Seis meses después, la «arquitectura» consiste en interfaces cuidadosamente revisadas para cada caso que el equipo pudo imaginar. Nada las implementa.

```typescript
// scheduling-core.ts, version 14 of the design. No implementations exist yet.

/** Any schedulable thing: doctors, rooms, equipment, telehealth links, future robots. */
export interface Resource<TAttributes extends Record<string, unknown> = Record<string, unknown>> {
  id: string;
  kind: string;
  attributes: TAttributes;
  calendars: CalendarSource[];
}

/** Pluggable calendar providers, including ones we have not chosen yet. */
export interface CalendarSource {
  provider: string;
  sync(strategy: "push" | "pull" | "hybrid" | "event-sourced"): Promise<void>;
}

/** Rules engine so clinics can configure booking logic without code. */
export interface BookingRule {
  priority: number;
  appliesTo(context: BookingContext): boolean;
  evaluate(context: BookingContext): RuleOutcome;
}

export interface BookingContext {
  tenant: TenantConfig;
  locale: string;
  currency: string;               // for a future paid-booking feature
  timezoneStrategy: "patient" | "clinic" | "resource" | "utc";
  requestedResources: Resource[];
  constraints: Constraint[];      // generic constraint language, still under review
}

export type RuleOutcome = { allow: boolean; reasons: string[]; alternatives?: BookingContext[] };
export interface Constraint { expression: string } // syntax TBD, see open issue #212
export interface TenantConfig { id: string; featureFlags: Record<string, boolean> }
```

Cada interfaz aquí es defendible por sí sola. Juntas muestran el problema: el diseño anticipa multitenencia, pagos, múltiples proveedores de calendario y un lenguaje de restricciones, pero nadie ha reservado una sola cita. Las preguntas abiertas sobre las zonas horarias y la sintaxis de las restricciones llevan semanas «en revisión» porque nadie sabe cómo los pacientes y las recepcionistas reales van a usar el sistema. Mientras tanto, las clínicas siguen tomando reservas por teléfono.

## Solución refactorizada

Brown y sus colegas recomiendan el desarrollo incremental e iterativo: analiza lo suficiente para empezar, entrega una pieza pequeña y deja que lo que aprendas guíe la siguiente ronda de análisis. La práctica moderna te da herramientas específicas.

- **Construye un [Esqueleto ambulante](../esqueleto-ambulante/).** Un flujo delgado, de punta a punta, desplegado. Convierte las preguntas de diseño abstractas en preguntas concretas.
- **Haz un [Spike](../spike/)** para cada incógnita arriesgada: un experimento corto y desechable que responda una sola pregunta.
- **Aplica [Tiempo acotado](../tiempo-acotado/) al análisis.** Dale a cada decisión un presupuesto fijo. Cuando se acabe, decide con lo que sabes.
- **Clasifica las decisiones por su reversibilidad.** La carta de 2015 de Jeff Bezos a los accionistas de Amazon distingue las decisiones de Tipo 1 (puertas de un solo sentido, difíciles de revertir, que valen un análisis cuidadoso) de las decisiones de Tipo 2 (puertas de dos sentidos, baratas de revertir, que toman rápido los grupos pequeños). La mayoría de las decisiones de software son de Tipo 2.
- **Registra las decisiones** en un [Registro de decisiones de arquitectura](../registro-de-decisiones-de-arquitectura/), para que una decisión se pueda tomar con supuestos conocidos y revisarse después sin reabrirlo todo.
- **Entrega un [Producto mínimo viable](../producto-mínimo-viable/)** a personas usuarias reales, y deja que su comportamiento responda las preguntas que el análisis no pudo.

Aquí está el esqueleto ambulante para la clínica: una clínica, un tipo de médico, una zona horaria, ningún motor de reglas. Funciona, se le puede hacer una demo y se puede poner frente a una recepcionista esta semana.

```typescript
export interface Slot { doctorId: string; start: Date; durationMinutes: number }
export interface Appointment { id: string; patientId: string; slot: Slot; bookedAt: Date }

export class BookingService {
  private readonly appointments = new Map<string, Appointment>();

  constructor(
    private readonly openingHours: { startHour: number; endHour: number },
    private readonly clock: () => Date = () => new Date(),
  ) {}

  availableSlots(doctorId: string, day: Date, durationMinutes = 20): Slot[] {
    const slots: Slot[] = [];
    for (let h = this.openingHours.startHour; h < this.openingHours.endHour; h++) {
      for (let m = 0; m + durationMinutes <= 60; m += durationMinutes) {
        const start = new Date(day);
        start.setHours(h, m, 0, 0);
        const slot = { doctorId, start, durationMinutes };
        if (start > this.clock() && !this.isTaken(slot)) slots.push(slot);
      }
    }
    return slots;
  }

  book(patientId: string, slot: Slot): Appointment {
    if (this.isTaken(slot)) throw new Error("Slot no longer available");
    const appointment: Appointment = { id: crypto.randomUUID(), patientId, slot, bookedAt: this.clock() };
    this.appointments.set(appointment.id, appointment);
    return appointment;
  }

  private isTaken(slot: Slot): boolean {
    return [...this.appointments.values()].some(
      (a) => a.slot.doctorId === slot.doctorId && a.slot.start.getTime() === slot.start.getTime(),
    );
  }
}

// Decisions are explicit, timeboxed, and marked by how hard they are to undo.
export interface Decision {
  question: string;
  decision: string;
  reversible: boolean;
  revisitWhen: string;
}

export const decisions: Decision[] = [
  { question: "Time zone handling", decision: "Clinic local time only", reversible: true, revisitWhen: "First clinic outside the current time zone" },
  { question: "Rules engine", decision: "None; hard-code the one clinic's rules", reversible: true, revisitWhen: "Three clinics need different rules" },
  { question: "Patient data store", decision: "Managed relational database in-region", reversible: false, revisitWhen: "Compliance review each year" },
];

// Usage
const service = new BookingService({ startHour: 9, endHour: 12 });
const tomorrow = new Date(Date.now() + 86_400_000);
const [first] = service.availableSlots("dr_okafor", tomorrow);
if (first) console.log(service.book("pat_1043", first));
```

El esqueleto es ingenuo, y ese es el punto. En una semana de uso real, el equipo va a saber si los pacientes cancelan más de lo esperado, si las recepcionistas necesitan sobrerreservar y si las citas de 20 minutos tienen sentido. Esos hallazgos deciden cuál de las catorce versiones del diseño antiguo valía algo. Fíjate en que la única decisión de Tipo 1, dónde viven los datos de los pacientes, recibió un análisis cuidadoso; todo lo demás se decidió rápido y se marcó como reversible.

## Cuándo usarlo

Un análisis largo y cuidadoso antes de construir es la decisión correcta en unas cuantas situaciones, y en esas es diligencia, no parálisis:

- **Decisiones irreversibles y de alto riesgo.** La residencia de los datos de salud o financieros regulados, los contratos de APIs públicas con muchos consumidores externos y el hardware físico que se envía a los clientes merecen un análisis profundo.
- **Sistemas críticos para la seguridad.** La aviónica, los dispositivos médicos y la señalización ferroviaria tienen procesos de análisis y certificación por buenas razones.
- **Problemas bien entendidos con requisitos fijos.** Cuando estás reimplementando un protocolo conocido o una regulación que ya está escrita, el análisis converge porque el problema se puede conocer.
- **Experimentos muy caros.** Cuando construir un prototipo cuesta más que pensar, pensar primero es más barato.

Incluso entonces, el análisis debería tener un criterio de salida claro, para que termine.

## Cuándo no usarlo

- **Productos y mercados nuevos.** Las personas usuarias y los requisitos se desconocen, y solo entregar los va a revelar.
- **Decisiones reversibles.** La elección del framework, las fronteras internas entre módulos y la mayoría de las selecciones de tecnología se pueden cambiar. Decide rápido y revisa con datos.
- **Cuando nada funciona después de semanas de trabajo.** Eso por sí solo es una señal para dejar de analizar y construir un esqueleto.
- **Cuando las preguntas nuevas superan a las respuestas.** Un análisis que diverge no va a converger por sí solo; un spike o un prototipo sí.
- **Cuando el equipo está debatiendo qué mostraría un prototipo.** Construye el prototipo.

## Patrones relacionados

- [Gran diseño por adelantado](../gran-diseño-por-adelantado/): el método cuyo modo de fallo es este.
- [Spike](../spike/): un experimento corto que reemplaza el debate con evidencia.
- [Tiempo acotado](../tiempo-acotado/): un presupuesto fijo que obliga a tomar una decisión.
- [Esqueleto ambulante](../esqueleto-ambulante/): la implementación de punta a punta más pequeña, que aterriza el diseño en la realidad.
- [Producto mínimo viable](../producto-mínimo-viable/): aprender de las personas usuarias en lugar de los documentos.
- [Registro de decisiones de arquitectura](../registro-de-decisiones-de-arquitectura/): hace explícitas y revisables las decisiones, para que parezcan menos definitivas.
- [Diseño por comité](../diseño-por-comité/): una causa frecuente, cuando nadie puede decidir solo.
- [Discusión del cobertizo para bicicletas](../discusión-del-cobertizo-para-bicicletas/): el fallo relacionado de gastar el esfuerzo de análisis en trivialidades.

## Referencias y lecturas adicionales

- William J. Brown, Raphael C. Malveau, Hays W. «Skip» McCormick III y Thomas J. Mowbray, *AntiPatterns: Refactoring Software, Architectures, and Projects in Crisis*, Wiley, 1998. La entrada original de Analysis Paralysis.
- Kent Beck con Cynthia Andres, *Extreme Programming Explained: Embrace Change*, 2.ª edición, Addison-Wesley, 2004. El diseño incremental y los ciclos cortos de retroalimentación como alternativa al análisis por adelantado.
- Mary Poppendieck y Tom Poppendieck, *Lean Software Development: An Agile Toolkit*, Addison-Wesley, 2003. «Decide lo más tarde posible» y el pensamiento en opciones.
- Martin Fowler, «Is Design Dead?», martinfowler.com. <https://martinfowler.com/articles/designDead.html>
- Martin Fowler, «Yagni», martinfowler.com. <https://martinfowler.com/bliki/Yagni.html>
- Alistair Cockburn, *Crystal Clear: A Human-Powered Methodology for Small Teams*, Addison-Wesley, 2004. Introduce el esqueleto ambulante.
- Jeff Bezos, carta de 2015 a los accionistas, Amazon.com, Inc., 2016. Las decisiones de Tipo 1 y de Tipo 2.
- Michael Nygard, «Documenting Architecture Decisions», Cognitect, 2011. <https://cognitect.com/blog/2011/11/15/documenting-architecture-decisions>
- Wikipedia, «Analysis paralysis». <https://en.wikipedia.org/wiki/Analysis_paralysis>
