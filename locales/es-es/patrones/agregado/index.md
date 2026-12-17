---
title: Agregado
slug: agregado
category: domain-driven-design
kind: pattern
summary: Agrupa entidades y objetos de valor en un conjunto con una raíz que protege sus invariantes y que se carga, se cambia y se guarda como una sola unidad.
aliases:
  - Raíz de agregado
  - Frontera de consistencia
  - Aggregate
  - Aggregate Root
  - Consistency Boundary
tags:
  - domain-modeling
  - tactical-design
  - consistency
  - transactions
related:
  - entidad
  - objeto-de-valor
  - repositorio
  - evento-de-dominio
  - fábrica
  - control-de-concurrencia-optimista
  - saga
  - bandeja-de-salida-transaccional
---
# Agregado

## Resumen

Un agregado es un conjunto de entidades (consulta [Entidad](../entidad/)) y objetos de valor (consulta [Objeto de valor](../objeto-de-valor/)) que se trata como una sola unidad para los cambios de datos. Una entidad es la raíz del agregado: el código externo solo puede tener referencias a la raíz, y cada cambio pasa por ella, así que la raíz puede hacer cumplir las reglas que siempre deben cumplirse en todo el conjunto. Cada transacción cambia un agregado, y los agregados se refieren entre sí por identidad.

## También conocido como

Raíz de agregado (Aggregate Root; en sentido estricto, la raíz es la entidad de entrada, y el agregado es todo el conjunto). Frontera de consistencia (Consistency Boundary), que describe su propósito. No debe confundirse con el patrón de mensajería [Agregador](../agregador/), que combina mensajes relacionados, ni con las funciones de agregación como `SUM` en SQL.

## Intención

Definir fronteras claras alrededor de grupos de objetos que deben ser consistentes juntos, para que los [invariantes](https://en.wikipedia.org/wiki/Class_invariant) se hagan cumplir en un solo lugar, las transacciones se mantengan pequeñas y quienes usan el sistema de forma concurrente no corrompan los cambios de los demás.

## Problema

El sistema de compras de una empresa permite que varias personas empleadas editen la misma orden de compra. Cada orden tiene líneas (una pieza, una cantidad, un precio) y un límite de gasto aprobado. La regla es simple: el total de las líneas nunca debe exceder el límite aprobado.

El código modela `PurchaseOrder` y `OrderLine` como objetos separados, cada uno cargado y guardado por su cuenta, y la comprobación del límite se ejecuta en el controlador que añade una línea. Alicia abre la orden PO-881, con límite de 5000 $ y total actual de 4200 $, y añade una línea de 500 $. En el mismo momento, Beto abre la misma orden y cambia la cantidad de una línea existente, sumando 600 $. Cada comprobación pasa contra lo que cada persona vio. Ambos guardados tienen éxito, porque escribieron filas distintas. La orden ahora suma 5300 $ y nadie rompió una regla por su cuenta.

Hay un segundo fallo, el opuesto, en la misma base de código. Para estar «seguro», otro equipo hizo que `Supplier` tuviera una lista de cada orden de compra que se le ha hecho, todas cargadas juntas. Guardar cualquier orden ahora bloquea la fila del proveedor, y durante el cierre de mes, quienes compran agotan su tiempo de espera esperándose unos a otros en registros de proveedores que nunca quisieron cambiar.

Así que el sistema tiene fronteras que son a la vez demasiado pequeñas (un invariante que abarca la orden y sus líneas no está protegido) y demasiado grandes (órdenes sin relación compiten por un proveedor). Lo que le falta es una decisión deliberada sobre qué objetos deben cambiar juntos y cuáles no.

## Contexto y fuerzas

- **Algunas reglas abarcan varios objetos.** «El total de las líneas dentro del límite» involucra la orden y todas sus líneas.
- **La concurrencia es real.** Varias personas usuarias y procesos cambian datos a la vez; las comprobaciones basadas en lecturas desactualizadas mienten.
- **Las transacciones grandes duelen.** Bloquear o versionar muchos objetos juntos causa contención, interbloqueos y guardados fallidos bajo carga.
- **Los grafos de objetos invitan a deambular.** Si cada objeto puede navegar hacia cualquier otro, cualquier cambio puede tocar cualquier cosa, y nada tiene un dueño claro.
- **No toda regla debe cumplirse de inmediato.** Muchas reglas entre objetos pueden satisfacerse en segundos en lugar de dentro de la misma transacción, y al negocio a menudo le parece bien.
- **La distribución sube las apuestas.** En un sistema con varias bases de datos o servicios, no hay una transacción barata que abarque todo; consulta [el argumento de Pat Helland](https://www.cidrdb.org/cidr2007/papers/cidr07p15.pdf) de que los sistemas escalables deben trabajar dentro de esas fronteras.

## Solución

Agrupa las entidades y los objetos de valor en agregados y define fronteras alrededor de cada uno. Elige una entidad como la raíz de cada agregado, y permite que los objetos externos tengan referencias solo a la raíz. Dentro de la frontera, aplica todos los invariantes al final de cada operación. Persiste y recupera agregados completos, mediante un [Repositorio](../repositorio/) por cada raíz de agregado.

«Effective Aggregate Design» de Vaughn Vernon convirtió esto en cuatro reglas prácticas:

1. **Modela los invariantes verdaderos en fronteras de consistencia.** La frontera se traza alrededor de lo que debe ser consistente al final de cada transacción, no alrededor de lo que conceptualmente es «parte de» algo.
2. **Diseña agregados pequeños.** La mayoría de los agregados son una entidad raíz más unos cuantos objetos de valor. Los conjuntos grandes compiten entre sí y cargan lento.
3. **Haz referencia a otros agregados por identidad.** Una `PurchaseOrder` tiene un `SupplierId`, no un objeto `Supplier`. Esto mantiene explícitas las fronteras y permite que los agregados vivan en almacenes distintos.
4. **Usa consistencia eventual fuera de la frontera.** Una transacción modifica un agregado. Cuando un cambio debe causar cambios en otro sitio, publica un [Evento de dominio](../evento-de-dominio/) y actualiza el otro agregado en una transacción aparte.

Los participantes son:

- **Raíz del agregado**: una entidad con identidad global, el único punto de entrada para los cambios y la guardiana de los invariantes.
- **Entidades internas**: tienen una identidad local al agregado (la línea 3 de PO-881) y nunca se entregan para modificarse.
- **Objetos de valor**: partes inmutables como cantidades de dinero y cantidades de piezas.
- **Repositorio**: carga y guarda todo el agregado de forma atómica, normalmente con un número de versión para el [Control de concurrencia optimista](../control-de-concurrencia-optimista/).
- **Eventos de dominio**: anuncian los cambios a los que reaccionan otros agregados o contextos.

## Estructura

```mermaid
classDiagram
    direction LR
    class PurchaseOrder {
        <<aggregate root>>
        +PurchaseOrderId id
        +SupplierId supplierId
        -Money approvedLimit
        -int version
        +addLine(partNumber, quantity, unitPrice)
        +changeQuantity(lineNo, quantity)
        +submit()
        -assertWithinLimit()
    }
    class OrderLine {
        <<entity>>
        +int lineNo
        +string partNumber
        +int quantity
        +Money unitPrice
    }
    class Money {
        <<value object>>
    }
    class Supplier {
        <<separate aggregate root>>
        +SupplierId id
    }
    PurchaseOrder "1" *-- "many" OrderLine
    OrderLine --> Money
    PurchaseOrder ..> Supplier : references by id only
```

`PurchaseOrder` es dueña de sus líneas; nada de fuera puede alcanzar una `OrderLine` excepto mediante la raíz. Cada operación que podría afectar el total pasa por la raíz, que comprueba el límite antes de terminar. El proveedor es un agregado aparte referenciado por ID, así que cambiar una orden nunca carga ni bloquea al proveedor. El campo `version` permite que el repositorio detecte los guardados concurrentes de la misma orden.

## Ejemplo

```typescript
export class Money {
  private constructor(readonly cents: number, readonly currency: string) {}
  static of(cents: number, currency = "USD"): Money {
    if (!Number.isInteger(cents)) throw new Error("Money must be whole cents");
    return new Money(cents, currency);
  }
  add(other: Money): Money {
    if (other.currency !== this.currency) throw new Error("Currency mismatch");
    return new Money(this.cents + other.cents, this.currency);
  }
  times(quantity: number): Money {
    return new Money(this.cents * quantity, this.currency);
  }
  greaterThan(other: Money): boolean {
    return this.cents > other.cents;
  }
}

class OrderLine {
  constructor(
    readonly lineNo: number,
    readonly partNumber: string,
    private _quantity: number,
    readonly unitPrice: Money,
  ) {}
  get quantity(): number { return this._quantity; }
  get subtotal(): Money { return this.unitPrice.times(this._quantity); }
  // Only the root calls this; the class is not exported.
  setQuantity(quantity: number): void { this._quantity = quantity; }
}

export class LimitExceededError extends Error {
  constructor(orderId: string, total: Money, limit: Money) {
    super(`Purchase order ${orderId} would total ${total.cents} cents, over its limit of ${limit.cents}`);
    this.name = "LimitExceededError";
  }
}

export type PurchaseOrderEvent =
  | { type: "PurchaseOrderSubmitted"; orderId: string; supplierId: string; totalCents: number };

type Status = "draft" | "submitted";

export interface PurchaseOrderView {
  id: string;
  supplierId: string;
  status: Status;
  totalCents: number;
  lines: ReadonlyArray<{ lineNo: number; partNumber: string; quantity: number; unitPriceCents: number }>;
}

export class PurchaseOrder {
  private readonly lines: OrderLine[] = [];
  private status: Status = "draft";
  private readonly events: PurchaseOrderEvent[] = [];

  constructor(
    readonly id: string,
    readonly supplierId: string, // a reference by identity, not a Supplier object
    private readonly approvedLimit: Money,
    public version = 0,
  ) {}

  addLine(partNumber: string, quantity: number, unitPrice: Money): void {
    this.ensureDraft();
    if (quantity <= 0) throw new Error("Quantity must be positive");
    const lineNo = this.lines.length + 1;
    this.lines.push(new OrderLine(lineNo, partNumber, quantity, unitPrice));
    this.assertWithinLimit(() => this.lines.pop());
  }

  changeQuantity(lineNo: number, quantity: number): void {
    this.ensureDraft();
    const line = this.lines.find((l) => l.lineNo === lineNo);
    if (!line) throw new Error(`No line ${lineNo} on ${this.id}`);
    if (quantity <= 0) throw new Error("Quantity must be positive");
    const previous = line.quantity;
    line.setQuantity(quantity);
    this.assertWithinLimit(() => line.setQuantity(previous));
  }

  submit(): void {
    this.ensureDraft();
    if (this.lines.length === 0) throw new Error("Cannot submit an empty purchase order");
    this.status = "submitted";
    this.events.push({ type: "PurchaseOrderSubmitted", orderId: this.id, supplierId: this.supplierId, totalCents: this.total.cents });
  }

  get total(): Money {
    return this.lines.reduce((sum, line) => sum.add(line.subtotal), Money.of(0, this.approvedLimit.currency));
  }

  // Outsiders get a read-only view, never the internal OrderLine objects.
  view(): PurchaseOrderView {
    return {
      id: this.id, supplierId: this.supplierId, status: this.status, totalCents: this.total.cents,
      lines: this.lines.map((l) => ({ lineNo: l.lineNo, partNumber: l.partNumber, quantity: l.quantity, unitPriceCents: l.unitPrice.cents })),
    };
  }

  pullEvents(): PurchaseOrderEvent[] {
    return this.events.splice(0, this.events.length);
  }

  private assertWithinLimit(undo: () => void): void {
    const total = this.total;
    if (total.greaterThan(this.approvedLimit)) {
      undo(); // leave the aggregate exactly as it was
      throw new LimitExceededError(this.id, total, this.approvedLimit);
    }
  }

  private ensureDraft(): void {
    if (this.status !== "draft") throw new Error(`Purchase order ${this.id} is ${this.status}`);
  }
}
```

El repositorio guarda todo el agregado con una comprobación de versión. Eso es lo que convierte la carrera entre Alicia y Beto en un conflicto limpio en lugar de una violación silenciosa de la regla.

```typescript
export class ConcurrencyConflictError extends Error {}

export interface PurchaseOrderRepository {
  findById(id: string): Promise<PurchaseOrder | undefined>;
  // Saves root, lines, and pending events atomically if the stored version still equals order.version.
  save(order: PurchaseOrder): Promise<void>;
}

export class AddLineHandler {
  constructor(private readonly orders: PurchaseOrderRepository) {}

  async handle(cmd: { orderId: string; partNumber: string; quantity: number; unitPriceCents: number }): Promise<void> {
    const order = await this.orders.findById(cmd.orderId);
    if (!order) throw new Error(`Unknown purchase order ${cmd.orderId}`);
    order.addLine(cmd.partNumber, cmd.quantity, Money.of(cmd.unitPriceCents));
    await this.orders.save(order); // one aggregate per transaction
  }
}

// What happens to Alice and Bob now:
// 1. Both load PO-881 at version 7 (total $4,200, limit $5,000).
// 2. Alice adds a $500 line; the root checks $4,700 <= $5,000 and her save moves it to version 8.
// 3. Bob raises a quantity by $600; his in-memory check passes against version 7,
//    but save() finds version 8 in storage and throws ConcurrencyConflictError.
// 4. Bob's client reloads (total $4,700) and retries: the root now rejects $5,300 with LimitExceededError.
```

La reacción al envío de la orden ocurre fuera del agregado. Un manejador que escucha `PurchaseOrderSubmitted` actualiza la cifra de compromisos abiertos del proveedor en su propia transacción. Si la actualización del proveedor falla, se reintenta; la orden de compra no la espera, y nunca bloquea al proveedor.

```typescript
interface SupplierRepository {
  findById(id: string): Promise<{ recordCommitment(cents: number, orderId: string): void } | undefined>;
  save(supplier: unknown): Promise<void>;
}

export async function onPurchaseOrderSubmitted(
  event: Extract<PurchaseOrderEvent, { type: "PurchaseOrderSubmitted" }>,
  suppliers: SupplierRepository,
): Promise<void> {
  const supplier = await suppliers.findById(event.supplierId);
  if (!supplier) return;
  supplier.recordCommitment(event.totalCents, event.orderId); // idempotent per orderId
  await suppliers.save(supplier);
}
```

En producción guardarías los eventos en la misma transacción que la orden, usando una [Bandeja de salida transaccional](../bandeja-de-salida-transaccional/), para que un evento nunca se pierda si el proceso se cae entre el guardado y la publicación.

## Cuándo usarlo

- Tienes un [Modelo de dominio](../modelo-de-dominio/) con invariantes que abarcan varios objetos y deben cumplirse después de cada cambio.
- Varias personas usuarias o procesos modifican los mismos objetos de negocio de forma concurrente.
- Necesitas reglas claras sobre lo que una transacción puede tocar, sobre todo a medida que el sistema crece o se distribuye.
- Quieres que cada repositorio, flujo de eventos o servicio sea dueño de unidades de datos bien definidas. Los agregados son la unidad natural para los flujos de la [Fuente de eventos](../fuente-de-eventos/).
- Los grafos de objetos están tan conectados que cualquier cambio parece cargar y bloquear media base de datos.

## Cuándo no usarlo

- Para pantallas CRUD simples sin invariantes entre objetos; un [Guion de transacción](../guion-de-transacción/) o un [Registro activo](../registro-activo/) tiene menos ceremonia.
- Para modelos de lectura, informes y búsqueda. Consúltalos directamente, o construye proyecciones con la [Segregación de responsabilidades de comandos y consultas](../segregación-de-responsabilidades-de-comandos-y-consultas/) (CQRS); cargar agregados para mostrar listas es lento e inútil.
- Cuando una regla de verdad debe cumplirse a la vez en muchas instancias (por ejemplo, «los nombres de usuario son únicos globalmente») y tratas de forzarla en un agregado enorme. Usa una restricción de base de datos, un agregado de reserva o un [Servicio de dominio](../servicio-de-dominio/) con una comprobación dedicada.
- Cuando el negocio no puede tolerar ningún retraso entre cambios relacionados y esos cambios no pueden compartir una frontera. Revisa de nuevo el modelo o acepta a conciencia una frontera más grande, en lugar de fingir que los agregados pequeños son gratis.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Los invariantes se hacen cumplir exactamente en un lugar | Elegir las fronteras es difícil y los errores son costosos de deshacer |
| Transacciones pequeñas y predecibles con poca contención | Las reglas entre agregados pasan a ser eventualmente consistentes |
| Una unidad clara para la persistencia, la caché, los eventos y el sharding | Más eventos, manejadores y modos de fallo que gestionar |
| Las ediciones concurrentes fallan de forma ruidosa en lugar de corromper los datos | Algunas consultas necesitan proyecciones en lugar de navegación |
| Las fronteras se corresponden bien con servicios y bases de datos | A quienes están acostumbrados a grafos de objetos ricos les resultan incómodas las referencias por ID |

La tensión central está entre la consistencia y la concurrencia. Un agregado más grande puede hacer cumplir más reglas de forma atómica, pero se carga con más frecuencia, se bloquea con más frecuencia y entra en conflicto con más frecuencia. Un agregado más pequeño escala y se mantiene rápido, pero empuja las reglas a la consistencia eventual, con eventos y compensaciones. El consejo de Vernon es empezar pequeño y agrandar una frontera solo cuando un invariante verdadero lo exija, y preguntar a las personas expertas en el dominio con qué rapidez necesita realmente satisfacerse una regla entre agregados. La respuesta a menudo es «en unos cuantos minutos está bien».

## Notas de implementación

- **Encuentra primero los invariantes.** Pregunta «¿qué debe ser cierto después de cada cambio?». Esas reglas, y solo esas, definen la frontera.
- **Mantén privados los detalles internos.** No exportes las clases de las entidades internas ni devuelvas colecciones mutables. Devuelve copias o vistas de solo lectura.
- **Un repositorio por raíz de agregado.** No existe un `OrderLineRepository`.
- **Versiona la raíz.** Incrementa una versión en cada guardado de cualquier parte del agregado, y compruébala, para que los cambios a las líneas también entren en conflicto correctamente.
- **Deja válido el agregado ante un fallo.** Valida antes de mutar, o deshaz como hace el ejemplo, para que un error lanzado nunca deje un estado aplicado a medias en memoria.
- **Coordina entre agregados con eventos.** Usa manejadores para las reacciones simples y una [Saga](../saga/) o un [Gestor de procesos](../gestor-de-procesos/) para los flujos de varios pasos con compensación.
- **Vigila el tamaño.** Los agregados con miles de hijos (todos los comentarios de una publicación, todas las transacciones de una cuenta) suelen indicar un agregado faltante. Modela a los hijos como sus propios agregados que hacen referencia al padre por ID.
- **No lo confundas con la [Unidad de trabajo](../unidad-de-trabajo/).** Una unidad de trabajo rastrea los cambios dentro de una transacción de negocio; el agregado define lo que esa transacción debería poder cambiar.

## Usos conocidos

- *Domain-Driven Design* de Evans usa una orden de compra con un límite aprobado y líneas de artículos para ilustrar los invariantes de los agregados, y el ejemplo del transporte de carga para las fronteras.
- Los ensayos «Effective Aggregate Design» de Vernon e *Implementing Domain-Driven Design* usan un product backlog de Scrum para mostrar por qué los agregados grandes fallan bajo concurrencia.
- Las bases de datos de fuente de eventos como EventStoreDB (ahora KurrentDB) organizan los flujos por instancia de agregado, y frameworks como Axon Framework (Java) construyen su modelo de comandos alrededor de los agregados.
- La aplicación de referencia eShopOnContainers de Microsoft modela `Order` como una raíz de agregado con sus artículos de pedido en su microservicio de pedidos.

## Patrones relacionados

- [Entidad](../entidad/): la raíz y cualquier objeto interno con identidad.
- [Objeto de valor](../objeto-de-valor/): las partes inmutables que hacen pequeños y seguros a los agregados.
- [Repositorio](../repositorio/): carga y guarda agregados completos, un repositorio por raíz.
- [Fábrica](../fábrica/): crea agregados complejos en un estado inicial válido.
- [Evento de dominio](../evento-de-dominio/): cómo los agregados anuncian los cambios a los que reaccionan otros.
- [Control de concurrencia optimista](../control-de-concurrencia-optimista/): detecta los guardados concurrentes del mismo agregado.
- [Saga](../saga/): coordina el trabajo de larga duración entre varios agregados o servicios.
- [Bandeja de salida transaccional](../bandeja-de-salida-transaccional/): publica de forma fiable los eventos de un agregado junto con su cambio de estado.

## Referencias y lecturas adicionales

- Eric Evans, *Domain-Driven Design: Tackling Complexity in the Heart of Software*, Addison-Wesley, 2003, capítulo 6, «The Life Cycle of a Domain Object». <https://www.informit.com/store/domain-driven-design-tackling-complexity-in-the-heart-9780321125217>
- Vaughn Vernon, «Effective Aggregate Design», partes I a III, 2011. <https://www.dddcommunity.org/library/vernon_2011/>
- Vaughn Vernon, *Implementing Domain-Driven Design*, Addison-Wesley, 2013, capítulo 10, «Aggregates». <https://www.informit.com/store/implementing-domain-driven-design-9780321834577>
- Martin Fowler, «DDD_Aggregate», martinfowler.com, 2013. <https://martinfowler.com/bliki/DDD_Aggregate.html>
- Pat Helland, «Life beyond Distributed Transactions: an Apostate's Opinion», Conference on Innovative Data Systems Research (CIDR), 2007. <https://www.cidrdb.org/cidr2007/papers/cidr07p15.pdf>
- Eric Evans, *Domain-Driven Design Reference: Definitions and Pattern Summaries*, Domain Language, 2015. <https://www.domainlanguage.com/ddd/reference/>
- Microsoft, «Design a microservice domain model», .NET Microservices: Architecture for Containerized .NET Applications. <https://learn.microsoft.com/en-us/dotnet/architecture/microservices/microservice-ddd-cqrs-patterns/microservice-domain-model>
- Microsoft, «Using tactical DDD to design microservices», Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/microservices/model/tactical-ddd>
- Vlad Khononov, *Learning Domain-Driven Design*, O'Reilly, 2021.
