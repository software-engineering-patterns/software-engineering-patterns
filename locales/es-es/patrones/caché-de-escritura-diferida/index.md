---
title: Caché de escritura diferida
slug: caché-de-escritura-diferida
category: data
kind: pattern
summary: Confirma las escrituras en cuanto la caché las guarda, y persístelas después en el sistema de registro en lotes fusionados.
aliases:
  - Caché de escritura retrasada
  - Escritura perezosa
  - Write-Behind Cache
  - Write-back cache
  - Lazy write
tags:
  - caching
  - performance
  - write-optimization
  - durability
related:
  - caché-de-escritura-directa
  - caché-de-lectura-directa
  - caché-lateral
  - nivelación-de-carga-basada-en-colas
  - contrapresión
  - registro-de-escritura-anticipada
  - base-de-datos-ocupada
---
# Caché de escritura diferida

## Resumen

Una caché de escritura diferida acepta una escritura, actualiza su copia en memoria, marca la entrada como sucia y retorna de inmediato. Un vaciador en segundo plano escribe después las entradas sucias en el sistema de registro, normalmente en lotes, y varias actualizaciones de la misma clave se colapsan en una sola escritura en la base de datos. Obtienes escrituras muy rápidas y mucha menos carga en la base de datos, y aceptas que un fallo puede perder las escrituras que todavía no se vaciaron.

## También conocido como

Caché de escritura retrasada (write-back cache, el término del hardware), escritura perezosa (lazy write). Los sistemas operativos llaman al mismo mecanismo escritura retardada o escritura de vuelta de las páginas sucias.

## Intención

Desacoplar la latencia y el volumen de las escrituras de la aplicación de la capacidad del almacén de respaldo, absorbiendo las escrituras en memoria y persistiéndolas de forma asíncrona, fusionadas y en lotes, mientras las lecturas siguen viendo el valor más reciente desde la caché.

## Problema

Un servicio de streaming de vídeo permite que la audiencia reanude donde se quedó. Cada reproductor envía la posición de reproducción actual cada 10 segundos. Con 400 000 espectadores concurrentes, eso son 40 000 actualizaciones por segundo a una tabla `playback_positions`, casi todas sobrescribiendo una fila que se escribió 10 segundos antes.

Escribir cada actualización directamente en la base de datos funciona en las pruebas y se cae un viernes por la noche. La base de datos primaria pasa su tiempo en pequeños upserts de una sola fila, el registro de escritura anticipada crece rápido, las réplicas se quedan atrás y las consultas que de verdad importan (registros, pagos) se ralentizan. Este es el antipatrón [Base de datos ocupada](../base-de-datos-ocupada/) causado por el volumen de escrituras en lugar de las lecturas.

Fíjate, sin embargo, en lo que necesita el negocio. Si el servicio falla y un espectador reanuda 20 segundos antes de donde se detuvo, nadie levanta un ticket. Lo que importa es que la posición más reciente sea visible de inmediato para el mismo espectador en otro dispositivo, y que eventualmente llegue al almacenamiento durable. Escribir 40 000 filas por segundo para lograr eso es un desperdicio: la mayoría de esas escrituras se sobrescriben antes de que alguien las lea.

## Contexto y fuerzas

- **Las escrituras son frecuentes y repetitivas.** Las mismas claves se actualizan muchas veces en una ventana corta, así que la mayoría de los valores intermedios no valen nada.
- **La latencia de escritura le importa a quien llama.** Los clientes no deberían esperar un viaje de ida y vuelta a la base de datos por cada pequeña actualización.
- **El almacén tiene una capacidad de escritura limitada.** Las escrituras en lotes son mucho más baratas por fila que las individuales.
- **Algo de pérdida de datos es aceptable, y acotada.** Perder los últimos segundos de actualizaciones después de un fallo es tolerable para estos datos.
- **Las lecturas deben ver la escritura más reciente.** La caché, no la base de datos, es la copia más fresca mientras hay escrituras pendientes.
- **Los fallos en el almacén no deben tumbar a quienes escriben.** Una caída corta de la base de datos debería absorberse, dentro de ciertos límites.

## Solución

Haz que la caché sea el primer lugar donde aterriza una escritura. En `set`, actualiza el valor en caché y registra la clave en un conjunto de sucias, la versión en software del [bit sucio](https://en.wikipedia.org/wiki/Dirty_bit) de una caché de hardware. Un vaciador se ejecuta en un intervalo, o cuando el conjunto de sucias crece demasiado, toma un lote de entradas sucias y las escribe en el sistema de registro en una sola operación. Como el conjunto de sucias tiene clave, varias actualizaciones de una clave entre vaciados se colapsan en la última.

Los participantes son:

- **Cliente**: el código que lee y escribe valores por clave.
- **Caché de escritura diferida**: guarda los valores actuales y el conjunto de sucias, acepta las escrituras y sirve las lecturas.
- **Vaciador**: una tarea en segundo plano que drena las entradas sucias en lotes, reintenta los fallos y aplica [Contrapresión](../contrapresión/) cuando crece el rezago.
- **Escritor por lotes**: el adaptador que persiste un lote en el sistema de registro de forma idempotente.
- **Sistema de registro**: el almacén durable, que va detrás de la caché hasta por un intervalo de vaciado más cualquier retraso por reintentos.

La escritura diferida es la hermana asíncrona de la [Caché de escritura directa](../caché-de-escritura-directa/). La escritura directa confirma después de la confirmación en la base de datos, así que es durable y más lenta. La escritura diferida confirma después de la actualización de la caché, así que es rápida y solo tan durable como la caché hasta el vaciado. También es distinta de la [Nivelación de carga basada en colas](../nivelación-de-carga-basada-en-colas/), que pone cada solicitud en un búfer de una cola durable: una cola conserva cada mensaje, mientras que la escritura diferida descarta a propósito los valores intermedios y conserva solo el estado más reciente por clave.

## Estructura

```mermaid
sequenceDiagram
    participant C as Client
    participant WB as Write-behind cache
    participant F as Flusher
    participant DB as System of record
    C->>WB: set(k1, v1)
    WB-->>C: ok (in memory, k1 dirty)
    C->>WB: set(k1, v2)
    WB-->>C: ok (k1 still dirty, now v2)
    C->>WB: get(k1)
    WB-->>C: v2
    Note over F: flush interval elapses
    F->>WB: take dirty batch
    WB-->>F: [k1 = v2, k7 = ...]
    F->>DB: batched upsert
    DB-->>F: ok
```

Las escrituras retornan en cuanto se actualiza la caché. Las lecturas devuelven el valor en caché, que es más nuevo que el de la base de datos mientras la clave está sucia. El vaciador envía solo `v2` para `k1`; `v1` nunca llega a la base de datos. Si la escritura por lotes falla, el vaciador vuelve a marcar las entradas como sucias, a menos que mientras tanto haya llegado una escritura más nueva para la misma clave.

## Ejemplo

Esta caché fusiona las escrituras por clave, vacía en lotes acotados, retrocede ante los fallos del almacén, empuja de vuelta a quienes escriben cuando el rezago es demasiado grande y vacía al apagarse.

```typescript
export interface BatchWriter<V> {
  writeBatch(entries: ReadonlyArray<{ key: string; value: V }>): Promise<void>;
}

export interface WriteBehindOptions {
  flushIntervalMs: number;
  maxBatchSize: number;
  maxDirtyEntries: number; // backlog limit before writers are pushed back
  maxRetryDelayMs: number;
  onFlushError?: (error: unknown, consecutiveFailures: number) => void;
}

export class WriteBehindBacklogFullError extends Error {
  constructor(readonly dirtyEntries: number) {
    super(`Write-behind backlog full (${dirtyEntries} unflushed entries)`);
    this.name = "WriteBehindBacklogFullError";
  }
}

export class WriteBehindCache<V> {
  private readonly values = new Map<string, V>();
  private readonly dirty = new Map<string, V>();
  private flushing: Promise<void> | undefined;
  private timer: ReturnType<typeof setInterval> | undefined;
  private consecutiveFailures = 0;
  private nextAttemptAt = 0;

  constructor(
    private readonly writer: BatchWriter<V>,
    private readonly options: WriteBehindOptions,
  ) {}

  start(): void {
    this.timer = setInterval(() => {
      if (Date.now() >= this.nextAttemptAt) void this.flush();
    }, this.options.flushIntervalMs);
  }

  get(key: string): V | undefined {
    return this.values.get(key);
  }

  async set(key: string, value: V): Promise<void> {
    if (!this.dirty.has(key) && this.dirty.size >= this.options.maxDirtyEntries) {
      await this.flush();
      if (this.dirty.size >= this.options.maxDirtyEntries) {
        throw new WriteBehindBacklogFullError(this.dirty.size);
      }
    }
    this.values.set(key, value);
    this.dirty.set(key, value); // coalesces: only the latest value per key is kept
  }

  get pendingWrites(): number {
    return this.dirty.size;
  }

  flush(): Promise<void> {
    this.flushing ??= this.drain().finally(() => {
      this.flushing = undefined;
    });
    return this.flushing;
  }

  async close(): Promise<void> {
    if (this.timer) clearInterval(this.timer);
    this.nextAttemptAt = 0;
    await this.flush();
    if (this.dirty.size > 0) {
      throw new Error(`${this.dirty.size} writes were not persisted before shutdown`);
    }
  }

  private async drain(): Promise<void> {
    while (this.dirty.size > 0) {
      const batch: { key: string; value: V }[] = [];
      for (const [key, value] of this.dirty) {
        batch.push({ key, value });
        this.dirty.delete(key);
        if (batch.length >= this.options.maxBatchSize) break;
      }
      try {
        await this.writer.writeBatch(batch);
        this.consecutiveFailures = 0;
      } catch (error) {
        this.consecutiveFailures++;
        for (const { key, value } of batch) {
          if (!this.dirty.has(key)) this.dirty.set(key, value); // a newer write wins
        }
        const delay = Math.min(
          this.options.maxRetryDelayMs,
          this.options.flushIntervalMs * 2 ** this.consecutiveFailures,
        );
        this.nextAttemptAt = Date.now() + delay;
        this.options.onFlushError?.(error, this.consecutiveFailures);
        return;
      }
    }
  }
}
```

El escritor por lotes convierte un lote en un solo upsert. La cláusula `WHERE` hace seguro repetir un lote o recibir lotes fuera de orden, porque una posición más antigua nunca sobrescribe una más nueva.

```typescript
interface PlaybackPosition {
  profileId: string;
  titleId: string;
  positionSeconds: number;
  recordedAt: Date;
}

interface Sql {
  execute(text: string, params: unknown[]): Promise<void>;
}

class PlaybackPositionWriter implements BatchWriter<PlaybackPosition> {
  constructor(private readonly sql: Sql) {}

  async writeBatch(entries: ReadonlyArray<{ key: string; value: PlaybackPosition }>): Promise<void> {
    const rows = entries.map((e) => e.value);
    await this.sql.execute(
      `INSERT INTO playback_positions (profile_id, title_id, position_seconds, recorded_at)
       SELECT * FROM UNNEST($1::text[], $2::text[], $3::int[], $4::timestamptz[])
       ON CONFLICT (profile_id, title_id) DO UPDATE
         SET position_seconds = EXCLUDED.position_seconds, recorded_at = EXCLUDED.recorded_at
       WHERE playback_positions.recorded_at < EXCLUDED.recorded_at`,
      [
        rows.map((r) => r.profileId),
        rows.map((r) => r.titleId),
        rows.map((r) => r.positionSeconds),
        rows.map((r) => r.recordedAt),
      ],
    );
  }
}

declare const sql: Sql;

const positions = new WriteBehindCache<PlaybackPosition>(new PlaybackPositionWriter(sql), {
  flushIntervalMs: 2_000,
  maxBatchSize: 5_000,
  maxDirtyEntries: 200_000,
  maxRetryDelayMs: 30_000,
  onFlushError: (error, failures) => console.error(`playback flush failed (${failures}x)`, error),
});
positions.start();

export async function recordHeartbeat(profileId: string, titleId: string, positionSeconds: number) {
  await positions.set(`${profileId}:${titleId}`, {
    profileId,
    titleId,
    positionSeconds,
    recordedAt: new Date(),
  });
}

export function resumePosition(profileId: string, titleId: string): number | undefined {
  return positions.get(`${profileId}:${titleId}`)?.positionSeconds;
}

export async function shutdown() {
  await positions.close(); // call from the SIGTERM handler before exiting
}
```

Con un intervalo de vaciado de 2 segundos y latidos cada 10 segundos, la base de datos ve aproximadamente una sentencia por lotes cada 2 segundos por instancia en lugar de miles de escrituras de una sola fila por segundo. El mapa en memoria `values` aquí no tiene límite por brevedad; en producción lo limitarías y recurrirías a la base de datos para los fallos, como hace una [Caché de lectura directa](../caché-de-lectura-directa/).

## Cuándo usarlo

- Las escrituras son de alto volumen y llegan repetidamente a las mismas claves: contadores, posiciones, presencia, estado de sesión, estado de juego, lecturas de sensores donde solo importa la más reciente.
- Perder una ventana acotada de escrituras recientes después de un fallo es aceptable para el negocio, y puedes decir lo grande que es esa ventana.
- El almacén de respaldo es el cuello de botella, y agrupar en lotes reduciría sustancialmente su carga.
- La latencia de escritura es visible para las personas usuarias o para un bucle ajustado río arriba, y un viaje de ida y vuelta a la base de datos por escritura es demasiado lento.
- Puedes enrutar todas las escrituras de una clave a un solo dueño de caché, así que hay un solo valor pendiente con autoridad por clave.

## Cuándo no usarlo

- Los datos son financieros, legales o de otro tipo que nunca debe perderse una vez confirmado. Usa la [Caché de escritura directa](../caché-de-escritura-directa/) o escribe directamente en la base de datos.
- Cada valor intermedio importa (rastros de auditoría, historiales de eventos, pedidos). La fusión los descartaría; usa una cola durable o un registro de solo anexión.
- Varios procesos independientes escriben las mismas claves sin coordinación. Cada uno tendría su propia copia sucia, y el último vaciado ganaría de forma arbitraria.
- Otros sistemas leen la base de datos directamente y necesitan datos actuales. Verán valores con un retraso de un intervalo de vaciado o más.
- El volumen de escrituras es modesto. Agregarías riesgo de pérdida de datos y complejidad operativa por poca ganancia.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Las escrituras terminan a la velocidad de la memoria | Las escrituras confirmadas pueden perderse si el proceso o el nodo de caché muere antes de vaciar |
| La fusión elimina por completo las escrituras redundantes | La base de datos va detrás de la caché, así que quienes leen directamente la base de datos ven datos desactualizados |
| Agrupar en lotes reduce drásticamente el coste por fila en el almacén | La gestión de fallos, los reintentos, el orden y el vaciado al apagarse son fáciles de hacer mal |
| Absorbe las caídas cortas del almacén sin hacer fallar a quienes escriben | Una caída larga hace crecer el rezago hasta que la contrapresión tiene que rechazar escrituras |
| Suaviza la carga de escrituras en ráfagas en lotes constantes | Es más difícil de razonar: «guardado» ya no significa «durable» |

La tensión central es la durabilidad contra el rendimiento. Cada segundo que esperas antes de vaciar da más fusión y lotes más grandes, y amplía la ventana de escrituras que puedes perder. Haz de esa ventana un número explícito y documentado, acordado con las personas dueñas de los datos, elige el intervalo de vaciado a partir de él y mídelo en producción mediante la antigüedad de la entrada sucia más antigua. Si nadie puede ponerse de acuerdo en una ventana de pérdida aceptable, no quieres escritura diferida.

## Notas de implementación

- **Haz los vaciados idempotentes y seguros ante el orden.** Los reintentos repiten lotes, y los lotes de una conmutación por error pueden llegar tarde. Los upserts condicionales sobre una marca de tiempo o una versión resuelven ambos casos.
- **Limita el rezago.** Sin un límite, una caída de la base de datos se convierte en un fallo por falta de memoria, que lo pierde todo. Empuja de vuelta a quienes escriben o desecha carga en su lugar.
- **Vacía al apagarte.** Conecta `close` a tu manejador de la señal de terminación, y dale al orquestador un periodo de gracia más largo que el peor caso de un vaciado.
- **Haz que cada clave tenga un solo dueño.** Particiona las claves entre instancias con [Hashing consistente](../hashing-consistente/) o enrutamiento fijo, o usa un producto de caché distribuida que proporcione escritura diferida con entradas sucias replicadas.
- **Reduce la ventana de pérdida cuando importe.** Replicar las entradas sucias en un segundo nodo, o anexarlas a un [Registro de escritura anticipada](../registro-de-escritura-anticipada/) local antes de confirmar, cambia de vuelta algo de latencia por durabilidad.
- **Supervisa el retraso.** Exporta el número de sucias, la antigüedad de la entrada sucia más antigua, la latencia de los lotes y los fallos consecutivos. Alerta por la antigüedad, no solo por los errores.
- **Prueba el caso de fallo.** Mata el proceso entre escrituras y vaciados en un entorno de pruebas y confirma que la pérdida coincide con lo que prometiste.

## Usos conocidos

- Las cachés de páginas de los sistemas operativos: Linux mantiene sucias en memoria las páginas de archivos modificadas y las escribe en disco después, a menos que una aplicación fuerce un vaciado con `fsync`.
- Las cachés de CPU suelen usar políticas de escritura diferida, escribiendo una línea modificada en la memoria principal solo al desalojarla.
- Ehcache ofrece escritura diferida con agrupación en lotes y fusión de escrituras configurables encima de un `CacheLoaderWriter`.
- El `MapStore` de Hazelcast admite el modo de escritura diferida con un retraso de escritura, un tamaño de lote y una fusión configurables.
- Los controladores de disco y los arrays de almacenamiento con cachés de escritura respaldadas por batería confirman las escrituras antes de que lleguen a los platos.

## Patrones relacionados

- [Caché de escritura directa](../caché-de-escritura-directa/): la alternativa síncrona; durable al confirmar, más lenta por escritura.
- [Caché de lectura directa](../caché-de-lectura-directa/): el compañero del lado de la lectura que carga los fallos desde el almacén.
- [Caché lateral](../caché-lateral/): caché gestionada por la aplicación que escribe directamente en la base de datos y deja que la caché la siga.
- [Nivelación de carga basada en colas](../nivelación-de-carga-basada-en-colas/): pone cada solicitud en un búfer durable en lugar de fusionar el estado por clave.
- [Contrapresión](../contrapresión/): lo que la caché debe aplicar cuando el rezago supera la capacidad del almacén.
- [Registro de escritura anticipada](../registro-de-escritura-anticipada/): una forma de reducir la ventana de pérdida registrando las escrituras de forma durable antes de confirmarlas.
- [Base de datos ocupada](../base-de-datos-ocupada/): el antipatrón que la escritura diferida suele aliviar.

## Referencias y lecturas adicionales

- Wikipedia, «Cache (computing)», sección sobre las políticas de escritura (write-through y write-back). <https://en.wikipedia.org/wiki/Cache_(computing)>
- Documentación de Ehcache 3.10, «Cache Loaders and Writers», incluida la configuración de la escritura diferida. <https://www.ehcache.org/documentation/3.10/writers.html>
- Documentación de Hazelcast, «Working with External Data» (MapStore con lectura directa, escritura directa y escritura diferida). <https://docs.hazelcast.com/hazelcast/latest/mapstore/working-with-external-data>
- Microsoft, «Caching guidance», Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/best-practices/caching>
- Amazon Web Services, «Caching Best Practices». <https://aws.amazon.com/caching/best-practices/>
- John L. Hennessy y David A. Patterson, *Computer Architecture: A Quantitative Approach*, Morgan Kaufmann. Cubre las cachés de escritura diferida y los bits sucios.
- Martin Kleppmann, *Designing Data-Intensive Applications*, O'Reilly, 2017. <https://dataintensive.net/>
- Wikipedia, «Page cache». <https://en.wikipedia.org/wiki/Page_cache>
- Wikipedia, «Dirty bit». <https://en.wikipedia.org/wiki/Dirty_bit>
