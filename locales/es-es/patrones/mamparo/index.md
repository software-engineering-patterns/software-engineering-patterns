---
title: Mamparo
slug: mamparo
category: resilience
kind: pattern
summary: Divide los recursos en pools aislados para que un fallo o una sobrecarga en una parte del sistema no pueda consumir los recursos que necesita cada una de las demás partes.
aliases:
  - Aislamiento de recursos
  - Compartimentación
  - Bulkhead
  - Resource isolation
  - Compartmentalization
tags:
  - fault-tolerance
  - isolation
  - concurrency
  - distributed-systems
related:
  - interruptor-automático
  - tiempo-de-espera
  - fragmentación-aleatoria
  - arquitectura-basada-en-celdas
  - descarte-de-carga
  - pool-de-hilos
  - estrangulamiento
  - alternativa-de-respaldo
---
# Mamparo

## Resumen

Un mamparo divide un recurso compartido (hilos, conexiones, espacios de concurrencia, instancias completas de servicio) en compartimentos separados, cada uno reservado para una dependencia, una carga de trabajo o un inquilino. Cuando un compartimento se inunda, los demás siguen funcionando. El nombre viene de los barcos, cuyos cascos están divididos por paredes herméticas para que una sola brecha no hunda la embarcación.

## También conocido como

Aislamiento de recursos (resource isolation), compartimentación (compartmentalization). A nivel de infraestructura, ideas relacionadas se conocen como «celdas» y «fragmentación aleatoria» (shuffle sharding).

## Intención

Contener el radio de impacto de una dependencia que falla o de una carga de trabajo que se porta mal dándole una parte fija y acotada de los recursos, para que el resto del sistema conserve la capacidad que necesita.

## Problema

Tu servicio de checkout gestiona tres tipos de llamadas salientes: cobrar a la tarjeta mediante un proveedor de pagos, reservar existencias en el servicio de inventario y obtener sugerencias de «también te podría gustar» de un servicio de recomendaciones. Las tres usan un cliente HTTP compartido con un pool de 100 conexiones, y el servicio se ejecuta en un solo bucle de eventos con una cantidad limitada de memoria.

Una noche, el servicio de recomendaciones se vuelve lento: las respuestas que normalmente tardan 40 milisegundos ahora tardan 4 segundos. Las recomendaciones están en cada página de checkout, así que en segundos casi las 100 conexiones están ocupadas por llamadas de recomendaciones que esperan sus respuestas de 4 segundos. Las llamadas de pagos e inventario hacen fila detrás de ellas esperando una conexión libre. La latencia del checkout sube por encima del tiempo de espera de la tienda, y los clientes no pueden pagar. Una funcionalidad cosmética tumbó los ingresos.

Los tiempos de espera ayudan, pero no resuelven esto. Incluso con un tiempo de espera de 1 segundo, con 200 solicitudes de recomendaciones por segundo, las llamadas de recomendaciones por sí solas necesitan unas 200 conexiones concurrentes ([ley de Little](https://en.wikipedia.org/wiki/Little%27s_law): la concurrencia es igual a la tasa de llegada por el tiempo en el sistema). El pool compartido es el único punto por el que una dependencia lenta deja sin recursos a todas las demás.

## Contexto y fuerzas

- **Los recursos son finitos y compartidos de forma predeterminada.** Los pools de hilos, los pools de conexiones, los descriptores de archivo, la memoria y la CPU normalmente son un solo pool grande.
- **Las dependencias tienen distinta importancia.** Perder las recomendaciones es una molestia; perder los pagos es un incidente.
- **La lentitud se propaga por los pools compartidos.** Una dependencia lenta retiene los recursos por más tiempo, así que toma una parte creciente de cualquier pool compartido.
- **Particionar desperdicia capacidad.** Los espacios reservados se quedan inactivos mientras un compartimento vecino está lleno.
- **Dimensionar es difícil.** Demasiado pequeño y un compartimento rechaza tráfico sano durante los picos normales; demasiado grande y ya no aísla nada.
- **Los inquilinos también son desiguales.** En un sistema multiinquilino, un cliente ruidoso puede dejar sin recursos al resto.

## Solución

Dale a cada dependencia, clase de carga de trabajo o inquilino su propio pool acotado de recursos, y rechaza o encola el trabajo que exceda ese pool en lugar de dejar que lo tome prestado de los demás.

Los mamparos existen en varios niveles:

- **Límites de concurrencia dentro del proceso**: un [semáforo](https://en.wikipedia.org/wiki/Semaphore_(programming)) por dependencia limita cuántas llamadas pueden estar en vuelo a la vez. Barato y adecuado para entornos de ejecución con bucle de eventos como Node.js.
- **Pools de hilos o de conexiones separados**: cada dependencia recibe su propio pool, así que un pool bloqueado no puede tomar hilos de otro. Común en la máquina virtual de Java (JVM).
- **Instancias o clústeres de servicio separados**: enruta el tráfico crítico (checkout) y el no crítico (informes) a despliegues distintos.
- **Celdas y fragmentos**: particiona pilas completas por cliente, para que una interrupción o una solicitud venenosa afecte solo a una partición.

Los participantes son:

- **Compartimento**: un pool de recursos acotado con una concurrencia máxima y una cola de espera acotada opcional.
- **Revisión de admisión**: decide si una llamada obtiene un espacio, espera uno o se rechaza.
- **Operación protegida**: la llamada que se ejecuta dentro del compartimento, idealmente con un [Tiempo de espera](../tiempo-de-espera/).
- **Gestor de rechazo**: lo que hace quien llama cuando el compartimento está lleno, a menudo una [Alternativa de respaldo](../alternativa-de-respaldo/).

## Estructura

```mermaid
flowchart LR
    R[Incoming checkout requests] --> P[Payments bulkhead<br/>max 40, queue 20]
    R --> I[Inventory bulkhead<br/>max 30, queue 10]
    R --> S[Recommendations bulkhead<br/>max 10, queue 0]
    P --> PP[Payment provider]
    I --> IS[Inventory service]
    S --> RS[Recommendation service]
    S -. full .-> F[Fallback: no suggestions]
```

Cada dependencia saliente está detrás de su propio compartimento. Cuando el servicio de recomendaciones se vuelve lento, sus 10 espacios se llenan y las llamadas siguientes de recomendaciones se rechazan de inmediato y reciben una alternativa. Los compartimentos de pagos e inventario quedan intactos, así que el checkout sigue funcionando a toda velocidad.

## Ejemplo

Este mamparo es un semáforo contador con una cola de espera acotada y un tiempo máximo de espera. Nunca deja que un compartimento tome más que su parte, y rechaza de inmediato cuando la cola está llena.

```typescript
export class BulkheadRejectedError extends Error {
  constructor(public readonly compartment: string, public readonly reason: "queue-full" | "wait-timeout") {
    super(`Bulkhead "${compartment}" rejected the call: ${reason}`);
    this.name = "BulkheadRejectedError";
  }
}

export interface BulkheadOptions {
  name: string;
  maxConcurrent: number;
  maxQueued: number;
  maxWaitMs: number;
}

interface Waiter {
  resolve: () => void;
  reject: (error: Error) => void;
  timer: ReturnType<typeof setTimeout>;
}

export class Bulkhead {
  private active = 0;
  private readonly queue: Waiter[] = [];

  constructor(private readonly options: BulkheadOptions) {}

  get stats() {
    return { name: this.options.name, active: this.active, queued: this.queue.length };
  }

  async execute<T>(operation: () => Promise<T>): Promise<T> {
    await this.acquire();
    try {
      return await operation();
    } finally {
      this.release();
    }
  }

  private acquire(): Promise<void> {
    if (this.active < this.options.maxConcurrent) {
      this.active++;
      return Promise.resolve();
    }
    if (this.queue.length >= this.options.maxQueued) {
      return Promise.reject(new BulkheadRejectedError(this.options.name, "queue-full"));
    }
    return new Promise<void>((resolve, reject) => {
      const waiter: Waiter = {
        resolve,
        reject,
        timer: setTimeout(() => {
          const index = this.queue.indexOf(waiter);
          if (index >= 0) this.queue.splice(index, 1);
          reject(new BulkheadRejectedError(this.options.name, "wait-timeout"));
        }, this.options.maxWaitMs),
      };
      this.queue.push(waiter);
    });
  }

  private release(): void {
    const next = this.queue.shift();
    if (next) {
      clearTimeout(next.timer);
      next.resolve(); // hand the slot straight to the next waiter; active stays the same
    } else {
      this.active--;
    }
  }
}
```

El servicio de checkout le da a cada dependencia su propio compartimento. Los pagos reciben el mayor espacio y se les permite esperar brevemente; las recomendaciones reciben un compartimento pequeño sin cola, porque una sugerencia faltante es mejor que una página lenta.

```typescript
interface CartLine { sku: string; quantity: number; priceCents: number }
interface Cart { id: string; customerId: string; lines: CartLine[] }

declare const paymentsClient: { charge(cartId: string, amountCents: number, signal: AbortSignal): Promise<string> };
declare const inventoryClient: { reserve(lines: CartLine[], signal: AbortSignal): Promise<void> };
declare const recommendationsClient: { forCart(cart: Cart, signal: AbortSignal): Promise<string[]> };

const bulkheads = {
  payments: new Bulkhead({ name: "payments", maxConcurrent: 40, maxQueued: 20, maxWaitMs: 250 }),
  inventory: new Bulkhead({ name: "inventory", maxConcurrent: 30, maxQueued: 10, maxWaitMs: 250 }),
  recommendations: new Bulkhead({ name: "recommendations", maxConcurrent: 10, maxQueued: 0, maxWaitMs: 0 }),
};

async function suggestionsFor(cart: Cart): Promise<string[]> {
  try {
    return await bulkheads.recommendations.execute(() =>
      recommendationsClient.forCart(cart, AbortSignal.timeout(300)),
    );
  } catch {
    return []; // non-critical: degrade silently
  }
}

export async function checkout(cart: Cart): Promise<{ chargeId: string; suggestions: string[] }> {
  const total = cart.lines.reduce((sum, line) => sum + line.quantity * line.priceCents, 0);

  const suggestionsPromise = suggestionsFor(cart);

  await bulkheads.inventory.execute(() => inventoryClient.reserve(cart.lines, AbortSignal.timeout(800)));
  const chargeId = await bulkheads.payments.execute(() =>
    paymentsClient.charge(cart.id, total, AbortSignal.timeout(2_000)),
  );

  return { chargeId, suggestions: await suggestionsPromise };
}
```

Ahora, cuando las recomendaciones se vuelven lentas a 4 segundos, como mucho 10 checkouts esperan por ellas, cada uno durante como mucho 300 milisegundos, y todo lo que pase de eso recibe una lista vacía al instante. El compartimento de pagos todavía tiene sus 40 espacios.

El límite de cada compartimento debería estar respaldado por capacidad real: el agente HTTP saliente para los pagos, por ejemplo, debería permitir al menos 40 sockets hacia ese host, o el mamparo admite llamadas que luego esperan en una cola compartida oculta.

## Cuándo usarlo

- Un servicio llama a varias dependencias de distinta importancia mediante pools compartidos.
- Se sabe que una dependencia es lenta o poco fiable, y quieres limitar el daño que puede hacer.
- Sistemas multiinquilino donde la ráfaga o la consulta patológica de un inquilino no debería dejar sin recursos a los demás.
- Mezclar tráfico sensible a la latencia (solicitudes de personas usuarias) con tráfico pesado (exportaciones por lotes, informes) en la misma infraestructura.
- Modelos de E/S bloqueante donde los hilos son el recurso escaso y una llamada colgada retiene un hilo.

## Cuándo no usarlo

- Un servicio con una dependencia y una carga de trabajo; no hay nada que aislar de ninguna otra cosa.
- Cuando la capacidad total es tan justa que particionarla deja cada compartimento demasiado pequeño para los picos normales. Agrega capacidad primero.
- Como reemplazo de los tiempos de espera. Un mamparo sin tiempos de espera con el tiempo se llena de llamadas colgadas y se queda lleno.
- Cuando el objetivo real es limitar la tasa de solicitudes de un cliente a lo largo del tiempo. Eso es [Limitación de tasa](../limitación-de-tasa/); un mamparo limita la concurrencia, no la tasa.
- Para un aislamiento de grano fino que no puedes observar. Diez compartimentos sin métricas son diez lugares donde el tráfico se rechaza sin que nadie lo sepa.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Contiene los fallos en un compartimento | La capacidad reservada se queda inactiva mientras los vecinos están saturados |
| Protege los caminos críticos de los no críticos | Cada compartimento necesita dimensionarse, supervisarse y revisarse |
| Hace explícito y medible el uso de recursos por dependencia | Rechazos durante los picos normales si se dimensiona demasiado justo |
| Funciona en todas las escalas, de los semáforos a las celdas | Los pools o los clústeres separados cuestan memoria y dinero |
| Se combina de forma natural con las alternativas para una degradación elegante | Agrega otra capa de colas que puede ocultar latencia |

La tensión central está entre el aislamiento y la utilización. Un solo pool compartido usa cada recurso con eficiencia, justo hasta que una dependencia se lo come todo. Los compartimentos estrictos le garantizan a cada parte su porción, a costa de capacidad que se queda sin usar cuando su dueño está tranquilo. La mayoría de los sistemas quedan en medio: compartimentos estrechos para las dependencias arriesgadas o no críticas, compartimentos generosos para los caminos críticos, y tamaños derivados de la concurrencia pico medida (tasa pico por latencia típica) más un margen.

## Notas de implementación

- **Dimensiona con la ley de Little.** Las solicitudes pico por segundo por la latencia del percentil 99, más un margen, dan un límite de concurrencia inicial. Revísalo cuando cambien el tráfico o la latencia.
- **Mantén las colas cortas o vacías.** Una cola de espera larga convierte el rechazo en latencia. Para las llamadas no críticas, rechaza de inmediato.
- **Semáforos contra pools de hilos.** Los mamparos de semáforo son baratos y funcionan en entornos de ejecución de un solo hilo, pero no pueden interrumpir una llamada atascada en código bloqueante. Los mamparos de pool de hilos (como en Hystrix y el `ThreadPoolBulkhead` de Resilience4j) pueden abandonar un hilo bloqueado, a costa de los cambios de contexto.
- **Alinéalo con el recurso real.** Un mamparo de 40 dentro del proceso encima de un agente HTTP con 10 sockets en realidad es un mamparo de 10. Configura ambos.
- **Expón métricas.** Publica los recuentos de activos, encolados y rechazados por compartimento, y alerta ante el rechazo sostenido.
- **Aísla también a nivel de infraestructura.** Los despliegues separados para las cargas de trabajo críticas y por lotes, las celdas por inquilino y la [Fragmentación aleatoria](../fragmentación-aleatoria/) aplican la misma idea a servidores completos.
- **Límites adaptativos.** Algunos sistemas ajustan de forma automática los límites de concurrencia a partir de la latencia observada (por ejemplo, usando algoritmos inspirados en el control de congestión de TCP), lo que reduce el dimensionamiento manual.

## Usos conocidos

- Netflix Hystrix aislaba cada dependencia en su propio pool de hilos o semáforo, y su documentación explica con detalle el razonamiento del mamparo.
- Resilience4j ofrece `SemaphoreBulkhead` y `ThreadPoolBulkhead`.
- Polly proporciona una estrategia de limitador de concurrencia para .NET.
- Las solicitudes y los límites de recursos de Kubernetes, y los pools de nodos separados, actúan como mamparos de infraestructura entre cargas de trabajo.
- Amazon Web Services publica guías sobre las arquitecturas basadas en celdas y la fragmentación aleatoria como técnicas de aislamiento para sus propios servicios.

## Patrones relacionados

- [Interruptor automático](../interruptor-automático/): detiene con el tiempo las llamadas a una dependencia que falla; el mamparo limita el uso concurrente en cualquier instante.
- [Tiempo de espera](../tiempo-de-espera/): acota cuánto tiempo retiene un espacio cada llamada, para que los compartimentos se vacíen.
- [Fragmentación aleatoria](../fragmentación-aleatoria/): asigna a los inquilinos subconjuntos solapados de workers para reducir aún más el radio de impacto.
- [Arquitectura basada en celdas](../arquitectura-basada-en-celdas/): mamparos a nivel de pilas completas e independientes.
- [Pool de hilos](../pool-de-hilos/): el mecanismo detrás de los mamparos de pool de hilos.
- [Descarte de carga](../descarte-de-carga/): rechaza el trabajo excedente para todo el servicio; un mamparo rechaza por compartimento.
- [Estrangulamiento](../estrangulamiento/): regula el consumo a lo largo del tiempo en lugar de particionarlo.
- [Alternativa de respaldo](../alternativa-de-respaldo/): la respuesta habitual cuando un compartimento está lleno.

## Referencias y lecturas adicionales

- Michael T. Nygard, *Release It! Design and Deploy Production-Ready Software*, 2.ª edición, Pragmatic Bookshelf, 2018. <https://pragprog.com/titles/mnee2/release-it-second-edition/>
- Microsoft, «Bulkhead pattern», Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/patterns/bulkhead>
- Microsoft, «Noisy Neighbor antipattern», Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/antipatterns/noisy-neighbor/noisy-neighbor>
- Netflix, wiki de Hystrix, «How it Works». <https://github.com/Netflix/Hystrix/wiki/How-it-Works>
- Documentación de Resilience4j, «Bulkhead». <https://resilience4j.readme.io/docs/bulkhead>
- Amazon Builders' Library, «Workload isolation using shuffle-sharding», Amazon Builders' Library. <https://aws.amazon.com/builders-library/workload-isolation-using-shuffle-sharding/>
- Betsy Beyer, Chris Jones, Jennifer Petoff y Niall Richard Murphy (editores), *Site Reliability Engineering*, O'Reilly, 2016, capítulo 22, «Addressing Cascading Failures». <https://sre.google/sre-book/addressing-cascading-failures/>
- Wikipedia, «Bulkhead (partition)». <https://en.wikipedia.org/wiki/Bulkhead_(partition)>
