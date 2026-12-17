---
title: Asociación
slug: asociación
category: domain-driven-design
kind: pattern
summary: Cuando los contextos delimitados de dos equipos tienen éxito o fracasan juntos, haz que planifiquen, integren y publiquen en conjunto como socios en lugar de que uno le dicte al otro.
aliases:
  - Partnership
tags:
  - domain-driven-design
  - strategic-design
  - context-mapping
  - team-organization
related:
  - núcleo-compartido
  - cliente-proveedor
  - mapa-de-contextos
  - contexto-delimitado
  - caminos-separados
  - integración-continua
  - ley-de-conway
  - interruptor-de-funcionalidades
---
# Asociación

## Resumen

La asociación es una relación entre dos equipos cuyos contextos delimitados (consulta [Contexto delimitado](../contexto-delimitado/)) dependen uno del otro tan de cerca que uno no puede tener éxito mientras el otro fracasa. En lugar de que un equipo aguas arriba le dicte condiciones a uno aguas abajo, los dos equipos coordinan su planificación, gestionan juntos la integración y programan juntos sus lanzamientos. Evans la añadió al vocabulario de mapeo de contextos en el *Domain-Driven Design Reference* de 2015.

## Intención

Hacer explícita y gestionable una dependencia mutua entre dos equipos estableciendo una planificación conjunta, una integración de la que ambos son dueños y una entrega coordinada, para que los cambios de ningún equipo rompan al otro y ambos alcancen su objetivo compartido.

## Problema

Una empresa de entrega de comida está lanzando entregas programadas: las personas clientes piden hoy para recibir mañana a las 19:00 El equipo de pedidos es dueño del ciclo de vida del pedido y de la experiencia de la persona cliente. El equipo de despacho es dueño de la asignación de repartidores y del cálculo de rutas. Ninguno puede entregar la funcionalidad por sí solo. Pedidos necesita que despacho acepte una franja horaria futura y confirme la capacidad. Despacho necesita que pedidos envíe los pedidos programados con una ventana de entrega y que gestione las cancelaciones antes de que empiece la franja.

Al principio, los equipos tratan esto como cualquier integración aguas arriba y aguas abajo. Pedidos le pide una API a despacho; despacho la pone en su backlog para el próximo trimestre. Pedidos construye contra una interfaz adivinada. Despacho entrega algo distinto. La revisión de sprint de cada equipo se ve en verde, y el flujo de punta a punta no funciona. La fecha de lanzamiento de marketing se retrasa dos veces. Ambos equipos se culpan mutuamente, porque cada uno ve al otro como la dependencia.

El problema real es estructural. Estos dos contextos tienen una dependencia mutua respecto de un resultado compartido. Ninguno está aguas arriba. Una relación diseñada para la dependencia en un solo sentido no puede gestionarlo.

## Contexto y fuerzas

- **Dependencia mutua.** Cada equipo necesita cosas del otro. Ninguno puede tratarse como un proveedor fijo.
- **Objetivo compartido.** El resultado de negocio (la funcionalidad de entregas programadas) solo existe cuando ambos lados trabajan juntos.
- **Los modelos separados siguen importando.** Pedidos y despacho tienen modelos legítimamente distintos de un «pedido»; fusionarlos en un contexto perdería esa claridad.
- **La coordinación cuesta tiempo.** La planificación conjunta, las ceremonias compartidas y los lanzamientos sincronizados frenan el flujo independiente de cada equipo.
- **La confianza y la cercanía varían.** La asociación funciona cuando los equipos pueden hablar con facilidad y quieren cooperar. Fracasa ante la distancia organizacional, política o geográfica.
- **Las relaciones cambian.** Una asociación que encaja para un lanzamiento puede pasar a ser innecesaria una vez que la funcionalidad se estabiliza.

## Solución

Cuando un fallo en cualquiera de los dos contextos significaría que el objetivo compartido fracasa para ambos, haz socios a los equipos que son dueños de ellos. En la práctica:

- **Planificación conjunta.** Los equipos planifican juntos las funcionalidades que cruzan su frontera y alinean sus hitos.
- **Gestión conjunta de la integración.** La interfaz entre los contextos pertenece a ambos equipos. Cualquiera puede proponer cambios; ninguno la cambia de forma unilateral.
- **Pruebas de integración compartidas.** Una suite de pruebas que ejercita la interacción de punta a punta se ejecuta en los pipelines de ambos equipos, así que cualquier cambio que rompa al socio falla antes de fusionarse.
- **Lanzamientos coordinados.** Los cambios que afectan la interfaz salen juntos, a menudo detrás de un [Interruptor de funcionalidades](../interruptor-de-funcionalidades/) que controlan ambos equipos.
- **Comunicación directa.** Las personas desarrolladoras hablan entre sí, no mediante una cola de tickets.

Los participantes son:

- **Dos contextos delimitados**, cada uno con su propio modelo y su propio código.
- **Dos equipos**, cada uno dueño de un contexto, con un acuerdo permanente de cooperar.
- **El contrato de integración**, del que ambos son dueños y que hacen evolucionar juntos.
- **Una suite de pruebas conjunta y un plan de lanzamiento**, la maquinaria práctica que mantiene honesta la asociación.

La asociación es fácil de confundir con dos vecinos del [Mapa de contextos](../mapa-de-contextos/). Un [Núcleo compartido](../núcleo-compartido/) significa que los equipos comparten código o esquema reales, un subconjunto del modelo que ambos usan. La asociación no comparte modelo; comparte responsabilidad y un calendario. Una relación [Cliente-proveedor](../cliente-proveedor/) va en un solo sentido: las necesidades del cliente aguas abajo dan forma a los planes del proveedor aguas arriba, pero el proveedor no depende del cliente. La asociación va en ambos sentidos.

## Estructura

```mermaid
flowchart LR
    subgraph Ordering["Ordering team / context"]
        OModel["Order, DeliveryWindow"]
    end
    subgraph Dispatch["Dispatch team / context"]
        DModel["Job, Slot, Courier"]
    end
    OModel -- "reserve slot, cancel" --> DModel
    DModel -- "slot confirmed, slot lost" --> OModel
    Contract[["Jointly owned contract<br/>+ shared integration tests<br/>+ release toggle"]]
    Ordering -.- Contract
    Dispatch -.- Contract
```

Ambos contextos se envían y se reciben cosas mutuamente, que es lo que hace mutua la dependencia. La caja del contrato no es un componente compartido en tiempo de ejecución. Representa un acuerdo: las definiciones de mensajes y de API, una suite de pruebas que ejecutan ambos pipelines y un interruptor de lanzamiento que los equipos activan juntos.

## Ejemplo

El equipo de despacho expone una API de reserva de franjas, y el equipo de pedidos la consume. El equipo de despacho a su vez depende de pedidos para los eventos de cancelación. La parte interesante no es la API sino la prueba de integración mantenida en conjunto que ejecutan ambos repositorios, y el interruptor de lanzamiento que protege la funcionalidad.

```typescript
// Dispatch context: its own model of slots and capacity.
export interface SlotReservation {
  reservationId: string;
  orderRef: string;
  windowStart: Date;
  windowEnd: Date;
  status: "held" | "confirmed" | "released";
}

export class NoCapacityError extends Error {}

export class SlotService {
  private readonly reservations = new Map<string, SlotReservation>();
  constructor(private readonly capacityPerWindow: number) {}

  reserve(orderRef: string, windowStart: Date, windowEnd: Date): SlotReservation {
    const taken = [...this.reservations.values()].filter(
      (r) => r.status !== "released" && r.windowStart.getTime() === windowStart.getTime(),
    ).length;
    if (taken >= this.capacityPerWindow) throw new NoCapacityError(`No couriers free at ${windowStart.toISOString()}`);
    const reservation: SlotReservation = {
      reservationId: crypto.randomUUID(), orderRef, windowStart, windowEnd, status: "held",
    };
    this.reservations.set(reservation.reservationId, reservation);
    return reservation;
  }

  confirm(reservationId: string): void {
    this.mustFind(reservationId).status = "confirmed";
  }

  // Called when ordering publishes an OrderCanceled event: dispatch depends on ordering here.
  releaseForOrder(orderRef: string): void {
    for (const r of this.reservations.values()) if (r.orderRef === orderRef) r.status = "released";
  }

  private mustFind(id: string): SlotReservation {
    const r = this.reservations.get(id);
    if (!r) throw new Error(`Unknown reservation ${id}`);
    return r;
  }
}
```

```typescript
// Ordering context: its own model of scheduled orders.
export interface DispatchPort {
  reserve(orderRef: string, windowStart: Date, windowEnd: Date): { reservationId: string };
  confirm(reservationId: string): void;
  releaseForOrder(orderRef: string): void;
}

export interface Flags { isEnabled(flag: "scheduled-delivery"): boolean }

export type ScheduledOrder = {
  orderId: string;
  window: { start: Date; end: Date };
  reservationId: string;
  state: "placed" | "canceled";
};

export class SchedulingService {
  constructor(private readonly dispatch: DispatchPort, private readonly flags: Flags) {}

  place(orderId: string, start: Date): ScheduledOrder {
    if (!this.flags.isEnabled("scheduled-delivery")) throw new Error("Scheduled delivery is not available yet");
    const end = new Date(start.getTime() + 30 * 60_000);
    const { reservationId } = this.dispatch.reserve(orderId, start, end);
    this.dispatch.confirm(reservationId);
    return { orderId, window: { start, end }, reservationId, state: "placed" };
  }

  cancel(order: ScheduledOrder): ScheduledOrder {
    this.dispatch.releaseForOrder(order.orderId); // in production, an OrderCanceled event
    return { ...order, state: "canceled" };
  }
}
```

La asociación vive en este archivo de pruebas. Está en un pequeño repositorio del que ambos equipos son dueños (los paquetes `@acme/dispatch` y `@acme/ordering` son las compilaciones de los dos equipos), y el pipeline de CI de cada equipo lo ejecuta contra su compilación más reciente, así que un cambio en cualquier lado que rompa al otro falla antes de fusionarse. El ejemplo usa el ejecutor de pruebas integrado de Node.js.

```typescript
import { test } from "node:test";
import assert from "node:assert/strict";
import { SlotService, NoCapacityError } from "@acme/dispatch";
import { SchedulingService, type Flags } from "@acme/ordering";

const enabled: Flags = { isEnabled: () => true };
const sevenPm = new Date("2026-12-12T19:00:00Z");

test("a canceled scheduled order frees its courier slot for another customer", () => {
  const dispatch = new SlotService(1);
  const ordering = new SchedulingService(dispatch, enabled);

  const first = ordering.place("ord-1", sevenPm);
  assert.throws(() => ordering.place("ord-2", sevenPm), NoCapacityError);

  ordering.cancel(first);
  const second = ordering.place("ord-2", sevenPm);
  assert.equal(second.state, "placed");
});

test("the feature stays off until both teams flip the shared toggle", () => {
  const ordering = new SchedulingService(new SlotService(5), { isEnabled: () => false });
  assert.throws(() => ordering.place("ord-3", sevenPm), /not available yet/);
});
```

Ninguno de los equipos podría haber escrito solo la primera prueba. Codifica el resultado compartido, «la capacidad no se pierde cuando las personas clientes cancelan», que solo existe a través de ambos contextos. Cuando el equipo de despacho cambia después `releaseForOrder` para exigir un código de motivo, esta prueba falla en su pipeline, y el cambio va a la planificación conjunta en lugar de a producción.

## Cuándo usarlo

- Dos contextos tienen una dependencia mutua genuina: cada uno necesita al otro para entregar un resultado de negocio compartido.
- Los equipos pueden comunicarse con facilidad y tienen una cultura de trabajo cooperativa, idealmente en la misma organización y en zonas horarias parecidas.
- Una funcionalidad importante cruza ambos contextos y ambos deben hacer evolucionar sus modelos para sostenerla.
- Ningún equipo tiene autoridad natural sobre el otro, así que una relación aguas arriba y aguas abajo sería artificial.
- El acoplamiento es real pero los modelos son lo bastante distintos para que fusionar los contextos, o compartir un [Núcleo compartido](../núcleo-compartido/), sea un error.

## Cuándo no usarlo

- La dependencia va en un solo sentido. Usa [Cliente-proveedor](../cliente-proveedor/), o [Conformista](../conformista/) si el de aguas arriba no va a cooperar.
- Los equipos están lejos en organización, incentivos o geografía, así que la planificación conjunta sería lenta y frustrante.
- El valor de la integración es pequeño. [Caminos separados](../caminos-separados/) puede ser la mejor respuesta.
- Los dos contextos están tan enredados que en realidad son un solo modelo. Fusiónalos en un contexto delimitado y un equipo.
- Tienes muchos equipos que dependen todos unos de otros. Las asociaciones por pares entre muchos equipos producen una red de coordinación que estanca a todos; replantea las fronteras o introduce un [Servicio de host abierto](../servicio-de-host-abierto/).

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Los resultados compartidos se entregan sin que un equipo bloquee al otro | Sobrecarga continua de coordinación: planificación conjunta, reuniones, lanzamientos sincronizados |
| Los problemas de integración salen a la luz temprano mediante las pruebas compartidas | Cada equipo pierde algo de autonomía sobre su calendario |
| Cada contexto conserva su propio modelo y su propio código | Depende de la buena voluntad; se rompe si la confianza se erosiona o las prioridades divergen |
| Reconocimiento claro y explícito de la dependencia mutua | Tiende a atar a los equipos más tiempo del necesario |
| Fomenta la comunicación directa entre personas desarrolladoras | No escala a muchos equipos |

La tensión central es la colaboración frente a la autonomía. Una asociación cambia el flujo independiente de cada equipo por la capacidad de entregar algo que ninguno podría construir solo. Ese intercambio es excelente durante un periodo de descubrimiento conjunto y un mal trato como acuerdo permanente. Team Topologies hace una observación parecida sobre su modo de interacción de «colaboración»: es poderoso para la innovación y caro de sostener. Trata una asociación como algo con una vida útil, y planifica moverte hacia una relación más suelta una vez que la funcionalidad compartida se estabilice.

## Notas de implementación

- **Escribe la asociación en el mapa de contextos** con los dos equipos nombrados, el objetivo compartido y una fecha esperada de revisión.
- **Automatiza las pruebas compartidas.** Las pruebas de integración o de contrato conjuntas, ejecutadas en ambos pipelines, son lo que convierte las buenas intenciones en algo que se hace cumplir. La [Integración continua](../integración-continua/) entre las dos bases de código es el corazón técnico del patrón.
- **Coordina los lanzamientos con interruptores.** Un [Interruptor de funcionalidades](../interruptor-de-funcionalidades/) permite que ambos equipos desplieguen de forma independiente mientras lanzan juntos.
- **Haz sesiones cortas de planificación conjunta.** Un espacio recurrente de planificación entre equipos suele bastar; las reuniones diarias conjuntas rara vez se necesitan.
- **Mantén separados los modelos.** Resiste la tentación de compartir clases de dominio «para ahorrar tiempo». Eso convierte la asociación en un núcleo compartido sin que nadie lo haya decidido.
- **Ten en cuenta la [Ley de Conway](../ley-de-conway/).** Si los dos equipos se necesitan constantemente, la frontera del contexto delimitado puede estar en el lugar equivocado. Considera si una reorganización, o una [Maniobra inversa de Conway](../maniobra-inversa-de-conway/), eliminaría la necesidad de la asociación.
- **Planifica la salida.** Cuando la funcionalidad se estabilice, baja a cliente-proveedor o a un servicio de host abierto para que cada equipo recupere su independencia.

## Usos conocidos

- El *Domain-Driven Design Reference* de Evans (2015) incluye la asociación entre los patrones de mapeo de contextos, junto con las relaciones de su libro de 2003.
- *Learning Domain-Driven Design* de Vlad Khononov presenta la asociación como uno de los patrones de cooperación para integrar contextos delimitados, junto al núcleo compartido.
- La hoja de consulta de mapeo de contextos de DDD Crew incluye la asociación como un tipo de relación entre equipos para dibujar mapas de contextos.

## Patrones relacionados

- [Núcleo compartido](../núcleo-compartido/): la otra relación de cooperación estrecha; los equipos comparten parte del modelo mismo, en lugar de solo la responsabilidad y el calendario.
- [Cliente-proveedor](../cliente-proveedor/): una dependencia en un solo sentido donde las necesidades del de aguas abajo dan forma al plan del de aguas arriba; a menudo es en lo que se convierte una asociación una vez que las cosas se asientan.
- [Caminos separados](../caminos-separados/): la elección opuesta, sin integración y sin coordinación.
- [Mapa de contextos](../mapa-de-contextos/): donde se registra y se revisa la asociación.
- [Contexto delimitado](../contexto-delimitado/): las asociaciones conectan dos contextos que siguen siendo distintos.
- [Integración continua](../integración-continua/): la práctica que mantiene integrados de forma continua ambos lados.
- [Interruptor de funcionalidades](../interruptor-de-funcionalidades/): desacopla el despliegue del lanzamiento coordinado.
- [Ley de Conway](../ley-de-conway/): explica por qué las asociaciones persistentes pueden indicar fronteras mal ubicadas.

## Referencias y lecturas adicionales

- Eric Evans, *Domain-Driven Design Reference: Definitions and Pattern Summaries*, Domain Language, 2015. <https://www.domainlanguage.com/ddd/reference/>
- Eric Evans, *Domain-Driven Design: Tackling Complexity in the Heart of Software*, Addison-Wesley, 2003, capítulo 14, «Maintaining Model Integrity». <https://www.informit.com/store/domain-driven-design-tackling-complexity-in-the-heart-9780321125217>
- Vaughn Vernon, *Implementing Domain-Driven Design*, Addison-Wesley, 2013, capítulo 3, «Context Maps». <https://www.informit.com/store/implementing-domain-driven-design-9780321834577>
- Vlad Khononov, *Learning Domain-Driven Design*, O'Reilly Media, 2021, capítulo 4, «Integrating Bounded Contexts». <https://www.oreilly.com/library/view/learning-domain-driven-design/9781098100124/>
- Matthew Skelton y Manuel Pais, *Team Topologies: Organizing Business and Technology Teams for Fast Flow*, IT Revolution, 2019. <https://teamtopologies.com/book>
- DDD Crew, referencia y hoja de consulta de «Context Mapping». <https://github.com/ddd-crew/context-mapping>
- Martin Fowler, «Continuous Integration», martinfowler.com. <https://martinfowler.com/articles/continuousIntegration.html>
- Wikipedia, «Conway's law». <https://en.wikipedia.org/wiki/Conway%27s_law>
