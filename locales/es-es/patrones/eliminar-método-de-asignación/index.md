---
title: Eliminar método de asignación
slug: eliminar-método-de-asignación
category: refactorings
kind: refactoring
summary: Cuando un campo no debería cambiar después de crear un objeto, borra su setter y asigna el campo una sola vez, en el constructor o en una fábrica, para que el código declare que es fijo.
aliases:
  - Eliminar setter
  - Remove Setting Method
  - Remove Setter
tags:
  - refactoring
  - immutability
  - encapsulation
  - objects
related:
  - objeto-inmutable
  - datos-mutables
  - encapsular-variable
  - reemplazar-constructor-con-función-de-fábrica
  - cambiar-valor-a-referencia
  - objeto-de-valor
  - entidad
  - clase-de-datos
---
# Eliminar método de asignación

## Resumen

Eliminar método de asignación borra un setter (un [método mutador](https://en.wikipedia.org/wiki/Mutator_method)) de un campo que nunca debería cambiar después de construir el objeto, y mueve la asignación al constructor o a una fábrica. El punto es tanto la comunicación como la seguridad: un objeto sin setter para `id` le dice a cada persona que lee que el ID es fijo durante la vida del objeto, y el compilador lo hace cumplir. En TypeScript el resultado normalmente es un campo `readonly`. Es una de las refactorizaciones de APIs de *Refactoring* de Martin Fowler.

## Motivación

Un setter es una promesa de que el campo puede cambiar. Cuando el campo nunca debería cambiar, esa promesa es una mentira que se les dice a cada persona que lee y a cada futura persona que mantenga el código. Alguien acabará llamando a `order.setCustomerId(...)` sobre un pedido que ya se facturó, porque el método estaba ahí y parecía admitido.

Los campos que deberían quedar fijos después de la construcción son comunes:

- **Identidad.** El ID de una [Entidad](../entidad/) nunca cambia; si cambiara, sería otra entidad.
- **Propiedad y procedencia.** Qué cliente hizo un pedido, a qué cuenta pertenece una transacción, cuándo se creó un registro.
- **Valores de un [Objeto de valor](../objeto-de-valor/).** Un importe `Money` o un `DateRange` no se deberían editar en su lugar; haces uno nuevo.
- **Configuración capturada al crear.** La capacidad de un limitador de tasa, la zona horaria de un informe, el host destino de una conexión.

Quitar el setter hace visible en el tipo el ciclo de vida del campo. Quienes leen ya no necesitan buscar en el código para saber si `id` puede cambiar. Los bugs donde dos referencias al «mismo» pedido discrepan sobre su cliente pasan a ser imposibles. Y los campos inmutables son seguros de compartir, de guardar en caché y de usar como claves en un `Map`, porque nadie los puede cambiar a tus espaldas. Los [Datos mutables](../datos-mutables/) son una de las fuentes de bugs más persistentes que Fowler incluye en su catálogo de olores; esta refactorización quita la mutabilidad un campo a la vez.

Fowler nombra dos situaciones donde los setters se quedan en campos que no los necesitan. La primera es un constructor que llama a setters en lugar de asignar los campos directamente, un hábito que algunas personas desarrolladoras adoptan para que todo el acceso pase por accesores. La segunda es un script de creación: el código cliente llama al constructor con pocos o ningún argumento, y después llama a una serie de setters para rellenar el objeto. Las dos dejan un setter público mucho después de terminada la construcción. La cura para las dos es la misma: pásale los valores al constructor y asígnalos una sola vez.

Una tercera fuente, más reciente, son las herramientas. Los generadores de código, los mapeadores objeto-relacionales (ORM) y las bibliotecas de serialización a veces generan getters y setters para cada campo por defecto. Eso crea una [Clase de datos](../clase-de-datos/) donde cada campo es mutable por accidente y no por diseño.

## Mecánica

1. **Si el valor todavía no se le pasa al constructor, añade un parámetro del constructor para él** usando [Cambiar declaración de función](../cambiar-declaración-de-función/). En el cuerpo del constructor, llama por ahora al setter, para que el comportamiento siga exactamente igual. Ejecuta las pruebas.
2. **Quita cada llamada al setter fuera del constructor,** reemplazándola con el nuevo argumento del constructor. Si un llamador asigna el campo en un objeto que ya existe (en lugar de uno que acaba de crear), el campo en realidad no es fijo, o el llamador en realidad está intentando crear un objeto nuevo. Detente y decide cuál de los dos; ver [Cambiar valor a referencia](../cambiar-valor-a-referencia/) y [Cambiar referencia a valor](../cambiar-referencia-a-valor/). Ejecuta las pruebas después de cada llamador.
3. **Usa [Integrar función](../integrar-función/) sobre el setter** dentro del constructor, para que el constructor asigne el campo directamente.
4. **Haz el campo `readonly`** si tu lenguaje lo admite (TypeScript sí, igual que C#, Kotlin con `val` y Java con `final`). Borra el setter. El compilador ahora rechaza cualquier asignación que se te haya pasado.
5. **Ejecuta las pruebas.**

El `readonly` de TypeScript es una verificación en tiempo de compilación. Impide que tu propio código reasigne el campo, pero no impide que un llamador use `as any` o JavaScript simple. Si necesitas garantías en tiempo de ejecución, por ejemplo para objetos que se entregan a plugins, usa un campo privado (`#id`) con solo un getter, o congela el objeto con `Object.freeze`.

Cuando hay muchos campos opcionales, la lista de parámetros del constructor puede crecer de forma incómoda conforme quitas setters. Ese es el momento de recurrir a [Reemplazar constructor con función de fábrica](../reemplazar-constructor-con-función-de-fábrica/) con fábricas de nombres claros, a un objeto de opciones construido con [Introducir objeto parámetro](../introducir-objeto-parámetro/), o al patrón [Constructor](../constructor/) (builder), que reúne valores de forma mutable y después produce un objeto inmutable.

## Ejemplo

Un servicio de gestión de pedidos tiene una clase `Order` generada hace años con accesores para todo. El pedido se crea en un gestor de pago con un script de creación.

```typescript
export class Order {
  private _id = "";
  private _customerId = "";
  private _currency = "USD";
  private _status: "open" | "paid" | "shipped" | "canceled" = "open";
  private _lines: { sku: string; quantity: number; unitPriceCents: number }[] = [];

  get id(): string { return this._id; }
  setId(id: string): void { this._id = id; }

  get customerId(): string { return this._customerId; }
  setCustomerId(customerId: string): void { this._customerId = customerId; }

  get currency(): string { return this._currency; }
  setCurrency(currency: string): void { this._currency = currency; }

  get status() { return this._status; }
  setStatus(status: Order["status"]): void { this._status = status; }

  addLine(sku: string, quantity: number, unitPriceCents: number): void {
    this._lines.push({ sku, quantity, unitPriceCents });
  }

  get totalCents(): number {
    return this._lines.reduce((sum, l) => sum + l.quantity * l.unitPriceCents, 0);
  }
}

// checkout handler
const order = new Order();
order.setId(crypto.randomUUID());
order.setCustomerId(session.customerId);
order.setCurrency(cart.currency);
for (const item of cart.items) order.addLine(item.sku, item.quantity, item.unitPriceCents);
await orders.save(order);
```

Una herramienta de soporte añadió después un botón de «reasignar pedido» que llama a `order.setCustomerId(newCustomerId)`. Eso movía pedidos pagados entre clientes sin tocar los registros de pago, y el equipo de finanzas pasó una semana conciliando. El setter hacía que el cambio pareciera admitido.

Entre la llamada a `new Order()` y la llamada a `setId`, el pedido tiene un ID vacío. Cualquier código que se ejecute en esa ventana (un logger, un hook de validación) ve un objeto inválido.

**Pasos 1 y 2: pásale los valores fijos al constructor, y quita las llamadas externas a los setters.** `id`, `customerId` y `currency` son fijos durante la vida del pedido. `status` cambia de forma legítima, pero mediante transiciones del dominio, no mediante asignaciones arbitrarias, así que recibe otro tratamiento.

**Pasos 3 y 4: asigna directamente, marca como `readonly`, borra los setters.**

```typescript
type OrderStatus = "open" | "paid" | "shipped" | "canceled";

interface OrderLine {
  readonly sku: string;
  readonly quantity: number;
  readonly unitPriceCents: number;
}

export class Order {
  #status: OrderStatus = "open";
  readonly #lines: OrderLine[] = [];

  constructor(
    readonly id: string,
    readonly customerId: string,
    readonly currency: string,
  ) {
    if (!id) throw new Error("Order id is required");
    if (!customerId) throw new Error("Order customerId is required");
  }

  get status(): OrderStatus {
    return this.#status;
  }

  get lines(): readonly OrderLine[] {
    return this.#lines;
  }

  addLine(sku: string, quantity: number, unitPriceCents: number): void {
    if (this.#status !== "open") throw new Error(`Cannot add lines to a ${this.#status} order`);
    this.#lines.push({ sku, quantity, unitPriceCents });
  }

  markPaid(): void {
    if (this.#status !== "open") throw new Error(`Cannot pay a ${this.#status} order`);
    this.#status = "paid";
  }

  cancel(): void {
    if (this.#status === "shipped") throw new Error("Cannot cancel a shipped order");
    this.#status = "canceled";
  }

  get totalCents(): number {
    return this.#lines.reduce((sum, l) => sum + l.quantity * l.unitPriceCents, 0);
  }
}
```

El gestor de pago ahora crea un pedido válido en una sola expresión:

```typescript
const order = new Order(crypto.randomUUID(), session.customerId, cart.currency);
for (const item of cart.items) order.addLine(item.sku, item.quantity, item.unitPriceCents);
await orders.save(order);

order.customerId = "cust-999"; // compile error: Cannot assign to 'customerId' because it is a read-only property.
```

La herramienta de soporte ya no puede reasignar un pedido. Si reasignar es una necesidad real del negocio, se convierte en una operación explícita con sus propias reglas: cancelar el pedido y crear uno nuevo para el otro cliente, con el pago reembolsado y vuelto a cobrar. Esa conversación es el valor real de la refactorización. Quitar el setter obligó al equipo a decidir qué debería significar «cambiar el cliente».

Fíjate en que `status` conservó su mutabilidad pero perdió su setter. Reemplazar un setter general con transiciones con nombre como `markPaid` y `cancel` es una prima cercana de esta refactorización: el campo sigue cambiando, pero solo de las formas que el objeto permite. Eso es [Encapsular variable](../encapsular-variable/) llevada hasta el dominio, y mueve al objeto hacia una [Máquina de estados finitos](../máquina-de-estados-finitos/).

El repositorio es el último lugar que hay que revisar. Si tu capa de persistencia reconstruye los pedidos llamando a `new Order()` y después a los setters, cámbiala para que llame al constructor con los valores guardados, o dale un método estático dedicado como `Order.rehydrate(row)`.

## Cuándo usarlo

- **Cuando un campo representa identidad o propiedad.** Los IDs, los IDs de dueños, las marcas de tiempo de creación y los IDs de inquilino deberían fijarse en la construcción.
- **Cuando los objetos se construyen con un script de creación.** Un constructor acompañado de una serie de llamadas a setters significa que el objeto es inválido hasta que se ejecuta el último setter; mueve esos valores al constructor.
- **Cuando un objeto se usa como clave o se comparte entre componentes.** Mutar un campo que se usa en una clave de `Map`, en una caché o en el invariante de otro objeto rompe esas estructuras en silencio.
- **Cuando se ha hecho mal uso de un setter.** Un bug causado por una llamada inesperada a un setter es la evidencia más clara de que el campo debería ser fijo.
- **Cuando estás convirtiendo una clase en un [Objeto de valor](../objeto-de-valor/) o un [Objeto inmutable](../objeto-inmutable/).** Quitar los setters es el paso central.

## Cuándo no usarlo

- **Cuando el campo de verdad cambia a lo largo de la vida del objeto.** El contenido de un carrito de compras o el estado de un pedido cambian por diseño. Reemplaza un setter a secas con métodos que revelen la intención en lugar de quitar por completo la mutabilidad.
- **Cuando un framework exige setters y no lo puedes configurar de otra forma.** Algunos ORM, enlazadores de formularios y bibliotecas de serialización llenan los objetos mediante setters o un constructor sin argumentos. Revisa primero si el tuyo admite la inyección por constructor o por campo; si no, mantén el modelo de cara al framework separado de tu objeto del dominio.
- **Cuando el objeto es un objeto de transferencia de datos de vida corta.** Un [Objeto de transferencia de datos](../objeto-de-transferencia-de-datos/) que un parser construye de forma incremental y descarta de inmediato gana poco con la inmutabilidad, aunque `readonly` sigue siendo barato en TypeScript.
- **Cuando los constructores crecerían de forma inmanejable.** Si quitar diez setters te da un constructor de diez argumentos, usa funciones de fábrica con nombre, un objeto parámetro o el patrón [Constructor](../constructor/) en lugar de una lista posicional larga.
- **Cuando el rendimiento de un camino crítico depende de reutilizar objetos.** Los pools de objetos en juegos o en parsers de alto rendimiento reinician campos a propósito. Mantén esa mutabilidad local y documentada.

## Refactorización inversa

No hay una inversa con nombre en el catálogo de Fowler. Añadir un setter es fácil y rara vez necesita una receta, que es justo por lo que los setters se acumulan. Si necesitas volver a hacer mutable un campo, prefiere añadir un método que nombre la operación de negocio y haga cumplir sus reglas en lugar de añadir un setter a secas.

## Patrones relacionados

- [Objeto inmutable](../objeto-inmutable/): el estado final cuando a cada campo se le quitó su setter.
- [Objeto de valor](../objeto-de-valor/): los valores se comparan por su contenido y nunca se editan en su lugar, así que no tienen setters.
- [Entidad](../entidad/): las entidades cambian con el tiempo, pero su identidad no debería; quita primero el setter del ID.
- [Datos mutables](../datos-mutables/): el olor de código que esta refactorización reduce.
- [Encapsular variable](../encapsular-variable/): controla cómo se accede a un campo; Eliminar método de asignación reduce ese acceso a solo lectura.
- [Reemplazar constructor con función de fábrica](../reemplazar-constructor-con-función-de-fábrica/): te da funciones de creación con nombre cuando el constructor recibe muchos valores fijos.
- [Clase de datos](../clase-de-datos/): las clases con getters y setters para cada campo son la fuente más común de setters innecesarios.
- [Cambiar referencia a valor](../cambiar-referencia-a-valor/): tratar un objeto como un valor significa reemplazarlo en lugar de modificarlo.

## Referencias y lecturas adicionales

- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, 2.ª edición, Addison-Wesley, 2018. El capítulo 11, «Refactoring APIs», cubre Remove Setting Method, incluidos los casos del constructor que llama a setters y del script de creación. <https://martinfowler.com/books/refactoring.html>
- Martin Fowler, «Remove Setting Method», catálogo de Refactoring, refactoring.com. <https://refactoring.com/catalog/removeSettingMethod.html>
- Joshua Bloch, *Effective Java*, 3.ª edición, Addison-Wesley, 2018. El ítem 17, «Minimize mutability», da las reglas de las clases inmutables.
- Eric Evans, *Domain-Driven Design: Tackling Complexity in the Heart of Software*, Addison-Wesley, 2003. Distingue las entidades, cuya identidad es fija, de los objetos de valor, que son inmutables.
- Alexander Shvets, «Remove Setting Method», Refactoring.Guru. <https://refactoring.guru/remove-setting-method>
- Manual de TypeScript, «Classes», sobre `readonly` y los campos privados. <https://www.typescriptlang.org/docs/handbook/2/classes.html>
- Wikipedia, «Immutable object». <https://en.wikipedia.org/wiki/Immutable_object>
