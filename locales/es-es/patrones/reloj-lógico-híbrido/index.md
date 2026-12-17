---
title: Reloj lógico híbrido
slug: reloj-lógico-híbrido
category: distributed-systems
kind: pattern
summary: Combina el reloj físico de un nodo con un contador al estilo de Lamport para que las marcas de tiempo se mantengan cerca de la hora de pared, nunca retrocedan y aun así ordenen la causa antes que el efecto entre nodos.
aliases:
  - Reloj híbrido
  - Tiempo híbrido
  - Hybrid Logical Clock
  - HLC
  - Hybrid clock
  - Hybrid time
tags:
  - logical-time
  - causality
  - multiversion-concurrency-control
  - distributed-systems
related:
  - reloj-de-lamport
  - espera-acotada-por-reloj
  - valor-versionado
  - vector-de-versiones
  - reloj-de-generación
  - lecturas-en-seguidores
  - registro-replicado
---
# Reloj lógico híbrido

## Resumen

Un reloj lógico híbrido (HLC, por sus siglas en inglés) produce marcas de tiempo hechas de dos partes: el tiempo físico más grande que el nodo ha visto, y un pequeño contador que desempata. Se comporta como un [Reloj de Lamport](../reloj-de-lamport/), así que un efecto siempre obtiene una marca de tiempo mayor que su causa, pero sus marcas de tiempo también se mantienen dentro del error de sincronización de relojes respecto del tiempo real. Obtienes marcas de tiempo que puedes ordenar, que respetan la causalidad y que aun así puedes leer como «alrededor de las 14:03:07 UTC».

## También conocido como

HLC, reloj híbrido (hybrid clock, el nombre de Joshi), tiempo híbrido (hybrid time). Kulkarni y sus colegas presentaron el algoritmo en 2014 con el título «Logical Physical Clocks».

## Intención

Darle a cada evento una marca de tiempo compacta y monotónica que respete la causalidad como un reloj lógico y se aproxime a la hora de pared como un reloj físico, para que el mismo valor pueda versionar datos, ordenar eventos y responder consultas de tiempo «a la fecha de».

## Problema

Un libro mayor de pagos se ejecuta en dos regiones. La réplica de base de datos de cada región marca las entradas del libro mayor para poder atender lecturas de instantáneas consistentes, la columna vertebral del [control de concurrencia multiversión](https://en.wikipedia.org/wiki/Multiversion_concurrency_control): «muestra el saldo de esta cuenta a las 15:00». Finanzas también quiere informes de cierre del día por hora de pared.

Primero pruebas con marcas de tiempo de reloj de pared. El reloj de la región B va 40 milisegundos por detrás del de la región A. Una clienta deposita 100 dólares en la región A, marcado 15:00:00.010. El depósito se replica a la región B, donde un retiro de 80 dólares que depende de él queda marcado 14:59:59.995 por el reloj atrasado de B. Ahora una instantánea «a las 15:00:00.000» muestra el retiro sin el depósito, y la cuenta parece sobregirada. Peor aún, cuando NTP mueve hacia atrás el reloj de B, dos escrituras consecutivas en B pueden obtener marcas de tiempo decrecientes.

Luego pruebas con un reloj de Lamport. La causalidad queda resuelta, pero las marcas de tiempo son simples contadores. El contador de la región A está en 8 412 331 y el de B en 2 190 004; ninguno significa nada para el equipo de finanzas, y «a las 15:00» no puede traducirse a un valor de contador.

Necesitas ambas propiedades en una sola marca de tiempo.

## Contexto y fuerzas

- **La causalidad debe respetarse.** Si una escritura depende de otra, su marca de tiempo debe ser mayor, digan lo que digan los relojes de hardware.
- **Las marcas de tiempo deberían significar algo.** Las lecturas de instantáneas, el tiempo de vida, las pistas de auditoría y la depuración quieren una marca de tiempo cercana al tiempo real.
- **Los relojes solo están sincronizados de forma laxa.** [NTP](https://en.wikipedia.org/wiki/Network_Time_Protocol) mantiene el desfase dentro de milisegundos en un buen día y mucho más en uno malo. El hardware especializado, como los relojes atómicos, no está al alcance de la mayoría de los equipos.
- **Las marcas de tiempo deben caber en el formato de almacenamiento.** Un solo entero de 64 bits es ideal para claves e índices.
- **Se requiere monotonía local.** Un nodo nunca debe emitir una marca de tiempo menor que una que ya emitió, aunque su reloj se mueva hacia atrás.
- **Existen relojes defectuosos.** Un nodo con un reloj una hora adelantado no debe arrastrar al futuro las marcas de tiempo de todo el clúster.

## Solución

Cada nodo mantiene la última marca de tiempo que emitió, un par `(wallTime, logical)`. `wallTime` es el tiempo físico más grande que el nodo ha observado, de su propio reloj o de los mensajes. `logical` cuenta los eventos que comparten el mismo `wallTime`.

Para un evento local o de envío, lee el reloj físico `pt`:

- Si `pt` es mayor que `wallTime`, fija `wallTime = pt` y `logical = 0`.
- Si no, conserva `wallTime` e incrementa `logical`. Así es como el reloj se mantiene monotónico cuando el tiempo físico se estanca o retrocede.

Para un evento de recepción que lleva `(remoteWall, remoteLogical)`, fija `wallTime` en el máximo entre el `wallTime` local, `remoteWall` y `pt`. Luego fija `logical` según cuál de ellos aportó el máximo: uno más que el mayor de los contadores correspondientes, o cero si solo el tiempo físico se adelantó.

Compara las marcas de tiempo primero por `wallTime` y luego por `logical`. Kulkarni y sus colegas demuestran que `wallTime` nunca se aleja del tiempo físico verdadero más que la cota de sincronización de relojes, y que el contador se mantiene pequeño. Eso hace que el par quepa en 64 bits: 48 bits de milisegundos y 16 bits de contador.

Los participantes son:

- **Reloj físico**: el reloj de pared común del nodo, sincronizado mediante NTP o algo similar.
- **Reloj híbrido**: el estado por nodo y las dos reglas de actualización.
- **Marca de tiempo híbrida**: el par `(wallTime, logical)`, a menudo empaquetado en un solo entero.
- **Desfase máximo**: una cota configurada sobre el desfase de relojes; una marca de tiempo remota demasiado lejana en el futuro se rechaza en lugar de adoptarse.

HLC no es una cura para la incertidumbre. Dos eventos sin relación causal en nodos distintos siguen ordenándose por sus relojes físicos imperfectos. Los sistemas que necesitan consistencia externa (si la transacción T1 se confirma antes de que T2 empiece en tiempo real, la marca de tiempo de T1 es menor) agregan un intervalo de incertidumbre o una [Espera acotada por reloj](../espera-acotada-por-reloj/) encima de HLC.

## Estructura

```mermaid
sequenceDiagram
    participant A as Region A (clock 15:00:00.010)
    participant B as Region B (clock 14:59:59.970)
    Note over A: deposit stamped (15:00:00.010, 0)
    A->>B: replicate deposit (15:00:00.010, 0)
    Note over B: wallTime = max(own, remote, pt) = 15:00:00.010
    Note over B: logical = remote + 1 = 1
    Note over B: withdrawal stamped (15:00:00.010, 2)
    B->>A: replicate withdrawal (15:00:00.010, 2)
    Note over A,B: snapshot at 15:00:00.000 shows neither; at 15:00:00.011 shows both
```

El reloj físico de la región B va atrasado, pero recibir el depósito empuja hacia adelante el `wallTime` de B hasta el valor de A. El siguiente evento local de B, el retiro, obtiene el mismo `wallTime` y un contador mayor, así que se ordena después del depósito. Una vez que el reloj físico de B pasa de 15:00:00.010, sus marcas de tiempo vuelven a seguir su propio reloj con un contador en cero.

## Ejemplo

El reloj es una clase pequeña con un reloj físico inyectable y una protección contra el desfase.

```typescript
export interface HybridTimestamp {
  readonly wallTime: number; // milliseconds since the Unix epoch
  readonly logical: number;
}

export function compareHlc(a: HybridTimestamp, b: HybridTimestamp): number {
  return a.wallTime !== b.wallTime ? a.wallTime - b.wallTime : a.logical - b.logical;
}

const LOGICAL_BITS = 16n;
const MAX_LOGICAL = (1 << 16) - 1;

/** Packs into a sortable 64-bit value: 48 bits of milliseconds, 16 bits of counter. */
export function encodeHlc(ts: HybridTimestamp): bigint {
  if (ts.logical > MAX_LOGICAL) throw new RangeError("logical counter overflow");
  return (BigInt(ts.wallTime) << LOGICAL_BITS) | BigInt(ts.logical);
}

export function decodeHlc(value: bigint): HybridTimestamp {
  return { wallTime: Number(value >> LOGICAL_BITS), logical: Number(value & BigInt(MAX_LOGICAL)) };
}

export class ClockSkewError extends Error {
  constructor(readonly remote: HybridTimestamp, readonly localPhysical: number) {
    super(`remote timestamp is ${remote.wallTime - localPhysical} ms ahead of local clock`);
    this.name = "ClockSkewError";
  }
}

export class HybridLogicalClock {
  private last: HybridTimestamp = { wallTime: 0, logical: 0 };

  constructor(
    private readonly maxOffsetMs: number,
    private readonly physicalNow: () => number = Date.now,
  ) {}

  /** Timestamp for a local event or an outgoing message. */
  now(): HybridTimestamp {
    const pt = this.physicalNow();
    this.last =
      pt > this.last.wallTime
        ? { wallTime: pt, logical: 0 }
        : { wallTime: this.last.wallTime, logical: this.last.logical + 1 };
    return this.last;
  }

  /** Timestamp for an event caused by a message stamped elsewhere. */
  update(remote: HybridTimestamp): HybridTimestamp {
    const pt = this.physicalNow();
    if (remote.wallTime - pt > this.maxOffsetMs) throw new ClockSkewError(remote, pt);

    const local = this.last;
    const wallTime = Math.max(local.wallTime, remote.wallTime, pt);
    let logical: number;
    if (wallTime === local.wallTime && wallTime === remote.wallTime) {
      logical = Math.max(local.logical, remote.logical) + 1;
    } else if (wallTime === local.wallTime) {
      logical = local.logical + 1;
    } else if (wallTime === remote.wallTime) {
      logical = remote.logical + 1;
    } else {
      logical = 0;
    }
    this.last = { wallTime, logical };
    return this.last;
  }
}
```

Una réplica del libro mayor usa las marcas de tiempo HLC como versiones de las entradas, adopta las marcas de tiempo de las entradas replicadas y responde las consultas de «saldo a la fecha de» con horas de pared.

```typescript
interface LedgerEntry {
  entryId: string;
  accountId: string;
  amountCents: number; // positive for credits, negative for debits
  stamp: HybridTimestamp;
}

export class LedgerReplica {
  private readonly entries: LedgerEntry[] = [];

  constructor(readonly region: string, private readonly clock: HybridLogicalClock) {}

  post(accountId: string, amountCents: number): LedgerEntry {
    const entry = { entryId: crypto.randomUUID(), accountId, amountCents, stamp: this.clock.now() };
    this.entries.push(entry);
    return entry;
  }

  applyReplicated(entry: LedgerEntry): void {
    this.clock.update(entry.stamp); // pulls our clock past the cause
    this.entries.push(entry);
  }

  balanceAsOf(accountId: string, wallTimeMs: number): number {
    const cutoff: HybridTimestamp = { wallTime: wallTimeMs, logical: MAX_LOGICAL };
    return this.entries
      .filter((e) => e.accountId === accountId && compareHlc(e.stamp, cutoff) <= 0)
      .reduce((sum, e) => sum + e.amountCents, 0);
  }
}

// Region B's clock runs 40 ms behind region A's.
const base = Date.parse("2026-03-02T15:00:00.010Z");
const regionA = new LedgerReplica("eu-west", new HybridLogicalClock(500, () => base));
const regionB = new LedgerReplica("us-east", new HybridLogicalClock(500, () => base - 40));

const deposit = regionA.post("acct-118", 10_000);
regionB.applyReplicated(deposit);
const withdrawal = regionB.post("acct-118", -8_000);
regionA.applyReplicated(withdrawal);

console.log(compareHlc(deposit.stamp, withdrawal.stamp) < 0);                 // true
console.log(regionB.balanceAsOf("acct-118", Date.parse("2026-03-02T15:00:00.011Z"))); // 2000
console.log(encodeHlc(withdrawal.stamp).toString(16)); // sortable key for storage
```

El retiro se ordena después del depósito aunque el reloj físico de la región B diga que ocurrió antes, y cada réplica da la misma respuesta para cualquier hora «a la fecha de». La protección `maxOffsetMs` convierte un reloj muy equivocado en un error visible en lugar de una inflación silenciosa de las marcas de tiempo; CockroachDB, por ejemplo, apaga un nodo cuyo reloj está demasiado desincronizado respecto del resto del clúster.

## Cuándo usarlo

- Versionas datos con marcas de tiempo para lecturas de instantáneas o MVCC y necesitas que las versiones respeten la causalidad entre nodos.
- Las personas usuarias o los sistemas posteriores consultan por hora de pared («a la fecha de», tiempo de vida, retención) y también necesitas un orden causal correcto.
- Quieres una sola marca de tiempo de 64 bits y ordenable que funcione como clave de base de datos, como orden de eventos y como campo de log que las personas puedan leer.
- Tus relojes están sincronizados mediante NTP o un servicio de hora en la nube, con una cota de desfase que puedes supervisar, pero no tienes hardware de tiempo especializado.
- Fusionas eventos de muchos servicios y quieres tanto el orden causal como una ubicación aproximada en tiempo real.

## Cuándo no usarlo

- Necesitas detectar las actualizaciones concurrentes y conservar ambas. HLC las ordena de forma arbitraria, como los relojes de Lamport; usa un [Vector de versiones](../vector-de-versiones/).
- Necesitas consistencia externa estricta para transacciones que no se comunican. HLC por sí solo no basta; agrega gestión de incertidumbre o una [Espera acotada por reloj](../espera-acotada-por-reloj/).
- No puedes acotar en absoluto el desfase de relojes, por ejemplo, en dispositivos de personas usuarias con relojes arbitrarios. Entonces la parte `wallTime` significa poco, y un reloj de Lamport puro es más honesto.
- El significado de hora de pared no te importa. Un [Reloj de Lamport](../reloj-de-lamport/) simple es más sencillo y más pequeño.
- Un solo líder ya asigna cada versión, como en un [Registro replicado](../registro-replicado/); su índice es el orden.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Respeta la causalidad como un reloj de Lamport | Sigue dependiendo de relojes físicos razonablemente sincronizados |
| Las marcas de tiempo están cerca del tiempo real y se pueden leer como fechas | Los eventos concurrentes se ordenan por relojes desfasados, no por la verdad |
| Monotónico incluso cuando el reloj físico se mueve hacia atrás | Un nodo con un reloj rápido arrastra a los demás hacia adelante hasta que el tiempo real lo alcanza |
| Cabe en 64 bits; sirve como clave de ordenamiento y versión de MVCC | Requiere un desfase máximo configurado y supervisión para hacerlo cumplir |
| No requiere hardware especial | No da consistencia externa por sí solo |

La tensión central está entre cuánto confías en los relojes físicos y cuánto necesitas de las marcas de tiempo. HLC confía en los relojes justo lo suficiente para mantener significativas las marcas de tiempo, y nunca tanto como para que un reloj atrasado pueda reordenar la causa y el efecto. El precio es que la corrección para los eventos no relacionados sigue descansando en una cota de desfase. Spanner elimina esa dependencia esperando a que pase un intervalo de incertidumbre respaldado por hardware; los sistemas basados en HLC en cambio hacen explícita la cota, la supervisan y gestionan las lecturas que caen dentro de ella con reintentos o reinicios por incertidumbre. Elige HLC cuando el desfase acotado sea una suposición que puedas defender y supervisar.

## Notas de implementación

- **Persiste o acota la última marca de tiempo al reiniciar.** Después de una caída, vuelve a cargar el último `wallTime` emitido o espera hasta que el reloj físico lo pase, para que el nodo nunca emita una marca de tiempo menor.
- **Haz cumplir el desfase máximo.** Rechaza o pon en cuarentena los mensajes cuya marca de tiempo esté muy adelantada, y alerta sobre los nodos cuyos relojes se desfasan. De otro modo, un reloj malo arrastra hacia adelante a cada nodo.
- **Empaqueta de forma consistente.** Elige la división de bits una sola vez (por ejemplo, 48 bits de milisegundos y 16 bits de contador) y trata el desbordamiento del contador como un indicador de error.
- **Pasa las marcas de tiempo por cada mensaje,** incluidas las respuestas a los clientes, para que los clientes puedan llevar la causalidad entre nodos como con los relojes de Lamport.
- **Usa una fuente de tiempo dedicada en las pruebas.** Inyecta el reloj físico como en el ejemplo; simula desfase, saltos hacia atrás y un nodo con un reloj una hora adelantado.
- **Incertidumbre en lectura.** Cuando una lectura a la marca de tiempo `t` ve un valor marcado un poco por encima de `t` pero dentro del desfase máximo, no puedes saber si ocurrió antes de la lectura en tiempo real. CockroachDB reinicia esas lecturas a una marca de tiempo más alta.

## Usos conocidos

- CockroachDB usa marcas de tiempo HLC para las versiones de MVCC y el orden de las transacciones, con un desfase máximo de reloj configurado.
- YugabyteDB usa relojes lógicos híbridos para sus transacciones distribuidas y su MVCC.
- El cluster time de MongoDB, usado para las sesiones de consistencia causal desde la versión 3.6, es un reloj lógico híbrido descrito por Tyulenev y sus colegas.
- El catálogo de Joshi describe un reloj híbrido para versionar los valores en un almacén de clave-valor, construido sobre los relojes de Lamport.

## Patrones relacionados

- [Reloj de Lamport](../reloj-de-lamport/): el ancestro puramente lógico; HLC le agrega tiempo físico.
- [Espera acotada por reloj](../espera-acotada-por-reloj/): espera a que pase la incertidumbre del reloj para dar consistencia externa, a menudo encima de las marcas de tiempo HLC.
- [Valor versionado](../valor-versionado/): guarda los valores bajo versiones; las marcas de tiempo HLC son un formato de versión común.
- [Vector de versiones](../vector-de-versiones/): rastrea la historia por nodo para detectar la concurrencia, algo que HLC no puede hacer.
- [Reloj de generación](../reloj-de-generación/): ordena los periodos de liderazgo en lugar de los eventos individuales.
- [Lecturas en seguidores](../lecturas-en-seguidores/): atender lecturas desde los seguidores a una marca de tiempo HLC segura es una forma común de usar el reloj.
- [Registro replicado](../registro-replicado/): una fuente alternativa de orden total cuando un solo líder secuencia las escrituras.

## Referencias y lecturas adicionales

- Sandeep S. Kulkarni, Murat Demirbas, Deepak Madappa, Bharadwaj Avva y Marcelo Leone, «Logical Physical Clocks», Proceedings of the 18th International Conference on Principles of Distributed Systems (OPODIS), Springer, 2014. Versión extendida como informe técnico de la University at Buffalo: <https://cse.buffalo.edu/tech-reports/2014-04.pdf>
- Unmesh Joshi, *Patterns of Distributed Systems*, Addison-Wesley, 2023. Capítulo «Hybrid Clock». <https://www.informit.com/store/patterns-of-distributed-systems-9780138221980>
- Unmesh Joshi, «Hybrid Clock», martinfowler.com. <https://martinfowler.com/articles/patterns-of-distributed-systems/hybrid-clock.html>
- Leslie Lamport, «Time, Clocks, and the Ordering of Events in a Distributed System», *Communications of the ACM* 21(7), 1978. <https://lamport.azurewebsites.net/pubs/time-clocks.pdf>
- Spencer Kimball e Irfan Sharif, «Living without atomic clocks: Where CockroachDB and Spanner diverge», blog de Cockroach Labs. <https://www.cockroachlabs.com/blog/living-without-atomic-clocks/>
- James C. Corbett y colegas, «Spanner: Google's Globally-Distributed Database», OSDI, 2012. <https://research.google/pubs/spanner-googles-globally-distributed-database-2/>
- Misha Tyulenev y colegas, «Implementation of Cluster-wide Logical Clock and Causal Consistency in MongoDB», Proceedings of the ACM SIGMOD International Conference on Management of Data, 2019.
- Martin Kleppmann, *Designing Data-Intensive Applications*, O'Reilly Media, 2017, capítulo 8, «Unreliable Clocks». <https://dataintensive.net/>
- Wikipedia, «Clock synchronization». <https://en.wikipedia.org/wiki/Clock_synchronization>
