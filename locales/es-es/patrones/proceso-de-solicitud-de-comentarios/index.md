---
title: Proceso de solicitud de comentarios
slug: proceso-de-solicitud-de-comentarios
category: organizational
kind: pattern
summary: Propón los cambios significativos como documentos escritos que cualquier persona afectada pueda leer y comentar durante un periodo fijo antes de tomar una decisión.
aliases:
  - Proceso de RFC
  - Solicitud de discusión
  - Revisión de documentos de diseño
  - Request for Comments Process
  - RFC Process
  - Request for Discussion
  - Design Document Review
tags:
  - decision-making
  - documentation
  - architecture
  - collaboration
related:
  - registro-de-decisiones-de-arquitectura
  - el-arquitecto-también-implementa
  - revisión-de-código
  - inner-source
  - diseño-por-comité
  - discusión-del-cobertizo-para-bicicletas
  - parálisis-por-análisis
  - comunidad-de-práctica
---
# Proceso de solicitud de comentarios

## Resumen

Un proceso de solicitud de comentarios (RFC, Request for Comments) le pide a quien proponga un cambio significativo que lo escriba como un documento, lo haga circular entre todas las personas que podrían verse afectadas y reúna comentarios durante un periodo definido antes de tomar una decisión. Toma su nombre y su espíritu de la serie [Request for Comments](https://en.wikipedia.org/wiki/Request_for_Comments) que ha dado forma a Internet desde 1969. Bien hecho, le permite a una organización en crecimiento tomar decisiones transversales a la vista de todos, de forma asíncrona y con un rastro escrito.

## También conocido como

Proceso de RFC (RFC Process); solicitud de discusión (Request for Discussion, RFD) en Oxide Computer Company; documentos de diseño o revisiones de diseño (Design Document Review) en muchas empresas; propuestas de mejora en el código abierto (los PEP de Python, los KEP de Kubernetes).

## Intención

Sacar a la luz el conocimiento, las objeciones y las alternativas que existen en toda una organización antes de fijar una decisión significativa, y hacer que la toma de decisiones sea transparente, inclusiva y asíncrona en lugar de depender de quién estuvo en una reunión.

## Problema

Una empresa de comercio electrónico creció de tres equipos a quince. El trimestre pasado, el equipo de checkout decidió adoptar un message broker nuevo para los eventos de pedidos. Lo eligieron en una reunión de dos horas con su líder técnico y un arquitecto, y empezaron a construir. Seis semanas después, el equipo de almacén descubrió la decisión cuando le pidieron consumir los eventos nuevos. Ya se había estandarizado en otro broker, tenía runbooks operativos para él y una rotación de guardia que lo conocía bien. El equipo de la plataforma de datos se enteró un mes después, cuando sus trabajos de ingesta no pudieron leer el formato nuevo.

Nadie actuó de mala fe. El equipo de checkout tomó una decisión razonable con las personas que estaban en la sala. Pero la sala era demasiado pequeña, y nadie fuera de ella sabía que se estaba tomando una decisión. El coste de conciliar dos brokers se extendió por meses.

El fallo contrario es igual de común: cada decisión entre equipos va a un comité de arquitectura semanal, donde un puñado de personas con agendas saturadas se convierte en un cuello de botella, y las decisiones solo ocurren tan rápido como se reúne el comité.

## Contexto y fuerzas

- **El conocimiento está distribuido.** Las personas que saben de una restricción a menudo no son las que toman la decisión.
- **Las reuniones no escalan.** La revisión síncrona necesita la agenda de todos a la vez y no deja un registro escrito del razonamiento.
- **Escribir aclara el pensamiento.** Muchas propuestas cambian, o se abandonan, mientras sus autores las ponen por escrito.
- **La apertura invita al ruido.** Más revisores significan más comentarios, incluidos los que se salen del tema y los debates sobre trivialidades.
- **Las decisiones necesitan un final.** La discusión sin fecha límite ni quien decida deriva en [Parálisis por análisis](../parálisis-por-análisis/).
- **La autonomía importa.** Los equipos no deberían necesitar permiso para cada elección; solo las decisiones que afectan a otros deberían pasar por un proceso más amplio.

## Solución

Establece un proceso escrito y ligero para las decisiones que cruzan las fronteras entre equipos o que son difíciles de revertir:

1. **Escribe.** Quien propone escribe un RFC a partir de una plantilla: problema, objetivos y no objetivos, diseño propuesto, alternativas consideradas, riesgos, plan de despliegue y preguntas abiertas.
2. **Publica.** El RFC va a un lugar donde todos lo puedan encontrar, por lo general un repositorio (como pull request) o un espacio de documentos compartido, y se anuncia a las personas que probablemente se vean afectadas.
3. **Discute.** Cualquiera puede comentar durante un periodo de revisión definido. El autor responde, revisa y registra lo que cambió.
4. **Decide.** Una persona que decide, nombrada con claridad (el autor bajo un proceso de consejo, un grupo pequeño de aprobadores o un equipo de mantenedores), acepta, rechaza o pospone la propuesta. Algunos procesos añaden un periodo final de comentarios: una última ventana corta, anunciada de forma explícita, después de la cual la decisión queda firme.
5. **Registra.** Se conserva el estado final del RFC, y la decisión a menudo se destila en un [Registro de decisiones de arquitectura](../registro-de-decisiones-de-arquitectura/).

Los participantes son:

- **Autor**: es dueño de la propuesta, conduce la discusión y la revisa.
- **Revisores**: cualquier persona afectada o con conocimiento; comentan, plantean preocupaciones y sugieren alternativas.
- **Quien decide**: la persona o el grupo que rinde cuentas del resultado, nombrado de antemano.
- **Pastor** (opcional): una persona sénior que ayuda al autor a navegar el proceso y mantiene la discusión en curso.
- **Repositorio de RFC**: el hogar con búsqueda de todas las propuestas y su estado.

La Internet Engineering Task Force (IETF), cuyo proceso está documentado en el RFC 2026, muestra que la idea puede escalar a miles de participantes. Sus decisiones se basan en el [consenso aproximado](https://en.wikipedia.org/wiki/Consensus_decision-making) en lugar de la unanimidad, como explica el RFC 7282: la pregunta no es si todos están de acuerdo, sino si cada objeción se escuchó y se atendió. Los procesos de RFC corporativos son mucho más ligeros, pero las ideas centrales se trasladan.

## Estructura

```mermaid
stateDiagram-v2
    [*] --> Draft: author writes from template
    Draft --> InReview: published and announced
    InReview --> InReview: comments and revisions
    InReview --> FinalComment: decider signals intent
    FinalComment --> Accepted: no new blocking concerns
    FinalComment --> InReview: new concern raised
    InReview --> Rejected
    InReview --> Postponed
    Accepted --> Implemented
    Implemented --> [*]
    Rejected --> [*]
    Postponed --> Draft: revisited later
```

Un borrador se hace público cuando se anuncia. La revisión es iterativa y asíncrona. Cuando quien decide cree que la discusión convergió, anuncia un periodo final de comentarios con un resultado propuesto. El silencio durante esa ventana confirma la decisión; una preocupación genuinamente nueva reabre la revisión. Los RFC rechazados y pospuestos se quedan en el repositorio, lo que les ahorra a los futuros autores repetir discusiones antiguas.

## Ejemplo

Las reglas del proceso son más fáciles de mantener cuando un bot hace cumplir las partes aburridas. Este módulo de TypeScript modela el ciclo de vida de un RFC y las verificaciones que un bot del repositorio ejecuta de forma programada: recordar las revisiones que se estancan y cerrar automáticamente los periodos finales de comentarios.

```typescript
type RfcStatus = "draft" | "in-review" | "final-comment" | "accepted" | "rejected" | "postponed";

interface Rfc {
  id: number;
  title: string;
  author: string;
  deciders: string[];
  status: RfcStatus;
  statusChangedAt: Date;
  lastActivityAt: Date;
  proposedOutcome?: "accepted" | "rejected" | "postponed";
  blockingConcerns: { by: string; resolved: boolean }[];
}

interface ProcessPolicy {
  minReviewDays: number;
  finalCommentDays: number;
  staleAfterDays: number;
}

type BotAction =
  | { kind: "close-final-comment"; rfcId: number; outcome: NonNullable<Rfc["proposedOutcome"]> }
  | { kind: "reopen-review"; rfcId: number; reason: string }
  | { kind: "nudge"; rfcId: number; who: string[]; message: string };

const DAY_MS = 24 * 60 * 60 * 1000;
const daysSince = (from: Date, now: Date) => (now.getTime() - from.getTime()) / DAY_MS;

export function startFinalComment(rfc: Rfc, outcome: NonNullable<Rfc["proposedOutcome"]>, policy: ProcessPolicy, now: Date): Rfc {
  if (rfc.status !== "in-review") throw new Error(`RFC ${rfc.id} is not in review`);
  if (daysSince(rfc.statusChangedAt, now) < policy.minReviewDays) {
    throw new Error(`RFC ${rfc.id} needs at least ${policy.minReviewDays} days of review first`);
  }
  if (rfc.blockingConcerns.some((c) => !c.resolved)) {
    throw new Error(`RFC ${rfc.id} has unresolved blocking concerns`);
  }
  return { ...rfc, status: "final-comment", proposedOutcome: outcome, statusChangedAt: now };
}

export function reviewTick(rfcs: Rfc[], policy: ProcessPolicy, now: Date): BotAction[] {
  const actions: BotAction[] = [];
  for (const rfc of rfcs) {
    if (rfc.status === "final-comment" && rfc.proposedOutcome) {
      const open = rfc.blockingConcerns.filter((c) => !c.resolved);
      if (open.length > 0) {
        actions.push({ kind: "reopen-review", rfcId: rfc.id, reason: `New blocking concern from ${open[0]!.by}` });
      } else if (daysSince(rfc.statusChangedAt, now) >= policy.finalCommentDays) {
        actions.push({ kind: "close-final-comment", rfcId: rfc.id, outcome: rfc.proposedOutcome });
      }
    } else if (rfc.status === "in-review" && daysSince(rfc.lastActivityAt, now) >= policy.staleAfterDays) {
      actions.push({
        kind: "nudge",
        rfcId: rfc.id,
        who: rfc.deciders,
        message: `"${rfc.title}" has had no activity for ${policy.staleAfterDays} days. Decide, postpone, or ask for specific input.`,
      });
    }
  }
  return actions;
}

// Usage: a scheduled job loads open RFCs from the repository and applies the actions.
const policy: ProcessPolicy = { minReviewDays: 7, finalCommentDays: 5, staleAfterDays: 14 };
const now = new Date("2026-06-15T09:00:00Z");

const brokerRfc: Rfc = {
  id: 42,
  title: "Standardize on one message broker for domain events",
  author: "checkout-team",
  deciders: ["architecture-guild"],
  status: "in-review",
  statusChangedAt: new Date("2026-06-01T09:00:00Z"),
  lastActivityAt: new Date("2026-06-12T16:30:00Z"),
  blockingConcerns: [{ by: "warehouse-team", resolved: true }],
};

const inFinalComment = startFinalComment(brokerRfc, "accepted", policy, new Date("2026-06-09T09:00:00Z"));
for (const action of reviewTick([inFinalComment], policy, now)) {
  console.log(action); // { kind: "close-final-comment", rfcId: 42, outcome: "accepted" }
}
```

El código codifica tres decisiones de proceso que importan más que el código mismo: un periodo mínimo de revisión para que las personas en otras zonas horarias y de vacaciones tengan una oportunidad justa, una regla de que las preocupaciones bloqueantes sin resolver impiden el cierre, y un recordatorio a quienes deciden (no al autor) cuando un RFC se estanca, porque los RFC estancados casi siempre están esperando una decisión y no más comentarios.

## Cuándo usarlo

- Una decisión afecta a más de un equipo: infraestructura compartida, contratos entre servicios, elecciones de plataforma, convenciones de toda la organización.
- La organización es lo bastante grande o distribuida para que los revisores adecuados no quepan todos en una reunión, o trabajan en distintas zonas horarias.
- Quieres una historia con búsqueda de por qué se hicieron los cambios significativos y qué alternativas se rechazaron.
- Un proyecto de código abierto necesita una forma justa y transparente para que personas externas propongan cambios sustanciales.
- Quieres reemplazar un comité de revisión de arquitectura que es un cuello de botella con un proceso que escale.

## Cuándo no usarlo

- La decisión es local a un equipo y fácil de revertir. Deja que el equipo decida; exigir un RFC ahí solo lo frena.
- La pregunta necesita más experimentación rápida que discusión. Construye primero un [Spike](../spike/) y lleva la evidencia a un RFC si todavía hace falta.
- La organización es lo bastante pequeña para que todas las personas afectadas ya hablen a diario. Una conversación más un ADR basta.
- La cultura castiga el desacuerdo. Los comentarios escritos van a ser silenciosos o políticos, y el proceso se convierte en teatro.
- Una emergencia necesita acción ya. Decide, actúa y escribe el RFC o el ADR después para recoger el razonamiento.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Reúne conocimiento de toda la organización antes del compromiso | Más lento que una decisión tomada en una sala |
| Asíncrono: funciona entre zonas horarias y agendas | Escribir un buen RFC requiere un esfuerzo real |
| Deja un registro duradero y con búsqueda del razonamiento y las alternativas | Invita a la [Discusión del cobertizo para bicicletas](../discusión-del-cobertizo-para-bicicletas/) sobre detalles fáciles de discutir |
| Les da a todos, no solo a las personas sénior, una forma de proponer cambios | Puede deslizarse hacia el [Diseño por comité](../diseño-por-comité/) sin alguien claro que decida |
| Escribir expone las propuestas débiles antes de que alguien las construya | Sin fechas límite, la revisión deriva y las propuestas se estancan |

La tensión central está entre la inclusión y la determinación. Cuantas más personas invitas, más conocimiento reúnes y más difícil es converger. Los procesos de RFC exitosos resuelven esto separando las aportaciones de la decisión: cualquiera puede comentar, una persona o un grupo nombrado decide, y el periodo de revisión tiene un final. La apertura sin alguien que decida produce parálisis; alguien que decide sin apertura reproduce la sala de reuniones.

## Notas de implementación

- **Define el umbral.** Anota qué decisiones necesitan un RFC (por ejemplo, almacenes de datos de producción nuevos, cambios a APIs públicas, cualquier cosa que afecte a más de un equipo). Todo lo demás es una decisión del equipo.
- **Nombra de antemano a quien decide.** Cada RFC dice quién va a decidir. Bajo un proceso de consejo, el autor decide después de pedir consejo a todas las personas afectadas; el enfoque que describe Andrew Harmel-Law combina esto con los ADR.
- **Usa una plantilla, y mantenla corta.** Problema, propuesta, alternativas, riesgos, despliegue. Pide los no objetivos de forma explícita; evitan las discusiones sobre el alcance.
- **Separa las preocupaciones bloqueantes de las sugerencias.** Deja que los revisores marquen un comentario como bloqueante. Solo las preocupaciones bloqueantes se deben resolver antes de la aceptación.
- **Acota el tiempo de la revisión.** De una a dos semanas es lo común, con un periodo final de comentarios más corto. Anuncia ambos con claridad.
- **Haz que el archivo tenga búsqueda.** Numera los RFC y guárdalos en un repositorio o en un espacio indexado. Los RFC antiguos rechazados son valiosos.
- **Registra la decisión.** Una vez aceptado, resúmelo en un [Registro de decisiones de arquitectura](../registro-de-decisiones-de-arquitectura/) para que el resultado sea fácil de encontrar sin releer toda la discusión.
- **Átalo a la práctica.** Las propuestas basadas en código que funciona, a menudo de un estilo de trabajo de [El arquitecto también implementa](../el-arquitecto-también-implementa/), reciben revisiones mejores y más rápidas.

## Usos conocidos

- La IETF publica los estándares de Internet como RFC, siguiendo el proceso definido en el RFC 2026. La serie empezó con el RFC 1, «Host Software», de Steve Crocker en 1969.
- El proyecto Rust decide los cambios sustanciales al lenguaje y a las bibliotecas mediante RFC en el repositorio `rust-lang/rfcs`, incluido un periodo final de comentarios.
- Python usa las Python Enhancement Proposals (PEP), descritas en el PEP 1.
- Kubernetes usa las Kubernetes Enhancement Proposals (KEP) en el repositorio `kubernetes/enhancements`.
- Oxide Computer Company lleva su proceso interno como Requests for Discussion, descrito públicamente en el RFD 1.
- Muchas empresas usan documentos de diseño revisados por pares antes de empezar un trabajo grande; Malte Ubl describió la práctica de Google.

## Patrones relacionados

- [Registro de decisiones de arquitectura](../registro-de-decisiones-de-arquitectura/): el registro conciso de la decisión a la que llega un RFC; los RFC guardan la discusión, los ADR el resultado.
- [El arquitecto también implementa](../el-arquitecto-también-implementa/): ancla las propuestas en código real, lo que mejora la calidad de los RFC.
- [Revisión de código](../revisión-de-código/): la misma revisión escrita y asíncrona aplicada al código en lugar de a las propuestas.
- [Inner source](../inner-source/): colaboración abierta entre equipos, que a menudo usa RFC para las contribuciones más grandes.
- [Comunidad de práctica](../comunidad-de-práctica/): un foro natural para revisar RFC sobre preocupaciones compartidas.
- [Diseño por comité](../diseño-por-comité/): el antipatrón en el que arriesga caer un proceso de RFC sin alguien claro que decida.
- [Discusión del cobertizo para bicicletas](../discusión-del-cobertizo-para-bicicletas/): una atención desproporcionada a detalles triviales, un riesgo común en la revisión abierta.
- [Parálisis por análisis](../parálisis-por-análisis/): lo que pasa cuando los periodos de revisión nunca terminan.

## Referencias y lecturas adicionales

- Scott Bradner, RFC 2026, «The Internet Standards Process -- Revision 3», IETF, 1996. <https://www.rfc-editor.org/rfc/rfc2026>
- Steve Crocker, RFC 1, «Host Software», 1969. <https://www.rfc-editor.org/rfc/rfc1>
- Pete Resnick, RFC 7282, «On Consensus and Humming in the IETF», 2014. <https://www.rfc-editor.org/rfc/rfc7282>
- Oxide Computer Company, «RFD 1: Requests for Discussion». <https://rfd.shared.oxide.computer/rfd/0001>
- The Rust RFC Book y su repositorio. <https://rust-lang.github.io/rfcs/>
- Python Software Foundation, «PEP 1: PEP Purpose and Guidelines». <https://peps.python.org/pep-0001/>
- Repositorio de Kubernetes Enhancement Proposals. <https://github.com/kubernetes/enhancements>
- Malte Ubl, «Design Docs at Google», Industrial Empathy, 2020. <https://www.industrialempathy.com/posts/design-docs-at-google/>
- Gergely Orosz, «Scaling Engineering Teams via RFCs: Writing Things Down», The Pragmatic Engineer. <https://blog.pragmaticengineer.com/scaling-engineering-teams-via-writing-things-down-rfcs/>
- Andrew Harmel-Law, «Scaling the Practice of Architecture, Conversationally», martinfowler.com, 2021. <https://martinfowler.com/articles/scaling-architecture-conversationally.html>
