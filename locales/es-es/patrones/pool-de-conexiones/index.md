---
title: Pool de conexiones
slug: pool-de-conexiones
category: data
kind: pattern
summary: Mantén un conjunto acotado de conexiones abiertas a la base de datos o a la red y préstalas a las solicitudes, en lugar de abrir y cerrar una conexión por cada unidad de trabajo.
aliases:
  - Pool de conexiones de base de datos
  - Agrupación de conexiones
  - Connection Pool
  - Database Connection Pool
  - Connection Pooling
tags:
  - performance
  - resource-management
  - databases
  - concurrency
related:
  - pool-de-objetos
  - pool-de-hilos
  - mamparo
  - tiempo-de-espera
  - la-adquisición-de-recursos-es-inicialización
  - contrapresión
  - interruptor-automático
  - arrendamiento
---
# Pool de conexiones

## Resumen

Un pool de conexiones guarda un número pequeño de conexiones ya abiertas a una base de datos u otro servidor y se las presta a quienes llaman durante una unidad de trabajo. Cuando quien llama termina, la conexión vuelve al pool en lugar de cerrarse. El pool limita cuántas conexiones existen, hace esperar a quienes llaman (con un tiempo de espera) cuando todas están ocupadas y reemplaza en silencio las conexiones que se echaron a perder.

## También conocido como

Pool de conexiones de base de datos (database connection pool), agrupación de conexiones (connection pooling). Los pools que viven en un proceso aparte, como PgBouncer para PostgreSQL o ProxySQL para MySQL, se llaman poolers externos o proxies de conexiones.

## Intención

Amortizar el alto costo de establecer conexiones, y limitar el número de conexiones concurrentes que un cliente puede abrir, para que el servidor esté protegido contra la sobrecarga y cada solicitud pague solo por la consulta que ejecuta.

## Problema

Tu servicio de pedidos se ejecuta en Node.js y habla con PostgreSQL. La primera versión abre una conexión al inicio de cada solicitud HTTP y la cierra al final. Con poca carga nadie lo nota.

Luego una campaña de marketing triplica el tráfico. Cada conexión nueva de PostgreSQL significa un handshake TCP, un handshake TLS, autenticación y que el servidor bifurque un proceso de backend nuevo: fácilmente varios milisegundos, más entre regiones. Las solicitudes que necesitan una consulta de 1 milisegundo ahora pasan la mayor parte de su tiempo conectándose. Peor aún, no hay límite. Con 800 solicitudes concurrentes el servicio intenta mantener 800 conexiones; el `max_connections` de la base de datos es 200, así que el resto falla con «too many clients». Cada una de las ocho instancias del servicio tiene el mismo comportamiento, y compiten por los mismos 200 lugares. La base de datos, que ahora ejecuta cientos de procesos que en su mayoría esperan, se vuelve lenta para todos, incluidos los procesos de informes que no tenían nada que ver con la campaña.

Aquí hay dos problemas enredados: conectarse es caro, y conectarse sin límite es peligroso. Un pool de conexiones atiende ambos.

## Contexto y fuerzas

- **Las conexiones son caras de crear.** Los viajes de ida y vuelta por la red, el cifrado, la autenticación y la asignación de procesos o memoria del lado del servidor se van sumando.
- **Las conexiones también son caras de mantener.** Cada conexión abierta consume memoria en el servidor; PostgreSQL le dedica un proceso a cada una.
- **Los servidores tienen límites duros.** La base de datos rechaza las conexiones que pasan de su máximo configurado, y se degrada mucho antes de eso.
- **La demanda llega en ráfagas.** Los picos de tráfico deberían formarse brevemente en cola, no fallar al instante ni multiplicar las conexiones.
- **Las conexiones se vuelven obsoletas.** Los firewalls cortan las conexiones inactivas, los servidores se reinician y las conmutaciones por error mueven el primario.
- **Las conexiones llevan estado.** Los ajustes de sesión, las tablas temporales, las transacciones abiertas y las sentencias preparadas pueden filtrarse de quien toma prestado a quien sigue.

## Solución

Crea las conexiones por adelantado (o de forma perezosa, hasta un límite) y guárdalas en un pool. Quienes llaman **adquieren** una conexión, la usan y la **liberan**. El pool hace cumplir:

- **Un tamaño máximo.** No existen más de `max` conexiones a la vez.
- **Una cola de espera con un tiempo de espera.** Cuando todas las conexiones están ocupadas, quienes llaman esperan en orden de llegada; si ninguna se libera dentro de `acquireTimeoutMs`, quien llama recibe un error en lugar de esperar para siempre.
- **Validación.** Antes de prestarla o de forma periódica, el pool revisa que una conexión siga viva, y la descarta si no.
- **Desalojo por inactividad y tiempo de vida máximo.** Las conexiones inactivas demasiado tiempo, o más viejas que un tiempo de vida fijado, se cierran y se reemplazan, para que el pool se encoja después de las ráfagas y recoja los cambios de DNS o de conmutación por error.
- **Reinicio al devolverla.** La conexión vuelve a un estado limpio, por ejemplo, revirtiendo una transacción abierta.

Los participantes son:

- **Pool**: es dueño de las conexiones, los límites y la cola de espera.
- **Fábrica de conexiones**: crea, valida y destruye conexiones.
- **Conexión del pool**: la conexión real, más metadatos como el momento de creación y el último uso.
- **Prestatario**: el manejador de solicitudes o el proceso que necesita una conexión para una unidad de trabajo.

Un pool de conexiones es una especialización del patrón [Pool de objetos](../pool-de-objetos/) para un tipo de objeto con propiedades particulares: costoso de crear, frágil, con estado y limitado por un servidor remoto. También es una especie de [Mamparo](../mamparo/), porque su tamaño máximo limita cuánto de la base de datos puede consumir cualquier servicio. Es distinto de un [Pool de hilos](../pool-de-hilos/), que agrupa trabajadores que ejecutan tareas; un pool de conexiones agrupa los canales por los que esos trabajadores se comunican.

## Estructura

```mermaid
sequenceDiagram
    participant H as Request handler
    participant P as Pool
    participant F as Connection factory
    participant DB as Database
    H->>P: acquire()
    alt idle connection available
        P-->>H: connection
    else below max size
        P->>F: create()
        F->>DB: connect, authenticate
        F-->>P: new connection
        P-->>H: connection
    else pool exhausted
        P-->>P: enqueue waiter (with timeout)
    end
    H->>DB: query
    H->>P: release(connection)
    P-->>P: hand to next waiter or mark idle
```

El manejador nunca abre ni cierra una conexión directamente. Si existe una conexión inactiva, obtiene esa casi sin costo. Si el pool está por debajo de su límite, el pool crea una nueva. Si el pool está lleno, el manejador espera en la fila, y recibe la siguiente conexión liberada o agota su tiempo de espera. La liberación le entrega la conexión directamente a quien espera a continuación o la marca como inactiva.

## Ejemplo

La mayoría de los drivers traen un pool, y deberías usarlo. Escribir uno pequeño muestra dónde están las decisiones importantes. Este pool genérico funciona con cualquier tipo de conexión mediante una fábrica.

```typescript
export interface ConnectionFactory<C> {
  create(): Promise<C>;
  destroy(conn: C): Promise<void>;
  validate(conn: C): Promise<boolean>;
}

export interface PoolOptions {
  max: number;
  acquireTimeoutMs: number;
  idleTimeoutMs: number;
  maxLifetimeMs: number;
}

export class PoolTimeoutError extends Error {
  constructor(waitedMs: number) {
    super(`Timed out after ${waitedMs} ms waiting for a connection`);
    this.name = "PoolTimeoutError";
  }
}

interface Entry<C> { conn: C; createdAt: number; lastUsedAt: number }
interface Waiter<C> { resolve: (e: Entry<C>) => void; reject: (err: Error) => void; timer: ReturnType<typeof setTimeout> }

export class ConnectionPool<C> {
  private readonly idle: Entry<C>[] = [];
  private readonly waiters: Waiter<C>[] = [];
  private total = 0; // idle + in use + being created
  private readonly reaper: ReturnType<typeof setInterval>;

  constructor(private readonly factory: ConnectionFactory<C>, private readonly options: PoolOptions) {
    this.reaper = setInterval(() => void this.evictIdle(), Math.min(options.idleTimeoutMs, 30_000));
    this.reaper.unref?.();
  }

  async use<T>(work: (conn: C) => Promise<T>): Promise<T> {
    const entry = await this.acquire();
    let healthy = true;
    try {
      return await work(entry.conn);
    } catch (error) {
      healthy = await this.factory.validate(entry.conn).catch(() => false);
      throw error;
    } finally {
      if (healthy) this.release(entry);
      else void this.discard(entry);
    }
  }

  private async acquire(): Promise<Entry<C>> {
    while (this.idle.length > 0) {
      const entry = this.idle.pop()!; // most recently used first keeps hot connections warm
      if (this.expired(entry)) { void this.discard(entry); continue; }
      return entry;
    }
    if (this.total < this.options.max) {
      this.total++;
      try {
        const now = Date.now();
        return { conn: await this.factory.create(), createdAt: now, lastUsedAt: now };
      } catch (error) {
        this.total--;
        throw error;
      }
    }
    return new Promise<Entry<C>>((resolve, reject) => {
      const waiter: Waiter<C> = {
        resolve,
        reject,
        timer: setTimeout(() => {
          const index = this.waiters.indexOf(waiter);
          if (index < 0) return; // already served
          this.waiters.splice(index, 1);
          reject(new PoolTimeoutError(this.options.acquireTimeoutMs));
        }, this.options.acquireTimeoutMs),
      };
      this.waiters.push(waiter);
    });
  }

  private release(entry: Entry<C>): void {
    entry.lastUsedAt = Date.now();
    const waiter = this.waiters.shift();
    if (waiter) {
      clearTimeout(waiter.timer);
      waiter.resolve(entry);
    } else {
      this.idle.push(entry);
    }
  }

  private async discard(entry: Entry<C>): Promise<void> {
    this.total--;
    await this.factory.destroy(entry.conn).catch(() => undefined);
    if (this.waiters.length > 0 && this.total < this.options.max) {
      // Capacity freed while callers wait: create a replacement and hand it over.
      this.total++;
      this.factory.create().then(
        (conn) => { const now = Date.now(); this.release({ conn, createdAt: now, lastUsedAt: now }); },
        () => { this.total--; },
      );
    }
  }

  private expired(entry: Entry<C>): boolean {
    const now = Date.now();
    return now - entry.createdAt > this.options.maxLifetimeMs || now - entry.lastUsedAt > this.options.idleTimeoutMs;
  }

  private async evictIdle(): Promise<void> {
    const keep = this.idle.filter((e) => !this.expired(e));
    const drop = this.idle.filter((e) => this.expired(e));
    this.idle.splice(0, this.idle.length, ...keep);
    await Promise.all(drop.map((e) => this.discard(e)));
  }

  async close(): Promise<void> {
    clearInterval(this.reaper);
    for (const w of this.waiters.splice(0)) { clearTimeout(w.timer); w.reject(new Error("Pool closed")); }
    await Promise.all(this.idle.splice(0).map((e) => this.discard(e)));
  }
}
```

Aquí envuelve la conexión cruda de un driver de base de datos en un servicio de pedidos. El helper `use` garantiza la liberación incluso cuando el trabajo lanza una excepción, que es la propiedad más importante de cualquier API de pool.

```typescript
interface DbConnection {
  query<R>(sql: string, params?: unknown[]): Promise<{ rows: R[] }>;
  end(): Promise<void>;
}
declare function openConnection(url: string): Promise<DbConnection>;

const pool = new ConnectionPool<DbConnection>(
  {
    create: () => openConnection(process.env.DATABASE_URL!),
    destroy: (c) => c.end(),
    validate: async (c) => {
      try { await c.query("SELECT 1"); return true; } catch { return false; }
    },
  },
  { max: 10, acquireTimeoutMs: 2_000, idleTimeoutMs: 60_000, maxLifetimeMs: 30 * 60_000 },
);

export async function getOrderTotal(orderId: string): Promise<number> {
  return pool.use(async (db) => {
    const { rows } = await db.query<{ total_cents: string }>(
      "SELECT sum(quantity * unit_price_cents) AS total_cents FROM order_lines WHERE order_id = $1",
      [orderId],
    );
    return Number(rows[0]?.total_cents ?? 0);
  });
}

export async function placeOrder(orderId: string, customerId: string): Promise<void> {
  await pool.use(async (db) => {
    await db.query("BEGIN");
    try {
      await db.query("INSERT INTO orders (id, customer_id) VALUES ($1, $2)", [orderId, customerId]);
      await db.query("COMMIT");
    } catch (error) {
      await db.query("ROLLBACK"); // never return a connection mid-transaction
      throw error;
    }
  });
}
```

Fíjate en el tamaño: 10, no 100. Con ocho instancias, son 80 conexiones, cómodamente por debajo del límite de la base de datos, y suficientes para saturar una base de datos con un número modesto de núcleos. El tiempo de espera de adquisición de dos segundos convierte el agotamiento del pool en un error rápido y visible que quien llama puede mapear a una respuesta «503 Service Unavailable», en lugar de que las solicitudes se acumulen sin fin.

## Cuándo usarlo

- Cualquier servicio que hable con una base de datos relacional, un servidor de caché u otro protocolo con un establecimiento de conexión caro, bajo carga concurrente.
- Necesitas limitar cuántas conexiones abre cada instancia, para que el total entre todas las instancias se mantenga por debajo del límite del servidor.
- La latencia de las solicitudes importa y el establecimiento de la conexión es una fracción notable de ella.
- Muchas unidades de trabajo cortas (solicitudes web, mensajes de cola) necesitan cada una una conexión brevemente.
- Frente a una base de datos compartida por muchos clientes, como un pooler externo, para multiplexar miles de conexiones de clientes sobre unos cuantos cientos de conexiones del servidor.

## Cuándo no usarlo

- Scripts de vida corta y herramientas de línea de comandos que ejecutan una consulta y terminan; una sola conexión es más simple.
- Funciones serverless con muchas instancias de vida corta: un pool en proceso por instancia multiplica las conexiones; usa un pooler externo o una API de datos en su lugar.
- Protocolos que multiplexan muchas solicitudes sobre una conexión, como HTTP/2 o gRPC; una o unas cuantas conexiones de larga duración suelen bastar, y las bibliotecas cliente las gestionan.
- Cargas de trabajo que necesitan estado de sesión dedicado durante mucho tiempo, como una migración de larga duración o una suscripción `LISTEN`; usa una conexión dedicada fuera del pool.
- Como solución para consultas lentas. Un pool más grande frente a una base de datos saturada lo vuelve todo más lento; corrige las consultas o escala la base de datos.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Quita el establecimiento de la conexión del camino de la solicitud | Las conexiones inactivas retienen recursos del servidor aunque no se usen |
| Limita la carga sobre el servidor por instancia cliente | Un pool mal dimensionado deja sin conexiones a quienes llaman o sobrecarga el servidor |
| Pone brevemente en cola las ráfagas en lugar de hacerlas fallar | La espera agrega latencia que puede ser difícil de ver sin métricas |
| Reemplaza de forma transparente las conexiones rotas | El estado de sesión puede filtrarse entre prestatarios si no se reinicia |
| Da un punto natural para las métricas y la contrapresión | Las conexiones fugadas (nunca liberadas) agotan el pool lenta y silenciosamente |

La tensión central es el tamaño del pool. Demasiado pequeño y las solicitudes hacen cola mientras la base de datos está inactiva; demasiado grande y la base de datos pasa su tiempo cambiando de contexto entre cientos de sesiones que en su mayoría esperan, lo que hace más lenta cada consulta. La lección contraintuitiva, bien explicada en el artículo «About Pool Sizing» del proyecto HikariCP, es que una base de datos está limitada por sus núcleos de CPU y sus discos, así que el número total óptimo de conexiones activas es pequeño, a menudo unas cuantas veces el número de núcleos. Usa la [ley de Little](https://en.wikipedia.org/wiki/Little%27s_law) para una primera estimación (las conexiones necesarias son aproximadamente la tasa de solicitudes por el tiempo promedio que cada solicitud retiene una conexión), luego mide el tiempo de espera de adquisición y la carga de la base de datos y ajusta.

## Notas de implementación

- **Libera siempre en un `finally`.** Una API `use(fn)` o con callbacks, en el espíritu de [La adquisición de recursos es inicialización](../la-adquisición-de-recursos-es-inicialización/), previene las fugas mejor que `acquire` y `release` sueltos. Activa la detección de fugas (una advertencia cuando una conexión se retiene más de un umbral) en desarrollo.
- **Fija un tiempo de espera de adquisición.** Esperar para siempre convierte los problemas de la base de datos en agotamiento de hilos o de memoria en tu servicio. Combínalo con un [Tiempo de espera](../tiempo-de-espera/) para la consulta.
- **Presupuesta las conexiones de forma global.** Suma `max` entre todas las instancias, los trabajadores y los procesos en segundo plano, y mantenlo por debajo del límite del servidor con margen para la administración y las migraciones.
- **Fija un tiempo de vida máximo más corto que los tiempos de espera de la infraestructura.** Los balanceadores de carga, las puertas de enlace NAT y los firewalls cortan en silencio las conexiones inactivas. Retirar las conexiones antes de eso, y después de las conmutaciones por error, evita errores de «connection reset» en la primera consulta.
- **Reinicia el estado de sesión.** Revierte las transacciones abiertas y reinicia los ajustes de sesión al devolverla. Los poolers externos en modo de transacción no pueden preservar características de sesión como las sentencias preparadas a nivel de sesión o los candados consultivos, lo que sorprende a muchos equipos.
- **Vigila las métricas.** Rastrea los conteos de activas, inactivas y pendientes, el tiempo de espera de adquisición y los tiempos agotados. Un tiempo de espera creciente con una base de datos inactiva significa que el pool es demasiado pequeño; un tiempo de espera creciente con una base de datos ocupada significa que el pool no es el problema.
- **Protege el pool de una dependencia lenta.** Los pools separados para distintas bases de datos o cargas de trabajo actúan como mamparos; un [Interruptor automático](../interruptor-automático/) impide que quienes llaman hagan cola esperando una base de datos que está caída.
- **Usa el pool como señal de contrapresión.** Cuando la adquisición agota su tiempo, desecha carga río arriba en lugar de reintentar de inmediato, como se describe en [Contrapresión](../contrapresión/).

## Usos conocidos

- HikariCP es el pool de conexiones predeterminado en Spring Boot para JDBC.
- node-postgres proporciona `pg.Pool` con ajustes de `max`, tiempo de espera por inactividad y tiempo de espera de conexión.
- ADO.NET agrupa automáticamente las conexiones por cadena de conexión en SQL Server y otros proveedores.
- PgBouncer y Amazon RDS Proxy agrupan y multiplexan las conexiones de PostgreSQL fuera de la aplicación.
- El paquete `database/sql` de Go gestiona un pool dentro de cada manejador `sql.DB`, configurado con `SetMaxOpenConns` y `SetConnMaxLifetime`.

## Patrones relacionados

- [Pool de objetos](../pool-de-objetos/): el patrón general; un pool de conexiones agrega validación, tiempos de vida y límites del lado del servidor.
- [Pool de hilos](../pool-de-hilos/): agrupa trabajadores en lugar de conexiones; dimensiona ambos juntos, ya que cada trabajador ocupado puede retener una conexión.
- [Mamparo](../mamparo/): los pools separados por carga de trabajo aíslan las fallas y la contención.
- [Tiempo de espera](../tiempo-de-espera/): acota tanto la espera por una conexión como la consulta que se ejecuta en ella.
- [La adquisición de recursos es inicialización](../la-adquisición-de-recursos-es-inicialización/): ata la liberación de la conexión al alcance, previniendo fugas.
- [Contrapresión](../contrapresión/): un pool agotado es una señal para frenar a los productores.
- [Interruptor automático](../interruptor-automático/): deja de esperar a una base de datos que está fallando.
- [Arrendamiento](../arrendamiento/): un préstamo con límite de tiempo, que es en lo que se convierte en la práctica una conexión prestada con detección de fugas.

## Referencias y lecturas adicionales

- Brian Goetz, Tim Peierls, Joshua Bloch, Joseph Bowbeer, David Holmes y Doug Lea, *Java Concurrency in Practice*, Addison-Wesley, 2006. El capítulo 5 muestra cómo los semáforos de conteo acotan los pools de recursos como los pools de conexiones.
- Brett Wooldridge, «About Pool Sizing», wiki de HikariCP. <https://github.com/brettwooldridge/HikariCP/wiki/About-Pool-Sizing>
- Documentación de node-postgres, «Pooling». <https://node-postgres.com/features/pooling>
- Documentación de PgBouncer. <https://www.pgbouncer.org/>
- Microsoft, «SQL Server connection pooling (ADO.NET)». <https://learn.microsoft.com/en-us/dotnet/framework/data/adonet/sql-server-connection-pooling>
- Michael T. Nygard, *Release It! Design and Deploy Production-Ready Software*, 2.ª edición, Pragmatic Bookshelf, 2018. Analiza los hilos bloqueados y el agotamiento de los pools de recursos como antipatrones de estabilidad. <https://pragprog.com/titles/mnee2/release-it-second-edition/>
- Documentación de PostgreSQL, «Connections and Authentication» (`max_connections`). <https://www.postgresql.org/docs/current/runtime-config-connection.html>
- Wikipedia, «Connection pool». <https://en.wikipedia.org/wiki/Connection_pool>
