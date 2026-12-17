---
title: Valor versionado
slug: valor-versionado
category: distributed-systems
kind: pattern
summary: Guarda cada actualización de una clave como un valor nuevo etiquetado con un número de versión, para que los lectores puedan ver estados pasados consistentes y los escritores puedan detectar actualizaciones en conflicto.
aliases:
  - Almacenamiento multiversión
  - Valor MVCC
  - Versioned Value
  - Multiversion storage
  - MVCC value
tags:
  - distributed-systems
  - storage
  - concurrency
  - consistency
related:
  - vector-de-versiones
  - reloj-de-lamport
  - reloj-lógico-híbrido
  - lecturas-en-seguidores
  - bloqueo-optimista-fuera-de-línea
  - marca-de-agua-baja
  - tabla-temporal
  - fuente-de-eventos
---
# Valor versionado

## Resumen

Un valor versionado conserva cada actualización de una clave como una entrada separada etiquetada con una versión que crece de forma monotónica, en lugar de sobrescribir el valor anterior. Los lectores piden «el valor más reciente» o «el valor a partir de la versión N», y los escritores pueden condicionar una actualización a la versión que vieron por última vez. Esta es la base de almacenamiento del [control de concurrencia multiversión](https://en.wikipedia.org/wiki/Multiversion_concurrency_control) (MVCC), de las instantáneas consistentes y de las APIs de vigilancia en muchos almacenes distribuidos.

## También conocido como

Almacenamiento multiversión (multiversion storage), valor MVCC (MVCC value). etcd llama revisiones a las versiones; Bigtable y Spanner usan marcas de tiempo como versiones.

## Intención

Permitir que un nodo de almacenamiento responda lecturas en un punto consistente del pasado, que los clientes detecten escrituras en conflicto, y que las réplicas y los observadores razonen sobre el orden de los cambios, conservando varias versiones de cada clave, cada una etiquetada con una versión que la ordena.

## Problema

Un servicio de inventario guarda los niveles de existencias en un almacén de clave-valor replicado, una clave por almacén y SKU. Un informe nocturno suma las existencias de 40 000 claves, lo que tarda varios minutos. Mientras se ejecuta, los pedidos siguen reservando existencias y los envíos siguen moviendo artículos entre almacenes.

Con un almacenamiento que sobrescribe en su lugar, el informe lee el almacén A antes de una transferencia y el almacén B después de ella, así que diez unidades del SKU-42 se cuentan dos veces. La noche siguiente, ocurre lo contrario y diez unidades desaparecen. Finanzas no puede conciliar los números porque el informe nunca vio el almacén en ningún estado que haya existido de verdad.

Al mismo tiempo, dos operadores corrigen el mismo recuento de existencias desde pantallas distintas. Ambos leen 120, uno resta 5 por daños y el otro suma 30 por un palé encontrado. La segunda escritura sobrescribe la primera, y el almacén termina en 150 en lugar de 145. Nada en los datos dice que se perdió una escritura.

Ambos problemas vienen de la misma causa: el almacén olvida los valores antiguos en el momento en que escribe los nuevos, y no registra ningún orden al que los clientes puedan referirse.

## Contexto y fuerzas

- **Las lecturas largas necesitan una vista estable.** Los informes, los respaldos y las lecturas de varias claves deben ver un solo estado consistente, mientras las escrituras continúan.
- **Los lectores no deberían bloquear a los escritores.** Bloquear 40 000 claves durante minutos no es opción para un inventario en vivo.
- **Los escritores concurrentes necesitan detección de conflictos.** Un escritor debe poder decir «aplica esto solo si nadie cambió la clave desde que la leí».
- **Las réplicas y los observadores necesitan orden.** Los seguidores, las cachés y quienes se suscriben a los cambios necesitan saber qué actualización es más nueva y qué se perdieron.
- **El almacenamiento es finito.** Conservar cada versión para siempre crece sin límite, así que las versiones antiguas deben recolectarse como basura sin romper a los lectores que todavía las necesitan.
- **Las versiones deben poder compararse entre claves.** Una instantánea abarca muchas claves, así que la versión tiene que ser un orden de todo el almacén, no un contador por clave.

## Solución

Cambia la clave de almacenamiento de `key` al par `(key, version)`. Cada escritura crea una entrada nueva con la siguiente versión de un contador de todo el almacén (en un sistema de un solo líder, a menudo el índice del registro; en un sistema de varios nodos, una marca de tiempo de un [Reloj lógico híbrido](../reloj-lógico-híbrido/) o un [Reloj de Lamport](../reloj-de-lamport/)). Las entradas antiguas se quedan hasta que la recolección de basura las quita.

Los participantes son:

- **Fuente de versiones**: produce versiones crecientes. Un solo líder puede usar un contador o su índice del registro. Los sistemas distribuidos usan marcas de tiempo basadas en relojes para que los nodos puedan asignar versiones sin coordinación.
- **Almacén versionado**: guarda las entradas ordenadas por clave y luego por versión, para que «la versión más reciente de la clave K en V o por debajo» sea una búsqueda rápida en una estructura ordenada (una skip list, un árbol B o un árbol de fusión estructurado en registro).
- **Lector**: lee la versión más reciente, o lee en una versión de instantánea V, viendo cada clave como estaba en V.
- **Escritor condicional**: escribe con una versión esperada y falla si la clave tiene una más nueva, lo que es compare-and-set.
- **Compactador**: quita las versiones más antiguas que la instantánea más antigua que alguien todavía necesita, una [Marca de agua baja](../marca-de-agua-baja/).

Un borrado también es una escritura: guarda una versión lápida (tombstone), así que una instantánea tomada antes del borrado todavía ve el valor antiguo.

## Estructura

```mermaid
flowchart LR
    W[Writer] -->|put stock:A:SKU-42 = 110| VS[Version source]
    VS -->|version 205| S[(Versioned store)]
    subgraph S2[Entries for stock:A:SKU-42]
        V1["v101 = 120"]
        V2["v205 = 110"]
        V3["v318 = 140"]
    end
    S --- S2
    R1[Report at snapshot 300] -->|latest at or below 300| V2
    R2[Current read] -->|latest| V3
    C[Compactor] -.->|drop below low-water mark| V1
```

Cada escritura a `stock:A:SKU-42` añade una entrada. Un informe que empezó en la instantánea 300 ve la versión 205 en cada lectura, incluso después de que se escribe la versión 318. Una lectura actual ve la 318. El compactador quita la versión 101 una vez que ninguna instantánea activa es más antigua que la 205, porque entonces la versión 205 responde cada lectura que antes respondía la 101.

## Ejemplo

El almacén de abajo conserva las versiones por clave en orden, y admite lecturas de instantáneas, compare-and-set, lápidas y compactación por debajo de una marca de agua baja.

```typescript
type Version = number;

interface Entry<V> {
  version: Version;
  value: V | undefined; // undefined marks a delete (tombstone)
}

export class VersionConflictError extends Error {
  constructor(public readonly key: string, public readonly expected: Version, public readonly actual: Version) {
    super(`${key}: expected version ${expected}, found ${actual}`);
    this.name = "VersionConflictError";
  }
}

export class VersionedStore<V> {
  private readonly data = new Map<string, Entry<V>[]>(); // each list sorted by version
  private currentVersion: Version = 0;

  get latestVersion(): Version {
    return this.currentVersion;
  }

  put(key: string, value: V | undefined, expectedVersion?: Version): Version {
    const versions = this.data.get(key) ?? [];
    const latest = versions.at(-1)?.version ?? 0;
    if (expectedVersion !== undefined && expectedVersion !== latest) {
      throw new VersionConflictError(key, expectedVersion, latest);
    }
    const version = ++this.currentVersion;
    versions.push({ version, value });
    this.data.set(key, versions);
    return version;
  }

  delete(key: string, expectedVersion?: Version): Version {
    return this.put(key, undefined, expectedVersion);
  }

  get(key: string, atVersion: Version = this.currentVersion): { value: V; version: Version } | undefined {
    const versions = this.data.get(key);
    if (!versions) return undefined;
    // Binary search for the last entry with version <= atVersion.
    let lo = 0;
    let hi = versions.length - 1;
    let found: Entry<V> | undefined;
    while (lo <= hi) {
      const mid = (lo + hi) >> 1;
      const entry = versions[mid]!;
      if (entry.version <= atVersion) {
        found = entry;
        lo = mid + 1;
      } else {
        hi = mid - 1;
      }
    }
    return found && found.value !== undefined ? { value: found.value, version: found.version } : undefined;
  }

  *scan(prefix: string, atVersion: Version): Generator<[string, V]> {
    const keys = [...this.data.keys()].filter((k) => k.startsWith(prefix)).sort();
    for (const key of keys) {
      const hit = this.get(key, atVersion);
      if (hit) yield [key, hit.value];
    }
  }

  // Keep, for each key, the newest version at or below the low-water mark and everything newer.
  compact(lowWaterMark: Version): number {
    let removed = 0;
    for (const [key, versions] of this.data) {
      const keepFrom = versions.findLastIndex((e) => e.version <= lowWaterMark);
      if (keepFrom > 0) {
        versions.splice(0, keepFrom);
        removed += keepFrom;
      }
      const first = versions[0];
      if (versions.length === 1 && first && first.value === undefined && first.version <= lowWaterMark) {
        this.data.delete(key);
        removed++;
      }
    }
    return removed;
  }
}
```

El servicio de inventario usa instantáneas para el informe y compare-and-set para las correcciones de los operadores.

```typescript
const stock = new VersionedStore<number>();
stock.put("stock:A:SKU-42", 120);
stock.put("stock:B:SKU-42", 40);

// The report pins a snapshot before it starts.
const snapshot = stock.latestVersion;

// A transfer of 10 units happens while the report runs.
stock.put("stock:A:SKU-42", 110);
stock.put("stock:B:SKU-42", 50);

let total = 0;
for (const [, units] of stock.scan("stock:", snapshot)) total += units;
console.log(`total at snapshot ${snapshot}: ${total}`); // 160, never 150 or 170

// Two operators read the same version and both try to correct it.
const seen = stock.get("stock:A:SKU-42")!;
stock.put("stock:A:SKU-42", seen.value - 5, seen.version); // succeeds
try {
  stock.put("stock:A:SKU-42", seen.value + 30, seen.version); // stale version
} catch (error) {
  if (error instanceof VersionConflictError) {
    const fresh = stock.get("stock:A:SKU-42")!;
    stock.put("stock:A:SKU-42", fresh.value + 30, fresh.version); // reapply on the fresh value
  }
}
console.log(stock.get("stock:A:SKU-42")?.value); // 135

// Once the report finishes, old versions can go.
stock.compact(stock.latestVersion);
```

El informe ve ambos almacenes en la misma versión, así que la transferencia queda o completamente antes o completamente después. La escritura del segundo operador falla de forma ruidosa en lugar de borrar en silencio la primera, y el reintento aplica el cambio al valor actual. La compactación conserva la versión más nueva de cada clave y descarta las demás.

## Cuándo usarlo

- Los clientes necesitan lecturas consistentes de varias claves (informes, respaldos, exportaciones) mientras las escrituras continúan, sin bloqueos.
- Los escritores concurrentes deben detectar los conflictos con compare-and-set en lugar de sobrescribirse entre sí.
- Los seguidores o las cachés necesitan decir «tengo todo hasta la versión N», y los clientes necesitan leer en una versión o después de ella, como en las [Lecturas en seguidores](../lecturas-en-seguidores/).
- Los clientes vigilan claves en busca de cambios y deben reanudar desde la última versión que vieron sin perder actualizaciones.
- Implementas aislamiento de instantáneas o transacciones MVCC en un motor de almacenamiento.

## Cuándo no usarlo

- Los datos son un solo contador o bandera que se actualiza a una tasa muy alta, y nadie lee los valores antiguos. El historial de versiones entonces cuesta memoria y trabajo de compactación sin ningún beneficio.
- Las réplicas aceptan escrituras de forma independiente y necesitas detectar las actualizaciones concurrentes en lugar de ordenarlas. Un solo número de versión no puede expresar «estas dos ocurrieron de forma concurrente»; usa un [Vector de versiones](../vector-de-versiones/).
- El negocio necesita un historial consultable de qué era cierto y cuándo, con rangos de tiempo válido. Eso es una [Tabla temporal](../tabla-temporal/) o un modelo bitemporal a nivel de aplicación, no versiones a nivel de almacenamiento que la compactación borrará.
- Necesitas el historial completo de cambios como fuente de verdad. Eso es la [Fuente de eventos](../fuente-de-eventos/), que guarda los eventos en lugar de valores sucesivos.
- Una columna de versión a nivel de fila para el bloqueo optimista en una base de datos relacional existente es suficiente. Eso es el [Bloqueo optimista fuera de línea](../bloqueo-optimista-fuera-de-línea/), que conserva un valor más una versión, no muchos valores.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Los lectores nunca bloquean a los escritores, y los escritores nunca bloquean a los lectores | El almacenamiento crece hasta que la compactación quita las versiones antiguas |
| Instantáneas consistentes entre muchas claves | La compactación debe respetar la instantánea activa más antigua, lo que requiere seguirla |
| Compare-and-set detecta las actualizaciones perdidas | Los lectores de larga duración fijan versiones antiguas e inflan el almacenamiento |
| Las versiones dan a las réplicas, las cachés y los observadores un orden común | Una fuente de versiones de todo el almacén puede volverse un punto de coordinación |
| Base natural para las APIs de vigilancia y los flujos de cambios | Las lecturas deben buscar entre versiones, lo que cuesta más que una búsqueda simple |

La tensión central es el historial contra el espacio. Cuantas más versiones conserves, más tiempo pueden vivir las instantáneas, más atrás pueden reanudar los observadores y más conflictos puedes detectar, pero más almacenamiento y trabajo de compactación pagas. Fija una política de retención de forma explícita, como «conserva las versiones de la última hora» o «conserva todo lo que esté por encima de la instantánea abierta más antigua», y haz que los lectores largos terminen dentro de ella o fallen con claridad cuando su instantánea haya sido compactada. etcd, por ejemplo, devuelve un error cuando un cliente pide una revisión que ya se compactó.

## Notas de implementación

- **Valor versionado contra vector de versiones.** Un valor versionado usa una versión con orden total por escritura. Un [Vector de versiones](../vector-de-versiones/) conserva un contador por réplica para detectar las escrituras concurrentes en sistemas sin líder o con varios líderes. Usa valores versionados cuando un líder o un reloj den un orden total.
- **Valor versionado contra bloqueo optimista fuera de línea.** Un [Bloqueo optimista fuera de línea](../bloqueo-optimista-fuera-de-línea/) guarda una versión junto a un solo valor actual, solo para detectar conflictos. Los valores versionados también conservan los valores antiguos, lo que hace posibles las lecturas de instantáneas.
- **Elegir la fuente de versiones.** En un sistema de un solo líder, el índice del [Registro replicado](../registro-replicado/) es una versión natural porque ya es un orden total. En un sistema con varios líderes o varias regiones, usa marcas de tiempo del [Reloj lógico híbrido](../reloj-lógico-híbrido/); Spanner usa marcas de tiempo de TrueTime con una [Espera acotada por reloj](../espera-acotada-por-reloj/).
- **Codificación de claves.** Los motores de almacenamiento a menudo codifican `(key, version)` como una sola clave binaria con la versión invertida (por ejemplo, el máximo menos la versión), para que la versión más nueva quede primero en el orden y una búsqueda la encuentre de inmediato.
- **Lápidas.** Los borrados deben ser versiones, o las lecturas de instantáneas anteriores al borrado verían por error nada. Descarta las lápidas solo cuando caigan por debajo de la marca de agua baja.
- **Vigilancias.** Con valores versionados, una vigilancia es «dame cada cambio a estas claves después de la versión N». Consulta [Vigilancia de estado](../vigilancia-de-estado/).
- **Pruebas.** Las pruebas basadas en propiedades funcionan bien: genera secuencias aleatorias de escrituras y borrados, toma instantáneas en puntos aleatorios y revisa que cada lectura de instantánea coincida con un modelo que reproduce las operaciones hasta esa versión.

## Usos conocidos

- etcd conserva un espacio de claves multiversión con una revisión de todo el almacén; los clientes pueden leer en una revisión, vigilar desde una revisión y compactar las revisiones antiguas.
- PostgreSQL implementa MVCC conservando varias versiones de las filas, y `VACUUM` quita las que ninguna transacción puede ver.
- Google Bigtable guarda varias versiones con marca de tiempo por celda y recolecta la basura por cantidad o por antigüedad.
- Google Spanner y CockroachDB guardan los valores con marcas de tiempo y atienden lecturas de instantáneas en una marca de tiempo.
- Apache ZooKeeper conserva un número de versión por znode para las actualizaciones condicionales, aunque no los valores antiguos.

## Patrones relacionados

- [Vector de versiones](../vector-de-versiones/): detecta las actualizaciones concurrentes entre réplicas, donde una sola versión no puede.
- [Reloj de Lamport](../reloj-de-lamport/) y [Reloj lógico híbrido](../reloj-lógico-híbrido/): fuentes de versiones en sistemas de varios nodos.
- [Lecturas en seguidores](../lecturas-en-seguidores/): usa las versiones para atender lecturas en la última versión vista por un cliente o después de ella.
- [Marca de agua baja](../marca-de-agua-baja/): decide qué versiones antiguas puede quitar la compactación.
- [Bloqueo optimista fuera de línea](../bloqueo-optimista-fuera-de-línea/): usa una versión solo para detectar conflictos.
- [Tabla temporal](../tabla-temporal/): historial a nivel de aplicación con rangos de tiempo.
- [Fuente de eventos](../fuente-de-eventos/): conserva los propios cambios como registro de la verdad.

## Referencias y lecturas adicionales

- Unmesh Joshi, *Patterns of Distributed Systems*, Addison-Wesley, 2023. <https://www.informit.com/store/patterns-of-distributed-systems-9780138221980>
- Unmesh Joshi, «Versioned Value», martinfowler.com. <https://martinfowler.com/articles/patterns-of-distributed-systems/versioned-value.html>
- Philip A. Bernstein y Nathan Goodman, «Multiversion Concurrency Control: Theory and Algorithms», *ACM Transactions on Database Systems*, 1983.
- Fay Chang y colegas, «Bigtable: A Distributed Storage System for Structured Data», OSDI, 2006. <https://research.google/pubs/bigtable-a-distributed-storage-system-for-structured-data/>
- James C. Corbett y colegas, «Spanner: Google's Globally-Distributed Database», OSDI, 2012. <https://www.usenix.org/conference/osdi12/technical-sessions/presentation/corbett>
- Martin Kleppmann, *Designing Data-Intensive Applications*, O'Reilly, 2017, capítulo 7, «Transactions». <https://dataintensive.net/>
- Documentación de etcd, «Data model». <https://etcd.io/docs/v3.5/learning/data_model/>
- Documentación de PostgreSQL, «Concurrency Control: Introduction». <https://www.postgresql.org/docs/current/mvcc-intro.html>
- Wikipedia, «Multiversion concurrency control». <https://en.wikipedia.org/wiki/Multiversion_concurrency_control>
