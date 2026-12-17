---
title: Reunión diaria
slug: reunión-diaria
category: organizational
kind: pattern
summary: Una reunión corta a la misma hora cada día en la que el equipo inspecciona el avance hacia su objetivo, detecta bloqueos y vuelve a planificar juntos el siguiente día de trabajo.
aliases:
  - Daily Scrum
  - Reunión rápida diaria
  - Reunión de pie
  - Daily Stand-Up
  - Daily huddle
  - Stand-up meeting
tags:
  - agile
  - scrum
  - extreme-programming
  - team-practices
  - coordination
related:
  - retrospectiva
  - tiempo-acotado
  - límite-de-trabajo-en-curso
  - historia-de-usuario
  - programación-en-pareja
  - equipo-multifuncional
  - gestión-de-hongos
---
# Reunión diaria

## Resumen

La reunión diaria (daily stand-up) es una reunión de 15 minutos como máximo, a la misma hora cada día hábil, en la que las personas que hacen el trabajo revisan su avance hacia el objetivo actual y acuerdan qué hacer después. Su propósito es la coordinación entre pares, no rendir cuentas a un responsable. Los problemas se nombran en la reunión diaria y se resuelven justo después por las pocas personas que necesitan involucrarse.

## También conocido como

Daily Scrum (el nombre de la Guía de Scrum); reunión rápida diaria (Daily huddle); [reunión de pie](https://en.wikipedia.org/wiki/Stand-up_meeting) (Stand-up meeting). El nombre viene de la costumbre de estar de pie, que mantiene corta la reunión porque nadie quiere estar de pie mucho tiempo.

## Intención

Mantener a un equipo alineado día a día en un objetivo compartido, sacar a la luz los bloqueos en el mismo día en que aparecen y permitir que el equipo vuelva a planificar su propio trabajo con frecuencia, costando el menor tiempo posible.

## Problema

Un equipo de seis está construyendo un flujo de devoluciones nuevo para una tienda en línea. Cada desarrollador tomó un ticket y trabaja en él con los auriculares puestos. El lunes, Aisha descubre que la API de reembolsos de la que depende devuelve los importes en una unidad de moneda distinta de la esperada. Supone que el equipo de plataforma lo va a corregir y lo esquiva. El miércoles, Ben termina la pantalla de impresión de etiquetas y empieza algo nuevo, sin saber que Chen lleva dos días atascado esperando el formato de la etiqueta, una pregunta que Ben podría haber respondido en un minuto. El jueves el responsable pide un informe de avance, todos escriben un párrafo en el chat y nadie lee el de los demás.

Para el viernes, tres personas están bloqueadas de formas que otro compañero podría haber desbloqueado, dos personas construyeron versiones incompatibles del mismo helper, y el objetivo del sprint está en peligro. Nadie hizo nada mal. Simplemente el equipo no tenía un momento regular para ver juntos el trabajo.

## Contexto y fuerzas

- **Los problemas son más baratos el día en que aparecen.** Un bloqueo encontrado el primer día cuesta una hora; encontrado el cuarto día, cuesta la iteración.
- **Los equipos solo se autoorganizan si comparten una imagen.** Para decidir quién debería tomar qué, todos necesitan ver el tablero completo.
- **Las reuniones son caras.** Seis personas durante 30 minutos son tres horas-persona al día, casi dos días a la semana.
- **Las interrupciones rompen la concentración.** Una reunión a media mañana la parte en dos bloques cortos y menos útiles.
- **Los informes de estado desplazan la colaboración.** Cuando la gente le habla a un responsable, justifica su tiempo en lugar de pedir ayuda.
- **Los equipos remotos y distribuidos pierden la conciencia del entorno.** Sin una sala compartida, nadie escucha de pasada que un colega está atascado.

## Solución

Haz una reunión corta y con tiempo acotado cada día hábil a la misma hora y en el mismo lugar (o videollamada), para las personas que hacen el trabajo hacia un objetivo compartido. Mantenla en 15 minutos aunque el equipo sea grande. Céntrala en el trabajo y el objetivo, no en la actividad de cada persona.

El formato clásico, del Scrum temprano, hace que cada persona responda tres preguntas: qué hice ayer que nos ayudó hacia el objetivo, qué voy a hacer hoy y qué me está estorbando. La Guía de Scrum de 2020 quitó las preguntas obligatorias y solo declara el propósito: inspeccionar el avance hacia la Sprint Goal y adaptar el plan. Muchos equipos con experiencia prefieren **recorrer el tablero**: repasar los elementos de trabajo desde la columna de la derecha (los más cercanos a terminarse) hacia la izquierda, preguntando qué necesita cada elemento para avanzar. Recorrer el tablero mantiene la atención en terminar el trabajo en lugar de en lo que cada persona estuvo haciendo, y expone los elementos que nadie ha tocado.

Los participantes son:

- **Los desarrolladores**: todas las personas que hacen el trabajo hacia el objetivo, incluidos testers y diseñadores en un [Equipo multifuncional](../equipo-multifuncional/). Son dueños de la reunión.
- **Facilitador**: a menudo un Scrum Master o líder del equipo al principio, que después rota. Mantiene la reunión dentro del tiempo acotado y mueve las discusiones largas a después de la reunión.
- **El tablero**: físico o digital, que muestra cada elemento en vuelo y su estado. Es la agenda.
- **Observadores**: las personas dueñas de producto, los responsables y las partes interesadas pueden escuchar, pero la reunión no es para ellos.

La regla más útil es: **nómbralo ahora, resuélvelo después**. Cuando un tema necesita más de una o dos frases, alguien dice «veámoslo después», y solo se quedan las personas involucradas. La reunión diaria es la tabla de enrutamiento; las conversaciones de seguimiento son donde se hace el trabajo.

Compárala con una [Retrospectiva](../retrospectiva/), que ocurre en cada iteración y mira cómo trabaja el equipo. La reunión diaria solo mira el trabajo mismo, y solo un día hacia adelante.

## Estructura

```mermaid
sequenceDiagram
    participant T as Team
    participant B as Board
    participant F as Facilitator
    F->>T: Start on time (15 min timebox)
    loop Each column, right to left
        T->>B: What does this item need to move?
        B-->>T: Blocked, aging, or unowned items stand out
        T->>F: "Take it after" for longer topics
    end
    F->>T: Recap the goal, blockers, and follow-ups
    Note over T: Stand-up ends
    T->>T: Small follow-up huddles with only the people involved
```

El facilitador empieza a tiempo sin importar quién falte. El equipo recorre el tablero desde los elementos más cercanos a terminarse, porque terminar el trabajo vale más que empezarlo. Los elementos bloqueados, los que llevan demasiado tiempo en una columna y los que no tienen dueño resaltan y reciben un siguiente paso con nombre. Todo lo que necesita discusión se aparta para una charla de seguimiento. La reunión termina con un repaso corto del objetivo y de quién está ayudando a quién.

## Ejemplo

La reunión misma no necesita código, pero muchos equipos generan una vista de «recorrido del tablero» desde su gestor de tareas para prepararla. Este script de TypeScript lee los elementos de trabajo, los ordena como lo haría un recorrido del tablero y resalta lo que merece atención: los elementos bloqueados, los que pasaron el tiempo de ciclo usual del equipo y las columnas por encima de su [Límite de trabajo en curso](../límite-de-trabajo-en-curso/).

```typescript
type Column = "Ready" | "In progress" | "In review" | "Testing" | "Done";

interface WorkItem {
  key: string;
  title: string;
  column: Column;
  assignees: string[];
  enteredColumnAt: Date;
  blockedReason?: string;
}

interface BoardPolicy {
  columnOrder: Column[]; // left to right
  wipLimits: Partial<Record<Column, number>>;
  agingThresholdDays: Partial<Record<Column, number>>;
}

interface WalkLine {
  key: string;
  column: Column;
  flags: string[];
  prompt: string;
}

const DAY_MS = 86_400_000;

export function prepareBoardWalk(items: WorkItem[], policy: BoardPolicy, now = new Date()): {
  lines: WalkLine[];
  columnWarnings: string[];
} {
  const active = items.filter((i) => i.column !== "Done");
  const rightToLeft = [...policy.columnOrder].reverse();

  const columnWarnings = rightToLeft.flatMap((column) => {
    const limit = policy.wipLimits[column];
    const count = active.filter((i) => i.column === column).length;
    return limit !== undefined && count > limit
      ? [`${column} has ${count} items (limit ${limit}): who can help finish one before starting more?`]
      : [];
  });

  const lines = rightToLeft.flatMap((column) =>
    active
      .filter((i) => i.column === column)
      .sort((a, b) => a.enteredColumnAt.getTime() - b.enteredColumnAt.getTime())
      .map((item): WalkLine => {
        const flags: string[] = [];
        const ageDays = Math.floor((now.getTime() - item.enteredColumnAt.getTime()) / DAY_MS);
        const threshold = policy.agingThresholdDays[column];
        if (item.blockedReason) flags.push(`BLOCKED: ${item.blockedReason}`);
        if (threshold !== undefined && ageDays > threshold) flags.push(`AGING: ${ageDays}d in ${column}`);
        if (item.assignees.length === 0 && column !== "Ready") flags.push("NO OWNER");
        const prompt = item.blockedReason
          ? "Who can unblock this today?"
          : flags.length > 0
            ? "What is the next step, and does anyone need to pair on it?"
            : "Anything needed to move this right?";
        return { key: item.key, column, flags, prompt };
      }),
  );

  return { lines, columnWarnings };
}
```

El líder del equipo, o un bot en el chat del equipo, lo ejecuta unos minutos antes de la reunión diaria:

```typescript
const now = new Date("2026-03-12T09:20:00Z");
const daysAgo = (n: number) => new Date(now.getTime() - n * DAY_MS);

const policy: BoardPolicy = {
  columnOrder: ["Ready", "In progress", "In review", "Testing", "Done"],
  wipLimits: { "In progress": 3, "In review": 2 },
  agingThresholdDays: { "In progress": 3, "In review": 1, Testing: 2 },
};

const items: WorkItem[] = [
  { key: "RET-41", title: "Print return label", column: "Testing", assignees: ["Ben"], enteredColumnAt: daysAgo(1) },
  { key: "RET-38", title: "Refund to original payment", column: "In review", assignees: ["Aisha"], enteredColumnAt: daysAgo(2) },
  { key: "RET-44", title: "Return reason picker", column: "In progress", assignees: ["Chen"], enteredColumnAt: daysAgo(4),
    blockedReason: "waiting on label format" },
  { key: "RET-45", title: "Email confirmation", column: "In progress", assignees: [], enteredColumnAt: daysAgo(1) },
  { key: "RET-46", title: "Restocking rules", column: "In progress", assignees: ["Dana"], enteredColumnAt: daysAgo(0) },
  { key: "RET-47", title: "Admin returns list", column: "In progress", assignees: ["Eli"], enteredColumnAt: daysAgo(0) },
];

const walk = prepareBoardWalk(items, policy, now);
walk.columnWarnings.forEach((w) => console.log(`! ${w}`));
for (const line of walk.lines) {
  console.log(`${line.column.padEnd(12)} ${line.key}  ${line.flags.join(", ") || "-"}  -> ${line.prompt}`);
}
// ! In progress has 4 items (limit 3): who can help finish one before starting more?
// Testing      RET-41  -  -> Anything needed to move this right?
// In review    RET-38  AGING: 2d in In review  -> What is the next step, and does anyone need to pair on it?
// In progress  RET-44  BLOCKED: waiting on label format, AGING: 4d in In progress  -> Who can unblock this today?
// In progress  RET-45  NO OWNER  -> What is the next step, and does anyone need to pair on it?
// In progress  RET-46  -  -> Anything needed to move this right?
// In progress  RET-47  -  -> Anything needed to move this right?
```

En la reunión, la salida hace el trabajo que debían hacer las tres preguntas, y mejor. Ben ve que Chen está bloqueado por el formato de la etiqueta que él acaba de terminar y acuerdan hablar justo después. Alguien toma la revisión que lleva dos días esperando, antes de que alguien empiece algo nuevo. El elemento de correo sin dueño o se reclama o vuelve a Ready. Todo el recorrido lleva menos de diez minutos, y nadie tuvo que recitar la actividad de ayer.

## Cuándo usarlo

- Un equipo de más o menos tres a diez personas comparte un objetivo para los próximos días o semanas y depende del trabajo de los demás.
- Los elementos de trabajo son lo bastante pequeños para que el avance de un día sea visible.
- Se espera que el equipo se autoorganice: que decida entre sí quién hace qué después.
- El equipo está distribuido y le falta la conciencia del entorno de una sala compartida.
- El equipo es nuevo o el trabajo es volátil, así que los planes cambian a diario.

## Cuándo no usarlo

- El «equipo» es un grupo de personas trabajando en cosas sin relación. Una reunión diaria solo va a producir recitales de avance; una sincronización semanal o una actualización asíncrona basta.
- La dirección quiere un informe de estado diario. Usa un panel de métricas; convertir la reunión diaria en un informe destruye su propósito y le enseña a la gente a decir «sin bloqueos».
- El equipo ya colabora de forma continua, por ejemplo con rotaciones de [Programación en pareja](../programación-en-pareja/) o programación en grupo a tiempo completo, y comparte un tablero en una sala. Una reunión diaria puede aportar poco; prueba una más corta o quítala y ve si algo hace falta.
- Las zonas horarias hacen imposible un horario compartido sin que alguien se una de noche. Usa una actualización escrita asíncrona, y reuníos de forma síncrona con menos frecuencia.
- La reunión dura de forma rutinaria 30 minutos o más y nadie va a hacer cumplir el tiempo acotado. Corrige eso primero, o el coste supera el beneficio.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Los bloqueos salen a la luz en un día | Interrumpe el trabajo concentrado todos los días, a menudo en un mal momento |
| Mantiene a todos alineados en el objetivo compartido | Se degrada fácilmente en informes de estado a un responsable |
| Permite que el equipo vuelva a planificar su propio trabajo con frecuencia | La cadencia diaria puede ser demasiado frecuente para el trabajo que avanza despacio |
| Construye en el equipo hábitos de pedir y ofrecer ayuda | Las discusiones largas se cuelan y revientan el tiempo acotado |
| Bajo coste cuando se mantiene en 15 minutos | Es incómoda entre zonas horarias; siempre a alguien le queda mal |

La tensión central está entre la alineación y la concentración. Un punto de contacto diario es la forma más barata de mantener sincronizado a un equipo, y cada minuto de él es un minuto de la atención de todos. La reunión solo se gana su lugar si se mantiene corta, se mantiene en el trabajo y desencadena colaboración real después. Si la gente sale de la reunión diaria sin haber aprendido nada que necesitara, cambia el formato (recorre el tablero, quita la ronda por persona) antes de decidir que la práctica no funciona.

## Notas de implementación

- **Misma hora, mismo lugar, empieza a tiempo.** La previsibilidad permite a la gente planificar su tiempo de concentración alrededor de ella. Quienes lleguen tarde se ponen al día después.
- **Elige la hora de forma deliberada.** Justo antes de la comida o justo después de una pausa natural interrumpe menos que a media mañana.
- **Háblale al equipo, no al líder.** Un facilitador que se pone a un lado, o un facilitador que rota, ayuda a romper el hábito de informar hacia arriba.
- **Recorre el tablero.** De derecha a izquierda, elemento por elemento, con un [Límite de trabajo en curso](../límite-de-trabajo-en-curso/) que haga de «ayuda a terminar antes de empezar» el comportamiento predeterminado.
- **Aparta todo lo largo.** Mantén una lista visible de seguimientos y atiéndelos justo después solo con las personas involucradas.
- **Cuidado con el «sin bloqueos» de todos los días.** Por lo general significa que la gente no se siente segura para plantear problemas, o que la reunión es demasiado pública. Plantéalo en la siguiente [Retrospectiva](../retrospectiva/).
- **Mantenla dentro de una disciplina de [Tiempo acotado](../tiempo-acotado/).** Si 15 minutos no bastan, puede que el equipo sea demasiado grande o los elementos demasiado grandes; considera dividir uno u otro.
- **Las variantes asíncronas** funcionan para los equipos distribuidos cuando las actualizaciones escritas son cortas, están atadas a elementos del tablero y de verdad se leen. Pierden el ida y vuelta rápido, así que combínalas con una llamada en vivo unas cuantas veces a la semana.

## Usos conocidos

- La Guía de Scrum define el Daily Scrum como un evento de 15 minutos para los Developers del Scrum Team.
- Los equipos de Extreme Programming adoptaron pronto la reunión diaria, y sigue siendo una parte estándar del día de la mayoría de los equipos de XP y Scrum.
- Los equipos de Kanban suelen hacer una reunión diaria centrada en el tablero y su flujo en lugar de en las personas.
- El artículo muy citado de Jason Yip en martinfowler.com cataloga patrones y antipatrones de las reuniones diarias reunidos de muchos equipos.

## Patrones relacionados

- [Retrospectiva](../retrospectiva/): inspecciona cómo trabaja el equipo en cada iteración; la reunión diaria inspecciona el trabajo cada día.
- [Tiempo acotado](../tiempo-acotado/): el límite de 15 minutos es lo que mantiene barata la reunión diaria.
- [Límite de trabajo en curso](../límite-de-trabajo-en-curso/): hace que el recorrido del tablero pregunte «quién puede ayudar a terminar esto» en lugar de «qué vas a empezar».
- [Historia de usuario](../historia-de-usuario/): las historias pequeñas hacen el avance diario lo bastante visible para discutirlo.
- [Programación en pareja](../programación-en-pareja/): la reunión diaria es un momento natural para decidir o rotar las parejas.
- [Equipo multifuncional](../equipo-multifuncional/): la forma de equipo que puede resolver la mayoría de los bloqueos sin salir de la sala.
- [Gestión de hongos](../gestión-de-hongos/): el antipatrón de falta de información que una reunión diaria sana contrarresta.

## Referencias y lecturas adicionales

- Ken Schwaber y Jeff Sutherland, *The Scrum Guide*, 2020. Consulta «Daily Scrum». <https://scrumguides.org/scrum-guide.html>
- Jason Yip, «It's Not Just Standing Up: Patterns for Daily Standup Meetings», martinfowler.com, 2016. <https://martinfowler.com/articles/itsNotJustStandingUp.html>
- Kent Beck y Cynthia Andres, *Extreme Programming Explained: Embrace Change*, 2.ª edición, Addison-Wesley, 2004.
- Ken Schwaber y Mike Beedle, *Agile Software Development with Scrum*, Prentice Hall, 2001.
- David J. Anderson, *Kanban: Successful Evolutionary Change for Your Technology Business*, Blue Hole Press, 2010.
- Wikipedia, «Stand-up meeting». <https://en.wikipedia.org/wiki/Stand-up_meeting>
- Wikipedia, «Scrum (software development)». <https://en.wikipedia.org/wiki/Scrum_(software_development)>
