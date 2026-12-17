---
title: Pasarela de datos de tabla
slug: pasarela-de-datos-de-tabla
category: enterprise-application
kind: pattern
summary: Un objeto por cada tabla de la base de datos que contiene todo el SQL de esa tabla y ofrece métodos para buscar, insertar, actualizar y eliminar que reciben y devuelven datos simples.
aliases:
  - Objeto de acceso a datos
  - Table Data Gateway
  - Data Access Object
  - DAO
tags:
  - poeaa
  - data-source
  - persistence
  - sql
related:
  - pasarela-de-datos-de-fila
  - registro-activo
  - mapeador-de-datos
  - repositorio
  - pasarela
  - módulo-de-tabla
  - guion-de-transacción
  - conjunto-de-registros
---
# Pasarela de datos de tabla

## Resumen

Una pasarela de datos de tabla es un solo objeto que sabe cómo hablar con una tabla de la base de datos. Contiene cada sentencia SQL de esa tabla detrás de métodos como `findById`, `findByCustomer`, `insert` y `updateStatus`, y recibe y devuelve datos simples. Hay una instancia de pasarela por tabla, no una por fila, y no contiene lógica de negocio. El resto de la aplicación nunca escribe SQL para esa tabla directamente.

## También conocido como

Objeto de acceso a datos (Data Access Object, DAO), del catálogo Core J2EE Patterns, es un pariente cercano y en la práctica a menudo significa lo mismo. Consulta [objeto de acceso a datos](https://en.wikipedia.org/wiki/Data_access_object) en Wikipedia.

## Intención

Separar el SQL de la lógica de la aplicación dándole a cada tabla una pasarela que encapsula todo el acceso a ella, para que las consultas se escriban una sola vez, se puedan revisar y afinar en un solo lugar y se puedan reemplazar por un falso en las pruebas.

## Problema

Heredas un servicio de envíos escrito con el patrón [Guion de transacción](../guion-de-transacción/). Cada guion construye su propio SQL: uno selecciona envíos por pedido, otro los selecciona por transportista y estado, un tercero actualiza números de seguimiento, y la pantalla de administración tiene su propio select con columnas ligeramente distintas. La columna `carrier_ref` se renombró a `tracking_number` el mes pasado, y tres de las ocho consultas se rompieron en producción porque nadie las encontró.

Hay otros problemas también. Un guion construye una cláusula `WHERE` concatenando cadenas, una puerta abierta a la [inyección SQL](https://en.wikipedia.org/wiki/SQL_injection). La persona administradora de la base de datos quiere agregar un índice y pregunta qué consultas tocan la tabla `shipments`; nadie puede responder sin una búsqueda de texto completo. Y las pruebas unitarias de los guiones necesitan una base de datos real, porque el SQL está entretejido con la lógica.

Quieres el SQL de cada tabla en un solo lugar, detrás de una interfaz que los guiones puedan llamar, sin comprometerte con una capa completa de mapeo objeto-relacional.

## Contexto y fuerzas

- **SQL es otro lenguaje.** Mezclarlo con el código de negocio hace que ambos sean más difíciles de leer y revisar.
- **Las consultas deben poder encontrarse.** Los cambios de esquema, el ajuste de índices y las revisiones de seguridad necesitan ver cada sentencia que toca una tabla.
- **A la lógica no debería importarle el almacenamiento.** Los guiones y módulos quieren «los envíos abiertos de este transportista», no una cadena `SELECT`.
- **La simplicidad importa.** Una capa de mapeo completa es demasiado pesada para una base de código organizada alrededor de procedimientos o conjuntos de registros.
- **Las pruebas necesitan costuras.** Reemplazar el acceso a datos por un falso en memoria debería ser fácil.
- **Las tablas no son objetos.** La pasarela refleja la forma de la tabla; no intenta modelar comportamiento.

## Solución

Crea una clase por tabla (o vista, o conjunto de procedimientos almacenados). Dale métodos para cada consulta y comando que la aplicación necesite contra esa tabla. Cada método recibe parámetros simples (ids, valores de filtro, objetos de datos simples) y devuelve datos simples: un array de objetos fila, una sola fila, un [Conjunto de registros](../conjunto-de-registros/) o un recuento de filas afectadas. Todo el SQL, el enlace de parámetros y la traducción de columnas a campos viven dentro de la pasarela. La pasarela no tiene estado aparte de su conexión, así que una sola instancia puede servir a toda la aplicación.

Los participantes son:

- **Pasarela de datos de tabla**: `ShipmentGateway`, con `findById`, `findOpenByCarrier`, `insert`, `markDelivered`, etcétera.
- **Tipo de fila**: una estructura de datos simple para lo que devuelve una consulta. No tiene comportamiento.
- **Conexión o transacción**: se pasa como argumento o se inyecta, para que quienes llaman controlen la frontera de la transacción.
- **Quienes llaman**: guiones de transacción, clases de [Módulo de tabla](../módulo-de-tabla/) o una [Capa de servicio](../capa-de-servicio/).

En qué se diferencia de sus vecinos en este catálogo:

- Una [Pasarela de datos de fila](../pasarela-de-datos-de-fila/) tiene un objeto por fila, con los buscadores en una clase aparte; la pasarela de datos de tabla tiene un objeto por tabla y devuelve datos simples.
- [Registro activo](../registro-activo/) pone el SQL y la lógica de negocio en el mismo objeto por fila; la pasarela de datos de tabla no tiene lógica de negocio en absoluto.
- Un [Mapeador de datos](../mapeador-de-datos/) mueve datos entre objetos de dominio ricos y tablas, manteniendo a ambos sin conocerse; la pasarela de datos de tabla no sabe nada de objetos de dominio.
- Un [Repositorio](../repositorio/) presenta una colección de agregados de dominio; la pasarela de datos de tabla presenta una tabla.
- [Pasarela](../pasarela/) es el patrón general de envolver cualquier recurso externo; esta es la versión especializada para una tabla de base de datos.

## Estructura

```mermaid
classDiagram
    class ShipmentGateway {
      +findById(id) ShipmentRow
      +findOpenByCarrier(carrier) ShipmentRow[]
      +insert(row) void
      +markDelivered(id, at) number
    }
    class ShipmentRow {
      id
      orderId
      carrier
      trackingNumber
      status
    }
    class DispatchScript
    class TrackingScript
    DispatchScript --> ShipmentGateway
    TrackingScript --> ShipmentGateway
    ShipmentGateway ..> ShipmentRow : returns
    ShipmentGateway --> Database
```

Los guiones llaman a métodos de la pasarela y reciben valores `ShipmentRow`. La pasarela es la única clase que conoce los nombres de la tabla y de las columnas. Cuando cambia el esquema, cambias una clase y sus pruebas.

## Ejemplo

```typescript
// Minimal SQL client; pg, mysql2, or a query builder would provide the real one.
export interface SqlClient {
  query<T>(sql: string, params?: unknown[]): Promise<{ rows: T[]; rowCount: number }>;
}

export type ShipmentStatus = "pending" | "in_transit" | "delivered" | "lost";

export interface ShipmentRow {
  id: string;
  orderId: string;
  carrier: string;
  trackingNumber: string | null;
  status: ShipmentStatus;
  shippedAt: Date | null;
  deliveredAt: Date | null;
}

const COLUMNS = `id, order_id AS "orderId", carrier, tracking_number AS "trackingNumber",
  status, shipped_at AS "shippedAt", delivered_at AS "deliveredAt"`;

export class ShipmentGateway {
  constructor(private readonly db: SqlClient) {}

  async findById(id: string): Promise<ShipmentRow | null> {
    const { rows } = await this.db.query<ShipmentRow>(`SELECT ${COLUMNS} FROM shipments WHERE id = $1`, [id]);
    return rows[0] ?? null;
  }

  async findByOrder(orderId: string): Promise<ShipmentRow[]> {
    const { rows } = await this.db.query<ShipmentRow>(
      `SELECT ${COLUMNS} FROM shipments WHERE order_id = $1 ORDER BY shipped_at NULLS LAST`,
      [orderId],
    );
    return rows;
  }

  async findOpenByCarrier(carrier: string, limit = 500): Promise<ShipmentRow[]> {
    const { rows } = await this.db.query<ShipmentRow>(
      `SELECT ${COLUMNS} FROM shipments
        WHERE carrier = $1 AND status IN ('pending', 'in_transit')
        ORDER BY shipped_at LIMIT $2`,
      [carrier, limit],
    );
    return rows;
  }

  async insert(row: Omit<ShipmentRow, "deliveredAt">): Promise<void> {
    await this.db.query(
      `INSERT INTO shipments (id, order_id, carrier, tracking_number, status, shipped_at)
       VALUES ($1, $2, $3, $4, $5, $6)`,
      [row.id, row.orderId, row.carrier, row.trackingNumber, row.status, row.shippedAt],
    );
  }

  async updateTracking(id: string, trackingNumber: string, shippedAt: Date): Promise<number> {
    const { rowCount } = await this.db.query(
      `UPDATE shipments SET tracking_number = $2, status = 'in_transit', shipped_at = $3
        WHERE id = $1 AND status = 'pending'`,
      [id, trackingNumber, shippedAt],
    );
    return rowCount;
  }

  /** Returns the number of rows changed, so callers can detect a lost race. */
  async markDelivered(id: string, deliveredAt: Date): Promise<number> {
    const { rowCount } = await this.db.query(
      `UPDATE shipments SET status = 'delivered', delivered_at = $2
        WHERE id = $1 AND status = 'in_transit'`,
      [id, deliveredAt],
    );
    return rowCount;
  }
}
```

Un guion de transacción que procesa el feed de seguimiento de un transportista usa la pasarela y nunca toca SQL:

```typescript
interface CarrierEvent { trackingNumber: string; shipmentId: string; type: "delivered" | "lost"; at: Date }

export async function applyCarrierEvents(
  shipments: ShipmentGateway,
  events: CarrierEvent[],
): Promise<{ applied: number; skipped: string[] }> {
  let applied = 0;
  const skipped: string[] = [];

  for (const event of events) {
    if (event.type !== "delivered") {
      skipped.push(event.shipmentId);
      continue;
    }
    const changed = await shipments.markDelivered(event.shipmentId, event.at);
    if (changed === 1) applied++;
    else skipped.push(event.shipmentId); // unknown id, or not in transit
  }
  return { applied, skipped };
}

// In tests, a fake gateway stands in for the database.
class FakeShipmentGateway extends ShipmentGateway {
  delivered = new Map<string, Date>();
  constructor(private readonly inTransit: Set<string>) {
    super({ query: async () => ({ rows: [], rowCount: 0 }) });
  }
  override async markDelivered(id: string, at: Date): Promise<number> {
    if (!this.inTransit.has(id)) return 0;
    this.inTransit.delete(id);
    this.delivered.set(id, at);
    return 1;
  }
}
```

Las ocho consultas de `shipments` ahora viven en `ShipmentGateway`. Renombrar una columna es un cambio en un solo archivo, cada sentencia usa parámetros enlazados en lugar de concatenar cadenas, y la persona administradora de la base de datos puede leer la clase para ver qué índices importan. La pasarela devuelve los recuentos de filas de las actualizaciones para que el guion pueda detectar cuándo una actualización condicional no coincidió, lo que es una protección simple y efectiva contra cambios concurrentes.

## Cuándo usarlo

- Tu lógica de dominio está escrita como [Guion de transacción](../guion-de-transacción/) o [Módulo de tabla](../módulo-de-tabla/) y quieres sacar el SQL de ella.
- Prefieres escribir SQL a mano (por rendimiento, claridad o funciones específicas de la base de datos), pero quieres tenerlo organizado.
- La plataforma trabaja de forma natural con conjuntos de registros u objetos fila simples, así que no hay un objeto de dominio al cual mapear.
- Necesitas una costura para probar la lógica de negocio sin una base de datos.
- Estás envolviendo procedimientos almacenados o vistas y quieres exponer cada conjunto a través de una interfaz tipada.

## Cuándo no usarlo

- Tienes un [Modelo de dominio](../modelo-de-dominio/) rico. Un [Mapeador de datos](../mapeador-de-datos/) o un [Repositorio](../repositorio/) encaja mejor, porque una pasarela de tabla obligaría a tus servicios a traducir filas a objetos a mano en todas partes.
- Tu lógica es naturalmente por fila y quieres un objeto por cada registro; considera [Pasarela de datos de fila](../pasarela-de-datos-de-fila/) o [Registro activo](../registro-activo/).
- Un mapeador objeto-relacional o un constructor de consultas ya te da consultas tipadas y componibles, y envolverlo otra vez agrega una capa sin beneficio.
- Las consultas son sobre todo informes ad hoc entre muchas tablas; una pasarela por tabla es la unidad equivocada, y un [Objeto de consulta](../objeto-de-consulta/) o un modelo de lectura dedicado encaja mejor.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Todo el SQL de una tabla en un lugar fácil de encontrar y revisar | Refleja la estructura de la tabla, así que no oculta el esquema a quienes llaman |
| Muy simple: sin metadatos de mapeo, sin rastreo de identidad | Quienes llaman trabajan con filas, no objetos ricos en comportamiento |
| Funciona con SQL afinado a mano y funciones específicas de la base de datos | Los métodos buscadores se multiplican a medida que crecen las variantes de consulta |
| Fácil de falsear en las pruebas | Las consultas entre tablas no pertenecen a ninguna pasarela en particular |
| Encaja con estilos de código procedimentales y de conjuntos de registros | Sin rastreo de cambios integrado ni [Unidad de trabajo](../unidad-de-trabajo/) |

La tensión central está entre la simplicidad y la abstracción. Una pasarela de datos de tabla es prácticamente la capa útil más delgada sobre una base de datos: oculta el SQL, no la estructura. Eso es exactamente lo que necesita el código de guiones de transacción y de módulos de tabla, y exactamente lo que no necesita un modelo de dominio, porque el dominio quiere objetos, no filas. La otra presión es la proliferación de métodos: cada filtro nuevo tiende a convertirse en un buscador nuevo. Mantén los buscadores nombrados según casos de uso reales, y cuando las combinaciones exploten, acepta un pequeño objeto de criterios en lugar de agregar `findByCarrierAndStatusAndDateRange`.

## Notas de implementación

- **Enlaza siempre los parámetros.** Usa [sentencias preparadas](https://en.wikipedia.org/wiki/Prepared_statement) o los marcadores de posición del driver. Una pasarela es el lugar natural para hacerlo cumplir.
- **Deja que quienes llaman sean dueños de las transacciones.** Acepta una conexión o transacción de quien llama, o recíbela al construirla por cada unidad de trabajo, para que varias pasarelas puedan participar en una transacción.
- **Devuelve datos simples.** Filas como objetos tipados, arrays o conjuntos de registros. Evita devolver tipos específicos del driver que filtren la biblioteca de base de datos.
- **Mapea los nombres de columnas una sola vez.** Usa alias de columnas o una pequeña función de mapeo en la pasarela para que quienes llaman vean nombres de campos consistentes.
- **Informa de las filas afectadas.** Devolver recuentos en las actualizaciones permite que quienes llaman detecten condiciones de carrera y filas faltantes sin una lectura extra.
- **Haz pruebas de integración de la pasarela.** Prueba cada pasarela contra un motor de base de datos real (a menudo en un contenedor), y usa falsos para la lógica que está encima.
- **Una tabla, en sentido amplio.** Una pasarela también puede envolver una vista o un conjunto de procedimientos almacenados, y una consulta que hace join con una tabla de catálogo normalmente vive en la pasarela de la tabla principal a la que sirve.

## Usos conocidos

- El patrón DAO del catálogo Core J2EE Patterns, muy usado en aplicaciones Java con JDBC.
- `JdbcTemplate` de Spring y las clases `TableAdapter` de ADO.NET de Microsoft son bloques de construcción comunes para pasarelas de tabla.
- Muchas bases de código de Node.js construidas sobre `pg`, Knex o Kysely organizan sus consultas en un módulo por tabla, que es este patrón.

## Patrones relacionados

- [Pasarela de datos de fila](../pasarela-de-datos-de-fila/): un objeto por fila en lugar de uno por tabla.
- [Registro activo](../registro-activo/): una pasarela de fila con lógica de negocio agregada.
- [Mapeador de datos](../mapeador-de-datos/): mapea objetos de dominio ricos a tablas; úsalo con un modelo de dominio.
- [Repositorio](../repositorio/): una interfaz parecida a una colección sobre agregados de dominio, a menudo construida encima de mapeadores.
- [Pasarela](../pasarela/): el patrón general que este especializa.
- [Módulo de tabla](../módulo-de-tabla/): su compañero natural, que consume los conjuntos de registros que devuelve una pasarela.
- [Guion de transacción](../guion-de-transacción/): otro cliente común.
- [Conjunto de registros](../conjunto-de-registros/): un tipo de retorno típico en plataformas de conjuntos de registros.

## Referencias y lecturas adicionales

- Martin Fowler, *Patterns of Enterprise Application Architecture*, Addison-Wesley, 2002, capítulo 10, «Data Source Architectural Patterns». <https://martinfowler.com/books/eaa.html>
- Martin Fowler, «Table Data Gateway», catálogo de PoEAA. <https://martinfowler.com/eaaCatalog/tableDataGateway.html>
- Martin Fowler, «Gateway», martinfowler.com, 2021. <https://martinfowler.com/articles/gateway-pattern.html>
- Deepak Alur, John Crupi y Dan Malks, *Core J2EE Patterns: Best Practices and Design Strategies*, 2.ª edición, Prentice Hall, 2003. El patrón Data Access Object.
- Documentación de Spring Framework, «Using the JDBC Core Classes to Control Basic JDBC Processing and Error Handling». <https://docs.spring.io/spring-framework/reference/data-access/jdbc/core.html>
- OWASP, «SQL Injection Prevention Cheat Sheet». <https://cheatsheetseries.owasp.org/cheatsheets/SQL_Injection_Prevention_Cheat_Sheet.html>
- Wikipedia, «Table data gateway». <https://en.wikipedia.org/wiki/Table_data_gateway>
- Wikipedia, «Data access object». <https://en.wikipedia.org/wiki/Data_access_object>
