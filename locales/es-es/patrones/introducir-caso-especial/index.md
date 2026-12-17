---
title: Introducir caso especial
slug: introducir-caso-especial
category: refactorings
kind: refactoring
summary: Reemplaza las verificaciones repetidas de un valor particular, como un cliente faltante o desconocido, con un objeto de caso especial que contesta las mismas preguntas con el comportamiento predeterminado acordado.
aliases:
  - Introducir objeto nulo
  - Introduce Special Case
  - Introduce Null Object
tags:
  - refactoring
  - conditionals
  - null-handling
  - polymorphism
related:
  - caso-especial
  - objeto-nulo
  - introducir-objeto-nulo
  - reemplazar-condicional-con-polimorfismo
  - código-duplicado
  - combinar-funciones-en-clase
  - switches-repetidos
  - principio-de-sustitución-de-liskov
---
# Introducir caso especial

## Resumen

Introducir caso especial encuentra código que verifica una y otra vez un valor en particular (normalmente `null`, `undefined` o un centinela como `"unknown"`) y después hace lo mismo como alternativa cada vez. Reemplaza ese valor con un objeto de caso especial que tiene la misma interfaz que la cosa real y que devuelve él mismo el comportamiento alternativo. Los llamadores dejan de verificar y simplemente llaman métodos. Martin Fowler le da este nombre en la segunda edición de *Refactoring*; en la primera edición era la más estrecha Introduce Null Object.

## Motivación

Imagina una tienda que deja que la gente pague como invitada. Los pedidos de invitados no tienen registro de cliente, así que `order.customer` es `null`. Cada pieza de código que toca a un cliente ahora empieza igual: el recibo imprime «Guest» si no hay cliente, el módulo de fidelización devuelve cero puntos, el módulo de descuentos se salta el descuento de miembro, el módulo de correo se salta el marketing. Cada una de esas verificaciones es pequeña y obvia. Juntas son [Código duplicado](../código-duplicado/) con una política escondida dentro. Si el negocio decide que los invitados deberían recibir un descuento de bienvenida, tienes que encontrar cada `if (customer === null)` y decidir a cuáles les importa.

Peor aún, cada llamador nuevo tiene que acordarse de la verificación. Olvídala una vez y obtienes `TypeError: Cannot read properties of null`, el error que Tony Hoare llamó su «error de mil millones de dólares» al recordar cuando inventó la [referencia nula](https://en.wikipedia.org/wiki/Null_pointer).

Un objeto de caso especial convierte la política repetida en datos. Creas un `GuestCustomer` que contesta `displayName` con «Guest», `loyaltyPoints` con 0 y `acceptsMarketing` con `false`. El pedido siempre tiene un cliente; a veces ese cliente es el invitado. El código al que no le importa la diferencia deja de verificar. El código al que sí le importa pregunta `customer.isGuest` de forma explícita, lo que se lee como una pregunta del dominio en lugar de una verificación de null.

Fowler describe el resultado como el patrón [Caso especial](../caso-especial/) de *Patterns of Enterprise Application Architecture*, y el patrón [Objeto nulo](../objeto-nulo/) (documentado por Bobby Woolf) es el ejemplo más conocido: un caso especial para «nada» cuyos métodos no hacen nada. Introducir caso especial es la refactorización que te lleva ahí desde el código existente. Las páginas de los patrones explican el diseño; esta página explica los pasos.

## Mecánica

La mecánica de Fowler funciona con clases, objetos literales y registros transformados. El sujeto es el tipo cuyo valor especial estás reemplazando (aquí, `Customer`).

1. **Añade al sujeto una propiedad de verificación del caso especial** que devuelva `false`. Por ejemplo, `get isGuest() { return false; }`.
2. **Crea una clase u objeto de caso especial** con solo esa propiedad, que devuelva `true`.
3. **Aplica [Extraer función](../extraer-función/) al código de comparación.** Reemplaza cada `customer === null` (o `customer.id === "guest"`) con una llamada a una sola función, como `isGuest(customer)`. Ahora el conocimiento de qué aspecto tiene lo «especial» está en un solo lugar.
4. **Introduce el objeto de caso especial en el código.** Dondequiera que se crea o se devuelve el valor especial (una búsqueda en un repositorio, un parser, un parámetro predeterminado), devuelve en su lugar el objeto de caso especial.
5. **Cambia el cuerpo de la función de comparación** para que use la propiedad: `return customer.isGuest;`.
6. **Prueba.**
7. **Mueve el comportamiento alternativo común al caso especial.** Por cada cliente cuya rama de caso especial hace lo mismo que las demás, dale al objeto de caso especial un método o una propiedad que devuelva esa respuesta, y borra la rama. [Combinar funciones en clase](../combinar-funciones-en-clase/) o [Combinar funciones en transformación](../combinar-funciones-en-transformación/) ayudan cuando la lógica alternativa está dispersa.
8. **Integra la función de comparación** con [Integrar función](../integrar-función/) dondequiera que los llamadores todavía necesiten distinguir el caso especial, para que lean `customer.isGuest` directamente.

Los clientes cuya alternativa difiere de la común conservan una verificación explícita. Está bien: el caso especial cubre la respuesta común, y las excepciones siguen visibles.

## Ejemplo

**Antes.** Un servicio de pedidos en una tienda que admite el pago como invitado. Cuatro módulos verifican si falta el cliente.

```typescript
interface CustomerRecord {
  id: string;
  name: string;
  email: string;
  loyaltyPoints: number;
  marketingOptIn: boolean;
}

interface Order {
  id: string;
  totalCents: number;
  customer: CustomerRecord | null;
}

export function receiptGreeting(order: Order): string {
  const name = order.customer === null ? "Guest" : order.customer.name;
  return `Thanks for your order, ${name}!`;
}

export function pointsEarned(order: Order): number {
  if (order.customer === null) return 0;
  return Math.floor(order.totalCents / 100);
}

export function memberDiscountCents(order: Order): number {
  if (order.customer === null) return 0;
  return order.customer.loyaltyPoints >= 1_000 ? Math.round(order.totalCents * 0.05) : 0;
}

export function marketingRecipients(orders: Order[]): string[] {
  return orders
    .filter((o) => o.customer !== null && o.customer.marketingOptIn)
    .map((o) => o.customer!.email);
}
```

La aserción de no nulo `o.customer!` en la última función es una pista de que la verificación de null y el uso se separaron.

**Después.** Una pequeña clase `Customer` y un caso especial `GuestCustomer` comparten una interfaz.

```typescript
class Customer {
  constructor(private readonly record: CustomerRecord) {}

  get isGuest(): boolean {
    return false;
  }
  get name(): string {
    return this.record.name;
  }
  get email(): string | undefined {
    return this.record.email;
  }
  get loyaltyPoints(): number {
    return this.record.loyaltyPoints;
  }
  get acceptsMarketing(): boolean {
    return this.record.marketingOptIn;
  }
  pointsFor(totalCents: number): number {
    return Math.floor(totalCents / 100);
  }
}

class GuestCustomer extends Customer {
  constructor() {
    super({ id: "guest", name: "Guest", email: "", loyaltyPoints: 0, marketingOptIn: false });
  }
  override get isGuest(): boolean {
    return true;
  }
  override get email(): undefined {
    return undefined;
  }
  override pointsFor(): number {
    return 0;
  }
}

const GUEST: Customer = new GuestCustomer();
Object.freeze(GUEST);

interface Order {
  id: string;
  totalCents: number;
  customer: Customer;
}

export function toOrder(row: { id: string; totalCents: number; customer: CustomerRecord | null }): Order {
  return {
    id: row.id,
    totalCents: row.totalCents,
    customer: row.customer === null ? GUEST : new Customer(row.customer),
  };
}
```

`toOrder` es el único lugar que todavía sabe que los invitados antes eran `null`. Los clientes pierden sus ramas:

```typescript
export function receiptGreeting(order: Order): string {
  return `Thanks for your order, ${order.customer.name}!`;
}

export function pointsEarned(order: Order): number {
  return order.customer.pointsFor(order.totalCents);
}

export function memberDiscountCents(order: Order): number {
  return order.customer.loyaltyPoints >= 1_000 ? Math.round(order.totalCents * 0.05) : 0;
}

export function marketingRecipients(orders: Order[]): string[] {
  return orders
    .filter((o) => o.customer.acceptsMarketing)
    .flatMap((o) => (o.customer.email ? [o.customer.email] : []));
}

const order = toOrder({ id: "ORD-77", totalCents: 4_250, customer: null });
console.log(receiptGreeting(order)); // Thanks for your order, Guest!
console.log(pointsEarned(order)); // 0
```

`memberDiscountCents` no necesitó ninguna gestión especial: un invitado tiene cero puntos de fidelización, así que la regla general ya da la respuesta correcta. Eso pasa a menudo en cuanto el caso especial carga valores razonables, y es la señal más fuerte de que la refactorización valió la pena.

### Variaciones

- **Objeto literal.** Si el caso especial nunca cambia y no necesita métodos con lógica, basta un literal congelado que cumpla una interfaz: `const GUEST: CustomerView = Object.freeze({ isGuest: true, name: "Guest", ... })`. Congelarlo importa: un caso especial compartido que un llamador muta corrompe a todos los demás llamadores.
- **Transformación.** Cuando los datos son un registro simple de una API o de una base de datos, enriquécelo en un paso de transformación en la frontera (la variante de Fowler con «Combine Functions into Transform») para que el código posterior siempre vea un registro completo.
- **Más allá de null.** El valor especial puede ser cualquier caso acordado: un cliente «desconocido», un almacén «sin asignar», un logger «que no hace nada», una cuota «ilimitada». La refactorización es la misma.

## Cuándo usarlo

- **Cuando muchos llamadores verifican el mismo valor especial y después hacen lo mismo.** Esa alternativa repetida es una política, y pertenece a un solo objeto.
- **Cuando olvidar la verificación causa caídas.** Reemplazar `null` con un objeto hace imposible desreferenciar por accidente el caso faltante.
- **Cuando los valores alternativos de verdad son razonables.** Un invitado de verdad tiene cero puntos y ningún consentimiento de marketing, así que las respuestas predeterminadas son correctas, no solo convenientes.
- **Cuando cargas datos en una frontera clara.** Un repositorio, un parser o un mapeador es un lugar único natural para sustituir el caso especial.
- **Cuando el caso especial es un concepto real del dominio.** «Invitado», «sin asignar» o «cliente sin cita» merecen un nombre en el código.

## Cuándo no usarlo

- **Cuando todos los llamadores reaccionan distinto.** Si cada cliente hace algo distinto ante un valor faltante, el caso especial no tiene ningún comportamiento común que guardar, y solo mueves las verificaciones.
- **Cuando la ausencia tiene que notarse.** Un método de pago faltante debería detener el pago, no actuar en silencio como uno vacío. Esconder un error real detrás de valores predeterminados plausibles es el fallo clásico del objeto nulo. Mejor falla ruidosamente; ver [Falla rápido](../falla-rápido/).
- **Cuando el sistema de tipos ya lo gestiona bien.** En TypeScript estricto, `Customer | undefined` con encadenamiento opcional (`customer?.name ?? "Guest"`) es claro y lo verifica el compilador. Si hay dos o tres verificaciones de ese tipo, eso suele bastar.
- **Cuando el caso especial violaría el contrato del sujeto.** Si `GuestCustomer.email` tiene que devolver una cadena pero un invitado no tiene ninguna, devolver `""` les miente a los llamadores. Haz honesto el tipo, como hace el ejemplo con `string | undefined`, o conserva la verificación explícita. Ver el [Principio de sustitución de Liskov](../principio-de-sustitución-de-liskov/).
- **Cuando los datos se serializan.** Un objeto de caso especial escrito de vuelta en una base de datos o en una API como si fuera un cliente real puede crear registros fantasma. Conviértelo de vuelta a `null` en la frontera de salida.

## Refactorización inversa

Fowler no nombra una inversa. Para deshacer el cambio, integra el comportamiento del caso especial de vuelta en cada cliente como verificaciones explícitas y vuelve a devolver `null` desde la frontera. Hazlo cuando el caso especial acumuló tantas sobrescrituras que ya no se parece al sujeto, o cuando la ausencia tiene que ser visible para el verificador de tipos.

## Patrones relacionados

- [Caso especial](../caso-especial/): el patrón de diseño que produce esta refactorización, de *Patterns of Enterprise Application Architecture* de Fowler.
- [Objeto nulo](../objeto-nulo/): el caso especial más común, un objeto que no hace nada, documentado por Bobby Woolf.
- [Introducir objeto nulo](../introducir-objeto-nulo/): el nombre más estrecho de la primera edición, que también usa Joshua Kerievsky en *Refactoring to Patterns*. Solo trata con `null`; Introducir caso especial lo generaliza a cualquier valor acordado.
- [Reemplazar condicional con polimorfismo](../reemplazar-condicional-con-polimorfismo/): el movimiento general; Introducir caso especial lo aplica a un solo valor.
- [Código duplicado](../código-duplicado/): las verificaciones de null repetidas son una forma de él.
- [Combinar funciones en clase](../combinar-funciones-en-clase/): ayuda a reunir el comportamiento alternativo en el caso especial.
- [Principio de sustitución de Liskov](../principio-de-sustitución-de-liskov/): el caso especial tiene que respetar el contrato del sujeto.

## Referencias y lecturas adicionales

- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, 2.ª edición, Addison-Wesley, 2018. El capítulo 10, «Simplifying Conditional Logic», presenta Introduce Special Case con variantes de clase, literal y transformación. <https://martinfowler.com/books/refactoring.html>
- Martin Fowler, «Introduce Special Case», catálogo de Refactoring, refactoring.com. <https://refactoring.com/catalog/introduceSpecialCase.html>
- Martin Fowler, *Patterns of Enterprise Application Architecture*, Addison-Wesley, 2002. El patrón Special Case. <https://martinfowler.com/eaaCatalog/specialCase.html>
- Bobby Woolf, «Null Object», en Robert C. Martin, Dirk Riehle y Frank Buschmann (editores), *Pattern Languages of Program Design 3*, Addison-Wesley, 1998.
- Joshua Kerievsky, *Refactoring to Patterns*, Addison-Wesley, 2004. La refactorización Introduce Null Object.
- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, 1.ª edición, Addison-Wesley, 1999. La entrada original de Introduce Null Object.
- Tony Hoare, «Null References: The Billion Dollar Mistake», charla en QCon London, 2009.
- Wikipedia, «Null object pattern». <https://en.wikipedia.org/wiki/Null_object_pattern>
