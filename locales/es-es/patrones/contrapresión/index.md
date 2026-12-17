---
title: Contrapresión
slug: contrapresión
category: resilience
kind: pattern
summary: Permite que un consumidor lento empuje de vuelta a un productor rápido mediante búferes acotados y señales de demanda, para que el productor baje la velocidad en lugar de abrumarlo.
aliases:
  - Presión de retorno
  - Control de flujo
  - Backpressure
  - Back Pressure
  - Flow Control
tags:
  - flow-control
  - streaming
  - reactive
  - overload
related:
  - descarte-de-carga
  - estrangulamiento
  - limitación-de-tasa
  - nivelación-de-carga-basada-en-colas
  - productor-consumidor
  - sistemas-reactivos
  - procesamiento-de-flujos
---
# Contrapresión

## Resumen

La contrapresión es una señal de retroalimentación que viaja río arriba de un consumidor a un productor y dice «baja la velocidad, no puedo seguirte el paso». Cada búfer entre ellos está acotado, y cuando un búfer se llena, el productor espera (o se le dice que pida menos) en lugar de apilar más trabajo. Entonces el sistema corre a la velocidad de su etapa más lenta, sin quedarse sin memoria y sin descartar datos en silencio.

## También conocido como

Presión de retorno (back pressure), [control de flujo](https://en.wikipedia.org/wiki/Flow_control_(data)) (flow control), señalización de demanda. *Release It!* de Nygard lo llama Create Back Pressure.

## Intención

Mantener estable un pipeline cuando un productor puede generar trabajo más rápido de lo que un consumidor puede procesarlo, acotando cada cola y propagando los límites del consumidor de vuelta al productor.

## Problema

Un servicio de inventario importa el feed nocturno de productos de un proveedor: un archivo de 4 gigabytes con unos 12 millones de líneas. La primera versión lee el archivo tan rápido como lo permite el disco y llama a `saveProduct` por cada línea sin esperar. La lectura corre a unas 200 000 líneas por segundo. La base de datos acepta unos 3000 upserts por segundo.

En segundos hay millones de promesas pendientes, cada una con un objeto de producto analizado y una solicitud a la base de datos esperando una conexión. La memoria pasa de 6 gigabytes y el sistema operativo mata el proceso. El reintento empieza desde el principio y falla de la misma forma.

La primera solución habitual, «añade una cola más grande en medio», solo mueve el problema. Una cola sin límite entre un productor rápido y un consumidor lento siempre crece hasta que algo se rompe, porque la brecha entre las dos tasas nunca se cierra. El mismo fallo aparece en servicios que leen de un broker de mensajes más rápido de lo que pueden escribir en una base de datos, en servidores WebSocket que almacenan mensajes en búfer para clientes móviles lentos y en microservicios que reparten solicitudes a un vecino más lento.

## Contexto y fuerzas

- **Las tasas difieren y fluctúan.** Los productores y los consumidores rara vez corren a la misma velocidad, y la velocidad del consumidor cambia con la carga de sus propias dependencias.
- **La memoria es finita.** Cada elemento en el búfer cuesta memoria; un búfer sin límite es una fuga de memoria lenta bajo una sobrecarga sostenida.
- **Los búferes ocultan problemas.** Un búfer grande absorbe bien las ráfagas, y luego añade una latencia enorme, un problema que el mundo de las redes llama [bufferbloat](https://en.wikipedia.org/wiki/Bufferbloat).
- **Algunos productores pueden esperar, otros no.** Un lector de archivos puede pausarse indefinidamente; un sensor que emite telemetría o una persona usuaria que hace clic en un botón no pueden.
- **Las señales deben cruzar fronteras.** Dentro de un proceso, esperar una promesa basta. A través de una red, la señal de bajar la velocidad tiene que ser parte del protocolo.
- **El rendimiento sigue importando.** Hacer más lento al productor de forma demasiado agresiva deja inactivo al consumidor.

## Solución

Reemplaza cada traspaso sin límite por uno acotado, y haz que la frontera se comunique. Hay dos estilos principales:

- **Envío bloqueante o con espera.** El productor envía a un búfer acotado. Cuando el búfer está lleno, el envío no termina hasta que se libera espacio. En código asíncrono, `await channel.send(item)` simplemente tarda más. El productor baja la velocidad sin ningún protocolo explícito.
- **Basado en extracción o en demanda.** El consumidor le dice al productor para cuántos elementos está listo («envíame 64»), y el productor nunca puede enviar más que la demanda pendiente. Este es el modelo de [Reactive Streams](https://en.wikipedia.org/wiki/Reactive_Streams), donde un suscriptor llama a `request(n)`, y de las ventanas basadas en créditos de TCP y HTTP/2.

Los participantes son:

- **Productor**: genera trabajo y respeta la señal esperando o enviando solo lo que se pidió.
- **Búfer acotado**: contiene un número limitado de elementos para suavizar las ráfagas cortas.
- **Consumidor**: procesa los elementos a su ritmo natural y señala su capacidad, de forma implícita vaciando el búfer o de forma explícita mediante la demanda.
- **Política de desbordamiento**: lo que pasa cuando un productor no puede bajar la velocidad. Las opciones son descartar (los más nuevos o los más antiguos), muestrear, agregar o fallar. Elegirla de forma explícita es parte del patrón.

La contrapresión difiere de sus vecinos en dónde vive la decisión y qué le pasa al trabajo. En el [Descarte de carga](../descarte-de-carga/), un servidor sobrecargado descarta solicitudes; con la contrapresión, el trabajo se conserva y el productor se hace más lento. La [Limitación de tasa](../limitación-de-tasa/) y el [Estrangulamiento](../estrangulamiento/) imponen un presupuesto fijo elegido de antemano; la contrapresión sigue la capacidad real y cambiante del consumidor. La [Nivelación de carga basada en colas](../nivelación-de-carga-basada-en-colas/) absorbe las ráfagas en una cola durable, y funciona bien solo cuando esa cola la vacían consumidores que extraen a su propio ritmo, que es la contrapresión aplicada del lado del consumidor.

## Estructura

```mermaid
sequenceDiagram
    participant P as Producer
    participant B as Bounded buffer (capacity 3)
    participant C as Consumer
    P->>B: send(item 1..3)
    Note over B: buffer full
    P->>B: send(item 4)
    Note over P: send awaits
    C->>B: take()
    B-->>C: item 1
    B-->>P: send(item 4) completes
    C->>B: request more when ready
```

El productor llena el búfer hasta que está lleno. Su siguiente envío no termina. Solo cuando el consumidor toma un elemento se abre espacio y termina el envío que estaba esperando. La velocidad del productor ahora está gobernada por la velocidad del consumidor, con el búfer absorbiendo las ráfagas cortas entre medio.

## Ejemplo

El canal de abajo es un pequeño búfer acotado para TypeScript asíncrono. `send` se resuelve solo cuando hay espacio, y `take` se resuelve solo cuando hay un elemento. Cerrar el canal permite que los consumidores terminen limpiamente.

```typescript
export class ChannelClosedError extends Error {
  constructor() {
    super("Channel is closed");
    this.name = "ChannelClosedError";
  }
}

export class BoundedChannel<T> {
  private readonly items: T[] = [];
  private readonly waitingSenders: Array<() => void> = [];
  private readonly waitingTakers: Array<(result: IteratorResult<T>) => void> = [];
  private closed = false;

  constructor(private readonly capacity: number) {
    if (capacity < 1) throw new RangeError("capacity must be at least 1");
  }

  get size(): number {
    return this.items.length;
  }

  async send(item: T): Promise<void> {
    while (this.items.length >= this.capacity && !this.closed) {
      await new Promise<void>((resolve) => this.waitingSenders.push(resolve));
    }
    if (this.closed) throw new ChannelClosedError();

    const taker = this.waitingTakers.shift();
    if (taker) taker({ value: item, done: false });
    else this.items.push(item);
  }

  take(): Promise<IteratorResult<T>> {
    const item = this.items.shift();
    if (item !== undefined) {
      this.waitingSenders.shift()?.(); // one slot freed, wake one sender
      return Promise.resolve({ value: item, done: false });
    }
    if (this.closed) return Promise.resolve({ value: undefined, done: true });
    return new Promise((resolve) => this.waitingTakers.push(resolve));
  }

  close(): void {
    this.closed = true;
    for (const wake of this.waitingSenders.splice(0)) wake();
    for (const taker of this.waitingTakers.splice(0)) taker({ value: undefined, done: true });
  }

  async *[Symbol.asyncIterator](): AsyncGenerator<T> {
    while (true) {
      const result = await this.take();
      if (result.done) return;
      yield result.value;
    }
  }
}
```

Ahora la importación de productos del problema. El lector del archivo es el productor; un número fijo de escritores a la base de datos son los consumidores. Como `readline` itera el flujo del archivo de forma perezosa, esperar `send` también pausa la lectura, así que la contrapresión llega hasta el disco.

```typescript
import { createReadStream } from "node:fs";
import { createInterface } from "node:readline";

interface ProductRow {
  sku: string;
  name: string;
  priceCents: number;
  stock: number;
}

function parseLine(line: string): ProductRow {
  const [sku, name, price, stock] = line.split("\t");
  return { sku, name, priceCents: Math.round(Number(price) * 100), stock: Number(stock) };
}

async function importFeed(path: string, writers = 8): Promise<number> {
  const channel = new BoundedChannel<ProductRow[]>(16); // at most 16 batches in memory
  let imported = 0;

  const producer = (async () => {
    const lines = createInterface({ input: createReadStream(path), crlfDelay: Infinity });
    let batch: ProductRow[] = [];
    try {
      for await (const line of lines) {
        batch.push(parseLine(line));
        if (batch.length === 500) {
          await channel.send(batch); // waits while the writers are behind
          batch = [];
        }
      }
      if (batch.length > 0) await channel.send(batch);
    } finally {
      channel.close();
    }
  })();

  const consumers = Array.from({ length: writers }, async () => {
    for await (const batch of channel) {
      await upsertProducts(batch); // about 3,000 rows per second across all writers
      imported += batch.length;
    }
  });

  await Promise.all([producer, ...consumers]);
  return imported;
}

const count = await importFeed("/data/feeds/supplier-2024-06-01.tsv");
console.log(`Imported ${count} products`);

declare function upsertProducts(rows: ProductRow[]): Promise<void>;
```

Ahora la memoria se mantiene plana: como mucho 16 lotes de 500 filas están en el búfer, más los 8 lotes que se están escribiendo. La importación tarda lo que necesite la base de datos y nada más, y la base de datos nunca ve más de 8 escrituras concurrentes. Ajustarlo es cuestión de elegir el tamaño del búfer (tolerancia a ráfagas) y el número de escritores (rendimiento del consumidor).

A través de una red, la misma idea necesita soporte del protocolo. En un consumidor de mensajes, significa fijar un límite de prefetch para que el broker no envíe más mensajes sin confirmar de los que puedes procesar. En un servicio HTTP, significa devolver `429` o `503` con `Retry-After` para que quien llama baje la velocidad, punto en el que la contrapresión y el descarte de carga se encuentran.

## Cuándo usarlo

- Un productor puede generar datos más rápido de lo que un consumidor puede procesarlos, aunque sea de vez en cuando.
- Transmites entradas grandes: archivos, exportaciones de bases de datos, flujos de cambios, medios.
- Un consumidor depende de un recurso con un límite duro, como un pool de conexiones a una base de datos o la cuota de una API de terceros.
- Construyes pipelines de etapas donde cada etapa tiene un rendimiento distinto.
- El productor puede permitirse el lujo de esperar, o el protocolo entre ellos admite la señalización de demanda.

## Cuándo no usarlo

- Cuando no se puede hacer más lento al productor, como la telemetría en vivo o los datos de mercado que no valen nada una vez que llegan tarde. Elige una política de desbordamiento explícita (descartar, muestrear o agregar) o el [Descarte de carga](../descarte-de-carga/).
- Cuando la fuente no es de confianza y pausarla mantiene recursos abiertos, como clientes anónimos en un extremo público. Rechaza rápido el trabajo excedente en lugar de dejar que los clientes lentos retengan conexiones.
- Para cargas de trabajo cortas y acotadas que caben con holgura en memoria. Un `Promise.all` simple sobre 200 elementos no necesita un canal.
- Cuando el problema real es una falta de capacidad permanente. La contrapresión mantiene estable el sistema mientras se queda atrás, pero el pendiente sigue creciendo en la fuente.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Memoria acotada y latencia predecible dentro del pipeline | El rendimiento está limitado por la etapa más lenta |
| Sin pérdida silenciosa de datos: el trabajo se retrasa, no se descarta | Empuja la espera río arriba, donde puede aparecer como tiempos de espera agotados para las personas usuarias |
| Se adapta de forma automática a la capacidad real del consumidor | Necesita soporte del protocolo a través de las fronteras de proceso |
| Hace visible el cuello de botella: quien está esperando apunta hacia él | Más difícil de razonar; los interbloqueos son posibles con ciclos entre etapas |
| Funciona en todas las escalas, de los flujos dentro del proceso a las ventanas de TCP | Los tamaños de búfer deben ajustarse entre la tolerancia a ráfagas y la latencia |

La tensión central está entre absorber y rechazar. Los búferes grandes absorben las ráfagas y mantienen ocupados a todos, pero retrasan la señal de bajar la velocidad y añaden latencia; los búferes pequeños propagan la señal de inmediato, pero dejan inactivas a las etapas entre ráfagas. Un buen valor predeterminado es un búfer que cubra como mucho unos cuantos segundos de rendimiento normal, con métricas sobre lo lleno que está. Cuando un búfer está constantemente lleno, tienes un problema de capacidad que la contrapresión solo está haciendo visible.

## Notas de implementación

- **Encuentra cada cola sin límite.** Las colas de los pools de hilos, los arrays en memoria, los repartos con `Promise.all` sin límite y los búferes predeterminados de los clientes son culpables comunes.
- **Usa lo que proporciona la plataforma.** Los flujos de Node.js señalan la contrapresión mediante el valor de retorno de `write()` y el evento `drain`, y `stream.pipeline` lo conecta por ti. Los flujos de WHATWG usan un `highWaterMark` y `desiredSize`. Los brokers de mensajes ofrecen configuraciones de prefetch o de máximo en vuelo.
- **Respeta la señal.** Ignorar que `write()` devuelve `false` y escribir igualmente desactiva por completo la contrapresión, aunque parezca correcto.
- **Acota el tiempo además del espacio.** Combina los envíos con espera con un [Tiempo de espera](../tiempo-de-espera/) o una cancelación, para que un consumidor atascado no congele a los productores para siempre.
- **Cuidado con los ciclos.** Si la etapa A espera a B y B espera a A, los búferes acotados pueden interbloquearse. Mantén los pipelines acíclicos o dales a los caminos de retroalimentación su propia capacidad.
- **Mide la ocupación de los búferes.** Un indicador de lo lleno que está cada búfer muestra dónde está el cuello de botella y cuándo se mueve.

## Usos conocidos

- La ventana de recepción deslizante de TCP, que permite que un receptor limite cuántos datos sin confirmar puede transmitir un emisor.
- Las ventanas de control de flujo por flujo y por conexión de HTTP/2 y gRPC.
- La especificación Reactive Streams, implementada por Project Reactor, RxJava y Akka Streams, e incluida en Java 9 como `java.util.concurrent.Flow`.
- Los flujos de Node.js y el estándar WHATWG Streams que se usa en los navegadores y en los entornos de ejecución modernos de JavaScript.
- Los canales con búfer de Go, que bloquean a los emisores cuando están llenos.
- Los consumidores de Kafka y RabbitMQ que controlan su entrada mediante el tamaño del poll y los límites de prefetch.

## Patrones relacionados

- [Descarte de carga](../descarte-de-carga/): descarta el trabajo excedente cuando no se puede o no se debe hacer más lento al productor.
- [Estrangulamiento](../estrangulamiento/): aplica un presupuesto fijo en lugar de seguir la capacidad en vivo del consumidor.
- [Limitación de tasa](../limitación-de-tasa/): cuotas por cliente, a menudo la forma en que se expresa la contrapresión en la frontera de una API.
- [Nivelación de carga basada en colas](../nivelación-de-carga-basada-en-colas/): un búfer durable que vacían los consumidores a su propio ritmo.
- [Productor-consumidor](../productor-consumidor/): el patrón de concurrencia que la contrapresión hace seguro bajo una sobrecarga sostenida.
- [Sistemas reactivos](../sistemas-reactivos/): el estilo arquitectónico que trata la contrapresión como una propiedad central.
- [Procesamiento de flujos](../procesamiento-de-flujos/): pipelines donde la contrapresión entre operadores es esencial.

## Referencias y lecturas adicionales

- Jonas Bonér, Dave Farley, Roland Kuhn y Martin Thompson, «The Reactive Manifesto», versión 2.0, 2014, y su entrada del glosario sobre back-pressure. <https://www.reactivemanifesto.org/glossary>
- Roland Kuhn, Brian Hanafee y Jamie Allen, *Reactive Design Patterns*, Manning, 2017. El capítulo 16 cubre los patrones de control de flujo, incluidos Pull, Managed Queue y Drop. <https://www.manning.com/books/reactive-design-patterns>
- Especificación Reactive Streams. <https://www.reactive-streams.org/>
- Michael T. Nygard, *Release It! Design and Deploy Production-Ready Software*, 2.ª edición, Pragmatic Bookshelf, 2018. <https://pragprog.com/titles/mnee2/release-it-second-edition/>
- Documentación de Node.js, «Backpressuring in Streams». <https://nodejs.org/en/learn/modules/backpressuring-in-streams>
- WHATWG, «Streams Standard». <https://streams.spec.whatwg.org/>
- David Yanacek, «Avoiding insurmountable queue backlogs», Amazon Builders' Library. <https://aws.amazon.com/builders-library/avoiding-insurmountable-queue-backlogs/>
- Microsoft, «Queue-Based Load Leveling pattern», Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/patterns/queue-based-load-leveling>
- Wikipedia, «Flow control (data)». <https://en.wikipedia.org/wiki/Flow_control_(data)>
