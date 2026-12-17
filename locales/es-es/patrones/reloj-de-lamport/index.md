---
title: Reloj de Lamport
slug: reloj-de-lamport
category: distributed-systems
kind: pattern
summary: Ordena los eventos entre nodos con un contador lógico que cada nodo incrementa en cada evento y adelanta más allá de cualquier valor mayor que recibe, para que las causas siempre tengan marcas de tiempo menores que sus efectos.
aliases:
  - Marca de tiempo de Lamport
  - Reloj lógico
  - Lamport Clock
  - Lamport timestamp
  - Logical clock
tags:
  - logical-time
  - causality
  - ordering
  - distributed-systems
related:
  - reloj-lógico-híbrido
  - vector-de-versiones
  - reloj-de-generación
  - valor-versionado
  - registro-replicado
  - quórum
  - replicación-sin-líder
---
# Reloj de Lamport

## Resumen

Un reloj de Lamport es un contador entero que mantiene cada nodo. El nodo lo incrementa con cada evento local, lo envía con cada mensaje y, al recibir un mensaje, fija su contador en uno más que el mayor entre su propio valor y el recibido. Las marcas de tiempo resultantes respetan la causalidad: si un evento pudo haber influido en otro, el primero obtiene el número menor. Desempata con el ID del nodo y obtienes un [orden total](https://en.wikipedia.org/wiki/Total_order) de todos los eventos en el que coinciden todos los nodos, sin confiar en ningún reloj físico.

## También conocido como

Marca de tiempo de Lamport (Lamport timestamp), reloj lógico escalar. «Reloj lógico» (logical clock) es el término general para cualquier reloj que cuenta eventos en lugar de segundos; el artículo de Lamport de 1978 presentó la idea.

## Intención

Darle a cada evento de un sistema distribuido una marca de tiempo consistente con la causa y el efecto, usando solo contadores y los mensajes que el sistema ya envía.

## Problema

Considera un servicio de pedidos que se ejecuta en dos servidores detrás de un balanceador de carga, cada uno guardando el estatus de los pedidos en su propia réplica. Una persona agente de soporte marca el pedido 7731 como «en espera» y la solicitud llega al servidor 1. Un segundo después, la agente hace clic en «liberar», y el balanceador de carga envía esa solicitud al servidor 2. Durante la replicación, ambos servidores se enteran de ambas actualizaciones. ¿Cuál gana?

Si cada servidor marca las escrituras con su reloj de pared, la respuesta depende de la [sincronización de relojes](https://en.wikipedia.org/wiki/Clock_synchronization). El reloj del servidor 2 va 400 milisegundos por detrás del del servidor 1, así que «liberar» obtiene una marca de tiempo anterior a «en espera», y el sistema concluye que el pedido debería seguir en espera. La agente vio ocurrir la liberación y ahora la ve deshecha. Nada se perdió en el camino; el problema es que los relojes de pared no pueden expresar «esto pasó a causa de aquello».

El segundo clic de la agente fue una consecuencia del primero: la agente vio la respuesta de «en espera» antes de hacer clic en «liberar». Esa relación es lo que Lamport llamó [ocurrió-antes](https://en.wikipedia.org/wiki/Happened-before) (happened-before). Necesitas marcas de tiempo que la respeten, sin importar lo que digan los cristales de cuarzo.

## Contexto y fuerzas

- **Los relojes físicos se desfasan y saltan.** Incluso con NTP, un desfase de milisegundos a segundos es normal, y las correcciones pueden mover el tiempo hacia atrás.
- **La causalidad fluye por los mensajes.** Si la información pasó del evento A al evento B, B debe ordenarse después de A.
- **Muchos sistemas necesitan un solo orden.** Las réplicas que aplican escrituras, los registros que se fusionan y los candados que se otorgan necesitan que cada nodo coincida en una secuencia.
- **La sobrecarga debe ser diminuta.** Se adjunta una marca de tiempo a cada mensaje y a cada valor guardado.
- **Los eventos concurrentes existen.** Dos eventos sin flujo de información entre ellos no tienen un orden «verdadero»; cualquier orden es aceptable, siempre que todos elijan el mismo.

## Solución

Cada nodo mantiene un entero, inicialmente cero, y sigue tres reglas:

1. **Antes de cada evento local** (una escritura, un cambio de estado), incrementa el contador y marca el evento con el nuevo valor.
2. **Al enviar un mensaje**, incluye el contador actual.
3. **Al recibir un mensaje** con marca de tiempo `t`, fija el contador en `max(counter, t) + 1`, y marca con él el evento de recepción.

Estas reglas garantizan la condición del reloj: si el evento `a` ocurrió antes que el evento `b`, entonces `C(a) < C(b)`. Para obtener un orden total, compara el par `(counter, nodeId)`: primero los contadores, y los IDs de nodo solo para desempatar.

Lo inverso no se cumple. `C(a) < C(b)` no te dice que `a` causó `b`; los dos eventos pueden ser concurrentes y simplemente tener esos números. Esa es la limitación que define el patrón, y la razón por la que existe el [Vector de versiones](../vector-de-versiones/).

Los participantes son:

- **Reloj**: el contador por nodo y sus tres reglas.
- **Marca de tiempo**: el par de contador e ID de nodo adjunto a los eventos y a los valores guardados.
- **Mensajes**: llevan las marcas de tiempo entre nodos. Los clientes también cuentan como nodos: un cliente que recuerda la marca de tiempo más alta que ha visto y la envía con su siguiente solicitud permite que la causalidad fluya a través del cliente, que es exactamente lo que necesitan los clics de la agente de soporte.

## Estructura

```mermaid
sequenceDiagram
    participant S1 as Server 1 (clock 6)
    participant Agent as Support agent
    participant S2 as Server 2 (clock 3)
    Agent->>S1: hold order 7731
    Note over S1: clock = 7, write stamped (7, s1)
    S1-->>Agent: ok, timestamp 7
    Agent->>S2: release order 7731, seen 7
    Note over S2: clock = max(3, 7) + 1 = 8, write stamped (8, s2)
    S2-->>Agent: ok, timestamp 8
    Note over S1,S2: replication: (8, s2) > (7, s1), "release" wins everywhere
```

El servidor 1 marca la espera con 7. El cliente de la agente recuerda 7 y lo envía junto con la liberación. El contador propio del servidor 2 era solo 3, pero la regla `max(3, 7) + 1` lo mueve a 8. Cuando las réplicas intercambian escrituras, ambas ven que `(8, s2)` es posterior a `(7, s1)`, así que ambas se quedan con «liberado», que coincide con lo que hizo la agente.

## Ejemplo

El reloj en sí son unas cuantas líneas. La parte interesante es conectarlo a través de servidores y clientes para que la causalidad de verdad viaje.

```typescript
export interface LamportTimestamp {
  readonly counter: number;
  readonly nodeId: string;
}

export function compareTimestamps(a: LamportTimestamp, b: LamportTimestamp): number {
  if (a.counter !== b.counter) return a.counter - b.counter;
  return a.nodeId < b.nodeId ? -1 : a.nodeId > b.nodeId ? 1 : 0;
}

export class LamportClock {
  private counter = 0;

  constructor(readonly nodeId: string) {}

  /** A local event: a write, or sending a message. */
  tick(): LamportTimestamp {
    this.counter += 1;
    return { counter: this.counter, nodeId: this.nodeId };
  }

  /** An event caused by something stamped elsewhere. */
  receive(remoteCounter: number): LamportTimestamp {
    this.counter = Math.max(this.counter, remoteCounter) + 1;
    return { counter: this.counter, nodeId: this.nodeId };
  }

  get current(): number {
    return this.counter;
  }
}
```

Cada servidor marca las escrituras con su reloj y conserva la versión con la marca de tiempo más alta. Las escrituras replicadas pasan por la misma comparación, así que cada réplica converge en el mismo ganador (gana el último escritor, donde «último» significa «el más tardío en el orden de Lamport»).

```typescript
type OrderStatus = "placed" | "on-hold" | "released" | "shipped";

interface StatusRecord {
  status: OrderStatus;
  stamp: LamportTimestamp;
}

export class OrderStatusServer {
  private readonly clock: LamportClock;
  private readonly records = new Map<string, StatusRecord>();

  private readonly peers: OrderStatusServer[] = [];

  constructor(nodeId: string) {
    this.clock = new LamportClock(nodeId);
  }

  connect(peer: OrderStatusServer): void {
    this.peers.push(peer);
  }

  /** Client request. `seen` is the highest timestamp the client has observed. */
  setStatus(orderId: string, status: OrderStatus, seen: number): LamportTimestamp {
    const stamp = this.clock.receive(seen);
    this.apply(orderId, { status, stamp });
    for (const peer of this.peers) peer.replicate(orderId, { status, stamp });
    return stamp;
  }

  replicate(orderId: string, record: StatusRecord): void {
    this.clock.receive(record.stamp.counter); // keep our clock ahead of what we have seen
    this.apply(orderId, record);
  }

  getStatus(orderId: string): StatusRecord | undefined {
    return this.records.get(orderId);
  }

  private apply(orderId: string, incoming: StatusRecord): void {
    const existing = this.records.get(orderId);
    if (!existing || compareTimestamps(incoming.stamp, existing.stamp) > 0) {
      this.records.set(orderId, incoming);
    }
  }
}

/** The client session carries causality between servers. */
export class SupportSession {
  private seen = 0;

  async update(server: OrderStatusServer, orderId: string, status: OrderStatus): Promise<void> {
    const stamp = server.setStatus(orderId, status, this.seen);
    this.seen = Math.max(this.seen, stamp.counter);
  }
}
```

Reproduciendo el problema: incluso cuando el servidor 2 empieza con un contador menor, la liberación termina siendo posterior a la espera.

```typescript
const s1 = new OrderStatusServer("s1");
const s2 = new OrderStatusServer("s2");
s1.connect(s2);
s2.connect(s1);

const agent = new SupportSession();
await agent.update(s1, "7731", "on-hold");
await agent.update(s2, "7731", "released");

console.log(s1.getStatus("7731")?.status); // "released"
console.log(s2.getStatus("7731")?.status); // "released"
```

La replicación aquí es una llamada directa a un método para mantener corta la demostración; en producción es un mensaje asíncrono, y la regla de `replicate` es lo que mantiene adelantados los relojes que reciben. Observa lo que el ejemplo no hace: si dos agentes editan el mismo pedido en el mismo momento en servidores distintos, sin ningún mensaje entre ellos, una escritura gana en silencio por contador e ID de nodo. Los relojes de Lamport ordenan las escrituras concurrentes; no las detectan.

## Cuándo usarlo

- Las réplicas deben coincidir en un solo orden de escrituras, y «el más tardío en orden causal» es una definición aceptable de «último escritor».
- Fusionas registros o flujos de eventos de varios nodos y necesitas un orden fusionado que nunca ponga un efecto antes de su causa.
- Los clientes se mueven entre servidores, y la solicitud posterior de un cliente debe ordenarse después de la anterior.
- Implementas exclusión mutua, difusión con orden total o algoritmos similares que describe el artículo de Lamport.
- Los mensajes son frecuentes y necesitas la marca más barata posible que respete la causalidad: un entero.

## Cuándo no usarlo

- Necesitas saber si dos escrituras fueron concurrentes, por ejemplo, para conservar ambas versiones de un carrito de compras y fusionarlas. Usa un [Vector de versiones](../vector-de-versiones/).
- Las marcas de tiempo deben poder leerse como fechas, o compararse con el tiempo físico para instantáneas, TTL o auditorías. Usa un [Reloj lógico híbrido](../reloj-lógico-híbrido/).
- Solo necesitas ordenar los periodos de liderazgo, no cada evento. Un [Reloj de generación](../reloj-de-generación/) es más simple.
- La causalidad fluye por canales que no controlas (una persona que copia un valor de una app a otra, una llamada telefónica). Ningún reloj lógico puede ver eso.
- Un solo líder ya asigna números de secuencia a todas las escrituras, como en un [Registro replicado](../registro-replicado/); el índice del registro es el orden.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| No depende de los relojes físicos ni de su sincronización | No puede detectar la concurrencia: `C(a) < C(b)` no implica causalidad |
| Un entero por mensaje y por valor; sobrecarga trivial | Gana el último escritor sobre el orden de Lamport descarta en silencio las escrituras concurrentes |
| Da un orden total en el que coinciden todos los nodos, usando el ID de nodo para los empates | Las marcas de tiempo no tienen relación con la hora de pared, así que no hay «qué pasó a las 3 p.m.» |
| Fácil de implementar y de verificar | La causalidad solo se captura si cada participante, incluidos los clientes, lleva la marca |
| Se compone bien: es la base de los HLC, la difusión con orden total y la exclusión mutua | Los contadores de los nodos ocupados se adelantan a los de los inactivos, lo que puede resultar sorprendente en los logs |

La tensión central está entre el coste y la información. Un solo entero es lo mínimo que puedes enviar y aun así respetar la causalidad, y compra un orden consistente casi sin coste. Lo que sacrifica es la capacidad de decir «estos dos ocurrieron de forma independiente», que es exactamente lo que un sistema necesita para detectar los conflictos en lugar de resolverlos de forma arbitraria. Si la resolución arbitraria entre escrituras concurrentes es aceptable, los relojes de Lamport son ideales. Si pierde datos que les importan a tus personas usuarias, paga por un vector de versiones.

## Notas de implementación

- **Persiste el contador** o reinícialo por encima de cualquier valor que el nodo pudiera haber emitido, por ejemplo, guardando periódicamente una marca alta y agregando un margen al arrancar. Un reloj que retrocede después de un reinicio rompe la garantía.
- **Marca antes de enviar.** El envío es un evento; avanza antes de adjuntar la marca de tiempo.
- **Haz que los clientes lleven la marca.** Devuelve la marca de tiempo en las respuestas y haz que los clientes envíen la más alta que hayan visto. Sin esto, la causalidad de la sesión entre servidores es invisible.
- **Usa un desempate determinista.** Los IDs de nodo deben ser únicos y compararse de la misma forma en todas partes.
- **Cuida el desbordamiento** solo en teoría: un entero de 64 bits, o un número de JavaScript dentro de `Number.MAX_SAFE_INTEGER`, no se desbordará en la práctica, pero los pares no fiables pueden empujar el contador a valores enormes, así que valida las entradas.
- **Prueba con calendarios desfasados y adversos.** Entrega los mensajes fuera de orden y revisa que los efectos nunca se ordenen antes que sus causas.

## Usos conocidos

- El artículo de Leslie Lamport de 1978 usó estos relojes para construir un algoritmo distribuido de exclusión mutua, y la idea está en la base de la difusión con orden total.
- El catálogo de Joshi describe el versionado con relojes de Lamport para un almacén de clave-valor en el que los clientes pasan la marca de tiempo más alta que han visto, la misma estructura que el ejemplo de arriba.
- Muchas implementaciones de CRDT y de edición colaborativa usan marcas de tiempo de Lamport (con IDs de réplica) para ordenar las operaciones, por ejemplo, en los CRDT de secuencia donde las inserciones concurrentes necesitan un orden determinista.
- Los relojes lógicos híbridos de CockroachDB, MongoDB y YugabyteDB son relojes de Lamport con un componente de tiempo físico agregado.

## Patrones relacionados

- [Reloj lógico híbrido](../reloj-lógico-híbrido/): un reloj de Lamport que se mantiene cerca del tiempo físico, para que las marcas de tiempo también sean fechas con significado.
- [Vector de versiones](../vector-de-versiones/): un contador por nodo en lugar de uno por sistema, lo que te permite detectar las actualizaciones concurrentes.
- [Reloj de generación](../reloj-de-generación/): un contador lógico que avanza solo con los cambios de liderazgo.
- [Valor versionado](../valor-versionado/): guarda cada valor con una versión; las marcas de tiempo de Lamport son una elección común de versión.
- [Registro replicado](../registro-replicado/): un índice asignado por el líder da un orden total sin relojes lógicos.
- [Quórum](../quórum/): las lecturas por quórum eligen la respuesta más nueva, lo que requiere versiones comparables como las marcas de tiempo de Lamport.
- [Replicación sin líder](../replicación-sin-líder/): a menudo resuelve los conflictos con gana el último escritor sobre marcas de tiempo lógicas o híbridas.

## Referencias y lecturas adicionales

- Leslie Lamport, «Time, Clocks, and the Ordering of Events in a Distributed System», *Communications of the ACM* 21(7), 1978. <https://lamport.azurewebsites.net/pubs/time-clocks.pdf>
- Unmesh Joshi, *Patterns of Distributed Systems*, Addison-Wesley, 2023. Capítulo «Lamport Clock». <https://www.informit.com/store/patterns-of-distributed-systems-9780138221980>
- Unmesh Joshi, «Lamport Clock», martinfowler.com. <https://martinfowler.com/articles/patterns-of-distributed-systems/lamport-clock.html>
- Martin Kleppmann, *Designing Data-Intensive Applications*, O'Reilly Media, 2017, capítulo 9, «Sequence Number Ordering». <https://dataintensive.net/>
- Colin J. Fidge, «Timestamps in Message-Passing Systems That Preserve the Partial Ordering», Proceedings of the 11th Australian Computer Science Conference, 1988.
- Friedemann Mattern, «Virtual Time and Global States of Distributed Systems», Proceedings of the International Workshop on Parallel and Distributed Algorithms, 1989.
- Wikipedia, «Lamport timestamp». <https://en.wikipedia.org/wiki/Lamport_timestamp>
- Wikipedia, «Logical clock». <https://en.wikipedia.org/wiki/Logical_clock>
