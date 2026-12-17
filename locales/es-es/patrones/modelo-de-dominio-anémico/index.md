---
title: Modelo de dominio anémico
slug: modelo-de-dominio-anémico
category: anti-patterns
kind: anti-pattern
summary: Los objetos de dominio guardan datos pero no comportamiento, mientras que clases de servicio separadas cargan todas las reglas de negocio, así que pagas por un modelo de dominio y obtienes código procedimental.
aliases:
  - Modelo anémico
  - Anemic Domain Model
  - Anemic Model
tags:
  - domain-driven-design
  - object-oriented-design
  - encapsulation
  - business-logic
related:
  - modelo-de-dominio
  - guion-de-transacción
  - capa-de-servicio
  - ordena-no-preguntes
  - experto-en-información
  - clase-de-datos
  - envidia-de-funcionalidad
  - objeto-dios
---
# Modelo de dominio anémico

## Resumen

Un modelo de dominio anémico parece un modelo de dominio visto de lejos: hay clases llamadas `Order`, `Customer` e `Invoice`, conectadas con asociaciones y mapeadas a una base de datos. De cerca, las clases son bolsas de getters y setters, y cada regla de negocio vive en clases de «servicio» que leen campos, calculan y vuelven a escribir los resultados. Martin Fowler le puso nombre en 2003 y resumió el problema: incurre en todos los costes de un modelo de dominio sin rendir ninguno de sus beneficios.

## También conocido como

Modelo anémico. Algunos equipos describen la misma estructura como «el patrón de capa de servicio» o «POJO más servicios», en referencia a los [plain old Java objects](https://en.wikipedia.org/wiki/Plain_old_Java_object). Esos nombres describen la forma sin el juicio. El modelo de dominio anémico es un problema solo cuando querías construir un [Modelo de dominio](../modelo-de-dominio/); un [Guion de transacción](../guion-de-transacción/) deliberado con registros simples es un diseño legítimo.

## Síntomas

- **Entidades con solo accesores.** Cada campo tiene un getter y un setter públicos, y no hay métodos que expresen acciones de negocio como `submit()`, `cancel()` o `applyDiscount()`.
- **Servicios con nombres de entidades.** `OrderService`, `OrderManager`, `OrderHelper` y `OrderValidator` juntos contienen todo lo que puede hacer un `Order`, a menudo varios miles de líneas entre todos.
- **Reglas duplicadas entre servicios.** La verificación «un pedido enviado no se puede modificar» aparece en `OrderService`, en `RefundService` y en un controlador de administración, cada una escrita de forma ligeramente distinta.
- **Es fácil crear estados inválidos.** Cualquier código puede llamar a `order.setStatus("SHIPPED")` en un pedido sin líneas y sin pago. Nada en el objeto lo impide.
- **[Envidia de funcionalidad](../envidia-de-funcionalidad/) por todas partes.** Los métodos de servicio llaman a `order.getX()`, `order.getY()`, `order.getZ()`, calculan algo y llaman a `order.setW()`. La lógica trata del pedido pero vive fuera de él.
- **Las pruebas construyen los objetos campo por campo**, después llaman a un servicio y después verifican los campos. Las reglas de negocio no se pueden probar sin el servicio y sus dependencias.
- **Cada clase es una [Clase de datos](../clase-de-datos/).** Una clase de datos es un olor; un modelo completo de ellas es este antipatrón.

## Causas

- **Los valores predeterminados de los frameworks.** Muchos frameworks de persistencia y serialización históricamente requerían un constructor sin argumentos y setters públicos para cada campo. Los equipos tomaron esos requisitos como una regla de diseño y mantuvieron toda la lógica en otro sitio.
- **Capas mal entendidas.** «Mantén la lógica de negocio fuera de la capa de persistencia» se lee como «mantén la lógica de negocio fuera de las entidades». Fowler y Eric Evans señalan que una [Capa de servicio](../capa-de-servicio/) delgada encima de un dominio rico en comportamiento es la forma recomendada; la capa de servicio coordina, el dominio decide.
- **Hábitos procedimentales.** Los desarrolladores acostumbrados a los procedimientos almacenados o a los scripts piensan en los datos y el comportamiento como separados por naturaleza, y escriben código procedimental con sintaxis de objetos.
- **Diseño que parte de los datos.** El modelo se generó a partir del esquema de la base de datos, así que las clases reflejan las tablas y el comportamiento no tiene un lugar obvio a donde ir.
- **Miedo a las entidades «gordas».** Los equipos que alguna vez sufrieron un [Objeto dios](../objeto-dios/) se van al extremo opuesto y prohíben por completo la lógica en las entidades.
- **Compartir entidades a través de fronteras.** Cuando las mismas clases sirven como cargas útiles de la API, mapeos del ORM (mapeo objeto-relacional) y objetos de dominio, añadirles comportamiento parece incorrecto, así que nadie lo hace.

## Consecuencias

- **Los invariantes no están protegidos.** El [encapsulamiento](https://en.wikipedia.org/wiki/Encapsulation_(computer_programming)) es la herramienta principal que te da un objeto para mantener los datos consistentes. Con setters públicos en todo, cada llamador debe recordar cada regla, y con el tiempo alguno no lo hará.
- **La lógica se duplica y se desvía.** La misma regla implementada en tres servicios se convierte en tres reglas sutilmente distintas.
- **El cambio está disperso.** Una regla nueva sobre los pedidos requiere encontrar cada servicio que toca pedidos, que es el olor de [Cirugía de escopeta](../cirugía-de-escopeta/).
- **Los servicios crecen hasta convertirse en objetos dios.** El comportamiento tiene que vivir en algún lugar. Sin un hogar en la entidad, se acumula en unos cuantos servicios grandes que lo saben todo.
- **Pagas por el mapeo y no recibes nada a cambio.** Como señala Fowler, el coste principal de un modelo de dominio es el mapeo incómodo entre los objetos y una base de datos relacional. Vale la pena pagar ese coste solo si usas técnicas orientadas a objetos para organizar lógica compleja. Un modelo anémico lo paga y después escribe código al estilo de [Guion de transacción](../guion-de-transacción/) de todos modos.
- **El lenguaje del negocio desaparece del código.** El [lenguaje ubicuo](https://en.wikipedia.org/wiki/Domain-driven_design) de Evans vive en nombres de métodos como `order.submit()`. Con solo setters, el código habla de campos, no de lo que hace el negocio.

## Ejemplo

Un sistema de pedidos para un proveedor de restaurantes. `Order` es un registro con setters; `OrderService` guarda las reglas.

```typescript
type OrderStatus = "draft" | "submitted" | "shipped" | "canceled";

class OrderLine {
  sku = "";
  quantity = 0;
  unitPriceCents = 0;
}

class Order {
  id = "";
  customerId = "";
  status: OrderStatus = "draft";
  lines: OrderLine[] = [];
  discountPercent = 0;
  totalCents = 0;
  submittedAt?: Date;
}

interface OrderRepository {
  get(id: string): Promise<Order>;
  save(order: Order): Promise<void>;
}

class OrderService {
  constructor(private readonly orders: OrderRepository) {}

  async addLine(orderId: string, sku: string, quantity: number, unitPriceCents: number): Promise<void> {
    const order = await this.orders.get(orderId);
    if (order.status !== "draft") throw new Error("Only draft orders can change");
    const existing = order.lines.find((l) => l.sku === sku);
    if (existing) {
      existing.quantity += quantity;
    } else {
      const line = new OrderLine();
      line.sku = sku;
      line.quantity = quantity;
      line.unitPriceCents = unitPriceCents;
      order.lines.push(line);
    }
    order.totalCents = this.computeTotal(order);
    await this.orders.save(order);
  }

  async applyDiscount(orderId: string, percent: number): Promise<void> {
    const order = await this.orders.get(orderId);
    // Forgot the draft check here; nothing stops a discount on a shipped order.
    order.discountPercent = percent;
    order.totalCents = this.computeTotal(order);
    await this.orders.save(order);
  }

  async submit(orderId: string): Promise<void> {
    const order = await this.orders.get(orderId);
    if (order.lines.length === 0) throw new Error("Empty order");
    order.status = "submitted";
    order.submittedAt = new Date();
    await this.orders.save(order);
  }

  private computeTotal(order: Order): number {
    const gross = order.lines.reduce((s, l) => s + l.quantity * l.unitPriceCents, 0);
    return Math.round(gross * (1 - order.discountPercent / 100));
  }
}

// Meanwhile, in an admin controller written by another team:
async function forceShip(orders: OrderRepository, id: string): Promise<void> {
  const order = await orders.get(id);
  order.status = "shipped"; // even if it was never submitted
  await orders.save(order);
}
```

Cada regla sobre los pedidos está fuera de `Order`. `applyDiscount` olvidó la verificación de borrador que tiene `addLine`. `forceShip` mueve un borrador directamente a enviado. `totalCents` es un campo almacenado al que cualquier código le puede asignar cualquier número, y es correcto solo si cada escritor se acuerda de llamar a `computeTotal`. Probar que «los descuentos no pueden exceder el 30 %» significa construir un repositorio falso y llamar a un servicio, aunque la regla no involucra ninguna E/S (entrada/salida). Nada de esto es un bug en una sola línea; es un diseño que hace normales estos bugs.

## Solución refactorizada

Mueve el comportamiento junto a los datos que usa, siguiendo [Experto en información](../experto-en-información/) y [Ordena, no preguntes](../ordena-no-preguntes/). Reemplaza los setters con métodos que revelen la intención y que impongan los invariantes. Conserva el servicio de aplicación, pero hazlo delgado: cargar, decirle al objeto de dominio qué hacer, guardar.

```typescript
type OrderStatus = "draft" | "submitted" | "shipped" | "canceled";

class OrderLine {
  constructor(
    readonly sku: string,
    readonly quantity: number,
    readonly unitPriceCents: number,
  ) {
    if (!Number.isInteger(quantity) || quantity <= 0) throw new RangeError("Quantity must be a positive integer");
  }
  get subtotalCents(): number { return this.quantity * this.unitPriceCents; }
  withAdded(quantity: number): OrderLine { return new OrderLine(this.sku, this.quantity + quantity, this.unitPriceCents); }
}

class Order {
  private status: OrderStatus = "draft";
  private lines = new Map<string, OrderLine>();
  private discountPercent = 0;
  private submittedAt?: Date;

  constructor(readonly id: string, readonly customerId: string) {}

  addLine(sku: string, quantity: number, unitPriceCents: number): void {
    this.assertDraft();
    const existing = this.lines.get(sku);
    this.lines.set(sku, existing ? existing.withAdded(quantity) : new OrderLine(sku, quantity, unitPriceCents));
  }

  applyDiscount(percent: number): void {
    this.assertDraft();
    if (percent < 0 || percent > 30) throw new RangeError("Discount must be between 0 and 30 percent");
    this.discountPercent = percent;
  }

  submit(now: Date): void {
    this.assertDraft();
    if (this.lines.size === 0) throw new Error("Cannot submit an empty order");
    this.status = "submitted";
    this.submittedAt = now;
  }

  ship(): void {
    if (this.status !== "submitted") throw new Error(`Cannot ship an order that is ${this.status}`);
    this.status = "shipped";
  }

  // Derived, never stored, so it cannot drift.
  get totalCents(): number {
    const gross = [...this.lines.values()].reduce((s, l) => s + l.subtotalCents, 0);
    return Math.round(gross * (1 - this.discountPercent / 100));
  }
  get currentStatus(): OrderStatus { return this.status; }

  private assertDraft(): void {
    if (this.status !== "draft") throw new Error(`Order ${this.id} is ${this.status} and cannot change`);
  }
}

// The application service only coordinates.
class OrderApplicationService {
  constructor(private readonly orders: { get(id: string): Promise<Order>; save(o: Order): Promise<void> }) {}

  async applyDiscount(orderId: string, percent: number): Promise<void> {
    const order = await this.orders.get(orderId);
    order.applyDiscount(percent);
    await this.orders.save(order);
  }
}

// Business rules are now testable with no fakes at all.
const order = new Order("ord-1001", "cust-42");
order.addLine("FLOUR-25KG", 4, 3_250);
order.applyDiscount(10);
order.submit(new Date("2026-12-01T09:00:00Z"));
console.log(order.totalCents); // 11700
try { order.applyDiscount(15); } catch (e) { console.log((e as Error).message); } // "...is submitted and cannot change"
```

Las reglas de estado viven en un solo lugar, así que `forceShip` ya no puede existir tal como estaba escrito: la única forma de enviar es `order.ship()`, que verifica el estado. El total es derivado, así que no se puede quedar desactualizado. El tope del descuento lo impone el objeto por el que cada llamador debe pasar. La persistencia sigue ocurriendo fuera del dominio, mediante un [Repositorio](../repositorio/) y un [Mapeador de datos](../mapeador-de-datos/), así que conservas las capas que motivaron el diseño anémico en primer lugar.

Una ruta de migración segura para una base de código existente:

1. **Elige un agregado** con la mayor cantidad de reglas duplicadas, por lo general la entidad central como `Order`.
2. **Encuentra cada llamada a un setter** sobre él y agrúpalas por la acción de negocio que implementan.
3. **Usa [Mover función](../mover-función/)** para llevar la lógica de cada acción a la entidad como un método con nombre. Deja que el método del servicio delegue en él.
4. **Usa [Eliminar método de asignación](../eliminar-método-de-asignación/)** y [Encapsular colección](../encapsular-colección/) para cerrar las puertas traseras una vez que los llamadores pasen por los métodos nuevos.
5. **Reemplaza los campos derivados almacenados** como `totalCents` con getters calculados, usando [Reemplazar variable derivada con consulta](../reemplazar-variable-derivada-con-consulta/).
6. **Repite** con el siguiente agregado. No intentes convertir todo el modelo en una sola publicación.

Cuidado con el fallo opuesto. Meter la persistencia, el correo y las llamadas HTTP dentro de `Order` no cura la anemia; crea un [Objeto dios](../objeto-dios/). Los objetos de dominio deberían ser dueños de las reglas de dominio (validaciones, cálculos, transiciones de estado), no de la infraestructura.

## Cuándo usarlo

Un modelo de registros simples con la lógica en servicios es una elección razonable y deliberada en estas situaciones:

- **La lógica de verdad es simple.** Las aplicaciones de crear, leer, actualizar y borrar con poco comportamiento más allá de la validación están bien servidas por un [Guion de transacción](../guion-de-transacción/) o un [Registro activo](../registro-activo/). Llamar a eso anémico no entiende el punto; no hay un dominio rico que modelar.
- **Los datos cruzan una frontera.** Cada [Objeto de transferencia de datos](../objeto-de-transferencia-de-datos/), las cargas útiles de la API, los eventos y los modelos de lectura en la [Segregación de responsabilidades de comandos y consultas](../segregación-de-responsabilidades-de-comandos-y-consultas/) se supone que son datos simples. El comportamiento en ellos estaría fuera de lugar.
- **Trabajas en un estilo funcional.** Los registros inmutables más funciones puras en un módulo que es dueño de ellos forman un diseño coherente. La prueba es si las reglas están en un lugar cohesivo que controla cómo cambian los datos, no si son métodos de una clase.
- **Un prototipo de vida corta** en el que todavía estás descubriendo cuál es el dominio.

## Cuándo no usarlo

- **Cuando las reglas de negocio son complejas y cambian a menudo.** Ese es exactamente el momento en que un [Modelo de dominio](../modelo-de-dominio/) rinde frutos y en que la anemia cuesta más.
- **Cuando la misma regla se impone en varios servicios.** La duplicación es la señal más clara de que la regla pertenece al objeto.
- **Cuando siguen apareciendo estados inválidos en los datos de producción.** Los setters públicos están dejando que los llamadores se salten reglas que el objeto debería imponer.
- **Cuando ya pagas por un modelo de objetos mapeado con un ORM.** Si cargas con el coste del mapeo, aprovecha el beneficio de poner comportamiento en los objetos.
- **Cuando practicas el diseño guiado por el dominio.** Los agregados existen para proteger los invariantes; un agregado con setters públicos no protege nada.

## Patrones relacionados

- [Modelo de dominio](../modelo-de-dominio/): el patrón que un modelo anémico no logra ser; objetos que combinan datos y comportamiento.
- [Guion de transacción](../guion-de-transacción/): la alternativa honesta. Si la lógica procedimental se ajusta al problema, úsala a propósito y sáltate el coste de mapeo del modelo de dominio.
- [Capa de servicio](../capa-de-servicio/): legítima cuando es delgada y coordina; la anemia aparece cuando guarda las reglas de negocio.
- [Ordena, no preguntes](../ordena-no-preguntes/): el principio que rompe el código anémico al pedirles datos a los objetos y decidir en su nombre.
- [Experto en información](../experto-en-información/): la heurística de GRASP (General Responsibility Assignment Software Patterns) que dice que el comportamiento va con los datos.
- [Clase de datos](../clase-de-datos/): el olor de código de una sola clase con solo campos y accesores; un modelo anémico es un modelo completo de ellas.
- [Envidia de funcionalidad](../envidia-de-funcionalidad/): el olor de los métodos de servicio más interesados en los datos de una entidad que en los suyos.
- [Objeto dios](../objeto-dios/): donde tiende a acumularse el comportamiento que se quita de las entidades anémicas, y el extremo opuesto que hay que evitar al refactorizar.

## Referencias y lecturas adicionales

- Martin Fowler, «Anemic Domain Model», martinfowler.com, 25 de noviembre de 2003. El artículo que le puso nombre al antipatrón. <https://martinfowler.com/bliki/AnemicDomainModel.html>
- Martin Fowler, *Patterns of Enterprise Application Architecture*, Addison-Wesley, 2002. Define Domain Model, Transaction Script y Service Layer. <https://martinfowler.com/eaaCatalog/domainModel.html>
- Eric Evans, *Domain-Driven Design: Tackling Complexity in the Heart of Software*, Addison-Wesley, 2003. La arquitectura en capas con una capa de aplicación delgada sobre una capa de dominio rica.
- Vaughn Vernon, *Implementing Domain-Driven Design*, Addison-Wesley, 2013. Guía práctica sobre los agregados que protegen sus invariantes.
- Martin Fowler, «TellDontAsk», martinfowler.com. <https://martinfowler.com/bliki/TellDontAsk.html>
- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, 2.ª edición, Addison-Wesley, 2018. Data Class, Feature Envy, Move Function y Remove Setting Method. <https://refactoring.com/>
- Craig Larman, *Applying UML and Patterns*, 3.ª edición, Prentice Hall, 2004. Los patrones GRASP, incluido Information Expert.
- Wikipedia, «Anemic domain model». <https://en.wikipedia.org/wiki/Anemic_domain_model>
