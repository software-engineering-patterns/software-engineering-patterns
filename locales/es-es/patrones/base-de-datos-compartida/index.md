---
title: Base de datos compartida
slug: base-de-datos-compartida
category: enterprise-integration
kind: pattern
summary: Integra aplicaciones haciendo que lean y escriban en la misma base de datos, para que todas vean una sola copia consistente de los datos.
aliases:
  - Base de datos de integración
  - Shared Database
  - Integration Database
tags:
  - integration-styles
  - databases
  - eip
  - microservices
related:
  - base-de-datos-por-servicio
  - transferencia-de-archivos
  - invocación-de-procedimiento-remoto
  - mensajería
  - bandeja-de-salida-transaccional
  - modelo-de-datos-canónico
  - núcleo-compartido
  - transferencia-de-estado-transportada-por-eventos
---
# Base de datos compartida

## Resumen

La base de datos compartida integra aplicaciones apuntándolas a la misma base de datos. No hay nada que sincronizar porque solo hay una copia: cuando la aplicación de pedidos escribe una fila, la aplicación del almacén puede leerla al milisegundo siguiente, y ambas pueden cambiar datos relacionados dentro de una transacción. El precio es que el [esquema de la base de datos](https://en.wikipedia.org/wiki/Database_schema) se convierte en una interfaz pública de la que dependen todas las aplicaciones, lo que lo hace difícil de cambiar y difícil de tener dueño.

## También conocido como

Base de datos de integración (Integration Database), el nombre que usa Martin Fowler para una base de datos diseñada para servir a varias aplicaciones, en contraste con una base de datos de aplicación (Application Database) que sirve a una sola.

## Intención

Darles a varias aplicaciones acceso inmediato y consistente a los mismos datos guardándolos una sola vez, en un solo lugar, bajo un solo conjunto de garantías transaccionales.

## Problema

Un minorista mediano opera tres aplicaciones: un sistema de pedidos, un sistema de almacén y un sistema de facturación. Las escribieron equipos distintos, pero todas viven en el mismo servidor de base de datos relacional. El sistema de pedidos necesita conocer los niveles de inventario antes de aceptar un pedido. El sistema del almacén necesita ver los pedidos nuevos para prepararlos. Facturación necesita ver los pedidos enviados para facturarlos.

Los equipos probaron exportar archivos cada noche, y los clientes pedían artículos que se habían agotado horas antes. Consideraron construir APIs entre los sistemas, pero eso implicaba tres servicios nuevos, gestión de fallos de red y una forma de mantener consistentes el inventario y los pedidos cuando una llamada falla a la mitad. Mientras tanto, los datos estaban ahí mismo, en tablas del mismo servidor.

Así que el sistema de pedidos lee `stock_levels` directamente y lo decrementa en la misma transacción que inserta el pedido. Ningún pedido puede aceptarse nunca contra un inventario que no existe, porque las garantías [ACID](https://en.wikipedia.org/wiki/ACID) de la base de datos hacen de las dos escrituras una sola. Durante un tiempo, esto es maravilloso.

Luego el equipo del almacén divide `stock_levels.on_hand` en `on_hand` y `reserved` para admitir la compra en línea con recogida en tienda. El sistema de pedidos, que nadie del equipo del almacén sabía que escribía esa columna, empieza a vender de más. El equipo de facturación agrega un índice que hace que el recuento cíclico nocturno del almacén bloquee la tabla durante veinte minutos. Cada cambio de esquema ahora necesita una reunión con tres equipos, y nadie está seguro de qué aplicación escribió la fila mala en `orders`.

## Contexto y fuerzas

- **La consistencia es valiosa.** Los datos que nunca deben estar en desacuerdo (inventario y pedidos, saldos y pagos) son mucho más fáciles de proteger dentro de una transacción que a través de la red.
- **La frescura es gratis.** Una tabla compartida no tiene retraso de sincronización, ni copias desactualizadas, ni tareas de conciliación.
- **El esquema se vuelve una API.** Cada columna que lee cualquier aplicación es parte de un contrato que nadie puso por escrito y que nadie puede versionar.
- **La propiedad se difumina.** Cuando varias aplicaciones escriben la misma tabla, ningún equipo es dueño de sus invariantes, y las reglas de negocio terminan duplicadas (o contradichas) en cada aplicación.
- **Acoplamiento en tiempo de ejecución.** Las aplicaciones compiten por bloqueos, conexiones y E/S en un solo servidor. La consulta pesada de un equipo es la caída de todos.
- **Acoplamiento en el despliegue.** Una migración de esquema debe ser compatible con la versión actual y la siguiente de cada aplicación, así que las entregas se coordinan.
- **Necesidades distintas, un solo modelo.** Cada aplicación quiere su propia forma de los datos; un solo esquema es un acuerdo que ninguna elegiría.

## Solución

Guarda los datos que necesitan varias aplicaciones en una base de datos, con un esquema, y deja que cada aplicación acceda a ellos directamente con consultas y transacciones ordinarias. El gestor de transacciones de la base de datos se convierte en el mecanismo de integración: pone en serie las escrituras en conflicto, hace cumplir las restricciones y hace que cada cambio confirmado sea visible para todas las aplicaciones a la vez.

Usado sin cuidado, es una trampa de [acoplamiento](https://en.wikipedia.org/wiki/Coupling_(computer_programming)). Usado de forma deliberada, funciona mejor con unas cuantas disciplinas que convierten el esquema compartido en algo más parecido a una interfaz diseñada:

- **Tablas con dueño.** Cada tabla tiene una aplicación dueña que la escribe. Las demás aplicaciones solo leen, o escriben mediante una rutina que ofrece el dueño.
- **Esquema de integración.** Las demás aplicaciones no consultan directamente las tablas con dueño. Usan [vistas de base de datos](https://en.wikipedia.org/wiki/Database_view) y rutinas almacenadas en un esquema aparte, que el equipo dueño trata como un contrato publicado y versionado.
- **Restricciones en la base de datos.** Las invariantes que toda aplicación debe respetar (inventario no negativo, transiciones de estado válidas, claves foráneas) viven como restricciones de la base de datos, no en código de aplicación que una cuarta aplicación podría saltarse.

Los participantes son:

- **Base de datos compartida**: una base de datos lógica que contiene los datos integrados.
- **Aplicación dueña**: la aplicación responsable del contenido y las invariantes de una tabla.
- **Aplicaciones cliente**: las aplicaciones que leen los datos, o los cambian mediante el contrato del dueño.
- **Objetos del contrato**: las vistas, funciones y permisos que definen lo que cada cliente puede ver y hacer.

## Estructura

```mermaid
flowchart LR
    subgraph DB[Shared database]
        S[(sales schema)]
        I[(inventory schema)]
        API[integration schema: views and functions]
    end
    O[Order application] -- owns --> S
    W[Warehouse application] -- owns --> I
    O -- reserve_stock() --> API
    W -- orders_to_pick view --> API
    B[Billing application] -- shipped_orders view --> API
    API --> S
    API --> I
```

Cada aplicación escribe solo en su propio esquema. El acceso entre aplicaciones pasa por el esquema de integración, que los equipos dueños mantienen como contrato: pueden renombrar columnas internas libremente mientras las vistas y las funciones conserven su forma publicada. Todo esto sigue ejecutándose en una base de datos, así que una sola transacción todavía puede abarcar la inserción de un pedido y una reserva de inventario.

## Ejemplo

El equipo del almacén es dueño del esquema `inventory`. En lugar de dejar que el sistema de pedidos actualice `inventory.stock_levels` directamente, publica una función en el esquema `integration` y le da al sistema de pedidos permiso para llamarla, y nada más.

```sql
-- Owned by the warehouse team. Internal columns may change; this contract may not.
CREATE FUNCTION integration.reserve_stock(p_sku text, p_quantity int)
RETURNS boolean LANGUAGE sql SECURITY DEFINER AS $$
  UPDATE inventory.stock_levels
     SET reserved = reserved + p_quantity
   WHERE sku = p_sku AND on_hand - reserved >= p_quantity
  RETURNING true;
$$;

-- Owned by the sales team, read by the warehouse.
CREATE VIEW integration.orders_to_pick AS
  SELECT o.id AS order_id, l.sku, l.quantity, o.placed_at
    FROM sales.orders o JOIN sales.order_lines l ON l.order_id = o.id
   WHERE o.status = 'placed';

GRANT EXECUTE ON FUNCTION integration.reserve_stock(text, int) TO order_app;
GRANT SELECT ON integration.orders_to_pick TO warehouse_app;
```

La aplicación de pedidos registra un pedido y reserva el inventario en una transacción. Si alguna línea no se puede reservar, todo el pedido se revierte y no se reserva inventario.

```typescript
import pg from "pg";

const pool = new pg.Pool({ connectionString: process.env.ORDERS_DATABASE_URL, max: 10 });

export interface NewOrder {
  customerId: string;
  lines: { sku: string; quantity: number }[];
}

export class OutOfStockError extends Error {
  constructor(public readonly sku: string) {
    super(`insufficient stock for ${sku}`);
    this.name = "OutOfStockError";
  }
}

export async function placeOrder(order: NewOrder): Promise<string> {
  // Reserve in a stable order so two concurrent orders cannot deadlock on the same SKUs.
  const lines = [...order.lines].sort((a, b) => a.sku.localeCompare(b.sku));
  const client = await pool.connect();
  try {
    await client.query("BEGIN");

    for (const line of lines) {
      const result = await client.query<{ reserved: boolean | null }>(
        "SELECT integration.reserve_stock($1, $2) AS reserved",
        [line.sku, line.quantity],
      );
      if (result.rows[0]?.reserved !== true) throw new OutOfStockError(line.sku);
    }

    const inserted = await client.query<{ id: string }>(
      "INSERT INTO sales.orders (customer_id, status, placed_at) VALUES ($1, 'placed', now()) RETURNING id",
      [order.customerId],
    );
    const orderId = inserted.rows[0]?.id;
    if (!orderId) throw new Error("order insert returned no id");

    for (const line of lines) {
      await client.query(
        "INSERT INTO sales.order_lines (order_id, sku, quantity) VALUES ($1, $2, $3)",
        [orderId, line.sku, line.quantity],
      );
    }

    await client.query("COMMIT");
    return orderId;
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}
```

La aplicación del almacén lee su cola de trabajo mediante la vista y nunca toca `sales.orders` directamente:

```typescript
interface PickTask {
  order_id: string;
  sku: string;
  quantity: number;
  placed_at: Date;
}

export async function nextPickTasks(warehousePool: pg.Pool, limit = 100): Promise<PickTask[]> {
  const { rows } = await warehousePool.query<PickTask>(
    "SELECT order_id, sku, quantity, placed_at FROM integration.orders_to_pick ORDER BY placed_at LIMIT $1",
    [limit],
  );
  return rows;
}

try {
  const orderId = await placeOrder({ customerId: "c-1042", lines: [{ sku: "KETTLE-1", quantity: 2 }] });
  console.info(`order ${orderId} placed`);
} catch (error) {
  if (error instanceof OutOfStockError) console.warn(`rejected: ${error.sku} is out of stock`);
  else throw error;
}
```

El valor del patrón se ve en `placeOrder`: un pedido y sus reservas de inventario se confirman juntos o no se confirman, sin lógica de compensación, sin reintentos y sin ninguna ventana donde estén en desacuerdo. La disciplina se ve en el SQL: el equipo del almacén ahora puede dividir, renombrar o reindexar `stock_levels` sin romper el sistema de pedidos, mientras `reserve_stock` conserve su firma y su significado.

## Cuándo usarlo

- Un número pequeño de aplicaciones, de la misma organización e idealmente de los mismos pocos equipos, necesitan acceso fuertemente consistente a los mismos datos.
- Las invariantes entre aplicaciones importan más que la capacidad de desplegar de forma independiente: inventario y pedidos, libros contables y pagos, inventario de asientos y reservas.
- Estás integrando aplicaciones empaquetadas o heredadas que ya comparten una base de datos y no pueden cambiarse.
- Los consumidores de solo lectura, como las herramientas de informes, necesitan datos operativos actuales y pueden usar vistas dedicadas o una réplica de lectura.
- Estás a medio camino de dividir un monolito y necesitas un puente temporal mientras la propiedad se mueve servicio por servicio.

## Cuándo no usarlo

- Los equipos necesitan desplegar y evolucionar sus aplicaciones de forma independiente. Usa [Base de datos por servicio](../base-de-datos-por-servicio/) e integra mediante APIs o [Mensajería](../mensajería/).
- Las aplicaciones pertenecen a organizaciones o fronteras de confianza distintas. Compartir una base de datos otorga mucho más acceso del que cualquier interfaz debería.
- La carga de trabajo de una aplicación dejaría sin recursos a las demás (analítica pesada sobre una base de datos operativa). Alimenta en su lugar un almacén aparte.
- Las aplicaciones tienen modelos genuinamente distintos del mismo concepto, y forzarles un solo esquema produce un diseño del mínimo común denominador.
- La escala exige que distintos datos vivan en tecnologías distintas o en regiones distintas.
- Nadie puede nombrar un dueño para cada tabla compartida. Sin propiedad, el patrón se degrada en el problema del [Estado mutable compartido](../estado-mutable-compartido/) a escala de base de datos.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Una sola copia de los datos; sin retraso de sincronización | El esquema se vuelve una API oculta y sin versiones |
| Transacciones ACID entre lo que de otro modo serían sistemas separados | Los cambios de esquema requieren coordinación entre todos los clientes |
| Tecnología conocida; sin middleware nuevo | Las aplicaciones compiten por bloqueos, conexiones y E/S |
| Las restricciones de la base de datos hacen cumplir las invariantes compartidas para todos | La lógica de negocio tiende a duplicarse en cada aplicación |
| Consultas ad hoc y informes fáciles entre dominios | Es difícil saber qué aplicación escribió qué, y por qué |
| Rápido de construir para un puñado de aplicaciones juntas | Un único punto de fallo y un solo límite de escalado |

La tensión central es la consistencia contra la autonomía. Una base de datos compartida te da gratis la consistencia más fuerte disponible, y le quita a cada equipo la libertad de cambiar sus propios datos. La distinción de Fowler entre una base de datos de integración y una base de datos de aplicación lo captura: la primera optimiza para el acuerdo; la segunda, para el cambio. La mayoría de las organizaciones que empiezan con una base de datos compartida terminan moviéndose hacia bases de datos por aplicación integradas mediante mensajes, aceptando la [consistencia eventual](https://en.wikipedia.org/wiki/Eventual_consistency) para recuperar las entregas independientes. Las disciplinas de arriba (tablas con dueño, un esquema de integración, restricciones en la base de datos) frenan ese deterioro y abaratan la eventual separación.

## Notas de implementación

- **Pon por escrito la propiedad.** Mantén un mapa de tabla a dueño, y hazlo cumplir con roles de la base de datos: cada aplicación se conecta con sus propias credenciales y tiene solo los permisos que necesita.
- **Usa migraciones de expandir y contraer.** Agrega primero la columna o la vista nueva, migra a cada cliente y luego quita la antigua. Nunca renombres en el lugar.
- **Cuida el alcance de las transacciones.** Las transacciones entre aplicaciones son el superpoder del patrón y su mayor riesgo de contención. Mantenlas cortas, y adquiere las filas en un orden consistente para evitar interbloqueos.
- **Prefiere vistas y rutinas a las tablas en bruto.** Permiten que el dueño refactorice los detalles internos detrás de una forma estable, y documentan el contrato en la base de datos misma.
- **Separa la carga de informes.** Apunta a los lectores pesados hacia una réplica de lectura o un almacén de datos alimentado por [captura de datos de cambios](https://en.wikipedia.org/wiki/Change_data_capture).
- **Planifica la salida.** Si los servicios terminarán separándose, publica los cambios como eventos (por ejemplo, con una [Bandeja de salida transaccional](../bandeja-de-salida-transaccional/)) para que los consumidores puedan empezar a construir sus propias copias antes de que desaparezcan las tablas compartidas.
- **Evita los triggers como pegamento de integración.** Un [trigger de base de datos](https://en.wikipedia.org/wiki/Database_trigger) que un equipo agrega para avisarle a otro oculta comportamiento dentro de un recurso compartido donde nadie lo espera.

## Usos conocidos

- Las suites de planificación de recursos empresariales, donde los módulos de finanzas, compras, inventario y ventas operan sobre una base de datos compartida para que una recepción de mercancía actualice el inventario y las cuentas por pagar juntas.
- Las primeras migraciones a microservicios de muchas organizaciones, donde los servicios nuevos siguen leyendo la base de datos del monolito durante un periodo de transición; *Monolith to Microservices* de Sam Newman lo analiza como un patrón con advertencias explícitas.
- Las herramientas de inteligencia de negocios y informes que consultan directamente las bases de datos operativas, a menudo mediante vistas de informes.

## Patrones relacionados

- [Base de datos por servicio](../base-de-datos-por-servicio/): la elección opuesta, donde cada servicio es dueño privado de sus datos; Chris Richardson cataloga ambos.
- [Transferencia de archivos](../transferencia-de-archivos/): integración mediante copias exportadas, cambiando frescura por desacoplamiento.
- [Invocación de procedimiento remoto](../invocación-de-procedimiento-remoto/): oculta los datos detrás de la API de un dueño en lugar de exponer las tablas.
- [Mensajería](../mensajería/): propaga los cambios de forma asíncrona para que cada aplicación pueda conservar su propio almacén.
- [Bandeja de salida transaccional](../bandeja-de-salida-transaccional/): publica los cambios de forma fiable desde una base de datos, un paso común para dejar de compartir tablas.
- [Transferencia de estado transportada por eventos](../transferencia-de-estado-transportada-por-eventos/): permite que los consumidores conserven copias locales en lugar de leer las tablas del dueño.
- [Modelo de datos canónico](../modelo-de-datos-canónico/): el equivalente en el mundo de los mensajes de un solo esquema compartido, con beneficios y costes de gobernanza parecidos.
- [Núcleo compartido](../núcleo-compartido/): el patrón del diseño guiado por el dominio para compartir deliberadamente una parte pequeña de un modelo entre equipos.

## Referencias y lecturas adicionales

- Gregor Hohpe y Bobby Woolf, *Enterprise Integration Patterns: Designing, Building, and Deploying Messaging Solutions*, Addison-Wesley, 2003. <https://www.informit.com/store/enterprise-integration-patterns-designing-building-9780321200686>
- Gregor Hohpe y Bobby Woolf, «Shared Database», sitio web de Enterprise Integration Patterns. <https://www.enterpriseintegrationpatterns.com/patterns/messaging/SharedDataBaseIntegration.html>
- Chris Richardson, «Pattern: Shared database», microservices.io. <https://microservices.io/patterns/data/shared-database.html>
- Chris Richardson, «Pattern: Database per service», microservices.io. <https://microservices.io/patterns/data/database-per-service.html>
- Martin Fowler, «IntegrationDatabase», martinfowler.com. <https://martinfowler.com/bliki/IntegrationDatabase.html>
- Martin Fowler, «ApplicationDatabase», martinfowler.com. <https://martinfowler.com/bliki/ApplicationDatabase.html>
- Sam Newman, *Monolith to Microservices*, O'Reilly, 2019. <https://samnewman.io/books/monolith-to-microservices/>
- Martin Kleppmann, *Designing Data-Intensive Applications*, O'Reilly, 2017. <https://dataintensive.net/>
- Documentación de PostgreSQL, «CREATE VIEW». <https://www.postgresql.org/docs/current/sql-createview.html>
