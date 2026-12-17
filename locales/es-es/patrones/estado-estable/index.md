---
title: Estado estable
slug: estado-estable
category: resilience
kind: pattern
summary: Para cada mecanismo que acumula un recurso, como datos, registros, entradas de caché o archivos, construye un mecanismo correspondiente que lo recicle, para que el sistema pueda ejecutarse indefinidamente sin limpieza humana.
aliases:
  - Sistema autolimpiable
  - Steady State
  - Self-Cleaning System
tags:
  - stability
  - operations
  - data-retention
  - capacity
related:
  - estabilidad-estática
  - mamparo
  - monitorización-de-extremos-de-salud
  - caché-lateral
  - descarte-de-carga
  - temporizador-de-vigilancia
  - clave-de-idempotencia
---
# Estado estable

## Resumen

El estado estable es la disciplina de asegurar que un sistema pueda ejecutarse durante meses sin que nadie tenga que entrar a ordenarlo. Cada recurso que crece con el tiempo, como las filas de la base de datos, los archivos de registro, las entradas de caché, los archivos temporales, las colas y las sesiones, recibe un mecanismo automático correspondiente que lo quita o lo recicla al ritmo en que se acumula. Michael Nygard nombró el patrón en *Release It!*, junto con Circuit Breaker y Bulkhead, como uno de los patrones de estabilidad centrales.

## También conocido como

No hay un nombre alternativo de uso extendido. Los equipos a menudo describen la práctica en términos de sus partes: políticas de retención, purga de datos, rotación de registros, cachés acotadas y tiempo de vida (TTL).

## Intención

Mantener plano el consumo de recursos a lo largo del tiempo, para que un sistema que está sano hoy siga sano después de un año en funcionamiento, y para que las personas operadoras no necesiten intervenir a mano para evitar que se llene.

## Problema

Un servicio de pedidos lleva ocho meses funcionando sin problemas. A las 03:12 de un sábado deja de aceptar pedidos. El volumen de la base de datos está lleno.

El análisis posterior encuentra tres fugas lentas que nadie planificó. La tabla `idempotency_keys`, que registra la clave de cada solicitud para que los reintentos de los clientes sean seguros, tiene 410 millones de filas, todas inútiles salvo las del último día. La aplicación escribe una línea de registro de depuración por solicitud en el disco local y nada borra nunca los archivos. Y un mapa dentro del proceso guarda en caché los perfiles de clientes «por velocidad» sin límite de tamaño, así que la memoria del proceso crece un poco cada día hasta que el contenedor se mata y se reinicia, lo que todos habían supuesto que era un misterioso problema de la plataforma.

Ninguno de estos era un error en el sentido habitual. Cada funcionalidad funcionaba según su diseño. Lo que faltaba era la segunda mitad de cada diseño: la parte que quita lo que añade la primera mitad. Hasta ahora, las personas cubrían ese hueco. Alguien solía entrar por SSH y borrar los registros antiguos cada pocas semanas, hasta que se cambió de equipo.

Nygard señala algo más aquí: cada intervención manual en un servidor de producción es un riesgo. Una persona operadora cansada que ejecuta `rm` en el directorio equivocado a las 3 a. m. también causa interrupciones. Un sistema que necesita limpieza humana regular es frágil por partida doble.

## Contexto y fuerzas

- **La acumulación es invisible al principio.** Una tabla que crece 1 GB por semana parece correcta en cada prueba y cada revisión, y solo falla en producción meses después.
- **Las pruebas duran minutos, la producción dura meses.** Las pruebas de carga rara vez duran lo suficiente para exponer el crecimiento lento.
- **Los datos a menudo tienen valor de negocio u obligaciones legales.** No puedes simplemente borrar todo lo antiguo; algunos registros deben conservarse, y algunos deben borrarse por ley.
- **La limpieza tiene su propio coste.** Borrar 400 millones de filas de una vez bloquea tablas y satura discos, así que la purga debe ser incremental.
- **Las cachés sin límite parecen rendimiento gratis.** Hasta que se vuelven una [fuga de memoria](https://en.wikipedia.org/wiki/Memory_leak) con buenas intenciones.
- **Las personas son un mal mecanismo de reciclaje.** La limpieza manual se olvida, es inconsistente y es arriesgada en los sistemas de producción.

## Solución

Haz un inventario de cada recurso que acumula el sistema y, para cada uno, decide cómo y cuándo se recicla. Luego implementa ese reciclaje como parte de la aplicación o de la plataforma, ejecutándose de forma automática y continua, con su propia supervisión.

Los acumuladores habituales y sus contrapartes:

- **Registros de la base de datos**: purga o archiva por edad con un proceso propio de la aplicación, un índice TTL o un particionamiento que te permita eliminar rangos de tiempo completos de una vez.
- **Archivos de registro**: rota por tamaño y edad, limita el uso total del disco y envía los registros fuera del host a un almacén central con su propia política de retención. Consulta [rotación de registros](https://en.wikipedia.org/wiki/Log_rotation).
- **Cachés en memoria**: acótalas por número de entradas o tamaño en memoria, y dales a las entradas un tiempo de vida.
- **Sesiones, tokens, candados y arrendamientos**: dale a cada uno una expiración, para que los abandonados desaparezcan solos.
- **Archivos temporales y cargas**: límpialos en un bloque `finally` y ejecuta un barrendero para cualquier cosa que dejen atrás las caídas.
- **Colas y colas de mensajes muertos**: fija la retención de mensajes, y alerta según la edad para que nada espere para siempre.

Los participantes son:

- **Acumulador**: cualquier funcionalidad que crea estado durable o de larga vida.
- **Reciclador**: el proceso, la política o la estructura de datos que quita ese estado a un ritmo correspondiente.
- **Política de retención**: una regla escrita sobre cuánto tiempo se conserva cada tipo de dato, acordada con los equipos de negocio y legal.
- **Monitor**: métricas y alertas que muestran si el reciclador va al corriente, como el tamaño de las tablas, la edad de la fila más antigua, el uso del disco y el tamaño de la caché.

La prueba clave es una pregunta simple para cada recurso: «Si este sistema se ejecutara durante un año sin que nadie lo tocara, ¿esto seguiría creciendo?». Si la respuesta es sí, el diseño no está terminado.

El consejo de Nygard también incluye una regla cultural: purga los datos con lógica de la aplicación en lugar de scripts improvisados. La aplicación sabe qué filas es seguro borrar, a cuáles todavía hacen referencia otros registros y qué borrados deben propagarse en cascada. Un `DELETE` aislado de un DBA no lo sabe.

## Estructura

```mermaid
flowchart LR
    subgraph App[Order service]
        W[Request handlers] -->|insert| T[(idempotency_keys)]
        W -->|append| L[Local log files]
        W -->|put| C[Profile cache]
        J[Janitor scheduler] -->|batched DELETE by age| T
        C -->|LRU + TTL eviction| C
    end
    L -->|rotate and ship| S[(Central log store with retention)]
    J -->|rows purged, oldest row age| M[Metrics and alerts]
    C -->|size, evictions| M
```

Los manejadores de solicitudes añaden filas, líneas de registro y entradas de caché. Cada uno de esos flujos tiene una contraparte: un proceso conserje que borra las filas expiradas en lotes pequeños, una caché que desaloja por tamaño y edad, y un pipeline de registros que rota los archivos locales y los envía a un almacén con su propia retención. Cada reciclador informa a las métricas, así que un reciclador que deja de funcionar en silencio aparece como un número creciente en un panel antes de volverse una interrupción.

## Ejemplo

Este ejemplo en TypeScript muestra dos recicladores para el servicio de pedidos: una caché acotada con TTL para los datos dentro del proceso, y un conserje que ejecuta procesos de purga por lotes sin solaparse e informa de lo que hizo. La rotación de registros se deja a la plataforma, como se describe después del código.

```typescript
export class BoundedTtlCache<K, V> {
  private readonly entries = new Map<K, { value: V; expiresAt: number }>();

  constructor(
    private readonly maxEntries: number,
    private readonly ttlMs: number,
    private readonly now: () => number = Date.now,
  ) {}

  get(key: K): V | undefined {
    const entry = this.entries.get(key);
    if (!entry) return undefined;
    if (entry.expiresAt <= this.now()) {
      this.entries.delete(key);
      return undefined;
    }
    this.entries.delete(key); // re-insert to mark as most recently used
    this.entries.set(key, entry);
    return entry.value;
  }

  set(key: K, value: V): void {
    this.entries.delete(key);
    this.entries.set(key, { value, expiresAt: this.now() + this.ttlMs });
    while (this.entries.size > this.maxEntries) {
      const oldest = this.entries.keys().next();
      if (oldest.done) break;
      this.entries.delete(oldest.value);
    }
  }

  get size(): number {
    return this.entries.size;
  }
}

export interface Sweeper {
  name: string;
  intervalMs: number;
  sweep(signal: AbortSignal): Promise<number>; // returns items recycled
}

export class Janitor {
  private readonly timers = new Map<string, ReturnType<typeof setTimeout>>();
  private readonly controller = new AbortController();

  constructor(
    private readonly sweepers: readonly Sweeper[],
    private readonly report: (name: string, recycled: number, error?: unknown) => void,
  ) {}

  start(): void {
    for (const sweeper of this.sweepers) this.schedule(sweeper, Math.random() * sweeper.intervalMs);
  }

  stop(): void {
    this.controller.abort();
    for (const timer of this.timers.values()) clearTimeout(timer);
  }

  private schedule(sweeper: Sweeper, delayMs: number): void {
    if (this.controller.signal.aborted) return;
    const timer = setTimeout(async () => {
      try {
        const recycled = await sweeper.sweep(this.controller.signal);
        this.report(sweeper.name, recycled);
      } catch (error) {
        this.report(sweeper.name, 0, error);
      } finally {
        this.schedule(sweeper, sweeper.intervalMs); // next run starts after this one ends
      }
    }, delayMs);
    this.timers.set(sweeper.name, timer);
  }
}
```

Ahora el servicio de pedidos los conecta. La purga borra las claves de idempotencia expiradas en lotes de 5000 con una pausa entre lotes, para que la base de datos nunca vea una sola transacción enorme, y se detiene antes cuando el servicio se apaga.

```typescript
interface Db {
  query(sql: string, params?: unknown[]): Promise<{ rowCount: number }>;
}

interface CustomerProfile { customerId: string; tier: "standard" | "gold"; defaultAddressId: string }

declare const db: Db;
declare const metrics: { gauge(name: string, value: number): void; count(name: string, value: number): void };

const sleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

export const profileCache = new BoundedTtlCache<string, CustomerProfile>(50_000, 10 * 60_000);

const purgeIdempotencyKeys: Sweeper = {
  name: "idempotency-keys",
  intervalMs: 5 * 60_000,
  async sweep(signal) {
    const batchSize = 5_000;
    let total = 0;
    while (!signal.aborted) {
      const { rowCount } = await db.query(
        `DELETE FROM idempotency_keys
          WHERE id IN (
            SELECT id FROM idempotency_keys
            WHERE created_at < now() - interval '48 hours'
            ORDER BY created_at
            LIMIT $1)`,
        [batchSize],
      );
      total += rowCount;
      if (rowCount < batchSize) break;
      await sleep(250); // let replication and other queries catch up
    }
    return total;
  },
};

const abandonedCarts: Sweeper = {
  name: "abandoned-carts",
  intervalMs: 60 * 60_000,
  async sweep() {
    // Archive first, then delete: carts feed a marketing report kept for 90 days.
    await db.query(`INSERT INTO cart_archive SELECT * FROM carts WHERE updated_at < now() - interval '30 days' ON CONFLICT DO NOTHING`);
    const { rowCount } = await db.query(`DELETE FROM carts WHERE updated_at < now() - interval '30 days'`);
    return rowCount;
  },
};

const janitor = new Janitor([purgeIdempotencyKeys, abandonedCarts], (name, recycled, error) => {
  metrics.count(`janitor.${name}.recycled`, recycled);
  if (error) console.error(`janitor ${name} failed`, error);
});

janitor.start();
setInterval(() => metrics.gauge("profile_cache.size", profileCache.size), 30_000).unref();
process.once("SIGTERM", () => janitor.stop());
```

Los registros se gestionan fuera del código. El servicio escribe en la salida estándar, y el entorno de ejecución de contenedores acota los archivos de registro locales (por ejemplo, el driver `json-file` de Docker con las opciones `max-size` y `max-file`), mientras un enviador de registros los reenvía a un almacén central con una política de retención de 30 días. En un host tradicional, `logrotate` o los límites de tamaño del journal de systemd juegan el mismo papel. Sea cual sea el mecanismo, se configura una vez, en código o configuración bajo control de versiones, no lo recuerda una persona.

## Cuándo usarlo

- Cualquier servicio o almacén de datos de larga duración. En la práctica, esto es un valor predeterminado, no una opción.
- Funcionalidades que registran historial: rastros de auditoría, claves de idempotencia, registros de eventos, notificaciones, sesiones.
- Cachés dentro del proceso y tablas de memoización, que necesitan límites de tamaño y de edad desde el primer día.
- Sistemas que escriben archivos de forma local: registros, cargas, exportaciones, archivos de trabajo temporales.
- Sistemas que deben cumplir reglas de protección de datos, donde borrar los datos a tiempo es un requisito legal además de operativo.

## Cuándo no usarlo

- Procesos de vida corta, como un proceso por lotes o la invocación de una función serverless, donde el entorno de ejecución descarta todo al final. Sus salidas externas aun así necesitan retención.
- Datos que deben conservarse para siempre por diseño, como un libro contable inmutable o un almacén de eventos que es el sistema de registro. Planifica el crecimiento de capacidad y niveles de archivo en lugar del borrado.
- Cuando un servicio gestionado ya hace cumplir la retención por ti (por ejemplo, un broker de mensajes con un periodo de retención configurado). No construyas una segunda purga en conflicto; solo supervisa la primera.
- Prototipos tempranos que se descartarán. Anota los acumuladores igualmente, para que la lista exista cuando el prototipo sobreviva.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| El sistema puede ejecutarse indefinidamente sin limpieza manual | Los procesos de purga añaden carga y necesitan ajuste para evitar la contención de candados |
| Elimina una clase de interrupciones de combustión lenta (discos llenos, crecimiento de memoria) | Borrar datos es irreversible; una regla equivocada pierde información |
| Mantiene rápidas las consultas al mantener pequeñas las tablas | Las reglas de retención necesitan el acuerdo de las personas dueñas del negocio y de lo legal |
| Reduce el acceso humano arriesgado a producción | Más procesos en segundo plano que supervisar, probar y mantener en ejecución |
| Hace predecible la planificación de capacidad | Las cachés acotadas tienen tasas de aciertos más bajas que las no acotadas |

La tensión central está entre conservar los datos y mantener sano el sistema. Cada fila, línea de registro y entrada de caché se conservó porque alguien podría necesitarla; cada una también cuesta disco, memoria y tiempo de consulta para siempre. Resuélvela con políticas de retención explícitas por tipo de dato, archivando en almacenamiento más barato donde el historial importe, y con recicladores que se supervisen con la misma seriedad que las funcionalidades que crean los datos.

## Notas de implementación

- **Purga en lotes pequeños.** Un solo `DELETE` enorme puede bloquear una tabla, inflar el registro de transacciones y retrasar las réplicas. Borra unos cuantos miles de filas a la vez, haz una pausa y repite.
- **Prefiere eliminar particiones para los datos de series de tiempo.** Particionar por día o por mes convierte la purga en eliminar una partición, lo que es casi instantáneo. El particionamiento declarativo de PostgreSQL lo admite directamente.
- **Usa la expiración integrada donde exista.** Los índices TTL de MongoDB, `EXPIRE` de Redis y las reglas de ciclo de vida del almacenamiento de objetos reciclan datos sin procesos personalizados.
- **Supervisa el reciclador, no solo el recurso.** Mide la edad de la fila más antigua y el recuento de elementos purgados por ejecución. De lo contrario, un conserje que deja de ejecutarse es invisible hasta que se llena el disco.
- **Evita las ejecuciones solapadas.** Programa la siguiente ejecución después de que termine la anterior, como hace el ejemplo, y usa un candado distribuido o la [Elección de líder](../elección-de-líder/) si muchas instancias comparten una base de datos.
- **Acota cada estructura en memoria.** Los mapas usados como cachés, las colas de reintentos y los búferes por cliente necesitan límites. Un [Mamparo](../mamparo/) limita la concurrencia; el estado estable limita el crecimiento.
- **Prueba viajando en el tiempo.** Inyecta un reloj en las cachés y ejecuta los procesos de purga contra una base de datos sembrada con filas «antiguas». Las pruebas de resistencia largas a ritmos acelerados también revelan el crecimiento.
- **Distínguelo de la estabilidad estática.** La [Estabilidad estática](../estabilidad-estática/) significa que un sistema sigue funcionando cuando falla una dependencia, sin necesidad de cambiar; el estado estable significa que sigue funcionando a medida que pasa el tiempo, sin necesidad de que lo atiendan. Ambos reducen las sorpresas, a lo largo de ejes distintos.

## Usos conocidos

- *Release It!* de Michael Nygard presenta Steady State como un patrón de estabilidad, con la purga de datos, la rotación de registros y los límites de caché como sus ejemplos principales.
- Los productos de bases de datos incluyen mecanismos de retención: los índices TTL de MongoDB, la expiración de claves de Redis, el TTL por fila de Apache Cassandra y la eliminación de particiones en PostgreSQL.
- Los almacenes de objetos como Amazon S3 ofrecen reglas de ciclo de vida que expiran o archivan objetos por edad.
- Las distribuciones de Linux incluyen `logrotate`, y systemd-journald hace cumplir límites de tamaño y de edad sobre el journal.
- Kubernetes rota los registros de los contenedores en los nodos y recolecta como basura las imágenes sin uso y los contenedores terminados.

## Patrones relacionados

- [Estabilidad estática](../estabilidad-estática/): estabilidad ante el fallo de dependencias, mientras que el estado estable es estabilidad a lo largo del tiempo.
- [Mamparo](../mamparo/): acota el uso concurrente de recursos, complementando los límites del estado estable sobre los recursos acumulados.
- [Monitorización de extremos de salud](../monitorización-de-extremos-de-salud/): puede mostrar la salud del reciclador, como el retraso de la purga o el uso del disco.
- [Caché lateral](../caché-lateral/): las cachés que introduce necesitan límites de tamaño y TTL para mantenerse estables.
- [Clave de idempotencia](../clave-de-idempotencia/): guarda claves que deben expirar, una fuente común de crecimiento sin límite.
- [Temporizador de vigilancia](../temporizador-de-vigilancia/): detecta los procesos que dejan de avanzar, un fallo lenta distinta.
- [Descarte de carga](../descarte-de-carga/): limita el trabajo entrante, mientras que el estado estable limita el estado retenido.

## Referencias y lecturas adicionales

- Michael T. Nygard, *Release It! Design and Deploy Production-Ready Software*, 2.ª edición, Pragmatic Bookshelf, 2018, capítulo «Stability Patterns», sección «Steady State». <https://pragprog.com/titles/mnee2/release-it-second-edition/>
- Michael T. Nygard, *Release It! Design and Deploy Production-Ready Software*, 1.ª edición, Pragmatic Bookshelf, 2007.
- Betsy Beyer, Chris Jones, Jennifer Petoff y Niall Richard Murphy (editores), *Site Reliability Engineering*, O'Reilly, 2016, capítulo 5, «Eliminating Toil». <https://sre.google/sre-book/eliminating-toil/>
- Colm MacCárthaigh, «Reliability, constant work, and a good cup of coffee», Amazon Builders' Library. <https://aws.amazon.com/builders-library/reliability-and-constant-work/>
- Documentación de MongoDB, «TTL Indexes». <https://www.mongodb.com/docs/manual/core/index-ttl/>
- Documentación de Redis, comando `EXPIRE`. <https://redis.io/docs/latest/commands/expire/>
- Documentación de PostgreSQL, «Table Partitioning». <https://www.postgresql.org/docs/current/ddl-partitioning.html>
- Amazon S3 User Guide, «Managing the lifecycle of objects». <https://docs.aws.amazon.com/AmazonS3/latest/userguide/object-lifecycle-mgmt.html>
- Wikipedia, «Log rotation». <https://en.wikipedia.org/wiki/Log_rotation>
