---
title: Ritmo sostenible
slug: ritmo-sostenible
category: organizational
kind: pattern
summary: Planifica y trabaja a un ritmo que el equipo pueda mantener de forma indefinida, y trata las horas extra regulares como síntoma de un problema de planificación y no como su solución.
aliases:
  - Semana de 40 horas
  - Trabajo con energía
  - Ritmo constante
  - Sustainable Pace
  - 40-hour week
  - Energized work
  - Constant pace
tags:
  - agile
  - extreme-programming
  - planning
  - team-health
related:
  - marcha-de-la-muerte
  - desarrollador-héroe
  - límite-de-trabajo-en-curso
  - tiempo-acotado
  - retrospectiva
  - agregar-personas-a-un-proyecto-retrasado
  - encuesta-de-experiencia-de-desarrollo
  - presupuesto-de-errores
---
# Ritmo sostenible

## Resumen

El ritmo sostenible significa que el equipo se compromete solo con el trabajo que puede terminar en un horario normal, semana tras semana, y trata las jornadas largas como una excepción que investigar, no como una palanca de la que tirar. Las personas cansadas escriben más bugs, toman peores decisiones y terminan yéndose, así que el ritmo más rápido a largo plazo es uno constante. La práctica viene de Extreme Programming, donde empezó como la «semana de 40 horas».

## También conocido como

Semana de 40 horas (40-hour week, el nombre original en la primera edición de *Extreme Programming Explained*); trabajo con energía (energized work, el nombre de la segunda edición); ritmo constante (constant pace, de los principios del Manifiesto Ágil).

## Intención

Maximizar la entrega de un equipo a lo largo de meses y años, no hasta la siguiente fecha límite, manteniendo la carga de trabajo dentro de los límites que permiten a las personas pensar con claridad, aprender, descansar y quedarse.

## Problema

Un equipo de fintech está a tres semanas de una fecha de lanzamiento anunciada a la prensa. El backlog es el doble de lo que cabe. La directora pide «un último empujón»: noches y un día de fin de semana hasta el lanzamiento. La primera semana, la producción sube de forma visible. La segunda semana, la tasa de defectos sube; un script de migración se ejecuta contra la base de datos equivocada a las 23:00 y cuesta un día deshacerlo. La tercera semana, la gente está irritable, las revisiones de código se convierten en sellos de aprobación automática y dos ingenieros están enfermos. El equipo entrega a tiempo, con una larga lista de bugs conocidos y un código lleno de atajos.

Después del lanzamiento, la crisis «temporal» no termina, porque ahora hay que corregir los bugs y los atajos mientras la siguiente funcionalidad ya está prometida. En seis meses, los dos ingenieros con más experiencia se fueron. Sus reemplazos necesitan meses para ser productivos. El rendimiento del equipo un año después es menor que antes del empujón, y nadie conecta una cosa con la otra.

La trampa es que las horas extra producen una ganancia visible a corto plazo y una pérdida invisible a largo plazo. Los responsables ven más horas y más commits esta semana. No ven los defectos, el retrabajo, el conocimiento perdido y la rotación que llegan después, atribuidos a otras causas.

## Contexto y fuerzas

- **Las fechas límite son reales.** Algunas fechas (un cambio regulatorio, una feria comercial, un contrato) no se pueden mover, y los equipos necesitan alguna forma de cumplirlas.
- **Las horas no son producción.** El trabajo del conocimiento depende de la concentración y del criterio, y ambos se degradan con la fatiga mucho antes de que la gente lo note.
- **Las horas extra esconden los errores de planificación.** Si el plan solo funciona con semanas de 60 horas, el plan está mal, y las horas extra evitan que alguien lo descubra.
- **Los efectos llegan con retraso.** Los defectos, la [deuda técnica](https://en.wikipedia.org/wiki/Technical_debt) y las renuncias aparecen semanas o meses después de las jornadas largas que los causaron.
- **El heroísmo se recompensa.** Las organizaciones a menudo elogian a la persona que pasó la noche en vela para corregir la caída, lo que le enseña a todos que se valora el agotamiento.
- **Las personas son distintas.** Quienes cuidan de otros, quienes tienen condiciones de salud y quienes están en otras zonas horarias pagan un precio más alto por una cultura de estar siempre conectado.

## Solución

Haz del horario normal de trabajo la restricción de la planificación, y protégelo con prácticas explícitas:

- **Planifica según la capacidad medida, no según la esperanza.** Usa el rendimiento reciente real del equipo (velocidad, o elementos completados por semana) para decidir con cuánto comprometerse. Deja holgura para interrupciones, soporte y aprendizaje. Planificar al 100 % de las horas teóricas garantiza horas extra.
- **Recorta alcance, no sueño.** Cuando el trabajo no cabe, negocia el alcance o la fecha. La persona dueña de producto reordena el backlog para que el trabajo más valioso se haga primero, y lo que quede en la fecha límite sea lo menos valioso.
- **Permite una semana de horas extra, nunca dos.** La regla de Beck en la primera edición de *Extreme Programming Explained* era que puedes trabajar horas extra una semana, pero una segunda semana seguida señala un problema que las horas extra no van a resolver.
- **Limita el trabajo en curso.** Un [Límite de trabajo en curso](../límite-de-trabajo-en-curso/) evita que el equipo empiece más de lo que puede terminar, que es la ruta más común a que todos estén ocupados de forma permanente y nada se termine.
- **Haz visible la sobrecarga.** Sigue señales a nivel de equipo (alertas fuera de horario, despliegues en fin de semana, trabajo arrastrado de una iteración a otra) y discútelas en la [Retrospectiva](../retrospectiva/).
- **Reparte la carga.** Rota la guardia de forma justa, evita los puntos únicos de conocimiento y no dejes que un solo [Desarrollador héroe](../desarrollador-héroe/) absorba cada emergencia.

Los participantes son:

- **El equipo**: se compromete con lo que puede terminar y da la alarma cuando lo están sobrecargando.
- **Persona dueña de producto o responsable**: es dueña de las compensaciones entre alcance y fecha, y protege al equipo de los compromisos hechos sin él.
- **La dirección**: fija la cultura. Si quienes dirigen elogian el heroísmo y envían mensajes a medianoche, ninguna política va a sobrevivir.
- **Señales**: los datos que hacen visible el ritmo, añadidos a nivel de equipo.

El ritmo sostenible no es lo mismo que trabajar despacio o evitar las fechas límite. Un equipo a un ritmo sostenible está concentrado y es rápido durante el día; simplemente no pide prestada la energía de mañana para parecer ocupado hoy.

## Estructura

```mermaid
flowchart TD
    Throughput[Measured throughput] --> Plan[Plan iteration to capacity with slack]
    Plan --> Work[Work in normal hours with WIP limits]
    Work --> Signals[Team-level signals: after-hours work, carry-over, pages]
    Signals --> Check{Overload this iteration?}
    Check -->|no| Throughput
    Check -->|yes, first time| Retro[Name it in the retrospective]
    Retro --> Adjust[Cut scope, move date, fix causes]
    Adjust --> Throughput
    Check -->|yes, two in a row| Escalate[Escalate: the plan is wrong]
    Escalate --> Adjust
```

La planificación parte de lo que el equipo de verdad ha entregado, no de lo que desearía poder entregar. Durante la iteración, el equipo trabaja en horario normal con límites al trabajo en curso. Al final, las señales a nivel de equipo muestran si el ritmo se sostuvo. Una iteración sobrecargada se anota y se discuten sus causas; dos seguidas significan que el plan o los compromisos están mal, y la corrección es un cambio de alcance o de fecha, no más horas.

## Ejemplo

El código no puede hacer que un equipo descanse, pero sí puede hacer honesto el plan y visible la sobrecarga. El primer módulo convierte el rendimiento medido en un compromiso basado en la capacidad con holgura explícita. El segundo calcula señales de sobrecarga a nivel de equipo a partir de eventos que el equipo ya registra, como alertas, despliegues y commits, sin señalar a individuos.

```typescript
export interface IterationHistory {
  iteration: number;
  committedPoints: number;
  completedPoints: number;
}

export interface CapacityPlan {
  forecastPoints: number;
  commitPoints: number;
  slackPoints: number;
  note: string;
}

export function planCapacity(
  history: IterationHistory[],
  availabilityRatio: number, // e.g. 0.8 when one of five people is on vacation
  slackRatio = 0.2,          // reserved for support, interruptions, and learning
): CapacityPlan {
  const recent = history.slice(-4);
  if (recent.length === 0) throw new Error("Need at least one completed iteration to plan");

  const completed = recent.map((h) => h.completedPoints).sort((a, b) => a - b);
  const median = completed.length % 2 === 1
    ? completed[(completed.length - 1) / 2]
    : (completed[completed.length / 2 - 1] + completed[completed.length / 2]) / 2;

  const forecast = median * availabilityRatio;
  const commit = Math.floor(forecast * (1 - slackRatio));
  const overcommitted = recent.filter((h) => h.completedPoints < h.committedPoints * 0.8).length;

  return {
    forecastPoints: Math.round(forecast),
    commitPoints: commit,
    slackPoints: Math.round(forecast) - commit,
    note: overcommitted >= 2
      ? `Carried over more than 20% in ${overcommitted} of the last ${recent.length} iterations: commit less, not longer hours`
      : "Commitment is within recent capacity",
  };
}
```

La segunda parte busca trabajo que ocurre fuera del horario acordado por el equipo. Usa la hora local de cada evento en la zona horaria del equipo e informa solo de agregados:

```typescript
export interface WorkEvent {
  kind: "page" | "deploy" | "commit";
  at: Date;
}

export interface WorkingHours {
  timeZone: string;   // IANA name, e.g. "America/Chicago"
  startHour: number;  // inclusive, local time
  endHour: number;    // exclusive, local time
  workdays: number[]; // 1 = Monday ... 7 = Sunday
}

const WEEKDAY: Record<string, number> = { Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6, Sun: 7 };

function isOutsideHours(at: Date, hours: WorkingHours): boolean {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: hours.timeZone,
    weekday: "short",
    hour: "numeric",
    hourCycle: "h23",
  }).formatToParts(at);
  const weekday = WEEKDAY[parts.find((p) => p.type === "weekday")?.value ?? ""];
  const hour = Number(parts.find((p) => p.type === "hour")?.value);
  return !hours.workdays.includes(weekday) || hour < hours.startHour || hour >= hours.endHour;
}

export function overloadSignals(events: WorkEvent[], hours: WorkingHours) {
  const byKind = new Map<WorkEvent["kind"], { total: number; outside: number }>();
  for (const e of events) {
    const entry = byKind.get(e.kind) ?? { total: 0, outside: 0 };
    entry.total++;
    if (isOutsideHours(e.at, hours)) entry.outside++;
    byKind.set(e.kind, entry);
  }
  return [...byKind].map(([kind, { total, outside }]) => ({
    kind,
    total,
    outsideHoursShare: total === 0 ? 0 : Math.round((outside / total) * 100) / 100,
  }));
}
```

En la planificación de la iteración y en la retrospectiva, el equipo mira ambos:

```typescript
const plan = planCapacity(
  [
    { iteration: 21, committedPoints: 40, completedPoints: 31 },
    { iteration: 22, committedPoints: 38, completedPoints: 29 },
    { iteration: 23, committedPoints: 34, completedPoints: 32 },
    { iteration: 24, committedPoints: 36, completedPoints: 30 },
  ],
  0.8,
);
console.log(plan);
// { forecastPoints: 24, commitPoints: 19, slackPoints: 5,
//   note: "Carried over more than 20% in 2 of the last 4 iterations: commit less, not longer hours" }

const signals = overloadSignals(
  [
    { kind: "page", at: new Date("2026-03-10T07:45:00Z") },  // 02:45 local
    { kind: "page", at: new Date("2026-03-10T15:10:00Z") },  // 10:10 local
    { kind: "deploy", at: new Date("2026-03-14T17:00:00Z") }, // Saturday
    { kind: "deploy", at: new Date("2026-03-12T16:30:00Z") },
  ],
  { timeZone: "America/Chicago", startHour: 9, endHour: 18, workdays: [1, 2, 3, 4, 5] },
);
console.log(signals);
// [ { kind: "page", total: 2, outsideHoursShare: 0.5 },
//   { kind: "deploy", total: 2, outsideHoursShare: 0.5 } ]
```

El plan es incómodo a propósito: el equipo se ha estado comprometiendo con 36 a 40 puntos y terminando unos 30, y con una persona fuera el compromiso honesto es 19. La diferencia son las horas extra que el plan antiguo suponía en silencio. Que la mitad de las alertas lleguen de noche es un problema de fiabilidad que corregir, quizá endureciendo una política de [Presupuesto de errores](../presupuesto-de-errores/), no un hecho de la vida.

Usa señales como estas con cuidado. Agrégalas a nivel de equipo, compártelas primero con el equipo y nunca las uses para clasificar a individuos. En el momento en que se convierten en una herramienta de vigilancia, la gente las va a esquivar, y vas a perder tanto los datos como la confianza.

## Cuándo usarlo

- Siempre, como el comportamiento predeterminado de cualquier equipo que se espera que trabaje junto más de unas cuantas semanas.
- Cuando un equipo arrastra con regularidad trabajo sin terminar de una iteración a la siguiente.
- Cuando las tasas de defectos, los incidentes o la rotación van en aumento y nadie puede decir por qué.
- Cuando la planificación la hacen personas fuera del equipo y se entrega como alcance fijo y fecha fija.
- Cuando la carga de guardia o de soporte es irregular y unas cuantas personas absorben la mayor parte.

## Cuándo no usarlo

- No hay razón para abandonar el principio, pero sí hay casos estrechos para una excepción corta y deliberada: una emergencia genuina como una brecha de seguridad o una caída de producción, atendida durante días, seguida de tiempo de recuperación.
- Una fecha límite externa de verdad fija que le importa al negocio puede justificar una semana de esfuerzo extra, elegida por el equipo con el alcance ya recortado al mínimo. Si necesita más que eso, el plan fracasó, y las horas extra no lo van a salvar.
- No lo apliques como un techo a lo que las personas motivadas pueden elegir aprender o explorar en su propio tiempo; el objetivo es proteger el ritmo de trabajo del equipo, no vigilar el entusiasmo privado.
- No lo uses como razón para evitar compromisos o ignorar la urgencia. Un ritmo sostenible es un ritmo constante y rápido, no uno lento.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Mayor rendimiento a largo plazo gracias a menos defectos y menos retrabajo | La producción a corto plazo parece menor que con horas extra |
| Una menor rotación conserva el conocimiento y la cohesión del equipo | Requiere decir que no, o «no para esa fecha», a partes interesadas poderosas |
| Pensar con claridad lleva a mejores decisiones de diseño y operativas | Necesita una medición honesta, a la que algunas organizaciones se resisten |
| La sobrecarga se convierte en una señal de planificación visible en lugar de un coste escondido | La holgura puede parecer ociosidad a observadores que cuentan horas |
| Es más incluyente para las personas con responsabilidades de cuidado o condiciones de salud | Algunas crisis de verdad requieren un arranque de esfuerzo extra |

La tensión central está entre la producción visible a corto plazo y la capacidad invisible a largo plazo. Las horas extra son atractivas porque sus beneficios aparecen esta semana y sus costes aparecen el siguiente trimestre, en el presupuesto de otros. El ritmo sostenible les pide a los responsables confiar en evidencia retrasada: tasas de defectos más bajas, una entrega más estable y personas que se quedan. Haz visible esa evidencia con medidas sencillas a nivel de equipo, y trata cada petición de «solo esta vez» como una pregunta sobre el alcance, no sobre las horas.

## Notas de implementación

- **Comprométete a partir de datos.** Planifica a partir del trabajo completado reciente, ajustado por disponibilidad, menos la holgura. Si la fecha de la parte interesada no cabe, muestra los números y negocia el alcance.
- **Cuenta todo el trabajo.** El soporte, la guardia, las entrevistas y las reuniones consumen capacidad. Los planes que solo cuentan el trabajo de funcionalidades siempre están sobrecomprometidos.
- **Cuidado con la [Marcha de la muerte](../marcha-de-la-muerte/).** Un proyecto cuyo plan supone horas extra sostenidas desde el inicio es una marcha de la muerte, y añadir personas tarde por lo general lo empeora ([Agregar personas a un proyecto retrasado](../agregar-personas-a-un-proyecto-retrasado/)).
- **Usa el [Tiempo acotado](../tiempo-acotado/).** Las iteraciones fijas con alcance variable obligan a tener pronto la conversación sobre el alcance.
- **Haz del heroísmo una mala señal.** Cuando alguien salva el día a las 2:00, agradécele, y después pregunta en la [Retrospectiva](../retrospectiva/) por qué el sistema necesitó que lo salvaran.
- **Encuesta al equipo.** Una [Encuesta de experiencia de desarrollo](../encuesta-de-experiencia-de-desarrollo/) periódica detecta la fatiga y la frustración que las métricas no ven.
- **Protege la recuperación.** Después de una crisis inevitable, devuelve tiempo de forma explícita. Un equipo que nunca se recupera deriva hacia el [agotamiento laboral](https://en.wikipedia.org/wiki/Occupational_burnout) crónico.

## Usos conocidos

- Extreme Programming hizo de la semana de 40 horas una de sus doce prácticas originales y después la replanteó como trabajo con energía.
- Los principios del Manifiesto Ágil dicen que los procesos ágiles promueven el desarrollo sostenible y que los patrocinadores, desarrolladores y personas usuarias deberían poder mantener un ritmo constante de forma indefinida.
- La larga historia del «crunch» en la industria de los videojuegos, documentada ampliamente en la prensa y en [Wikipedia](https://en.wikipedia.org/wiki/Crunch_(video_games)), sirve como contraejemplo de advertencia.
- El programa de investigación DORA, resumido en *Accelerate*, informa de que las prácticas asociadas con un alto desempeño de entrega también se asocian con menos agotamiento.

## Patrones relacionados

- [Marcha de la muerte](../marcha-de-la-muerte/): el antipatrón de planificar un proyecto alrededor de horas extra sostenidas.
- [Desarrollador héroe](../desarrollador-héroe/): el antipatrón en el que las jornadas largas de una persona esconden problemas sistémicos.
- [Límite de trabajo en curso](../límite-de-trabajo-en-curso/): limita el trabajo concurrente para que el equipo termine en lugar de hacer malabares.
- [Tiempo acotado](../tiempo-acotado/): fija el tiempo y varía el alcance, la jugada central de la planificación sostenible.
- [Retrospectiva](../retrospectiva/): donde el equipo revisa con regularidad si su ritmo se sostiene.
- [Agregar personas a un proyecto retrasado](../agregar-personas-a-un-proyecto-retrasado/): la otra falsa solución tentadora para un plan sobrecomprometido.
- [Presupuesto de errores](../presupuesto-de-errores/): limita el trabajo operativo repetitivo y la carga de alertas, una fuente escondida común de horas extra.
- [Encuesta de experiencia de desarrollo](../encuesta-de-experiencia-de-desarrollo/): mide directamente la fatiga y la fricción.

## Referencias y lecturas adicionales

- Kent Beck, *Extreme Programming Explained: Embrace Change*, Addison-Wesley, 1999. Introduce la práctica de la semana de 40 horas.
- Kent Beck y Cynthia Andres, *Extreme Programming Explained: Embrace Change*, 2.ª edición, Addison-Wesley, 2004. La replantea como trabajo con energía.
- Kent Beck et al., «Principles behind the Agile Manifesto», 2001. <https://agilemanifesto.org/principles.html>
- Tom DeMarco y Timothy Lister, *Peopleware: Productive Projects and Teams*, 3.ª edición, Addison-Wesley, 2013.
- Tom DeMarco, *Slack: Getting Past Burnout, Busywork, and the Myth of Total Efficiency*, Broadway Books, 2001.
- Edward Yourdon, *Death March*, 2.ª edición, Prentice Hall, 2003.
- Nicole Forsgren, Jez Humble y Gene Kim, *Accelerate: The Science of Lean Software and DevOps*, IT Revolution, 2018. <https://itrevolution.com/product/accelerate/>
- Wikipedia, «Extreme programming practices». <https://en.wikipedia.org/wiki/Extreme_programming_practices>
