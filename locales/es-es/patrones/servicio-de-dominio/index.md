---
title: Servicio de dominio
slug: servicio-de-dominio
category: domain-driven-design
kind: pattern
summary: Pon una operación de dominio importante que no pertenece de forma natural a ninguna entidad ni objeto de valor en un servicio sin estado nombrado en el lenguaje ubicuo.
aliases:
  - Servicio (DDD)
  - Domain Service
  - Service (DDD)
tags:
  - domain-modeling
  - tactical-design
  - business-logic
related:
  - servicio-de-aplicación
  - agregado
  - entidad
  - objeto-de-valor
  - modelo-de-dominio-anémico
  - capa-de-servicio
  - especificación
  - fabricación-pura
---
# Servicio de dominio

## Resumen

Un servicio de dominio es una operación sin estado en el modelo de dominio que expresa un concepto de negocio que no pertenece a ninguna [Entidad](../entidad/) ni a ningún [Objeto de valor](../objeto-de-valor/) en particular. Se nombra con un verbo o una actividad del [Lenguaje ubicuo](../lenguaje-ubicuo/), recibe y devuelve objetos de dominio y contiene lógica de negocio real. Es distinto de un [Servicio de aplicación](../servicio-de-aplicación/), que orquesta un caso de uso y no contiene reglas de negocio.

## También conocido como

Servicio (Service), en el vocabulario original de Evans. Como «servicio» está muy sobrecargado, la mayoría de los equipos dicen «servicio de dominio» para distinguirlo de los servicios de aplicación, los servicios de infraestructura, los servicios web y los microservicios.

## Intención

Darle un hogar explícito en el modelo al comportamiento de dominio importante que abarca varios objetos, o que no encaja de forma natural en ninguno de ellos, sin deformar a las entidades con responsabilidades que no deberían tener y sin filtrar la lógica hacia el código de aplicación.

## Problema

Una tienda en línea envía desde cuatro almacenes regionales. Cuando se hace un pedido, el sistema debe decidir qué almacén o almacenes lo sirven. Las reglas vienen del equipo de operaciones: preferir un solo almacén que pueda enviarlo todo, porque los envíos divididos cuestan más; entre esos, elegir el que tenga el menor coste de envío a la región de la persona cliente; si ninguno puede enviarlo todo, dividir el pedido, sirviendo tanto como sea posible primero desde el almacén más barato; nunca asignar existencias reservadas para los niveles de seguridad.

¿Dónde va esa lógica? El equipo probó tres lugares, y todos se sintieron mal.

Primero pusieron `allocate()` en `Order`. Pero entonces `Order` necesitaba acceso a las existencias de cada almacén y a la tabla de costes de envío, lo que arrastró conceptos de inventario y logística al modelo de pedidos e hizo imposible cargar un pedido sin cargar media red de almacenes.

Luego la pusieron en `Warehouse`. Pero la asignación no trata de un almacén; los compara a todos. Un método `Warehouse.allocate(order, otherWarehouses)` era una confesión de que el método no pertenecía ahí.

Por último la pusieron en el `PlaceOrderController`, junto al análisis de HTTP, la transacción y el envío de correos. Eso funcionó, hasta que el proceso por lotes de reasignación y la herramienta de atención al cliente necesitaron cada uno las mismas reglas y las copiaron. Seis meses después las tres copias no coincidían sobre las existencias de seguridad.

Las reglas de asignación son un concepto de dominio real, uno del que el equipo de operaciones habla constantemente. Simplemente no pertenecen a ninguna cosa en particular.

## Contexto y fuerzas

- **Algunas operaciones de dominio son actividades, no cosas.** «Asignar», «transferir», «fijar precio», «enrutar» y «emparejar» describen procesos que involucran varios objetos.
- **Forzar el comportamiento sobre una entidad la deforma.** Una entidad que alcanza objetos sin relación pierde cohesión y gana dependencias.
- **La lógica fuera de la capa de dominio se filtra y se duplica.** Las reglas en los controladores o en los servicios de aplicación se copian entre puntos de entrada y se van separando.
- **Los servicios son fáciles de usar de más.** Cualquier método puede moverse a un servicio, lo que lleva directo a un [Modelo de dominio anémico](../modelo-de-dominio-anémico/) donde las entidades son bolsas de datos.
- **La lógica de dominio debería poder probarse sin infraestructura.** Las reglas enterradas en código que también hace E/S son lentas e incómodas de probar.
- **El lenguaje debería ser visible.** Si las personas expertas tienen un nombre para la operación, el modelo también debería tenerlo.

## Solución

Cuando un proceso o una transformación importante del dominio no es una responsabilidad natural de una entidad o un objeto de valor, añade una operación al modelo como una interfaz independiente declarada como servicio. Evans describe tres características de un buen servicio de dominio:

1. La operación se relaciona con un concepto de dominio que no es una parte natural de una entidad ni de un objeto de valor.
2. La interfaz se define en términos de otros elementos del modelo de dominio.
3. La operación no tiene estado: cualquier cliente puede usar cualquier instancia, y el servicio no guarda estado entre llamadas (puede, por supuesto, cambiar el estado de los objetos de dominio que se le pasan o producir objetos nuevos).

Nombra el servicio y su operación según la actividad, en el lenguaje del dominio: `FulfillmentAllocator.allocate`, `FundsTransfer.transfer`, `PricingPolicy.priceFor`. Haz que sus parámetros y resultados sean objetos de dominio, no filas de base de datos ni solicitudes HTTP.

Ayuda ubicar con claridad los tres tipos de servicio:

- **Servicio de dominio**: reglas de negocio que abarcan objetos. Vive en la capa de dominio. Ejemplo: las reglas de asignación.
- **[Servicio de aplicación](../servicio-de-aplicación/)**: coordina un caso de uso: carga los agregados mediante los repositorios, llama a los objetos de dominio y a los servicios de dominio, confirma la transacción, publica eventos. No contiene reglas de negocio. Ejemplo: `PlaceOrder`. Una [Capa de servicio](../capa-de-servicio/) es el nombre que da Fowler a una capa de esos servicios.
- **Servicio de infraestructura**: capacidad técnica como enviar correos o llamar a una pasarela de pagos. El dominio puede definir una interfaz para él, pero la implementación vive fuera del dominio.

Los participantes son el servicio de dominio (sin estado, a menudo una función simple o una clase con políticas de solo lectura inyectadas), los objetos de dominio que recibe y devuelve, y el servicio de aplicación que lo llama.

## Estructura

```mermaid
flowchart LR
    API[HTTP controller] --> App[PlaceOrder application service]
    App -- "load" --> Repo[(Repositories)]
    App -- "allocate(order, stock, rates)" --> DS[FulfillmentAllocator domain service]
    DS -- "Allocation value" --> App
    App -- "order.assignFulfillment(allocation)" --> Order[Order aggregate]
    App -- "save, publish events" --> Repo
```

El servicio de aplicación hace la fontanería: carga el pedido, una instantánea de los niveles de existencias y la tabla de tarifas de envío, y luego le pide una asignación al servicio de dominio. El servicio de dominio aplica las reglas de negocio y devuelve un objeto de valor `Allocation`. El servicio de aplicación le entrega ese valor al agregado `Order`, que lo valida y lo registra, y luego guarda. Solo el servicio de dominio conoce las reglas de asignación; solo el agregado protege los invariantes propios del pedido.

## Ejemplo

```typescript
// Domain values
export type WarehouseId = "east" | "central" | "west" | "south";
export type Region = "NE" | "SE" | "MW" | "SW" | "NW";

export interface OrderLineRequest {
  sku: string;
  quantity: number;
}

export interface StockLevel {
  warehouse: WarehouseId;
  sku: string;
  onHand: number;
  safetyStock: number;
}

export interface ShippingRates {
  costCents(from: WarehouseId, to: Region): number;
}

export interface Shipment {
  warehouse: WarehouseId;
  lines: OrderLineRequest[];
}

export class Allocation {
  constructor(readonly shipments: readonly Shipment[]) {
    if (shipments.length === 0) throw new Error("An allocation needs at least one shipment");
  }
  get isSplit(): boolean {
    return this.shipments.length > 1;
  }
}

export class InsufficientStockError extends Error {
  constructor(readonly shortages: OrderLineRequest[]) {
    super(`Cannot allocate: short on ${shortages.map((s) => `${s.quantity} x ${s.sku}`).join(", ")}`);
    this.name = "InsufficientStockError";
  }
}

// Domain service: stateless, named in the language of the operations team.
export class FulfillmentAllocator {
  constructor(private readonly rates: ShippingRates) {}

  allocate(lines: readonly OrderLineRequest[], destination: Region, stock: readonly StockLevel[]): Allocation {
    const available = this.availability(stock);
    const byCost = [...available.keys()].sort(
      (a, b) => this.rates.costCents(a, destination) - this.rates.costCents(b, destination),
    );

    // Rule 1: prefer the cheapest single warehouse that can ship everything.
    const single = byCost.find((w) => lines.every((l) => (available.get(w)?.get(l.sku) ?? 0) >= l.quantity));
    if (single) return new Allocation([{ warehouse: single, lines: lines.map((l) => ({ ...l })) }]);

    // Rule 2: otherwise split, filling from the cheapest warehouse first.
    const remaining = new Map(lines.map((l) => [l.sku, l.quantity]));
    const shipments: Shipment[] = [];
    for (const warehouse of byCost) {
      const shipmentLines: OrderLineRequest[] = [];
      for (const [sku, needed] of remaining) {
        const take = Math.min(needed, available.get(warehouse)?.get(sku) ?? 0);
        if (take > 0) {
          shipmentLines.push({ sku, quantity: take });
          remaining.set(sku, needed - take);
        }
      }
      if (shipmentLines.length > 0) shipments.push({ warehouse, lines: shipmentLines });
    }

    const shortages = [...remaining].filter(([, qty]) => qty > 0).map(([sku, quantity]) => ({ sku, quantity }));
    if (shortages.length > 0) throw new InsufficientStockError(shortages);
    return new Allocation(shipments);
  }

  // Rule 3: safety stock is never allocatable.
  private availability(stock: readonly StockLevel[]): Map<WarehouseId, Map<string, number>> {
    const result = new Map<WarehouseId, Map<string, number>>();
    for (const level of stock) {
      const free = Math.max(0, level.onHand - level.safetyStock);
      const skus = result.get(level.warehouse) ?? new Map<string, number>();
      skus.set(level.sku, free);
      result.set(level.warehouse, skus);
    }
    return result;
  }
}
```

El agregado `Order` no sabe cómo funciona la asignación, pero sí protege sus propias reglas para aceptar una: todavía debe estar pendiente de servirse, y la asignación debe cubrir exactamente lo que se pidió.

```typescript
export class Order {
  private allocation: Allocation | null = null;

  constructor(
    readonly id: string,
    readonly destination: Region,
    readonly lines: readonly OrderLineRequest[],
  ) {}

  assignFulfillment(allocation: Allocation): void {
    if (this.allocation) throw new Error(`Order ${this.id} is already allocated`);
    const allocated = new Map<string, number>();
    for (const shipment of allocation.shipments) {
      for (const line of shipment.lines) allocated.set(line.sku, (allocated.get(line.sku) ?? 0) + line.quantity);
    }
    const matches = this.lines.length === allocated.size
      && this.lines.every((l) => allocated.get(l.sku) === l.quantity);
    if (!matches) throw new Error(`Allocation does not match order ${this.id}`);
    this.allocation = allocation;
  }
}
```

El servicio de aplicación es delgado por diseño. Todo lo que hay en él es coordinación; nada en él es una regla de negocio.

```typescript
interface OrderRepository {
  findById(id: string): Promise<Order | undefined>;
  save(order: Order): Promise<void>;
}
interface StockQuery {
  levelsFor(skus: string[]): Promise<StockLevel[]>;
}

export class AllocateOrder {
  constructor(
    private readonly orders: OrderRepository,
    private readonly stock: StockQuery,
    private readonly allocator: FulfillmentAllocator,
  ) {}

  async execute(orderId: string): Promise<Allocation> {
    const order = await this.orders.findById(orderId);
    if (!order) throw new Error(`Unknown order ${orderId}`);
    const levels = await this.stock.levelsFor(order.lines.map((l) => l.sku));
    const allocation = this.allocator.allocate(order.lines, order.destination, levels);
    order.assignFulfillment(allocation);
    await this.orders.save(order);
    return allocation;
  }
}
```

Como el servicio de dominio es puro salvo por su tabla de tarifas inyectada, sus pruebas no necesitan base de datos, ni mocks de repositorios, ni reloj:

```typescript
import { test } from "node:test";
import assert from "node:assert/strict";

const rates: ShippingRates = {
  costCents: (from, to) => ({ east: { NE: 500 }, central: { NE: 900 } } as Record<string, Record<string, number>>)[from]?.[to] ?? 1_500,
};
const allocator = new FulfillmentAllocator(rates);

test("prefers one warehouse that can ship everything, even if not the cheapest", () => {
  const allocation = allocator.allocate(
    [{ sku: "LAMP-01", quantity: 2 }, { sku: "SHADE-07", quantity: 1 }],
    "NE",
    [
      { warehouse: "east", sku: "LAMP-01", onHand: 5, safetyStock: 1 },
      { warehouse: "east", sku: "SHADE-07", onHand: 1, safetyStock: 1 }, // only safety stock left
      { warehouse: "central", sku: "LAMP-01", onHand: 8, safetyStock: 2 },
      { warehouse: "central", sku: "SHADE-07", onHand: 4, safetyStock: 1 },
    ],
  );
  assert.equal(allocation.isSplit, false);
  assert.equal(allocation.shipments[0]?.warehouse, "central");
});
```

Fíjate en el resultado: el este es más barato, pero su última pantalla (shade) forma parte de las existencias de seguridad, así que el asignador elige el centro para evitar una división. Esa regla ahora vive exactamente en un lugar, y el proceso por lotes y la herramienta de atención al cliente llaman al mismo `FulfillmentAllocator`.

## Cuándo usarlo

- Una operación de negocio involucra varias entidades o agregados y no pertenece de forma natural a ninguno de ellos (asignación, emparejamiento, transferencia entre cuentas, enrutamiento, precios sobre una cesta).
- Las personas expertas en el dominio nombran la operación como una actividad por derecho propio.
- Poner el comportamiento en una entidad obligaría a esa entidad a depender de objetos fuera de su responsabilidad natural.
- Las mismas reglas se necesitan desde varios puntos de entrada (API, proceso por lotes, herramienta de administración) y se están separando en el código de aplicación.
- Un cálculo necesita datos de referencia de solo lectura, como tablas de tarifas o políticas, que no deberían ser parte del estado de ninguna entidad.

## Cuándo no usarlo

- Cuando el comportamiento pertenece a una entidad o a un objeto de valor. Si un método solo lee y cambia los datos de un objeto, ponlo ahí, y mantén rico ese objeto. Recurrir primero a los servicios produce un [Modelo de dominio anémico](../modelo-de-dominio-anémico/).
- Para la orquestación de casos de uso, las transacciones, la seguridad y la E/S. Eso es un [Servicio de aplicación](../servicio-de-aplicación/), aunque se llame `OrderService`.
- Para capacidades técnicas (enviar correos, llamar a un proveedor de pagos). Esos son servicios de infraestructura detrás de interfaces.
- Como un lugar para saltarse los invariantes de un agregado cambiando sus detalles internos desde fuera. Un servicio de dominio llama a los métodos del agregado; no pasa por encima de ellos.
- Cuando la operación es una regla reutilizable sobre si algo califica; una [Especificación](../especificación/) puede expresarla con más precisión.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Les da un hogar único y con nombre a las reglas de negocio entre objetos | Es fácil usarlo de más, vaciando de comportamiento a las entidades |
| Mantiene a las entidades cohesivas y libres de dependencias sin relación | El nombre «servicio» confunde los roles de dominio, de aplicación y de infraestructura |
| Sin estado y puro, así que es rápido y simple de probar | La lógica repartida entre servicios y entidades puede ser más difícil de encontrar |
| Reutilizable entre casos de uso y puntos de entrada | Los servicios que crecen hasta convertirse en «managers» se convierten en código procedimental |
| Hace visible una actividad del dominio en el lenguaje | Necesita disciplina para mantener fuera la E/S y la orquestación |

La tensión central está entre un modelo rico y uno cómodo. Los servicios de dominio son una parte legítima de un modelo rico cuando el concepto de verdad es una actividad que abarca objetos. También son la salida de emergencia más común hacia el código procedimental, porque cualquier método puede moverse a uno. Una prueba útil: si puedes explicarle la operación a una persona experta en el dominio como «el X hace Y», pertenece a X; si la explicación es «hacemos Y, considerando estos X y Z», probablemente es un servicio de dominio.

## Notas de implementación

- **Mantenlo sin estado.** Inyecta solo colaboradores de solo lectura como políticas y tablas de tarifas. No guardes en caché datos por solicitud en campos.
- **Prefiere funciones puras donde puedas.** Haz que el servicio de aplicación cargue los datos y los pase, para que el servicio de dominio no haga E/S. Si el servicio debe consultar (por ejemplo, para comprobar la unicidad), haz que dependa de una interfaz definida en el dominio.
- **Devuelve valores y luego deja que los agregados los apliquen.** Devolver una `Allocation` que el `Order` acepta mantiene a cada agregado a cargo de sus propios invariantes.
- **Respeta las fronteras de los agregados.** Un servicio de dominio que modifica dos agregados en una transacción socava las reglas del [Agregado](../agregado/). Si ambos deben cambiar, prefiere los eventos y la consistencia eventual, a menos que las personas expertas insistan en la atomicidad y los agregados compartan un almacén.
- **Nómbralo por la actividad.** `FulfillmentAllocator`, `TransferFunds`, `PremiumCalculator`; no `OrderManager` ni `OrderHelper`.
- **Las funciones están bien.** En TypeScript, un módulo que exporta una función `allocate` es un servicio de dominio perfectamente bueno; una clase es útil sobre todo para inyectar políticas.
- **Relación con GRASP.** Un servicio de dominio a menudo es una [Fabricación pura](../fabricación-pura/) en la capa de dominio, justificada porque las personas expertas de verdad hablan de la actividad.

## Usos conocidos

- *Domain-Driven Design* de Evans usa una transferencia de fondos entre cuentas y un servicio de enrutamiento de carga como ejemplos de servicios de dominio.
- *Implementing Domain-Driven Design* de Vernon dedica un capítulo a los servicios y muestra servicios de dominio para autenticación y cálculos, separándolos de los servicios de aplicación.
- La guía de microservicios .NET de Microsoft distingue los servicios de dominio de los servicios de aplicación en su diseño de microservicio DDD por capas.

## Patrones relacionados

- [Servicio de aplicación](../servicio-de-aplicación/): orquesta los casos de uso y llama a los servicios de dominio; no contiene reglas de negocio.
- [Capa de servicio](../capa-de-servicio/): la capa de frontera de la aplicación de Fowler, que corresponde a los servicios de aplicación más que a los servicios de dominio.
- [Agregado](../agregado/): los servicios de dominio trabajan con los agregados mediante sus métodos públicos y respetan sus fronteras.
- [Entidad](../entidad/) y [Objeto de valor](../objeto-de-valor/): los hogares predeterminados del comportamiento; usa un servicio solo cuando ninguno de los dos encaja.
- [Modelo de dominio anémico](../modelo-de-dominio-anémico/): el antipatrón que resulta de mover todo el comportamiento a servicios.
- [Especificación](../especificación/): una alternativa para encapsular una regla de negocio o un criterio de selección reutilizable.
- [Fabricación pura](../fabricación-pura/): el principio GRASP para inventar una clase que no es un concepto del dominio; un servicio de dominio es la versión en el lenguaje del dominio.

## Referencias y lecturas adicionales

- Eric Evans, *Domain-Driven Design: Tackling Complexity in the Heart of Software*, Addison-Wesley, 2003, capítulo 5, «A Model Expressed in Software». <https://www.informit.com/store/domain-driven-design-tackling-complexity-in-the-heart-9780321125217>
- Eric Evans, *Domain-Driven Design Reference: Definitions and Pattern Summaries*, Domain Language, 2015. <https://www.domainlanguage.com/ddd/reference/>
- Vaughn Vernon, *Implementing Domain-Driven Design*, Addison-Wesley, 2013, capítulo 7, «Services». <https://www.informit.com/store/implementing-domain-driven-design-9780321834577>
- Martin Fowler, «AnemicDomainModel», martinfowler.com, 2003. <https://martinfowler.com/bliki/AnemicDomainModel.html>
- Martin Fowler, *Patterns of Enterprise Application Architecture*, Addison-Wesley, 2002 (Service Layer).
- Microsoft, «Design a microservice domain model», .NET Microservices: Architecture for Containerized .NET Applications. <https://learn.microsoft.com/en-us/dotnet/architecture/microservices/microservice-ddd-cqrs-patterns/microservice-domain-model>
- Microsoft, «Using tactical DDD to design microservices», Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/microservices/model/tactical-ddd>
- Scott Millett y Nick Tune, *Patterns, Principles, and Practices of Domain-Driven Design*, Wrox, 2015. <https://www.wiley.com/en-us/Patterns%2C+Principles%2C+and+Practices+of+Domain+Driven+Design-p-9781118714706>
- Vlad Khononov, *Learning Domain-Driven Design*, O'Reilly, 2021.
