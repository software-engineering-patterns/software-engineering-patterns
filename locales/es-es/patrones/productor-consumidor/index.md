---
title: Productor-consumidor
slug: productor-consumidor
category: concurrency
kind: pattern
summary: Desacopla el código que crea el trabajo del código que lo procesa con un búfer acotado, para que cada lado se ejecute a su propio ritmo y el lado rápido espere cuando el búfer esté lleno o vacío.
aliases:
  - Búfer acotado
  - Cola productor-consumidor
  - Producer-Consumer
  - Bounded Buffer
  - Producer-Consumer Queue
tags:
  - concurrency
  - queues
  - backpressure
  - throughput
related:
  - suspensión-con-guarda
  - contrapresión
  - consumidores-en-competencia
  - nivelación-de-carga-basada-en-colas
  - pool-de-hilos
  - tuberías-y-filtros
  - búfer-circular
  - procesos-secuenciales-comunicantes
---
# Productor-consumidor

## Resumen

Productor-consumidor pone un búfer entre las actividades que crean elementos de trabajo y las actividades que los procesan. Los productores agregan elementos al búfer; los consumidores los sacan. Un búfer *acotado* hace que los productores esperen cuando está lleno y que los consumidores esperen cuando está vacío, así que los dos lados se ejecutan de forma concurrente, a velocidades distintas, sin que ninguno abrume al otro ni gire en vacío. Es uno de los patrones más antiguos de la programación concurrente y todavía es la columna vertebral de los pools de hilos, los pipelines de registros y las importaciones de datos.

## También conocido como

Búfer acotado (Bounded Buffer), cola productor-consumidor (Producer-Consumer Queue). Edsger Dijkstra lo usó en los años sesenta para motivar los [semáforos](https://en.wikipedia.org/wiki/Semaphore_(programming)), y la versión de libro de texto es el [problema del productor-consumidor](https://en.wikipedia.org/wiki/Producer%E2%80%93consumer_problem).

## Intención

Separar la producción del trabajo de su consumo para que cada uno pueda avanzar de forma concurrente y a su propio ritmo, con un búfer acotado que suaviza las ráfagas cortas y aplica contrapresión cuando un lado se queda atrás.

## Problema

Cada noche tu servicio de pedidos importa los pedidos del día anterior de un socio de marketplace. La API del socio devuelve los pedidos en páginas de 200. Cada pedido debe validarse, mapearse a tu modelo de dominio y escribirse en tu base de datos, lo que toma unos 15 milisegundos por pedido.

La primera implementación es un bucle simple: obtener una página, escribir sus 200 pedidos uno por uno, obtener la siguiente página. La red está inactiva mientras la base de datos trabaja, y la base de datos está inactiva mientras la red trabaja. Una importación de 400 000 pedidos tarda casi dos horas.

La segunda implementación obtiene cada página tan rápido como puede y dispara una escritura a la base de datos por cada pedido sin esperar. La importación es rápida durante un minuto, luego la memoria sube a varios gigabytes de escrituras pendientes, el pool de conexiones de la base de datos se agota y el proceso muere con un error de memoria insuficiente a la mitad, dejando un día importado a medias.

Necesitas que la obtención y la escritura se solapen, que varias escrituras se ejecuten en paralelo y algún límite superior sobre cuánto puede adelantarse quien obtiene a quienes escriben.

## Contexto y fuerzas

- **La producción y el consumo corren a ritmos distintos**, y los ritmos varían con el tiempo: una página lenta, un checkpoint de la base de datos, una ráfaga de pedidos grandes.
- **Traslapar ambos sube el rendimiento**, porque ningún lado tiene que estar inactivo mientras el otro trabaja.
- **El almacenamiento en búfer sin límite es una fuga de memoria esperando un día lento.** Si los productores superan a los consumidores el tiempo suficiente, una cola sin límite crece hasta que el proceso muere.
- **Los consumidores pueden necesitar escalar de forma independiente**: un productor, muchos consumidores, o al revés.
- **El apagado debe ser ordenado.** Los consumidores necesitan saber cuándo ya no vendrán más elementos, y un error en cualquier lado debe detener al otro.
- **El orden puede o no importar.** Varios consumidores procesan los elementos fuera de orden entre sí.

## Solución

Introduce un búfer compartido con una capacidad fija y dos operaciones bloqueantes:

- **put(item)**: si el búfer tiene espacio, agrega el elemento; si está lleno, suspende al productor hasta que un consumidor saque algo.
- **take()**: si el búfer tiene elementos, saca uno; si está vacío, suspende al consumidor hasta que un productor agregue algo, o hasta que el búfer se cierre y se vacíe.

Ambas operaciones son instancias de la [Suspensión con guarda](../suspensión-con-guarda/): «no lleno» protege a `put`, «no vacío» protege a `take`. Agrega una operación de **cierre** para que los productores puedan señalar el fin del flujo; los consumidores terminan lo que está en el búfer y luego se detienen.

Los participantes son:

- **Productores**: crean elementos de trabajo y los meten con `put`. No saben nada de quién consume.
- **Búfer acotado**: la cola, su capacidad y la lógica de espera. A menudo se implementa como un [búfer circular](https://en.wikipedia.org/wiki/Circular_buffer).
- **Consumidores**: sacan elementos con `take` y los procesan. No saben nada de quién produjo.
- **Coordinador**: arranca ambos lados, cierra el búfer cuando termina la producción y propaga los fallos.

La capacidad es la perilla de ajuste clave. Decide cuántas ráfagas puede absorber el búfer y cuánta memoria puede retener, y es el mecanismo por el cual un consumidor lento frena a un productor rápido: la [Contrapresión](../contrapresión/) en su forma más simple.

## Estructura

```mermaid
flowchart LR
    P[Producer: fetch partner pages] -->|put, waits when full| B[(Bounded buffer, capacity 500)]
    B -->|take, waits when empty| C1[Consumer 1: write order]
    B -->|take, waits when empty| C2[Consumer 2: write order]
    B -->|take, waits when empty| C3[Consumer 3: write order]
    B -->|take, waits when empty| C4[Consumer 4: write order]
    P -.->|close when done| B
```

El productor obtiene páginas y mete pedidos en el búfer hasta que tiene 500; entonces `put` suspende al productor hasta que los consumidores lo alcanzan. Cuatro consumidores sacan pedidos de forma concurrente y los escriben en la base de datos. Cuando el productor termina, cierra el búfer. Los consumidores vacían lo que queda, luego ven el fin del flujo y salen. En ningún momento hay más de 500 pedidos esperando en memoria, sin importar lo lenta que se ponga la base de datos.

## Ejemplo

Este canal acotado es todo el patrón en unas 60 líneas. Entrega los elementos directamente a un consumidor que espera cuando lo hay, almacena hasta su capacidad y suspende a los productores más allá de eso.

```typescript
export class ChannelClosedError extends Error {
  constructor(message = "channel is closed") {
    super(message);
    this.name = "ChannelClosedError";
  }
}

type PendingPut<T> = { item: T; resolve: () => void; reject: (error: Error) => void };

export class BoundedChannel<T> implements AsyncIterable<T> {
  private readonly buffer: T[] = [];
  private readonly takers: Array<(result: IteratorResult<T, undefined>) => void> = [];
  private readonly putters: PendingPut<T>[] = [];
  private closeReason: Error | undefined;
  private closed = false;

  constructor(private readonly capacity: number) {
    if (!Number.isInteger(capacity) || capacity < 1) throw new RangeError("capacity must be >= 1");
  }

  put(item: T): Promise<void> {
    if (this.closed) return Promise.reject(this.closeReason ?? new ChannelClosedError());
    const taker = this.takers.shift();
    if (taker) {
      taker({ value: item, done: false }); // hand off directly to a waiting consumer
      return Promise.resolve();
    }
    if (this.buffer.length < this.capacity) {
      this.buffer.push(item);
      return Promise.resolve();
    }
    return new Promise((resolve, reject) => this.putters.push({ item, resolve, reject }));
  }

  take(): Promise<IteratorResult<T, undefined>> {
    if (this.buffer.length > 0) {
      const value = this.buffer.shift()!;
      const putter = this.putters.shift(); // room freed: admit one waiting producer
      if (putter) {
        this.buffer.push(putter.item);
        putter.resolve();
      }
      return Promise.resolve({ value, done: false });
    }
    if (this.closed) return Promise.resolve({ value: undefined, done: true });
    return new Promise((resolve) => this.takers.push(resolve));
  }

  /** No more puts. Consumers drain the buffer, then finish. A reason marks an abnormal stop. */
  close(reason?: Error): void {
    if (this.closed) return;
    this.closed = true;
    this.closeReason = reason;
    for (const putter of this.putters.splice(0)) putter.reject(reason ?? new ChannelClosedError());
    for (const taker of this.takers.splice(0)) taker({ value: undefined, done: true });
  }

  async *[Symbol.asyncIterator](): AsyncIterator<T> {
    for (;;) {
      const result = await this.take();
      if (result.done) return;
      yield result.value;
    }
  }
}
```

La importación nocturna conecta un productor con cuatro consumidores. Si un consumidor falla, cierra el canal con su error, lo que detiene al productor en su siguiente `put` y saca a la luz la causa real.

```typescript
interface PartnerOrder { externalId: string; placedAt: string; lines: { sku: string; qty: number }[] }
interface PartnerApi { pages(since: Date): AsyncIterable<{ orders: PartnerOrder[] }> }
interface OrderRepository { upsertFromPartner(order: PartnerOrder): Promise<void> }

export async function importPartnerOrders(
  partner: PartnerApi,
  orders: OrderRepository,
  since: Date,
  { consumers = 4, bufferSize = 500 } = {},
): Promise<{ imported: number }> {
  const channel = new BoundedChannel<PartnerOrder>(bufferSize);

  const produce = async (): Promise<void> => {
    try {
      for await (const page of partner.pages(since)) {
        for (const order of page.orders) await channel.put(order); // waits when the buffer is full
      }
      channel.close();
    } catch (error) {
      channel.close(error as Error);
      throw error;
    }
  };

  const consume = async (): Promise<number> => {
    let count = 0;
    try {
      for await (const order of channel) {
        await orders.upsertFromPartner(order); // idempotent on externalId, so a rerun is safe
        count++;
      }
    } catch (error) {
      channel.close(error as Error);
      throw error;
    }
    return count;
  };

  const [, ...counts] = await Promise.all([
    produce(),
    ...Array.from({ length: consumers }, () => consume()),
  ]);
  return { imported: counts.reduce((sum, n) => sum + n, 0) };
}

const result = await importPartnerOrders(partnerClient, orderRepository, startOfYesterday());
console.info(`imported ${result.imported} partner orders`);

declare const partnerClient: PartnerApi;
declare const orderRepository: OrderRepository;
declare function startOfYesterday(): Date;
```

Con cuatro consumidores el trabajo de la base de datos corre a cuatro de ancho, la obtención se solapa con la escritura y la memoria se mantiene plana en unos 500 pedidos en búfer. La misma importación que tardaba dos horas ahora termina en una media hora, limitada por la base de datos y no por el tiempo inactivo.

## Cuándo usarlo

- Dos etapas de trabajo se ejecutan a velocidades distintas o variables, y quieres que se solapen.
- Un lado debe escalarse de forma independiente: un lector que alimenta a muchos escritores, o muchos manejadores de solicitudes que alimentan a un escritor de registros.
- Necesitas un límite duro sobre el trabajo en curso para proteger la memoria o un recurso posterior.
- Quieres suavizar las ráfagas: un pico corto de producción debería absorberse en lugar de descartarse o rechazarse.
- El productor no debería saber ni preocuparse de cómo, ni por cuántos workers, se procesan los elementos.

## Cuándo no usarlo

- El productor y el consumidor siempre van al mismo ritmo y el trabajo es diminuto. Una llamada directa a función es más simple y más rápida.
- Los elementos deben procesarse estrictamente en orden y el trabajo no puede particionarse. Varios consumidores rompen el orden; un solo consumidor puede no darte ninguna ganancia sobre un bucle. (Consulta [Cola de actualización singular](../cola-de-actualización-singular/) para la variante de un solo consumidor que se usa en las actualizaciones de estado ordenadas.)
- Los productores y los consumidores viven en procesos o servicios distintos. Usa un broker de mensajes con [Consumidores en competencia](../consumidores-en-competencia/) y [Nivelación de carga basada en colas](../nivelación-de-carga-basada-en-colas/); un búfer en memoria lo pierde todo en una caída.
- El trabajo debe sobrevivir a los reinicios. Los búferes en memoria no son durables; usa una cola persistente o la [Bandeja de salida transaccional](../bandeja-de-salida-transaccional/).
- El productor nunca debe esperar, por ejemplo, en un camino de solicitudes crítico para la latencia. Entonces un búfer lleno debe desechar, rechazar o descartar en lugar de bloquear; decide esa política de forma explícita.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Traslapa la producción y el consumo, lo que sube el rendimiento | Agrega un componente, una capacidad que ajustar y lógica de apagado |
| La capacidad acotada limita la memoria y aplica contrapresión | Un búfer lleno bloquea a los productores, lo que puede sorprender a quienes llaman río arriba |
| Los productores y los consumidores escalan y evolucionan de forma independiente | Varios consumidores pierden el orden entre los elementos |
| Absorbe las ráfagas cortas sin descartar trabajo | Los elementos en el búfer se pierden en una caída |
| Simple, bien entendido y disponible en cada biblioteca estándar | La propagación de errores entre los dos lados necesita un diseño deliberado |

La tensión central es el tamaño del búfer. Un búfer pequeño mantiene baja la memoria y predecible la latencia, pero acopla fuertemente los dos lados, así que cualquier tropiezo en un lado detiene al otro. Un búfer grande los desacopla y absorbe ráfagas largas, pero esconde a un consumidor que es permanentemente demasiado lento hasta que el búfer se llena, y aumenta la cantidad de trabajo perdido en una caída y el tiempo que los elementos se quedan esperando. La [ley de Little](https://en.wikipedia.org/wiki/Little%27s_law) ayuda: el número promedio de elementos en el búfer es igual a la tasa de llegada por la espera promedio, así que elige la capacidad a partir de la ráfaga que quieres absorber, y trata un búfer que siempre está lleno como señal de que necesitas más consumidores, no más búfer.

## Notas de implementación

- **Acota siempre el búfer.** «Sin límite» es el error de producción más común en este patrón. `LinkedBlockingQueue` de Java no tiene límite por defecto; pásale una capacidad.
- **Decide la política del búfer lleno.** Bloquear al productor (como aquí), descartar el más nuevo, descartar el más antiguo o rechazar con un error. Los pipelines de registros a menudo descartan; las importaciones financieras bloquean.
- **Señala el fin de forma explícita.** Cerrar el canal, o meter un centinela «píldora venenosa» por cada consumidor, les dice a los consumidores que salgan. Sin eso esperan para siempre.
- **Propaga los fallos en ambos sentidos.** Un consumidor que falla debe detener al productor, y un productor que falla debe detener a los consumidores. El ejemplo cierra el canal con el error para que cada lado vea la misma causa.
- **Haz idempotentes a los consumidores.** Si vuelves a ejecutar una importación fallida, los elementos procesados antes del fallo llegarán de nuevo; el [Receptor idempotente](../receptor-idempotente/) vuelve eso inofensivo.
- **Vigila la profundidad de la cola.** Exporta como métricas el tamaño del búfer y el tiempo de espera del productor; un búfer clavado en su capacidad significa que los consumidores son el cuello de botella.
- **Usa la versión de la biblioteca cuando tengas hilos.** `BlockingQueue` de Java, `System.Threading.Channels` de .NET, los canales con búfer de Go y `queue.Queue` de Python implementan todos este patrón correctamente.

## Usos conocidos

- Las implementaciones de `java.util.concurrent.BlockingQueue` de Java (`ArrayBlockingQueue`, `LinkedBlockingQueue`) y los ejecutores construidos sobre ellas.
- `System.Threading.Channels` de .NET, con canales acotados y políticas configurables para el modo lleno.
- Los canales con búfer de Go, que hacen de productor-consumidor una primitiva del lenguaje en la tradición de los [Procesos secuenciales comunicantes](../procesos-secuenciales-comunicantes/).
- `queue.Queue` de Python con `maxsize`.
- El LMAX Disruptor, un [Búfer circular](../búfer-circular/) de alto rendimiento que reemplaza una cola entre productores y consumidores.
- Los appenders asíncronos de las bibliotecas de registro, que almacenan en búfer los eventos de registro para un hilo escritor en segundo plano.

## Patrones relacionados

- [Suspensión con guarda](../suspensión-con-guarda/): el mecanismo de espera detrás de `put` y de `take`.
- [Contrapresión](../contrapresión/): el principio general; un búfer acotado es su forma más simple dentro del proceso.
- [Pool de hilos](../pool-de-hilos/): una cola productor-consumidor de tareas con un conjunto fijo de workers consumidores.
- [Consumidores en competencia](../consumidores-en-competencia/): la misma forma entre procesos, usando un broker de mensajes.
- [Nivelación de carga basada en colas](../nivelación-de-carga-basada-en-colas/): una cola durable que protege a un servicio de los picos de carga.
- [Tuberías y filtros](../tuberías-y-filtros/): encadena varias etapas de productor-consumidor en un pipeline.
- [Búfer circular](../búfer-circular/): una implementación de búfer de tamaño fijo, a menudo sin candados.
- [Procesos secuenciales comunicantes](../procesos-secuenciales-comunicantes/): modela la concurrencia por completo como procesos que se comunican por canales.

## Referencias y lecturas adicionales

- Edsger W. Dijkstra, «Cooperating Sequential Processes», EWD 123, 1965. <https://www.cs.utexas.edu/~EWD/transcriptions/EWD01xx/EWD123.html>
- Brian Goetz, Tim Peierls, Joshua Bloch, Joseph Bowbeer, David Holmes y Doug Lea, *Java Concurrency in Practice*, Addison-Wesley, 2006, capítulo 5, «Building Blocks», sobre las colas bloqueantes y el patrón productor-consumidor. <https://jcip.net/>
- Doug Lea, *Concurrent Programming in Java: Design Principles and Patterns*, 2.ª edición, Addison-Wesley, 1999.
- Oracle, «BlockingQueue», documentación de la API de Java SE 21. <https://docs.oracle.com/en/java/javase/21/docs/api/java.base/java/util/concurrent/BlockingQueue.html>
- Microsoft, «System.Threading.Channels library», documentación de .NET. <https://learn.microsoft.com/en-us/dotnet/core/extensions/channels>
- Documentación de Python, «queue: A synchronized queue class». <https://docs.python.org/3/library/queue.html>
- Wikipedia, «Producer-consumer problem». <https://en.wikipedia.org/wiki/Producer%E2%80%93consumer_problem>
