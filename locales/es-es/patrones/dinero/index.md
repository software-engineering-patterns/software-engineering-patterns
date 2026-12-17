---
title: Dinero
slug: dinero
category: enterprise-application
kind: pattern
summary: Representa un importe monetario como un objeto de valor que une una cantidad exacta con su moneda y es dueño de las reglas de aritmética, redondeo, asignación y formato.
aliases:
  - Importe monetario
  - Money
  - Monetary Amount
tags:
  - poeaa
  - value-object
  - finance
  - precision
related:
  - objeto-de-valor
  - objeto-inmutable
  - obsesión-por-los-primitivos
  - valor-incrustado
  - reemplazar-primitivo-con-objeto
  - tipo-con-marca
  - monoide
---
# Dinero

## Resumen

El dinero es un [Objeto de valor](../objeto-de-valor/) que contiene una cantidad exacta junto con su moneda y sabe sumarse, restarse, multiplicarse, redondearse, dividirse y darse formato. Reemplaza los números de coma flotante y las cadenas de moneda sueltas que causan la mayoría de los bugs con dinero. Dos importes en monedas distintas se niegan a sumarse, una división nunca pierde un céntimo y el redondeo ocurre a propósito, en un solo lugar, con una regla con nombre.

## También conocido como

Importe monetario (Monetary Amount), el nombre que usa la Java Money and Currency API (JSR 354).

## Intención

Hacer imposible cometer los errores comunes con el dinero (mezclar monedas, perder precisión, redondear de forma inconsistente, perder céntimos en una división) dándoles a los importes monetarios su propio tipo inmutable con operaciones correctas.

## Problema

Imagina una tienda en línea que vende en Estados Unidos, en la zona del euro y en Japón. Los precios son campos `number`, y la moneda vive en un campo `currency` aparte en el pedido, cuando alguien se acordó de fijarlo.

Estos bugs llegan a producción en menos de un año:

- **Deriva de coma flotante.** En JavaScript, `0.1 + 0.2` es `0.30000000000000004`. La mayoría de las fracciones decimales no pueden guardarse exactamente en [aritmética de coma flotante](https://en.wikipedia.org/wiki/Floating-point_arithmetic) binaria, así que los totales calculados sobre muchas líneas a veces difieren por un céntimo del proveedor de pagos, y la conciliación marca el pedido.
- **Monedas mezcladas.** Un carrito que contiene una tarjeta de regalo comprada en euros y artículos con precio en dólares suma los dos números. Al cliente se le cobran 70 «dólares» por 50 dólares y 20 euros.
- **Unidades menores equivocadas.** El código supone que toda moneda tiene céntimos. El yen japonés no tiene unidad menor, así que ¥1500 se envía al proveedor de pagos como 150 000, y el dinar kuwaití tiene tres decimales, así que sus precios se redondean demasiado pronto.
- **Centavos perdidos.** Una promoción de 100,00 $ se reparte en partes iguales entre tres líneas del pedido: cada una recibe 33,33 $, y 0,01 $ desaparece de la contabilidad.
- **Redondeo inconsistente.** El impuesto se redondea hacia arriba desde la mitad en el carrito, a la mitad par en la factura y se trunca en el servicio de reembolsos, así que el mismo pedido tiene tres totales.

Cada corrección es local y los bugs siguen volviendo, porque el tipo número no tiene idea de que es dinero. Esta es la [Obsesión por los primitivos](../obsesión-por-los-primitivos/) en su forma más cara.

## Contexto y fuerzas

- **El dinero debe ser exacto.** Los sistemas contables y de pagos concilian hasta la unidad más pequeña de la moneda, y las personas auditoras notan un céntimo faltante.
- **Cada importe tiene una moneda.** Un importe sin moneda no tiene sentido, y los importes en monedas distintas no pueden combinarse sin un tipo de cambio explícito.
- **Las monedas difieren en precisión.** La [ISO 4217](https://en.wikipedia.org/wiki/ISO_4217) le asigna a cada moneda un número de dígitos de unidad menor: dos para el dólar estadounidense y el euro, cero para el yen, tres para el dinar kuwaití.
- **Algunas operaciones deben redondear.** Aplicar un descuento del 15 % o una tasa de impuesto produce fracciones de céntimo, y la regla de redondeo es una decisión de negocio o regulatoria.
- **Las divisiones deben cuadrar.** Asignar un importe entre líneas, pagos a plazos o partes debe conservar exactamente el total.
- **Quienes desarrollan recurren a los números.** Los números simples son cómodos y tienen soporte en todas partes: JSON, bases de datos, gráficos.

## Solución

Crea un tipo inmutable `Money` con dos campos: una cantidad exacta y una moneda. Dale las operaciones que necesita el dominio y haz que cada una sea correcta:

- **Representación exacta.** Guarda la cantidad como un recuento entero de unidades menores (céntimos, peniques, yenes) o como un decimal de precisión arbitraria. Nunca como un número binario de coma flotante.
- **Aritmética segura respecto a la moneda.** La suma, la resta y la comparación verifican que ambos operandos compartan moneda y lanzan una excepción si no.
- **Redondeo explícito.** La multiplicación por un factor (una tasa de impuesto, un descuento, un tipo de cambio) recibe un modo de [redondeo](https://en.wikipedia.org/wiki/Rounding), con un valor por defecto sensato como «redondear la mitad al par» (redondeo bancario).
- **Asignación.** Dividir por proporciones reparte las unidades menores sobrantes para que las partes siempre sumen el todo.
- **Formato en el borde.** La presentación sensible a la configuración regional es un método, separado de la cantidad guardada.

Fowler presenta el dinero en *Patterns of Enterprise Application Architecture* (PoEAA) como uno de los patrones base, y su tratamiento destaca los mismos puntos: mantener la moneda con la cantidad, tener cuidado con el redondeo y ofrecer un método de asignación que no pierda céntimos. El dinero es el ejemplo más usado de objeto de valor, así que todo lo de esa entrada (inmutabilidad, igualdad por valor, validación al construir) se aplica también aquí.

Los participantes son:

- **Dinero**: el valor inmutable con cantidad, moneda y operaciones.
- **Moneda**: el código ISO 4217 más sus dígitos de unidad menor.
- **Modo de redondeo**: una regla con nombre que se pasa a las operaciones que pueden producir fracciones.
- **Fuente de tipos de cambio** (opcional): un servicio externo que convierte entre monedas de forma explícita; el dinero mismo nunca convierte de forma implícita.

## Estructura

```mermaid
classDiagram
    class Money {
        <<value object>>
        +minor: bigint
        +currency: Currency
        +of(amount, currency)$ Money
        +plus(other) Money
        +minus(other) Money
        +times(factor, rounding) Money
        +allocate(ratios) Money[]
        +equals(other) boolean
        +format(locale) string
    }
    class Currency {
        <<ISO 4217 code>>
        minor unit digits
    }
    class RoundingMode {
        <<enumeration>>
        half-even
        half-up
        floor
        ceiling
    }
    Money --> Currency
    Money ..> RoundingMode : uses when multiplying
```

Un valor `Money` une un recuento `bigint` de unidades menores con una `Currency`. Las operaciones que combinan dos valores verifican primero las monedas. Las operaciones que pueden producir fracciones de una unidad menor reciben un `RoundingMode`. La asignación y el formato son métodos del valor, así que quienes llaman nunca tocan el entero en bruto.

## Ejemplo

Esta implementación guarda las unidades menores en un `bigint`, así que es exacta para cualquier importe, y acepta los factores decimales como cadenas para que `"0.0825"` nunca se convierta en una fracción binaria inexacta.

```typescript
const MINOR_DIGITS = { USD: 2, EUR: 2, GBP: 2, JPY: 0, KWD: 3 } as const;
export type Currency = keyof typeof MINOR_DIGITS;
export type RoundingMode = "half-even" | "half-up" | "floor" | "ceiling";

export class CurrencyMismatchError extends Error {
  constructor(a: Currency, b: Currency) {
    super(`Cannot combine ${a} with ${b}`);
    this.name = "CurrencyMismatchError";
  }
}

// Parse a decimal string such as "0.0825" into an exact ratio [numerator, denominator].
function toRatio(value: string): [bigint, bigint] {
  const match = /^(-)?(\d+)(?:\.(\d+))?$/.exec(value.trim());
  if (!match) throw new RangeError(`Not a decimal number: "${value}"`);
  const [, minus, whole = "0", fraction = ""] = match;
  const numerator = BigInt(whole + fraction) * (minus ? -1n : 1n);
  return [numerator, 10n ** BigInt(fraction.length)];
}

// Integer division with an explicit rounding rule. "half-up" rounds ties away from zero.
function divide(n: bigint, d: bigint, mode: RoundingMode): bigint {
  if (d < 0n) [n, d] = [-n, -d];
  const q = n / d; // truncates toward zero
  const r = n % d;
  if (r === 0n) return q;
  const sign = n < 0n ? -1n : 1n;
  const twiceRemainder = (r < 0n ? -r : r) * 2n;
  switch (mode) {
    case "floor": return sign < 0n ? q - 1n : q;
    case "ceiling": return sign > 0n ? q + 1n : q;
    case "half-up": return twiceRemainder >= d ? q + sign : q;
    case "half-even":
      if (twiceRemainder !== d) return twiceRemainder > d ? q + sign : q;
      return q % 2n === 0n ? q : q + sign;
  }
}

export class Money {
  private constructor(readonly minor: bigint, readonly currency: Currency) {
    Object.freeze(this);
  }

  static of(amount: string, currency: Currency): Money {
    const [n, d] = toRatio(amount);
    const scaled = n * 10n ** BigInt(MINOR_DIGITS[currency]);
    if (scaled % d !== 0n) throw new RangeError(`${amount} is more precise than ${currency} allows`);
    return new Money(scaled / d, currency);
  }

  static ofMinor(minor: bigint, currency: Currency): Money {
    return new Money(minor, currency);
  }

  static zero(currency: Currency): Money {
    return new Money(0n, currency);
  }

  plus(other: Money): Money {
    this.assertSameCurrency(other);
    return new Money(this.minor + other.minor, this.currency);
  }

  minus(other: Money): Money {
    this.assertSameCurrency(other);
    return new Money(this.minor - other.minor, this.currency);
  }

  times(factor: string, rounding: RoundingMode = "half-even"): Money {
    const [n, d] = toRatio(factor);
    return new Money(divide(this.minor * n, d, rounding), this.currency);
  }

  // Split by integer ratios; leftover minor units go to the first parts, so the sum is exact.
  allocate(ratios: readonly number[]): Money[] {
    if (ratios.length === 0 || ratios.some((r) => !Number.isInteger(r) || r < 0)) {
      throw new RangeError("Ratios must be non-negative integers");
    }
    const total = ratios.reduce((sum, r) => sum + BigInt(r), 0n);
    if (total === 0n) throw new RangeError("Ratios must not all be zero");

    const parts = ratios.map((r) => (this.minor * BigInt(r)) / total);
    let remainder = this.minor - parts.reduce((sum, p) => sum + p, 0n);
    const step = remainder < 0n ? -1n : 1n;
    for (let i = 0; remainder !== 0n; i = (i + 1) % parts.length) {
      if (ratios[i] === 0) continue;
      parts[i] = (parts[i] ?? 0n) + step;
      remainder -= step;
    }
    return parts.map((p) => new Money(p, this.currency));
  }

  equals(other: Money): boolean {
    return this.currency === other.currency && this.minor === other.minor;
  }

  compareTo(other: Money): -1 | 0 | 1 {
    this.assertSameCurrency(other);
    return this.minor < other.minor ? -1 : this.minor > other.minor ? 1 : 0;
  }

  get isNegative(): boolean { return this.minor < 0n; }

  toDecimal(): string {
    const digits = MINOR_DIGITS[this.currency];
    const abs = (this.minor < 0n ? -this.minor : this.minor).toString().padStart(digits + 1, "0");
    const whole = digits ? abs.slice(0, -digits) : abs;
    const fraction = digits ? "." + abs.slice(-digits) : "";
    return (this.minor < 0n ? "-" : "") + whole + fraction;
  }

  // Display only: Number() is exact enough for formatting realistic amounts, never for arithmetic.
  format(locale = "en-US"): string {
    const digits = MINOR_DIGITS[this.currency];
    return new Intl.NumberFormat(locale, {
      style: "currency",
      currency: this.currency,
      minimumFractionDigits: digits,
      maximumFractionDigits: digits,
    }).format(Number(this.toDecimal()));
  }

  toString(): string { return `${this.toDecimal()} ${this.currency}`; }
  toJSON(): { amount: string; currency: Currency } { return { amount: this.toDecimal(), currency: this.currency }; }

  private assertSameCurrency(other: Money): void {
    if (other.currency !== this.currency) throw new CurrencyMismatchError(this.currency, other.currency);
  }
}
```

Ahora los problemas del inicio de esta entrada, uno por uno:

```typescript
// Exact sums: no floating-point drift.
const lines = [Money.of("0.10", "USD"), Money.of("0.20", "USD")];
const sum = lines.reduce((acc, m) => acc.plus(m), Money.zero("USD"));
console.log(sum.toString()); // "0.30 USD"

// Discounts and tax round once, by a named rule.
const subtotal = Money.of("19.99", "USD").times("3");       // 59.97 USD
const discount = subtotal.times("0.15");                      // 8.9955 -> 9.00 USD (half-even)
const taxed = subtotal.minus(discount).times("1.0825");       // 50.97 * 1.0825 = 55.175025 -> 55.18 USD
console.log(discount.toString(), taxed.format());             // "9.00 USD" "$55.18"

// Currencies with different minor units.
console.log(Money.of("1500", "JPY").minor);                   // 1500n, not 150000n
console.log(Money.of("12.345", "KWD").format("en-US"));       // "KWD 12.345"
// Money.of("12.345", "USD") throws: more precise than USD allows

// Splits never lose a cent.
const promo = Money.of("100.00", "USD").allocate([1, 1, 1]);
console.log(promo.map(String));                               // ["33.34 USD", "33.33 USD", "33.33 USD"]
const commission = Money.of("0.05", "USD").allocate([70, 30]);
console.log(commission.map(String));                          // ["0.04 USD", "0.01 USD"]

// Mixing currencies is an error, not a silent wrong total.
try {
  Money.of("50.00", "USD").plus(Money.of("20.00", "EUR"));
} catch (error) {
  console.log((error as Error).message);                      // "Cannot combine USD with EUR"
}
```

La conversión de monedas deliberadamente no es un método de `Money` que obtenga un tipo de cambio. Es un servicio aparte que recibe el tipo de cambio de forma explícita, para que se puedan registrar la fuente y la marca de tiempo del tipo de cambio:

```typescript
interface ExchangeRate { from: Currency; to: Currency; rate: string; asOf: Date }

// Lives in the same module as Money, so it can reuse toRatio and divide.
function convert(amount: Money, rate: ExchangeRate, rounding: RoundingMode = "half-even"): Money {
  if (amount.currency !== rate.from) throw new CurrencyMismatchError(amount.currency, rate.from);
  const [n, d] = toRatio(rate.rate);
  const digitsDelta = MINOR_DIGITS[rate.to] - MINOR_DIGITS[rate.from];
  const numerator = amount.minor * n * 10n ** BigInt(Math.max(digitsDelta, 0));
  const denominator = d * 10n ** BigInt(Math.max(-digitsDelta, 0));
  return Money.ofMinor(divide(numerator, denominator, rounding), rate.to); // one rounding step
}

const yen = convert(Money.of("25.00", "USD"), { from: "USD", to: "JPY", rate: "151.37", asOf: new Date() });
console.log(yen.toString()); // "3784 JPY" (25 * 151.37 = 3784.25, rounded)
```

## Cuándo usarlo

- Tu sistema guarda, calcula o muestra importes monetarios: precios, facturas, pagos, nómina, libros contables, presupuestos.
- En cualquier parte del sistema pueden aparecer importes en más de una moneda, aunque sea rara vez.
- Aplicas porcentajes, tasas de impuesto, descuentos o tipos de cambio que producen fracciones de una unidad menor.
- Divides importes entre líneas, pagos a plazos, socios o cuentas y debes conservar el total.
- La conciliación con un proveedor de pagos, un banco o un sistema contable tiene que cuadrar al céntimo.

## Cuándo no usarlo

- Para cantidades no monetarias con sus propias reglas (pesos, duraciones, porcentajes). Usa un objeto de valor dedicado para cada una, como un tipo de cantidad con unidad.
- Para análisis numérico de alto volumen (simulaciones de riesgo, previsiones de precios) donde los resultados aproximados de coma flotante son aceptables y asignar objetos es demasiado lento. Convierte a dinero cuando los resultados se vuelvan importes que alguien va a pagar.
- Para precios fraccionarios por debajo de la unidad menor de la moneda, como los precios unitarios de la nube o los precios de combustible con décimas de céntimo. Usa para eso un tipo «tarifa» decimal de precisión arbitraria, y produce dinero solo cuando calcules un importe a pagar.
- Como forma de ocultar la conversión de monedas. Si el código necesita comparar importes en monedas distintas, haz que llame explícitamente a un servicio de conversión.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Aritmética exacta; sin deriva de coma flotante | Cada operación aritmética asigna un objeto nuevo |
| Las monedas que no coinciden fallan de forma ruidosa en lugar de producir totales equivocados | La serialización, la persistencia y los contratos de API necesitan mapeo explícito |
| El redondeo es explícito, tiene nombre y es consistente | Quienes desarrollan deben aprender a no desenvolver a `number` por comodidad |
| La asignación conserva exactamente los totales | Los metadatos de las monedas (dígitos menores) deben mantenerse y actualizarse de vez en cuando |
| Un solo lugar para implementar el formato y el análisis | Los valores `bigint` y decimales no se mezclan libremente con el código y las bibliotecas numéricas existentes |

La tensión central está entre la corrección y la comodidad. Los números simples fluyen por todas partes sin fricción y fallan en silencio, un céntimo a la vez. Un tipo dinero agrega fricción en cada frontera (JSON, columnas de base de datos, bibliotecas de gráficos) y a cambio hace imposibles las clases de bugs más caras. La fricción es mínima cuando conviertes en los bordes, al analizar una solicitud y al escribir una respuesta, y usas dinero exclusivamente en todo lo que hay en medio.

## Notas de implementación

- **Elige la representación.** Las unidades menores enteras (como en el ejemplo) son simples y rápidas; un decimal de precisión arbitraria (`BigDecimal` en Java, `decimal` en C#, `decimal.Decimal` en Python) es más flexible para la precisión intermedia. Evita el `number` de JavaScript para guardar: es exacto para enteros solo hasta 2^53 − 1, y para la mayoría de las fracciones decimales no lo es en absoluto.
- **Guarda dos columnas.** Persiste una columna de cantidad (un entero de unidades menores o un tipo `DECIMAL`) y una columna de moneda, mapeadas con [Valor incrustado](../valor-incrustado/). Nunca guardes dinero en una columna binaria de coma flotante.
- **Envía cadenas por la red.** Representa los importes en JSON como cadenas decimales o como unidades menores enteras con un código de moneda explícito, y documenta cuál. Muchas APIs de pagos usan unidades menores enteras; revisa las reglas de cada proveedor para las monedas sin decimales.
- **Decide el redondeo con el negocio.** Las autoridades fiscales y las políticas contables especifican reglas de redondeo, a veces por línea y a veces por factura. Haz que el modo sea un parámetro, no una constante oculta.
- **Redondea tarde.** Mantén sin redondear los resultados intermedios (o usa un tipo de mayor precisión) y redondea una sola vez en el punto en que el importe se vuelve pagadero, para que el redondeo repetido no se acumule.
- **El orden de asignación importa.** El ejemplo les da las unidades sobrantes a las primeras partes. Si la equidad importa a lo largo de muchas ejecuciones, rota la posición inicial o dales los sobrantes a las proporciones más grandes.
- **Trata los metadatos de las monedas como datos.** Los dígitos de unidad menor vienen de la ISO 4217 y de vez en cuando cambian; cárgalos de una fuente mantenida en lugar de dispersar constantes.
- **Considera los tipos con marca para los formatos de transmisión.** Un [Tipo con marca](../tipo-con-marca/) como `MinorUnits` puede evitar que los enteros en bruto se confundan en las fronteras antes de convertirse en dinero.
- **El dinero con la suma es un monoide por moneda.** El cero es la identidad y la suma es asociativa, lo que hace seguros la suma de colecciones y la agregación en paralelo. Consulta [Monoide](../monoide/).

## Usos conocidos

- La Java Money and Currency API, JSR 354, define `MonetaryAmount` y `CurrencyUnit`; Moneta es su implementación de referencia.
- Joda-Money ofrece las clases inmutables `Money` y `BigMoney` para Java.
- Dinero.js es una biblioteca de JavaScript y TypeScript para crear, calcular y dar formato a objetos de dinero inmutables.
- La gema Money de Ruby, muy usada en aplicaciones Rails, une una cantidad entera en unidades menores con una moneda y admite la asignación.
- Las APIs de pagos como la de Stripe reciben los importes como enteros en la unidad más pequeña de la moneda y documentan por separado las monedas sin decimales, que es la representación del dinero en la frontera de un sistema.

## Patrones relacionados

- [Objeto de valor](../objeto-de-valor/): el dinero es el objeto de valor canónico; la inmutabilidad, la igualdad por valor y la validación vienen de ahí.
- [Objeto inmutable](../objeto-inmutable/): los valores de dinero nunca se modifican, lo que los hace seguros de compartir y cachear.
- [Obsesión por los primitivos](../obsesión-por-los-primitivos/): el mal olor que cura el dinero, normalmente en su forma más costosa.
- [Reemplazar primitivo con objeto](../reemplazar-primitivo-con-objeto/): la refactorización que introduce el dinero en lugar de los números.
- [Valor incrustado](../valor-incrustado/): guarda la cantidad y la moneda como columnas de la fila dueña.
- [Tipo con marca](../tipo-con-marca/): una protección más ligera, solo en tiempo de compilación, para los importes en bruto en las fronteras.
- [Monoide](../monoide/): la estructura algebraica que forma la suma en una misma moneda, útil para la agregación.

## Referencias y lecturas adicionales

- Martin Fowler, *Patterns of Enterprise Application Architecture*, Addison-Wesley, 2002. La entrada original del catálogo, «Money», incluida la asignación. <https://martinfowler.com/books/eaa.html>
- Martin Fowler, «Money», resumen del catálogo en martinfowler.com. <https://martinfowler.com/eaaCatalog/money.html>
- Eric Evans, *Domain-Driven Design: Tackling Complexity in the Heart of Software*, Addison-Wesley, 2003. Los objetos de valor, de los cuales el dinero es el ejemplo estándar.
- Kent Beck, *Test-Driven Development: By Example*, Addison-Wesley, 2002. La parte I desarrolla una clase Money multimoneda prueba por prueba.
- JSR 354, «Money and Currency API», Java Community Process. <https://jcp.org/en/jsr/detail?id=354>
- Documentación del proyecto Joda-Money. <https://www.joda.org/joda-money/>
- Documentación de Python, «decimal: Decimal fixed-point and floating-point arithmetic». <https://docs.python.org/3/library/decimal.html>
- Documentación de Stripe, «Supported currencies», incluidas las monedas sin decimales. <https://docs.stripe.com/currencies>
- MDN Web Docs, «Intl.NumberFormat». <https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Intl/NumberFormat>
- Wikipedia, «ISO 4217». <https://en.wikipedia.org/wiki/ISO_4217>
