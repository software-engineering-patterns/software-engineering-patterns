---
title: Tiempo acotado
slug: tiempo-acotado
category: organizational
kind: pattern
summary: Fija de antemano el tiempo permitido para una actividad, nunca lo extiendas y deja que el alcance de lo que se termina se ajuste.
aliases:
  - Caja de tiempo
  - Tiempo fijo y alcance variable
  - Timeboxing
  - Timebox
  - Time-boxing
  - Fixed Time
  - Variable Scope
tags:
  - agile
  - scrum
  - planning
  - scope-management
related:
  - spike
  - límite-de-trabajo-en-curso
  - definición-de-terminado
  - ritmo-sostenible
  - retrospectiva
  - reunión-diaria
  - marcha-de-la-muerte
  - tiempo-de-espera
---
# Tiempo acotado

## Resumen

El tiempo acotado (timeboxing) asigna una cantidad de tiempo fija y máxima a una actividad y trata ese límite como inamovible. Cuando se acaba el tiempo, la actividad se detiene, y lo que esté terminado es lo que obtienes; el trabajo sin terminar vuelve para volver a priorizarse. Al fijar el tiempo y dejar que el alcance varíe, los equipos convierten el trabajo abierto en un ritmo constante de decisiones y entregas.

## También conocido como

Caja de tiempo (Timebox, Time-boxing), tiempo fijo y alcance variable (Fixed Time, Variable Scope). Barry Boehm y Richard Turner llaman al enfoque de planificación «el calendario como variable independiente» (SAIV, schedule as independent variable). A escala personal, la [técnica Pomodoro](https://en.wikipedia.org/wiki/Pomodoro_Technique) es una forma de tiempo acotado.

## Intención

Ponerle límite al coste de una actividad, forzar una priorización temprana de lo que más importa y crear un punto regular en el que el equipo inspeccione los resultados y decida qué hacer después, en lugar de dejar que el trabajo se expanda de forma indefinida.

## Problema

Un equipo está construyendo un flujo de devoluciones nuevo para un sitio de comercio electrónico. El plan lista doce funcionalidades. Nadie fijó una fecha, solo un objetivo: «cuando esté listo». A los tres meses, nueve funcionalidades están «casi terminadas», ninguna se ha entregado y cada semana trae un caso límite nuevo. La reunión de planificación semanal dura con regularidad dos horas porque a cada discusión se le permite llegar hasta el final. Un desarrollador lleva once días «investigando» una biblioteca para imprimir etiquetas.

Esta es la [ley de Parkinson](https://en.wikipedia.org/wiki/Parkinson%27s_law) en acción: el trabajo se expande hasta llenar el tiempo disponible para completarlo. Sin un final fijo, no hay nada que obligue a elegir entre funcionalidades, ni un punto natural para entregar algo parcial, ni una señal para detenerse y preguntar si el enfoque actual está funcionando. Cada actividad es razonable por sí sola; la suma es un proyecto que nunca converge.

La alternativa que la mayoría de las organizaciones busca, un alcance fijo con una fecha fija, falla de otra manera. Cuando la fecha se acerca y queda alcance pendiente, la gente trabaja horas extra, recorta la calidad en silencio, o ambas. Añadir personas tarde tiende a empeorar las cosas, como observó Fred Brooks en [The Mythical Man-Month](https://en.wikipedia.org/wiki/The_Mythical_Man-Month).

## Contexto y fuerzas

- **Las estimaciones son inciertas.** Rara vez sabes de antemano exactamente cuánto va a tardar el trabajo, así que no se pueden respetar a la vez un alcance fijo y una fecha fija.
- **El tiempo es el único recurso que no puedes recuperar.** El dinero y el alcance se pueden renegociar; un trimestre perdido no.
- **La retroalimentación necesita una cadencia.** Las partes interesadas, las personas usuarias y el propio equipo aprenden mejor de puntos de inspección regulares.
- **Priorizar es incómodo.** Sin una restricción, los equipos evitan elegir qué no hacer.
- **La calidad no debería ser la variable.** Si algo tiene que ceder, debería ser el alcance, no las pruebas ni la salud del código.
- **Las personas necesitan previsibilidad.** Un ritmo conocido sostiene un [Ritmo sostenible](../ritmo-sostenible/); las crisis interminables no.

## Solución

Elige una duración, comprométete con ella antes de empezar y termina la actividad cuando se acabe el tiempo sin importar cuánto esté hecho. El [triángulo de la gestión de proyectos](https://en.wikipedia.org/wiki/Project_management_triangle) dice que el tiempo, el coste y el alcance se compensan entre sí. El tiempo acotado fija el tiempo (y por lo general el coste, porque el equipo es fijo), lo que deja el alcance como la variable. Eso solo funciona si el trabajo está ordenado por valor, para que los elementos que se caen al final sean los menos importantes.

Los participantes son:

- **La caja de tiempo**: un intervalo fijo con un inicio y un fin claros, como una iteración de dos semanas, un [Spike](../spike/) de un día o una reunión de quince minutos.
- **Un alcance priorizado**: una lista ordenada de trabajo, a menudo clasificada con el [método MoSCoW](https://en.wikipedia.org/wiki/MoSCoW_method) (debe tener, debería tener, podría tener, no tendrá esta vez), para que lo esencial quepa con holgura y las prioridades más bajas absorban la incertidumbre.
- **Un objetivo**: una frase que dice para qué es la caja de tiempo, que guía las compensaciones dentro de ella.
- **Un estándar de calidad**: por lo general la [Definición de terminado](../definición-de-terminado/), que se queda fija mientras el alcance cede.
- **La revisión al final de la caja**: una inspección de lo que se hizo, después de la cual los elementos sin terminar vuelven al backlog para volver a priorizarse, no se pasan automáticamente a la siguiente.

El framework [Scrum](https://en.wikipedia.org/wiki/Scrum_(project_management)) está construido sobre cajas de tiempo. La Guía de Scrum de 2020 describe los Sprints como eventos de duración fija de un mes o menos, acota la Sprint Planning a un máximo de ocho horas para un Sprint de un mes, la Sprint Review a cuatro horas y la Sprint Retrospective a tres horas, con límites más cortos para Sprints más cortos, y hace del Daily Scrum un evento de quince minutos. El Dynamic Systems Development Method (DSDM) combina las cajas de tiempo con las prioridades MoSCoW. *Shape Up* de Basecamp usa ciclos de seis semanas con un «apetito» fijo en lugar de una estimación.

### En qué se distingue de sus vecinos

El tiempo acotado limita *cuánto tiempo* trabajas en algo. Un [Límite de trabajo en curso](../límite-de-trabajo-en-curso/) limita *cuántas* cosas trabajas a la vez. Los dos se combinan bien, y los equipos de Kanban a menudo usan límites de WIP sin iteraciones en absoluto. Un [Tiempo de espera](../tiempo-de-espera/) es el primo en tiempo de ejecución: un programa abandona una llamada después de un retraso fijo. El tiempo acotado aplica la misma idea al trabajo humano. Una [Marcha de la muerte](../marcha-de-la-muerte/) es lo que pasa cuando una fecha límite es fija pero no se permite que el alcance se mueva; una caja de tiempo la evita justo dejando que el alcance ceda.

## Estructura

```mermaid
flowchart LR
    B[Ordered backlog] --> P[Plan: fit musts within capacity, add shoulds and coulds]
    P --> W[Work within the box]
    W --> E{Time is up}
    E --> D[Done items: release or demo]
    E --> U[Unfinished items: back to backlog]
    D --> R[Review and retrospective]
    U --> B
    R --> B
```

La planificación toma del backlog ordenado y llena la caja para que los elementos obligatorios ocupen una fracción de la capacidad, dejando espacio para el error de estimación. El trabajo avanza hasta la hora de fin, no hasta que se completa el plan. En la frontera, los elementos terminados se entregan o se muestran, los no terminados vuelven al backlog donde compiten de nuevo con todo lo demás, y la [Retrospectiva](../retrospectiva/) alimenta el siguiente plan con lo aprendido.

## Ejemplo

Este TypeScript modela la caja de tiempo de dos semanas de un equipo de entrega. La planificación ajusta el trabajo a la capacidad usando las prioridades MoSCoW, con la regla de que los elementos obligatorios pueden consumir como máximo el 60 % de la capacidad. Cerrar la caja nunca la extiende; reparte el trabajo y devuelve el resto.

```typescript
type Priority = "must" | "should" | "could";

interface WorkItem {
  id: string;
  title: string;
  priority: Priority;
  estimateDays: number;
  status: "todo" | "in-progress" | "done";
}

interface Timebox {
  goal: string;
  startsOn: Date;
  endsOn: Date;
  capacityDays: number;
  items: WorkItem[];
}

const MUST_SHARE_LIMIT = 0.6;
const rank: Record<Priority, number> = { must: 0, should: 1, could: 2 };

export function planTimebox(
  goal: string,
  startsOn: Date,
  lengthDays: number,
  capacityDays: number,
  backlog: readonly WorkItem[],
): { timebox: Timebox; deferred: WorkItem[] } {
  const ordered = [...backlog].sort((a, b) => rank[a.priority] - rank[b.priority]);
  const mustDays = ordered.filter((i) => i.priority === "must").reduce((s, i) => s + i.estimateDays, 0);
  if (mustDays > capacityDays * MUST_SHARE_LIMIT) {
    throw new Error(
      `Must-haves need ${mustDays} days but only ${capacityDays * MUST_SHARE_LIMIT} fit safely; cut scope, not time.`,
    );
  }

  const items: WorkItem[] = [];
  const deferred: WorkItem[] = [];
  let used = 0;
  for (const item of ordered) {
    if (used + item.estimateDays <= capacityDays) {
      items.push({ ...item, status: "todo" });
      used += item.estimateDays;
    } else {
      deferred.push(item);
    }
  }

  const endsOn = new Date(startsOn);
  endsOn.setDate(endsOn.getDate() + lengthDays);
  return { timebox: { goal, startsOn, endsOn, capacityDays, items }, deferred };
}

export interface TimeboxOutcome {
  goal: string;
  delivered: WorkItem[];
  returnedToBacklog: WorkItem[];
  goalMet: boolean;
}

export function closeTimebox(box: Timebox, now: Date): TimeboxOutcome {
  if (now < box.endsOn) throw new Error("A timebox closes at its end time, not when the plan is finished.");
  const delivered = box.items.filter((i) => i.status === "done");
  // Unfinished work is not carried over automatically; it is reprioritized with everything else.
  const returnedToBacklog = box.items
    .filter((i) => i.status !== "done")
    .map((i) => ({ ...i, status: "todo" as const }));
  const goalMet = box.items.filter((i) => i.priority === "must").every((i) => i.status === "done");
  return { goal: box.goal, delivered, returnedToBacklog, goalMet };
}
```

Aquí se usa para el flujo de devoluciones. El equipo tiene 16 días-desarrollador de capacidad en las dos semanas, después de descontar un día festivo y la guardia.

```typescript
const backlog: WorkItem[] = [
  { id: "RET-1", title: "Start a return from order history", priority: "must", estimateDays: 4, status: "todo" },
  { id: "RET-2", title: "Generate prepaid return label", priority: "must", estimateDays: 5, status: "todo" },
  { id: "RET-3", title: "Email return confirmation", priority: "should", estimateDays: 2, status: "todo" },
  { id: "RET-4", title: "Refund to original payment method", priority: "should", estimateDays: 4, status: "todo" },
  { id: "RET-5", title: "Choose drop-off point on a map", priority: "could", estimateDays: 3, status: "todo" },
];

const { timebox, deferred } = planTimebox(
  "Customers can start a return and print a label without contacting support",
  new Date("2026-11-30"),
  14,
  16,
  backlog,
);
console.log(timebox.items.map((i) => i.id), deferred.map((i) => i.id));
// [ 'RET-1', 'RET-2', 'RET-3', 'RET-4' ] [ 'RET-5' ]

// Two weeks later: the label vendor's sandbox was down for two days, so the refund work did not finish.
for (const item of timebox.items) item.status = item.id === "RET-4" ? "in-progress" : "done";

const outcome = closeTimebox(timebox, new Date("2026-12-14"));
console.log(outcome.goalMet, outcome.returnedToBacklog.map((i) => i.id));
// true [ 'RET-4' ]
```

El objetivo se cumplió porque los elementos obligatorios cupieron con espacio de sobra. El trabajo de reembolsos vuelve al backlog, donde la dueña de producto puede ponerlo primero la próxima vez, o decidir que ahora importa más el mapa de abandono. Nadie extendió la caja «solo dos días más», y nadie se saltó las pruebas para meter a presión el reembolso.

## Cuándo usarlo

- El trabajo es abierto (investigación, diseño, exploración) y podría expandirse sin límite.
- Necesitas una cadencia regular para la planificación, la revisión y la retroalimentación de las partes interesadas, como iteraciones o trenes de entregas.
- Las reuniones se alargan o se desvían de forma habitual: fija una caja de tiempo y una agenda.
- A un equipo le cuesta priorizar; una frontera fija obliga a la conversación sobre lo que más importa.
- El trabajo personal de concentración, donde una caja de tiempo corta te ayuda a empezar y detenerte de forma deliberada.

## Cuándo no usarlo

- El alcance es realmente fijo e indivisible, por ejemplo un cambio regulatorio que no sirve a menos que esté completo. Acota el tiempo de los pasos si quieres, pero sé honesto con que el entregable lo dirige el alcance.
- El trabajo llega de forma continua e impredecible, como en operaciones o soporte. Un sistema pull con [Límites de trabajo en curso](../límite-de-trabajo-en-curso/) por lo general encaja mejor que las iteraciones.
- La caja es tan corta que la sobrecarga de planificar y revisar domina el trabajo.
- La dirección va a tratar cada caja de tiempo como una promesa de alcance completo. Entonces la caja se convierte en una [Marcha de la muerte](../marcha-de-la-muerte/) con calendario.
- Actividades donde detenerse a la mitad no es seguro, como la respuesta a un incidente o una migración de base de datos en curso. Usa puntos de control.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Pone un tope al coste de cualquier actividad, incluida la investigación | Algo de trabajo valioso se corta antes de terminarse |
| Obliga a priorizar y a entregar temprano los elementos más importantes | Fomenta dividir el trabajo, lo que cuesta esfuerzo y puede ser artificial |
| Crea un ritmo predecible para la retroalimentación y la planificación | La presión del fin de la caja puede tentar a los equipos a recortar calidad en lugar de alcance |
| Hace visible el retraso temprano, en cada frontera | Las fronteras de las iteraciones añaden sobrecarga de planificación y revisión |
| Sostiene un ritmo sostenible al reemplazar la crisis sin fin | Las cajas fijas pueden encajar mal con el trabajo basado en flujo e interrupciones |

La tensión central está entre respetar la caja y terminar la cosa. Extender una caja de tiempo una vez se siente inofensivo, pero destruye el valor de la caja: si el final se puede mover, ya no obliga a ninguna decisión. Por otra parte, recortar el alcance con dureza puede dejar funcionalidades a medio construir dispersas entre iteraciones. La solución está en lo que metes en la caja: ordena el trabajo por valor, mantén los elementos obligatorios muy por debajo de la capacidad, divide los elementos lo bastante pequeños para terminarlos y mantén constante la calidad mediante una [Definición de terminado](../definición-de-terminado/) compartida. Entonces la caja puede quedarse fija sin que el trabajo se fragmente.

## Notas de implementación

- **Decide la duración antes de empezar, y mantenla constante.** Una duración de iteración consistente hace comparable el rendimiento a lo largo del tiempo.
- **Declara un objetivo.** Un objetivo permite al equipo hacer compensaciones sensatas dentro de la caja cuando ocurren sorpresas.
- **Mantén los elementos obligatorios por debajo de la capacidad.** La guía de DSDM suele mantener los elementos obligatorios alrededor del 60 % del esfuerzo; la cifra exacta importa menos que tener holgura.
- **No pases automáticamente el trabajo sin terminar.** Devuélvelo al backlog y vuelve a priorizarlo; las circunstancias cambiaron durante la caja.
- **Mantén fija la calidad.** Nunca dejes que «la caja se está acabando» se convierta en una razón para saltarse las pruebas o la revisión.
- **Usa relojes visibles en las reuniones.** La caja de tiempo de una reunión diaria solo funciona si alguien vigila el tiempo, como en la [Reunión diaria](../reunión-diaria/).
- **Acota el tiempo de la investigación de forma explícita.** Cada [Spike](../spike/) debería tener una caja acordada antes de empezar.

## Patrones relacionados

- [Spike](../spike/): un experimento con tiempo acotado; la caja es lo que evita que se convierta en un proyecto.
- [Límite de trabajo en curso](../límite-de-trabajo-en-curso/): limita la concurrencia en lugar de la duración; complementario.
- [Definición de terminado](../definición-de-terminado/): el estándar de calidad fijo que mantiene el alcance, y no la calidad, como la variable.
- [Ritmo sostenible](../ritmo-sostenible/): las cajas de tiempo lo sostienen reemplazando la crisis sin fin con un ritmo.
- [Retrospectiva](../retrospectiva/) y [Reunión diaria](../reunión-diaria/): eventos con tiempo acotado en la mayoría de las cadencias ágiles.
- [Marcha de la muerte](../marcha-de-la-muerte/): el resultado de fijar juntos el tiempo y el alcance.
- [Tiempo de espera](../tiempo-de-espera/): la misma idea aplicada a una sola llamada remota en tiempo de ejecución.

## Referencias y lecturas adicionales

- Ken Schwaber y Jeff Sutherland, *The Scrum Guide*, 2020. <https://scrumguides.org/scrum-guide.html>
- Barry Boehm y Richard Turner, *Balancing Agility and Discipline: A Guide for the Perplexed*, Addison-Wesley, 2004. Trata el calendario como variable independiente.
- Ryan Singer, *Shape Up: Stop Running in Circles and Ship Work that Matters*, Basecamp, 2019. <https://basecamp.com/shapeup>
- Frederick P. Brooks Jr., *The Mythical Man-Month: Essays on Software Engineering*, edición de aniversario, Addison-Wesley, 1995.
- C. Northcote Parkinson, *Parkinson's Law, and Other Studies in Administration*, Houghton Mifflin, 1957.
- Francesco Cirillo, *The Pomodoro Technique*, Currency, 2018.
- Agile Alliance, «Timebox», Agile Glossary. <https://agilealliance.org/glossary/timebox/>
- Wikipedia, «Timeboxing». <https://en.wikipedia.org/wiki/Timeboxing>
