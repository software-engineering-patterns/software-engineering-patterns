---
title: Replicación sin líder
slug: replicación-sin-líder
category: distributed-systems
kind: pattern
summary: Permite que los clientes escriban y lean directamente en varias réplicas, sin líder, y usa quórums que se traslapan más reparación para que las copias sigan convergiendo.
aliases:
  - Replicación al estilo Dynamo
  - Replicación por quórum
  - Leaderless Replication
  - Dynamo-Style Replication
  - Quorum Replication
tags:
  - replication
  - databases
  - high-availability
  - eventual-consistency
  - quorum
related:
  - quórum
  - vector-de-versiones
  - diseminación-por-chismes
  - hashing-consistente
  - replicación-primario-réplica
  - replicación-multilíder
  - tipo-de-datos-replicado-libre-de-conflictos
  - latido
---
# Replicación sin líder

## Resumen

En la replicación sin líder, cada réplica acepta lecturas y escrituras. Un cliente, o un nodo coordinador que actúa en su nombre, envía cada escritura a las N réplicas de una clave y espera a que W de ellas confirmen; envía cada lectura a las réplicas y espera R respuestas. Cuando W + R > N, cada lectura se traslapa con la última escritura exitosa, y la reparación en segundo plano pone al día a las réplicas rezagadas.

## También conocido como

Replicación al estilo Dynamo (Dynamo-style replication), por el artículo de Dynamo de Amazon de 2007, y replicación por quórum (quorum replication).

## Intención

Mantenerse disponible para lecturas y escrituras cuando nodos individuales están caídos o lentos, sin un líder cuya falla necesite detección y conmutación por error, y permitir que cada operación elija cuánta consistencia paga.

## Problema

Una tienda en línea guarda el carrito de compras de cada cliente en un almacén replicado. Los carritos se escriben constantemente, y un carrito que no puede aceptar «agregar al carrito» durante una venta pierde dinero real. Con la [Replicación primario-réplica](../replicación-primario-réplica/), cada escritura de carrito pasa por un primario por partición. Cuando muere el host de ese primario, las escrituras a sus carritos fallan hasta que la detección de fallas lo nota (varios segundos) y se promueve una réplica. Durante un pico, unos cuantos segundos de escrituras fallidas en miles de carritos son muchos checkouts abandonados. Y un primario que solo está lento, por una pausa larga de recolección de basura o un vecino ruidoso, es peor que uno muerto: no es lo bastante lento para disparar la conmutación por error, pero sí lo bastante lento para dañar cada solicitud.

Lo que quiere la tienda es un almacén donde ningún nodo individual importe, donde una escritura tenga éxito mientras haya suficientes réplicas alcanzables, y donde una réplica lenta simplemente pierda la votación.

## Contexto y fuerzas

- **Disponibilidad por encima de la consistencia estricta.** El negocio prefiere aceptar una escritura que quizá necesite reconciliarse a rechazarla.
- **La detección de fallas es lenta y propensa a errores.** La conmutación por error de un líder depende de tiempos de espera que son demasiado ansiosos (conmutaciones falsas) o demasiado perezosos (interrupciones largas).
- **Latencia de cola.** Esperar las W más rápidas de N réplicas oculta un nodo lento; esperar a un líder específico te expone a sus peores momentos.
- **Escrituras concurrentes.** Sin un único ordenador, dos clientes pueden escribir la misma clave de forma concurrente, y el sistema debe notarlo y reconciliar.
- **Réplicas desactualizadas.** Un nodo que estuvo caído se perdió escrituras, y debe ponerse al día sin bloquear las lecturas.
- **Necesidades ajustables.** Algunas operaciones quieren rapidez y holgura; otras quieren garantías más fuertes. Un solo nivel fijo rara vez les sirve a todas.

## Solución

Asigna cada clave a N réplicas, normalmente con [Hashing consistente](../hashing-consistente/) alrededor de un anillo. Cualquier nodo puede coordinar una solicitud. Para una escritura, el coordinador envía el valor nuevo, etiquetado con metadatos de versión, a las N réplicas y reporta éxito una vez que W confirman. Para una lectura, les pregunta a las réplicas y devuelve una vez que R respondieron, eligiendo la versión más nueva entre ellas. Cuando W + R > N, el conjunto de nodos que confirmaron la última escritura y el conjunto que respondió la lectura deben compartir al menos un nodo, que es el argumento central del [quórum](https://en.wikipedia.org/wiki/Quorum_(distributed_computing)). Una elección común es N = 3, W = 2, R = 2.

Tres mecanismos mantienen convergiendo a las réplicas:

- **Reparación en lectura.** Cuando una lectura ve que algunas réplicas devolvieron una versión más vieja, el coordinador les vuelve a escribir la versión más nueva.
- **Antientropía.** Un proceso en segundo plano compara las réplicas, a menudo con [árboles de Merkle](https://en.wikipedia.org/wiki/Merkle_tree) para que solo se intercambien los rangos que difieren, y copia los datos faltantes.
- **Entrega con pistas (hinted handoff).** Cuando una réplica destino está caída, otro nodo acepta la escritura en su nombre con una «pista» y se la reenvía cuando el destino devuelve. Combinado con un «quórum flexible» (sloppy quorum, que cuenta a esos nodos sustitutos para W), esto mantiene disponibles las escrituras durante las fallas, a costa de la garantía de traslape W + R > N.

Las escrituras concurrentes se detectan con metadatos causales por clave, normalmente un [Vector de versiones](../vector-de-versiones/). Cuando dos versiones son concurrentes, el almacén las conserva como hermanas para que el cliente las fusione, o elige una por marca de tiempo (gana el último escritor), o las fusiona de forma automática usando un [Tipo de datos replicado libre de conflictos](../tipo-de-datos-replicado-libre-de-conflictos/).

Los participantes son:

- **Réplicas**: N nodos responsables de cada clave; todas aceptan lecturas y escrituras.
- **Coordinador**: el nodo o la biblioteca cliente que reparte una solicitud y cuenta las respuestas.
- **Parámetros de quórum**: N, W y R, posiblemente elegidos por solicitud.
- **Metadatos de versión**: vectores de versiones o marcas de tiempo vinculados a cada valor.
- **Procesos de reparación**: reparación en lectura, antientropía y entrega con pistas.
- **Membresía**: qué nodos existen y están vivos, a menudo difundida con [Diseminación por chismes](../diseminación-por-chismes/) y [Latido](../latido/).

## Estructura

```mermaid
sequenceDiagram
    participant C as Coordinator
    participant A as Replica A
    participant B as Replica B
    participant D as Replica C
    C->>A: write cart v7
    C->>B: write cart v7
    C-xD: write cart v7 (node down)
    A-->>C: ack
    B-->>C: ack
    Note over C: W=2 reached, success
    C->>B: read cart
    C->>D: read cart
    B-->>C: v7
    D-->>C: v6 (stale)
    Note over C: R=2 reached, return v7
    C->>D: read repair: v7
```

Con N = 3 y W = 2, la escritura tiene éxito mientras la réplica C está caída. Después, C devuelve pero desactualizada. Una lectura con R = 2 resulta llegar a B y a C. Como el quórum de escritura y el quórum de lectura se traslapan (B), el coordinador ve v7, lo devuelve y, de paso, repara a C.

## Ejemplo

Este coordinador en TypeScript implementa escrituras y lecturas por quórum con reparación en lectura. Cada valor lleva un vector de versiones para que las escrituras concurrentes se vuelvan hermanas en lugar de sobrescribirse en silencio. Las llamadas de red pasan por una pequeña interfaz `ReplicaClient`.

```typescript
type VersionVector = Record<string, number>;

interface Versioned<T> { value: T; vector: VersionVector }

interface ReplicaClient {
  readonly nodeId: string;
  put<T>(key: string, item: Versioned<T>, signal: AbortSignal): Promise<void>;
  get<T>(key: string, signal: AbortSignal): Promise<Versioned<T>[]>; // siblings, possibly empty
}

export class QuorumNotReachedError extends Error {
  constructor(op: string, needed: number, got: number) {
    super(`${op} quorum not reached: needed ${needed}, got ${got}`);
  }
}

function dominates(a: VersionVector, b: VersionVector): boolean {
  const keys = new Set([...Object.keys(a), ...Object.keys(b)]);
  let strictlyGreater = false;
  for (const k of keys) {
    if ((a[k] ?? 0) < (b[k] ?? 0)) return false;
    if ((a[k] ?? 0) > (b[k] ?? 0)) strictlyGreater = true;
  }
  return strictlyGreater;
}

function sameVector(a: VersionVector, b: VersionVector): boolean {
  return !dominates(a, b) && !dominates(b, a) &&
    Object.keys({ ...a, ...b }).every((k) => (a[k] ?? 0) === (b[k] ?? 0));
}

/** Keep only versions not dominated by another; concurrent versions survive as siblings. */
function reconcile<T>(versions: Versioned<T>[]): Versioned<T>[] {
  const survivors: Versioned<T>[] = [];
  for (const v of versions) {
    if (versions.some((o) => dominates(o.vector, v.vector))) continue;
    if (survivors.some((s) => sameVector(s.vector, v.vector))) continue;
    survivors.push(v);
  }
  return survivors;
}

/** Resolves once `needed` promises fulfill; rejects with the failure count once that becomes impossible. */
function firstN<T>(promises: Promise<T>[], needed: number): Promise<T[]> {
  return new Promise((resolve, reject) => {
    const results: T[] = [];
    let failures = 0;
    for (const p of promises) {
      p.then(
        (r) => { results.push(r); if (results.length === needed) resolve([...results]); },
        () => { failures++; if (promises.length - failures < needed) reject(failures); },
      );
    }
  });
}

export class QuorumCoordinator {
  constructor(
    private readonly preferenceList: (key: string) => ReplicaClient[], // N replicas for this key
    private readonly w: number,
    private readonly r: number,
    private readonly timeoutMs = 500,
  ) {}

  async write<T>(key: string, item: Versioned<T>): Promise<void> {
    const replicas = this.preferenceList(key);
    const signal = AbortSignal.timeout(this.timeoutMs);
    await firstN(replicas.map((rep) => rep.put(key, item, signal)), this.w).catch((failures: number) => {
      throw new QuorumNotReachedError("write", this.w, replicas.length - failures);
    });
  }

  async read<T>(key: string): Promise<Versioned<T>[]> {
    const replicas = this.preferenceList(key);
    const signal = AbortSignal.timeout(this.timeoutMs);
    const responses = await firstN(
      replicas.map(async (rep) => ({ rep, versions: await rep.get<T>(key, signal) })),
      this.r,
    ).catch((failures: number) => {
      throw new QuorumNotReachedError("read", this.r, replicas.length - failures);
    });

    const latest = reconcile(responses.flatMap((resp) => resp.versions));

    // Read repair: push the reconciled versions to any responder that lacked one of them.
    for (const { rep, versions } of responses) {
      const missing = latest.filter((l) => !versions.some((v) => sameVector(v.vector, l.vector)));
      for (const m of missing) void rep.put(key, m, AbortSignal.timeout(this.timeoutMs)).catch(() => {});
    }
    return latest;
  }
}
```

Usándolo para carritos de compras, donde las hermanas se fusionan tomando la unión de los artículos, la misma estrategia que describe el artículo de Dynamo para el carrito de Amazon:

```typescript
interface Cart { items: Record<string, number> } // sku -> quantity

declare const ring: { replicasFor(key: string): ReplicaClient[] };
const carts = new QuorumCoordinator((key) => ring.replicasFor(key), 2, 2);

function mergeCarts(siblings: Versioned<Cart>[], writer: string): Versioned<Cart> {
  const items: Record<string, number> = {};
  const vector: VersionVector = {};
  for (const s of siblings) {
    for (const [sku, qty] of Object.entries(s.value.items)) items[sku] = Math.max(items[sku] ?? 0, qty);
    for (const [node, n] of Object.entries(s.vector)) vector[node] = Math.max(vector[node] ?? 0, n);
  }
  vector[writer] = (vector[writer] ?? 0) + 1;
  return { value: { items }, vector };
}

async function addToCart(customerId: string, sku: string, qty: number, writer: string) {
  const key = `cart:${customerId}`;
  const siblings = await carts.read<Cart>(key);
  const merged = mergeCarts(siblings.length ? siblings : [{ value: { items: {} }, vector: {} }], writer);
  merged.value.items[sku] = (merged.value.items[sku] ?? 0) + qty;
  await carts.write(key, merged);
}
```

La fusión por unión tiene un defecto conocido que los autores de Dynamo aceptaron: un artículo quitado de un lado y conservado en el otro puede reaparecer. Para un carrito, esa es una mejor falla que perder un artículo agregado. Si los quitados importan, usa un conjunto observed-remove de la familia del [Tipo de datos replicado libre de conflictos](../tipo-de-datos-replicado-libre-de-conflictos/).

## Cuándo usarlo

- La alta disponibilidad de escritura importa más que leer el valor más reciente, como en carritos, almacenes de sesiones, datos de sensores y feeds de actividad.
- Quieres tolerar las fallas de nodos y los nodos lentos sin ningún paso de conmutación por error.
- La latencia de cola importa, y responder desde las W o R réplicas más rápidas ayuda.
- Necesitas ajustar la consistencia por operación, por ejemplo, W = 1 para telemetría y W = N para configuración.
- Tus valores tienen semántica de fusión, o gana el último escritor es de verdad aceptable para ellos.

## Cuándo no usarlo

- Necesitas [linealizabilidad](https://en.wikipedia.org/wiki/Linearizability), restricciones de unicidad o transacciones entre claves. Incluso con quórums estrictos, los casos límite (escrituras concurrentes, escrituras fallidas parcialmente, quórums flexibles) rompen esas garantías. Usa consenso o un solo líder.
- Tu equipo no puede manejar hermanas y fusiones en el código de la aplicación, y gana el último escritor perdería escrituras importantes.
- Los datos caben con holgura en un solo primario con réplicas y los tiempos de conmutación por error son aceptables; la [Replicación primario-réplica](../replicación-primario-réplica/) es más simple.
- Las secuencias de leer, modificar y escribir, como las actualizaciones de saldos, deben ser atómicas. Los quórums no dan aislamiento entre clientes concurrentes.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Sin líder, sin conmutación por error, sin elección | Consistencia más débil; las lecturas desactualizadas son posibles incluso con quórums en casos límite |
| Las escrituras siguen disponibles mientras hasta N - W réplicas están caídas | Las escrituras concurrentes producen conflictos que la aplicación debe resolver |
| Las réplicas lentas pierden la votación, lo que mejora la latencia de cola | Cada solicitud se reparte a N nodos, lo que multiplica el tráfico de red |
| Consistencia ajustable por solicitud mediante W y R | Los procesos de reparación (reparación en lectura, antientropía, pistas) agregan carga operativa |
| Escala de forma horizontal con hashing consistente | Razonar sobre la corrección es más difícil que con un solo registro ordenado |

La tensión central es que la misma libertad que quita al líder también quita el orden único de las escrituras. Un líder te da una sola historia gratis; sin él obtienes varias historias parciales que deben fusionarse. El traslape de los quórums reduce la brecha, así que la mayoría de las lecturas ven la última escritura, pero no te da transacciones ni linealizabilidad. La replicación sin líder vale la pena cuando tus datos pueden fusionarse de forma sensata y tu negocio valora «siempre se puede escribir» por encima de «siempre al día».

## Notas de implementación

- **W + R > N es necesario, no suficiente.** Los quórums flexibles, las escrituras que tienen éxito en menos de W nodos pero no se revierten y las escrituras concurrentes todavía pueden producir lecturas desactualizadas o sorprendentes.
- **No uses gana el último escritor con el reloj de pared a menos que perder escrituras sea aceptable.** El desfase de los relojes descarta en silencio las actualizaciones concurrentes. Cassandra usa marcas de tiempo por celda; conoce lo que eso implica para tus datos.
- **Los borrados necesitan lápidas**, conservadas el tiempo suficiente para que cada réplica las vea; de otro modo, la antientropía resucita los datos borrados.
- **Acota los vectores de versiones.** Usa vectores indexados por réplica (no por cliente) o los vectores crecerán sin límite.
- **Vigila la reparación.** Monitorea los pendientes de la entrega con pistas y el progreso de la antientropía; una réplica que nunca se repara se aleja cada vez más.
- **Prueba con inyección de fallas.** Mata nodos durante las escrituras, particiona la red y revisa que las lecturas converjan.

## Usos conocidos

- El almacén interno de llave-valor Dynamo de Amazon, descrito en el artículo de SOSP de 2007.
- Apache Cassandra, con niveles de consistencia ajustables como ONE, QUORUM y ALL.
- Riak, que conservaba hermanas y ofrecía tipos de datos CRDT.
- ScyllaDB, que sigue el modelo de replicación de Cassandra.
- Project Voldemort, el almacén de LinkedIn inspirado en Dynamo.

## Patrones relacionados

- [Quórum](../quórum/): las reglas de mayoría y traslape que sustentan W y R.
- [Vector de versiones](../vector-de-versiones/): detecta las escrituras concurrentes a la misma clave.
- [Hashing consistente](../hashing-consistente/): asigna cada clave a sus N réplicas.
- [Diseminación por chismes](../diseminación-por-chismes/): difunde la información de membresía y de fallas sin un coordinador central.
- [Latido](../latido/): les dice a los nodos qué pares están vivos para las decisiones de la entrega con pistas.
- [Replicación primario-réplica](../replicación-primario-réplica/): un líder ordena las escrituras; más simple y más fuerte, menos disponible.
- [Replicación multilíder](../replicación-multilíder/): unos cuantos líderes aceptan escrituras y reconcilian; manejo de conflictos similar, topología distinta.
- [Tipo de datos replicado libre de conflictos](../tipo-de-datos-replicado-libre-de-conflictos/): valores que fusionan las hermanas de forma automática y correcta.

## Referencias y lecturas adicionales

- Giuseppe DeCandia, Deniz Hastorun, Madan Jampani, Gunavardhan Kakulapati, Avinash Lakshman, Alex Pilchin, Swaminathan Sivasubramanian, Peter Vosshall y Werner Vogels, «Dynamo: Amazon's Highly Available Key-value Store», Proceedings of the 21st ACM Symposium on Operating Systems Principles (SOSP), 2007. <https://doi.org/10.1145/1294261.1294281>
- Werner Vogels, «Amazon's Dynamo», All Things Distributed, 2007. <https://www.allthingsdistributed.com/2007/10/amazons_dynamo.html>
- Martin Kleppmann, *Designing Data-Intensive Applications*, O'Reilly Media, 2017, capítulo 5, «Replication», sección «Leaderless Replication». <https://dataintensive.net/>
- Avinash Lakshman y Prashant Malik, «Cassandra: A Decentralized Structured Storage System», ACM SIGOPS Operating Systems Review 44(2), 2010. <https://doi.org/10.1145/1773912.1773922>
- Apache Cassandra, «Dynamo», documentación de la arquitectura de Cassandra. <https://cassandra.apache.org/doc/latest/cassandra/architecture/dynamo.html>
- Unmesh Joshi, *Patterns of Distributed Systems*, Addison-Wesley, 2023; el patrón «Quorum» está en línea en martinfowler.com. <https://martinfowler.com/articles/patterns-of-distributed-systems/quorum.html>
- Peter Bailis y Ali Ghodsi, «Eventual Consistency Today: Limitations, Extensions, and Beyond», ACM Queue 11(3), 2013.
- Wikipedia, «Dynamo (storage system)». <https://en.wikipedia.org/wiki/Dynamo_(storage_system)>
- Wikipedia, «Eventual consistency». <https://en.wikipedia.org/wiki/Eventual_consistency>
