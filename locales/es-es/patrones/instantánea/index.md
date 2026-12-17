---
title: Instantánea
slug: instantánea
category: data
kind: pattern
summary: Guarda periódicamente el estado calculado de un agregado con fuente de eventos para que cargarlo repita solo los eventos registrados después de la instantánea.
aliases:
  - Instantánea del agregado
  - Instantánea de fuente de eventos
  - Snapshot
  - Aggregate Snapshot
  - Event Sourcing Snapshot
tags:
  - event-sourcing
  - performance
  - persistence
  - domain-driven-design
related:
  - fuente-de-eventos
  - agregado
  - memento
  - vista-materializada
  - control-de-concurrencia-optimista
  - valor-versionado
  - evento-de-dominio
---
# Instantánea

## Resumen

En un sistema con fuente de eventos, el estado actual de un agregado se reconstruye repitiendo cada evento de su flujo. Una instantánea es una copia guardada de ese estado reconstruido en una posición conocida del flujo. Para cargar el agregado, lees la instantánea más reciente y repites solo los eventos que vinieron después, lo que convierte una carga que crece con toda la historia del flujo en una que crece solo con la actividad reciente.

## También conocido como

Instantánea del agregado (aggregate snapshot), instantánea de fuente de eventos (event sourcing snapshot). Algunos frameworks llaman al registro guardado un «evento de instantánea», aunque no es un evento de dominio y nunca debería tratarse como uno.

## Intención

Acotar el coste de rehidratar un agregado con fuente de eventos de larga vida, sin renunciar al flujo de eventos como la única fuente de verdad.

## Problema

Imagina un servicio de inventario de almacén construido con [Fuente de eventos](../fuente-de-eventos/). Cada unidad de mantenimiento de inventario (SKU) es un [Agregado](../agregado/) con su propio flujo: `StockReceived`, `StockReserved`, `ReservationReleased`, `StockShipped`, `StockAdjusted`. Un artículo de poco movimiento acumula unos cuantos cientos de eventos al año y carga en un milisegundo. Un artículo popular en un centro de distribución concurrido acumula cientos de eventos al día. Dos años después, su flujo tiene 200 000 eventos.

Cada comando contra ese SKU, ya sea una reserva desde el pago o una confirmación de envío desde el andén, empieza leyendo todo el flujo y plegándolo en la cantidad actual disponible. Leer 200 000 eventos del [almacén de eventos](https://en.wikipedia.org/wiki/Event_store), deserializarlos y aplicarlos tarda varios cientos de milisegundos. La latencia del pago sube. Peor aún, los artículos más calientes son los más lentos de cargar, así que el trabajo se concentra justo donde el tráfico es más pesado, y la ventana para los conflictos de [concurrencia optimista](https://en.wikipedia.org/wiki/Optimistic_concurrency_control) se amplía porque cada comando pasa más tiempo entre leer el flujo y anexarle eventos.

No hay nada malo en el modelo. Los eventos son correctos y el plegado es correcto. El problema es puramente que el coste de repetición crece sin límite para los agregados que viven mucho tiempo y cambian a menudo.

## Contexto y fuerzas

- **El flujo de eventos es la fuente de verdad.** Lo que añadas no debe competir con él. Si la instantánea y los eventos no coinciden, los eventos ganan.
- **El coste de repetición es proporcional a la longitud del flujo.** La mayoría de los agregados tienen flujos cortos y nunca necesitan ayuda; unos cuantos tienen flujos muy largos.
- **La forma en memoria del agregado cambia con el tiempo.** Los campos nuevos, los campos renombrados y los errores corregidos en los manejadores de eventos cambian todos lo que significa «estado actual». Los eventos son hechos estables; un objeto de estado serializado no lo es.
- **Las escrituras deben seguir siendo baratas.** Tomar una instantánea en cada comando duplica el trabajo de escritura y el almacenamiento por poca ganancia.
- **El control de concurrencia depende de la versión del flujo.** El agregado todavía debe saber la versión exacta en la que se cargó para que su siguiente anexión pueda comprobarse con ella.
- **La simplicidad operativa importa.** Cada almacén extra, proceso en segundo plano y regla de versionado es algo que puede desviarse o romperse.

## Solución

Junto al flujo de eventos, mantén un almacén de instantáneas que guarde, por agregado, el estado serializado en una versión dada del flujo. La carga se convierte en un proceso de dos pasos: obtener la instantánea más reciente, luego leer y aplicar los eventos desde la versión de la instantánea más uno. Guardar una instantánea es una optimización que se toma según una política, nunca un paso del que dependa la corrección.

Los participantes son:

- **Agregado**: sabe cómo aplicar eventos a su estado, y cómo exportar e importar ese estado como un objeto simple y serializable.
- **Almacén de eventos**: el flujo de solo anexión por agregado, con un número de versión por evento.
- **Almacén de instantáneas**: con el identificador del agregado como clave, guarda la instantánea más reciente (o las más recientes), cada una etiquetada con la versión del flujo que refleja y una versión de esquema para el formato del estado.
- **Política de instantáneas**: decide cuándo tomar una instantánea, por ejemplo, cada N eventos, cuando la repetición tardó más que un umbral, o en un límite de negocio como el fin de mes.
- **Repositorio**: el [Repositorio](../repositorio/) que esconde todo esto. Quienes llaman piden un agregado por identificador y nunca ven si vino de una instantánea.

Dos reglas mantienen seguro el patrón. Primero, una instantánea que no se puede leer (faltante, corrupta o escrita por una versión de esquema más antigua) se descarta y el agregado se reconstruye a partir del flujo completo. Segundo, las instantáneas son desechables: puedes borrarlas todas en cualquier momento y el sistema sigue funcionando, solo que más lento.

Esto es distinto del patrón [Memento](../memento/), que captura el estado de un objeto para que puedas restaurarlo después, por ejemplo, para admitir deshacer. Un memento normalmente reemplaza la historia; una instantánea se apoya sobre una historia completa y solo acorta el camino al presente. También es distinta de una [Vista materializada](../vista-materializada/), que es una proyección del lado de la lectura con forma para las consultas, que a menudo abarca muchos agregados. Una instantánea es una caché del lado de la escritura del estado con el que un agregado toma decisiones.

## Estructura

```mermaid
sequenceDiagram
    participant H as Command handler
    participant R as Repository
    participant S as Snapshot store
    participant E as Event store
    H->>R: load(skuId)
    R->>S: latest snapshot for skuId
    S-->>R: state at version 199,800
    R->>E: read events after 199,800
    E-->>R: 200 events
    R-->>H: aggregate at version 200,000
    H->>R: save(aggregate)
    R->>E: append new events, expected version 200,000
    R->>S: save snapshot (policy says yes)
```

El manejador de comandos habla solo con el repositorio. El repositorio lee una instantánea si existe, repite la cola del flujo y devuelve un agregado totalmente al día junto con su versión. Al guardar, anexa los eventos nuevos con una comprobación de la versión esperada y luego, si la política está de acuerdo, escribe una instantánea fresca. La escritura de la instantánea ocurre después de que los eventos se confirman, y su fallo se registra en lugar de lanzarse, porque los eventos ya están a salvo.

## Ejemplo

El agregado de inventario expone `toSnapshot` y `fromSnapshot` para que el repositorio pueda guardar y restaurar su estado. El estado es un objeto simple, separado a propósito de la clase, para que la serialización sea explícita.

```typescript
type InventoryEvent =
  | { type: "StockReceived"; quantity: number }
  | { type: "StockReserved"; reservationId: string; quantity: number }
  | { type: "ReservationReleased"; reservationId: string }
  | { type: "StockShipped"; reservationId: string };

interface InventoryState {
  onHand: number;
  reservations: Record<string, number>;
}

const SNAPSHOT_SCHEMA_VERSION = 2; // bump whenever InventoryState changes shape

export class InventoryItem {
  private state: InventoryState = { onHand: 0, reservations: {} };
  private pending: InventoryEvent[] = [];

  private constructor(public readonly skuId: string, public version: number) {}

  static empty(skuId: string): InventoryItem {
    return new InventoryItem(skuId, 0);
  }

  static fromSnapshot(skuId: string, state: InventoryState, version: number): InventoryItem {
    const item = new InventoryItem(skuId, version);
    item.state = structuredClone(state);
    return item;
  }

  toSnapshot(): InventoryState {
    return structuredClone(this.state);
  }

  get available(): number {
    const reserved = Object.values(this.state.reservations).reduce((a, b) => a + b, 0);
    return this.state.onHand - reserved;
  }

  reserve(reservationId: string, quantity: number): void {
    if (quantity <= 0) throw new Error("Quantity must be positive");
    if (quantity > this.available) throw new Error(`Only ${this.available} available`);
    this.raise({ type: "StockReserved", reservationId, quantity });
  }

  apply(event: InventoryEvent): void {
    const s = this.state;
    switch (event.type) {
      case "StockReceived":
        s.onHand += event.quantity;
        break;
      case "StockReserved":
        s.reservations[event.reservationId] = event.quantity;
        break;
      case "ReservationReleased":
        delete s.reservations[event.reservationId];
        break;
      case "StockShipped":
        s.onHand -= s.reservations[event.reservationId] ?? 0;
        delete s.reservations[event.reservationId];
        break;
    }
  }

  takePending(): InventoryEvent[] {
    const events = this.pending;
    this.pending = [];
    return events;
  }

  private raise(event: InventoryEvent): void {
    this.apply(event);
    this.pending.push(event);
  }
}
```

El repositorio es dueño de la política de instantáneas y de las reglas de respaldo. El almacén de eventos y el almacén de instantáneas son interfaces pequeñas para que el ejemplo no dependa de ningún producto en particular.

```typescript
interface StoredEvent { version: number; event: InventoryEvent }

interface EventStore {
  read(streamId: string, afterVersion: number): AsyncIterable<StoredEvent>;
  append(streamId: string, events: InventoryEvent[], expectedVersion: number): Promise<number>;
}

interface SnapshotRecord {
  streamId: string;
  version: number;
  schemaVersion: number;
  state: unknown;
  takenAt: string;
}

interface SnapshotStore {
  latest(streamId: string): Promise<SnapshotRecord | undefined>;
  save(record: SnapshotRecord): Promise<void>;
}

export class InventoryRepository {
  constructor(
    private readonly events: EventStore,
    private readonly snapshots: SnapshotStore,
    private readonly snapshotEvery = 500,
  ) {}

  async load(skuId: string): Promise<InventoryItem> {
    const streamId = `inventory-${skuId}`;
    const snapshot = await this.snapshots.latest(streamId).catch(() => undefined);

    const item =
      snapshot && snapshot.schemaVersion === SNAPSHOT_SCHEMA_VERSION
        ? InventoryItem.fromSnapshot(skuId, snapshot.state as InventoryState, snapshot.version)
        : InventoryItem.empty(skuId); // stale or missing snapshot: replay everything

    for await (const { version, event } of this.events.read(streamId, item.version)) {
      item.apply(event);
      item.version = version;
    }
    return item;
  }

  async save(item: InventoryItem): Promise<void> {
    const streamId = `inventory-${item.skuId}`;
    const events = item.takePending();
    if (events.length === 0) return;

    const before = item.version;
    item.version = await this.events.append(streamId, events, before);

    // Snapshot when this save crossed a multiple of snapshotEvery.
    if (Math.floor(item.version / this.snapshotEvery) > Math.floor(before / this.snapshotEvery)) {
      try {
        await this.snapshots.save({
          streamId,
          version: item.version,
          schemaVersion: SNAPSHOT_SCHEMA_VERSION,
          state: item.toSnapshot(),
          takenAt: new Date().toISOString(),
        });
      } catch (error) {
        console.warn(`snapshot failed for ${streamId}; events are safe`, error);
      }
    }
  }
}
```

Un manejador de comandos que lo usa no se ve distinto de uno sin instantáneas, que es justo la idea.

```typescript
async function reserveStock(
  repo: InventoryRepository,
  skuId: string,
  reservationId: string,
  quantity: number,
): Promise<void> {
  const item = await repo.load(skuId);
  item.reserve(reservationId, quantity);
  await repo.save(item); // throws on a version conflict; the caller retries the command
}
```

Tres detalles importan. La comprobación de la versión del esquema significa que desplegar una forma nueva de `InventoryState` recurre en silencio a la repetición completa hasta que se escriban instantáneas frescas, en lugar de cargar basura. La instantánea se escribe solo después de que la anexión tuvo éxito, así que nunca refleja eventos que fueron rechazados. Y la prueba de «cruzó un múltiplo» asegura que se tome una instantánea incluso cuando un solo guardado anexa varios eventos y se salta el límite exacto.

## Cuándo usarlo

- Algunos agregados tienen flujos lo bastante largos como para que cargarlos afecte de forma medible la latencia o el rendimiento, y lo has medido.
- Los flujos largos son una consecuencia natural del dominio, como una cuenta bancaria, un artículo de inventario o una suscripción de larga duración, en lugar de un error de modelado.
- El estado del agregado es compacto comparado con su historia, así que una instantánea es mucho más barata de leer que los eventos que reemplaza.
- Necesitas arranques en frío rápidos para agregados que se cargan en memoria en servicios con estado o al estilo de actores.

## Cuándo no usarlo

- Tus flujos son cortos. La mayoría de los agregados en un sistema bien modelado tienen decenas o cientos de eventos, y la repetición ya es rápida.
- El flujo es largo porque el límite del agregado está mal. Una «cuenta» que guarda cada transacción durante diez años quizá se modele mejor como una secuencia de periodos contables, cada uno su propio flujo que se cierra con un saldo arrastrado.
- Necesitas modelos de lectura cómodos para consultar. Construye una [Vista materializada](../vista-materializada/) o una proyección en su lugar; las instantáneas son para el lado de la escritura.
- El formato del estado cambia constantemente y no puedes permitirte la disciplina de versionar e invalidar las instantáneas.
- Como sustituto de una política de archivo o de retención. Las instantáneas no te permiten borrar eventos antiguos a menos que adoptes eso a propósito como una decisión de diseño separada.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| El tiempo de carga pasa a ser aproximadamente constante para los agregados de larga vida | Un segundo almacén que operar, respaldar y monitorizar |
| Conserva la historia completa de eventos como la fuente de verdad | El esquema de la instantánea debe versionarse junto con el código del agregado |
| Puede añadirse después, detrás del repositorio, sin cambiar a quienes llaman | Una instantánea con errores puede esconder un error en los manejadores de eventos hasta que se descarte la instantánea |
| Acorta la ventana entre leer y anexar, reduciendo los conflictos de concurrencia | Trabajo de escritura y almacenamiento extra, más una política que ajustar |
| Desechable: borra las instantáneas y el sistema las reconstruye | Tienta a los equipos a no corregir los malos límites de los agregados |

La tensión central está entre la velocidad de carga y la pureza de tener una sola fuente de verdad. Cada instantánea es una interpretación en caché de los eventos hecha por una versión particular de tu código. Cuando ese código cambia, la caché puede estar mal de formas difíciles de ver, porque una instantánea esconde la repetición que habría expuesto la diferencia. Mantén manejable la tensión tratando las instantáneas estrictamente como una caché: versiónalas, descártalas libremente, reconstruye a partir de los eventos en las pruebas y nunca dejes que ninguna lógica de negocio dependa de que exista una instantánea.

## Notas de implementación

- **Mide primero.** Rastrea el número de eventos repetidos por carga y la duración de la carga. Toma instantáneas solo de las categorías de flujos donde los números lo justifiquen.
- **Versiona el formato de la instantánea.** Guarda una versión de esquema con cada instantánea e ignora las instantáneas con una versión desconocida o más antigua. Hacer upcasting de las instantáneas antiguas es posible pero normalmente no vale la pena; reconstruir es más simple.
- **Toma instantáneas de forma asíncrona si las escrituras son calientes.** Un trabajador en segundo plano suscrito al flujo de eventos puede escribir instantáneas por fuera para que el camino de los comandos nunca pague por ellas.
- **Conserva unas cuantas, no una.** Retener las últimas dos o tres instantáneas por flujo te permite recuperarte de una mala sin una repetición completa.
- **Prueba ambos caminos.** Una prueba al estilo de propiedades que construye un agregado a partir de la repetición completa y a partir de la instantánea más la cola, y compara los resultados, detecta el estado que se calcula pero no se serializa.
- **Excluye los datos derivados y transitorios.** Serializa solo lo que el agregado necesita para tomar decisiones. Las cachés, los servicios inyectados y los eventos pendientes no pertenecen a una instantánea.
- **Cerrar los libros es una alternativa.** Muchos dominios tienen periodos naturales. Terminar un flujo con un evento de resumen y empezar uno nuevo mantiene cortos los flujos sin un almacén de instantáneas separado, lo que a menudo es la opción más limpia.

## Usos conocidos

- Axon Framework admite disparadores de instantáneas configurables, por ejemplo, después de un número umbral de eventos, para los agregados con fuente de eventos.
- Akka Persistence, y su bifurcación de código abierto Apache Pekko Persistence, permiten que los actores persistentes guarden instantáneas para acelerar la recuperación.
- Marten, la base de datos de documentos y almacén de eventos de .NET sobre PostgreSQL, puede guardar proyecciones de agregados que sirven como instantáneas.
- Quienes usan EventStoreDB (ahora KurrentDB) suelen guardar las instantáneas en un flujo separado por agregado; el blog del proveedor discute las ventajas y desventajas.

## Patrones relacionados

- [Fuente de eventos](../fuente-de-eventos/): el patrón que optimizan las instantáneas; sin fuente de eventos no hay nada que repetir.
- [Agregado](../agregado/): la unidad de la que se toma la instantánea; un buen límite de agregado a menudo hace innecesarias las instantáneas.
- [Memento](../memento/): captura el estado de un objeto para restaurarlo después, normalmente reemplazando la historia en lugar de resumirla.
- [Vista materializada](../vista-materializada/): un resultado precalculado del lado de la lectura, que a menudo abarca muchos agregados, mientras que una instantánea sirve al lado de la escritura de un solo agregado.
- [Control de concurrencia optimista](../control-de-concurrencia-optimista/): la versión del flujo guardada en la instantánea es lo que hace verificable la siguiente anexión.
- [Evento de dominio](../evento-de-dominio/): los hechos que resume la instantánea; una instantánea nunca es en sí misma un evento de dominio.
- [Valor versionado](../valor-versionado/): la idea general de emparejar un valor con la versión que lo produjo.

## Referencias y lecturas adicionales

- Greg Young, «CQRS Documents», 2010, que trata el almacenamiento de eventos y las instantáneas sucesivas. <https://cqrs.files.wordpress.com/2010/11/cqrs_documents.pdf>
- Martin Fowler, «Event Sourcing», martinfowler.com, 2005. <https://martinfowler.com/eaaDev/EventSourcing.html>
- Microsoft, «Event Sourcing pattern», Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/patterns/event-sourcing>
- Oskar Dudycz, «Snapshots in Event Sourcing», blog de Event Store (Kurrent), 2021. <https://www.kurrent.io/blog/snapshots-in-event-sourcing>
- Vaughn Vernon, *Implementing Domain-Driven Design*, Addison-Wesley, 2013. Cubre los agregados con fuente de eventos y su persistencia.
- Eric Evans, *Domain-Driven Design: Tackling Complexity in the Heart of Software*, Addison-Wesley, 2003.
- Documentación de Marten, «Aggregate Projections». <https://martendb.io/events/projections/aggregate-projections.html>
