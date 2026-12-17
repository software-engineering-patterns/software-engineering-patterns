---
title: Mapeo dependiente
slug: mapeo-dependiente
category: enterprise-application
kind: pattern
summary: Deja que el mapeador del dueño cargue y guarde una clase hija que no tiene identidad propia, para que la hija nunca necesite un mapeador, un campo de identidad ni un rastreo de cambios aparte.
aliases:
  - Colección propia
  - Colección de elementos
  - Dependent Mapping
  - Owned Collection
  - Element Collection
tags:
  - object-relational-mapping
  - persistence
  - aggregates
  - relational-databases
related:
  - mapeo-de-clave-foránea
  - valor-incrustado
  - agregado
  - mapeador-de-datos
  - unidad-de-trabajo
  - campo-de-identidad
  - objeto-de-valor
  - bloqueo-optimista-fuera-de-línea
---
# Mapeo dependiente

## Resumen

El mapeo dependiente pone a una clase a cargo de persistir otra. La dependiente (una línea de pedido, una parada de ruta, un concepto de factura) pertenece exactamente a un dueño y no tiene significado por sí sola, así que no recibe mapeador, ni [Campo de identidad](../campo-de-identidad/) propio, ni entrada en el mapa de identidad. El mapeador del dueño carga las dependientes junto con el dueño y, al guardar, normalmente las elimina y las reescribe en bloque.

## También conocido como

Colección propia (owned collection) o colección de elementos (element collection). La Java Persistence API llama `@ElementCollection` a una colección de dependientes incrustables, y Entity Framework Core las llama tipos de entidad propios (owned entity types) cuando se mapean con `OwnsMany`.

## Intención

Simplificar la persistencia de objetos a los que solo se llega a través de un único dueño, haciendo que el dueño sea responsable de todo su ciclo de vida en la base de datos.

## Problema

Un sistema de compras tiene órdenes de compra, y cada orden tiene líneas: un SKU, una cantidad y un precio unitario. Una línea no significa nada fuera de su orden. Nadie busca directamente "la línea 3", ningún otro objeto tiene una referencia a ella, y cuando se elimina la orden, sus líneas se van con ella.

Si mapeas las líneas como cualquier otra entidad, pagas por maquinaria que no necesitan. Cada línea recibe una clave sustituta, un mapeador, un lugar en el mapa de identidad y un registro en la [Unidad de trabajo](../unidad-de-trabajo/) por cada inserción, actualización y eliminación. El código que edita una cantidad tiene que acordarse de marcar la línea como modificada. El código que quita una línea tiene que marcarla para eliminarla. Cuando una persona compradora reordena las líneas, elimina dos y agrega una, el mapeador debe calcular una secuencia precisa de actualizaciones y eliminaciones entre filas. Cada uno de esos pasos es un lugar para un bug, y ninguno atiende un requisito real, porque lo único que alguien hace con las líneas es cargarlas y guardarlas junto con la orden.

## Contexto y fuerzas

- **La hija tiene un dueño, de por vida.** Nunca se comparte, nunca se mueve a otro dueño y nunca se referencia desde otro lugar.
- **La hija se lee y se escribe a través del dueño.** Ninguna consulta, pantalla o servicio la carga sola.
- **El rastreo preciso de cambios es costoso.** Rastrear por separado el estado modificado de cada hija multiplica el código del mapeador y las entradas de la unidad de trabajo.
- **Las reescrituras en bloque cuestan escrituras.** Eliminar y volver a insertar cada línea en cada guardado hace más E/S de la estrictamente necesaria.
- **Las reglas de consistencia abarcan al dueño y a las hijas.** El total de una orden, los límites de líneas o las verificaciones de crédito involucran todas las líneas a la vez, así que deberían cambiar juntas.
- **Otro código tendrá la tentación de meter mano.** Si algo fuera del dueño tiene una referencia a una dependiente, el guardado en bloque puede invalidarla en silencio.

## Solución

Dale al mapeador del dueño toda la responsabilidad sobre las dependientes.

- **Carga.** Cuando se carga el dueño, el mapeador carga sus dependientes en la misma operación, ya sea con un join o con una segunda consulta indexada por el ID del dueño, y las construye como objetos simples dentro del dueño.
- **Guardado.** Cuando se inserta el dueño, el mapeador inserta sus dependientes. Cuando se actualiza el dueño, el mapeador elimina todas las filas dependientes del dueño e inserta las actuales. Cuando se elimina el dueño, las dependientes también se eliminan, normalmente mediante una clave foránea en cascada.
- **Rastreo de cambios.** Las dependientes no se registran en la unidad de trabajo. Cualquier cambio a una dependiente pasa por un método del dueño, que marca al dueño como modificado. El dueño es la unidad de persistencia.
- **Identidad.** Las filas dependientes necesitan una clave en la base de datos, pero puede derivarse: la clave del dueño más una posición o un número de línea. No se requiere identidad en memoria, lo que vuelve a las dependientes buenas candidatas para ser un [Objeto de valor](../objeto-de-valor/) inmutable.

Participantes:

- **Dueño** (`PurchaseOrder`), una entidad con un campo de identidad.
- **Dependiente** (`OrderLine`), a la que solo se llega a través del dueño.
- **Mapeador del dueño**, que lee y escribe ambas tablas.

El patrón es el lado de persistencia de un [Agregado](../agregado/) del diseño guiado por el dominio: el dueño es la raíz del agregado, y las dependientes son partes internas que el mundo exterior no puede referenciar.

## Estructura

```mermaid
classDiagram
  class PurchaseOrder {
    +id: number
    +supplierId: number
    +version: number
    +lines: OrderLine[]
    +addLine()
    +changeQuantity()
    +removeLine()
  }
  class OrderLine {
    +sku: string
    +quantity: number
    +unitPriceCents: number
  }
  class PurchaseOrderMapper {
    +find(id)
    +insert(order)
    +update(order)
  }
  PurchaseOrder *-- "0..*" OrderLine : owns
  PurchaseOrderMapper ..> PurchaseOrder : loads and saves
  PurchaseOrderMapper ..> OrderLine : loads and saves
```

El rombo de composición es la parte importante: una línea solo existe dentro de su orden. No hay un `OrderLineMapper`. En la base de datos, `purchase_order_lines` tiene una clave foránea a `purchase_orders` con `ON DELETE CASCADE` y una clave primaria `(order_id, line_no)`, donde `line_no` es la posición que asigna el mapeador al guardar.

## Ejemplo

Las líneas son valores inmutables. Cada cambio pasa por la orden, que rastrea su propio indicador de modificación. El mapeador reescribe las líneas dentro de la misma transacción que actualiza el encabezado, y usa una columna de versión para detectar ediciones concurrentes.

```typescript
interface Sql {
  query<T>(text: string, params?: readonly unknown[]): Promise<T[]>;
  transaction<T>(work: (tx: Sql) => Promise<T>): Promise<T>;
}

class OrderLine {
  constructor(
    readonly sku: string,
    readonly quantity: number,
    readonly unitPriceCents: number,
  ) {
    if (!Number.isInteger(quantity) || quantity <= 0) throw new RangeError("quantity must be a positive integer");
  }

  get totalCents(): number {
    return this.quantity * this.unitPriceCents;
  }
}

class PurchaseOrder {
  private dirty = false;

  constructor(
    readonly id: number,
    readonly supplierId: number,
    readonly version: number,
    private lines: OrderLine[],
  ) {}

  get items(): readonly OrderLine[] {
    return this.lines;
  }

  get totalCents(): number {
    return this.lines.reduce((sum, l) => sum + l.totalCents, 0);
  }

  get isDirty(): boolean {
    return this.dirty;
  }

  addLine(sku: string, quantity: number, unitPriceCents: number): void {
    if (this.lines.length >= 200) throw new Error("an order holds at most 200 lines");
    this.lines = [...this.lines, new OrderLine(sku, quantity, unitPriceCents)];
    this.dirty = true;
  }

  changeQuantity(sku: string, quantity: number): void {
    this.lines = this.lines.map((l) => (l.sku === sku ? new OrderLine(l.sku, quantity, l.unitPriceCents) : l));
    this.dirty = true;
  }

  removeLine(sku: string): void {
    this.lines = this.lines.filter((l) => l.sku !== sku);
    this.dirty = true;
  }
}

type OrderRow = { id: number; supplier_id: number; version: number };
type LineRow = { sku: string; quantity: number; unit_price_cents: number };

class PurchaseOrderMapper {
  constructor(private readonly db: Sql) {}

  async find(id: number): Promise<PurchaseOrder | undefined> {
    const [row] = await this.db.query<OrderRow>(
      "SELECT id, supplier_id, version FROM purchase_orders WHERE id = $1",
      [id],
    );
    if (!row) return undefined;
    const lines = await this.db.query<LineRow>(
      "SELECT sku, quantity, unit_price_cents FROM purchase_order_lines WHERE order_id = $1 ORDER BY line_no",
      [id],
    );
    return new PurchaseOrder(
      row.id,
      row.supplier_id,
      row.version,
      lines.map((l) => new OrderLine(l.sku, l.quantity, l.unit_price_cents)),
    );
  }

  async update(order: PurchaseOrder): Promise<void> {
    if (!order.isDirty) return;
    await this.db.transaction(async (tx) => {
      const bumped = await tx.query<{ id: number }>(
        "UPDATE purchase_orders SET version = version + 1, total_cents = $3 WHERE id = $1 AND version = $2 RETURNING id",
        [order.id, order.version, order.totalCents],
      );
      if (bumped.length === 0) throw new Error(`Purchase order ${order.id} was changed by someone else`);

      // Dependents have no identity to track, so replace them wholesale.
      await tx.query("DELETE FROM purchase_order_lines WHERE order_id = $1", [order.id]);
      await this.insertLines(tx, order);
    });
  }

  private async insertLines(tx: Sql, order: PurchaseOrder): Promise<void> {
    const lines = order.items;
    if (lines.length === 0) return;
    await tx.query(
      `INSERT INTO purchase_order_lines (order_id, line_no, sku, quantity, unit_price_cents)
       SELECT $1, n, sku, qty, price
         FROM unnest($2::int[], $3::text[], $4::int[], $5::int[]) AS t(n, sku, qty, price)`,
      [
        order.id,
        lines.map((_, i) => i + 1),
        lines.map((l) => l.sku),
        lines.map((l) => l.quantity),
        lines.map((l) => l.unitPriceCents),
      ],
    );
  }
}

// Usage: a buyer edits a draft order.
export async function reviseDraft(db: Sql, orderId: number): Promise<number> {
  const mapper = new PurchaseOrderMapper(db);
  const order = await mapper.find(orderId);
  if (!order) throw new Error(`No purchase order ${orderId}`);

  order.changeQuantity("BOLT-M8-50", 400);
  order.removeLine("WASHER-M8");
  order.addLine("NUT-M8", 400, 4);

  await mapper.update(order);
  return order.totalCents;
}
```

Observa lo que falta. No hay `OrderLineMapper`, ni IDs de línea en memoria, ni indicadores de modificación por línea. La orden protege sus propias invariantes (el límite de 200 líneas, las cantidades positivas) y el mapeador trata toda la orden como una unidad. La verificación de versión en la fila del encabezado también protege las líneas, porque nadie puede reescribir las líneas sin incrementar el encabezado; es una pequeña instancia de [Bloqueo optimista fuera de línea](../bloqueo-optimista-fuera-de-línea/) aplicada a nivel del dueño.

## Cuándo usarlo

- Los objetos hijos tienen exactamente un dueño durante toda su vida: líneas de pedido, conceptos de factura, paradas de ruta, ingredientes de una receta, entradas del historial de direcciones.
- Nada fuera del dueño tiene una referencia a una hija, y ninguna consulta carga hijas sin su dueño.
- Las colecciones son de tamaño pequeño a moderado, así que reescribirlas al guardar es barato.
- Estás modelando un agregado DDD y quieres que la frontera de persistencia coincida con la frontera de consistencia.
- Las hijas son valores por naturaleza, y te gustaría hacerlas inmutables.

## Cuándo no usarlo

- Otros objetos necesitan referenciar directamente a la hija, por ejemplo un envío que apunta a líneas de pedido específicas. Ahora la hija necesita su propia identidad; mapéala con [Mapeo de clave foránea](../mapeo-de-clave-foránea/).
- La colección es grande (miles de filas) o cambia un elemento a la vez con mucha frecuencia. Eliminar y volver a insertar genera mucho tráfico de escritura y contención de bloqueos; rastrea los cambios por fila en su lugar.
- Las filas hijas son el destino de claves foráneas de otras tablas o de triggers de auditoría que tratan las eliminaciones e inserciones como eliminaciones reales.
- La "hija" es un solo valor con unos cuantos campos en lugar de una colección. [Valor incrustado](../valor-incrustado/) lo guarda en la fila del dueño sin una segunda tabla.
- Los reportes y otros servicios consultan mucho a las hijas por su cuenta. Verán cambiar los números de línea en cada guardado, lo que puede romper sus suposiciones.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Un mapeador por agregado; sin mapeadores, campos de identidad ni entradas en el mapa de identidad para las hijas. | Cada guardado del dueño reescribe todas sus hijas, aunque solo haya cambiado una. |
| El rastreo de cambios se reduce a un solo indicador de modificación en el dueño. | Las hijas no pueden referenciarse desde fuera, lo cual debe hacerse cumplir por convención o por diseño. |
| Las dependientes pueden ser valores inmutables, lo que elimina una clase de bugs de alias. | El historial y los triggers a nivel de fila ven eliminaciones e inserciones en lugar de actualizaciones. |
| El bloqueo a nivel del dueño protege todo el agregado de forma consistente. | Los números de línea o las posiciones se reasignan al guardar, así que no son identificadores estables. |
| La carga y el guardado se alinean con la frontera de consistencia del dominio. | Las colecciones grandes vuelven lento el enfoque en bloque. |

La tensión central es la precisión contra la simplicidad. Rastrear cada fila hija por separado te da escrituras mínimas e identidades de fila estables, y cuesta mucho código y muchos bugs. El mapeo dependiente renuncia a esa precisión a propósito: el dueño es lo único con identidad, y sus hijas se reescriben como un bloque. La apuesta rinde frutos cuando las hijas son pocas, privadas de su dueño y siempre se manejan juntas, que es justo la forma de un agregado bien diseñado.

## Notas de implementación

- **Encauza todos los cambios a través del dueño.** Expón la colección como de solo lectura (`readonly OrderLine[]`) y dale al dueño métodos para las ediciones. Si quienes llaman pueden meter elementos en el arreglo, el dueño no puede saber que fue modificado.
- **Haz inmutables las dependientes** cuando puedas. Reemplazar una línea en lugar de mutarla significa que ninguna referencia desactualizada puede cambiarla a espaldas del dueño.
- **Compara en lugar de reescribir** si la colección crece. Puedes conservar las reglas de propiedad del mapeo dependiente y aun así calcular inserciones, actualizaciones y eliminaciones comparando con una instantánea tomada al cargar.
- **Usa eliminaciones en cascada** en la clave foránea de la tabla dependiente, para que eliminar al dueño no pueda dejar huérfanos.
- **Anida con cuidado.** Una dependiente puede tener dependientes propias (una parada de ruta con sus ventanas de entrega). El mapeador raíz maneja todos los niveles, así que mantén poca profundidad.
- **Prueba con un viaje de ida y vuelta.** Carga un dueño, cámbialo, guárdalo, vuelve a cargarlo y compara. Eso detecta bugs de orden y columnas olvidadas más rápido que las pruebas unitarias del SQL del mapeador.

## Usos conocidos

- `@ElementCollection` de la Java Persistence API mapea una colección de valores básicos o incrustables a una tabla de colección propiedad de la entidad, sin una identidad de entidad aparte. Para colecciones no ordenadas y sin clave, Hibernate generalmente vuelve a crear las filas de la colección cuando cambian, que es la misma estrategia de eliminar y volver a insertar.
- Los tipos de entidad propios de Entity Framework Core con `OwnsMany` guardan las colecciones propias en una tabla aparte, que se carga y se guarda a través del dueño.
- Las bases de datos de documentos como MongoDB incrustan arreglos hijos dentro del documento padre, lo que da la misma semántica de propiedad con otra disposición de almacenamiento.

## Patrones relacionados

- [Agregado](../agregado/): el concepto del diseño guiado por el dominio que el mapeo dependiente implementa en la capa de persistencia.
- [Mapeo de clave foránea](../mapeo-de-clave-foránea/): el mapeo general para hijas que tienen identidad propia y pueden moverse entre dueños.
- [Valor incrustado](../valor-incrustado/): guarda un solo valor dependiente en la propia fila del dueño en lugar de una tabla hija.
- [Objeto de valor](../objeto-de-valor/): la forma natural de las dependientes, ya que no necesitan identidad.
- [Campo de identidad](../campo-de-identidad/): lo requiere el dueño, no sus dependientes.
- [Unidad de trabajo](../unidad-de-trabajo/): rastrea solo al dueño; las dependientes nunca se registran.
- [Mapeador de datos](../mapeador-de-datos/): el mapeador de datos del dueño hace todo el trabajo.
- [Bloqueo optimista fuera de línea](../bloqueo-optimista-fuera-de-línea/): una versión en el dueño protege toda la colección.

## Referencias y lecturas adicionales

- Martin Fowler, *Patterns of Enterprise Application Architecture*, Addison-Wesley, 2002. La fuente del patrón. <https://martinfowler.com/books/eaa.html>
- Martin Fowler, "Dependent Mapping", Catalog of Patterns of Enterprise Application Architecture. <https://martinfowler.com/eaaCatalog/dependentMapping.html>
- Eric Evans, *Domain-Driven Design: Tackling Complexity in the Heart of Software*, Addison-Wesley, 2003. Define los agregados, la contraparte del lado del dominio de este patrón. <https://www.informit.com/store/domain-driven-design-tackling-complexity-in-the-heart-9780321125217>
- Vaughn Vernon, *Implementing Domain-Driven Design*, Addison-Wesley, 2013. Guía práctica sobre el diseño y la persistencia de agregados.
- Microsoft, "Owned Entity Types", documentación de Entity Framework Core. <https://learn.microsoft.com/en-us/ef/core/modeling/owned-entities>
- Hibernate ORM User Guide, "Collections". <https://docs.jboss.org/hibernate/orm/current/userguide/html_single/Hibernate_User_Guide.html>
- Especificación de Jakarta Persistence. <https://jakarta.ee/specifications/persistence/>
- Wikipedia, "Object composition". <https://en.wikipedia.org/wiki/Object_composition>
