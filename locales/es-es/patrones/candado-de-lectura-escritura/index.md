---
title: Candado de lectura-escritura
slug: candado-de-lectura-escritura
category: concurrency
kind: pattern
summary: Un candado con dos modos, compartido para quienes leen y exclusivo para quienes escriben, para que muchos lectores avancen juntos mientras un escritor tiene los datos para sí solo.
aliases:
  - Candado de lectores-escritor
  - Candado compartido-exclusivo
  - Candado RW
  - Read-Write Lock
  - Readers-Writer Lock
  - Shared-Exclusive Lock
  - RW Lock
tags:
  - concurrency
  - locking
  - synchronization
  - performance
related:
  - objeto-monitor
  - copia-en-escritura
  - control-de-concurrencia-optimista
  - bloqueo-con-alcance
  - bloqueo-con-estrategia
  - bloqueo-pesimista-fuera-de-línea
  - bloqueo-con-doble-verificación
  - candado-distribuido
---
# Candado de lectura-escritura

## Resumen

Un candado de lectura-escritura reemplaza un candado exclusivo con dos modos. Cualquier número de lectores puede tener el candado al mismo tiempo, porque leer no cambia nada; un escritor necesita acceso exclusivo, así que espera hasta que no queden lectores ni escritores y luego bloquea a todos los demás. Cuando las lecturas superan por mucho a las escrituras y cada lectura lleva tiempo real, esto permite que los lectores se ejecuten en paralelo en lugar de en fila india.

## También conocido como

Candado de lectores-escritor (Readers-Writer Lock), candado compartido-exclusivo (Shared-Exclusive Lock), candado RW (RW Lock). En las bases de datos la misma idea aparece como candados compartidos (S) y exclusivos (X). Wikipedia lo clasifica como [candado de lectores-escritor](https://en.wikipedia.org/wiki/Readers%E2%80%93writer_lock).

## Intención

Permitir el acceso concurrente de solo lectura a datos compartidos mientras se garantiza que un escritor tenga los datos para sí solo, para que los lectores nunca vean una actualización a medio terminar y los escritores nunca choquen.

## Problema

Un servicio de pedidos cotiza precios a partir de un conjunto de listas de precios regionales guardadas en el disco local: un `manifest.json` que contiene los tipos de cambio y una versión del catálogo, más un archivo por región. Una cotización lee el manifiesto y luego el archivo de la región, y debe ver ambos de la misma publicación; un manifiesto de la versión 42 combinado con un archivo de precios de la versión 43 produce un total equivocado.

Una vez por hora un proceso de sincronización descarga listas de precios nuevas y reescribe los archivos uno por uno. Cada paso es una operación de archivo asíncrona, así que las cotizaciones siguen ejecutándose entre las escrituras. Sin coordinación, algunas cotizaciones leen una mezcla de archivos antiguos y nuevos.

La primera corrección es un simple [mutex](https://en.wikipedia.org/wiki/Lock_(computer_science)) alrededor de la cotización y la sincronización. Es correcto, pero las cotizaciones ahora se ejecutan una a la vez. Hay cientos de cotizaciones por segundo y una sincronización por hora, y hiciste que los cientos se esperen entre sí para protegerse contra la una. Las lecturas no entran en conflicto con las lecturas; solo el escritor es peligroso.

## Contexto y fuerzas

- **Dominan las lecturas.** Los datos se leen mucho con más frecuencia de lo que cambian, a menudo por órdenes de magnitud.
- **Las lecturas tardan lo suficiente para importar.** Si una lectura son unos cuantos nanosegundos de trabajo en memoria, un candado simple es más barato que la contabilidad de un candado de lectura-escritura. El patrón da frutos cuando las lecturas implican E/S, recorridos grandes o varios pasos.
- **Los escritores necesitan exclusividad.** Un escritor que cambia varias piezas relacionadas no debe ser observado a la mitad.
- **Los escritores no deben morir de inanición.** Con un flujo constante de lectores que se solapan, un candado ingenuo nunca llega a cero lectores, y el escritor espera para siempre.
- **Los lectores tampoco deben morir de inanición.** Una política que siempre favorece a los escritores puede detener a los lectores bajo una carga con muchas escrituras.
- **Las promociones son tentadoras y peligrosas.** El código que tiene un candado de lectura y luego quiere escribir es una fuente clásica de [interbloqueo](https://en.wikipedia.org/wiki/Deadlock) cuando dos lectores intentan promoverse a la vez.

## Solución

Lleva la cuenta de dos cosas: cuántos lectores tienen el candado actualmente y si un escritor lo tiene. Concede las solicitudes según unas cuantas reglas:

- Una solicitud de **lectura** se concede cuando ningún escritor tiene el candado y, bajo una política que prefiere a los escritores o una justa, ningún escritor está esperando.
- Una solicitud de **escritura** se concede cuando ningún escritor y ningún lector tienen el candado.
- Cuando un escritor libera, despierta al siguiente escritor o a todo el lote de lectores en espera, según la política.
- Cuando el último lector libera, despierta al siguiente escritor en espera.

Los participantes son:

- **Recurso compartido**: los datos o el estado externo que se protege (los archivos de precios).
- **Candado de lectura-escritura**: guarda el recuento de lectores, la bandera del escritor y la cola de quienes esperan, y hace cumplir la política.
- **Lectores**: adquieren el candado en modo compartido y no deben modificar el recurso.
- **Escritores**: adquieren el candado en modo exclusivo y pueden modificar cualquier cosa.

La política es la verdadera decisión de diseño. La **preferencia por los lectores** maximiza el rendimiento de lectura y puede matar de inanición a los escritores. La **preferencia por los escritores** hace que los lectores nuevos se formen detrás de cualquier escritor en espera, lo que mantiene frescos los datos y puede matar de inanición a los lectores bajo muchas escrituras. Las políticas **justas (FIFO, o justas por fases)** conceden en orden de llegada, agrupando a los lectores consecutivos. Courtois, Heymans y Parnas describieron las dos primeras variantes en 1971 como el [problema de lectores-escritores](https://en.wikipedia.org/wiki/Readers%E2%80%93writers_problem).

## Estructura

```mermaid
sequenceDiagram
    participant R1 as Reader 1
    participant R2 as Reader 2
    participant L as Read-write lock
    participant W as Writer
    participant R3 as Reader 3
    R1->>L: acquire read
    L-->>R1: granted (readers = 1)
    R2->>L: acquire read
    L-->>R2: granted (readers = 2)
    W->>L: acquire write
    Note over L: writer queued, readers active
    R3->>L: acquire read
    Note over L: queued behind the writer
    R1->>L: release read
    R2->>L: release read
    L-->>W: granted (exclusive)
    W->>L: release write
    L-->>R3: granted
```

Los lectores 1 y 2 comparten el candado. El escritor llega y se forma porque hay lectores activos. El lector 3 llega después del escritor y, bajo esta política justa, espera detrás de él en lugar de adelantarse; eso es lo que evita la inanición del escritor. Cuando sale el último lector temprano, el escritor se ejecuta solo, y luego avanza el lector formado.

## Ejemplo

En JavaScript, el código síncrono simple no puede interrumpirse, así que un candado solo importa cuando una sección crítica abarca puntos `await`, que es exactamente la situación con E/S de archivos en varios pasos. Este candado concede las solicitudes en orden de llegada y deja entrar juntos a los lectores consecutivos.

```typescript
type Waiter = { mode: "read" | "write"; grant: () => void };

export class AsyncReadWriteLock {
  private readers = 0;
  private writing = false;
  private readonly waiters: Waiter[] = [];

  async withRead<T>(work: () => Promise<T>): Promise<T> {
    await this.acquire("read");
    try {
      return await work();
    } finally {
      this.readers--;
      this.drain();
    }
  }

  async withWrite<T>(work: () => Promise<T>): Promise<T> {
    await this.acquire("write");
    try {
      return await work();
    } finally {
      this.writing = false;
      this.drain();
    }
  }

  private acquire(mode: "read" | "write"): Promise<void> {
    return new Promise<void>((grant) => {
      this.waiters.push({ mode, grant });
      this.drain();
    });
  }

  // Grant from the head of the queue: a batch of readers, or one writer.
  private drain(): void {
    while (this.waiters.length > 0 && !this.writing) {
      const next = this.waiters[0]!;
      if (next.mode === "write") {
        if (this.readers > 0) return;
        this.waiters.shift();
        this.writing = true;
        next.grant();
        return;
      }
      this.waiters.shift();
      this.readers++;
      next.grant();
    }
  }
}
```

El almacén usa el candado para que una cotización siempre vea el manifiesto y el archivo de la región de la misma publicación.

```typescript
import { readFile, writeFile, rename } from "node:fs/promises";
import path from "node:path";

interface Manifest { version: number; usdRates: Record<string, number> }
interface PriceList { currency: string; prices: Record<string, number> } // sku -> minor units

export class PriceListStore {
  private readonly lock = new AsyncReadWriteLock();

  constructor(private readonly directory: string) {}

  async quote(region: string, sku: string, quantity: number) {
    return this.lock.withRead(async () => {
      const manifest = await this.readJson<Manifest>("manifest.json");
      const list = await this.readJson<PriceList>(`${region}.json`);
      const unitPrice = list.prices[sku];
      if (unitPrice === undefined) throw new Error(`no price for ${sku} in ${region}`);
      const rate = manifest.usdRates[list.currency] ?? 1;
      return { version: manifest.version, totalUsdCents: Math.round(unitPrice * quantity * rate) };
    });
  }

  async publish(manifest: Manifest, lists: Map<string, PriceList>): Promise<void> {
    await this.lock.withWrite(async () => {
      for (const [region, list] of lists) await this.writeJson(`${region}.json`, list);
      await this.writeJson("manifest.json", manifest); // manifest last
    });
  }

  private async readJson<T>(name: string): Promise<T> {
    return JSON.parse(await readFile(path.join(this.directory, name), "utf8")) as T;
  }

  private async writeJson(name: string, value: unknown): Promise<void> {
    const target = path.join(this.directory, name);
    await writeFile(`${target}.tmp`, JSON.stringify(value));
    await rename(`${target}.tmp`, target); // each file replaced atomically
  }
}

const store = new PriceListStore("/var/lib/orders/prices");

// Hundreds of concurrent quotes share the read lock...
const quotes = await Promise.all(
  cartLines.map((line) => store.quote("eu-west", line.sku, line.quantity)),
);
// ...while the hourly sync waits for them, then runs alone.
setInterval(async () => {
  const { manifest, lists } = await downloadPriceLists();
  await store.publish(manifest, lists);
}, 60 * 60 * 1_000);

declare const cartLines: { sku: string; quantity: number }[];
declare function downloadPriceLists(): Promise<{ manifest: Manifest; lists: Map<string, PriceList> }>;
```

Fíjate en que la descarga ocurre fuera del candado de escritura. Solo el paso corto de publicación es exclusivo; retener un candado de escritura durante una llamada lenta por la red bloquearía cada cotización mientras dure.

## Cuándo usarlo

- Los datos compartidos se leen mucho con más frecuencia de lo que se escriben, y las lecturas individuales son lo bastante largas (E/S, varios pasos, recorridos grandes) como para que ejecutarlas en paralelo valga la pena.
- Un escritor actualiza varias piezas relacionadas que deben parecer cambiar juntas.
- Necesitas actualizaciones en el lugar y no puedes permitirte el lujo de copiar toda la estructura en cada escritura.
- Tu plataforma ofrece una implementación bien probada (`ReentrantReadWriteLock` en Java, `ReaderWriterLockSlim` en .NET, `RwLock` en Rust, `sync.RWMutex` en Go, `pthread_rwlock_t` en POSIX).

## Cuándo no usarlo

- Las secciones críticas son diminutas. La contabilidad extra (y la contención de la línea de caché en el recuento compartido de lectores) puede hacer que un candado de lectura-escritura sea más lento que un mutex simple. Mide antes de cambiar.
- Las escrituras son frecuentes. Con lecturas y escrituras más o menos equilibradas, el candado se comporta como un mutex con coste extra.
- Los datos son lo bastante pequeños para copiarse. La [Copia en escritura](../copia-en-escritura/), donde los escritores construyen una instantánea inmutable nueva e intercambian una referencia, no les impone ningún bloqueo a los lectores. En el ejemplo, escribir cada versión en un directorio nuevo e intercambiar un puntero eliminaría el candado por completo.
- Los conflictos son raros y los lectores pueden reintentar. El [Control de concurrencia optimista](../control-de-concurrencia-optimista/) (o las lecturas optimistas de `StampedLock` de Java) evita bloquear a los escritores.
- La protección debe abarcar procesos o máquinas. Un candado dentro del proceso no hace nada por otra instancia; usa el bloqueo de la base de datos, candados de archivo o un [Candado distribuido](../candado-distribuido/).
- El candado se retendría durante el tiempo que una persona usuaria se toma para pensar. Esa es una transacción de negocio; consulta [Bloqueo pesimista fuera de línea](../bloqueo-pesimista-fuera-de-línea/), que ofrece sus propias variantes compartida y exclusiva.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Los lectores se ejecutan en paralelo, lo que multiplica el rendimiento de lectura | Más complejo que un mutex, con una política que debes elegir |
| Los escritores todavía obtienen exclusividad total y una vista consistente | [Inanición](https://en.wikipedia.org/wiki/Starvation_(computer_science)) de escritores o lectores con la política equivocada |
| Reemplazo directo de un mutex en código con muchas lecturas | El contador compartido de lectores puede volverse un punto de contención en muchos núcleos |
| Admite actualizaciones en el lugar sin copiar | Promover candados de lectura a escritura invita al interbloqueo |
| Ampliamente disponible en las bibliotecas estándar | Un lector largo retrasa a cada escritor, y un escritor formado luego retrasa a cada lector nuevo |

La tensión central está entre la concurrencia de lectura y la latencia de escritura. Cada política es una elección sobre quién espera: favorece a los lectores y las escrituras podrían no ocurrir nunca; favorece a los escritores y un escritor ocupado detiene las lecturas; sé justo y aceptas un poco de ambos. La segunda tensión es contra los diseños más simples. Un candado de lectura-escritura es un refinamiento de un mutex, y para muchas cargas de trabajo de mayormente lecturas, una instantánea que se reemplaza por completo le gana a ambos. Recurre a un candado de lectura-escritura cuando las actualizaciones deban ser en el lugar y las lecturas sean largas; si no, considera si necesitas un candado en absoluto.

## Notas de implementación

- **Elige y documenta la política.** El ejemplo es justo: las solicitudes se conceden en orden de llegada, y los lectores consecutivos se agrupan. `ReentrantReadWriteLock` de Java ofrece un modo justo y uno no justo por defecto; revisa qué hace tu biblioteca.
- **No promuevas.** La mayoría de las implementaciones prohíben adquirir el candado de escritura mientras se tiene el de lectura, porque dos lectores que se promueven a la vez se interbloquean. Libera el candado de lectura, adquiere el de escritura y vuelve a revisar el estado (al estilo del [Bloqueo con doble verificación](../bloqueo-con-doble-verificación/)). Degradar de escritura a lectura normalmente se permite.
- **Mantén cortas las escrituras.** Prepara los datos nuevos fuera del candado y retén el candado de escritura solo para instalarlos.
- **Libera siempre.** Usa `try`/`finally` o el [Bloqueo con alcance](../bloqueo-con-alcance/) para que una excepción no pueda dejar el candado retenido para siempre.
- **La reentrada varía.** Algunos candados permiten que un hilo vuelva a adquirir un candado de lectura que ya tiene; otros se interbloquean si hay un escritor formado en medio. Los candados asíncronos como el del ejemplo no son reentrantes en absoluto, así que no llames a `quote` desde dentro de `publish`.
- **Prueba la inanición de forma explícita.** Arranca un flujo de lectores que se solapan, forma a un escritor y verifica que el escritor termine dentro de un límite. Luego haz lo contrario.
- **Haz intercambiable la estrategia de candado** cuando no estés seguro de si le gana a un mutex; el [Bloqueo con estrategia](../bloqueo-con-estrategia/) describe ese diseño.

## Usos conocidos

- `java.util.concurrent.locks.ReentrantReadWriteLock` de Java y `StampedLock`, que añade lecturas optimistas.
- `System.Threading.ReaderWriterLockSlim` de .NET.
- `std::sync::RwLock` de Rust y `sync.RWMutex` de Go.
- `pthread_rwlock_t` de los hilos POSIX.
- `rwlock_t` y `rw_semaphore` del kernel de Linux, usados para estructuras como los mapeos del espacio de direcciones de los procesos.
- Los candados compartidos y exclusivos de los motores de bases de datos sobre filas, páginas y tablas.

## Patrones relacionados

- [Objeto monitor](../objeto-monitor/): la alternativa de un solo modo; más simple, y mejor cuando las secciones son cortas.
- [Copia en escritura](../copia-en-escritura/): los lectores toman una instantánea sin bloquear y los escritores intercambian una nueva; a menudo la mejor elección para datos de mayormente lecturas.
- [Control de concurrencia optimista](../control-de-concurrencia-optimista/): valida en lugar de bloquear, lo que conviene a cargas de trabajo con pocos conflictos.
- [Bloqueo con alcance](../bloqueo-con-alcance/): garantiza la liberación en cada camino de salida.
- [Bloqueo con estrategia](../bloqueo-con-estrategia/): hace configurable la elección entre un mutex, un candado de lectura-escritura o ningún candado.
- [Bloqueo pesimista fuera de línea](../bloqueo-pesimista-fuera-de-línea/): la versión para transacciones de negocio de los candados compartidos y exclusivos.
- [Bloqueo con doble verificación](../bloqueo-con-doble-verificación/): la disciplina de volver a revisar después de adquirir que necesitas al pasar de un candado de lectura a uno de escritura.
- [Candado distribuido](../candado-distribuido/): lo que necesitas cuando los lectores y los escritores viven en procesos distintos.

## Referencias y lecturas adicionales

- P. J. Courtois, F. Heymans y D. L. Parnas, «Concurrent Control with 'Readers' and 'Writers'», *Communications of the ACM* 14(10), 1971. <https://doi.org/10.1145/362759.362813>
- Brian Goetz, Tim Peierls, Joshua Bloch, Joseph Bowbeer, David Holmes y Doug Lea, *Java Concurrency in Practice*, Addison-Wesley, 2006, capítulo 13, «Explicit Locks». <https://jcip.net/>
- Maurice Herlihy, Nir Shavit, Victor Luchangco y Michael Spear, *The Art of Multiprocessor Programming*, 2.ª edición, Morgan Kaufmann, 2020. Cubre las implementaciones de candados de lectores-escritores y la justicia.
- Oracle, «ReentrantReadWriteLock», documentación de la API de Java SE 21. <https://docs.oracle.com/en/java/javase/21/docs/api/java.base/java/util/concurrent/locks/ReentrantReadWriteLock.html>
- Oracle, «StampedLock», documentación de la API de Java SE 21. <https://docs.oracle.com/en/java/javase/21/docs/api/java.base/java/util/concurrent/locks/StampedLock.html>
- Microsoft, «ReaderWriterLockSlim Class», documentación de la API de .NET. <https://learn.microsoft.com/en-us/dotnet/api/system.threading.readerwriterlockslim>
- Documentación de la biblioteca estándar de Rust, «RwLock». <https://doc.rust-lang.org/std/sync/struct.RwLock.html>
- Wikipedia, «Readers-writer lock». <https://en.wikipedia.org/wiki/Readers%E2%80%93writer_lock>
