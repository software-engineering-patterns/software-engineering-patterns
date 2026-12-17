---
title: Fuente de eventos
slug: fuente-de-eventos
category: architecture
kind: pattern
summary: Guarda cada cambio de una entidad como un evento inmutable en un log de solo agregado, y deriva el estado actual reproduciendo esos eventos.
aliases:
  - Abastecimiento de eventos
  - Event Sourcing
tags:
  - data
  - audit
  - domain-driven-design
  - persistence
related:
  - segregación-de-responsabilidades-de-comandos-y-consultas
  - instantánea
  - evento-de-dominio
  - agregado
  - arquitectura-dirigida-por-eventos
  - transferencia-de-estado-transportada-por-eventos
  - bandeja-de-salida-transaccional
  - memento
---
# Fuente de eventos

## Resumen

La fuente de eventos guarda la historia de una entidad en lugar de su estado más reciente. Cada cambio se registra como un evento inmutable, como `StockReceived` o `StockReserved`, que se agrega a un flujo por entidad, y el estado actual se calcula reproduciendo el flujo. Ganas una historia completa y confiable, la posibilidad de preguntar cuál era el estado en cualquier momento pasado y una fuente natural de eventos para otras partes del sistema. Lo pagas con un modelo de persistencia muy distinto que es más difícil de consultar, de evolucionar y de explicar.

## Intención

Hacer de la secuencia de hechos de negocio el sistema de registro, para que el estado sea una vista derivada y reproducible de lo que pasó y no un valor mutable que olvida cómo llegó ahí.

## Problema

Una empresa de distribución lleva los niveles de existencias por producto y por almacén en una tabla `stock` con una fila por artículo y una columna `on_hand`. Los pedidos reservan existencias, las recepciones las aumentan y los conteos cíclicos las corrigen. Cada operación lee la fila, calcula un número nuevo y lo vuelve a escribir.

Un lunes, el almacén reporta que hay físicamente una tarima de 240 taladros en el estante mientras el sistema dice 12. Finanzas quiere saber cuándo se descompuso el número y qué operación lo hizo. La tabla no lo puede decir: solo contiene el valor más reciente. El equipo agrega una tabla `audit` escrita por un trigger, y luego descubre que algunas rutas de código se saltan el trigger, que las filas de auditoría registran cambios de columnas en lugar de la intención de negocio ("on_hand cambió de 252 a 12" en lugar de "se confirmó la reservación del pedido 5531"), y que nadie confía en la tabla de auditoría tanto como en la principal, porque es un efecto secundario.

Se acumulan otras solicitudes. Quienes analizan datos quieren saber cuánto tiempo suelen pasar reservadas las existencias antes de enviarse. Un servicio de reportes nuevo necesita un feed de cada cambio de existencias. Un error en el código de reservaciones sobrerreservó existencias durante tres días, y el equipo necesita recalcular cuáles habrían sido los niveles correctos. Todas son preguntas sobre la historia, y un modelo que sobrescribe el estado ya tiró esa historia a la basura.

## Contexto y fuerzas

- **La historia tiene valor de negocio.** La auditoría, la resolución de disputas, la analítica y la depuración quieren saber qué pasó, en orden y por qué.
- **Un rastro de auditoría separado se desalinea.** Cuando el log es un subproducto del estado, ambos pueden discrepar, y el estado gana por defecto.
- **Otros sistemas necesitan notificaciones de cambios.** Publicar los cambios de forma confiable junto con las actualizaciones de estado es difícil cuando son dos escrituras separadas.
- **Las consultas quieren el estado actual.** La mayoría de las pantallas preguntan "¿cuántas hay ahora?", lo que un log de eventos crudo responde mal.
- **Los eventos son para siempre.** Una vez registrado, la forma de un evento debe seguir siendo legible, aunque el modelo de dominio cambie durante años.
- **La concurrencia sigue importando.** Dos reservaciones no deben tener éxito ambas sobre la última unidad en existencia.

## Solución

Trata los eventos como la fuente de verdad. Para cada entidad (normalmente un [Agregado](../agregado/)) mantén un flujo de eventos de solo agregado. Para manejar un comando, carga el flujo, pliega los eventos en el estado actual, decide qué eventos nuevos produce el comando y agrégalos. Nunca actualices ni borres un evento; las correcciones son eventos nuevos, como el asiento de ajuste de un contador y no una goma de borrar.

Los participantes son:

- **Eventos**: registros inmutables de hechos de negocio, nombrados en pasado, que llevan los datos necesarios para aplicarlos.
- **Flujo de eventos**: los eventos ordenados de una entidad, identificados por un id de flujo como `stock-WH1-DRILL-18V`.
- **Almacén de eventos**: una base de datos de [solo agregado](https://en.wikipedia.org/wiki/Append-only) de flujos que permite leer un flujo y agregar con una versión esperada, lo que te da [control de concurrencia optimista](https://en.wikipedia.org/wiki/Optimistic_concurrency_control).
- **Agregado**: una función pura de los eventos pasados al estado actual (a menudo llamada `evolve` o `apply`), más lógica de decisión que convierte un comando y el estado actual en eventos nuevos.
- **Proyecciones**: suscriptores que leen los eventos y construyen modelos de lectura fáciles de consultar, y por eso la fuente de eventos viaja tan seguido con [CQRS](../segregación-de-responsabilidades-de-comandos-y-consultas/).
- **Instantáneas** (opcionales): estados guardados de forma periódica que permiten cargar rápido los flujos largos; ver [Instantánea](../instantánea/).

Ten claro en qué se diferencia de ideas vecinas. La [Arquitectura dirigida por eventos](../arquitectura-dirigida-por-eventos/) usa eventos para *comunicar* componentes; la fuente de eventos los usa para *persistir* el estado, y un sistema puede hacer una cosa sin la otra. La [Transferencia de estado transportada por eventos](../transferencia-de-estado-transportada-por-eventos/) trata de poner suficientes datos en los eventos de integración para que los consumidores no tengan que volver a llamar. Un log de auditoría registra los cambios junto al estado; en la fuente de eventos, el log *es* el estado. La descripción original de Martin Fowler de 2005 también subraya la recompensa: con el log completo puedes reconstruir el estado desde cero, consultar el estado en cualquier punto del tiempo y reproducir los eventos con lógica corregida.

## Estructura

```mermaid
sequenceDiagram
    participant C as Command handler
    participant S as Event store
    participant A as Aggregate (fold)
    participant P as Projection
    C->>S: read stream stock-WH1-DRILL-18V
    S-->>C: events 1..n (version n)
    C->>A: fold events, then decide(command)
    A-->>C: new events
    C->>S: append(new events, expectedVersion n)
    S-->>C: ok, or concurrency conflict
    S-->>P: new events (subscription)
    P->>P: update read model
```

El manejador de comandos lee el flujo y anota su versión. Reconstruye el estado plegando los eventos, le pide al agregado que decida y agrega los eventos resultantes solo si el flujo sigue en la versión que leyó. Si otro escritor agregó primero, el almacén rechaza la adición y el manejador vuelve a cargar y lo intenta de nuevo. Las proyecciones se suscriben al almacén y construyen las vistas del estado actual que usan las consultas.

## Ejemplo

El dominio son las existencias de un producto en un almacén. Los eventos son objetos simples y serializables. El estado se deriva con una función pura `evolve`, y las decisiones también son funciones puras, lo que hace trivial probar la lógica central.

```typescript
type StockEvent =
  | { type: "StockReceived"; quantity: number; purchaseOrderId: string }
  | { type: "StockReserved"; quantity: number; orderId: string }
  | { type: "ReservationReleased"; orderId: string }
  | { type: "StockShipped"; orderId: string }
  | { type: "StockCounted"; countedOnHand: number; countedBy: string };

interface RecordedEvent {
  streamId: string;
  version: number;
  recordedAt: string;
  event: StockEvent;
}

interface StockState {
  onHand: number;
  reservations: Map<string, number>; // orderId -> quantity
}

const initialState = (): StockState => ({ onHand: 0, reservations: new Map() });

function evolve(state: StockState, event: StockEvent): StockState {
  const reservations = new Map(state.reservations);
  switch (event.type) {
    case "StockReceived":
      return { onHand: state.onHand + event.quantity, reservations };
    case "StockReserved":
      reservations.set(event.orderId, event.quantity);
      return { onHand: state.onHand, reservations };
    case "ReservationReleased":
      reservations.delete(event.orderId);
      return { onHand: state.onHand, reservations };
    case "StockShipped": {
      const quantity = reservations.get(event.orderId) ?? 0;
      reservations.delete(event.orderId);
      return { onHand: state.onHand - quantity, reservations };
    }
    case "StockCounted":
      return { onHand: event.countedOnHand, reservations };
  }
}

const available = (s: StockState): number =>
  s.onHand - [...s.reservations.values()].reduce((sum, q) => sum + q, 0);

function reserve(state: StockState, orderId: string, quantity: number): StockEvent[] {
  if (state.reservations.has(orderId)) return []; // already reserved: idempotent
  if (quantity <= 0) throw new Error("Quantity must be positive");
  if (available(state) < quantity) {
    throw new Error(`Only ${available(state)} available, ${quantity} requested`);
  }
  return [{ type: "StockReserved", quantity, orderId }];
}
```

El almacén de eventos solo necesita dos operaciones. Esta versión en memoria muestra el contrato esencial, incluida la verificación de la versión esperada que evita que dos escritores reserven ambos las últimas unidades.

```typescript
class ConcurrencyError extends Error {}

interface EventStore {
  read(streamId: string): Promise<RecordedEvent[]>;
  append(streamId: string, expectedVersion: number, events: StockEvent[]): Promise<number>;
}

class InMemoryEventStore implements EventStore {
  private readonly streams = new Map<string, RecordedEvent[]>();

  async read(streamId: string): Promise<RecordedEvent[]> {
    return [...(this.streams.get(streamId) ?? [])];
  }

  async append(streamId: string, expectedVersion: number, events: StockEvent[]): Promise<number> {
    const stream = this.streams.get(streamId) ?? [];
    if (stream.length !== expectedVersion) {
      throw new ConcurrencyError(`${streamId} is at ${stream.length}, expected ${expectedVersion}`);
    }
    const recordedAt = new Date().toISOString();
    for (const event of events) {
      stream.push({ streamId, version: stream.length + 1, recordedAt, event });
    }
    this.streams.set(streamId, stream);
    return stream.length;
  }
}

async function handle(
  store: EventStore,
  streamId: string,
  decide: (state: StockState) => StockEvent[],
  attempts = 3,
): Promise<void> {
  for (let attempt = 1; ; attempt++) {
    const history = await store.read(streamId);
    const state = history.reduce((s, r) => evolve(s, r.event), initialState());
    const newEvents = decide(state);
    if (newEvents.length === 0) return;
    try {
      await store.append(streamId, history.length, newEvents);
      return;
    } catch (error) {
      if (!(error instanceof ConcurrencyError) || attempt >= attempts) throw error;
    }
  }
}

// Usage
const store = new InMemoryEventStore();
const drills = "stock-WH1-DRILL-18V";

await handle(store, drills, () => [{ type: "StockReceived", quantity: 252, purchaseOrderId: "po-311" }]);
await handle(store, drills, (s) => reserve(s, "ord-5531", 240));
await handle(store, drills, () => [{ type: "ReservationReleased", orderId: "ord-5531" }]);

// "When did the number change, and why?" is now a read, not an investigation.
for (const r of await store.read(drills)) {
  console.log(r.version, r.recordedAt, r.event.type);
}

// State as of any version: fold only the first n events.
const asOfVersion = (events: RecordedEvent[], n: number) =>
  events.slice(0, n).reduce((s, r) => evolve(s, r.event), initialState());
console.log(available(asOfVersion(await store.read(drills), 2))); // 12
```

Cada pregunta de la sección del problema tiene ahora una respuesta directa. El flujo muestra exactamente qué operaciones cambiaron las existencias y por qué. Una proyección suscrita al almacén puede alimentar al servicio de reportes. Y si el código de reservaciones tenía un error, puedes arreglar `reserve`, conservar los eventos históricos y reproducirlos hacia modelos de lectura corregidos.

## Cuándo usarlo

- La historia de los cambios es parte del negocio: libros contables, inventario, reservaciones, siniestros, pedidos, cualquier cosa donde la gente pregunta "¿cómo llegamos aquí?".
- Necesitas un [rastro de auditoría](https://en.wikipedia.org/wiki/Audit_trail) confiable que no pueda desalinearse de los datos que describe.
- Varios consumidores posteriores necesitan cada cambio, y publicar esos cambios de forma confiable desde un modelo basado en estado está resultando difícil.
- Quieres responder preguntas temporales ("¿qué sabíamos el 3 de marzo?") o reconstruir vistas con lógica corregida.
- El dominio ya está modelado alrededor de [Eventos de dominio](../evento-de-dominio/), y el equipo entiende los agregados y la consistencia eventual.

## Cuándo no usarlo

- Datos CRUD simples donde solo importa el valor actual, como las preferencias de las personas usuarias o los datos de referencia.
- El equipo necesita consultas ad hoc entre entidades y no tiene ganas de construir ni operar proyecciones.
- Los datos deben borrarse de verdad a petición (por ejemplo bajo leyes de privacidad) y no tienes un plan para ello. Los logs de solo agregado y el borrado chocan; existen técnicas como el crypto-shredding, pero agregan trabajo.
- Entidades con flujos extremadamente largos y activos y sin un punto natural para cerrarlos o tomarles una instantánea.
- Como opción por defecto para todo el sistema. Como [CQRS](../segregación-de-responsabilidades-de-comandos-y-consultas/), rinde en contextos delimitados específicos y cuesta en todos los demás.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Historia y rastro de auditoría completos y confiables por construcción | Un modelo de persistencia poco familiar para la mayoría de quienes desarrollan y de las herramientas |
| Se puede reconstruir el estado en cualquier punto del tiempo | Las consultas del estado actual necesitan proyecciones, así que las lecturas son eventualmente consistentes |
| Los eventos alimentan directamente proyecciones, integraciones y analítica | Los esquemas de los eventos son permanentes y necesitan versionado y upcasting |
| Los errores se pueden arreglar y las vistas reconstruir reproduciendo | Los flujos largos cargan lento sin instantáneas |
| Las adiciones son simples y la contención es visible mediante las versiones | Borrar datos personales, y arreglar eventos malos, requieren técnicas especiales |

La tensión central está entre el valor de la historia y el costo de vivir con ella. Sobrescribir el estado es simple porque olvida; la fuente de eventos recuerda todo, y por eso cada decisión sobre el nombre y la forma de un evento se vuelve un compromiso a largo plazo. Los equipos a los que les va bien con ella mantienen los eventos pequeños, nombrados en el lenguaje del negocio y versionados de forma deliberada, e invierten pronto en herramientas de proyección. Los equipos que batallan normalmente la adoptaron en todas partes por su elegancia y no donde la historia se ganaba su lugar.

## Notas de implementación

- **Nombra los eventos en lenguaje de negocio y en pasado.** `ReservationReleased` cuenta una historia; `StockRowUpdated` no.
- **Mantén `evolve` pura y total.** Nunca debe lanzar un error con un evento que ya se aceptó, o ya no podrás cargar el flujo.
- **Versiona los esquemas de los eventos.** Agrega campos de forma compatible, y usa upcasters que transformen las formas viejas de los eventos en las nuevas al leerlos, en lugar de reescribir la historia.
- **Usa instantáneas solo cuando lo hayas medido.** La mayoría de los flujos son cortos. Cuando no lo son, guarda una instantánea cada N eventos; ver [Instantánea](../instantánea/).
- **Publica desde el almacén, no junto a él.** Las proyecciones y las integraciones deberían leer la suscripción o el log global del almacén de eventos, lo que evita las escrituras dobles. Si tienes que publicar a un intermediario separado, usa una [Bandeja de salida transaccional](../bandeja-de-salida-transaccional/).
- **Separa los eventos internos de los de integración.** Los eventos de dominio de un flujo son privados del agregado; publica para otros servicios un contrato estable y diseñado a propósito.
- **Prueba con dado, cuando, entonces.** Dados estos eventos pasados, cuando llega este comando, entonces espera estos eventos nuevos (o este error). Las funciones puras de arriba hacen que esas pruebas quepan en una línea.

## Usos conocidos

- Los libros contables y los sistemas de control de versiones como Git aplican la misma idea: el estado actual se deriva de una historia inmutable de cambios.
- EventStoreDB (ahora KurrentDB), una base de datos diseñada para flujos con fuente de eventos, creada por la empresa de Greg Young.
- Axon Framework y Marten (un almacén de eventos sobre PostgreSQL para .NET) ofrecen agregados y proyecciones con fuente de eventos.
- El Azure Architecture Center de Microsoft documenta el patrón con guías sobre la consistencia y el versionado de eventos.

## Patrones relacionados

- [Segregación de responsabilidades de comandos y consultas](../segregación-de-responsabilidades-de-comandos-y-consultas/): la forma habitual de atender las consultas del estado actual en un sistema con fuente de eventos.
- [Instantánea](../instantánea/): acelera la carga de flujos largos guardando el estado de forma periódica.
- [Evento de dominio](../evento-de-dominio/): los hechos de negocio que guarda la fuente de eventos.
- [Agregado](../agregado/): la frontera de consistencia que es dueña de cada flujo de eventos.
- [Arquitectura dirigida por eventos](../arquitectura-dirigida-por-eventos/): usa los eventos para comunicarse; complementaria pero distinta de usarlos para almacenar.
- [Transferencia de estado transportada por eventos](../transferencia-de-estado-transportada-por-eventos/): eventos de integración que llevan el estado a otros servicios.
- [Bandeja de salida transaccional](../bandeja-de-salida-transaccional/): publicación confiable cuando el almacén de eventos y el intermediario están separados.
- [Memento](../memento/): captura instantáneas del estado para deshacer; la fuente de eventos captura en cambio los cambios.

## Referencias y lecturas adicionales

- Martin Fowler, "Event Sourcing", martinfowler.com, 2005. <https://martinfowler.com/eaaDev/EventSourcing.html>
- Greg Young, "CQRS Documents", 2010. Trata la fuente de eventos como el modelo de almacenamiento detrás de CQRS. <https://cqrs.files.wordpress.com/2010/11/cqrs_documents.pdf>
- Microsoft, "Event Sourcing pattern", Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/patterns/event-sourcing>
- Chris Richardson, "Pattern: Event sourcing", microservices.io. <https://microservices.io/patterns/data/event-sourcing.html>
- Martin Fowler, "What do you mean by Event-Driven?", martinfowler.com, 2017. <https://martinfowler.com/articles/201701-event-driven.html>
- Vaughn Vernon, *Implementing Domain-Driven Design*, Addison-Wesley, 2013. El apéndice A trata los agregados con fuente de eventos.
- Martin Kleppmann, *Designing Data-Intensive Applications*, O'Reilly, 2017. El capítulo 11 trata la fuente de eventos y los flujos de cambios.
