---
title: Cambiar referencia a valor
slug: cambiar-referencia-a-valor
category: refactorings
kind: refactoring
summary: Convierte un objeto pequeño y mutable que se comparte por referencia en un valor inmutable que se compara por su contenido y se reemplaza, nunca se actualiza en su lugar.
aliases:
  - Change Reference to Value
tags:
  - refactoring
  - value-object
  - immutability
  - data
related:
  - cambiar-valor-a-referencia
  - objeto-de-valor
  - objeto-inmutable
  - eliminar-método-de-asignación
  - reemplazar-primitivo-con-objeto
  - datos-mutables
  - estado-mutable-compartido
  - entidad
---
# Cambiar referencia a valor

## Resumen

Cambiar referencia a valor toma un objeto que está anidado dentro de otro objeto y que se actualiza en su lugar, y lo convierte en un [objeto de valor](https://en.wikipedia.org/wiki/Value_object): inmutable, comparado por su contenido y reemplazado por completo cada vez que necesita cambiar. En lugar de llamar a `order.address.setStreet(...)`, le das al pedido una dirección nueva. Los bugs de aliasing, donde cambiar el objeto a través de una referencia lo cambia en silencio para cada otro poseedor, pasan a ser imposibles. Aparece en *Refactoring* de Martin Fowler en el capítulo sobre organizar datos, y su inversa es [Cambiar valor a referencia](../cambiar-valor-a-referencia/).

## Motivación

Cuando un objeto guarda otro, el objeto interno se puede tratar de una de dos formas. Puede ser una referencia: una cosa con identidad propia que actualizas, y cuyas actualizaciones ve todo el que la guarda. O puede ser un valor: un dato, como un número o una fecha, que nunca actualizas sino que reemplazas. Las dos son legítimas, y la elección es sobre el significado. La pregunta que contesta esta refactorización es: cuando el objeto interno en realidad son datos, ¿por qué se comporta como una cosa compartida y mutable?

El problema con los objetos internos mutables es el [aliasing](https://en.wikipedia.org/wiki/Aliasing_(computing)). Dos variables apuntan al mismo objeto, una de ellas lo cambia, y la otra se lleva una sorpresa. Fowler lo llama el bug de aliasing. La forma clásica en el código de negocio: un pedido copia la dirección de envío del cliente cuando se coloca, pero «copia» en realidad significa «guarda una referencia a». Meses después el cliente se traslada y actualiza su dirección, y cada pedido, factura y hoja de embalaje históricos ahora afirman que se enviaron al lugar nuevo. Nada se cayó. Los registros simplemente están mal.

Los valores resuelven esto haciendo explícito el cambio. Si una dirección no se puede modificar, quien guarda una sabe que se va a quedar como está, y la única forma de «cambiar» la dirección del cliente es darle al cliente un objeto de dirección distinto. El pedido conserva el antiguo. También puedes pasar valores libremente, ponerlos en conjuntos, usarlos como claves de caché y compartirlos entre hilos o workers sin bloqueos, porque nada los puede mutar.

Señales típicas:

- Un objeto pequeño con setters (una dirección, una cantidad de dinero, un rango de fechas, un número de teléfono, una coordenada) que guardan varios otros objetos.
- Copias defensivas por todas partes: `{ ...address }` o `structuredClone(range)` antes de guardarlo o devolverlo, porque alguien se quemó una vez.
- Comparaciones de igualdad escritas campo por campo en las llamadas, porque `===` compara identidad y eso no es lo que nadie quería decir.
- Bugs donde cambiar datos en un lugar los cambia inesperadamente en otro.
- [Obsesión por los primitivos](../obsesión-por-los-primitivos/) que se acaba de corregir con [Reemplazar primitivo con objeto](../reemplazar-primitivo-con-objeto/), donde la clase nueva salió mutable por defecto.

## Mecánica

1. **Verifica que la clase candidata sea inmutable o pueda hacerse inmutable.** No debe tener una identidad que le importe al dominio. Si dos instancias con los mismos campos deberían tratarse como cosas distintas (dos clientes que se llaman Ana Silva), es una [Entidad](../entidad/), no un valor, y esta refactorización no le corresponde.
2. **Por cada setter, aplica [Eliminar método de asignación](../eliminar-método-de-asignación/).** Los llamadores que usaban el setter ahora construyen una instancia nueva con el campo cambiado y se la asignan al poseedor. Un método de conveniencia como `withStreet(street)` que devuelve una copia modificada mantiene cortas esas llamadas.
3. **Haz los campos `readonly`.** En TypeScript, el compilador entonces rechaza cualquier asignación restante. Para mayor seguridad, aplica `Object.freeze` a la instancia en el constructor para que los llamadores de JavaScript tampoco puedan mutarla.
4. **Proporciona igualdad basada en valores.** TypeScript y JavaScript no tienen sobrecarga de operadores, así que `===` seguirá comparando referencias. Añade un método `equals(other)` que compare campos, y un `key` o `toString` estable si las instancias se tienen que usar como claves de `Map` o miembros de conjuntos.
5. **Ejecuta las pruebas.** Busca los lugares que dependían de la mutación compartida: código que cambiaba el objeto interno y esperaba que el objeto externo viera el cambio sin reasignación. Esos lugares ahora tienen que asignarle el valor nuevo al poseedor.
6. **Quita las copias defensivas** que ya no hacen falta, y haz commit.

La validación pertenece al constructor. Un valor que solo se puede crear válido, y que nunca puede cambiar después, se mantiene válido toda su vida, lo que es un [invariante de clase](https://en.wikipedia.org/wiki/Class_invariant) fuerte a cambio de muy poco código.

## Ejemplo

Una tienda en línea guarda la dirección de envío predeterminada de un cliente, y cada pedido registra a dónde se envió. La clase de dirección tiene setters públicos.

```typescript
export class Address {
  constructor(
    public street: string,
    public city: string,
    public postalCode: string,
    public country: string,
  ) {}

  setStreet(street: string): void {
    this.street = street;
  }

  setPostalCode(postalCode: string): void {
    this.postalCode = postalCode;
  }
}

export class Customer {
  constructor(readonly id: string, public defaultAddress: Address) {}
}

export class Order {
  constructor(
    readonly id: string,
    readonly customerId: string,
    readonly shipTo: Address,
  ) {}
}

export function placeOrder(customer: Customer, orderId: string): Order {
  return new Order(orderId, customer.id, customer.defaultAddress);
}

// Usage
const customer = new Customer("C-17", new Address("12 Elm St", "Springfield", "62701", "US"));
const firstOrder = placeOrder(customer, "ORD-1001");

// The customer moves.
customer.defaultAddress.setStreet("400 Oak Ave");
customer.defaultAddress.setPostalCode("62704");

console.log(firstOrder.shipTo.street); // "400 Oak Ave": the past order changed
```

El `readonly` en `Order.shipTo` es engañoso. Impide que alguien apunte el pedido a otra dirección, pero no hace nada para impedir que la dirección misma cambie. El pedido y el cliente comparten un solo objeto mutable.

**Pasos 1 a 3: quita los setters y congela los campos.** En este dominio una dirección no tiene identidad propia: dos direcciones con la misma calle, ciudad, código postal y país son la misma dirección. Así que puede ser un valor. Reemplaza los setters con métodos «with» que devuelven una instancia nueva.

```typescript
export class Address {
  constructor(
    readonly street: string,
    readonly city: string,
    readonly postalCode: string,
    readonly country: string,
  ) {
    if (!/^[A-Z]{2}$/.test(country)) {
      throw new RangeError(`Country must be an ISO 3166 alpha-2 code, got "${country}"`);
    }
    Object.freeze(this);
  }

  withStreet(street: string): Address {
    return new Address(street, this.city, this.postalCode, this.country);
  }

  withPostalCode(postalCode: string): Address {
    return new Address(this.street, this.city, postalCode, this.country);
  }

  // Step 4: equality by content.
  equals(other: Address): boolean {
    return (
      this.street === other.street &&
      this.city === other.city &&
      this.postalCode === other.postalCode &&
      this.country === other.country
    );
  }

  get key(): string {
    return [this.country, this.postalCode, this.city, this.street].join("|");
  }
}
```

**Paso 5: corrige los llamadores que dependían de la mutación.** El compilador ahora rechaza `customer.defaultAddress.setStreet(...)`. La dirección del cliente se tiene que reemplazar, que es lo que en realidad es un cambio de domicilio.

```typescript
export class Customer {
  constructor(readonly id: string, private address: Address) {}

  get defaultAddress(): Address {
    return this.address;
  }

  moveTo(newAddress: Address): void {
    this.address = newAddress;
  }
}

// Usage
const customer = new Customer("C-17", new Address("12 Elm St", "Springfield", "62701", "US"));
const firstOrder = placeOrder(customer, "ORD-1001");

customer.moveTo(customer.defaultAddress.withStreet("400 Oak Ave").withPostalCode("62704"));

console.log(firstOrder.shipTo.street); // "12 Elm St": history is preserved
console.log(customer.defaultAddress.street); // "400 Oak Ave"

// Equality by content, usable for deduplication.
const sameAsBefore = new Address("12 Elm St", "Springfield", "62701", "US");
console.log(sameAsBefore.equals(firstOrder.shipTo)); // true
console.log(sameAsBefore === firstOrder.shipTo); // false: different instances

const uniqueDestinations = new Map<string, Address>();
for (const address of [firstOrder.shipTo, sameAsBefore, customer.defaultAddress]) {
  uniqueDestinations.set(address.key, address);
}
console.log(uniqueDestinations.size); // 2
```

Fíjate en que `Customer` sigue siendo mutable, y así debe ser. Un cliente es una entidad: tiene una identidad (`C-17`) que persiste mientras sus atributos cambian. La refactorización se aplicó a la dirección, no a todo. Ese es el resultado habitual en el [diseño guiado por el dominio](https://en.wikipedia.org/wiki/Domain-driven_design): entidades con identidad y ciclo de vida, que guardan valores que se reemplazan por completo.

Fíjate también en lo que no tuviste que escribir: una copia defensiva en `placeOrder`. Como un `Address` no puede cambiar, compartirlo entre el cliente y el pedido es completamente seguro. La inmutabilidad hace que compartir sea barato en lugar de peligroso.

## Cuándo usarlo

- **Cuando un objeto pequeño se comparte y sus cambios sorprenden.** Si alguien alguna vez tuvo que preguntar «¿quién cambió esta dirección?», hazla un valor.
- **Cuando el objeto representa una medida, una cantidad o una descripción** en lugar de una cosa: dinero, fechas y rangos de fechas, direcciones, coordenadas, unidades, colores, números de versión.
- **Cuando comparas instancias por su contenido.** Las comparaciones campo por campo en las llamadas son señal de que la clase quiere un método `equals` y semántica de valor.
- **Cuando necesitas usar instancias como claves o miembros de conjuntos,** o guardar resultados en caché por ellas. Las claves mutables corrompen los mapas cuando cambian.
- **Cuando el objeto se pasa entre tareas asíncronas, workers o módulos** y quieres descartar la modificación concurrente sin bloqueos. Ver [Estado mutable compartido](../estado-mutable-compartido/).
- **Cuando quieres registrar la historia.** Los pedidos, las facturas y los registros de auditoría deberían capturar los valores como eran, no enlaces vivos a datos que siguen cambiando.

## Cuándo no usarlo

- **Cuando el objeto tiene una identidad que importa.** Si una actualización debería verla todo el que guarda el objeto, porque es la misma cosa del mundo real, déjalo como referencia. Un cliente, una cuenta o un producto en un catálogo es una entidad. Usa [Cambiar valor a referencia](../cambiar-valor-a-referencia/) para ir en esa dirección.
- **Cuando el objeto es grande y cambia a menudo de formas pequeñas.** Reemplazar un objeto grande por cada edición diminuta genera mucha reserva de memoria y puede ser lento. Las estructuras de datos persistentes con compartición estructural ayudan, pero a veces un objeto mutable bien encapsulado es más simple.
- **Cuando un mapeador objeto-relacional o un framework exige objetos mutables con identidad rastreada.** Algunas bibliotecas de persistencia mapean cada clase como una entidad con setters. Revisa si la tuya admite tipos incrustados o de valor (ver [Valor incrustado](../valor-incrustado/)) antes de pelearte con ella.
- **Cuando el código crítico para el rendimiento reutiliza un buffer a propósito,** como un bucle de juego que actualiza un vector en su lugar para evitar pausas de recolección de basura. Ese es un compromiso deliberado. Mantenlo local y documentado.

## Refactorización inversa

[Cambiar valor a referencia](../cambiar-valor-a-referencia/) es la inversa. Úsala cuando descubras que las copias de lo que tratabas como un valor en realidad representan una sola cosa compartida, y actualizar una copia debería actualizarlas todas.

## Patrones relacionados

- [Cambiar valor a referencia](../cambiar-valor-a-referencia/): la inversa, para cuando lo que necesitas es una identidad compartida.
- [Objeto de valor](../objeto-de-valor/): el patrón de diseño que produce esta refactorización.
- [Objeto inmutable](../objeto-inmutable/): la técnica más amplia de objetos cuyo estado no puede cambiar después de construirse.
- [Eliminar método de asignación](../eliminar-método-de-asignación/): el principal paso mecánico, aplicado a cada setter.
- [Reemplazar primitivo con objeto](../reemplazar-primitivo-con-objeto/): a menudo crea la clase que después conviertes en un valor.
- [Datos mutables](../datos-mutables/): el olor de código que la semántica de valor reduce.
- [Estado mutable compartido](../estado-mutable-compartido/): el antipatrón detrás de los bugs de aliasing a escala de sistema.
- [Entidad](../entidad/): el concepto contraparte; objetos definidos por su identidad en lugar de por sus atributos.

## Referencias y lecturas adicionales

- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, 2.ª edición, Addison-Wesley, 2018. El capítulo 9, «Organizing Data», cubre Change Reference to Value y su inversa. <https://martinfowler.com/books/refactoring.html>
- Martin Fowler, «Change Reference to Value», catálogo de Refactoring, refactoring.com. <https://refactoring.com/catalog/changeReferenceToValue.html>
- Martin Fowler, «ValueObject», bliki de martinfowler.com. <https://martinfowler.com/bliki/ValueObject.html>
- Martin Fowler, «AliasingBug», bliki de martinfowler.com. <https://martinfowler.com/bliki/AliasingBug.html>
- Martin Fowler, *Patterns of Enterprise Application Architecture*, Addison-Wesley, 2002. El patrón Value Object. <https://martinfowler.com/eaaCatalog/valueObject.html>
- Eric Evans, *Domain-Driven Design: Tackling Complexity in the Heart of Software*, Addison-Wesley, 2003. El capítulo 5 distingue las entidades de los objetos de valor. <https://www.domainlanguage.com/ddd/>
- Joshua Bloch, *Effective Java*, 3.ª edición, Addison-Wesley, 2018. Ítem 17, «Minimize mutability».
- Wikipedia, «Value object». <https://en.wikipedia.org/wiki/Value_object>
- Wikipedia, «Immutable object». <https://en.wikipedia.org/wiki/Immutable_object>
