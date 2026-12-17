---
title: Fabricación pura
slug: fabricación-pura
category: grasp
kind: pattern
summary: Inventa una clase que no represente ningún concepto del dominio para poder darle una responsabilidad que dañaría la cohesión o el acoplamiento en cualquier otro lugar.
aliases:
  - Clase fabricada
  - Pure Fabrication
  - Fabricated Class
tags:
  - grasp
  - responsibility-assignment
  - object-oriented-design
  - cohesion
related:
  - experto-en-información
  - alta-cohesión
  - bajo-acoplamiento
  - indirección
  - repositorio
  - servicio-de-dominio
  - modelo-de-dominio-anémico
  - variaciones-protegidas
---
# Fabricación pura

## Resumen

La Fabricación pura dice que cuando ninguna clase del dominio del problema puede tomar una responsabilidad sin inflarse o enredarse, debes inventar una clase que sí pueda. La clase nueva es «fabricada» porque no corresponde a nada que una persona experta del dominio nombraría, y «pura» porque existe solo para mantener limpio el diseño. Los repositorios, las pasarelas, las calculadoras y los planificadores son los resultados de todos los días.

## También conocido como

Clase fabricada (Fabricated Class). Craig Larman, quien catalogó el patrón como uno de los nueve principios [GRASP](https://en.wikipedia.org/wiki/GRASP_(object-oriented_design)) (General Responsibility Assignment Software Patterns), usa solo el nombre Fabricación pura (Pure Fabrication); «clase fabricada» es una abreviatura común en el material didáctico.

## Intención

Asignar un conjunto cohesivo de responsabilidades a una clase artificial de conveniencia cuando dárselas a una clase de dominio violaría la [Alta cohesión](../alta-cohesión/) o el [Bajo acoplamiento](../bajo-acoplamiento/), para que las clases de dominio se mantengan enfocadas y el trabajo técnico siga siendo reutilizable.

## Problema

Parte del [Experto en información](../experto-en-información/), la primera regla de GRASP: dale una responsabilidad a la clase que tiene la información necesaria para cumplirla. Un `Order` conoce sus líneas, su cliente y su estado, así que según esa regla un `Order` debería saber guardarse a sí mismo. Tiene todos los datos.

Sigue la regla al pie de la letra y la clase `Order` de una tienda en línea pronto tiene un método `save()` que construye SQL, un método estático `load(id)` que analiza filas, una dependencia de un driver de base de datos y conocimiento del esquema de la tabla `order_lines`. Luego alguien añade `Customer.save()`, `Product.save()` y `Shipment.save()`, cada uno con su propia copia de la gestión de conexiones, los reintentos y la lógica de transacciones. Un cambio en el cliente de base de datos toca cada clase de dominio. Una prueba unitaria de las reglas de descuento de `Order` ahora necesita una base de datos, o un mock de una, porque la clase no se puede construir sin su driver. El modelo de dominio se ha vuelto una capa de persistencia con algunas reglas de negocio escondidas dentro.

La persistencia es el caso clásico, pero no el único. ¿A dónde va la lógica que asigna el siguiente número de factura sin huecos? Eso necesita una secuencia compartida entre todas las facturas, que ningún `Invoice` por sí solo posee. ¿A dónde va el código que convierte un pedido en un PDF? ¿A dónde va el algoritmo que agrupa las líneas de un pedido en paquetes por almacén y peso? Cada respuesta desde el modelo de dominio es defendible con argumentos del Experto en información y dañina en todo lo demás.

## Contexto y fuerzas

- **El Experto en información extrae las responsabilidades hacia los datos.** Ese instinto normalmente es correcto, y produce objetos que hacen cosas en lugar de bolsas de datos anémicas.
- **Algunas responsabilidades son técnicas, no conceptuales.** Guardar, enviar, renderizar y guardar en caché tratan de la máquina, no del negocio. Mezclarlas en las clases de dominio reduce la cohesión.
- **El trabajo técnico tiende a ser general.** El código que mapea objetos a filas o reintenta una llamada HTTP puede servir a muchas clases de dominio. Duplicarlo en cada una aumenta el acoplamiento con la infraestructura.
- **Algunas responsabilidades abarcan muchos objetos.** La asignación de números, la planificación y la fijación de precios por lotes necesitan una vista que ningún objeto de dominio tiene por sí solo.
- **Las pruebas y los cambios piden clases pequeñas y enfocadas.** Una clase con una sola razón para cambiar es más fácil de probar y más segura de editar, que es el [Principio de responsabilidad única](../principio-de-responsabilidad-única/) en otro vocabulario.
- **Cada clase inventada aleja el diseño del dominio.** Con demasiadas fabricaciones, el código se lee como una lista de managers y helpers en lugar de un modelo del negocio.

## Solución

Cuando el Experto en información pondría una responsabilidad en una clase de dominio y hacerlo dañaría la cohesión, el acoplamiento o la reutilización, crea una clase nueva cuya única razón de existir sea esa responsabilidad. Nómbrala por lo que hace (`OrderRepository`, `InvoiceNumberAllocator`, `ParcelPlanner`), dale una interfaz estrecha y deja que las clases de dominio dependan de ella o que ella las gestione.

Larman lo plantea como una elección entre dos tipos de descomposición. La descomposición representacional refleja el dominio: hay un `Order` porque el negocio habla de pedidos. La descomposición conductual agrupa el código por lo que hace: hay un `ParcelPlanner` porque planificar paquetes es un trabajo coherente. La mayoría de los objetos de un buen diseño vienen del primer tipo. La Fabricación pura es la licencia para usar el segundo tipo cuando el primero falla.

Los participantes son:

- **Clases de dominio**: los objetos que modelan el negocio, como `Order` y `Customer`. Conservan las reglas de negocio y pierden el trabajo técnico o transversal.
- **Fabricación**: la clase inventada, como `OrderRepository`. Tiene una responsabilidad cohesiva y normalmente no tiene contraparte en el vocabulario del dominio.
- **Clientes**: el caso de uso o el [Controlador](../controlador/) que coordina las clases de dominio y las fabricaciones para atender una solicitud.

Una fabricación con frecuencia también es una [Indirección](../indirección/): poner un repositorio entre el dominio y la base de datos los desacopla. Aun así, los dos patrones responden preguntas distintas. La Fabricación pura pregunta «¿quién debería hacer este trabajo?» y responde «una clase que inventamos». La Indirección pregunta «¿cómo mantengo separadas estas dos cosas?» y responde «pon algo entre ellas». Muchas fabricaciones sirven a ambos propósitos, y muchos intermediarios son fabricaciones, pero ninguno garantiza al otro.

## Estructura

```mermaid
classDiagram
    class ConfirmOrder {
        +execute(orderId) Promise~string~
    }
    class Order {
        +addLine(product, qty)
        +totalCents() number
        +confirm(invoiceNumber)
    }
    class OrderRepository {
        <<interface>>
        +findById(id) Promise~Order~
        +save(order) Promise~void~
    }
    class SqlOrderRepository {
        +findById(id) Promise~Order~
        +save(order) Promise~void~
    }
    class InvoiceNumberAllocator {
        +next(year) Promise~string~
    }
    ConfirmOrder --> Order : confirms
    ConfirmOrder --> OrderRepository : loads and saves through
    ConfirmOrder --> InvoiceNumberAllocator : asks for a number
    OrderRepository <|.. SqlOrderRepository
    SqlOrderRepository ..> Order : maps to rows
```

`ConfirmOrder` es el caso de uso. Le pide a `Order` que aplique las reglas de negocio, en las que `Order` es el experto. Le entrega la persistencia a `OrderRepository` y la asignación de números a `InvoiceNumberAllocator`, dos clases que nadie en el departamento de ventas reconocería. `Order` no tiene ninguna flecha hacia ninguna de ellas: no sabe que se guarda y no sabe cómo se eligen los números.

## Ejemplo

La clase de dominio conserva sus reglas y nada más:

```typescript
type OrderStatus = "draft" | "confirmed" | "canceled";

interface OrderLine { sku: string; quantity: number; unitPriceCents: number }

class Order {
  #lines: OrderLine[] = [];
  #status: OrderStatus = "draft";
  #invoiceNumber: string | null = null;

  constructor(readonly id: string, readonly customerId: string) {}

  addLine(line: OrderLine): void {
    if (this.#status !== "draft") throw new Error("Only draft orders can change");
    if (line.quantity <= 0) throw new Error("Quantity must be positive");
    this.#lines.push(line);
  }

  totalCents(): number {
    return this.#lines.reduce((sum, l) => sum + l.quantity * l.unitPriceCents, 0);
  }

  confirm(invoiceNumber: string): void {
    if (this.#lines.length === 0) throw new Error("Cannot confirm an empty order");
    this.#status = "confirmed";
    this.#invoiceNumber = invoiceNumber;
  }

  snapshot() {
    return { id: this.id, customerId: this.customerId, status: this.#status,
             invoiceNumber: this.#invoiceNumber, lines: [...this.#lines] };
  }

  static restore(s: ReturnType<Order["snapshot"]>): Order {
    const order = new Order(s.id, s.customerId);
    order.#lines = [...s.lines];
    order.#status = s.status;
    order.#invoiceNumber = s.invoiceNumber;
    return order;
  }
}
```

Las fabricaciones cargan con el trabajo que habría inflado a `Order`. El repositorio se define primero como una interfaz, para que el código de dominio dependa de la idea del almacenamiento y no de SQL. Un pequeño tipo `Db` ocupa el lugar del cliente de base de datos que uses:

```typescript
interface Db {
  query<T>(sql: string, params?: unknown[]): Promise<T[]>;
  transaction<T>(work: (tx: Db) => Promise<T>): Promise<T>;
}

interface OrderRepository {
  findById(id: string): Promise<Order | null>;
  save(order: Order): Promise<void>;
}

class SqlOrderRepository implements OrderRepository {
  constructor(private readonly db: Db) {}

  async findById(id: string): Promise<Order | null> {
    const [row] = await this.db.query<{ id: string; customer_id: string; status: OrderStatus; invoice_number: string | null }>(
      "SELECT id, customer_id, status, invoice_number FROM orders WHERE id = $1", [id]);
    if (!row) return null;
    const lines = await this.db.query<{ sku: string; quantity: number; unit_price_cents: number }>(
      "SELECT sku, quantity, unit_price_cents FROM order_lines WHERE order_id = $1", [id]);
    return Order.restore({
      id: row.id, customerId: row.customer_id, status: row.status, invoiceNumber: row.invoice_number,
      lines: lines.map((l) => ({ sku: l.sku, quantity: l.quantity, unitPriceCents: l.unit_price_cents })),
    });
  }

  async save(order: Order): Promise<void> {
    const s = order.snapshot();
    await this.db.transaction(async (tx) => {
      await tx.query(
        `INSERT INTO orders (id, customer_id, status, invoice_number) VALUES ($1, $2, $3, $4)
         ON CONFLICT (id) DO UPDATE SET status = $3, invoice_number = $4`,
        [s.id, s.customerId, s.status, s.invoiceNumber]);
      await tx.query("DELETE FROM order_lines WHERE order_id = $1", [s.id]);
      for (const l of s.lines) {
        await tx.query("INSERT INTO order_lines (order_id, sku, quantity, unit_price_cents) VALUES ($1, $2, $3, $4)",
          [s.id, l.sku, l.quantity, l.unitPriceCents]);
      }
    });
  }
}

class InvoiceNumberAllocator {
  constructor(private readonly db: Db) {}

  // Gap-free per-year sequence; the row lock serializes concurrent callers.
  async next(year: number): Promise<string> {
    const [row] = await this.db.query<{ value: number }>(
      `INSERT INTO invoice_sequences (year, value) VALUES ($1, 1)
       ON CONFLICT (year) DO UPDATE SET value = invoice_sequences.value + 1
       RETURNING value`, [year]);
    return `INV-${year}-${String(row.value).padStart(6, "0")}`;
  }
}
```

El caso de uso los coordina. Fíjate en que cada clase tiene un solo trabajo que puedes enunciar en una frase:

```typescript
interface InvoiceNumberSource { next(year: number): Promise<string> }

class ConfirmOrder {
  constructor(
    private readonly orders: OrderRepository,
    private readonly invoiceNumbers: InvoiceNumberSource,
    private readonly clock: () => Date = () => new Date(),
  ) {}

  async execute(orderId: string): Promise<string> {
    const order = await this.orders.findById(orderId);
    if (!order) throw new Error(`Order ${orderId} not found`);
    const number = await this.invoiceNumbers.next(this.clock().getUTCFullYear());
    order.confirm(number);
    await this.orders.save(order);
    return number;
  }
}
```

La recompensa aparece en las pruebas. Las reglas de negocio de `Order` no necesitan ninguna base de datos, y el caso de uso se ejecuta contra una fabricación en memoria:

```typescript
class InMemoryOrderRepository implements OrderRepository {
  readonly #rows = new Map<string, ReturnType<Order["snapshot"]>>();
  async findById(id: string) { const s = this.#rows.get(id); return s ? Order.restore(s) : null; }
  async save(order: Order) { this.#rows.set(order.id, order.snapshot()); }
}

const repo = new InMemoryOrderRepository();
const draft = new Order("ord-42", "cust-7");
draft.addLine({ sku: "KETTLE-01", quantity: 2, unitPriceCents: 4_999 });
await repo.save(draft);

const fakeNumbers: InvoiceNumberSource = { next: async (year) => `INV-${year}-000001` };
const invoice = await new ConfirmOrder(repo, fakeNumbers, () => new Date("2026-03-01")).execute("ord-42");
console.log(invoice); // "INV-2026-000001"
```

## Cuándo usarlo

- Una responsabilidad es técnica (persistencia, mensajería, renderizado, serialización, caché) y ponerla en una clase de dominio arrastraría infraestructura al modelo.
- El mismo trabajo técnico de otro modo se repetiría en varias clases de dominio; una sola fabricación puede servirles a todas.
- Una responsabilidad necesita información repartida entre muchos objetos, como asignar números de secuencia, programar turnos u optimizar una ruta de entrega.
- Una clase de dominio se ha vuelto difícil de construir en las pruebas por dependencias que sirven solo a uno de sus muchos trabajos.
- Un algoritmo es lo bastante grande y coherente para merecer su propio nombre y sus propias pruebas, pero no pertenece a ninguna entidad (un motor de impuestos, un empacador de paquetes, un evaluador de fraude).

## Cuándo no usarlo

- Una clase de dominio ya tiene los datos y el comportamiento encaja con su propósito. Aplica primero el [Experto en información](../experto-en-información/); inventar un `OrderTotalCalculator` para sumar las líneas de un pedido solo le quita a `Order` su comportamiento natural.
- La fabricación sería un simple paso sin lógica propia. Eso es un [Intermediario innecesario](../intermediario-innecesario/), y pagas la indirección sin ninguna ganancia.
- Estás fabricando clases «servicio» para cada operación por costumbre. El resultado es un [Modelo de dominio anémico](../modelo-de-dominio-anémico/): clases de datos sin comportamiento y servicios procedimentales que hacen todo el trabajo.
- La clase fabricada juntaría trabajos sin relación («OrderManager», «OrderHelper»). Una fabricación sin una sola responsabilidad es el comienzo de un [Objeto dios](../objeto-dios/).
- El programa es un script pequeño o un diseño de [Guion de transacción](../guion-de-transacción/) donde no hay ningún modelo de dominio que proteger.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Las clases de dominio se mantienen cohesivas y libres de infraestructura | Añade clases que una persona experta del dominio no reconoce |
| El código técnico se escribe una vez y se reutiliza en muchas clases de dominio | Usarla en exceso drena el comportamiento de los objetos de dominio y produce un modelo anémico |
| Las fabricaciones pueden estar detrás de interfaces, lo que facilita las pruebas y la sustitución | Quienes leen deben buscar en más lugares para seguir un solo caso de uso |
| Los algoritmos entre objetos reciben un solo hogar con nombre | Las fabricaciones llamadas «Manager» o «Helper» atraen responsabilidades sin relación |
| Encaja con los diseños en capas y hexagonales que separan el dominio de la infraestructura | La elección entre experto y fabricación es un juicio que los equipos debaten |

La tensión central está entre el Experto en información y la Alta cohesión. El Experto dice «pon el comportamiento con los datos», y eso mantiene orientado a objetos un diseño. La cohesión dice «mantén cada clase sobre una sola cosa», y eso a veces significa alejar el comportamiento de los datos que toca. La Fabricación pura resuelve el conflicto para las responsabilidades técnicas y transversales, y solo para esas. Una prueba útil: si una persona experta del dominio describiría el comportamiento como algo que el objeto mismo hace («un pedido se confirma», «un préstamo acumula intereses»), mantenlo en el objeto de dominio. Si lo describiría como algo que se les hace a muchos objetos o que hace el sistema («los pedidos se guardan», «las facturas se numeran»), fabrica.

## Notas de implementación

- **Nombra las fabricaciones por su trabajo.** `OrderRepository`, `ParcelPlanner` e `InvoiceNumberAllocator` dicen lo que hacen. `OrderService` y `OrderManager` no dicen nada e invitan al desorden.
- **Mantén al dominio sin saber de la fabricación donde puedas.** El `Order` de arriba nunca importa el repositorio. Los objetos de dominio que llaman directamente a las fabricaciones (`order.save()` delegando en un repositorio) traen de vuelta el acoplamiento en una forma nueva.
- **Ponles una interfaz a las fabricaciones que tocan la infraestructura.** Esto convierte la fabricación en un punto de [Variaciones protegidas](../variaciones-protegidas/) y hace triviales los sustitutos en memoria. Fowler llama [Interfaz separada](../interfaz-separada/) a la disposición de la interfaz en un paquete y la implementación en otro.
- **Distingue los servicios de dominio de las fabricaciones técnicas.** En el diseño guiado por el dominio, un [Servicio de dominio](../servicio-de-dominio/) es una operación que forma parte del vocabulario del negocio pero no pertenece a ninguna entidad («transferir fondos entre cuentas»). Es una fabricación en el sentido de GRASP, pero habla el lenguaje del dominio. Un repositorio habla el lenguaje del almacenamiento. Mantenlos en módulos separados.
- **Vigila la proporción.** Si la mayor parte de tu comportamiento vive en fabricaciones y tus entidades son getters y setters, empuja el comportamiento de vuelta hacia los expertos.
- **Prueba la fabricación en su propia frontera.** Ejecuta las pruebas del repositorio contra una base de datos real en un contenedor, y ejecuta todo lo que está encima contra una versión en memoria.

## Usos conocidos

- Los propios ejemplos de Larman en *Applying UML and Patterns* incluyen una clase `PersistentStorage` para guardar ventas y el `Cup` que tira los dados en su caso de estudio de Monopoly.
- Los patrones [Repositorio](../repositorio/) y [Mapeador de datos](../mapeador-de-datos/), tal como los implementan los mapeadores objeto-relacionales como Hibernate, Entity Framework Core y TypeORM, son fabricaciones que mantienen las entidades libres de SQL.
- Las aplicaciones de Spring y ASP.NET Core comúnmente separan los controladores, los servicios de aplicación y los repositorios, cada uno un papel fabricado sin contraparte en el dominio del negocio.
- `java.util.concurrent.ScheduledExecutorService` de Java y otros planificadores de trabajos similares son fabricaciones para «ejecuta esto después», una responsabilidad que ningún objeto de negocio posee.
- Los motores de plantillas y los serializadores como el `ObjectMapper` de Jackson sacan el renderizado y la serialización de los objetos que se renderizan.

## Patrones relacionados

- [Experto en información](../experto-en-información/): la regla por defecto que la Fabricación pura anula cuando seguirla dañaría la cohesión o el acoplamiento.
- [Alta cohesión](../alta-cohesión/): la razón principal para fabricar; una fabricación mantiene enfocadas tanto a sí misma como a la clase de dominio.
- [Bajo acoplamiento](../bajo-acoplamiento/): las fabricaciones aíslan las dependencias de infraestructura en un solo lugar en lugar de repartirlas por el modelo.
- [Indirección](../indirección/): una clase fabricada a menudo es el intermediario que desacopla dos partes; la Indirección trata de la ubicación, la Fabricación pura de la invención.
- [Variaciones protegidas](../variaciones-protegidas/): poner una fabricación detrás de una interfaz protege al dominio de los cambios en la infraestructura.
- [Repositorio](../repositorio/): la fabricación concreta más común en las aplicaciones de negocio.
- [Servicio de dominio](../servicio-de-dominio/): una fabricación que forma parte del lenguaje del dominio y no de la capa técnica.
- [Modelo de dominio anémico](../modelo-de-dominio-anémico/): el modo de fallo de fabricar con demasiado entusiasmo.

## Referencias y lecturas adicionales

- Craig Larman, *Applying UML and Patterns: An Introduction to Object-Oriented Analysis and Design and Iterative Development*, 3.ª edición, Prentice Hall, 2004. El capítulo «GRASP: More Objects with Responsibilities» presenta la Fabricación pura junto con la Indirección y las Variaciones protegidas.
- Martin Fowler, *Patterns of Enterprise Application Architecture*, Addison-Wesley, 2002. Repository, Data Mapper, Gateway y Separated Interface son todos fabricaciones. <https://martinfowler.com/books/eaa.html>
- Martin Fowler, «Repository», en el Catalog of Patterns of Enterprise Application Architecture. <https://martinfowler.com/eaaCatalog/repository.html>
- Eric Evans, *Domain-Driven Design: Tackling Complexity in the Heart of Software*, Addison-Wesley, 2003. Sus discusiones sobre los Services y los Repositories describen objetos que modelan operaciones y almacenamiento en lugar de cosas.
- Martin Fowler, «AnemicDomainModel», 2003. La advertencia sobre mover todo el comportamiento a clases de servicio. <https://martinfowler.com/bliki/AnemicDomainModel.html>
- Rebecca Wirfs-Brock y Alan McKean, *Object Design: Roles, Responsibilities, and Collaborations*, Addison-Wesley, 2002. El diseño guiado por responsabilidades, la tradición sobre la que se construye GRASP.
- Wikipedia, «GRASP (object-oriented design)». <https://en.wikipedia.org/wiki/GRASP_(object-oriented_design)>
