---
title: Obsesión por los primitivos
slug: obsesión-por-los-primitivos
category: code-smells
kind: code-smell
summary: Conceptos del dominio como el dinero, los identificadores, las direcciones de correo y las unidades se representan con cadenas y números desnudos en lugar de con tipos propios.
aliases:
  - Código tipado con cadenas
  - Primitive Obsession
  - Stringly Typed Code
tags:
  - refactoring
  - type-safety
  - domain-modeling
  - value-objects
related:
  - objeto-de-valor
  - tipo-con-marca
  - analiza-no-valides
  - reemplazar-primitivo-con-objeto
  - grupos-de-datos
  - dinero
  - número-mágico
  - switches-repetidos
---
# Obsesión por los primitivos

## Resumen

La obsesión por los primitivos es la costumbre de representar las ideas del dominio con los tipos integrados del lenguaje: un precio como `number`, un ID de cliente como `string`, una dirección de correo como `string`, el estado de un pedido como `string`, una distancia como `number` con la unidad viviendo en un comentario. El código compila, pero los tipos no dicen casi nada, así que las reglas sobre esos valores (formatos válidos, operaciones permitidas, unidades, monedas) terminan dispersas o faltan. La cura es darle a cada concepto un tipo pequeño propio y dejar que cargue sus reglas.

## Síntomas

- Firmas de funciones llenas de `string` y `number` donde los nombres de los parámetros explican todo: `transfer(fromAccountId: string, toAccountId: string, amount: number, currency: string)`.
- Validación del mismo formato (correo, código postal, SKU, número telefónico) repetida en muchos puntos de entrada, a menudo con expresiones regulares un poco distintas.
- Comentarios o convenciones de nombres que sustituyen a los tipos: `timeoutMs`, `priceCents`, `weightKg`, `// ISO 4217 code`.
- Aritmética que ignora el significado: sumar importes en monedas distintas, comparar una duración en segundos con una en milisegundos, redondear dinero con coma flotante.
- Códigos de tipo guardados en cadenas o números (`status: "pending" | "paid"` es mejor, pero `string` simple es común), con switches sobre ellos en muchos lugares. Ver [Switches repetidos](../switches-repetidos/).
- Bugs donde se intercambiaron dos identificadores de tipos distintos: un ID de pedido pasado donde se esperaba un ID de cliente. El compilador no lo pudo detectar porque ambos eran `string`.
- Módulos de utilidades con nombres como `stringUtils` o `moneyHelpers` que guardan comportamiento que debería pertenecer a un tipo del dominio.

## Por qué perjudica

Los tipos son la documentación más barata y la prueba más barata que vas a tener. La obsesión por los primitivos renuncia a las dos.

- **Los valores inválidos fluyen con libertad.** Un `string` puede guardar cualquier cosa, así que cada función que recibe una dirección de correo debe volver a validarla o confiar en que alguien lo hizo. En la práctica algunas rutas lo olvidan, y los datos mal formados llegan a la base de datos o al proveedor de pagos.
- **Las confusiones compilan.** Cuando los ID, los importes y las unidades comparten un tipo primitivo, intercambiarlos es un bug silencioso. El ejemplo más famoso de confusión de unidades es la pérdida del [Mars Climate Orbiter](https://en.wikipedia.org/wiki/Mars_Climate_Orbiter) de la NASA en 1999, cuando un software producía valores de impulso en libras-fuerza por segundo y otro los consumía como newtons por segundo. Lo que tú arriesgas es menos, pero el mecanismo es el mismo.
- **El comportamiento no tiene hogar.** El dinero necesita reglas de redondeo, verificaciones de moneda y formato. Un `number` no puede guardar eso, así que se reparte entre servicios y funciones auxiliares, y cada copia redondea un poco distinto. Esa dispersión lleva a la [Cirugía de escopeta](../cirugía-de-escopeta/) cuando cambia una regla.
- **La precisión y la representación se filtran.** Usar `number` de coma flotante para el dinero invita errores como `0.1 + 0.2 !== 0.3`. Una vez que la representación es un primitivo desnudo en todas partes, cambiarla (a unidades menores enteras, o a `bigint`) significa tocar cada uso.
- **El código esconde el dominio.** Quien ve `(string, string, number, string)` no aprende nada. Quien ve `(AccountId, AccountId, Money)` aprende el dominio.

En resumen, la obsesión por los primitivos renuncia a la [seguridad de tipos](https://en.wikipedia.org/wiki/Type_safety) justo donde viven tus reglas de negocio.

## Causas

- **Los primitivos siempre están a la mano.** Escribir `string` no cuesta nada; escribir una clase cuesta unos minutos y un nombre. Bajo presión, el primitivo gana siempre.
- **Las fronteras son primitivas.** HTTP, JSON, SQL y las variables de entorno hablan en cadenas y números. El código que las lee conserva los tipos primitivos a menos que alguien convierta de forma deliberada.
- **La creencia de que los tipos pequeños son una sobrecarga.** Algunos desarrolladores ven una clase de un campo como ceremonia, o se preocupan por el rendimiento. En TypeScript, un tipo con marca no cuesta nada en tiempo de ejecución.
- **Requisitos incrementales.** Un precio empieza como `number` en una tienda de una sola moneda. Dos años después la tienda también vende en euros, y el `number` está en todas partes.
- **Códigos de tipo en lugar de tipos.** Representar las variantes como un código de cadena o de entero, en lugar de como tipos distintos o una [unión etiquetada](https://en.wikipedia.org/wiki/Tagged_union), es una forma clásica del olor.

## Ejemplo

Un módulo de pagos de un marketplace les paga a los vendedores. Todo es un primitivo.

```typescript
interface Payout {
  sellerId: string;
  orderId: string;
  amount: number;   // dollars, or is it cents?
  currency: string; // "USD", "EUR", ...
  email: string;
}

function platformFee(amount: number): number {
  return Math.round(amount * 0.12 * 100) / 100; // 12%, rounded to cents
}

function createPayout(orderId: string, sellerId: string, gross: number, currency: string, email: string): Payout {
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) throw new Error("Invalid email");
  return { sellerId, orderId, amount: gross - platformFee(gross), currency, email };
}

function totalPaidOut(payouts: Payout[]): number {
  return payouts.reduce((sum, p) => sum + p.amount, 0); // adds USD to EUR without complaint
}

// Arguments swapped: sellerId and orderId are both strings, so this compiles.
const p = createPayout("seller_81", "ord_1042", 199.99, "USD", "shop@example.com");
```

Cuatro problemas se esconden en este fragmento corto. `orderId` y `sellerId` se intercambiaron en el punto de llamada y nada lo notó. `amount` son dólares en coma flotante, así que las comisiones se pueden desviar por un céntimo. `totalPaidOut` suma alegremente dólares con euros. Y la expresión regular del correo es una de varias en la base de código; el módulo de registro de vendedores usa una distinta.

La refactorización aplica [Reemplazar primitivo con objeto](../reemplazar-primitivo-con-objeto/) al dinero y al correo, y usa un [Tipo con marca](../tipo-con-marca/) para los identificadores, que no cuesta nada en tiempo de ejecución.

```typescript
// Identifiers: zero-cost nominal types.
declare const brand: unique symbol;
type Brand<T, B extends string> = T & { readonly [brand]: B };
export type SellerId = Brand<string, "SellerId">;
export type OrderId = Brand<string, "OrderId">;

export const SellerId = (raw: string): SellerId => {
  if (!raw.startsWith("seller_")) throw new Error(`Not a seller id: ${raw}`);
  return raw as SellerId;
};
export const OrderId = (raw: string): OrderId => {
  if (!raw.startsWith("ord_")) throw new Error(`Not an order id: ${raw}`);
  return raw as OrderId;
};

// Money: integer minor units plus a currency, with the rules inside.
export type Currency = "USD" | "EUR" | "GBP";

export class Money {
  private constructor(readonly minorUnits: number, readonly currency: Currency) {}

  static of(minorUnits: number, currency: Currency): Money {
    if (!Number.isSafeInteger(minorUnits)) throw new Error("Money must be a whole number of minor units");
    return new Money(minorUnits, currency);
  }

  static zero(currency: Currency): Money {
    return new Money(0, currency);
  }

  plus(other: Money): Money {
    this.assertSameCurrency(other);
    return new Money(this.minorUnits + other.minorUnits, this.currency);
  }

  minus(other: Money): Money {
    this.assertSameCurrency(other);
    return new Money(this.minorUnits - other.minorUnits, this.currency);
  }

  percent(rate: number): Money {
    return new Money(Math.round((this.minorUnits * rate) / 100), this.currency);
  }

  format(locale = "en-US"): string {
    return new Intl.NumberFormat(locale, { style: "currency", currency: this.currency }).format(this.minorUnits / 100);
  }

  private assertSameCurrency(other: Money): void {
    if (other.currency !== this.currency) throw new Error(`Cannot combine ${this.currency} with ${other.currency}`);
  }
}

// Email: parsed once, trusted afterwards.
export class EmailAddress {
  private constructor(readonly value: string) {}

  static parse(raw: string): EmailAddress {
    const trimmed = raw.trim().toLowerCase();
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(trimmed)) throw new Error(`Invalid email: ${raw}`);
    return new EmailAddress(trimmed);
  }

  toString(): string {
    return this.value;
  }
}

interface Payout { sellerId: SellerId; orderId: OrderId; net: Money; email: EmailAddress }

const PLATFORM_FEE_PERCENT = 12;

function createPayout(orderId: OrderId, sellerId: SellerId, gross: Money, email: EmailAddress): Payout {
  return { sellerId, orderId, net: gross.minus(gross.percent(PLATFORM_FEE_PERCENT)), email };
}

function totalPaidOut(payouts: Payout[], currency: Currency): Money {
  return payouts.reduce((sum, p) => sum.plus(p.net), Money.zero(currency)); // throws on mixed currencies
}

// Usage: raw input is converted once, at the edge.
const payout = createPayout(
  OrderId("ord_1042"),
  SellerId("seller_81"),
  Money.of(19_999, "USD"),
  EmailAddress.parse("Shop@Example.com"),
);
console.log(payout.net.format()); // "$175.99"

// createPayout(SellerId("seller_81"), OrderId("ord_1042"), ...) is now a compile error.
```

Cada concepto ahora carga sus propias reglas. Los ID intercambiados fallan en tiempo de compilación. El dinero son céntimos enteros, así que el 12 % de 199,99 $ se redondea una vez, en un solo lugar, a 24,00 $, y el neto es 175,99 $. Mezclar monedas lanza una excepción en lugar de producir una suma sin sentido. El correo se normaliza y se valida exactamente una vez, en el borde, que es la idea central de [Analiza, no valides](../analiza-no-valides/): una vez que tienes un `EmailAddress`, nunca lo tienes que volver a verificar.

No necesitas una clase para todo. Usa un tipo con marca cuando el concepto no tiene comportamiento más allá de la identidad (la mayoría de los ID). Usa una clase o un objeto inmutable con funciones cuando tiene reglas y operaciones (dinero, correo, rangos de fechas). Usa una unión de literales de cadena para un conjunto cerrado y pequeño de códigos, y súbela a tipos polimórficos cuando el comportamiento empiece a variar según el código.

## Refactorizaciones que ayudan

- [Reemplazar primitivo con objeto](../reemplazar-primitivo-con-objeto/): la cura principal. Envuelve el primitivo en una clase pequeña, y después mueve a esa clase el comportamiento que lo usa. En la primera edición de *Refactoring* esto aparecía como Replace Data Value with Object.
- [Reemplazar código de tipo con subclases](../reemplazar-código-de-tipo-con-subclases/): cuando un código de tipo primitivo determina comportamientos distintos, convierte los códigos en tipos.
- [Reemplazar condicional con polimorfismo](../reemplazar-condicional-con-polimorfismo/): el paso siguiente natural una vez que los códigos de tipo se convirtieron en tipos.
- [Extraer clase](../extraer-clase/) e [Introducir objeto parámetro](../introducir-objeto-parámetro/): cuando varios primitivos viajan juntos (importe y moneda, por ejemplo), también son un caso de [Grupos de datos](../grupos-de-datos/), y deberían convertirse en un solo objeto.
- [Reemplazar literal mágico](../reemplazar-literal-mágico/): ponles nombre a los valores literales que los primitivos tienden a atraer, como `0.12` o `"USD"`.

## Cuándo usarlo

Estas son las situaciones en las que tolerar el olor es una elección razonable.

- En las fronteras del sistema, los primitivos son la representación correcta. Las cargas útiles JSON, las filas de la base de datos, los parámetros de URL y los campos de los logs deberían quedarse primitivos; convierte a tipos del dominio en cuanto los datos crucen a tu código, y de vuelta lo más tarde posible.
- El valor no tiene reglas ni comportamiento, y aparece en uno o dos lugares. Una etiqueta para mostrar o una nota de texto libre es un `string`, y envolverla no añade nada.
- Código numérico crítico para el rendimiento (geometría, procesamiento de señales, física de juegos) donde asignar objetos en un bucle cerrado tiene un coste medido. Los tipos con marca de TypeScript evitan el coste y conservan algo de seguridad.
- Scripts y prototipos de vida corta, donde el código se va a desechar antes de que la falta de tipos pueda perjudicar.

## Cuándo no usarlo

Estas son las situaciones en las que deberías corregir el olor en lugar de vivir con él.

- El dinero, las cantidades con unidades y las duraciones. Causan bugs costosos cuando se gestionan mal, y las reglas (redondeo, moneda, conversión) son lo bastante sutiles para merecer un solo hogar.
- Identificadores de entidades distintas que fluyen por las mismas funciones. Un ID intercambiado puede cobrarle al cliente equivocado o filtrar datos entre inquilinos.
- Valores con un formato validado (correo, número telefónico, IBAN, SKU) que entran al sistema por más de una ruta.
- Códigos de tipo sobre los que varios módulos hacen switch.
- Cualquier primitivo cuyo significado explicas hoy con un sufijo (`Ms`, `Cents`, `Kg`) o un comentario.

## Patrones relacionados

- [Objeto de valor](../objeto-de-valor/): el patrón de diseño que cura este olor: un tipo pequeño e inmutable definido por su valor y que carga sus propias reglas.
- [Tipo con marca](../tipo-con-marca/): una técnica de TypeScript para el tipado nominal sin coste en tiempo de ejecución, ideal para los identificadores.
- [Analiza, no valides](../analiza-no-valides/): convierte la entrada cruda en un tipo preciso una sola vez, en la frontera, para que el resto del código pueda confiar en él.
- [Dinero](../dinero/): el objeto de valor clásico para los importes monetarios, de *Patterns of Enterprise Application Architecture* de Fowler.
- [Grupos de datos](../grupos-de-datos/): varios valores que van juntos. La obsesión por los primitivos es un valor que quiere un tipo; los grupos de datos son un grupo que quiere uno.
- [Número mágico](../número-mágico/): un literal sin explicación. Relacionado porque los primitivos atraen literales, pero una constante con nombre todavía deja sin resolver el problema del tipo.
- [Switches repetidos](../switches-repetidos/): la consecuencia común de mantener los códigos de tipo como primitivos.

## Referencias y lecturas adicionales

- Martin Fowler, con contribuciones de Kent Beck, *Refactoring: Improving the Design of Existing Code*, 2.ª edición, Addison-Wesley, 2018, capítulo 3, «Bad Smells in Code». <https://martinfowler.com/books/refactoring.html>
- Martin Fowler, «Replace Primitive with Object», catálogo de refactorizaciones. <https://refactoring.com/catalog/replacePrimitiveWithObject.html>
- Martin Fowler, «ValueObject», martinfowler.com. <https://martinfowler.com/bliki/ValueObject.html>
- Martin Fowler, *Patterns of Enterprise Application Architecture*, Addison-Wesley, 2002, «Money». <https://martinfowler.com/eaaCatalog/money.html>
- Eric Evans, *Domain-Driven Design: Tackling Complexity in the Heart of Software*, Addison-Wesley, 2003.
- Ward Cunningham, «The CHECKS Pattern Language of Information Integrity», 1994, que incluye el patrón Whole Value. <https://c2.com/ppr/checks.html>
- Alexis King, «Parse, don't validate», 2019. <https://lexi-lambda.github.io/blog/2019/11/05/parse-don-t-validate/>
- William C. Wake, *Refactoring Workbook*, Addison-Wesley, 2003. <https://www.informit.com/store/refactoring-workbook-9780321109293>
- Wikipedia, «Mars Climate Orbiter». <https://en.wikipedia.org/wiki/Mars_Climate_Orbiter>
