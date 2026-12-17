---
title: Event Storming
slug: event-storming
category: domain-driven-design
kind: pattern
summary: Un taller colaborativo en el que las personas desarrolladoras y las expertas en el dominio mapean un proceso de negocio como una línea de tiempo de eventos de dominio en notas adhesivas, para descubrir rápido el dominio, sus problemas y sus fronteras.
aliases:
  - Tormenta de eventos
  - Event Storming
  - EventStorming
  - Event Storm
tags:
  - collaborative-modeling
  - workshop
  - domain-discovery
  - strategic-design
related:
  - evento-de-dominio
  - contexto-delimitado
  - lenguaje-ubicuo
  - agregado
  - dominio-central
  - mapa-de-contextos
  - fuente-de-eventos
  - historia-de-usuario
---
# Event Storming

## Resumen

Event Storming es un formato de taller creado por Alberto Brandolini en el que las personas que conocen un negocio y las que construyen su software modelan juntas un proceso sobre una pared muy larga. Empiezan escribiendo eventos de dominio (cosas que ocurrieron, en tiempo pasado, como «Pedido realizado») en notas adhesivas naranjas, los colocan en una línea de tiempo y después añaden capas de comandos, actores, políticas, sistemas externos y preguntas abiertas. En unas cuantas horas saca a la luz el entendimiento compartido, los desacuerdos y las fronteras naturales que llevaría semanas de entrevistas encontrar.

## También conocido como

EventStorming (la grafía del propio Brandolini, en una sola palabra). Quienes lo practican también dicen «un event storm» para una sola sesión.

## Intención

Construir rápido un entendimiento compartido y explícito de un dominio de negocio, poniendo en una sola sala a todas las personas con conocimiento relevante y dejándolas modelar el comportamiento del dominio como eventos en el tiempo, para que los huecos, los conflictos y las fronteras se hagan visibles antes de que alguien escriba código.

## Problema

Una tienda en línea quiere reconstruir su proceso de devoluciones. Hoy las devoluciones pasan por una aplicación de back office envejecida, un conjunto de hojas de cálculo del almacén y mucho correo. Ingeniería recibió un documento de requisitos de 40 páginas escrito por una analista de negocio después de entrevistar a cada departamento por separado.

El documento es cuidadoso y aun así está equivocado de formas que nadie puede ver. Atención al cliente cree que un reembolso se emite en cuanto la empresa de mensajería escanea el paquete. Finanzas cree que los reembolsos esperan hasta que el almacén inspecciona el artículo. El almacén sabe que los artículos dañados van a un socio de liquidación cuyas notas de crédito finanzas nunca concilia. Cada departamento describió con precisión su propia rebanada. Nadie describió los traspasos, porque ninguna persona es dueña de ellos, y la analista nunca los tuvo a todos en una misma sala.

Si ingeniería construye a partir de este documento, descubrirá las contradicciones incidente de producción a incidente de producción. Si programa más entrevistas, reunirá más rebanadas precisas y aun así se perderá las uniones. Lo que el equipo necesita es una forma de hacer visible todo el proceso a la vez, para las personas que tienen cada una un pedazo, lo bastante barata para hacerlo esta semana.

## Contexto y fuerzas

- **El conocimiento está distribuido.** Ninguna persona entiende el proceso de punta a punta; vive en muchas cabezas y departamentos.
- **Las especificaciones ocultan el desacuerdo.** Los documentos escritos a partir de entrevistas separadas suavizan los lugares donde los modelos mentales de las personas chocan.
- **El tiempo de las personas expertas es escaso.** Podrías conseguir un día de las personas correctas, no un mes.
- **La notación técnica excluye a la gente.** UML y los modelos de datos invitan a las personas desarrolladoras y silencian a todas las demás.
- **Al principio, el comportamiento importa más que la estructura.** Lo que pasa, en qué orden y por qué, revela más de un dominio que sus sustantivos.
- **Los talleres pueden descarrilarse.** Sin facilitación, la voz más fuerte o la persona de mayor rango le da forma al modelo.

## Solución

Invita a la mezcla correcta de personas (expertas en el dominio, desarrolladoras, de producto, de operaciones, a veces clientes), dales una superficie de modelado ilimitada, como un rollo largo de papel o una pizarra digital grande, muchas notas adhesivas de unos cuantos colores y marcadores. Después modelad por rondas, y cada una añade una capa:

1. **Exploración caótica.** Cada persona escribe eventos de dominio relevantes para el proceso (consulta [Evento de dominio](../evento-de-dominio/)), uno por nota adhesiva, en tiempo pasado: «Devolución solicitada», «Paquete recibido», «Artículo inspeccionado», «Reembolso emitido». Todavía sin discusión, sin orden, cantidad por encima de calidad.
2. **Impón la línea de tiempo.** Coloca los eventos de izquierda a derecha en el tiempo. Los duplicados y los desacuerdos saltan a la vista: dos nombres para el mismo evento, o dos departamentos que ponen el mismo evento en lugares distintos.
3. **Marca los puntos calientes.** Cualquier cosa confusa, disputada o dolorosa recibe una nota de punto caliente (a menudo rosa brillante o roja). «¿Quién decide que un artículo está dañado?» «Los reembolsos tardan 14 días y las personas clientes lo odian.»
4. **Añade personas y sistemas.** Anota los actores que disparan los eventos y los sistemas externos involucrados, como la empresa de mensajería o el proveedor de pagos.
5. **Encuentra los eventos pivote y las fronteras.** Algunos eventos marcan un cambio claro de fase («Artículo inspeccionado») y dividen la línea de tiempo en áreas con lenguaje y dueños distintos. Esas áreas son candidatas a contextos delimitados (consulta [Contexto delimitado](../contexto-delimitado/)).
6. **Profundiza donde importa.** En una sesión a nivel de proceso o de diseño, añade los comandos (azul), las políticas que reaccionan a los eventos («cada vez que un artículo pasa la inspección, emite un reembolso», lila), los modelos de lectura que informan las decisiones (verde), y los agregados (consulta [Agregado](../agregado/)) o reglas que aceptan o rechazan comandos (amarillo pálido grande).

Brandolini describe tres variantes principales que aplican esta misma gramática a distintas profundidades:

- **Big Picture (panorama general)**: toda una línea de negocio, muchos departamentos, centrada en el descubrimiento, los puntos calientes y las fronteras.
- **Process Modeling (modelado de procesos)**: un proceso en detalle, con comandos, políticas y modelos de lectura.
- **Software Design (diseño de software)**: diseñar el modelo real, añadiendo agregados y sus reglas, cerca del código.

Los participantes son:

- **Facilitador o facilitadora**: prepara el espacio, explica la notación conforme se necesita y mantiene al grupo en movimiento.
- **Personas expertas en el dominio**: aportan el conocimiento y el vocabulario.
- **Personas desarrolladoras y diseñadoras**: hacen preguntas, cuestionan los supuestos y después convierten el modelo en software.
- **La pared**: el modelo compartido y visible que todos editan.

Las convenciones de colores de arriba son comunes pero no un estándar; la propia notación de Brandolini ha evolucionado con los años. Elige una leyenda, ponla en la pared y mantente consistente durante la sesión.

## Estructura

```mermaid
flowchart LR
    A([Customer]) --> C1[Request Return]
    C1 --> E1{{Return Requested}}
    E1 --> P1[/Policy: whenever a return is requested, issue a label/]
    P1 --> C2[Issue Return Label]
    C2 --> X1[(Courier system)]
    X1 --> E2{{Return Label Issued}}
    E2 --> E3{{Parcel Received}}
    E3 --> C3[Record Inspection]
    C3 --> E4{{Item Inspected}}
    E4 --> P2[/Policy: if resellable, refund in full/]
    P2 --> C4[Issue Refund]
    C4 --> E5{{Refund Issued}}
    H>Hot spot: who decides damage?] -.- E4
```

Lee el diagrama de izquierda a derecha, como leerías la pared. Los actores emiten comandos. Los comandos, si se aceptan, producen eventos (aquí los hexágonos representan las notas naranjas). Las políticas reaccionan a los eventos emitiendo más comandos, a veces mediante sistemas externos. El punto caliente está pegado al evento donde el grupo no estuvo de acuerdo. Los huecos en esta cadena, como un evento sin causa o un comando sin resultado, son justo lo que la sesión busca exponer.

## Ejemplo

Event Storming en sí ocurre con personas y papel, no con código. Su valor para las personas desarrolladoras está en lo directamente que una sesión a nivel de diseño se traduce en software. Supón que la sesión de devoluciones produjo este flujo, y que el grupo acordó que un «caso de devolución» hace cumplir las reglas. Aquí hay un modelo en TypeScript que sigue de cerca la pared.

```typescript
// Domain events: the orange stickies, named exactly as on the wall.
export type ReturnEvent =
  | { type: "ReturnRequested"; returnId: string; orderId: string; sku: string; reason: string; at: Date }
  | { type: "ReturnLabelIssued"; returnId: string; trackingNumber: string; at: Date }
  | { type: "ParcelReceived"; returnId: string; warehouseId: string; at: Date }
  | { type: "ItemInspected"; returnId: string; condition: "resellable" | "damaged"; at: Date }
  | { type: "RefundIssued"; returnId: string; amountCents: number; at: Date };

// Commands: the blue stickies.
export type ReturnCommand =
  | { type: "RequestReturn"; returnId: string; orderId: string; sku: string; reason: string; deliveredAt: Date }
  | { type: "RecordInspection"; returnId: string; condition: "resellable" | "damaged" }
  | { type: "IssueRefund"; returnId: string; amountCents: number };

export class ReturnRejected extends Error {}

const RETURN_WINDOW_DAYS = 30;
const DAY_MS = 86_400_000;

// The aggregate: the large yellow sticky that accepts or rejects commands.
export class ReturnCase {
  private status: "none" | "requested" | "received" | "inspected" | "refunded" = "none";
  private condition: "resellable" | "damaged" | null = null;

  static fromHistory(events: readonly ReturnEvent[]): ReturnCase {
    const rc = new ReturnCase();
    for (const e of events) rc.apply(e);
    return rc;
  }

  handle(command: ReturnCommand, now: Date): ReturnEvent[] {
    switch (command.type) {
      case "RequestReturn": {
        if (this.status !== "none") throw new ReturnRejected("Return already exists");
        const ageDays = (now.getTime() - command.deliveredAt.getTime()) / DAY_MS;
        if (ageDays > RETURN_WINDOW_DAYS) throw new ReturnRejected("Outside the return window");
        const { returnId, orderId, sku, reason } = command;
        return [{ type: "ReturnRequested", returnId, orderId, sku, reason, at: now }];
      }
      case "RecordInspection": {
        if (this.status !== "received") throw new ReturnRejected("Parcel has not arrived");
        return [{ type: "ItemInspected", returnId: command.returnId, condition: command.condition, at: now }];
      }
      case "IssueRefund": {
        if (this.status !== "inspected") throw new ReturnRejected("Item not inspected yet");
        if (this.condition !== "resellable") throw new ReturnRejected("Damaged items follow the liquidation path");
        return [{ type: "RefundIssued", returnId: command.returnId, amountCents: command.amountCents, at: now }];
      }
    }
  }

  apply(event: ReturnEvent): void {
    switch (event.type) {
      case "ReturnRequested":
        this.status = "requested";
        break;
      case "ReturnLabelIssued":
        break; // no state change needed for the rules above
      case "ParcelReceived":
        this.status = "received";
        break;
      case "ItemInspected":
        this.status = "inspected";
        this.condition = event.condition;
        break;
      case "RefundIssued":
        this.status = "refunded";
        break;
    }
  }
}
```

Las políticas, las notas lilas, se convierten en pequeñas reacciones a eventos. El punto caliente sobre los artículos dañados sigue visible en el código como una rama explícita en lugar de un accidente.

```typescript
interface OrderLines {
  paidPriceCents(orderId: string, sku: string): Promise<number>;
}

interface CommandBus {
  send(command: ReturnCommand): Promise<void>;
}

interface LiquidationQueue {
  enqueue(returnId: string): Promise<void>;
}

// Policy: "Whenever an item is inspected as resellable, refund the price paid."
export function refundOnResellableInspection(
  orders: OrderLines,
  commands: CommandBus,
  liquidation: LiquidationQueue,
  lookup: (returnId: string) => Promise<{ orderId: string; sku: string }>,
) {
  return async (event: ReturnEvent): Promise<void> => {
    if (event.type !== "ItemInspected") return;
    if (event.condition === "damaged") {
      await liquidation.enqueue(event.returnId); // resolved hot spot: damaged goes to liquidation
      return;
    }
    const { orderId, sku } = await lookup(event.returnId);
    const amountCents = await orders.paidPriceCents(orderId, sku);
    await commands.send({ type: "IssueRefund", returnId: event.returnId, amountCents });
  };
}

// Usage: replay the history of one return and handle a new command.
const history: ReturnEvent[] = [
  { type: "ReturnRequested", returnId: "R-301", orderId: "O-9912", sku: "JKT-M-NAVY", reason: "too small", at: new Date("2026-12-02") },
  { type: "ReturnLabelIssued", returnId: "R-301", trackingNumber: "1Z999AA10123456784", at: new Date("2026-12-02") },
  { type: "ParcelReceived", returnId: "R-301", warehouseId: "WH-DAL", at: new Date("2026-12-08") },
];
const returnCase = ReturnCase.fromHistory(history);
const newEvents = returnCase.handle({ type: "RecordInspection", returnId: "R-301", condition: "resellable" }, new Date());
console.log(newEvents.map((e) => e.type)); // ["ItemInspected"]
```

Vale la pena notar dos cosas. Primero, los nombres en el código son los que el personal del almacén y de finanzas acordó en la sala, que es el [Lenguaje ubicuo](../lenguaje-ubicuo/) en acción. Segundo, nada aquí requiere [Fuente de eventos](../fuente-de-eventos/). El método `fromHistory` resulta reconstruir el estado a partir de eventos, pero podrías guardar `ReturnCase` como una fila y publicar los eventos mediante un outbox. Event Storming es una técnica de descubrimiento; no dicta la persistencia.

## Cuándo usarlo

- Al empezar un producto nuevo o una reescritura importante en un dominio que el equipo todavía no entiende.
- Un proceso cruza varios departamentos y nadie es dueño de él de punta a punta.
- Sospechas que los requisitos ocultan desacuerdos entre grupos.
- Necesitas encontrar las fronteras de un [Contexto delimitado](../contexto-delimitado/), o decidir qué parte es el [Dominio central](../dominio-central/), antes de dividir un monolito.
- Para incorporar rápido a personas desarrolladoras nuevas a un dominio complejo.
- Al diseñar un sistema orientado a eventos, donde los eventos son de todas formas la superficie de integración.
- Al explorar un problema operativo recurrente en el que cada persona ve solo su propio síntoma.

## Cuándo no usarlo

- El dominio es simple, se entiende bien y es mayormente CRUD. Una conversación corta y unas cuantas historias de usuario bastan (consulta [Historia de usuario](../historia-de-usuario/)).
- No puedes conseguir personas expertas en el dominio en la sala. Un taller de personas desarrolladoras adivinando el negocio produce ficción muy segura de sí misma.
- El objetivo es una especificación detallada de una sola pantalla o API. Event Storming encuentra procesos y fronteras; no reemplaza el diseño de interfaz de usuario ni los contratos de interfaz.
- La organización castiga el desacuerdo visible. Los puntos calientes se quedarán ocultos, y la pared reflejará la historia oficial, no la real.
- Necesitas reglas precisas y cargadas de datos (por ejemplo, tablas de impuestos). Captura aquí los eventos, y después usa técnicas basadas en ejemplos o tablas de decisión para el detalle de las reglas.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Saca a la luz el conocimiento y los conflictos entre equipos en horas en lugar de semanas | Requiere a las personas correctas al mismo tiempo, lo que es caro de organizar |
| La notación de baja tecnología permite que quienes no son ingenieros participen por completo | La calidad depende mucho de la habilidad de facilitación |
| Produce un modelo que corresponde directamente a eventos, comandos y agregados | La pared es una foto instantánea; queda obsoleta a menos que se capture y se revise |
| Revela fronteras naturales para los contextos delimitados y los equipos | Puede crear una falsa sensación de completitud sobre áreas que nadie en la sala conocía |
| Construye lenguaje compartido y confianza entre negocio e ingeniería | Las sesiones remotas pierden algo de energía y necesitan más estructura |

La tensión central está entre la amplitud y la profundidad. Una sesión Big Picture cubre toda una línea de negocio y encuentra los problemas importantes, pero se queda demasiado gruesa para diseñar a partir de ella. Una sesión a nivel de diseño es lo bastante precisa para guiar el código, pero solo para un proceso, y es fácil gastarla en una parte del negocio que no importa. La resolución habitual es hacerlas en ese orden: primero ve a lo amplio para encontrar los puntos calientes y el núcleo, después profundiza solo donde la sesión amplia mostró que vale la pena.

## Notas de implementación

- **Prepara la sala.** Quita las sillas del centro, despeja una pared larga y compra más notas adhesivas de las que crees necesitar. Para sesiones remotas, configura una pizarra digital con una leyenda fija y practica antes con la herramienta.
- **Invita a las personas con preguntas y a las personas con respuestas.** Las personas expertas en el dominio y las desarrolladoras que van a construir el sistema son esenciales; los gerentes que solo quieren un informe de avance no lo son.
- **Usa verbos en pasado para los eventos.** «Pago capturado», no «Capturar pago» ni «Pago». La gramática obliga a la gente a hablar de hechos.
- **Deja que se vea el desacuerdo.** Los eventos duplicados o en conflicto son señales, no errores. Márcalos como puntos calientes y discútelos después.
- **Fotografía y digitaliza.** Captura la pared al final, y convierte los resultados clave (eventos, fronteras, puntos calientes) en documentos que el equipo de verdad use, como un [Mapa de contextos](../mapa-de-contextos/).
- **No dejes que las personas desarrolladoras tomen el control.** Los comandos, los agregados y los modelos de lectura son para rondas posteriores. En una sesión Big Picture distraen del descubrimiento.
- **Repite.** Una segunda sesión unas semanas después, tras construir algo, normalmente encuentra lo que la primera pasó por alto.

## Patrones relacionados

- [Evento de dominio](../evento-de-dominio/): el bloque de construcción del taller, y a menudo del código resultante.
- [Contexto delimitado](../contexto-delimitado/): los eventos pivote y los cambios de lenguaje del taller sugieren dónde están las fronteras de los contextos.
- [Lenguaje ubicuo](../lenguaje-ubicuo/): el vocabulario que el grupo acuerda frente a la pared.
- [Agregado](../agregado/): la frontera de consistencia que se identifica en las sesiones a nivel de diseño.
- [Dominio central](../dominio-central/): las sesiones Big Picture ayudan a revelar qué parte del negocio merece la mayor inversión.
- [Mapa de contextos](../mapa-de-contextos/): un artefacto de seguimiento natural que registra las relaciones entre los contextos encontrados.
- [Fuente de eventos](../fuente-de-eventos/): un patrón de persistencia que guarda eventos; combina bien con Event Storming pero es independiente de él.
- [Historia de usuario](../historia-de-usuario/): describe piezas individuales de valor para la planificación; Event Storming describe el flujo completo en el que encajan.

## Referencias y lecturas adicionales

- Alberto Brandolini, *Introducing EventStorming*, Leanpub, publicado por entregas desde 2015. <https://leanpub.com/introducing_eventstorming>
- Alberto Brandolini, «Introducing Event Storming», Ziobrando's Lair (blog), noviembre de 2013. La primera descripción pública de la técnica. <https://ziobrando.blogspot.com/2013/11/introducing-event-storming.html>
- Sitio oficial de EventStorming. <https://www.eventstorming.com/>
- Vaughn Vernon, *Domain-Driven Design Distilled*, Addison-Wesley, 2016, capítulo 7, «Acceleration and Management Tools». <https://www.informit.com/store/domain-driven-design-distilled-9780134434421>
- Vlad Khononov, *Learning Domain-Driven Design*, O'Reilly, 2021, capítulo 12, «EventStorming». <https://www.oreilly.com/library/view/learning-domain-driven-design/9781098100124/>
- DDD Crew, «EventStorming Glossary and Cheat Sheet», GitHub. <https://github.com/ddd-crew/eventstorming-glossary-cheat-sheet>
- Eric Evans, *Domain-Driven Design: Tackling Complexity in the Heart of Software*, Addison-Wesley, 2003. <https://www.informit.com/store/domain-driven-design-tackling-complexity-in-the-heart-9780321125217>
- Wikipedia, «Event storming». <https://en.wikipedia.org/wiki/Event_storming>
