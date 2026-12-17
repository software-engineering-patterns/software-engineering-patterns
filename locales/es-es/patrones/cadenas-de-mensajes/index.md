---
title: Cadenas de mensajes
slug: cadenas-de-mensajes
category: code-smells
kind: code-smell
summary: Código que pasa por una serie de objetos (a.b().c().d()) para obtener lo que necesita, y se ata a la forma de cada objeto del camino.
aliases:
  - Choque de trenes
  - Message Chains
  - Train Wreck
tags:
  - refactoring
  - coupling
  - object-oriented-design
  - encapsulation
related:
  - ley-de-deméter
  - ocultar-delegado
  - intermediario-innecesario
  - envidia-de-funcionalidad
  - ordena-no-preguntes
  - mover-función
  - interfaz-fluida
  - tráfico-de-información-privilegiada
---
# Cadenas de mensajes

## Resumen

Una cadena de mensajes aparece cuando un cliente le pide a un objeto otro objeto, le pide a ese un tercero, y así sucesivamente, antes de hacer por fin algo útil: `invoice.customer.account.billingProfile.address.countryCode`. El cliente ahora depende de cada eslabón de la ruta de navegación, así que cualquier cambio en cómo se relacionan esos objetos lo rompe. Martin Fowler y Kent Beck le pusieron nombre al olor en *Refactoring*; Robert C. Martin llama a la misma forma un «choque de trenes». La corrección es dejar de navegar y, en cambio, pedirle a un objeto cercano lo que necesitas, normalmente acercando el comportamiento a los datos.

## También conocido como

Choque de trenes (Train Wreck), por cómo una cadena larga de llamadas unidas por puntos parece una fila de vagones de ferrocarril enganchados.

## Síntomas

- Expresiones con tres o más pasos de navegación a través de distintos tipos de objetos: `order.getCustomer().getAccount().getManager().getEmail()`.
- La misma ruta larga repetida en varios lugares, a menudo con pequeñas variaciones.
- Variables temporales que existen solo para guardar un eslabón intermedio (`const account = customer.account; const profile = account.billingProfile;`).
- Cadenas de [encadenamiento opcional](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Operators/Optional_chaining) (`a?.b?.c?.d`) donde nadie puede explicar qué eslabones de verdad pueden faltar.
- Preparaciones de pruebas que construyen todo un grafo de objetos solo para que el código bajo prueba pueda caminar hasta un valor al final.
- Un cambio pequeño en la estructura interna de una clase produce errores de compilación en módulos lejanos.

## Por qué perjudica

**Acopla al cliente con toda la ruta.** El cliente depende de que `Invoice` tenga un `customer`, de que `Customer` tenga un `account`, de que `Account` tenga un `billingProfile`, y así sucesivamente. Son varias relaciones de [acoplamiento](https://en.wikipedia.org/wiki/Coupling_(computer_programming)) donde bastaría una. Cuando el negocio decide que los perfiles de facturación le pertenecen al cliente en lugar de a la cuenta, cada cadena tiene que cambiar. Este es el problema que atiende la [Ley de Deméter](../ley-de-deméter/): un método debería hablar con sus colaboradores inmediatos, no con extraños a los que llegó a través de ellos.

**Pone el comportamiento en el lugar equivocado.** Una cadena suele terminar con una decisión sobre los datos del objeto final: si el cliente está registrado para el IVA, qué tasa de impuesto aplica, qué etiqueta va en el sobre. Esa lógica pertenece a los datos. Dejarla en el cliente es una forma de [Envidia de funcionalidad](../envidia-de-funcionalidad/), y copiar la cadena en un segundo cliente duplica la lógica.

**Encarece las pruebas.** Para probar una función que recorre cuatro eslabones, construyes o simulas cuatro objetos. Los mocks que devuelven mocks son una señal fuerte de que el diseño le está preguntando a los objetos equivocados.

**Esparce la gestión de nulos.** Cada eslabón podría estar ausente. O cada cliente verifica cada paso, o la cadena revienta en un punto inesperado. El encadenamiento opcional hace más silencioso el fallo, pero convierte una pregunta estructural en valores `undefined` silenciosos.

## Causas

- **Diseño de objetos centrado en los datos.** Las clases exponen sus campos y sus colaboradores, y el comportamiento vive en servicios que sacan los datos. Los objetos se convierten en un grafo que recorrer en lugar de colaboradores a quienes preguntar, a menudo junto con un [Modelo de dominio anémico](../modelo-de-dominio-anémico/).
- **Comodidad bajo presión de tiempo.** El valor se puede alcanzar, y escribir una cadena es más rápido que encontrar el hogar correcto para la lógica.
- **Navegación del mapeo objeto-relacional (ORM).** Los grafos de entidades que carga un ORM hacen que la navegación profunda parezca natural, y la carga diferida esconde que cada punto podría ser una consulta a la base de datos.
- **Crecimiento orgánico.** Cada eslabón se añadió con sensatez en su momento; nadie notó que la ruta se alargaba.

## Ejemplo

Un módulo de facturación calcula el impuesto sobre el valor añadido (IVA) e imprime un encabezado de envío postal. Las dos funciones recorren la misma ruta a través de cuatro objetos.

```typescript
class Address {
  constructor(
    readonly street: string,
    readonly city: string,
    readonly countryCode: string,
  ) {}
}

class BillingProfile {
  constructor(
    readonly address: Address,
    readonly vatId: string | null,
  ) {}
}

class Account {
  constructor(
    readonly id: string,
    readonly billingProfile: BillingProfile,
  ) {}
}

class Customer {
  constructor(
    readonly name: string,
    readonly account: Account,
  ) {}
}

class Invoice {
  constructor(
    readonly number: string,
    readonly customer: Customer,
    readonly subtotalCents: number,
  ) {}
}

const VAT_RATES = new Map<string, number>([
  ["DE", 0.19],
  ["FR", 0.2],
  ["NL", 0.21],
]);

function vatCents(invoice: Invoice, sellerCountry: string): number {
  const country = invoice.customer.account.billingProfile.address.countryCode;
  const registered = invoice.customer.account.billingProfile.vatId !== null;
  const reverseCharge = registered && country !== sellerCountry;
  const rate = reverseCharge ? 0 : (VAT_RATES.get(country) ?? 0);
  return Math.round(invoice.subtotalCents * rate);
}

function mailingHeader(invoice: Invoice): string {
  const address = invoice.customer.account.billingProfile.address;
  return [invoice.customer.name, address.street, `${address.city}, ${address.countryCode}`].join("\n");
}
```

Las dos funciones saben que un cliente tiene una cuenta y que la cuenta tiene un perfil de facturación. A ninguna le importan las cuentas. Y la regla fiscal (a los clientes empresariales en el extranjero se les aplica la inversión del sujeto pasivo) vive en una función libre, lejos de los datos que lee.

El consejo de Fowler para este olor es ver para qué se usa el final de la cadena, y después usar [Extraer función](../extraer-función/) en ese código y [Mover función](../mover-función/) para empujarlo cadena abajo. Donde un cliente todavía necesita cruzar un eslabón, [Ocultar delegado](../ocultar-delegado/) quita el paso que no debería conocer.

```typescript
class BillingProfile {
  constructor(
    private readonly address: Address,
    private readonly vatId: string | null,
  ) {}

  vatRate(sellerCountry: string): number {
    const reverseCharge = this.vatId !== null && this.address.countryCode !== sellerCountry;
    return reverseCharge ? 0 : (VAT_RATES.get(this.address.countryCode) ?? 0);
  }

  mailingLines(): string[] {
    return [this.address.street, `${this.address.city}, ${this.address.countryCode}`];
  }
}

class Account {
  constructor(
    readonly id: string,
    readonly billingProfile: BillingProfile,
  ) {}
}

class Customer {
  constructor(
    readonly name: string,
    private readonly account: Account,
  ) {}

  // Hide Delegate: callers no longer need to know accounts exist.
  get billingProfile(): BillingProfile {
    return this.account.billingProfile;
  }
}

class Invoice {
  constructor(
    readonly number: string,
    private readonly customer: Customer,
    readonly subtotalCents: number,
  ) {}

  vatCents(sellerCountry: string): number {
    return Math.round(this.subtotalCents * this.customer.billingProfile.vatRate(sellerCountry));
  }

  mailingHeader(): string {
    return [this.customer.name, ...this.customer.billingProfile.mailingLines()].join("\n");
  }
}

// Usage
const customer = new Customer(
  "Brightwater GmbH",
  new Account("acc-381", new BillingProfile(new Address("Hafenstrasse 12", "Hamburg", "DE"), "DE811907980")),
);
const invoice = new Invoice("INV-2026-0412", customer, 125_000);

console.log(invoice.mailingHeader());
console.log(`VAT: ${invoice.vatCents("NL") / 100}`); // reverse-charged: 0
```

La regla fiscal ahora está junto a los datos que lee, `Account` es invisible para el código de facturación, y si después los perfiles de facturación se trasladan de las cuentas a los clientes, solo cambia `Customer.billingProfile`. Fíjate en que `Invoice` todavía escribe `this.customer.billingProfile.vatRate(...)`. Eso está bien: cada paso va a un colaborador directo y hace una pregunta con significado de negocio. Contar puntos es una heurística, no la regla.

## Refactorizaciones que ayudan

- [Ocultar delegado](../ocultar-delegado/): añade un método en el primer objeto de la cadena para que los clientes no necesiten conocer el siguiente.
- [Extraer función](../extraer-función/) y después [Mover función](../mover-función/): extrae lo que el cliente hace con el final de la cadena y muévelo al objeto dueño de los datos. Esto suele ser mejor que ocultar cada delegado, porque mueve comportamiento en lugar de añadir métodos de reenvío.
- [Mover campo](../mover-campo/): cuando una cadena existe porque los datos viven en el objeto equivocado, mueve los datos.
- [Reemplazar consulta con parámetro](../reemplazar-consulta-con-parámetro/): cuando una función navega desde un objeto solo para llegar a un valor, pasa ese valor en su lugar.

## Cuándo usarlo

Tolerar una cadena es razonable cuando:

- La cadena es una [Interfaz fluida](../interfaz-fluida/) o un builder que devuelve el mismo objeto (o el mismo tipo de objeto) en cada paso: `query.where(...).orderBy(...).limit(10)`. Eso no es navegar a través de extraños.
- Es un pipeline de colecciones sobre valores (`orders.filter(...).map(...)`). Cada paso devuelve un valor nuevo de un tipo conocido y estable, así que no hay una estructura escondida de la cual depender.
- Estás navegando datos simples en una frontera, como una respuesta JSON analizada o un objeto de configuración cuya forma define un esquema externo que no controlas. Mapéalo una vez a tus propios tipos cerca del borde.
- La ruta es parte de un modelo de dominio publicado y estable que todo el equipo trata como un contrato, y la cadena aparece una sola vez.
- Es código de pruebas que hace aserciones sobre un resultado profundamente anidado, donde la claridad le gana a la indirección.

## Cuándo no usarlo

Corrige la cadena en lugar de tolerarla cuando:

- La misma ruta aparece en varios clientes, o un cambio a una clase intermedia ya causó ediciones en cascada.
- El cliente toma una decisión de negocio usando los datos del final de la cadena; esa decisión pertenece a los datos.
- Las pruebas necesitan mocks que devuelven mocks para ejercitar el código.
- Pueden faltar eslabones, y cada cliente gestiona la ausencia de forma distinta.
- Corregirla ocultando cada paso convertiría el primer objeto en un [Intermediario innecesario](../intermediario-innecesario/); en ese caso, mueve el comportamiento.

## Patrones relacionados

- [Ley de Deméter](../ley-de-deméter/): el principio que violan las cadenas de mensajes; habla solo con tus colaboradores inmediatos.
- [Ocultar delegado](../ocultar-delegado/): la refactorización que acorta una cadena añadiendo un método de reenvío.
- [Intermediario innecesario](../intermediario-innecesario/): el olor opuesto. Aplicar de más Ocultar delegado produce una clase que solo reenvía; Eliminar intermediario es la refactorización inversa. El buen diseño está entre los dos.
- [Envidia de funcionalidad](../envidia-de-funcionalidad/): una cadena que termina en un cálculo a menudo es una función que envidia al último objeto de la cadena.
- [Ordena, no preguntes](../ordena-no-preguntes/): pídeles a los objetos que hagan cosas en lugar de sacarles sus datos, lo que elimina la mayoría de las cadenas.
- [Tráfico de información privilegiada](../tráfico-de-información-privilegiada/): módulos que saben demasiado de los detalles internos de los otros; las cadenas largas son una forma en que se filtra ese conocimiento.
- [Interfaz fluida](../interfaz-fluida/): un estilo deliberado de encadenamiento que no es este olor, porque no navega a través de objetos distintos.

## Referencias y lecturas adicionales

- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, 2.ª edición, Addison-Wesley, 2018, capítulo 3, «Bad Smells in Code» (con Kent Beck). <https://martinfowler.com/books/refactoring.html>
- Martin Fowler, «Hide Delegate», catálogo de Refactoring. <https://refactoring.com/catalog/hideDelegate.html>
- Karl Lieberherr, Ian Holland y Arthur Riel, «Object-Oriented Programming: An Objective Sense of Style», Proceedings of OOPSLA '88, ACM, 1988. El artículo que presentó la Ley de Deméter.
- Robert C. Martin, *Clean Code: A Handbook of Agile Software Craftsmanship*, Prentice Hall, 2008, capítulo 6, «Objects and Data Structures», que habla de los choques de trenes.
- David Thomas y Andrew Hunt, *The Pragmatic Programmer*, edición de aniversario de 20 años, Addison-Wesley, 2019. Su discusión del desacoplamiento cubre los choques de trenes y la Ley de Deméter.
- Sandi Metz, *Practical Object-Oriented Design in Ruby*, Addison-Wesley, 2012, capítulo 4, «Creating Flexible Interfaces», sobre la Ley de Deméter.
- Martin Fowler, «TellDontAsk», martinfowler.com. <https://martinfowler.com/bliki/TellDontAsk.html>
- Wikipedia, «Law of Demeter». <https://en.wikipedia.org/wiki/Law_of_Demeter>
- Wikipedia, «Method chaining». <https://en.wikipedia.org/wiki/Method_chaining>
