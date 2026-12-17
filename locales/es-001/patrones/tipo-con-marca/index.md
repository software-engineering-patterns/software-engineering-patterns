---
title: Tipo con marca
slug: tipo-con-marca
category: functional
kind: pattern
summary: Agrega una etiqueta que solo existe en tiempo de compilación a un tipo primitivo o estructural para que los valores que comparten una representación, como dos tipos de ID en cadena, no puedan confundirse.
aliases:
  - Tipo opaco
  - Tipo etiquetado
  - Emulación de tipos nominales
  - Branded Type
  - Opaque Type
  - Tagged Type
  - Nominal Type Emulation
tags:
  - type-safety
  - typescript
  - domain-modeling
  - nominal-typing
related:
  - constructor-inteligente
  - analiza-no-valides
  - objeto-de-valor
  - obsesión-por-los-primitivos
  - haz-irrepresentables-los-estados-ilegales
  - tipado-con-cadenas
  - estado-de-tipo
  - tipo-de-datos-algebraico
---
# Tipo con marca

## Resumen

Un tipo con marca es un tipo ordinario, normalmente un `string` o un `number`, intersecado con una etiqueta fantasma que existe solo para el verificador de tipos. `CustomerId` y `OrderId` son ambos cadenas en tiempo de ejecución, pero el compilador se niega a aceptar uno donde se espera el otro. Obtienes la seguridad de tipos distintos sin costo en tiempo de ejecución, y emparejas la marca con un [Constructor inteligente](../constructor-inteligente/) para que la única forma de obtener un valor con marca sea mediante una revisión.

## También conocido como

Tipo opaco (opaque type), tipo etiquetado (tagged type) y emulación de tipos nominales (nominal type emulation). Quienes programan en Haskell, Rust y Scala conocen la misma idea como newtype; Flow lo llama alias de tipo opaco; Kotlin ofrece las clases de valor.

## Intención

Darles su propio tipo a los valores que comparten una representación pero difieren en significado, para que el compilador atrape las confusiones entre ellos, sin pagar por objetos envoltorio en tiempo de ejecución.

## Problema

Piensa en un servicio de reembolsos. Su función central se ve razonable:

```typescript
function issueRefund(customerId: string, orderId: string, amount: number): Promise<void> {
  // ...
}
```

Tres meses después, alguien escribe `issueRefund(order.id, order.customerId, order.totalCents)`. Los argumentos están invertidos. Ambos ID son cadenas UUID, así que la búsqueda en la base de datos simplemente no encuentra nada, el código toma un camino de "cliente no encontrado" y el cliente recibe un correo que dice que su reembolso falló. Nadie se da cuenta durante una semana. En otro rincón de la base de código, `amount` se pasa en dólares (`49.99`) a una función que espera centavos, y a un cliente se le reembolsan 50 centavos en lugar de $49.99.

El verificador de tipos no ayudó en ninguno de los dos casos. TypeScript tiene un [sistema de tipos estructural](https://en.wikipedia.org/wiki/Structural_type_system): dos tipos son compatibles cuando sus formas coinciden, y cada `string` tiene la misma forma que cualquier otro `string`. Un alias de tipo como `type OrderId = string` es solo un apodo. Documenta la intención pero no la hace cumplir, porque `OrderId` y `CustomerId` siguen siendo el mismo tipo. Esto es [Obsesión por los primitivos](../obsesión-por-los-primitivos/) en su forma más peligrosa: el significado vive en los nombres de los parámetros, y los nombres de los parámetros no sobreviven a un argumento invertido.

La versión cara y famosa de este error es el [Mars Climate Orbiter](https://en.wikipedia.org/wiki/Mars_Climate_Orbiter), perdido en 1999 porque un software producía valores en libras-fuerza por segundo y otro los consumía como newton-segundos. Ambos eran números.

## Contexto y fuerzas

- **La representación y el significado difieren.** Un ID de pedido, un ID de cliente y una dirección de correo son todos cadenas, pero puedes hacer cosas muy distintas con cada uno.
- **Los objetos envoltorio cuestan algo.** Envolver cada ID en una clase asigna objetos, complica la serialización a JSON, rompe las comparaciones con `===` y hace incómodas las claves de los mapas.
- **El lenguaje es estructural.** TypeScript no tiene una palabra clave `newtype` integrada, así que los tipos distintos deben simularse.
- **La validación debería ocurrir una vez.** Si un valor ya se revisó (un correo bien formado, un monto no negativo), quieres que el tipo lo recuerde para que el código posterior no vuelva a revisar.
- **La interoperabilidad importa.** Los valores con marca todavía deben fluir hacia bibliotecas y API que esperan cadenas y números simples.
- **Las conversiones forzadas son una válvula de escape.** Cualquier cosa que solo hace cumplir el verificador de tipos puede saltarse con `as`, así que la disciplina debe ser fácil de seguir y fácil de auditar.

## Solución

Interseca el tipo base con un tipo objeto que lleva una propiedad fantasma única. Nadie lee ni escribe nunca esa propiedad en tiempo de ejecución; existe solo para que el compilador pueda distinguir los tipos. Como un `string` simple carece de la propiedad, no se puede asignar al tipo con marca. Como el tipo con marca sigue siendo un `string` por debajo, sigue pudiéndose asignar a `string` y funciona con cada función de cadenas.

Luego haz explícita la construcción. Proporciona una función por marca que revise su entrada y devuelva el tipo con marca, y trata esa función como el único lugar legítimo donde se permite una aserción de tipo (`as`). El código que recibe un `CustomerId` puede confiar en que pasó por la revisión.

Los participantes son:

- **Utilidad de marca**: un tipo auxiliar genérico, por ejemplo `Brand<T, Name>`, que interseca `T` con la etiqueta fantasma.
- **Tipos con marca**: los tipos del dominio, como `CustomerId`, `OrderId`, `Cents` o `EmailAddress`.
- **Constructores**: funciones que validan la entrada en bruto y devuelven un valor con marca. Cuando pueden fallar siguen el patrón [Constructor inteligente](../constructor-inteligente/).
- **Consumidores**: funciones cuyas firmas exigen tipos con marca y que, por lo tanto, no pueden llamarse con valores sin revisar o con marcas distintas.

Usar un `unique symbol` como clave de la etiqueta hace imposible escribir la propiedad por accidente, y modelar la etiqueta como un conjunto de nombres permite que un valor lleve varias marcas (un `EmailAddress` que también es `Verified`).

## Estructura

```mermaid
flowchart LR
    Raw["raw string from HTTP, DB, or CLI"] --> Ctor["parseCustomerId()"]
    Ctor -->|"valid: cast once"| Branded["CustomerId (string & brand)"]
    Ctor -->|invalid| Err["error or Result.failure"]
    Branded --> Consumer["issueRefund(customerId: CustomerId, ...)"]
    Branded -.->|"widens freely"| Str["string APIs: logging, SQL params, JSON"]
    Raw -. "rejected by compiler" .-> Consumer
```

Los datos en bruto entran en el borde como cadenas y números simples. El constructor es la puerta: revisa la entrada y, solo si tiene éxito, afirma el tipo con marca. Los consumidores declaran parámetros con marca, así que el compilador rechaza cualquier intento de pasar valores en bruto o con otra marca. Los valores con marca se amplían a su tipo base sin ceremonia, lo que los mantiene compatibles con el registro, los controladores de bases de datos y los serializadores.

## Ejemplo

La utilidad de marca y los tipos del dominio:

```typescript
declare const brand: unique symbol;

// The tag is a set of names, so brands can be stacked.
export type Brand<T, Name extends string> = T & { readonly [brand]: { readonly [K in Name]: true } };

export type CustomerId = Brand<string, "CustomerId">;
export type OrderId = Brand<string, "OrderId">;
export type Cents = Brand<number, "Cents">;
export type EmailAddress = Brand<string, "EmailAddress">;
export type VerifiedEmail = Brand<EmailAddress, "Verified">;

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function parseCustomerId(raw: string): CustomerId {
  if (!UUID.test(raw)) throw new TypeError(`Invalid customer id: ${raw}`);
  return raw.toLowerCase() as CustomerId;
}

export function parseOrderId(raw: string): OrderId {
  if (!UUID.test(raw)) throw new TypeError(`Invalid order id: ${raw}`);
  return raw.toLowerCase() as OrderId;
}

export function toCents(amount: number): Cents {
  if (!Number.isSafeInteger(amount) || amount < 0) {
    throw new RangeError(`Amount must be a non-negative whole number of cents, got ${amount}`);
  }
  return amount as Cents;
}

export const dollarsToCents = (dollars: number): Cents => toCents(Math.round(dollars * 100));

export const addCents = (a: Cents, b: Cents): Cents => (a + b) as Cents;

export function parseEmail(raw: string): EmailAddress {
  const trimmed = raw.trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)) throw new TypeError(`Invalid email: ${raw}`);
  return trimmed as EmailAddress;
}

// Only the verification flow can produce this brand.
export function markVerified(email: EmailAddress, tokenMatched: boolean): VerifiedEmail | undefined {
  return tokenMatched ? (email as VerifiedEmail) : undefined;
}
```

El servicio de reembolsos ahora declara lo que necesita, y el compilador se lo exige a quienes llaman:

```typescript
interface Order {
  id: OrderId;
  customerId: CustomerId;
  totalCents: Cents;
  refundedCents: Cents;
}

declare function loadOrder(id: OrderId): Promise<Order>;
declare function sendReceipt(to: VerifiedEmail, body: string): Promise<void>;

export async function issueRefund(customerId: CustomerId, orderId: OrderId, amount: Cents): Promise<Cents> {
  const order = await loadOrder(orderId);
  if (order.customerId !== customerId) throw new Error("Order does not belong to customer");
  const refunded = addCents(order.refundedCents, amount);
  if (refunded > order.totalCents) throw new RangeError("Refund exceeds order total");
  return refunded;
}

// At the HTTP edge, raw input is parsed exactly once.
export async function handleRefundRequest(body: { customerId: string; orderId: string; amount: number }) {
  const customerId = parseCustomerId(body.customerId);
  const orderId = parseOrderId(body.orderId);
  const amount = dollarsToCents(body.amount);

  await issueRefund(customerId, orderId, amount); // compiles

  // @ts-expect-error: OrderId is not assignable to CustomerId
  await issueRefund(orderId, customerId, amount);

  // @ts-expect-error: a raw number is not Cents
  await issueRefund(customerId, orderId, 49.99);

  console.log(`refund for order ${orderId}`); // branded values widen to string freely
}

const email = parseEmail("Ada@Example.com");
// @ts-expect-error: an unverified address cannot receive receipts
await sendReceipt(email, "Your refund is on its way");
```

Fíjate en lo que no cambió: `orderId` sigue siendo una cadena en tiempo de ejecución, así que funciona en las plantillas literales, como clave de un `Map`, en los parámetros de SQL y en la salida de `JSON.stringify`. El costo del patrón está completamente en el verificador de tipos.

## Cuándo usarlo

- Varios identificadores comparten una representación (UUID, claves numéricas de bases de datos, slugs) y pasar el equivocado sería un error silencioso que corrompe datos.
- Las cantidades tienen unidades o escalas que no deben mezclarse: centavos contra dólares, milisegundos contra segundos, metros contra pies.
- Un valor se validó o se normalizó (un correo recortado y en minúsculas; un fragmento de HTML saneado; una ruta de archivo absoluta) y quieres que el código posterior dependa de eso sin volver a revisar.
- Necesitas tipos distintos en TypeScript u otro lenguaje con tipado estructural, y las clases envoltorio estorbarían a la serialización, la igualdad o el rendimiento.
- Estás construyendo sobre una biblioteca de esquemas como Zod o Effect Schema, que puede producir tipos con marca directamente a partir del análisis.

## Cuándo no usarlo

- El valor necesita comportamiento y varios campos (un monto de dinero con una moneda, un rango de fechas). Usa una clase o un registro según el patrón [Objeto de valor](../objeto-de-valor/); una marca sobre un primitivo no puede llevar métodos.
- Tu lenguaje ya tiene tipos nominales reales o newtypes (Haskell, Rust, Kotlin, F#). Usa la característica nativa en lugar de una emulación.
- No vale la pena hacer cumplir la distinción. Marcar cada cadena en un script pequeño agrega fricción y conversiones forzadas sin atrapar errores reales.
- No puedes controlar la construcción. Si los valores llegan mediante docenas de conversiones `as` sin revisar, la marca da una falsa confianza; arregla primero la frontera.
- Necesitas la distinción en tiempo de ejecución, por ejemplo, para despachar según el tipo de ID en un procesador de registros. Las marcas desaparecen después de la compilación; usa un [Tipo de datos algebraico](../tipo-de-datos-algebraico/) con etiqueta o un formato de cadena con prefijo en su lugar.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Atrapa los argumentos invertidos y las confusiones de unidades en tiempo de compilación | Solo es tan fuerte como la disciplina alrededor de `as`; una conversión perdida falsifica una marca |
| Sin costo en tiempo de ejecución: los valores siguen siendo primitivos | Las marcas desaparecen en tiempo de ejecución, así que los datos deserializados deben volver a analizarse |
| Los valores siguen siendo compatibles con las API de cadenas y números | Los mensajes de error de los tipos con marca pueden ser largos y confusos para las personas nuevas |
| Registra la validación en el tipo, así que las revisiones no se repiten | Las operaciones aritméticas y de cadenas devuelven el tipo base, lo que requiere volver a marcar |
| Las firmas se documentan solas | Otro concepto que el equipo debe aprender, con varias codificaciones que compiten |

La tensión central está entre la seguridad y la fricción. Cada marca crea una frontera que los datos en bruto deben cruzar mediante un constructor, que es exactamente el punto. También significa más ceremonia en cada borde: manejadores HTTP, mapeadores de bases de datos, datos de prueba. Marca los tipos donde una confusión costaría dinero o datos reales (identificadores, dinero, unidades, cadenas sensibles para la seguridad), y deja en paz las cadenas incidentales. Mantén las conversiones en un módulo por marca para que una búsqueda de código de `as CustomerId` devuelva un puñado de líneas que puedas auditar.

## Notas de implementación

- **Elige una codificación y apégate a ella.** Las variantes comunes incluyen `string & { __brand: "X" }`, `string & { readonly [brand]: "X" }` y la forma de conjunto apilable que se usa arriba. La clave `unique symbol` evita colisiones con propiedades reales e impide que alguien escriba un objeto literal que satisfaga la marca. Fíjate en que dos marcas que usan una sola clave con tipo literal se intersecarían en un tipo imposible, que es por lo que el ejemplo usa un conjunto de nombres.
- **Marca en la frontera, no adentro.** Analiza la entrada en bruto en los manejadores HTTP, los consumidores de colas y los mapeadores de repositorios. Dentro del dominio, las funciones deberían aceptar tipos con marca y nunca hacer conversiones forzadas.
- **Vuelve a marcar después de las operaciones.** `a + b` sobre dos valores `Cents` produce un `number`. Proporciona pequeños auxiliares como `addCents` para que la aritmética se quede en el mundo con marca.
- **Cuida la serialización.** `JSON.parse` devuelve cadenas simples. Las bibliotecas de esquemas ayudan aquí: `.brand()` de Zod y el módulo `Brand` de Effect validan y marcan en un solo paso.
- **Datos de prueba.** Proporciona auxiliares de prueba (`aCustomerId()`) que pasen por el constructor real, en lugar de esparcir `as CustomerId` por los archivos de prueba.
- **Pon lint a la válvula de escape.** Una regla de lint o una lista de revisión de código que señale `as <BrandedType>` fuera de los módulos constructores mantiene honesta la garantía.

## Usos conocidos

- Zod proporciona `.brand<"Name">()` en los esquemas, así que un análisis exitoso devuelve un tipo con marca.
- Effect (la biblioteca de TypeScript) incluye un módulo `Brand` con marcas nominales y refinadas, documentado en su guía "Branded Types".
- io-ts admite códecs con marca que combinan una revisión en tiempo de ejecución con un tipo estático con marca.
- La declaración `newtype` de Haskell, el modismo newtype de struct de tupla de Rust, las clases de valor de Kotlin y las uniones de un solo caso de F# proporcionan la misma garantía de forma nativa, normalmente sin costo en tiempo de ejecución.
- Los alias de tipo opacos de Flow esconden el tipo subyacente fuera del módulo que los define, una versión a nivel del lenguaje de la misma idea.

## Patrones relacionados

- [Constructor inteligente](../constructor-inteligente/): la puerta que crea los valores con marca; la marca hace distinto el tipo, el constructor inteligente lo hace confiable.
- [Analiza, no valides](../analiza-no-valides/): el principio detrás de marcar los datos validados, convirtiendo una revisión en un tipo del que el código posterior puede depender.
- [Objeto de valor](../objeto-de-valor/): la alternativa más pesada cuando el concepto necesita comportamiento, varios campos o identidad de tipo en tiempo de ejecución.
- [Obsesión por los primitivos](../obsesión-por-los-primitivos/): el mal olor que los tipos con marca eliminan de forma barata.
- [Tipado con cadenas](../tipado-con-cadenas/): un mal olor primo cercano; las marcas les dan significado a las cadenas que deben seguir siendo cadenas.
- [Haz irrepresentables los estados ilegales](../haz-irrepresentables-los-estados-ilegales/): las marcas son una de las herramientas más ligeras para este principio.
- [Estado de tipo](../estado-de-tipo/): usa etiquetas fantasma de forma parecida para rastrear el estado de un objeto, como verificado contra no verificado.
- [Tipo de datos algebraico](../tipo-de-datos-algebraico/): la elección correcta cuando la distinción debe sobrevivir hasta el tiempo de ejecución.

## Referencias y lecturas adicionales

- Wikipedia, "Newtype". <https://en.wikipedia.org/wiki/Newtype>
- Wikipedia, "Nominal type system". <https://en.wikipedia.org/wiki/Nominal_type_system>
- Manual de TypeScript, "Type Compatibility". Explica el tipado estructural que hace necesarias las marcas. <https://www.typescriptlang.org/docs/handbook/type-compatibility.html>
- HaskellWiki, "Newtype". <https://wiki.haskell.org/Newtype>
- Alexis King, "Parse, don't validate", 2019. <https://lexi-lambda.github.io/blog/2019/11/05/parse-don-t-validate/>
- Scott Wlaschin, *Domain Modeling Made Functional*, Pragmatic Bookshelf, 2018. Capítulos sobre los tipos simples y los valores restringidos. <https://pragprog.com/titles/swdddf/domain-modeling-made-functional/>
- Documentación de Zod, "Defining schemas", sección sobre los tipos con marca. <https://zod.dev/api>
- Documentación de Effect, "Branded Types". <https://effect.website/docs/code-style/branded-types/>
