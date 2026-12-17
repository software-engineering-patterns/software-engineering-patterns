---
title: Fragmentación aleatoria
slug: fragmentación-aleatoria
category: resilience
kind: pattern
summary: Dale a cada cliente su propia combinación pequeña de workers, elegida de forma pseudoaleatoria de un pool compartido, para que un problema causado por un cliente afecte solo a los pocos otros cuyas combinaciones se traslapan por completo con la suya.
aliases:
  - Fragmentos aleatorios
  - Shuffle Sharding
  - Shuffle Shards
tags:
  - fault-isolation
  - multi-tenancy
  - availability
  - cloud
related:
  - fragmentación
  - mamparo
  - arquitectura-basada-en-celdas
  - hashing-consistente
  - estrangulamiento
  - limitación-de-tasa
  - reintento
  - cuarentena
---
# Fragmentación aleatoria

## Resumen

La fragmentación aleatoria asigna a cada cliente (inquilino, dominio, cuenta) un pequeño subconjunto de los workers de una flota compartida, elegido para que distintos clientes reciban distintas combinaciones. Cuando un cliente envía tráfico que tumba o abruma a sus workers, solo pierden el servicio los clientes cuyo subconjunto se traslapa por completo con el del cliente problemático, y con suficientes workers esa es una fracción diminuta. Los clientes reintentan entre los workers de su propio subconjunto, así que el traslape parcial cuesta poco.

## También conocido como

Fragmentos aleatorios (shuffle shards). Ingenieros de Amazon Web Services describieron públicamente la técnica, en particular Colm MacCárthaigh, quien la usó en Amazon Route 53.

## Intención

Reducir el radio de impacto de una falla causada por un solo cliente en una flota multiinquilino muy por debajo de lo que puede lograr la fragmentación simple, sin darle a cada cliente hardware dedicado.

## Problema

Una plataforma de software como servicio ejecuta una API de recepción de pedidos para unos cuantos miles de comerciantes en una flota de ocho servidores idénticos detrás de un balanceador de carga. La integración de un comerciante empieza a enviar una solicitud masiva malformada que dispara un error del analizador y tumba al servidor que la reciba. El cliente reintenta, por supuesto. En un minuto la solicitud ya visitó todos los servidores, los ocho están en un ciclo de caídas y todos los comerciantes están fuera de servicio. La mala entrada de un cliente se volvió la interrupción de todos, porque en una flota totalmente compartida cada cliente comparte su destino con todos los demás.

El arreglo clásico es la [Fragmentación](../fragmentación/): dividir la flota en cuatro fragmentos de dos servidores cada uno y asignar cada comerciante a un fragmento. Ahora la solicitud venenosa tumba solo un fragmento, y el radio de impacto baja del 100 por ciento de los comerciantes al 25 por ciento. Eso es mejor, y sigue siendo una cuarta parte de tus clientes. Para bajarlo más necesitas fragmentos más numerosos y más pequeños, lo que significa menos redundancia por comerciante, o más servidores, lo que cuesta dinero. La fragmentación aleatoria logra un radio de impacto mucho más pequeño con los mismos ocho servidores.

## Contexto y fuerzas

- **La multitenencia es eficiente.** Compartir una flota entre muchos clientes mantiene alta la utilización y bajos los costos. La capacidad dedicada por cliente normalmente es inalcanzable.
- **Algunas fallas siguen al cliente.** Las solicitudes venenosas, el tráfico abusivo, un [ataque de denegación de servicio](https://en.wikipedia.org/wiki/Denial-of-service_attack) dirigido a un dominio o la consulta patológica de un inquilino: todos se mueven a donde vaya el tráfico de ese cliente, incluso al reintentar.
- **Los reintentos propagan el daño.** Un cliente que reintenta en otro servidor es algo bueno ante las fallas aleatorias y algo malo ante las específicas de un cliente.
- **La redundancia por cliente sigue importando.** Cada cliente necesita más de un worker para que las fallas ordinarias de un solo servidor no lo afecten.
- **El tamaño de la flota lo fija el costo.** Quieres un mejor aislamiento sin comprar más servidores.
- **El enrutamiento debe ser barato y consistente.** Cada enrutador, cliente o respuesta DNS debe coincidir en los workers de cada cliente sin una búsqueda en el camino crítico.

## Solución

En lugar de dividir la flota en unos cuantos fragmentos disjuntos, dale a cada cliente un *fragmento aleatorio*: una combinación de k workers elegida de los n de la flota. Distintos clientes reciben distintas combinaciones. Como el número de combinaciones posibles es el [coeficiente binomial](https://en.wikipedia.org/wiki/Binomial_coefficient) «n en k», incluso una flota pequeña produce muchos fragmentos distintos. Con n = 8 y k = 2, hay 28 combinaciones en lugar de cuatro fragmentos disjuntos.

Ahora vuelve a seguir la solicitud venenosa. Tumba a los dos workers del fragmento aleatorio del comerciante A. Otro comerciante pierde *todos* sus workers solo si su combinación es el mismo par, lo que con una asignación aleatoria pasa con una probabilidad de 1 en 28 (alrededor del 3.6 por ciento), frente al 25 por ciento con la fragmentación simple. Más o menos la mitad de los comerciantes comparten uno de los dos workers, pero todavía tienen un segundo worker sano, y un cliente que reintenta dentro de su fragmento sigue funcionando. La aritmética mejora rápido con la escala: Route 53 le asigna a cada zona alojada cuatro servidores de nombres de entre 2,048 servidores de nombres virtuales, lo que da más o menos 730 mil millones de combinaciones.

Los participantes son:

- **Pool de workers**: n workers intercambiables (servidores, colas, particiones, servidores de nombres).
- **Asignación de fragmentos**: una función determinista de la identidad del cliente a k workers, normalmente basada en hash para que cada enrutador calcule la misma respuesta sin coordinación, o una asignación guardada que garantiza un traslape máximo entre cualesquiera dos clientes.
- **Enrutador o cliente consciente de los fragmentos**: envía las solicitudes de cada cliente solo a sus k workers, y reintenta entre ellos.
- **Comportamiento del cliente tolerante a fallas**: ante una falla, prueba otro worker del mismo fragmento; nunca se desborda a workers fuera de él, o el aislamiento desaparece.

La fragmentación aleatoria difiere de sus parientes en lo que aísla. La [Fragmentación](../fragmentación/) particiona los *datos* para que cada elemento viva en un solo lugar; la fragmentación aleatoria trata de aislar el *destino de los clientes* sobre capacidad sin estado o replicada. Un [Mamparo](../mamparo/) divide los recursos en compartimentos fijos; la fragmentación aleatoria crea compartimentos traslapados, muchos más de los que permitirían los recursos físicos. La [Arquitectura basada en celdas](../arquitectura-basada-en-celdas/) construye copias completas y disjuntas de una pila; la fragmentación aleatoria a menudo se ejecuta *dentro* de una celda, o entre los hosts de una. El [Hashing consistente](../hashing-consistente/) coloca las claves con un movimiento mínimo cuando cambian los nodos; un pariente cercano suyo puede implementar una asignación de fragmentos aleatorios, como hace el ejemplo de abajo.

## Estructura

```mermaid
flowchart LR
    A[Merchant A] --> W1
    A --> W4
    B[Merchant B] --> W1
    B --> W6
    C[Merchant C] --> W3
    C --> W4
    D[Merchant D] --> W2
    D --> W7
    subgraph Pool[Worker pool, n = 8, k = 2]
        W1[w1]
        W2[w2]
        W3[w3]
        W4[w4]
        W5[w5]
        W6[w6]
        W7[w7]
        W8[w8]
    end
```

Si la solicitud venenosa del comerciante A mata a w1 y w4, el comerciante B todavía tiene a w6, el comerciante C todavía tiene a w3 y el comerciante D queda intacto. Solo un comerciante asignado exactamente a {w1, w4} quedaría totalmente fuera de servicio. El cliente de cada comerciante conoce sus propios dos workers y reintenta entre ellos.

## Ejemplo

La asignación usa [rendezvous hashing](https://en.wikipedia.org/wiki/Rendezvous_hashing): puntúa cada worker aplicando un hash a él junto con el ID del comerciante, y toma las k puntuaciones más altas. Cada enrutador calcula el mismo fragmento sin estado compartido, y cuando se agrega o se quita un worker, solo cambian los comerciantes cuyo conjunto de los k mejores lo incluía.

```typescript
import { createHash } from "node:crypto";

function score(customerId: string, workerId: string): bigint {
  return createHash("sha256").update(`${customerId}|${workerId}`).digest().readBigUInt64BE(0);
}

/** Deterministically picks shardSize workers for a customer (top-k rendezvous hashing). */
export function shuffleShard(customerId: string, workerIds: readonly string[], shardSize: number): string[] {
  if (shardSize < 1 || shardSize > workerIds.length) {
    throw new RangeError(`shard size ${shardSize} invalid for ${workerIds.length} workers`);
  }
  return workerIds
    .map((id) => ({ id, score: score(customerId, id) }))
    .sort((a, b) => (a.score === b.score ? 0 : a.score > b.score ? -1 : 1))
    .slice(0, shardSize)
    .map((entry) => entry.id);
}

function choose(n: number, k: number): number {
  let result = 1;
  for (let i = 1; i <= k; i++) result = (result * (n - k + i)) / i;
  return Math.round(result);
}

/** Odds that a random other customer shares all, or at least one, of a shard's workers. */
export function overlapOdds(workers: number, shardSize: number) {
  const shards = choose(workers, shardSize);
  return {
    distinctShards: shards,
    fullOverlap: 1 / shards,
    anyOverlap: 1 - choose(workers - shardSize, shardSize) / shards,
  };
}

console.log(overlapOdds(8, 2));   // { distinctShards: 28, fullOverlap: ~0.036, anyOverlap: ~0.46 }
console.log(overlapOdds(100, 5)); // 75,287,520 shards; full overlap about 1 in 75 million
```

El enrutador envía las solicitudes de cada comerciante solo a su fragmento. Empieza en un worker aleatorio dentro del fragmento para repartir la carga y, ante una falla, prueba el siguiente worker del mismo fragmento. Nunca escapa del fragmento, porque escapar es justo lo que permitió que una solicitud venenosa tumbara a toda la flota.

```typescript
export interface OrderBatch {
  merchantId: string;
  orders: { externalId: string; totalCents: number }[];
}

export interface IngestionWorker {
  readonly id: string;
  ingest(batch: OrderBatch, signal: AbortSignal): Promise<{ accepted: number }>;
}

export class ShardExhaustedError extends Error {
  constructor(merchantId: string, public readonly causes: unknown[]) {
    super(`all workers in the shard for merchant ${merchantId} failed`);
    this.name = "ShardExhaustedError";
  }
}

export class ShuffleShardRouter {
  private readonly workers: Map<string, IngestionWorker>;

  constructor(workers: IngestionWorker[], private readonly shardSize: number, private readonly timeoutMs = 2_000) {
    this.workers = new Map(workers.map((worker) => [worker.id, worker]));
  }

  shardFor(merchantId: string): string[] {
    return shuffleShard(merchantId, [...this.workers.keys()], this.shardSize);
  }

  async ingest(batch: OrderBatch): Promise<{ accepted: number; workerId: string }> {
    const shard = this.shardFor(batch.merchantId);
    const start = Math.floor(Math.random() * shard.length);
    const causes: unknown[] = [];

    for (let attempt = 0; attempt < shard.length; attempt++) {
      const workerId = shard[(start + attempt) % shard.length]!;
      const worker = this.workers.get(workerId)!;
      try {
        const result = await worker.ingest(batch, AbortSignal.timeout(this.timeoutMs));
        return { ...result, workerId };
      } catch (error) {
        causes.push(error); // try the next worker in this shard, never outside it
      }
    }
    throw new ShardExhaustedError(batch.merchantId, causes);
  }
}
```

El uso es ordinario. Fíjate en que el tamaño del fragmento es una decisión de producto: k = 2 tolera una falla ordinaria de un worker por comerciante; k = 3 tolera dos, a costa de que más comerciantes compartan cada worker.

```typescript
declare function connectWorker(id: string): IngestionWorker;

const fleet = ["w1", "w2", "w3", "w4", "w5", "w6", "w7", "w8"].map(connectWorker);
const router = new ShuffleShardRouter(fleet, 2);

console.log(router.shardFor("merchant-acme")); // for example [ 'w3', 'w7' ]

const receipt = await router.ingest({
  merchantId: "merchant-acme",
  orders: [{ externalId: "A-1001", totalCents: 4_599 }],
});
console.log(`accepted ${receipt.accepted} orders on ${receipt.workerId}`);
```

## Cuándo usarlo

- Una flota multiinquilino de workers intercambiables donde algunas fallas las dispara, y las sigue, un cliente específico: solicitudes venenosas, carga abusiva, ataques dirigidos.
- Ya fragmentas, y el radio de impacto de un fragmento sigue siendo demasiado grande.
- La capacidad dedicada por cliente es demasiado cara, pero quieres buena parte de su aislamiento.
- Los clientes o los enrutadores pueden volverse conscientes de los fragmentos y reintentar dentro de un conjunto fijo de workers (conjuntos de servidores de nombres DNS, bibliotecas cliente, una capa de enrutamiento).
- La flota es lo bastante grande para que n en k sea grande; el aislamiento mejora de forma dramática a medida que crece n.

## Cuándo no usarlo

- Las fallas no están correlacionadas con un cliente, como la interrupción de una base de datos compartida o un mal despliegue a todos los workers. La fragmentación aleatoria no hace nada por esas; usa la [Arquitectura basada en celdas](../arquitectura-basada-en-celdas/) y despliegues por etapas.
- Los workers tienen estado y los datos de cada cliente deben vivir en un solo lugar. Usa la [Fragmentación](../fragmentación/) ordinaria para los datos, y considera la fragmentación aleatoria solo para la capa sin estado del frente.
- La flota es diminuta (tres o cuatro workers). Hay muy pocas combinaciones para que importe.
- No puedes controlar el enrutamiento ni el comportamiento de reintento de los clientes, así que las solicitudes se desbordarán a cualquier worker de todos modos.
- Unos cuantos clientes son tan grandes que necesitan la mayor parte de la flota. Dales capacidad dedicada en su lugar.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| El radio de impacto de una falla disparada por un cliente baja de 1/fragmentos a más o menos 1/(n en k) | Cada cliente recibe solo k workers, lo que limita su rendimiento pico |
| Usa el mismo hardware que la fragmentación simple | El enrutamiento y los clientes deben ser conscientes de los fragmentos y reintentar correctamente |
| La asignación puede calcularse de forma determinista, sin un servicio de búsqueda | Los cambios en la flota mueven a algunos clientes entre workers; las cachés y las conexiones se reinician |
| El traslape parcial es sobrevivible con reintentos dentro del fragmento | La asignación aleatoria todavía puede darles a dos clientes fragmentos idénticos a menos que lo revises |
| Se combina bien con las celdas, el estrangulamiento y la cuarentena | Más difícil de explicar y de depurar que «el cliente X está en el fragmento 3» |

La tensión central está entre la capacidad por cliente y el aislamiento. Un k más grande le da a cada cliente más redundancia y más rendimiento, pero más clientes comparten cada worker. Un k más pequeño aísla mejor pero deja a cada cliente con menos workers. Elige k a partir de la redundancia que necesita cada cliente (normalmente de dos a cuatro), y luego haz crecer n para comprar aislamiento. La fragmentación aleatoria también contiene una falla en lugar de prevenirla, así que combínala con el [Estrangulamiento](../estrangulamiento/) o la [Limitación de tasa](../limitación-de-tasa/) por cliente para hacer más raro el evento que la dispara.

## Notas de implementación

- **Reintenta solo dentro del fragmento.** El error más común, por mucho, es un cliente o un balanceador de carga que recurre a «cualquier worker sano». Eso vuelve a unir el destino de todos los clientes.
- **Revisa que no haya fragmentos idénticos.** La asignación basada en hash puede, rara vez, darles a dos clientes grandes la misma combinación. La biblioteca de código abierto Infima de AWS incluye un fragmentador aleatorio con estado que evita repartir fragmentos que se traslapen demasiado con los ya asignados; también puedes guardar las asignaciones y rechazar una nueva que se traslape demasiado con los inquilinos grandes existentes.
- **Mantén estable la asignación.** El rendezvous hashing o el hashing consistente limitan la reasignación cuando cambia la flota. Una simple mezcla con semilla sobre una lista reasigna a todos cuando cambia la lista.
- **Combínala con la cuarentena.** Una vez que sabes qué cliente está disparando la falla, muévelo a un pool aislado ([Cuarentena](../cuarentena/)) o bloquea la solicitud venenosa, para que sus workers puedan recuperarse.
- **Fragmenta en cada capa.** El aislamiento es tan bueno como la capa menos fragmentada. Si cada cliente todavía comparte una cola o un pool de conexiones a la base de datos, ese es el radio de impacto.
- **Vigila los puntos calientes por worker.** Con un n pequeño, la asignación aleatoria puede poner a varios clientes pesados en un worker. Monitorea la carga por worker y ajusta las asignaciones de los valores atípicos.
- **Simula.** Antes del lanzamiento, calcula las estadísticas de traslape sobre tu lista real de clientes, y prueba inyectando una solicitud venenosa de un cliente y midiendo cuántos otros pierden el servicio.

## Usos conocidos

- Amazon Route 53 le asigna a cada zona alojada un conjunto de cuatro servidores de nombres tomados de un pool grande, para que un ataque de denegación de servicio contra un dominio no tumbe el DNS de otros dominios.
- AWS describe la fragmentación aleatoria como una técnica de aislamiento de cargas de trabajo en varios servicios en la Amazon Builders' Library.
- La biblioteca de código abierto Infima de AWS Labs (Java) proporciona fragmentadores aleatorios simples y con estado, y utilidades para la fragmentación consciente de las zonas.
- Grafana Mimir y Grafana Loki admiten la fragmentación aleatoria de inquilinos entre ingesters y otros componentes para aislar a los inquilinos ruidosos.

## Patrones relacionados

- [Fragmentación](../fragmentación/): particiona los datos en fragmentos disjuntos; la fragmentación aleatoria le da a cada cliente una combinación traslapada de workers.
- [Mamparo](../mamparo/): compartimentos fijos de recursos; los fragmentos aleatorios son muchos compartimentos traslapados.
- [Arquitectura basada en celdas](../arquitectura-basada-en-celdas/): aísla pilas completas; la fragmentación aleatoria a menudo opera dentro de una celda.
- [Hashing consistente](../hashing-consistente/): una forma de calcular asignaciones estables cuando cambia el conjunto de workers.
- [Estrangulamiento](../estrangulamiento/) y [Limitación de tasa](../limitación-de-tasa/): reducen la probabilidad de que un cliente sobrecargue su fragmento.
- [Reintento](../reintento/): debe acotarse al fragmento para que el aislamiento se mantenga.
- [Cuarentena](../cuarentena/): saca del pool compartido a un infractor identificado.

## Referencias y lecturas adicionales

- Colm MacCárthaigh, «Workload isolation using shuffle-sharding», Amazon Builders' Library. <https://aws.amazon.com/builders-library/workload-isolation-using-shuffle-sharding/>
- Colm MacCárthaigh, «Shuffle Sharding: Massive and Magical Fault Isolation», AWS Architecture Blog, 2014. <https://aws.amazon.com/blogs/architecture/shuffle-sharding-massive-and-magical-fault-isolation/>
- AWS Labs, biblioteca Route 53 Infima. <https://github.com/awslabs/route53-infima>
- Amazon Web Services, whitepaper *AWS Fault Isolation Boundaries*.
- David G. Thaler y Chinya V. Ravishankar, «Using name-based mappings to increase hit rates», *IEEE/ACM Transactions on Networking*, 1998. La descripción original del rendezvous hashing.
- Wikipedia, «Rendezvous hashing». <https://en.wikipedia.org/wiki/Rendezvous_hashing>
- Microsoft, «Sharding pattern», Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/patterns/sharding>
