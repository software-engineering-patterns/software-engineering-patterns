---
title: Integrar variable
slug: integrar-variable
category: refactorings
kind: refactoring
summary: Reemplaza las referencias a una variable local con la expresión que se le asignó, y después quita la variable, cuando su nombre no dice más que la expresión.
aliases:
  - Integrar temporal
  - Inline Variable
  - Inline Temp
tags:
  - refactoring
  - readability
  - expressions
  - local-variables
related:
  - extraer-variable
  - integrar-función
  - reemplazar-temporal-con-consulta
  - dividir-variable
  - extraer-función
  - nombre-misterioso
  - función-larga
---
# Integrar variable

## Resumen

Integrar variable reemplaza cada uso de una variable local con la expresión que se le asignó y después borra la variable. La usas cuando el nombre de la variable no comunica nada que la expresión no diga ya, o cuando la variable estorba a otra refactorización como [Extraer función](../extraer-función/). Es la inversa de [Extraer variable](../extraer-variable/). La primera edición de *Refactoring* de Martin Fowler la llamaba Inline Temp (integrar temporal), porque esas variables suelen ser temporales.

## Motivación

Las variables locales son baratas, y nombrar las cosas normalmente es bueno. Pero algunas variables son ruido. `const status = response.status; if (status === 404)` introduce un nombre idéntico a la expresión que guarda. `const result = computeTotal(order); return result;` le da al valor un nombre que significa «lo que estoy por devolver», cosa que ya dice la palabra clave `return`. Cada variable así es una línea más que leer, un nombre más que tener en la cabeza y un lugar más donde una edición posterior puede reasignar o sombrear algo por accidente.

Hay dos razones generales para integrar una variable:

- **El nombre no añade nada.** Cuando la expresión es corta y su significado es claro, una variable es un salto extra. `order.isPriority` es tan legible como `isPriority`, y el acceso a la propiedad ya es un nombre. Las variables llamadas `result`, `tmp`, `data` o una casi copia de la expresión son los sospechosos habituales; ver [Nombre misterioso](../nombre-misterioso/).
- **La variable bloquea otra refactorización.** Las locales son lo que hace incómoda a [Extraer función](../extraer-función/). Un fragmento que lee cinco variables locales necesita cinco parámetros al extraerse. Si algunas de esas locales son solo alias de una expresión sobre un parámetro, integrarlas reduce la lista de cosas que la función nueva tiene que recibir. Fowler empareja Integrar variable con [Reemplazar temporal con consulta](../reemplazar-temporal-con-consulta/) por esta razón: las dos quitan locales para que el código de alrededor se pueda dividir con más facilidad.

Kent Beck hace una observación relacionada sobre la legibilidad en *Tidy First?*: las limpiezas van en las dos direcciones. A veces añades una variable explicativa, a veces quitas una, y la prueba siempre es si la siguiente persona que lee entiende el código más rápido.

Integrar variable es un cambio puramente local. Nunca afecta a los llamadores, no cambia ninguna interfaz y, en un lenguaje de tipado estático con buen soporte de herramientas, es tan segura como puede serlo una refactorización. La mayor parte del riesgo está en una pregunta: ¿evaluar la expresión en el punto de uso produce el mismo valor que producía en el punto de declaración?

## Mecánica

1. **Verifica que el lado derecho no tenga efectos secundarios y sea estable.** La expresión se va a evaluar en cada lugar donde se usaba la variable, posiblemente varias veces y posiblemente más tarde que antes. Eso es seguro cuando la expresión tiene [transparencia referencial](https://en.wikipedia.org/wiki/Referential_transparency), como la lectura de una propiedad de un objeto que nada muta o un cálculo puro. No es seguro para una función que muta estado, lee un reloj (`Date.now()`), genera un identificador (`crypto.randomUUID()`), hace una llamada de red o espera una promesa.
2. **Verifica que las entradas no cambien entre la declaración y el uso.** Si la variable captura `cart.items.length` y después el código añade a `cart.items` antes de leer la variable, integrar cambia el valor. Busca asignaciones y llamadas que muten en medio.
3. **Si la variable no es ya inmutable, hazla inmutable y prueba.** En TypeScript, cambia `let` por `const`. Si el compilador se queja, la variable se asigna más de una vez, y necesitas primero [Dividir variable](../dividir-variable/), o no es candidata.
4. **Reemplaza la primera referencia con el lado derecho.** Envuélvelo en paréntesis si la precedencia de operadores pudiera cambiar su significado en la nueva posición (por ejemplo, al integrar `a + b` en `x * total`).
5. **Prueba.**
6. **Repite con cada referencia restante.**
7. **Quita la declaración y la asignación.** Vuelve a probar.

Los editores pueden automatizar la mayor parte de esto. Las versiones recientes de TypeScript incluyen una acción de código «Inline variable», disponible en Visual Studio Code y en otros editores que usan el servicio de lenguaje de TypeScript, y los IDEs de JetBrains tienen un equivalente desde hace años. La herramienta gestiona los paréntesis y las referencias; tú todavía tienes que juzgar los efectos secundarios y la mutación, que la herramienta no puede ver.

## Ejemplo

Esta es una función de un servicio de pagos que decide si un pago con tarjeta necesita una revisión manual.

```typescript
interface Payment {
  id: string;
  amountCents: number;
  currency: "USD" | "EUR" | "GBP";
  cardCountry: string;
  billingCountry: string;
  customerAgeDays: number;
}

const HIGH_VALUE_THRESHOLD_CENTS = 100_000;
const NEW_CUSTOMER_DAYS = 30;

export function needsManualReview(payment: Payment): boolean {
  const amount = payment.amountCents;
  const cardCountry = payment.cardCountry;
  const billingCountry = payment.billingCountry;
  const countryMismatch = cardCountry !== billingCountry;
  const isHighValue = amount >= HIGH_VALUE_THRESHOLD_CENTS;
  const age = payment.customerAgeDays;
  const isNewCustomer = age < NEW_CUSTOMER_DAYS;
  const result = isHighValue && (countryMismatch || isNewCustomer);
  return result;
}
```

Algunas de estas variables explican la regla: `countryMismatch`, `isHighValue` e `isNewCustomer` nombran hechos que la expresión final combina. Otras solo copian una propiedad a un nombre más corto (`amount`, `cardCountry`, `billingCountry`, `age`), y `result` existe solo para devolverse.

**Paso 1: integra los alias.** Cada alias lee una propiedad de `payment`, un objeto simple que nada en esta función muta. Las lecturas son puras y estables, así que reemplaza cada referencia con el acceso a la propiedad y borra la declaración.

```typescript
export function needsManualReview(payment: Payment): boolean {
  const countryMismatch = payment.cardCountry !== payment.billingCountry;
  const isHighValue = payment.amountCents >= HIGH_VALUE_THRESHOLD_CENTS;
  const isNewCustomer = payment.customerAgeDays < NEW_CUSTOMER_DAYS;
  const result = isHighValue && (countryMismatch || isNewCustomer);
  return result;
}
```

Fíjate en que `payment.amountCents` es más claro que `amount`: lleva la unidad, que el alias había perdido.

**Paso 2: integra la variable de retorno.** `result` se asigna una vez y se devuelve de inmediato.

```typescript
export function needsManualReview(payment: Payment): boolean {
  const countryMismatch = payment.cardCountry !== payment.billingCountry;
  const isHighValue = payment.amountCents >= HIGH_VALUE_THRESHOLD_CENTS;
  const isNewCustomer = payment.customerAgeDays < NEW_CUSTOMER_DAYS;
  return isHighValue && (countryMismatch || isNewCustomer);
}
```

Aquí nos detenemos. Las tres variables restantes son variables explicativas en el sentido de [Extraer variable](../extraer-variable/): cada una nombra un hecho del que habla el negocio, e integrarlas volvería a poner las comparaciones en una sola línea densa.

```typescript
const flagged = needsManualReview({
  id: "PAY-88123",
  amountCents: 245_000,
  currency: "USD",
  cardCountry: "BR",
  billingCountry: "US",
  customerAgeDays: 400,
});
console.log(flagged); // true: high value with a country mismatch
```

**Cuando integrar sería un bug.** Considera este fragmento del mismo servicio:

```typescript
interface AuditEvent {
  id: string;
  occurredAt: number;
  paymentId: string;
  action: "authorized" | "captured";
}

declare function auditLog(event: AuditEvent): void;
declare function sendToProcessor(paymentId: string, idempotencyKey: string): Promise<void>;

export async function capture(payment: Payment): Promise<void> {
  const idempotencyKey = crypto.randomUUID();
  const capturedAt = Date.now();
  await sendToProcessor(payment.id, idempotencyKey);
  auditLog({ id: idempotencyKey, occurredAt: capturedAt, paymentId: payment.id, action: "captured" });
}
```

Integrar `idempotencyKey` generaría dos identificadores distintos, así que el registro de auditoría ya no coincidiría con la solicitud que se le envió al procesador, y un reintento perdería su garantía de [idempotencia](https://en.wikipedia.org/wiki/Idempotence). Integrar `capturedAt` registraría la hora después de la llamada de red en lugar de antes. Las dos variables parecen candidatas (una sola asignación, una expresión simple) y las dos se tienen que quedar. Este es el juicio que la herramienta no puede hacer por ti.

## Cuándo usarlo

- **Cuando la variable es un alias de una expresión corta y clara.** Copiar `order.customerId` a `customerId` rara vez ayuda; el acceso a la propiedad ya nombra el valor.
- **Cuando una variable existe solo para devolverse o pasarse de inmediato.** `const result = f(); return result;` tiene una línea de más.
- **Cuando una variable estorba a Extraer función.** Integra las locales que son alias de parámetros para que la función extraída necesite menos entradas.
- **Cuando el nombre de la variable es peor que la expresión.** Una expresión como `invoice.dueDate < today` le gana a una variable llamada `flag` o `check`.
- **Cuando limpias después de otra refactorización.** Mover lógica a otro sitio a menudo deja atrás una variable que guarda el resultado de una llamada que se usa una vez; intégrala.
- **Cuando deshaces un Extraer variable que no ayudó.** Si el nombre extraído resultó no ser más claro que la expresión, vuelve a poner la expresión.

## Cuándo no usarlo

- **Cuando la expresión tiene efectos secundarios o no es determinista.** Las llamadas que mutan estado, leen el reloj, generan valores aleatorios o hacen entrada y salida tienen que ejecutarse exactamente una vez, en el lugar donde se ejecutaban antes.
- **Cuando las entradas cambian entre la declaración y el uso.** Una instantánea tomada antes de una mutación es un valor distinto de la expresión leída después.
- **Cuando la variable nombra un hecho con significado.** Si el nombre enuncia un concepto del negocio (`isOverdue`, `remainingCapacity`), está haciendo trabajo. Consérvala, o promuévela a función con [Reemplazar temporal con consulta](../reemplazar-temporal-con-consulta/).
- **Cuando la expresión es cara y se usa varias veces.** Integrar una búsqueda en la base de datos o un cálculo grande en el cuerpo de un bucle multiplica su coste. Conserva la variable, o memoiza de forma deliberada.
- **Cuando la variable se asigna más de una vez.** Integrar solo es seguro con una sola asignación. Usa primero [Dividir variable](../dividir-variable/) si la variable tiene varios papeles.
- **Cuando la variable guarda el resultado de un `await`.** Integrar un valor esperado cambia cuándo, y cuántas veces, ocurre el trabajo asíncrono.

## Refactorización inversa

[Extraer variable](../extraer-variable/) es la inversa. Toma una expresión y la nombra con una variable local. Las dos se usan a menudo una tras otra: extrae variables para entender una expresión enredada, y después integra las que resultaron ser ruido en cuanto la estructura es clara.

## Patrones relacionados

- [Extraer variable](../extraer-variable/): la inversa; nombra una expresión con una variable local.
- [Integrar función](../integrar-función/): el mismo movimiento a nivel de función, para una función cuyo cuerpo es tan claro como su nombre.
- [Reemplazar temporal con consulta](../reemplazar-temporal-con-consulta/): quita una temporal convirtiéndola en una llamada a función; prefiérela cuando vale la pena conservar y compartir el nombre.
- [Dividir variable](../dividir-variable/): desenreda una variable con varias asignaciones para que cada una se pueda integrar o renombrar.
- [Extraer función](../extraer-función/): integrar locales a menudo hace posible la extracción.
- [Nombre misterioso](../nombre-misterioso/): los nombres de variables vagos son una señal fuerte para integrar o renombrar.
- [Función larga](../función-larga/): las funciones largas acumulan locales que bloquean la descomposición.

## Referencias y lecturas adicionales

- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, 2.ª edición, Addison-Wesley, 2018. El capítulo 6 cubre Inline Variable junto con Extract Variable. <https://martinfowler.com/books/refactoring.html>
- Martin Fowler, «Inline Variable», catálogo de Refactoring, refactoring.com. <https://refactoring.com/catalog/inlineVariable.html>
- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, 1.ª edición (con Kent Beck, John Brant, William Opdyke y Don Roberts), Addison-Wesley, 1999. La entrada original de «Inline Temp».
- Kent Beck, *Tidy First? A Personal Exercise in Empirical Software Design*, O'Reilly Media, 2023. Limpiezas pequeñas y reversibles, y la idea de que cada una puede ir en cualquier dirección.
- Steve McConnell, *Code Complete*, 2.ª edición, Microsoft Press, 2004. El capítulo 10, «General Issues in Using Variables», sobre el ámbito, la persistencia y el uso de cada variable para un solo propósito.
- William F. Opdyke, *Refactoring Object-Oriented Frameworks*, tesis doctoral, University of Illinois at Urbana-Champaign, 1992. Un tratamiento formal pionero de las precondiciones que hacen que las refactorizaciones preserven el comportamiento.
- Documentación de Visual Studio Code, «Refactoring». <https://code.visualstudio.com/docs/editing/refactoring>
- Wikipedia, «Referential transparency», la propiedad que hace segura de integrar una expresión. <https://en.wikipedia.org/wiki/Referential_transparency>
