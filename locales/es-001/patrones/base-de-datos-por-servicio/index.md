---
title: Base de datos por servicio
slug: base-de-datos-por-servicio
category: microservices
kind: pattern
summary: Dale a cada microservicio su propio almacén de datos privado que solo él puede leer y escribir, y comparte los datos solo mediante la API del servicio o sus eventos.
aliases:
  - Base de datos privada por servicio
  - Esquema por servicio
  - Database per Service
  - Private Database per Service
  - Schema per Service
tags:
  - microservices
  - data-management
  - persistence
  - distributed-systems
related:
  - base-de-datos-compartida
  - saga
  - composición-de-api
  - segregación-de-responsabilidades-de-comandos-y-consultas
  - bandeja-de-salida-transaccional
  - fuente-de-eventos
  - persistencia-políglota
  - arquitectura-de-microservicios
---
# Base de datos por servicio

## Resumen

Cada microservicio es dueño absoluto de sus datos persistentes. Ningún otro servicio se conecta a ese almacén de datos; quien necesita los datos se los pide al servicio dueño mediante su API o escucha los eventos que publica. La base de datos se vuelve un detalle de implementación del servicio, que es lo que permite que los equipos cambien, escalen y desplieguen los servicios de forma independiente.

## También conocido como

Base de datos privada por servicio (Private Database per Service). "Esquema por servicio" (Schema per Service) y "Tablas privadas por servicio" (Private Tables per Service) son variantes más ligeras en las que los servicios comparten un servidor de base de datos pero cada uno es dueño de un esquema o un conjunto de tablas separado.

## Intención

Mantener débilmente acoplados los servicios a nivel de datos, para que un cambio en el almacenamiento de un servicio nunca fuerce un cambio, un despliegue o una caída coordinados en otro servicio.

## Problema

Imagina una tienda en línea dividida en un servicio de Pedidos, un servicio de Clientes y un servicio de Inventario. Durante la migración desde el monolito, los tres todavía hablan con la misma base de datos relacional. El servicio de Pedidos lee directamente la tabla `customers` para revisar un límite de crédito, y el servicio de Inventario une `orders` con `stock_items` en un reporte nocturno.

Luego el equipo de Clientes necesita dividir `customers.address` en columnas estructuradas para un nuevo proveedor de impuestos. El cambio parece local, pero una búsqueda rápida encuentra once consultas en tres códigos base que leen esa columna. La migración ahora necesita tres equipos, una ventana de publicación compartida y un plan de reversión para todos. Mientras tanto, un reporte pesado de inventario bloquea filas que necesita el camino de checkout, y la latencia del checkout se dispara cada noche a las 2 a.m.

Los servicios se despliegan por separado, pero no son independientes. La base de datos compartida es una API oculta, sin tipos y sin versiones, de la que depende cada equipo y de la que nadie es dueño. Esta es la situación de la [Base de datos compartida](../base-de-datos-compartida/), y deshace en silencio la mayoría de los beneficios que promete una [Arquitectura de microservicios](../arquitectura-de-microservicios/).

## Contexto y fuerzas

- **Desplegabilidad independiente.** Un equipo debería poder cambiar su esquema y publicar sin pedirle permiso a nadie.
- **Las transacciones de negocio abarcan servicios.** Levantar un pedido toca los pedidos, el crédito del cliente y las existencias. Algo todavía tiene que mantenerlos consistentes.
- **Las consultas abarcan servicios.** "Muéstrame los pedidos recientes de este cliente con los nombres de los productos" necesita datos de varios servicios.
- **Datos distintos, almacenes distintos.** Los pedidos encajan en un modelo relacional, un catálogo de productos encaja en un almacén de documentos y un grafo de recomendaciones encaja en una base de datos de grafos.
- **Aislamiento de la carga y de las fallas.** La consulta pesada o la migración desbocada de un servicio no debería frenar ni romper a los demás.
- **Costo operativo.** Más bases de datos significan más respaldos, monitoreo, credenciales y actualizaciones.
- **Las transacciones distribuidas son poco atractivas.** La [Confirmación en dos fases](../confirmación-en-dos-fases/) entre servicios es lenta, acopla la disponibilidad y a menudo no la admiten los almacenes y brokers de mensajes modernos.

## Solución

Haz privados los datos de cada servicio. Solo el código del servicio dueño tiene credenciales para su almacén. Cada otro servicio alcanza esos datos mediante una interfaz publicada: una API síncrona, o eventos asíncronos del patrón [Evento de dominio](../evento-de-dominio/) que los consumidores usan para construir sus propias copias locales.

"Privado" se refiere al acceso, no al hardware. Puedes implementarlo en tres niveles de aislamiento:

- **Tablas privadas por servicio**: los servicios comparten una base de datos y un esquema, y cada uno es dueño de tablas específicas. El más barato y el más débil; se hace cumplir por convención y permisos de la base de datos.
- **Esquema por servicio**: cada servicio tiene su propio esquema en un servidor compartido, con un usuario de base de datos que solo puede ver ese esquema.
- **Servidor de base de datos por servicio**: cada servicio tiene su propia instancia de base de datos, posiblemente de un tipo distinto. El aislamiento más fuerte, el costo operativo más alto.

Una vez que los datos son privados, lo que antes era una sola sentencia SQL se vuelve un diseño explícito:

- Las actualizaciones entre servicios usan una [Saga](../saga/): una secuencia de transacciones locales coordinadas por eventos o por un orquestador, con acciones compensatorias para las fallas.
- Las consultas entre servicios usan la [Composición de API](../composición-de-api/) (llamar a varios servicios y unir en memoria) o la [Segregación de responsabilidades de comandos y consultas](../segregación-de-responsabilidades-de-comandos-y-consultas/) (mantener un modelo de lectura alimentado por eventos).
- La publicación confiable de eventos usa una [Bandeja de salida transaccional](../bandeja-de-salida-transaccional/), para que la escritura en la base de datos local y el evento no puedan divergir.

Los participantes son:

- **Servicio dueño**: el único código que lee o escribe en su almacén.
- **Almacén de datos privado**: tablas, un esquema o una base de datos completa, escondidos detrás del servicio.
- **API del servicio**: el contrato que usan los otros servicios para los comandos y las consultas.
- **Eventos de dominio**: notificaciones de cambios de estado a las que otros servicios pueden suscribirse.
- **Réplicas locales o modelos de lectura** en los servicios consumidores: datos que copiaron de los eventos para su propio uso.

## Estructura

```mermaid
flowchart LR
    subgraph Orders["Order service"]
        OS[Order API] --> ODB[(Orders DB<br/>PostgreSQL)]
    end
    subgraph Customers["Customer service"]
        CS[Customer API] --> CDB[(Customers DB<br/>PostgreSQL)]
    end
    subgraph Catalog["Catalog service"]
        PS[Catalog API] --> PDB[(Products DB<br/>document store)]
    end
    OS -- "reserve credit (API call)" --> CS
    OS -- "OrderPlaced event" --> BUS{{Message broker}}
    BUS --> CS
    PS -- "ProductRenamed event" --> BUS
    BUS --> OS
```

Cada servicio tiene una línea sólida solo hacia su propio almacén. Las flechas entre servicios son llamadas a APIs o eventos, nunca conexiones a bases de datos. El servicio de Pedidos guarda una pequeña copia local de los nombres de los productos, refrescada a partir de los eventos `ProductRenamed`, para poder mostrar las líneas de los pedidos sin llamar al servicio de Catálogo en cada lectura.

## Ejemplo

El servicio de Pedidos es dueño de su base de datos y guarda una proyección local, de solo lectura, del estatus de crédito de los clientes que construye a partir de los eventos del servicio de Clientes. Nunca consulta las tablas de clientes. Las escrituras a sus propias tablas y a la bandeja de salida ocurren en una sola transacción local.

```typescript
// Minimal database abstraction for the Order service's own store.
interface Tx {
  query<T = unknown>(sql: string, params?: unknown[]): Promise<T[]>;
}
interface OrderDatabase {
  transaction<T>(work: (tx: Tx) => Promise<T>): Promise<T>;
}

interface CustomerCreditChanged {
  type: "CustomerCreditChanged";
  customerId: string;
  availableCreditCents: number;
  version: number;
}

interface OrderLine {
  sku: string;
  quantity: number;
  unitPriceCents: number;
}

export class InsufficientCreditError extends Error {
  constructor(customerId: string) {
    super(`Customer ${customerId} has insufficient credit`);
    this.name = "InsufficientCreditError";
  }
}

export class OrderService {
  constructor(private readonly db: OrderDatabase) {}

  // Event handler: keep a local projection of data owned by the Customer service.
  async onCustomerCreditChanged(event: CustomerCreditChanged): Promise<void> {
    await this.db.transaction(async (tx) => {
      await tx.query(
        `INSERT INTO customer_credit_view (customer_id, available_credit_cents, version)
         VALUES ($1, $2, $3)
         ON CONFLICT (customer_id) DO UPDATE
           SET available_credit_cents = EXCLUDED.available_credit_cents,
               version = EXCLUDED.version
         WHERE customer_credit_view.version < EXCLUDED.version`,
        [event.customerId, event.availableCreditCents, event.version],
      );
    });
  }

  async placeOrder(customerId: string, lines: OrderLine[]): Promise<string> {
    const totalCents = lines.reduce((sum, l) => sum + l.quantity * l.unitPriceCents, 0);
    const orderId = crypto.randomUUID();

    return this.db.transaction(async (tx) => {
      const [credit] = await tx.query<{ available_credit_cents: number }>(
        "SELECT available_credit_cents FROM customer_credit_view WHERE customer_id = $1",
        [customerId],
      );
      // A fast pre-check against possibly stale data; the saga makes the real decision.
      if (credit && credit.available_credit_cents < totalCents) {
        throw new InsufficientCreditError(customerId);
      }

      await tx.query(
        "INSERT INTO orders (id, customer_id, status, total_cents) VALUES ($1, $2, 'PENDING', $3)",
        [orderId, customerId, totalCents],
      );
      for (const line of lines) {
        await tx.query(
          "INSERT INTO order_lines (order_id, sku, quantity, unit_price_cents) VALUES ($1, $2, $3, $4)",
          [orderId, line.sku, line.quantity, line.unitPriceCents],
        );
      }
      // Same transaction: the event is published later by an outbox relay.
      await tx.query(
        "INSERT INTO outbox (id, topic, payload) VALUES ($1, 'orders', $2)",
        [crypto.randomUUID(), JSON.stringify({ type: "OrderPlaced", orderId, customerId, totalCents })],
      );
      return orderId;
    });
  }

  // Saga step: the Customer service replies after reserving (or refusing) credit.
  async onCreditReservation(orderId: string, approved: boolean): Promise<void> {
    await this.db.transaction(async (tx) => {
      await tx.query("UPDATE orders SET status = $2 WHERE id = $1 AND status = 'PENDING'", [
        orderId,
        approved ? "APPROVED" : "REJECTED",
      ]);
    });
  }
}

// Usage
declare const ordersDb: OrderDatabase;
const orders = new OrderService(ordersDb);
const id = await orders.placeOrder("cust-42", [
  { sku: "KB-101", quantity: 1, unitPriceCents: 8900 },
  { sku: "MS-220", quantity: 2, unitPriceCents: 2500 },
]);
console.log(`Order ${id} is pending credit approval`);
```

Tres detalles importan. El servicio de Pedidos solo toca sus propias tablas, incluida `customer_credit_view`, de la que es dueño aunque los datos se originaron en otro lado. La revisión de versión hace que el manejador de eventos sea seguro ante las nuevas entregas y los reordenamientos. Y el pedido empieza como `PENDING`: la decisión autoritativa sobre el crédito le pertenece al servicio de Clientes, así que el servicio de Pedidos espera la respuesta de la saga en lugar de fingir que tiene una transacción global.

## Cuándo usarlo

- Estás construyendo o migrando a microservicios y quieres que los equipos desplieguen de forma independiente.
- Los servicios tienen necesidades de almacenamiento claramente distintas (relacional, documentos, índice de búsqueda, series de tiempo) y quieres [Persistencia políglota](../persistencia-políglota/).
- El perfil de carga de un servicio (analítica pesada, escrituras en ráfagas) amenaza la latencia de otros que comparten una base de datos.
- El cumplimiento exige un aislamiento estricto de algunos datos, como los de tarjetas de pago o los registros de salud, con control de acceso y auditoría estrictos.
- Las fronteras de los servicios siguen a cada [Contexto delimitado](../contexto-delimitado/) y son lo bastante estables como para que las transacciones entre servicios sean la excepción, no la regla.

## Cuándo no usarlo

- Tienes un [Monolito modular](../monolito-modular/) o un sistema pequeño operado por un solo equipo; módulos separados con una propiedad clara de las tablas dentro de una base de datos obtienen la mayor parte del beneficio a un costo mucho menor.
- Tus flujos de trabajo centrales necesitan consistencia fuerte e inmediata entre lo que serían varios servicios, como los asientos de un libro de partida doble. Vuelve a trazar primero las fronteras.
- Las fronteras todavía están cambiando. Dividir los datos temprano fija una suposición; mover datos entre servicios después es caro.
- Te falta la capacidad operativa para ejecutar, respaldar y monitorear muchos almacenes de datos, y ninguna oferta administrada te cubre.
- La mayoría de tus pantallas son reportes improvisados que unen todo; considera un almacén analítico separado alimentado por eventos en lugar de forzar esos joins a través de APIs.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Los equipos cambian los esquemas y despliegan sin coordinación | Las transacciones de negocio necesitan sagas y compensaciones |
| Cada servicio elige la tecnología de almacenamiento que le conviene | Las consultas entre servicios necesitan composición o modelos de lectura |
| La carga y las fallas en un almacén quedan contenidas | Los datos se duplican y tienen [consistencia eventual](https://en.wikipedia.org/wiki/Eventual_consistency) |
| Propiedad y control de acceso claros para los datos sensibles | Más bases de datos que operar, asegurar, respaldar y actualizar |
| Los servicios pueden escalar su almacenamiento de forma independiente | Los reportes de todo el negocio necesitan un pipeline separado |

La tensión central está entre la autonomía y la consistencia. Una base de datos compartida te da gratis las transacciones [ACID](https://en.wikipedia.org/wiki/ACID) y los joins arbitrarios, al costo de acoplar a cada equipo con cada esquema. La base de datos por servicio les devuelve a los equipos su independencia, y a cambio debes diseñar de forma explícita para la consistencia eventual: decidir qué datos copia cada servicio, qué tan desactualizados pueden estar y qué pasa cuando una operación de negocio de varios pasos falla a la mitad. Si ese trabajo de diseño se siente abrumador para tu dominio, las fronteras probablemente están mal.

## Notas de implementación

- **Haz cumplir la privacidad de forma técnica.** Dale a cada servicio sus propias credenciales de base de datos y no le concedas nada sobre los esquemas de otros servicios. La convención por sí sola se erosiona bajo la presión de las fechas de entrega.
- **Empieza con esquema por servicio** si estás migrando desde un monolito. Hace cumplir la propiedad sin multiplicar los servidores, y puedes mover un esquema a su propia instancia después.
- **Publica los eventos de forma confiable.** Escribir en la base de datos y luego en un broker en dos pasos pierde eventos ante las caídas. Usa una bandeja de salida transaccional con un [Publicador por sondeo](../publicador-por-sondeo/) o con el [Seguimiento del registro de transacciones](../seguimiento-del-registro-de-transacciones/).
- **Haz idempotentes a los consumidores.** Los eventos llegan más de una vez y a veces fuera de orden. Los números de versión o un [Receptor idempotente](../receptor-idempotente/) mantienen correctas las copias locales.
- **Copia solo lo que necesitas.** Una proyección local debería guardar los pocos campos que usa el servicio, no un espejo completo de las tablas de otro servicio.
- **Planea los reportes por separado.** Alimenta un data warehouse o un data lake a partir de los eventos de los servicios o de la captura de datos de cambios en lugar de darles a las personas analistas acceso directo a las bases de datos de los servicios.
- **Pruebas.** Prueba cada servicio contra su propia base de datos real en un contenedor, y usa [Contratos dirigidos por el consumidor](../contratos-dirigidos-por-el-consumidor/) para probar los esquemas de la API y de los eventos que reemplazaron a las tablas compartidas.

## Usos conocidos

El paso de Amazon a una arquitectura orientada a servicios a principios de los 2000 se describe ampliamente como la exigencia de que los equipos se comuniquen solo mediante interfaces de servicio, sin acceso directo a las bases de datos entre equipos. La aplicación de ejemplo FTGO de Chris Richardson en *Microservices Patterns* usa una base de datos privada por servicio con sagas y CQRS. La aplicación de referencia eShopOnContainers de Microsoft les da a sus servicios de catálogo, pedidos, identidad y carrito almacenes de datos separados, incluidos SQL Server y Redis.

## Patrones relacionados

- [Base de datos compartida](../base-de-datos-compartida/): la alternativa que este patrón reemplaza; más simple, fuertemente consistente, fuertemente acoplada.
- [Saga](../saga/): coordina las transacciones de negocio que abarcan varias bases de datos privadas.
- [Composición de API](../composición-de-api/): responde las consultas entre servicios llamando a cada dueño y uniendo en memoria.
- [Segregación de responsabilidades de comandos y consultas](../segregación-de-responsabilidades-de-comandos-y-consultas/): construye vistas optimizadas para las consultas a partir de los eventos de otros servicios.
- [Bandeja de salida transaccional](../bandeja-de-salida-transaccional/): publica los eventos de forma atómica con los cambios en la base de datos local.
- [Fuente de eventos](../fuente-de-eventos/): un modelo de persistencia alternativo cuyo flujo de eventos sirve también como feed de integración.
- [Persistencia políglota](../persistencia-políglota/): la libertad de elegir distintas tecnologías de almacenamiento, que este patrón habilita.
- [Pasarela de API](../pasarela-de-api/): a menudo hospeda la composición de API para las consultas de cara a los clientes.

## Referencias y lecturas adicionales

- Chris Richardson, *Microservices Patterns: With Examples in Java*, Manning, 2018, capítulos 4 a 7. <https://www.manning.com/books/microservices-patterns>
- Chris Richardson, "Pattern: Database per service", microservices.io. <https://microservices.io/patterns/data/database-per-service.html>
- Chris Richardson, "Pattern: Shared database", microservices.io. <https://microservices.io/patterns/data/shared-database.html>
- Sam Newman, *Building Microservices*, 2.ª edición, O'Reilly, 2021. <https://www.oreilly.com/library/view/building-microservices-2nd/9781492034018/>
- Sam Newman, *Monolith to Microservices*, O'Reilly, 2019, capítulo 4 sobre la descomposición de la base de datos.
- James Lewis y Martin Fowler, "Microservices", martinfowler.com, 2014, sección sobre la gestión descentralizada de datos. <https://martinfowler.com/articles/microservices.html>
- Martin Fowler, "IntegrationDatabase", martinfowler.com. <https://martinfowler.com/bliki/IntegrationDatabase.html>
- Microsoft, "Data considerations for microservices", Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/microservices/design/data-considerations>
- Pat Helland, "Data on the Outside versus Data on the Inside", CIDR 2005.
- Martin Kleppmann, *Designing Data-Intensive Applications*, O'Reilly, 2017, capítulos 11 y 12. <https://www.oreilly.com/library/view/designing-data-intensive-applications/9781491903063/>
