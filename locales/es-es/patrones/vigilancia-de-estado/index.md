---
title: Vigilancia de estado
slug: vigilancia-de-estado
category: distributed-systems
kind: pattern
summary: Permite que los clientes registren su interés en claves de un servidor de coordinación y reciban eventos de cambio por una conexión, reanudando desde la última revisión vista después de una desconexión en lugar de sondear.
aliases:
  - Vigilancia
  - Notificación de cambios
  - Listar y luego vigilar
  - State Watch
  - Watch
  - Change Notification
  - List-Then-Watch
tags:
  - coordination
  - notifications
  - service-discovery
  - distributed-systems
related:
  - arrendamiento
  - registro-replicado
  - valor-versionado
  - latido
  - captura-de-datos-de-cambios
  - transferencia-de-estado-transportada-por-eventos
  - elección-de-líder
  - canal-de-un-solo-socket
---
# Vigilancia de estado

## Resumen

La vigilancia de estado permite que un cliente le diga a un servidor «avísame cuando cambien estas claves», y luego reciba cada cambio como un evento por una conexión abierta. Cada evento lleva un número de revisión, así que un cliente que se desconecta puede reconectarse y reanudar exactamente donde se quedó. Reemplaza el sondeo de un almacén de coordinación con un flujo de envío que es más barato y más rápido.

## También conocido como

Vigilancia (watch), notificación de cambios (change notification) o listar y luego vigilar (list-then-watch, el término de Kubernetes para la lectura completa seguida de una vigilancia).

## Intención

Permitir que muchos clientes mantengan una vista al día del estado compartido del clúster, como la membresía, la configuración o los titulares de cerrojos, enviándoles los cambios a medida que ocurren, sin perder cambios entre reconexiones y sin martillar al servidor con sondeos.

## Problema

Un servicio de pedidos necesita conocer el conjunto actual de instancias sanas del servicio de inventario. Cada instancia de inventario se registra en `/services/inventory/<instance-id>` en un almacén de coordinación, vinculada a un [Arrendamiento](../arrendamiento/) para que la entrada desaparezca cuando la instancia muera.

La primera versión sondea: cada instancia del servicio de pedidos lee el prefijo completo cada dos segundos. Con 300 instancias de pedidos, el almacén responde 150 lecturas completas por segundo, cambie algo o no, y el servicio de pedidos todavía enruta hacia una instancia de inventario muerta hasta dos segundos después de que desaparece. Acorta el intervalo y la carga crece; alárgalo y crece la desactualización. Peor aún, los sondeos pueden perderse por completo los estados de vida corta, como un cerrojo liberado y readquirido entre dos lecturas, lo que importa cuando un cliente quiere reaccionar a cada transición.

Quieres que el almacén les diga a los clientes qué cambió, en cuanto cambie, y quieres que eso siga siendo correcto cuando se caigan las conexiones, que se caerán.

## Contexto y fuerzas

- **Las lecturas superan por mucho a los cambios.** La membresía y la configuración cambian rara vez, pero se leen constantemente.
- **La desactualización tiene un coste.** Enrutar hacia un nodo muerto, o actuar en función de una configuración antigua, causa errores.
- **Las conexiones fallan.** Los clientes y los servidores se reinician, los balanceadores de carga cortan las conexiones inactivas y las redes se particionan. Los eventos enviados mientras un cliente está desconectado no deben desaparecer en silencio.
- **La memoria del servidor es finita.** El servidor no puede conservar para siempre cada evento pasado para cada cliente lento.
- **Los clientes necesitan un punto de partida consistente.** Un flujo de cambios no tiene sentido sin una instantánea a la cual aplicarlo.
- **El orden importa.** Un borrado que llega antes de la escritura a la que sigue deja al cliente con el estado equivocado.

## Solución

Construye la vigilancia sobre un almacén en el que cada cambio recibe una revisión que crece de forma monotónica, algo natural cuando el almacén aplica los cambios desde un [Registro replicado](../registro-replicado/) y conserva valores del patrón [Valor versionado](../valor-versionado/). Luego:

1. **Listar.** El cliente lee el estado actual de las claves que le interesan y anota la revisión del almacén de esa lectura.
2. **Vigilar.** El cliente abre una vigilancia sobre la misma clave o prefijo empezando desde esa revisión más uno. El servidor registra la vigilancia asociada a la conexión.
3. **Transmitir.** Cada vez que cambia una clave que coincide, el servidor envía un evento (escritura o borrado, clave, valor, revisión) en orden de revisión. El cliente lo aplica a su vista local y registra la revisión.
4. **Reanudar.** Si la conexión se cae, el cliente se reconecta, posiblemente a otro servidor, y pide vigilar desde su última revisión vista más uno. El servidor reproduce los eventos retenidos desde el historial.
5. **Volver a listar cuando el historial ya no está.** El servidor conserva un historial acotado y compacta los eventos más antiguos. Si la revisión pedida es más antigua que el punto de compactación, el servidor lo dice, y el cliente vuelve al paso 1.

El servidor debería enviar los eventos solo después de que el cambio esté confirmado (aplicado desde el registro), nunca ante una escritura tentativa, o los clientes reaccionarán a cambios que después desaparecen.

Los participantes son:

- **Registro de vigilancias**: en el servidor, asigna los prefijos de clave a los observadores activos y a sus conexiones.
- **Historial de eventos**: los cambios retenidos y ordenados por revisión que se usan para reproducir los eventos perdidos; se compacta después de un límite.
- **Cliente de vigilancia**: lista, vigila, aplica los eventos a una caché local, registra la última revisión y gestiona la reanudación y el volver a listar.
- **Vista local**: la copia del lado del cliente del estado vigilado que lee la aplicación.

Este es el [patrón Observer](https://en.wikipedia.org/wiki/Observer_pattern) extendido a través de una red, con números de revisión añadidos para lidiar con la red.

## Estructura

```mermaid
sequenceDiagram
    participant O as Order service
    participant S as Coordination store
    participant I as Inventory instance
    O->>S: range("/services/inventory/")
    S-->>O: 3 instances at revision 120
    O->>S: watch(prefix, fromRevision 121)
    I->>S: lease expires, key deleted
    S-->>O: delete inv-2, revision 125
    Note over O,S: connection drops
    O->>S: watch(prefix, fromRevision 126)
    S-->>O: put inv-4, revision 131
    O->>S: watch(prefix, fromRevision 90) after long outage
    S-->>O: compacted, relist required
```

El servicio de pedidos empieza con una instantánea consistente en la revisión 120, y luego vigila desde la 121. Cuando expira el arrendamiento de una instancia de inventario, el almacén borra su clave y envía el borrado en la revisión 125. Después de una desconexión breve, el cliente reanuda desde la 126 y recibe lo que se perdió. Después de una interrupción larga, la revisión pedida es más antigua que el historial del servidor, así que el cliente debe volver a listar.

## Ejemplo

La interfaz del almacén refleja las operaciones de rango y de vigilancia de etcd. El cliente mantiene un mapa local, aplica los eventos en orden, ignora los duplicados y vuelve a listar cuando se le dice que su revisión fue compactada.

```typescript
import { setTimeout as sleep } from "node:timers/promises";

export type WatchEvent =
  | { type: "put"; key: string; value: string; revision: number }
  | { type: "delete"; key: string; revision: number };

export class CompactedError extends Error {
  constructor(public readonly compactRevision: number) {
    super(`requested revision is older than compacted revision ${compactRevision}`);
  }
}

export interface CoordinationStore {
  range(prefix: string): Promise<{ entries: Map<string, string>; revision: number }>;
  /** Streams events with revision >= fromRevision until the signal aborts. */
  watch(prefix: string, fromRevision: number, signal: AbortSignal): AsyncIterable<WatchEvent>;
}

export class WatchedPrefix {
  private view = new Map<string, string>();
  private lastRevision = 0;
  private readonly controller = new AbortController();

  constructor(
    private readonly store: CoordinationStore,
    private readonly prefix: string,
    private readonly onChange: (view: ReadonlyMap<string, string>) => void,
  ) {}

  snapshot(): ReadonlyMap<string, string> {
    return this.view;
  }

  async start(): Promise<void> {
    await this.relist();
    void this.loop();
  }

  stop(): void {
    this.controller.abort();
  }

  private async relist(): Promise<void> {
    const { entries, revision } = await this.store.range(this.prefix);
    this.view = new Map(entries);
    this.lastRevision = revision;
    this.onChange(this.view);
  }

  private async loop(): Promise<void> {
    let backoffMs = 100;
    while (!this.controller.signal.aborted) {
      try {
        const events = this.store.watch(this.prefix, this.lastRevision + 1, this.controller.signal);
        for await (const event of events) {
          this.apply(event);
          backoffMs = 100;
        }
      } catch (error) {
        if (this.controller.signal.aborted) return;
        if (error instanceof CompactedError) {
          await this.relist(); // history is gone: start from a fresh snapshot
          continue;
        }
        await sleep(backoffMs); // connection lost: resume from lastRevision + 1
        backoffMs = Math.min(backoffMs * 2, 5_000);
      }
    }
  }

  private apply(event: WatchEvent): void {
    if (event.revision <= this.lastRevision) return; // duplicate after a resume
    if (event.type === "put") this.view.set(event.key, event.value);
    else this.view.delete(event.key);
    this.lastRevision = event.revision;
    this.onChange(this.view);
  }
}
```

Un almacén en memoria muestra el lado del servidor: un historial con revisiones y compactación, y observadores que se alimentan primero desde el historial y luego en vivo.

```typescript
type Listener = (event: WatchEvent) => void;

export class InMemoryStore implements CoordinationStore {
  private readonly data = new Map<string, string>();
  private readonly history: WatchEvent[] = [];
  private readonly listeners = new Set<Listener>();
  private revision = 0;
  private compactedThrough = 0;

  put(key: string, value: string): void {
    this.data.set(key, value);
    this.publish({ type: "put", key, value, revision: ++this.revision });
  }

  delete(key: string): void {
    if (this.data.delete(key)) this.publish({ type: "delete", key, revision: ++this.revision });
  }

  compact(throughRevision: number): void {
    this.compactedThrough = throughRevision;
    while (this.history.length && this.history[0].revision <= throughRevision) this.history.shift();
  }

  async range(prefix: string) {
    const entries = new Map([...this.data].filter(([k]) => k.startsWith(prefix)));
    return { entries, revision: this.revision };
  }

  async *watch(prefix: string, fromRevision: number, signal: AbortSignal): AsyncIterable<WatchEvent> {
    if (fromRevision <= this.compactedThrough) throw new CompactedError(this.compactedThrough);
    const queue: WatchEvent[] = this.history.filter((e) => e.revision >= fromRevision);
    let wake: (() => void) | undefined;
    const listener: Listener = (e) => { queue.push(e); wake?.(); };
    this.listeners.add(listener);
    signal.addEventListener("abort", () => wake?.());
    try {
      while (!signal.aborted) {
        const next = queue.shift();
        if (next) {
          if (next.key.startsWith(prefix)) yield next;
          continue;
        }
        await new Promise<void>((resolve) => (wake = resolve));
      }
    } finally {
      this.listeners.delete(listener);
    }
  }

  private publish(event: WatchEvent): void {
    this.history.push(event);
    for (const listener of this.listeners) listener(event);
  }
}

// Usage: an order service tracking inventory instances.
const store = new InMemoryStore();
store.put("/services/inventory/inv-1", "10.0.1.11:8080");
store.put("/services/inventory/inv-2", "10.0.1.12:8080");

const inventory = new WatchedPrefix(store, "/services/inventory/", (view) =>
  console.log("inventory instances:", [...view.values()]),
);
await inventory.start();

store.put("/services/inventory/inv-3", "10.0.1.13:8080");
store.delete("/services/inventory/inv-1"); // its lease expired
store.put("/services/payments/pay-1", "10.0.2.21:8080"); // other prefix: not delivered
await sleep(10);
inventory.stop();
```

La aplicación lee `inventory.snapshot()` en cada solicitud; nunca espera a la red. El coste de mantenerse al día es un evento por cada cambio real, no una lectura completa por cliente por cada intervalo de sondeo.

## Cuándo usarlo

- Muchos clientes necesitan seguir un conjunto pequeño de estado compartido que cambia despacio: la membresía de servicios, la identidad del líder, la configuración, las banderas de funcionalidades, los titulares de cerrojos.
- Los clientes deben reaccionar pronto a los cambios, por ejemplo, para dejar de enrutar hacia una instancia muerta o para intentar tomar un cerrojo en cuanto se libere.
- Tu almacén de coordinación ya asigna revisiones a los cambios (etcd, ZooKeeper, el servidor de API de Kubernetes, Consul).
- Sondear costaría demasiado con la frescura requerida, o se perdería los estados intermedios de vida corta.
- Estás construyendo controladores que reconcilian el estado deseado y el real, y necesitan un flujo de cambios fiable para un subconjunto de claves.

## Cuándo no usarlo

- El estado cambia constantemente (contadores por solicitud, métricas). Los flujos de vigilancia llevarían casi cada escritura a cada observador; usa un pipeline de datos hecho a propósito.
- Los datos son grandes o pertenecen a una base de datos de negocio en lugar de a un almacén de coordinación. Transmitir los cambios de negocio a otros servicios es [Captura de datos de cambios](../captura-de-datos-de-cambios/) o [Transferencia de estado transportada por eventos](../transferencia-de-estado-transportada-por-eventos/).
- Unos segundos de desactualización están bien y los clientes son pocos. Una lectura periódica simple es más fácil de operar y de razonar.
- No puedes permitirte el lujo de conexiones de larga duración desde cada cliente (algunos entornos serverless, flotas de clientes muy grandes sin una capa de proxy).
- Los clientes necesitan un procesamiento de negocio exactamente una vez de cada cambio. Una vigilancia te dice cuál es el estado ahora; no es una cola de trabajo durable.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Los cambios llegan a los clientes en milisegundos | Cada observador retiene una conexión y un registro del lado del servidor |
| La carga escala con la tasa de cambios, no con los clientes por la tasa de sondeo | El historial acotado significa que los clientes desconectados por mucho tiempo deben volver a listar |
| Las revisiones hacen que reanudar después de una desconexión sea ordenado y sin pérdidas | La lógica del cliente es sutil: listar, vigilar, deduplicar, reanudar, volver a listar |
| Captura cada transición confirmada, que el sondeo puede perderse | Una ráfaga de cambios se reparte a cada observador a la vez |
| Se combina de forma natural con los arrendamientos para los registros efímeros | Los clientes pueden perderse estados intermedios si el servidor fusiona eventos |

La tensión central está entre la memoria del servidor y el coste de recuperación del cliente. Un historial retenido largo permite que los clientes reanuden después de interrupciones largas sin volver a listar, pero el servidor lo paga en memoria y disco. Un historial corto mantiene ligero al servidor, pero obliga a más listados completos, que duelen más justo cuando muchos clientes se reconectan a la vez después de una interrupción. Dimensiona el historial para tu duración típica de desconexión y haz barato volver a listar, por ejemplo, paginando los rangos grandes.

## Notas de implementación

- **Nunca te saltes el listado.** Una vigilancia sin una instantánea que empiece en la misma revisión deja huecos. Los informers de Kubernetes y los clientes de etcd siguen listar y luego vigilar por esta razón.
- **Deduplica por revisión.** Después de reanudar, el servidor puede reproducir eventos que el cliente ya aplicó. Ignorar cualquier evento en la última revisión aplicada o por debajo hace idempotente al cliente.
- **Gestiona la compactación de forma explícita.** etcd devuelve un error de revisión compactada y la API de Kubernetes devuelve HTTP 410 Gone con una razón «expired»; ambos significan «vuelve a listar ahora».
- **Envía notificaciones de progreso.** Si un cliente vigila un prefijo tranquilo, su última revisión se queda atrás de la del almacén y pronto se compacta. Las notificaciones de progreso de etcd y los bookmarks de Kubernetes avanzan la revisión del cliente sin un cambio real.
- **Conoce la semántica de vigilancia de tu servidor.** Las vigilancias clásicas de ZooKeeper son de un solo disparo: se disparan una vez y deben volver a registrarse, así que el cliente vuelve a leer para no perderse cambios entre medio. Las versiones más nuevas de ZooKeeper añaden vigilancias persistentes.
- **Vigila desde los seguidores con cuidado.** Atender las vigilancias desde réplicas seguidoras reparte la carga, pero un seguidor rezagado entrega los eventos tarde. Asegúrate de que los eventos se entreguen solo después de que la réplica los haya aplicado.
- **Detecta los flujos muertos.** Una conexión TCP medio abierta puede parecer viva. Usa un [Latido](../latido/) o un keepalive en el flujo de vigilancia y reconéctate cuando se detenga.
- **Reparte las reconexiones.** Después de reiniciar un servidor, miles de observadores se reconectan a la vez. Añade un retroceso con jitter, como empieza a hacerlo el retraso que se duplica en el ejemplo.

## Usos conocidos

- etcd proporciona una API de vigilancia sobre flujos gRPC con revisiones, vigilancias por prefijo, errores de compactación y notificaciones de progreso.
- El servidor de API de Kubernetes expone la vigilancia en cada tipo de recurso usando `resourceVersion`; los informers de client-go implementan listar y luego vigilar con cachés locales.
- Apache ZooKeeper admite vigilancias sobre znodes, que Hunt y sus colegas describen como centrales para construir recetas de coordinación sin sondeo.
- Chubby de Google entrega notificaciones de eventos a los clientes por cambios en el contenido de los archivos, adquisición de cerrojos y conmutación por error del maestro.
- HashiCorp Consul admite consultas bloqueantes indexadas por un índice, una forma de long polling de la misma idea.

## Patrones relacionados

- [Arrendamiento](../arrendamiento/): los registros vigilados normalmente están vinculados a arrendamientos, así que la clave de un cliente muerto se borra y los observadores se enteran.
- [Registro replicado](../registro-replicado/): la fuente de cambios confirmados y ordenados a partir de la cual se construyen los eventos de vigilancia.
- [Valor versionado](../valor-versionado/): guarda las revisiones que hacen posibles la reanudación y la deduplicación.
- [Latido](../latido/): detecta los flujos de vigilancia rotos y los clientes muertos.
- [Elección de líder](../elección-de-líder/): los seguidores vigilan la clave del líder para enterarse rápido de los cambios de liderazgo.
- [Canal de un solo socket](../canal-de-un-solo-socket/): los eventos de vigilancia de un cliente normalmente viajan por una conexión ordenada.
- [Captura de datos de cambios](../captura-de-datos-de-cambios/): la idea análoga para las bases de datos de negocio, que alimenta sistemas posteriores en lugar de clientes de coordinación.
- [Transferencia de estado transportada por eventos](../transferencia-de-estado-transportada-por-eventos/): los servicios publican los cambios de estado como eventos; la vigilancia de estado, en cambio, hace que los clientes se suscriban a un almacén compartido.

## Referencias y lecturas adicionales

- Unmesh Joshi, *Patterns of Distributed Systems*, Addison-Wesley, 2023. <https://martinfowler.com/books/patterns-distributed.html>
- Unmesh Joshi, «State Watch», martinfowler.com. <https://martinfowler.com/articles/patterns-of-distributed-systems/state-watch.html>
- Patrick Hunt, Mahadev Konar, Flavio P. Junqueira y Benjamin Reed, «ZooKeeper: Wait-free coordination for Internet-scale systems», USENIX ATC 2010. <https://www.usenix.org/legacy/event/atc10/tech/full_papers/Hunt.pdf>
- Mike Burrows, «The Chubby lock service for loosely-coupled distributed systems», OSDI 2006. <https://research.google/pubs/the-chubby-lock-service-for-loosely-coupled-distributed-systems/>
- Documentación de etcd, «etcd API» (API de vigilancia). <https://etcd.io/docs/v3.5/learning/api/>
- Documentación de Kubernetes, «Kubernetes API Concepts» (detección eficiente de cambios). <https://kubernetes.io/docs/reference/using-api/api-concepts/>
- Erich Gamma, Richard Helm, Ralph Johnson y John Vlissides, *Design Patterns: Elements of Reusable Object-Oriented Software*, Addison-Wesley, 1994 (el patrón Observer).
- Wikipedia, «Observer pattern». <https://en.wikipedia.org/wiki/Observer_pattern>
