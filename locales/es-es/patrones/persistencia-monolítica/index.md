---
title: Persistencia monolítica
slug: persistencia-monolítica
category: anti-patterns
kind: anti-pattern
summary: Guardar en un solo almacén de datos cada tipo de dato que produce una aplicación, así que cargas de trabajo sin relación compiten por los mismos recursos y ninguna obtiene el almacenamiento que necesita.
aliases:
  - Una base de datos para todo
  - Un solo almacén para todo
  - Monolithic Persistence
  - One Database for Everything
  - Single Store Fits All
tags:
  - performance
  - cloud
  - data-storage
  - scalability
related:
  - persistencia-políglota
  - base-de-datos-ocupada
  - base-de-datos-compartida
  - base-de-datos-por-servicio
  - segregación-de-responsabilidades-de-comandos-y-consultas
  - bandeja-de-salida-transaccional
  - vista-materializada
  - fragmentación
---
# Persistencia monolítica

## Resumen

La persistencia monolítica significa poner todos los datos de una aplicación, sin importar su forma, su volumen ni su patrón de acceso, en un solo almacén de datos, normalmente la [base de datos relacional](https://en.wikipedia.org/wiki/Relational_database) con la que empezó el equipo. Los pedidos, los logs de auditoría, el estado de las sesiones, los eventos de clickstream, los documentos subidos y los índices de búsqueda comparten un solo conjunto de núcleos de CPU, un disco, un gestor de bloqueos y un límite de conexiones. El almacén se convierte en un cuello de botella, y una ráfaga de escrituras baratas y de poco valor (líneas de log, telemetría) puede hacer lentas las caras y de mucho valor (los checkouts).

## También conocido como

El nombre viene del catálogo de antipatrones de rendimiento de Azure de Microsoft. Los equipos lo describen como «una base de datos para todo», «la base de datos es el punto de integración» o simplemente «el gran Postgres». Se solapa con el estilo de integración de [Base de datos compartida](../base-de-datos-compartida/), pero el énfasis es distinto: la base de datos compartida trata de varias aplicaciones que se acoplan mediante un solo esquema, mientras que la persistencia monolítica trata de una sola aplicación que fuerza cargas de trabajo muy distintas en un solo almacén.

## Síntomas

- **Funcionalidades sin relación se ralentizan entre sí.** La latencia del checkout sube cada vez que se ejecuta el trabajo de analítica del equipo de marketing, o cuando una ráfaga de logs sigue a un despliegue.
- **La base de datos es el recurso más caliente en cada incidente.** La CPU, las operaciones de E/S por segundo o el rendimiento de escritura del log están al tope, y aun así ninguna consulta individual parece cara.
- **Algunas tablas crecen mucho más rápido que el resto.** Una tabla `audit_log` o `events` guarda el 95 % de las filas y la mayor parte del tráfico de escritura, mientras que las tablas centrales del negocio son pequeñas.
- **Contención de bloqueos y latches.** Las esperas en el log de transacciones, en las páginas de índices o en los bloqueos de filas aparecen en las estadísticas de espera de la base de datos durante los picos.
- **Datos incómodos con la forma equivocada.** Objetos binarios grandes guardados en columnas de tablas, blobs JSON consultados con escaneos completos, datos de series de tiempo indexados por una marca de tiempo siempre creciente y búsqueda de texto completo hecha con `LIKE '%term%'`.
- **Escalar significa una máquina más grande.** La única palanca que alguien usa es el escalado vertical de la única base de datos, y cada paso cuesta más que el anterior.

## Causas

- **Empezó pequeña.** Una sola base de datos relacional es un valor predeterminado sensato para un producto nuevo. Cada tipo nuevo de dato se añadió ahí porque la cadena de conexión ya existía.
- **Las transacciones parecen más seguras.** Escribir el pedido y su entrada de auditoría en la misma transacción da una consistencia fuerte a la que nadie quiere renunciar, aunque la entrada de auditoría no la necesite.
- **Miedo operativo a la tecnología nueva.** Operar un segundo almacén significa copias de seguridad, monitorización, control de acceso y conocimiento de guardia para algo nuevo.
- **Nadie es dueño del modelo de datos en su conjunto.** Las funcionalidades añaden tablas de forma independiente; nadie se detiene a preguntar qué datos van juntos.
- **Necesidades de informes atendidas en el almacén operativo.** Los analistas consultan producción de forma directa porque no hay un data warehouse ni una réplica de lectura.

## Consecuencias

- **Contención entre cargas de trabajo.** Las escrituras de alto volumen y poco valor comparten el log de transacciones, el buffer pool y el presupuesto de E/S con las transacciones críticas.
- **Almacenamiento desajustado.** Los motores relacionales son excelentes para los registros transaccionales y una mala inversión para los blobs, las series de tiempo de solo añadir o la búsqueda. Pagas precios premium para guardar datos en una forma que los sirve mal.
- **Opciones de escalado limitadas.** No puedes escalar la carga de trabajo de auditoría de forma independiente de la de pedidos. Todo escala junto, o nada escala.
- **Radio de impacto más grande.** Una migración descontrolada, un bloqueo largo o un disco lleno por los logs tumba toda la aplicación.
- **Mantenimiento más lento.** Las copias de seguridad, las restauraciones, las reconstrucciones de índices y las migraciones de esquema tardan más porque la base de datos guarda muchos más datos de los que necesita el dominio central.

## Ejemplo

Una tienda en línea registra cada pedido, una entrada en el registro de auditoría y un evento de analítica por cada checkout. Los tres van a la misma base de datos relacional, en la misma transacción.

```typescript
import { Pool, type PoolClient } from "pg";

interface Order {
  id: string;
  customerId: string;
  lines: { sku: string; quantity: number; unitPriceCents: number }[];
}

const db = new Pool({ connectionString: process.env.DATABASE_URL, max: 20 });

export async function placeOrder(order: Order, requestMeta: { ip: string; userAgent: string }): Promise<void> {
  const client: PoolClient = await db.connect();
  try {
    await client.query("BEGIN");
    await client.query("INSERT INTO orders (id, customer_id, status) VALUES ($1, $2, 'placed')", [order.id, order.customerId]);
    for (const line of order.lines) {
      await client.query(
        "INSERT INTO order_lines (order_id, sku, quantity, unit_price_cents) VALUES ($1, $2, $3, $4)",
        [order.id, line.sku, line.quantity, line.unitPriceCents],
      );
    }
    // Audit trail: append-only, kept for seven years, rarely read.
    await client.query(
      "INSERT INTO audit_log (entity, entity_id, action, payload, at) VALUES ('order', $1, 'placed', $2, now())",
      [order.id, JSON.stringify(order)],
    );
    // Clickstream analytics: high volume, read only by nightly reports.
    await client.query(
      "INSERT INTO analytics_events (type, customer_id, ip, user_agent, payload, at) VALUES ('checkout', $1, $2, $3, $4, now())",
      [order.customerId, requestMeta.ip, requestMeta.userAgent, JSON.stringify(order)],
    );
    await client.query("COMMIT");
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}
```

La misma tabla `analytics_events` también recibe vistas de página, consultas de búsqueda e impresiones de productos de otros endpoints, decenas de miles de filas por minuto. Durante una venta especial, el log de transacciones se llena de inserciones de analítica, la transacción del pedido espera detrás de ellas y la latencia del checkout se triplica. Un informe nocturno que escanea `analytics_events` saca las tablas de pedidos de la caché de búfer, así que los primeros checkouts de la mañana también son lentos.

## Solución refactorizada

Separa los datos según cómo se usan, y dale a cada tipo un almacén que le quede. Esto es la [Persistencia políglota](../persistencia-políglota/) aplicada en respuesta a un problema medido. Mantén relacional el núcleo transaccional; mueve a otro sitio los datos de solo añadir, de alto volumen o con una forma distinta.

```typescript
import { Pool } from "pg";

interface Order {
  id: string;
  customerId: string;
  lines: { sku: string; quantity: number; unitPriceCents: number }[];
}

interface DomainEvent {
  id: string;
  type: string;
  occurredAt: string;
  payload: unknown;
}

// Analytics events go to a stream or log store built for high-volume appends.
interface EventStream {
  publish(topic: string, events: DomainEvent[]): Promise<void>;
}

const orders = new Pool({ connectionString: process.env.ORDERS_DATABASE_URL, max: 20 });

export async function placeOrder(order: Order): Promise<void> {
  const client = await orders.connect();
  try {
    await client.query("BEGIN");
    await client.query("INSERT INTO orders (id, customer_id, status) VALUES ($1, $2, 'placed')", [order.id, order.customerId]);
    await client.query(
      `INSERT INTO order_lines (order_id, sku, quantity, unit_price_cents)
       SELECT $1, l.sku, l.quantity, l.unit_price_cents
       FROM jsonb_to_recordset($2::jsonb) AS l(sku text, quantity int, unit_price_cents int)`,
      [order.id, JSON.stringify(order.lines.map((l) => ({ sku: l.sku, quantity: l.quantity, unit_price_cents: l.unitPriceCents })))],
    );
    // One small outbox row replaces the audit and analytics inserts.
    await client.query(
      "INSERT INTO outbox (id, type, payload) VALUES (gen_random_uuid(), 'OrderPlaced', $1)",
      [JSON.stringify(order)],
    );
    await client.query("COMMIT");
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}

// A relay drains the outbox to the event stream. Audit and analytics consumers
// subscribe and write to their own stores (object storage, a columnar warehouse).
export async function relayOutbox(stream: EventStream, batchSize = 500): Promise<number> {
  const client = await orders.connect();
  try {
    await client.query("BEGIN");
    const { rows } = await client.query<{ id: string; type: string; payload: unknown; created_at: Date }>(
      "SELECT id, type, payload, created_at FROM outbox ORDER BY created_at LIMIT $1 FOR UPDATE SKIP LOCKED",
      [batchSize],
    );
    if (rows.length > 0) {
      await stream.publish(
        "orders",
        rows.map((r) => ({ id: r.id, type: r.type, occurredAt: r.created_at.toISOString(), payload: r.payload })),
      );
      await client.query("DELETE FROM outbox WHERE id = ANY($1::uuid[])", [rows.map((r) => r.id)]);
    }
    await client.query("COMMIT");
    return rows.length;
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}
```

Los eventos de vistas de página y de búsquedas, que de entrada nunca necesitaron una transacción, se saltan la base de datos por completo: esos endpoints publican directo en el stream de eventos. Aguas abajo:

- **El consumidor de auditoría** escribe los eventos en un almacenamiento de objetos inmutable y de solo añadir, particionado por fecha, con una política de retención que coincide con el requisito de siete años. Es barato, durable y nunca compite con los checkouts.
- **El consumidor de analítica** carga los eventos en un data warehouse columnar donde se ejecutan los informes nocturnos, lejos de la base de datos operativa.
- **El estado de las sesiones** se traslada a un almacén de clave-valor con expiración, y las imágenes de los productos se trasladan de una columna `bytea` a un almacenamiento de objetos detrás de una red de entrega de contenido.

La [Bandeja de salida transaccional](../bandeja-de-salida-transaccional/) conserva la garantía que importa (un pedido nunca se registra sin su evento) mientras saca los datos pesados. Algunas pautas para la migración:

- **Mide antes de dividir.** Usa las estadísticas de la base de datos para encontrar qué tablas reciben más escrituras, E/S y almacenamiento. Mueve primero la carga de trabajo más grande y menos transaccional.
- **Pregunta qué consistencia necesita en realidad cada dato.** La auditoría y la analítica suelen tolerar segundos de retraso. Las reservas de inventario normalmente no.
- **Cuenta el coste operativo.** Cada almacén nuevo necesita copias de seguridad, monitorización, seguridad y experiencia. Dos o tres almacenes bien elegidos a menudo le ganan a siete.
- **Separa también las lecturas.** Cuando el problema son las consultas de informes, una réplica de lectura o una [Vista materializada](../vista-materializada/) puede bastar, sin cambiar dónde se escriben los datos. La [Segregación de responsabilidades de comandos y consultas](../segregación-de-responsabilidades-de-comandos-y-consultas/) formaliza esa división.
- **Particiona dentro de un almacén cuando la forma encaja.** Si el problema es una tabla enorme pero su patrón de acceso le queda al motor, la [Fragmentación](../fragmentación/) o el particionamiento de tablas puede ser más simple que una tecnología nueva.

## Cuándo usarlo

Un solo almacén a menudo es la elección correcta y deliberada:

- **Productos incipientes y equipos pequeños.** Una sola base de datos relacional bien operada es más barata de operar y más fácil de entender que varias. Divide después, cuando las mediciones lo digan.
- **Datos que de verdad necesitan transacciones entre entidades.** Si la ley exige que las entradas de auditoría se confirmen de forma atómica con el cambio que registran, mantenerlas juntas puede ser lo correcto; considera particionar la tabla en su lugar.
- **Volumen modesto y predecible.** Cuando la carga total es una fracción pequeña de la capacidad de la base de datos y el crecimiento es lento, la contención no va a aparecer.
- **Un almacén que ya le queda bien a varias formas.** Las bases de datos modernas ofrecen JSON, búsqueda de texto completo y particionamiento. Usar esas funciones es razonable cuando las cargas de trabajo son pequeñas.

## Cuándo no usarlo

- **Cuando las escrituras de alto volumen y poco valor comparten recursos con las transacciones críticas.** Los logs, la telemetría y los datos de clickstream no deberían competir con los pagos.
- **Cuando los datos tienen una forma claramente distinta.** Los binarios grandes, las series de tiempo, los grafos y los índices de búsqueda tienen cada uno almacenes construidos para ellos.
- **Cuando los requisitos de retención difieren muchísimo.** Siete años de datos de auditoría no deberían ralentizar las copias de seguridad de los pedidos de hoy.
- **Cuando necesitas escalado independiente.** Si una carga de trabajo debe crecer diez veces durante los picos mientras otra se queda plana, sepáralas.
- **Cuando las consultas de informes se ejecutan contra el almacén operativo.** Mueve la analítica a una réplica o a un data warehouse.

## Patrones relacionados

- [Persistencia políglota](../persistencia-políglota/): el patrón positivo; elige los almacenes por tipo de dato y patrón de acceso.
- [Base de datos ocupada](../base-de-datos-ocupada/): un antipatrón hermano sobre poner demasiado procesamiento en la base de datos, que a menudo aparece junto con este.
- [Base de datos compartida](../base-de-datos-compartida/): varias aplicaciones que se integran mediante un solo esquema, un tipo de acoplamiento distinto pero relacionado.
- [Base de datos por servicio](../base-de-datos-por-servicio/): la variante de los microservicios, donde cada servicio es dueño de su propio almacén.
- [Bandeja de salida transaccional](../bandeja-de-salida-transaccional/): conserva un traspaso atómico cuando sacas los datos secundarios del almacén principal.
- [Segregación de responsabilidades de comandos y consultas](../segregación-de-responsabilidades-de-comandos-y-consultas/): separa los modelos de escritura y de lectura, a menudo en almacenes distintos.
- [Vista materializada](../vista-materializada/): precalcula los modelos de lectura para que los informes dejen de pegarle a las tablas transaccionales.
- [Fragmentación](../fragmentación/): reparte los datos de un almacén entre nodos cuando el problema es el volumen y no la forma.

## Referencias y lecturas adicionales

- Microsoft, «Monolithic Persistence antipattern», Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/antipatterns/monolithic-persistence/>
- Microsoft, «Busy Database antipattern», Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/antipatterns/busy-database/>
- Martin Fowler, «PolyglotPersistence», martinfowler.com, 2011. <https://martinfowler.com/bliki/PolyglotPersistence.html>
- Pramod J. Sadalage y Martin Fowler, *NoSQL Distilled: A Brief Guide to the Emerging World of Polyglot Persistence*, Addison-Wesley, 2012.
- Martin Kleppmann, *Designing Data-Intensive Applications*, O'Reilly, 2017. Los capítulos sobre los motores de almacenamiento, la replicación y los datos derivados explican por qué un solo almacén rara vez le queda a cada carga de trabajo.
- Chris Richardson, «Pattern: Database per service», microservices.io. <https://microservices.io/patterns/data/database-per-service.html>
- Chris Richardson, «Pattern: Transactional outbox», microservices.io. <https://microservices.io/patterns/data/transactional-outbox.html>
- Wikipedia, «Polyglot persistence». <https://en.wikipedia.org/wiki/Polyglot_persistence>
