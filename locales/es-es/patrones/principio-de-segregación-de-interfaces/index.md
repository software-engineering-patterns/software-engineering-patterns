---
title: Principio de segregación de interfaces
slug: principio-de-segregación-de-interfaces
category: principles
kind: principle
summary: Dale a cada cliente una interfaz estrecha que contenga solo las operaciones que usa, para que los cambios en operaciones sin relación no puedan propagarse hacia él.
aliases:
  - ISP
  - Interfaces de rol
  - Interface Segregation Principle
  - Role interfaces
tags:
  - solid
  - interfaces
  - coupling
  - object-oriented-design
related:
  - principio-de-responsabilidad-única
  - principio-de-inversión-de-dependencias
  - principio-de-sustitución-de-liskov
  - adaptador
  - fachada
  - interfaz-de-extensión
  - doble-de-prueba
  - legado-rechazado
---
# Principio de segregación de interfaces

## Resumen

El Principio de segregación de interfaces (ISP, por sus siglas en inglés) dice que ningún cliente debería verse obligado a depender de métodos que no usa. En lugar de una interfaz amplia que sirve a todo el mundo, ofreces varias estrechas, cada una con la forma de lo que necesita un tipo particular de cliente. Una sola clase todavía puede implementarlas todas. Lo que cambia es lo que cada cliente puede ver y, por lo tanto, lo que puede romperlo.

## Enunciado

La formulación de Robert C. Martin es:

> Los clientes no deberían verse obligados a depender de interfaces que no usan.

Es la «I» de SOLID. Martin Fowler describe las interfaces resultantes como *interfaces de rol*, cada una definida por la forma en que un colaborador usa un objeto, en contraste con las *interfaces de encabezado* que simplemente reflejan cada método público de una clase.

## Origen

Martin desarrolló el principio mientras asesoraba a Xerox en los años noventa. Según su relato, un sistema de impresoras nuevo tenía una sola clase `Job` que usaba cada tarea: imprimir, engrapar, enviar faxes. Cada tarea dependía de la clase completa, así que un cambio para una tarea obligaba a recompilar y volver a desplegar todas las demás, y las compilaciones se habían vuelto dolorosamente lentas. La corrección fue poner una interfaz separada delante de `Job` para cada tipo de tarea. La clase `Job` las implementaba todas, pero el código de engrapado solo veía la interfaz de engrapado.

Martin publicó el principio en un artículo de 1996 en *C++ Report*, «The Interface Segregation Principle», y lo incluyó en *Agile Software Development* (2002) y en *Clean Architecture* (2017). El costo de compilación que lo motivó es menos dramático en los lenguajes modernos, pero el problema de [acoplamiento](https://en.wikipedia.org/wiki/Coupling_(computer_programming)) de fondo es el mismo.

## Explicación

Cuando un cliente depende de una interfaz, depende de toda ella. En un lenguaje con tipado estático, eso significa que cualquier cambio en la firma de cualquier método de la interfaz puede obligar al cliente a cambiar, recompilarse o al menos volver a revisarse y desplegarse. En las pruebas, significa que un falso para ese cliente tiene que implementar métodos que el cliente nunca llama. Al razonar, significa que quien lee no puede saber por la dependencia qué capacidades necesita de verdad el cliente.

El ISP es el compañero del lado del cliente del [Principio de responsabilidad única](../principio-de-responsabilidad-única/). El SRP pregunta si la implementación de un módulo sirve a más de un grupo de interesados. El ISP pregunta si la interfaz de un módulo expone más de lo que un cliente dado debería ver. A menudo apuntan a la misma clase, y son preguntas distintas: una clase puede tener exactamente una responsabilidad y aun así ofrecer operaciones de lectura a algunos clientes y de escritura a otros. El ISP dice que esos clientes deberían depender de interfaces distintas, aunque una sola clase implemente ambas.

El principio también mejora la seguridad. Un trabajo de informes que tiene una interfaz con solo métodos de consulta no puede reservar existencias por accidente, aunque el objeto que está detrás sí pueda. Este es el [principio de mínimo privilegio](../principio-de-mínimo-privilegio/) aplicado a nivel de tipos.

TypeScript tiene una propiedad útil aquí: el [tipado estructural](https://en.wikipedia.org/wiki/Structural_type_system). Una clase no necesita declarar que implementa una interfaz para que sus instancias la satisfagan. Eso hace barato que cada cliente defina la pequeña interfaz que necesita, justo a su lado, y que cualquier objeto con la forma correcta se le pueda pasar. El lenguaje Go convierte la misma idea en una convención: acepta interfaces pequeñas declaradas por el consumidor.

## Ejemplo

Un sistema de almacén tiene un servicio de inventario. Con el tiempo le creció una sola interfaz que usa cada parte del sistema.

```typescript
interface StockLevel { sku: string; warehouseId: string; onHand: number; reserved: number }
interface Reservation { id: string; orderId: string; sku: string; quantity: number }

// Before: one header interface that mirrors the whole implementation.
export interface InventoryService {
  getStock(sku: string, warehouseId: string): Promise<StockLevel>;
  reserve(orderId: string, sku: string, quantity: number): Promise<Reservation>;
  release(reservationId: string): Promise<void>;
  adjustCount(sku: string, warehouseId: string, counted: number, reason: string): Promise<void>;
  listBelowReorderPoint(warehouseId: string): Promise<StockLevel[]>;
  exportAuditCsv(from: Date, to: Date): Promise<string>;
  rebuildSearchIndex(): Promise<void>;
}

// The storefront only shows availability, but depends on all seven methods.
export class AvailabilityBadge {
  constructor(private readonly inventory: InventoryService) {}
  async label(sku: string, warehouseId: string): Promise<string> {
    const s = await this.inventory.getStock(sku, warehouseId);
    const free = s.onHand - s.reserved;
    return free > 10 ? "In stock" : free > 0 ? `Only ${free} left` : "Out of stock";
  }
}
```

Mira lo que sale mal en la práctica:

- Para probar unitariamente `AvailabilityBadge`, debes escribir un falso con siete métodos, seis de los cuales lanzan «not implemented». Cada vez que alguien agrega un método a `InventoryService`, cada falso de la base de código se rompe.
- Cuando el equipo de auditoría cambia `exportAuditCsv` para que transmita las filas en flujo, la compilación del paquete de la tienda se rompe, y hay que volver a desplegarlo por un cambio que no le importa.
- Quien revisa el código no puede saber por el constructor que el indicador solo lee. En principio podría ajustar conteos o reconstruir índices.
- Quien escribe una caché de solo lectura delante del inventario debe implementar `reserve` y `adjustCount` de algún modo, normalmente lanzando un error, lo que viola el [Principio de sustitución de Liskov](../principio-de-sustitución-de-liskov/).

Después de la segregación, cada cliente depende de una interfaz de rol del tamaño de sus necesidades. Una sola clase todavía las implementa todas.

```typescript
export interface StockReader {
  getStock(sku: string, warehouseId: string): Promise<StockLevel>;
}

export interface StockReservations {
  reserve(orderId: string, sku: string, quantity: number): Promise<Reservation>;
  release(reservationId: string): Promise<void>;
}

export interface CycleCounting {
  adjustCount(sku: string, warehouseId: string, counted: number, reason: string): Promise<void>;
}

export interface ReorderQuery {
  listBelowReorderPoint(warehouseId: string): Promise<StockLevel[]>;
}

interface Db {
  one<T>(sql: string, params: unknown[]): Promise<T>;
  many<T>(sql: string, params: unknown[]): Promise<T[]>;
  exec(sql: string, params: unknown[]): Promise<void>;
}

// One implementation can satisfy every role.
export class PostgresInventory implements StockReader, StockReservations, CycleCounting, ReorderQuery {
  constructor(private readonly db: Db) {}

  getStock(sku: string, warehouseId: string) {
    return this.db.one<StockLevel>(
      "SELECT sku, warehouse_id AS \"warehouseId\", on_hand AS \"onHand\", reserved FROM stock WHERE sku = $1 AND warehouse_id = $2",
      [sku, warehouseId],
    );
  }

  async reserve(orderId: string, sku: string, quantity: number): Promise<Reservation> {
    const id = crypto.randomUUID();
    await this.db.exec("SELECT reserve_stock($1, $2, $3, $4)", [id, orderId, sku, quantity]);
    return { id, orderId, sku, quantity };
  }

  release(reservationId: string) {
    return this.db.exec("SELECT release_stock($1)", [reservationId]);
  }

  adjustCount(sku: string, warehouseId: string, counted: number, reason: string) {
    return this.db.exec("SELECT adjust_count($1, $2, $3, $4)", [sku, warehouseId, counted, reason]);
  }

  listBelowReorderPoint(warehouseId: string) {
    return this.db.many<StockLevel>(
      "SELECT sku, warehouse_id AS \"warehouseId\", on_hand AS \"onHand\", reserved FROM stock WHERE warehouse_id = $1 AND on_hand <= reorder_point",
      [warehouseId],
    );
  }
}

// Clients name exactly what they need.
export class AvailabilityLabel {
  constructor(private readonly stock: StockReader) {}
  async label(sku: string, warehouseId: string): Promise<string> {
    const s = await this.stock.getStock(sku, warehouseId);
    const free = s.onHand - s.reserved;
    return free > 10 ? "In stock" : free > 0 ? `Only ${free} left` : "Out of stock";
  }
}

export class CheckoutStockStep {
  constructor(private readonly reservations: StockReservations) {}
  async holdItems(orderId: string, lines: { sku: string; quantity: number }[]): Promise<Reservation[]> {
    const held: Reservation[] = [];
    try {
      for (const line of lines) held.push(await this.reservations.reserve(orderId, line.sku, line.quantity));
      return held;
    } catch (error) {
      await Promise.all(held.map((r) => this.reservations.release(r.id)));
      throw error;
    }
  }
}
```

El cableado y las pruebas se vuelven simples. La exportación de auditoría y la reconstrucción de índices ahora viven detrás de sus propias interfaces en el módulo de back-office, fuera de la vista de la tienda.

```typescript
declare const db: Db;
const inventory = new PostgresInventory(db);

const badge = new AvailabilityLabel(inventory);   // sees only getStock
const checkout = new CheckoutStockStep(inventory); // sees only reserve and release

// A test fake implements one method, not seven.
const fakeStock: StockReader = {
  getStock: async (sku, warehouseId) => ({ sku, warehouseId, onHand: 3, reserved: 1 }),
};
const label = await new AvailabilityLabel(fakeStock).label("MUG-12", "ams-1");
console.log(label); // "Only 2 left"
console.log(await badge.label("MUG-12", "ams-1"), typeof checkout.holdItems);
```

Una caché de lectura directa ahora puede implementar solo `StockReader`, con honestidad, sin fingir que puede reservar existencias.

## Cuándo usarlo

- Varios tipos de clientes consumen una interfaz, y cada uno usa un subconjunto distinto de sus métodos.
- Los dobles de prueba rutinariamente rellenan métodos con «not implemented».
- Los cambios en operaciones que rara vez se usan obligan a recompilar, volver a revisar o volver a desplegar clientes sin relación.
- Quieres restringir lo que un cliente puede hacer, por ejemplo dándole al código de informes acceso de solo lectura a un almacén que también escribe.
- Las implementaciones terminan lanzando «not supported» para algunos métodos de la interfaz, una señal de que la interfaz combina capacidades que no siempre van juntas.
- Publicas una API o un SDK donde distintos consumidores tienen necesidades claramente distintas.

## Cuándo no usarlo

- La interfaz ya es pequeña y cohesiva, y cada cliente usa la mayor parte de ella.
- Hay un solo cliente. Divide después si aparece un segundo cliente con necesidades distintas.
- Dividir produciría un montón de interfaces de un solo método cuyos nombres no agregan nada sobre el nombre del método mismo. En TypeScript, un tipo de función a menudo encaja mejor para una sola operación.
- Las operaciones deben usarse juntas para ser correctas (por ejemplo `begin`, `commit` y `rollback`), y separarlas permitiría que los clientes las usaran mal.
- Las API remotas donde cada interfaz extra significa otro endpoint, otro esquema y otra versión que mantener. Ahí, las operaciones de grano grueso a menudo son la decisión correcta; ver [Fachada remota](../fachada-remota/).

## Cómo aplicar el principio

1. **Mira desde el lado del cliente.** Para cada consumidor de una interfaz amplia, lista los métodos que de verdad llama. Los grupos de clientes con listas parecidas sugieren las interfaces de rol.
2. **Nombra los roles por lo que hace el cliente**, como `StockReader` o `CycleCounting`, no por la implementación (`IInventoryServicePart2`).
3. **Deja que el cliente sea dueño de la interfaz cuando puedas.** Definir la interfaz junto a su consumidor es la esencia del [Principio de inversión de dependencias](../principio-de-inversión-de-dependencias/), y con el tipado estructural casi no cuesta nada.
4. **Conserva una sola implementación si eso es más simple.** Segregar las interfaces no requiere dividir la clase. Divide la clase solo si el SRP también lo dice.
5. **Usa con moderación las utilidades de tipos.** `Pick<InventoryService, "getStock">` es un buen comienzo y un paso válido en una refactorización, aunque una interfaz con nombre documenta mejor la intención.
6. **Adapta lo que no te pertenece.** Cuando la biblioteca cliente de un tercero tiene una superficie enorme, envuélvela en un [Adaptador](../adaptador/) que exponga solo el rol que necesita tu código. Esto también la hace reemplazable.
7. **Compón los roles donde haga falta.** Un cliente que de verdad necesita dos roles puede depender de `StockReader & StockReservations`.

## Mal uso y límites

- **Explosión de interfaces.** Una interfaz por método, de forma mecánica, produce nombres que no te dicen nada y constructores con una docena de parámetros. Segrega por rol, no por método.
- **Segregación sin clientes reales.** Dividir una interfaz según suposiciones sobre consumidores futuros es diseño especulativo. Espera a que los clientes muestren sus necesidades.
- **Confundirlo con el SRP.** El ISP estrecha lo que ven los clientes. No hace, por sí solo, que la implementación sea cohesiva. Una clase que implementa seis interfaces bien segregadas todavía puede ser un [Objeto dios](../objeto-dios/).
- **Romper protocolos atómicos.** Si la corrección depende de llamar a dos operaciones juntas, ponerlas en interfaces separadas invita a los clientes a llamar a una sin la otra.
- **Ocultar información necesaria.** Una interfaz tan estrecha que los clientes tienen que hacer una conversión al tipo concreto para hacer su trabajo ha perdido su propósito.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Los clientes quedan aislados de los cambios en operaciones que no usan | Más tipos de interfaz que nombrar, encontrar y mantener consistentes |
| Los dobles de prueba son pequeños y fáciles de escribir | Se vuelve más difícil descubrir las capacidades cuando están repartidas entre muchos roles |
| Las dependencias documentan lo que un cliente realmente necesita | Los constructores pueden necesitar varios parámetros de rol para el mismo objeto |
| El sistema de tipos impone el mínimo privilegio | Los roles mal elegidos son más difíciles de cambiar que una sola interfaz amplia |
| Las implementaciones parciales (cachés, réplicas de lectura) se vuelven honestas | Es fácil exagerar y producir una interfaz de un solo método para todo |

La tensión central está entre una interfaz cómoda y completa y una precisa y mínima. Una interfaz amplia es fácil de encontrar y usar, y cada cliente paga por cada cambio en ella. Las interfaces de rol estrechas protegen a los clientes y hacen explícitas sus necesidades, a costa de más tipos y más reflexión sobre los roles. Deja que decidan los clientes: cuando consumidores distintos claramente usan subconjuntos distintos, segrega por esas líneas.

## Patrones relacionados

- [Principio de responsabilidad única](../principio-de-responsabilidad-única/): la contraparte del lado de la implementación; el ISP divide lo que ven los clientes, el SRP divide lo que hace el módulo.
- [Principio de inversión de dependencias](../principio-de-inversión-de-dependencias/): las abstracciones que pertenecen al cliente son naturalmente estrechas, así que los dos principios se refuerzan.
- [Principio de sustitución de Liskov](../principio-de-sustitución-de-liskov/): las interfaces amplias empujan a quienes implementan a lanzar «not supported», lo que rompe la sustituibilidad.
- [Adaptador](../adaptador/): estrecha una interfaz grande de un tercero al rol que necesita tu código.
- [Fachada](../fachada/): simplifica un subsistema para los clientes; el ISP estrecha una interfaz para un cliente específico.
- [Interfaz de extensión](../interfaz-de-extensión/): un componente expone varias interfaces separadas, que los clientes descubren y usan de forma independiente.
- [Doble de prueba](../doble-de-prueba/): las interfaces de rol pequeñas hacen triviales de escribir los dobles.
- [Legado rechazado](../legado-rechazado/): el smell de quien implementa y no quiere parte de lo que recibió, a menudo causado por una interfaz gorda.

## Referencias y lecturas adicionales

- Robert C. Martin, «The Interface Segregation Principle», *C++ Report*, 1996.
- Robert C. Martin, *Agile Software Development: Principles, Patterns, and Practices*, Prentice Hall, 2002. <https://www.informit.com/store/agile-software-development-principles-patterns-and-practices-9780135974445>
- Robert C. Martin, *Clean Architecture: A Craftsman's Guide to Software Structure and Design*, Prentice Hall, 2017, capítulo 10, «ISP: The Interface Segregation Principle». <https://www.informit.com/store/clean-architecture-a-craftsmans-guide-to-software-structure-9780134494166>
- Robert C. Martin, «The Principles of OOD», butunclebob.com. <http://butunclebob.com/ArticleS.UncleBob.PrinciplesOfOod>
- Martin Fowler, «RoleInterface», martinfowler.com. <https://martinfowler.com/bliki/RoleInterface.html>
- Martin Fowler, «HeaderInterface», martinfowler.com. <https://martinfowler.com/bliki/HeaderInterface.html>
- Michael C. Feathers, *Working Effectively with Legacy Code*, Prentice Hall, 2004. Trata Extract Interface como una forma de romper dependencias para las pruebas.
- Erich Gamma, Richard Helm, Ralph Johnson y John Vlissides, *Design Patterns: Elements of Reusable Object-Oriented Software*, Addison-Wesley, 1994.
- Wikipedia, «Interface segregation principle». <https://en.wikipedia.org/wiki/Interface_segregation_principle>
