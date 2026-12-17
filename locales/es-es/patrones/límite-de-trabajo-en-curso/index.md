---
title: Límite de trabajo en curso
slug: límite-de-trabajo-en-curso
category: organizational
kind: pattern
summary: Pon un tope a cuántos elementos de trabajo puede haber a la vez en cada etapa de un flujo de trabajo, para que el equipo termine el trabajo antes de empezar más y el flujo sea más rápido y predecible.
aliases:
  - Límite de WIP
  - Límite de Kanban
  - Límite de columna
  - Work-in-Progress Limit
  - WIP Limit
  - Kanban Limit
  - Column Limit
tags:
  - kanban
  - lean
  - flow
  - process
related:
  - tiempo-acotado
  - definición-de-terminado
  - contrapresión
  - mamparo
  - limitación-de-tasa
  - ritmo-sostenible
  - entrega-continua
  - desarrollador-héroe
---
# Límite de trabajo en curso

## Resumen

Un límite de trabajo en curso (WIP, work in progress) es un tope explícito al número de elementos permitidos a la vez en una etapa de un flujo de trabajo, o en todo el flujo. Cuando una etapa está llena, nadie extrae trabajo nuevo a ella; la gente ayuda a terminar o a desbloquear lo que ya está ahí. Los límites de WIP son la práctica que define el [método Kanban](https://en.wikipedia.org/wiki/Kanban_(development)) para el trabajo del conocimiento, y convierten un sistema de empuje, donde el trabajo se asigna en cuanto llega, en un sistema pull (de arrastre), donde el trabajo se empieza solo cuando hay capacidad para terminarlo.

## También conocido como

Límite de WIP (WIP Limit), límite de Kanban (Kanban Limit), límite de columna (Column Limit), restricción de columna (en algunas herramientas de tableros).

## Intención

Acortar el tiempo de entrega, exponer los cuellos de botella y mejorar la previsibilidad limitando la cantidad de trabajo concurrente, para que el equipo dedique su esfuerzo a terminar elementos en lugar de hacer malabares con ellos.

## Problema

Un equipo de seis desarrolladores da soporte a un sistema de gestión de almacenes. El tablero muestra 31 tarjetas «En curso», 14 «En revisión» y 9 «Listas para QA». Cada desarrollador tiene cuatro o cinco cosas abiertas. Cuando se pregunta cuándo se entregará una corrección específica, nadie puede decirlo; la respuesta honesta es «entre tres días y seis semanas».

Los síntomas son conocidos. Las revisiones de código esperan días porque todos están ocupados empezando trabajo nuevo. Los pull requests se quedan obsoletos y chocan entre sí. El cambio de contexto se come horas: un desarrollador vuelve a una rama después de una semana y pasa la mañana recordando para qué era. La única tester está enterrada, así que el código terminado se apila sin probar frente a ella, mientras los desarrolladores siguen produciendo más. Los elementos urgentes se saltan la cola, lo que empuja todo lo demás más atrás. Cada persona está ocupada al máximo, y aun así el equipo entrega despacio.

La causa raíz no es el esfuerzo ni la habilidad. Es que el sistema admite más trabajo del que puede completar, y nada en el proceso dice «deja de empezar».

## Contexto y fuerzas

- **Más trabajo concurrente significa esperas más largas.** La [ley de Little](https://en.wikipedia.org/wiki/Little%27s_law) dice que, en un sistema estable, el trabajo en curso medio es igual al rendimiento medio multiplicado por el tiempo de entrega medio. Con el rendimiento más o menos fijo, más WIP significa que cada elemento tarda más.
- **La utilización se siente productiva.** Mantener a todos ocupados parece eficiente, pero las colas crecen de forma pronunciada conforme la utilización se acerca al 100 %, como predice la [teoría de colas](https://en.wikipedia.org/wiki/Queueing_theory).
- **Los costes de cambiar de tarea son reales.** La [multitarea humana](https://en.wikipedia.org/wiki/Human_multitasking) degrada el desempeño; cambiar entre tareas cuesta tiempo para reconstruir el contexto.
- **Los cuellos de botella se esconden en la abundancia.** Cuando cada etapa está sobrecargada, no puedes ver cuál restringe a todo el sistema.
- **El tiempo ocioso es incómodo.** Una etapa llena significa que algunas personas no pueden empezar trabajo nuevo, y deben encontrar otras formas de ayudar.
- **La urgencia está repartida de forma irregular.** Algo del trabajo de verdad tiene que acelerarse, y un límite rígido puede bloquearlo.

## Solución

Haz visible el flujo de trabajo como un tablero con una columna por etapa, y después ponle un número a cada columna: el máximo de tarjetas que puede contener. El trabajo se mueve al ser *arrastrado* a una etapa cuando esa etapa tiene espacio, nunca empujado porque la etapa anterior terminó. Cuando una etapa está en su límite, las personas aguas arriba dejan de empezar trabajo nuevo y en su lugar ayudan aguas abajo: revisando, probando, programando en pareja en un elemento bloqueado o corrigiendo la causa del bloqueo. El trabajo terminado se define con una [Definición de terminado](../definición-de-terminado/) compartida, para que una tarjeta no pueda salir a medio terminar de una etapa para hacer espacio.

*Kanban* de David J. Anderson describe cómo equipos de Microsoft y Corbis introdujeron límites en procesos existentes y vieron bajar los tiempos de entrega y hacerse predecible la entrega. El lema del método es «deja de empezar, empieza a terminar».

Los participantes son:

- **Las etapas del flujo de trabajo**: las columnas del tablero, que reflejan cómo fluye de verdad el trabajo hoy, no un proceso ideal.
- **Los límites**: por etapa, por persona o para todo el sistema. Un punto de partida común es un poco por encima del número actual de personas que trabajan en esa etapa, y después se ajusta hacia abajo.
- **Señales de arrastre**: un espacio vacío por debajo del límite es la señal de que puede entrar trabajo nuevo.
- **Clases de servicio**: políticas para distintos tipos de trabajo, como un carril urgente con un límite de uno, que dejan pasar los elementos urgentes sin abolir los límites.
- **Métricas de flujo**: tiempo de entrega, rendimiento y WIP a lo largo del tiempo, a menudo mostrados en un [diagrama de flujo acumulado](https://en.wikipedia.org/wiki/Cumulative_flow_diagram).

### En qué se distingue de sus vecinos

Un límite de WIP pone un tope a *cuántos* elementos están en vuelo; el [Tiempo acotado](../tiempo-acotado/) pone un tope a *cuánto tiempo* dura una actividad. Scrum limita el WIP de forma indirecta al fijar lo que entra a un Sprint; Kanban lo limita de forma directa, por etapa, sin iteraciones. En los sistemas de software, la misma idea aparece como el [Mamparo](../mamparo/) (un tope de concurrencia por dependencia), la [Contrapresión](../contrapresión/) (una etapa aguas abajo que señala que está llena para que la de aguas arriba baje el ritmo) y la [Limitación de tasa](../limitación-de-tasa/) (un tope a las llegadas por unidad de tiempo en lugar de a los elementos concurrentes). Un límite de WIP es el análogo en procesos humanos de la contrapresión.

## Estructura

```mermaid
flowchart LR
    BL[Backlog, no limit] -->|pull when room| DEV["Develop (limit 4)"]
    DEV -->|pull when room| REV["Review (limit 2)"]
    REV -->|pull when room| QA["Test (limit 2)"]
    QA --> DONE[Done]
    EXP["Expedite lane (limit 1)"] --> DEV
    QA -. full: stop starting, help test .-> DEV
```

Las tarjetas entran a Develop solo cuando tiene menos de cuatro elementos. Cuando Test está lleno, los desarrolladores que terminan un elemento no pueden empujarlo hacia adelante; las columnas de revisión y desarrollo se llenan, y el tablero hace obvio el cuello de botella. La respuesta correcta es volcarse sobre las pruebas o corregir lo que hace lentas las pruebas, que es justo la conversación que el límite existe para provocar. El carril urgente deja que un elemento urgente se salte el orden sin suspender los límites para todos.

## Ejemplo

El siguiente TypeScript modela el tablero de un equipo que hace cumplir los límites e informa de métricas de flujo. Las herramientas de tableros implementan las mismas reglas; escribirlas como código hace explícitas y comprobables las políticas.

```typescript
type Stage = "backlog" | "develop" | "review" | "test" | "done";
type ServiceClass = "standard" | "expedite";

interface Card {
  id: string;
  title: string;
  serviceClass: ServiceClass;
  stage: Stage;
  startedAt?: Date;
  finishedAt?: Date;
  blockedReason?: string;
}

type PullResult =
  | { ok: true; card: Card }
  | { ok: false; reason: string; suggestion: string };

const FLOW: Stage[] = ["backlog", "develop", "review", "test", "done"];

export class KanbanBoard {
  private readonly cards = new Map<string, Card>();

  constructor(
    private readonly limits: Partial<Record<Stage, number>>,
    private readonly expediteLimit = 1,
    private readonly now: () => Date = () => new Date(),
  ) {}

  add(card: Omit<Card, "stage">): void {
    this.cards.set(card.id, { ...card, stage: "backlog" });
  }

  countIn(stage: Stage): number {
    return [...this.cards.values()].filter((c) => c.stage === stage).length;
  }

  pull(cardId: string): PullResult {
    const card = this.cards.get(cardId);
    if (!card) return { ok: false, reason: `unknown card ${cardId}`, suggestion: "check the id" };
    const next = FLOW[FLOW.indexOf(card.stage) + 1];
    if (!next) return { ok: false, reason: "card is already done", suggestion: "pick another card" };
    if (card.blockedReason) {
      return { ok: false, reason: `blocked: ${card.blockedReason}`, suggestion: "swarm on the blocker" };
    }

    if (card.serviceClass === "expedite") {
      const expediting = [...this.cards.values()].filter(
        (c) => c.serviceClass === "expedite" && c.stage !== "backlog" && c.stage !== "done",
      ).length;
      if (card.stage === "backlog" && expediting >= this.expediteLimit) {
        return { ok: false, reason: "expedite lane is full", suggestion: "finish the current expedite item first" };
      }
    } else {
      const limit = this.limits[next];
      if (limit !== undefined && this.countIn(next) >= limit) {
        return {
          ok: false,
          reason: `${next} is at its limit of ${limit}`,
          suggestion: `stop starting; help clear ${next}`,
        };
      }
    }

    card.stage = next;
    if (next === "develop") card.startedAt ??= this.now();
    if (next === "done") card.finishedAt = this.now();
    return { ok: true, card };
  }

  // Little's law: average lead time = average WIP / average throughput.
  flowMetrics(windowDays: number): { wip: number; throughputPerDay: number; forecastLeadTimeDays: number } {
    const since = this.now().getTime() - windowDays * 86_400_000;
    const finished = [...this.cards.values()].filter((c) => c.finishedAt && c.finishedAt.getTime() >= since);
    const wip = [...this.cards.values()].filter((c) => c.stage !== "backlog" && c.stage !== "done").length;
    const throughputPerDay = finished.length / windowDays;
    return {
      wip,
      throughputPerDay,
      forecastLeadTimeDays: throughputPerDay > 0 ? wip / throughputPerDay : Number.POSITIVE_INFINITY,
    };
  }
}
```

En uso, el tablero se niega a dejar que un desarrollador empiece un ticket nuevo mientras la revisión está llena, y dice por qué.

```typescript
const board = new KanbanBoard({ develop: 4, review: 2, test: 2 });

board.add({ id: "WMS-210", title: "Pick list ignores bin priority", serviceClass: "standard" });
board.add({ id: "WMS-214", title: "Cycle count export times out", serviceClass: "standard" });
board.add({ id: "WMS-219", title: "Barcode scanner double-submits", serviceClass: "standard" });
board.add({ id: "WMS-231", title: "Dock door assignment crashes", serviceClass: "expedite" });

for (const id of ["WMS-210", "WMS-214", "WMS-219"]) board.pull(id); // into develop
board.pull("WMS-210"); // develop -> review
board.pull("WMS-214"); // develop -> review, review is now full

const attempt = board.pull("WMS-219");
if (!attempt.ok) console.log(`${attempt.reason}; ${attempt.suggestion}`);
// review is at its limit of 2; stop starting; help clear review

console.log(board.pull("WMS-231").ok); // true: the expedite lane bypasses ordering, limit 1
console.log(board.flowMetrics(14));
```

El desarrollador que tiene WMS-219 ahora revisa uno de los dos pull requests en espera. En unas semanas, el equipo ve que la revisión es la restricción, adopta la [Programación en pareja](../programación-en-pareja/) para los cambios complejos para reducir el tiempo de revisión, y baja el límite de desarrollo de cuatro a tres. El tiempo de entrega pronosticado por `flowMetrics` baja junto con el WIP, como predice la ley de Little.

## Cuándo usarlo

- El trabajo llega de forma continua, como en los equipos de mantenimiento, soporte, plataforma u operaciones, donde las iteraciones encajan mal.
- Los tiempos de entrega son largos e impredecibles, y la gente tiene muchos elementos abiertos a la vez.
- El trabajo se apila frente a una etapa (revisión, pruebas, aprobación de despliegue), y quieres que el cuello de botella se haga visible.
- Quieres mejorar un proceso existente de forma gradual, sin reorganizar primero los papeles. El método de Anderson empieza con lo que haces hoy.
- Los equipos que ya usan iteraciones todavía ven demasiado empezado y muy poco terminado dentro de cada iteración.

## Cuándo no usarlo

- Una sola persona trabaja sola en una cosa a la vez. El límite ya es uno; formalizarlo no aporta nada.
- El flujo de trabajo no tiene etapas repetibles, por ejemplo un esfuerzo de investigación de una sola vez. Un enfoque de [Tiempo acotado](../tiempo-acotado/) encaja mejor.
- La dirección va a tratar la capacidad ociosa como desperdicio y castigar a la gente por no empezar trabajo nuevo. Los límites se van a ignorar en silencio; corrige primero esa cultura.
- La restricción está por completo fuera del equipo, como una ventana de entregas mensual. Los límites van a mostrar la cola pero no pueden acortarla por sí solos; atiende la restricción externa, por ejemplo con la [Entrega continua](../entrega-continua/).
- Como sustituto de decir que no. Un límite de WIP controla el flujo dentro del sistema; no decide qué debería entrar al backlog.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Tiempos de entrega más cortos y predecibles | A veces la gente no tiene nada «suyo» que empezar, lo que se siente improductivo |
| Los cuellos de botella se hacen visibles en lugar de esconderse en colas | Los límites demasiado bajos causan inanición y ocio frecuente |
| Menos cambio de contexto y menos ramas obsoletas | Los límites demasiado altos no cambian nada y dan una falsa tranquilidad |
| Fomenta la colaboración y volcarse sobre el trabajo bloqueado | Requiere disciplina; los límites se erosionan en silencio bajo presión |
| Hace posible el pronóstico a partir de los datos de rendimiento | Se puede abusar de las políticas de urgencia hasta que todo sea urgente |

La tensión central está entre la eficiencia de recursos y la eficiencia de flujo. La gestión tradicional optimiza para mantener ocupada a cada persona, lo que maximiza la utilización local y alarga las colas. Los límites de WIP optimizan para que cada elemento de trabajo se mueva rápido de principio a fin, lo que a veces deja a una persona sin trabajo nuevo que empezar. Los equipos resuelven esto redefiniendo «ocupado»: cuando tu columna está llena, lo más productivo que puedes hacer es ayudar a terminar algo aguas abajo, mejorar una herramienta o eliminar la causa de un bloqueo recurrente. Aceptar algo de holgura en las personas es el precio de la velocidad en el sistema.

## Notas de implementación

- **Mapea primero el flujo de trabajo real.** Las columnas deberían reflejar cómo se mueve de verdad el trabajo hoy, incluidos los estados de espera como «listo para revisión».
- **Empieza holgado y después aprieta.** Empieza cerca del WIP actual y baja los límites paso a paso conforme el equipo se adapta; los primeros límites agresivos causan rebelión.
- **Cuenta los elementos bloqueados contra el límite.** Si no, bloquear se convierte en una forma de hacer espacio, y nada empuja a nadie a desbloquear.
- **Limita también las colas.** «Listo para pruebas» cuenta. Las columnas de búfer sin límite deshacen en silencio toda la práctica.
- **Cuidado con el heroísmo.** Una sola persona cargando varios elementos para «ayudar» es señal de un patrón de [Desarrollador héroe](../desarrollador-héroe/) y anula el límite.
- **Mide.** Sigue el tiempo de entrega, el rendimiento y un diagrama de flujo acumulado. Los límites son una hipótesis; los datos te dicen si ayudan.
- **Combínalo con un ritmo que puedas sostener.** Menos WIP reduce la multitarea frenética que socava el [Ritmo sostenible](../ritmo-sostenible/).

## Usos conocidos

- El Sistema de Producción Toyota usaba tarjetas kanban físicas para limitar el inventario entre las estaciones de manufactura; la práctica de software adapta esa idea.
- *Kanban* de Anderson describe su aplicación en el grupo de ingeniería de mantenimiento XIT de Microsoft y en Corbis.
- Las herramientas de tableros comunes, incluidas Jira y Azure Boards, admiten límites de WIP por columna.

## Patrones relacionados

- [Tiempo acotado](../tiempo-acotado/): limita la duración en lugar de la cantidad; muchos equipos usan ambos.
- [Definición de terminado](../definición-de-terminado/): define cuándo un elemento puede salir del sistema y liberar un espacio.
- [Contrapresión](../contrapresión/): la contraparte en tiempo de ejecución, donde un consumidor lleno frena a sus productores.
- [Mamparo](../mamparo/): pone un tope a las llamadas concurrentes a una dependencia, un límite de WIP para los recursos de software.
- [Limitación de tasa](../limitación-de-tasa/): limita las llegadas por ventana de tiempo, no los elementos en curso.
- [Entrega continua](../entrega-continua/): elimina las colas de despliegue que los límites de WIP a menudo exponen.
- [Ritmo sostenible](../ritmo-sostenible/): se sostiene con menos multitarea y un flujo más estable.
- [Desarrollador héroe](../desarrollador-héroe/): un antipatrón que socava los límites mediante la sobrecarga individual.

## Referencias y lecturas adicionales

- David J. Anderson, *Kanban: Successful Evolutionary Change for Your Technology Business*, Blue Hole Press, 2010.
- Donald G. Reinertsen, *The Principles of Product Development Flow: Second Generation Lean Product Development*, Celeritas Publishing, 2009.
- John D. C. Little, «A Proof for the Queuing Formula: L = λW», *Operations Research*, 9(3), 1961. <https://doi.org/10.1287/opre.9.3.383>
- Eliyahu M. Goldratt y Jeff Cox, *The Goal: A Process of Ongoing Improvement*, North River Press, 1984.
- Dominica DeGrandis, *Making Work Visible: Exposing Time Theft to Optimize Work and Flow*, IT Revolution, 2017.
- Mary Poppendieck y Tom Poppendieck, *Lean Software Development: An Agile Toolkit*, Addison-Wesley, 2003.
- Agile Alliance, «Kanban», Agile Glossary. <https://agilealliance.org/glossary/kanban/>
- Wikipedia, «Kanban (development)». <https://en.wikipedia.org/wiki/Kanban_(development)>
- Wikipedia, «Little's law». <https://en.wikipedia.org/wiki/Little%27s_law>
