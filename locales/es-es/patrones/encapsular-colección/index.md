---
title: Encapsular colección
slug: encapsular-colección
category: refactorings
kind: refactoring
summary: Impide que una clase entregue su colección mutable; devuelve una vista de solo lectura o una copia y proporciona métodos para agregar y quitar elementos.
aliases:
  - Encapsulate Collection
tags:
  - refactoring
  - encapsulation
  - collections
  - mutable-data
related:
  - encapsular-registro
  - encapsular-variable
  - datos-mutables
  - eliminar-método-de-asignación
  - objeto-inmutable
  - iterador
  - clase-de-datos
  - ocultar-delegado
---
# Encapsular colección

## Resumen

Encapsular colección cierra un hueco que los getters ordinarios dejan abierto. Cuando una clase devuelve su arreglo, mapa o conjunto interno, cualquier llamador puede agregar, borrar u ordenar, y la clase dueña nunca se entera. La refactorización le da a la clase métodos explícitos como `addLine` y `removeLine`, y hace que el getter devuelva algo que los llamadores no puedan cambiar: una copia o una vista de solo lectura. El dueño recupera el control sobre cada cambio a su colección, así que puede imponer reglas y mantener consistentes los datos relacionados. Martin Fowler la describe en las dos ediciones de *Refactoring*; en la segunda edición está en el capítulo sobre [encapsulamiento](https://en.wikipedia.org/wiki/Encapsulation_(computer_programming)).

## Motivación

Los equipos que envuelven con cuidado cada campo en un getter a menudo se detienen en las colecciones, y el getter da una falsa sensación de seguridad. Considera:

```typescript
class Order {
  #lines: LineItem[] = [];
  get lines(): LineItem[] {
    return this.#lines;
  }
}

order.lines.push({ sku: "MUG-01", quantity: 2, unitPriceCents: 1_250 });
```

El campo es privado, y no hay setter, pero cualquier llamador puede cambiar el contenido del pedido. El getter devolvió una referencia al mismo arreglo que el pedido usa internamente, así que modificarlo modifica el pedido. Esto es [aliasing](https://en.wikipedia.org/wiki/Aliasing_(computing)), y anula el propósito del encapsulamiento de tres formas:

- **El dueño no puede imponer reglas.** «No más de 50 líneas», «sin SKUs duplicados» y «sin cambios después de enviar el pedido» se saltan todas con un `push` directo.
- **El estado dependiente queda viejo.** Si el pedido guarda en caché un total, una bitácora de eventos o un índice por SKU, un cambio hecho a través del alias no actualiza ninguno.
- **Los cambios son difíciles de rastrear.** Cuando un pedido termina con una línea equivocada, cualquier código que alguna vez tocó `order.lines` es sospechoso.

La cura tiene dos mitades. Primero, dale al dueño las operaciones que los clientes necesitan de forma legítima: agregar, quitar y quizá reemplazar. Luego haz que el getter devuelva algo que no se pueda usar para cambiar la colección interna. Fowler habla de las dos opciones para el getter. Devolver una copia es simple y seguro en tiempo de ejecución. Devolver un proxy de solo lectura evita la copia pero depende de lo que ofrezca el lenguaje. Su consejo es elegir un enfoque y usarlo de forma consistente en todo el código, para que quienes leen siempre sepan qué devuelve un getter de colección.

Fowler también advierte contra un estilo más pesado que adoptan algunos equipos: esconder por completo la colección y agregar un método en el dueño para cada operación que un cliente pudiera querer (`lineCount`, `lineAt`, `hasLineFor`, etcétera). Los tipos de colección del lenguaje ya ofrecen una interfaz rica y conocida. Una vista de solo lectura conserva esa interfaz mientras quita la capacidad de cambiar el contenido.

Esta refactorización es la compañera con forma de colección de [Encapsular registro](../encapsular-registro/), que maneja los registros simples, y de [Encapsular variable](../encapsular-variable/), que maneja el acceso a una variable. Es distinta del patrón [Iterador](../iterador/), que trata de recorrer una colección sin exponer su estructura; un iterador puede ser una de las vistas que entrega una colección encapsulada, pero Encapsular colección trata de quién puede cambiar el contenido.

## Mecánica

1. **Aplica [Encapsular variable](../encapsular-variable/)** si la colección todavía no está detrás de un getter.
2. **Agrega métodos para agregar y quitar elementos.** Si hay un setter para toda la colección, quítalo con [Eliminar método de asignación](../eliminar-método-de-asignación/) o haz que copie la colección que llega en lugar de guardar la referencia del llamador.
3. **Corre las verificaciones estáticas.** En TypeScript, esto significa el compilador.
4. **Encuentra cada llamador que modifica la colección** (`push`, `splice`, `sort`, `set`, `delete` o asignación directa por índice) y cámbialo para que use los métodos nuevos. Corre las pruebas después de cada cambio.
5. **Cambia el getter para que devuelva una vista protegida o una copia.** En TypeScript, declara el tipo de retorno como `readonly T[]`, `ReadonlyMap<K, V>` o `ReadonlySet<T>` para que el compilador rechace la mutación, y devuelve una copia si también quieres protección en tiempo de ejecución.
6. **Corre las pruebas.**

El paso 5 es donde aparece cualquier mutación escondida que quede. Un cambio de tipo a `readonly LineItem[]` convierte cada `push` sobrante en un error de compilación, que es una forma rápida y completa de encontrar a los rezagados que se le pasaron al paso 4.

Una nota sobre lo que hacen y no hacen los tipos de solo lectura de TypeScript. `readonly LineItem[]` y `ReadonlyMap` existen solo en tiempo de compilación: quitan los métodos que mutan del tipo, pero un llamador todavía puede quitarlos con un cast, y los llamadores en JavaScript simple nunca los ven. [`Object.freeze`](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Object/freeze) da protección en tiempo de ejecución para los arreglos pero no para `Map` ni `Set`, y es superficial. Una copia es la única opción que protege por completo la colección interna, al costo de una asignación de memoria por llamada.

## Ejemplo

Un sistema de gestión de pedidos deja que los clientes armen un pedido a lo largo de varias solicitudes antes de enviarlo. Varios módulos trabajan con las líneas del pedido.

```typescript
export interface LineItem {
  readonly sku: string;
  readonly quantity: number;
  readonly unitPriceCents: number;
}

export class Order {
  #lines: LineItem[] = [];
  #submitted = false;

  constructor(readonly id: string) {}

  get lines(): LineItem[] {
    return this.#lines;
  }
  set lines(lines: LineItem[]) {
    this.#lines = lines;
  }

  get submitted(): boolean {
    return this.#submitted;
  }

  submit(): void {
    if (this.#lines.length === 0) throw new Error(`Order ${this.id} has no lines`);
    this.#submitted = true;
  }
}

// cart-api.ts
order.lines.push({ sku, quantity, unitPriceCents: catalog.priceOf(sku) });

// promotions.ts: adds a free gift, even after submission
order.lines.push({ sku: "GIFT-TOTE", quantity: 1, unitPriceCents: 0 });

// cart-api.ts
order.lines = order.lines.filter((l) => l.sku !== skuToRemove);

// fulfillment.ts: sorts in place, reordering the customer's order as a side effect
const pickList = order.lines.sort((a, b) => a.sku.localeCompare(b.sku));
```

El pedido tiene una bandera `submitted`, pero nada impide que una promoción agregue una línea después del envío. Son posibles dos líneas para el mismo SKU. Y el módulo de preparación de pedidos reordena las líneas del cliente con solo ordenar el arreglo que recibió, un bug clásico de aliasing que solo aparece cuando alguien nota que el correo de confirmación del pedido lista los artículos en un orden extraño.

**Paso 2: agrega métodos para agregar y quitar elementos.** Pon las reglas en ellos.

```typescript
const MAX_LINES = 50;

export class Order {
  #lines: LineItem[] = [];
  #submitted = false;

  constructor(readonly id: string) {}

  addLine(line: LineItem): void {
    this.#assertEditable();
    if (!Number.isInteger(line.quantity) || line.quantity < 1) throw new RangeError(`Invalid quantity for ${line.sku}`);

    const existing = this.#lines.findIndex((l) => l.sku === line.sku);
    if (existing >= 0) {
      const merged = { ...line, quantity: this.#lines[existing].quantity + line.quantity };
      this.#lines = this.#lines.with(existing, merged);
      return;
    }
    if (this.#lines.length >= MAX_LINES) throw new Error(`Order ${this.id} already has ${MAX_LINES} lines`);
    this.#lines = [...this.#lines, line];
  }

  removeLine(sku: string): void {
    this.#assertEditable();
    const remaining = this.#lines.filter((l) => l.sku !== sku);
    if (remaining.length === this.#lines.length) throw new Error(`Order ${this.id} has no line for ${sku}`);
    this.#lines = remaining;
  }

  #assertEditable(): void {
    if (this.#submitted) throw new Error(`Order ${this.id} has been submitted and can no longer change`);
  }

  // ...getter, submitted, and submit() as before; the setter is gone
}
```

El setter se quitó en lugar de corregirse: su único llamador quería quitar una línea, y `removeLine` lo dice directamente.

**Pasos 4 a 6: mueve los llamadores a los métodos y luego protege el getter.**

```typescript
  get lines(): readonly LineItem[] {
    return [...this.#lines];
  }

  get totalCents(): number {
    return this.#lines.reduce((sum, l) => sum + l.quantity * l.unitPriceCents, 0);
  }
```

Los llamadores ahora pasan por el dueño, y el módulo de preparación de pedidos ordena su propia copia:

```typescript
// cart-api.ts
order.addLine({ sku, quantity, unitPriceCents: catalog.priceOf(sku) });
order.removeLine(skuToRemove);

// promotions.ts: now fails loudly if the order was already submitted
if (!order.submitted && order.totalCents >= 10_000) {
  order.addLine({ sku: "GIFT-TOTE", quantity: 1, unitPriceCents: 0 });
}

// fulfillment.ts
const pickList = order.lines.toSorted((a, b) => a.sku.localeCompare(b.sku));
```

El getter devuelve un arreglo nuevo tipado como `readonly LineItem[]`, así que errores como `order.lines.push(...)` fallan en tiempo de compilación, y quitar el tipo con un cast solo cambia una copia desechable. Los elementos `LineItem` son a su vez de solo lectura, lo que importa: proteger el arreglo no basta si los llamadores pueden cambiar `quantity` en un elemento dentro de él. Si tus elementos son objetos mutables, encapsúlalos también, o haz de cada uno un [Objeto inmutable](../objeto-inmutable/).

`Array.prototype.with` y `toSorted` son adiciones de ES2023 que devuelven arreglos nuevos en lugar de cambiar el original. Hacen conciso el estilo de copia en escritura dentro de la clase, y les dan a los clientes una forma obvia y sin mutación de ordenar.

## Cuándo usarlo

- **Cuando una clase devuelve una colección mutable desde un getter.** Casi siempre vale la pena corregirlo, aunque todavía ningún llamador lo use mal.
- **Cuando el dueño tiene reglas sobre sus elementos.** Los límites, la unicidad, el orden o «sin cambios después de una transición de estado» necesitan que cada cambio pase por el dueño.
- **Cuando el dueño mantiene estado derivado sobre la colección.** Los totales en caché, los índices o los contadores solo se mantienen correctos si el dueño ve cada cambio.
- **Cuando encuentras bugs de aliasing.** Una colección que cambia «sola» normalmente se está modificando a través de una referencia que tiene alguien más.
- **Cuando un setter guarda directamente la colección del llamador.** Entonces el llamador y el dueño comparten un arreglo, y cualquiera de los dos lo puede cambiar a espaldas del otro.

## Cuándo no usarlo

- **Cuando la colección ya es inmutable.** Si la clase construye la colección una vez a partir de una fuente congelada y nunca la cambia, quizá todo lo que necesitas sea un tipo `readonly`.
- **Cuando el objeto es un simple portador de datos.** Un [Objeto de transferencia de datos](../objeto-de-transferencia-de-datos/) o una respuesta de API con un campo de arreglo no tiene reglas que imponer; los métodos de agregar y quitar serían ceremonia.
- **Cuando copiar es demasiado caro de forma medible.** Un getter que copia un arreglo de 100,000 elementos en cada llamada, dentro de un bucle, puede perjudicar. Devuelve una vista `readonly` sin copiar, expón un iterador u ofrece consultas específicas para el camino caliente. Mide primero; la mayoría de las colecciones son pequeñas.
- **Cuando las únicas operaciones de la colección son lecturas.** Si nadie modifica nunca la colección después de construirla, el tipo de retorno de solo lectura por sí solo te da la protección sin métodos nuevos.
- **Cuando te tienta envolver cada operación de la colección.** Agregar `lineCount`, `firstLine` y `lineAt` al dueño duplica la interfaz del arreglo. Devuelve una vista de solo lectura y deja que los llamadores usen los métodos normales.

## Patrones relacionados

- [Encapsular registro](../encapsular-registro/): la refactorización compañera para los registros; aplícala primero al dueño, y luego encapsula sus colecciones.
- [Encapsular variable](../encapsular-variable/): el primer paso cuando la colección todavía no está detrás de un getter.
- [Datos mutables](../datos-mutables/): el olor que crean las colecciones expuestas.
- [Eliminar método de asignación](../eliminar-método-de-asignación/): quita el setter de la colección completa que deja a los llamadores meter una referencia compartida.
- [Objeto inmutable](../objeto-inmutable/): hace seguros de entregar sin copias los elementos, o toda la colección.
- [Iterador](../iterador/): una forma de dar acceso de recorrido sin exponer la estructura de la colección ni su contenido al cambio.
- [Clase de datos](../clase-de-datos/): las clases que exponen sus colecciones mediante getters y setters simples son una forma común de este olor.
- [Ocultar delegado](../ocultar-delegado/): un movimiento relacionado cuando los clientes pasan a través del dueño hasta los elementos de la colección para hacer un trabajo que debería hacer el dueño.

## Referencias y lecturas adicionales

- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, 2.ª edición, Addison-Wesley, 2018. El capítulo 7 cubre Encapsulate Collection, incluida la elección entre copias y proxies de solo lectura. <https://martinfowler.com/books/refactoring.html>
- Martin Fowler, «Encapsulate Collection», catálogo de Refactoring, refactoring.com. <https://refactoring.com/catalog/encapsulateCollection.html>
- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, 1.ª edición (con Kent Beck, John Brant, William Opdyke y Don Roberts), Addison-Wesley, 1999. La entrada original, con ejemplos en Java.
- Joshua Bloch, *Effective Java*, 3.ª edición, Addison-Wesley, 2018. Ítem 50, «Make defensive copies when needed».
- Eric Evans, *Domain-Driven Design: Tackling Complexity in the Heart of Software*, Addison-Wesley, 2003. Los agregados, cuyas raíces controlan todos los cambios a los objetos dentro de ellos.
- Manual de TypeScript, «Object Types», incluidos `ReadonlyArray` y las propiedades de solo lectura. <https://www.typescriptlang.org/docs/handbook/2/objects.html>
- MDN Web Docs, «Object.freeze()». <https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Object/freeze>
- MDN Web Docs, «Array.prototype.toSorted()». <https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Array/toSorted>
