---
title: Problema de consultas N+1
slug: problema-de-consultas-n-1
category: anti-patterns
kind: anti-pattern
summary: El código carga una lista con una consulta y después ejecuta una consulta más por cada elemento para cargar los datos relacionados, así que una página que debería costar uno o dos viajes de ida y vuelta a la base de datos cuesta cientos.
aliases:
  - Selects N+1
  - Problema N+1
  - N+1 Query Problem
  - N+1 Selects
  - SELECT N+1
  - N+1 Problem
tags:
  - performance
  - databases
  - orm
  - data-access
related:
  - e-s-conversadora
  - obtención-innecesaria
  - carga-diferida
  - base-de-datos-ocupada
  - mapeador-de-datos
  - registro-activo
  - mapa-de-identidad
  - solicitud-por-lotes
---
# Problema de consultas N+1

## Resumen

El problema de consultas N+1 ocurre cuando obtienes una lista de N registros padre con una consulta, después la recorres y emites una consulta separada por cada uno para cargar los datos relacionados. Una consulta se convierte en N+1, y cada una de esas consultas paga un [viaje de ida y vuelta](https://en.wikipedia.org/wiki/Round-trip_delay) completo por la red más el análisis y la planificación en la base de datos. Es el bug de rendimiento más común en las aplicaciones que usan una biblioteca de [mapeo objeto-relacional](https://en.wikipedia.org/wiki/Object%E2%80%93relational_mapping) (ORM), porque la carga diferida hace invisibles en el código las consultas extra.

## También conocido como

Selects N+1, SELECT N+1 o simplemente «el N+1». Algunas personas lo escriben «1+N», que refleja mejor el orden: una consulta para la lista, después N para los detalles. Es la forma específica de las bases de datos, y la más frecuente, de la [E/S conversadora](../e-s-conversadora/).

## Síntomas

- **Cantidades de consultas que escalan con el tamaño de la página.** Una página que muestra 20 pedidos ejecuta 21 consultas; con 200 pedidos ejecuta 201. El tiempo de respuesta crece de forma lineal con el número de filas mostradas.
- **Sentencias repetidas y casi idénticas en el log.** `SELECT * FROM customers WHERE id = $1` aparece cientos de veces por solicitud con parámetros distintos.
- **Rápido en desarrollo, lento en producción.** Las bases de datos locales con diez filas y latencia de menos de un milisegundo esconden el coste. Los datos de producción y una base de datos en otra zona de disponibilidad lo exponen.
- **Cada consulta individual es rápida.** Los logs de consultas lentas no muestran nada, porque cada consulta tarda un milisegundo. El tiempo está en la cantidad, no en ninguna sentencia en particular.
- **Trazas de la monitorización del rendimiento de aplicaciones (APM) con forma de peine.** La vista de una traza muestra un span acompañado de una larga fila de spans de base de datos diminutos e idénticos.
- **Plantillas o serializadores que disparan consultas.** El acceso a datos ocurre mientras se renderiza una vista o se serializa JSON, porque un acceso a una propiedad como `order.customer.name` se carga de forma diferida.

## Causas

- **Carga diferida por defecto.** Muchos ORM implementan la [Carga diferida](../carga-diferida/): los objetos relacionados se cargan en el primer acceso. Esto mantiene simple el código simple y esconde la consulta dentro de un getter de propiedad. El código que parece un bucle sobre la memoria es un bucle sobre la red.
- **Pensar un objeto a la vez.** Las bases de datos relacionales funcionan mejor sobre conjuntos. El código que procesa un objeto a la vez, un síntoma del [desajuste de impedancia objeto-relacional](https://en.wikipedia.org/wiki/Object%E2%80%93relational_impedance_mismatch), convierte una operación de conjuntos en un bucle.
- **Código en capas que esconde el acceso a datos.** Un método de repositorio `findCustomer(id)` es perfectamente razonable por sí solo. Llamado dentro de un bucle tres capas más arriba, se convierte en N consultas, y nadie en el punto de llamada lo ve.
- **GraphQL y los serializadores anidados.** Un resolvedor por campo resuelve de forma natural `order.customer` una vez por pedido a menos que algo agrupe las llamadas.
- **Datos de prueba pequeños.** Con cinco filas en el fixture, el problema cuesta cinco milisegundos y nadie lo nota.
- **Funcionalidades añadidas con el tiempo.** Una página de lista primero mostraba los números de pedido. Después alguien añadió el nombre del cliente, después el número de artículos, después el estado del envío; cada adición fue un acceso nuevo a una propiedad y una consulta nueva por fila.

## Consecuencias

- **Latencia proporcional a N.** Con 1 ms de viaje de ida y vuelta por la red y 0,5 ms de tiempo de consulta, 200 filas cuestan unos 300 ms de pura carga antes de cualquier trabajo real.
- **Carga en la base de datos.** Cada consulta consume una conexión y trabajo de análisis, planificación y bloqueo. Cientos de consultas diminutas por solicitud pueden saturar una base de datos que gestionaría sin problema unas cuantas consultas más grandes, y pueden agotar un [Pool de conexiones](../pool-de-conexiones/).
- **Rendimiento impredecible.** El tiempo de respuesta depende de cuántas filas tenga casualmente una persona usuaria. Al cliente con 2000 pedidos se le acaba el tiempo de espera mientras todos los demás están bien.
- **Crecimiento oculto del coste.** A medida que las funcionalidades añaden relaciones a la página, N+1 se convierte en 2N+1 o 3N+1.
- **Diagnósticos engañosos.** Como ninguna consulta individual es lenta, los equipos añaden índices o cachés que no ayudan, o culpan al servidor de la base de datos.

## Ejemplo

Un endpoint de historial de pedidos devuelve los pedidos recientes con el nombre del cliente y el número de líneas de artículos. El código usa una pequeña capa de acceso a datos sobre un cliente de PostgreSQL.

```typescript
interface Db {
  query<T>(sql: string, params?: unknown[]): Promise<T[]>;
}

interface OrderRow { id: string; customer_id: string; placed_at: Date; total_cents: number }
interface CustomerRow { id: string; name: string }

export interface OrderSummary {
  id: string;
  placedAt: Date;
  totalCents: number;
  customerName: string;
  itemCount: number;
}

export class OrderHistory {
  constructor(private readonly db: Db) {}

  async recent(limit: number): Promise<OrderSummary[]> {
    // 1 query
    const orders = await this.db.query<OrderRow>(
      "SELECT id, customer_id, placed_at, total_cents FROM orders ORDER BY placed_at DESC LIMIT $1",
      [limit],
    );

    const result: OrderSummary[] = [];
    for (const order of orders) {
      // +N queries
      const [customer] = await this.db.query<CustomerRow>(
        "SELECT id, name FROM customers WHERE id = $1",
        [order.customer_id],
      );
      // +N more queries
      const [{ count }] = await this.db.query<{ count: number }>(
        "SELECT count(*)::int AS count FROM order_items WHERE order_id = $1",
        [order.id],
      );
      result.push({
        id: order.id,
        placedAt: order.placed_at,
        totalCents: order.total_cents,
        customerName: customer?.name ?? "(deleted customer)",
        itemCount: count,
      });
    }
    return result;
  }
}

// Usage: 100 orders means 201 sequential round trips.
// const summaries = await new OrderHistory(db).recent(100);
```

Con un ORM el mismo problema es más corto y más difícil de ver. `orders.map(o => ({ name: o.customer.name, items: o.items.length }))` parece cálculo puro, pero cada acceso a `o.customer` y a `o.items` dispara una consulta si esas relaciones son diferidas.

Envolver el cuerpo del bucle en `Promise.all` no lo arreglaría. Las consultas se ejecutarían de forma concurrente, así que la latencia baja, pero la base de datos todavía analiza y ejecuta 2N+1 sentencias, y 200 consultas concurrentes de una sola solicitud pueden dejar sin conexiones al pool para todos los demás.

## Solución refactorizada

Pídele a la base de datos todo el conjunto de una vez. Hay tres formas estándar, y cuál encaja depende de los datos.

**Une y agrega en una sola consulta** cuando necesitas un conjunto fijo y pequeño de columnas de las tablas relacionadas:

```typescript
export class OrderHistoryJoined {
  constructor(private readonly db: Db) {}

  async recent(limit: number): Promise<OrderSummary[]> {
    const rows = await this.db.query<{
      id: string; placed_at: Date; total_cents: number; customer_name: string | null; item_count: number;
    }>(
      `SELECT o.id, o.placed_at, o.total_cents, c.name AS customer_name,
              (SELECT count(*)::int FROM order_items i WHERE i.order_id = o.id) AS item_count
         FROM orders o
         LEFT JOIN customers c ON c.id = o.customer_id
        ORDER BY o.placed_at DESC
        LIMIT $1`,
      [limit],
    );
    return rows.map((r) => ({
      id: r.id,
      placedAt: r.placed_at,
      totalCents: r.total_cents,
      customerName: r.customer_name ?? "(deleted customer)",
      itemCount: r.item_count,
    }));
  }
}
```

**Carga por lotes por clave** (el enfoque «1 + 1») cuando los datos relacionados son anchos, se reutilizan o vienen de otro almacén. Carga los padres, reúne las claves foráneas distintas y obtén todas las filas relacionadas con una sola consulta `IN` o `= ANY`:

```typescript
export class OrderHistoryBatched {
  constructor(private readonly db: Db) {}

  async recent(limit: number): Promise<OrderSummary[]> {
    const orders = await this.db.query<OrderRow>(
      "SELECT id, customer_id, placed_at, total_cents FROM orders ORDER BY placed_at DESC LIMIT $1",
      [limit],
    );
    if (orders.length === 0) return [];

    const customerIds = [...new Set(orders.map((o) => o.customer_id))];
    const orderIds = orders.map((o) => o.id);

    const [customers, counts] = await Promise.all([
      this.db.query<CustomerRow>("SELECT id, name FROM customers WHERE id = ANY($1)", [customerIds]),
      this.db.query<{ order_id: string; count: number }>(
        "SELECT order_id, count(*)::int AS count FROM order_items WHERE order_id = ANY($1) GROUP BY order_id",
        [orderIds],
      ),
    ]);

    const nameById = new Map(customers.map((c) => [c.id, c.name]));
    const countByOrder = new Map(counts.map((c) => [c.order_id, c.count]));

    return orders.map((o) => ({
      id: o.id,
      placedAt: o.placed_at,
      totalCents: o.total_cents,
      customerName: nameById.get(o.customer_id) ?? "(deleted customer)",
      itemCount: countByOrder.get(o.id) ?? 0,
    }));
  }
}
```

Tres consultas, sin importar N. Fíjate en el `?? 0`: los pedidos sin artículos no aparecen en un resultado de `GROUP BY`, un detalle fácil de pasar por alto.

**Agrupa de forma automática en el punto de llamada** cuando el bucle está repartido en código que no puedes reestructurar, como los resolvedores de GraphQL. Un pequeño cargador reúne las claves pedidas en el mismo tick y emite una sola consulta, el enfoque que popularizó la biblioteca DataLoader de Facebook:

```typescript
export class BatchLoader<K, V> {
  private pending = new Map<K, Array<(v: V | undefined) => void>>();
  private scheduled = false;

  constructor(private readonly loadMany: (keys: K[]) => Promise<Map<K, V>>) {}

  load(key: K): Promise<V | undefined> {
    return new Promise((resolve) => {
      const waiters = this.pending.get(key) ?? [];
      waiters.push(resolve);
      this.pending.set(key, waiters);
      if (!this.scheduled) {
        this.scheduled = true;
        queueMicrotask(() => void this.flush());
      }
    });
  }

  private async flush(): Promise<void> {
    const batch = this.pending;
    this.pending = new Map();
    this.scheduled = false;
    const values = await this.loadMany([...batch.keys()]);
    for (const [key, waiters] of batch) waiters.forEach((resolve) => resolve(values.get(key)));
  }
}

// Usage, one loader per request so results are not shared across users:
// const customers = new BatchLoader<string, CustomerRow>(async (ids) =>
//   new Map((await db.query<CustomerRow>("SELECT id, name FROM customers WHERE id = ANY($1)", [ids]))
//     .map((c) => [c.id, c])));
// await Promise.all(orders.map((o) => customers.load(o.customer_id)));  // one query
```

Un cargador de producción también necesita propagar los errores a cada uno de los que esperan y un tamaño máximo de lote; usa una biblioteca mantenida en lugar de este esbozo.

En los ORM, la corrección suele ser un cambio de una palabra que le dice a la biblioteca que haga una carga anticipada: `includes` o `preload` en Active Record de Rails, `Include` en Entity Framework Core, `select_related` y `prefetch_related` en Django, `JOIN FETCH` o los grafos de entidades en Hibernate, e `include` en Prisma. Estos generan o una unión o la consulta `IN` por lotes que se mostró arriba.

**Haz que se quede arreglado.** Añade una prueba que cuente las consultas de un endpoint de lista con, digamos, 50 filas y verifique una constante pequeña. Herramientas como la gema Bullet para Rails y los modos de carga estricta de algunos ORM lanzan un error cuando se carga una asociación diferida dentro de un bucle.

## Cuándo usarlo

Hay casos acotados en los que las consultas por elemento son una elección razonable:

- **N es pequeño y está acotado.** Cargar las tres direcciones del perfil de una persona usuaria con tres búsquedas por clave primaria es más simple que una consulta por lotes, y no cuesta casi nada.
- **La mayoría de los elementos no necesitan la relación.** Si muestras 100 pedidos pero solo expandes los detalles del que la persona usuaria selecciona, cargar los detalles de forma diferida bajo demanda es la concesión correcta.
- **Una caché absorbe las búsquedas.** Las lecturas por elemento contra un [Mapa de identidad](../mapa-de-identidad/) en proceso o una [Caché lateral](../caché-lateral/) con una alta tasa de aciertos pueden costar microsegundos. Verifica la tasa de aciertos con tráfico real antes de depender de ella.
- **La latencia es despreciable y el código es de un solo uso.** Un script nocturno contra una base de datos embebida como SQLite, donde una «consulta» es una llamada a una función, no paga viajes de ida y vuelta por la red.

## Cuándo no usarlo

- **Cualquier lista o informe cuya longitud dependa de los datos de las personas usuarias.** Si N puede crecer, el coste crece con él.
- **Rutas de solicitud con objetivos de latencia.** Las páginas interactivas y las API deberían tener un número acotado de consultas por solicitud.
- **Cuando la base de datos es remota.** Cada salto de red multiplica el coste por consulta; las bases de datos en la nube en otra zona lo empeoran.
- **Dentro de los resolvedores de GraphQL o de los serializadores.** La resolución anidada produce N+1 por defecto; agrupa ahí desde el principio.
- **Cuando la corrección sería una unión que devuelve demasiado.** Entonces usa la forma `IN` por lotes en lugar de una unión ancha, para evitar tanto el N+1 como la [Obtención innecesaria](../obtención-innecesaria/).

## Patrones relacionados

- [E/S conversadora](../e-s-conversadora/): el antipatrón general de muchas solicitudes de E/S pequeñas; el N+1 es su forma más común en las bases de datos.
- [Obtención innecesaria](../obtención-innecesaria/): el error opuesto; las uniones demasiado anticipadas que obtienen grafos de objetos completos para evitar el N+1 pueden caer aquí.
- [Carga diferida](../carga-diferida/): el patrón de ORM cuyo comportamiento predeterminado suele causar el N+1.
- [Base de datos ocupada](../base-de-datos-ocupada/): arreglar el N+1 con SQL cada vez más grande está bien para las operaciones de conjuntos, pero empujar el trabajo de presentación a la base de datos es un problema distinto.
- [Mapeador de datos](../mapeador-de-datos/) y [Registro activo](../registro-activo/): los estilos de ORM donde viven las opciones de carga anticipada.
- [Mapa de identidad](../mapa-de-identidad/): evita cargar la misma fila dos veces dentro de una unidad de trabajo, lo que suaviza pero no elimina el N+1.
- [Solicitud por lotes](../solicitud-por-lotes/): el equivalente a nivel de API de agrupar las consultas por clave.

## Referencias y lecturas adicionales

- Bill Karwin, *SQL Antipatterns, Volume 1: Avoiding the Pitfalls of Database Programming*, Pragmatic Bookshelf, 2022. Un catálogo de errores comunes de SQL y de cómo reestructurar las consultas alrededor de los conjuntos. <https://pragprog.com/titles/bksap1/sql-antipatterns-volume-1/>
- Ruby on Rails Guides, «Active Record Query Interface», sección sobre la carga anticipada de asociaciones y el problema de consultas N+1. <https://guides.rubyonrails.org/active_record_querying.html>
- Microsoft, «Load related data» en la documentación de Entity Framework Core, que cubre la carga anticipada, la explícita y la diferida. <https://learn.microsoft.com/en-us/ef/core/querying/related-data/>
- Documentación de Django, «QuerySet API reference», `select_related` y `prefetch_related`. <https://docs.djangoproject.com/en/stable/ref/models/querysets/#prefetch-related>
- Martin Fowler, *Patterns of Enterprise Application Architecture*, Addison-Wesley, 2002. Define Lazy Load y habla del coste de cargar grafos de objetos. <https://martinfowler.com/eaaCatalog/lazyLoad.html>
- Markus Winand, «Nested Loops Join and the N+1 Problem», *Use The Index, Luke!*. <https://use-the-index-luke.com/sql/join/nested-loops-join-n1-problem>
- GraphQL DataLoader, la biblioteca de referencia de agrupación y caché para servidores GraphQL. <https://github.com/graphql/dataloader>
- Vlad Mihalcea, *High-Performance Java Persistence*, 2016. Cobertura detallada de las estrategias de obtención y de la detección del N+1 en JPA y Hibernate.
- Microsoft, «Chatty I/O antipattern», Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/antipatterns/chatty-io/>
