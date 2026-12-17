---
title: Tipado con cadenas
slug: tipado-con-cadenas
category: anti-patterns
kind: anti-pattern
summary: Valores que tienen estructura, reglas o un conjunto fijo de opciones se pasan como cadenas simples, así que el sistema de tipos no puede detectar los errores y cada consumidor debe volver a analizarlos y validarlos.
aliases:
  - Código tipado con cadenas
  - Tipado por cadenas
  - Cadenas mágicas
  - Stringly Typed
  - Stringly-typed code
  - String typing
  - Magic strings
tags:
  - type-safety
  - domain-modeling
  - typescript
  - maintainability
related:
  - obsesión-por-los-primitivos
  - objeto-de-valor
  - tipo-con-marca
  - analiza-no-valides
  - tipo-de-datos-algebraico
  - reemplazar-primitivo-con-objeto
  - constructor-inteligente
  - número-mágico
---
# Tipado con cadenas

## Resumen

El código tipado con cadenas usa `string` donde corresponde un tipo más específico: estados de pedidos, códigos de moneda, identificadores, fechas, importes de dinero, nombres de eventos, claves de configuración, incluso listas codificadas como texto separado por comas. Cada uno de estos tiene reglas (un conjunto fijo de valores, un formato, un significado distinto al de otras cadenas), pero como cadenas simples son intercambiables a los ojos del compilador. Los errores tipográficos compilan, los argumentos se intercambian en silencio, y el código de análisis y validación se duplica en cada lugar donde se usa el valor.

## También conocido como

El término en inglés, «stringly typed», es un juego de palabras con «strongly typed» (ver [tipado fuerte y débil](https://en.wikipedia.org/wiki/Strong_and_weak_typing)). Jeff Atwood incluyó «Stringly Typed» en su publicación de 2012 en Coding Horror «New Programming Jargon», una lista de términos aportados por la comunidad de la red de Stack Exchange, y le dio el crédito de la entrada a Mark Simpson. Una idea muy relacionada es la [cadena mágica](https://en.wikipedia.org/wiki/Magic_string): un literal con un significado especial disperso por el código, la contraparte en cadenas de un [Número mágico](../número-mágico/).

## Síntomas

- **Funciones cuyos parámetros son todos cadenas.** `createShipment(orderId: string, carrier: string, service: string, weight: string, shipDate: string)`.
- **El mismo literal escrito en muchos lugares.** `"pending_payment"` aparece en veinte archivos, y uno de ellos dice `"pending-payment"`.
- **Análisis en cada uso.** `parseFloat(order.total)`, `new Date(sub.renewsAt)`, `tags.split(",")` repetidos en cada consumidor.
- **Estructura codificada dentro de las cadenas.** `"US:CA:94107"` para la clave de una dirección, `"admin|billing|support"` para los roles, `"2026-Q4"` que alguien divide por el guion.
- **Bugs de argumentos intercambiados.** Un ID de cliente que se pasa donde se esperaba un ID de pedido, detectado solo en producción porque ambos son `string`.
- **Switches sobre cadenas con una rama predeterminada que esconde los errores tipográficos.** `switch (event.type)` con un `default: break;` que ignora en silencio `"order.shiped"`.
- **Diccionarios usados como objetos.** `Record<string, string>` para datos con una forma conocida, leídos con `settings["retryCount"]`.

## Causas

- **Las cadenas son el mínimo común denominador.** HTTP, JSON (JavaScript Object Notation), CSV, las variables de entorno y las columnas de las bases de datos te entregan cadenas, y el camino de menor resistencia es dejarlas como cadenas.
- **Los tipos parecen ceremonia.** Declarar una unión o un objeto de valor para «solo un estado» parece excesivo en el momento.
- **Descubrimiento tardío de la estructura.** Un campo empieza como texto libre, después adquiere reglas («debe ser uno de estos cinco»), y nadie revisa su tipo.
- **Formatos de serialización que se filtran hacia dentro.** La forma de la carga útil JSON pasa a ser la forma del modelo de dominio.
- **Hábitos de los lenguajes dinámicos.** En los lenguajes sin tipos estáticos, usar cadenas para todo cuesta menos, y el hábito se traslada a TypeScript.
- **La flexibilidad como objetivo.** «Quizá necesitemos estados nuevos después, así que dejémoslo como cadena» cambia una seguridad conocida por una flexibilidad especulativa.

## Consecuencias

- **Los errores compilan.** Un estado mal escrito, un ID intercambiado o un código de moneda en minúsculas pasa la verificación de tipos y falla en tiempo de ejecución o, peor, no falla y guarda datos malos.
- **La validación se duplica y es inconsistente.** Cada consumidor verifica (o se le olvida verificar) el formato, y las verificaciones se van separando.
- **Refactorizar es buscar y reemplazar.** Renombrar un estado significa buscar con grep un literal y esperar haber encontrado cada variante, incluidas las que se construyen concatenando.
- **Se pierde el soporte del IDE (entorno de desarrollo integrado).** Sin autocompletado, sin «buscar todas las referencias», sin verificaciones de exhaustividad.
- **Bugs de precisión y de configuración regional.** El dinero como `"19.99"` pasa por `parseFloat`, adquiere el redondeo de la coma flotante y se vuelve a romper en una configuración regional que escribe `"19,99"`.
- **Huecos de seguridad.** Las cadenas que cargan estructura, como fragmentos de SQL, rutas de archivos o HTML, invitan a la inyección cuando se concatenan en lugar de construirse a partir de partes tipadas.

## Ejemplo

Un servicio de preparación de pedidos crea envíos y reacciona a los eventos de los pedidos. Todo es una cadena.

```typescript
interface Shipment {
  orderId: string;
  carrier: string; // "ups" | "fedex" | "usps" ... by convention
  service: string; // "ground" | "2day" | "overnight"
  weightKg: string;
  shipDate: string; // "YYYY-MM-DD", hopefully
  status: string;
}

declare const db: { insertShipment(s: Shipment): Promise<void>; customerForOrder(orderId: string): Promise<string> };
declare const notify: (customerId: string, template: string) => Promise<void>;

export async function createShipment(orderId: string, customerId: string, carrier: string, service: string, weight: string, shipDate: string) {
  if (!["ups", "fedex", "usps"].includes(carrier.toLowerCase())) throw new Error("bad carrier");
  const kg = parseFloat(weight);
  if (Number.isNaN(kg)) throw new Error("bad weight");
  await db.insertShipment({ orderId, carrier: carrier.toLowerCase(), service, weightKg: String(kg), shipDate, status: "created" });
  await notify(customerId, "shipment_created");
}

export async function onOrderEvent(event: { type: string; orderId: string }) {
  switch (event.type) {
    case "order.paid":
      // Arguments in the wrong order: customer ID and order ID are both strings.
      await createShipment(await db.customerForOrder(event.orderId), event.orderId, "UPS", "2-day", "1.5", "12/11/2026");
      break;
    case "order.canceld": // typo: never matches
      break;
    default:
      break;
  }
}
```

Esto compila sin ninguna advertencia, y contiene cuatro bugs. Los ID del cliente y del pedido están intercambiados. El servicio `"2-day"` no coincide con el `"2day"` que espera la integración con la empresa de mensajería. La fecha está en formato estadounidense de mes/día, no en el formato ISO 8601 que supone la columna de la base de datos. Y los pedidos cancelados nunca se gestionan, porque `"order.canceld"` nunca coincide con el tipo de evento real. Cada bug lo va a encontrar un cliente.

## Solución refactorizada

Dale a cada concepto un tipo que codifique sus reglas, y convierte las cadenas en esos tipos una sola vez, en el borde del sistema. Dentro, el código trabaja solo con los tipos precisos. Esto es [Analiza, no valides](../analiza-no-valides/) aplicado a los valores de todos los días.

**Los conjuntos cerrados pasan a ser uniones de literales.** Las uniones de literales de cadena de TypeScript mantienen legible el formato de red y te dan autocompletado y verificaciones de exhaustividad.

**Los identificadores pasan a ser tipos con marca.** Un [Tipo con marca](../tipo-con-marca/) le añade a una cadena una etiqueta en tiempo de compilación, así que `OrderId` y `CustomerId` no se pueden intercambiar, sin coste en tiempo de ejecución.

**Los valores estructurados pasan a ser objetos.** Los pesos, las fechas y el dinero pasan a ser un [Objeto de valor](../objeto-de-valor/) o tipos integrados adecuados, creados mediante un [Constructor inteligente](../constructor-inteligente/) que rechaza la entrada inválida.

**Los tipos de eventos pasan a ser una unión discriminada**, un [Tipo de datos algebraico](../tipo-de-datos-algebraico/), así que el compilador conoce cada caso.

```typescript
type Brand<T, B extends string> = T & { readonly __brand: B };
export type OrderId = Brand<string, "OrderId">;
export type CustomerId = Brand<string, "CustomerId">;

export const carriers = ["ups", "fedex", "usps"] as const;
export type Carrier = (typeof carriers)[number];
export type ServiceLevel = "ground" | "two-day" | "overnight";

export interface Weight { readonly grams: number }
export type IsoDate = Brand<string, "IsoDate">; // YYYY-MM-DD

export type ParseResult<T> = { ok: true; value: T } | { ok: false; error: string };

export function parseCarrier(raw: string): ParseResult<Carrier> {
  const v = raw.trim().toLowerCase();
  return (carriers as readonly string[]).includes(v) ? { ok: true, value: v as Carrier } : { ok: false, error: `unknown carrier "${raw}"` };
}

export function parseWeightKg(raw: string): ParseResult<Weight> {
  const kg = Number(raw);
  return Number.isFinite(kg) && kg > 0 ? { ok: true, value: { grams: Math.round(kg * 1000) } } : { ok: false, error: `invalid weight "${raw}"` };
}

export function parseIsoDate(raw: string): ParseResult<IsoDate> {
  const valid = /^\d{4}-\d{2}-\d{2}$/.test(raw) && !Number.isNaN(Date.parse(raw));
  return valid ? { ok: true, value: raw as IsoDate } : { ok: false, error: `expected YYYY-MM-DD, got "${raw}"` };
}

type ShipmentStatus = "created" | "label-printed" | "in-transit" | "delivered";
interface Shipment { orderId: OrderId; carrier: Carrier; service: ServiceLevel; weight: Weight; shipDate: IsoDate; status: ShipmentStatus }

declare const db: { insertShipment(s: Shipment): Promise<void>; customerForOrder(id: OrderId): Promise<CustomerId>; cancelShipments(id: OrderId): Promise<void> };
type NotificationTemplate = "shipment-created" | "shipment-canceled";
declare const notify: (customerId: CustomerId, template: NotificationTemplate) => Promise<void>;

export async function createShipment(orderId: OrderId, customerId: CustomerId, carrier: Carrier, service: ServiceLevel, weight: Weight, shipDate: IsoDate) {
  await db.insertShipment({ orderId, carrier, service, weight, shipDate, status: "created" });
  await notify(customerId, "shipment-created");
}

export type OrderEvent =
  | { type: "order.paid"; orderId: OrderId; weight: Weight; shipDate: IsoDate }
  | { type: "order.canceled"; orderId: OrderId };

export async function onOrderEvent(event: OrderEvent): Promise<void> {
  switch (event.type) {
    case "order.paid": {
      const customerId = await db.customerForOrder(event.orderId);
      // Swapping orderId and customerId here is now a compile error.
      await createShipment(event.orderId, customerId, "ups", "two-day", event.weight, event.shipDate);
      return;
    }
    case "order.canceled":
      await db.cancelShipments(event.orderId);
      return;
    default: {
      const unreachable: never = event; // adding an event type without handling it fails to compile
      throw new Error(`unhandled event ${JSON.stringify(unreachable)}`);
    }
  }
}

// Usage at the boundary, where raw strings arrive from a message queue.
const weight = parseWeightKg("1.5");
const date = parseIsoDate("2026-12-11");
if (weight.ok && date.ok) {
  await onOrderEvent({ type: "order.paid", orderId: "ord_9QX2" as OrderId, weight: weight.value, shipDate: date.value });
}
```

Los cuatro bugs del original ahora son errores de compilación o se rechazan en la frontera. El formato de red puede seguir tipado con cadenas (JSON no tiene otra opción), pero las cadenas se detienen en el analizador. En un servicio real, una biblioteca de validación de esquemas en el consumidor de mensajes produciría directamente valores `OrderEvent`.

Al hacer esto en TypeScript surgen unas cuantas decisiones:

- **¿Uniones o enums?** Las uniones de literales de cadena se borran en tiempo de compilación, se serializan como ellas mismas y funcionan bien con JSON. Las declaraciones `enum` de TypeScript generan objetos en tiempo de ejecución y tienen algunos comportamientos sorprendentes, así que muchos equipos prefieren un array `const` más una unión derivada, como con `carriers` arriba, lo que además te da una lista en tiempo de ejecución para validar.
- **Las marcas son solo de tiempo de compilación.** Un cast como `"ord_9QX2" as OrderId` se salta la verificación, así que mantén los casts dentro de los analizadores y de los fixtures de prueba. Si un identificador además tiene una regla de formato, verifícala en el analizador antes del cast.
- **Las verificaciones en tiempo de ejecución siguen importando.** Los tipos desaparecen cuando el programa se ejecuta. Todo lo que llega de fuera (cuerpos HTTP, mensajes de colas, variables de entorno, filas de la base de datos) debe pasar por un analizador, o los tipos son una ficción amable.
- **Mantén pequeño el objeto de valor.** Un `Weight` con gramos y un par de métodos de conversión basta. El objetivo es hacer que los valores inválidos no se puedan representar, no construir una biblioteca de unidades.

Haz el cambio de forma incremental. Empieza con el concepto que causa más bugs, a menudo los identificadores o los estados. Introduce el tipo, usa [Reemplazar primitivo con objeto](../reemplazar-primitivo-con-objeto/) en un punto de llamada, y después deja que el compilador te lleve al resto. Los [template literal types](https://www.typescriptlang.org/docs/handbook/2/template-literal-types.html) de TypeScript también pueden tipar cadenas estructuradas, como `` `order.${"paid" | "canceled"}` ``, cuando un formato de cadena de verdad es la representación correcta.

## Cuándo usarlo

Las cadenas simples son una elección razonable en unas cuantas situaciones:

- **Texto de verdad libre.** Los nombres, las descripciones, los comentarios y las direcciones tal como los escriben las personas usuarias no tienen un conjunto cerrado de valores. Envolverlos no aporta nada.
- **En la frontera de serialización.** Los formatos de red, las columnas de las bases de datos y las líneas de log son cadenas por naturaleza. Mantenlos como cadenas ahí, y conviértelos de inmediato al entrar.
- **Conjuntos abiertos que controla alguien más.** Las etiquetas, los nombres de indicadores de funcionalidades de un servicio remoto o los atributos de productos definidos por los comerciantes pueden ser legítimamente ilimitados. Valida el formato, pero no finjas conocer el conjunto completo.
- **Scripts desechables.** Una migración única que lee un CSV y lo escribe en otro sitio no necesita un modelo de dominio.
- **Interoperabilidad con sistemas dinámicos.** Algunas interfaces de plugins o de scripting intercambian cadenas por diseño; contenlas en un adaptador.

## Cuándo no usarlo

- **Cuando el valor tiene un conjunto fijo de opciones.** Los estados, los roles, las monedas y los tipos de eventos pertenecen a uniones o enumeraciones.
- **Cuando el valor tiene un formato.** Las fechas, los correos, los números telefónicos, los códigos postales y el dinero necesitan un tipo que garantice que son válidos.
- **Cuando varios parámetros de cadena van uno junto a otro.** Los identificadores que se pueden intercambiar deberían ser tipos distintos.
- **Cuando la cadena codifica estructura.** Si la divides, la cortas o le aplicas una expresión regular para sacarle partes, debería ser un objeto con esas partes.
- **Cuando haces switch sobre ella.** Un switch sobre cadenas merece una unión exhaustiva para que no se puedan olvidar los casos nuevos.
- **Cuando fluye hacia una consulta, una ruta o un marcado.** Constrúyelos a partir de partes tipadas para evitar la inyección.

## Patrones relacionados

- [Obsesión por los primitivos](../obsesión-por-los-primitivos/): el olor de código más amplio de usar primitivos para los conceptos de dominio; el código tipado con cadenas es su forma más común y más extrema.
- [Objeto de valor](../objeto-de-valor/): el reemplazo clásico, un objeto pequeño e inmutable que carga su propia validación y su comportamiento.
- [Tipo con marca](../tipo-con-marca/): una distinción ligera en tiempo de compilación para identificadores y cadenas con formato.
- [Analiza, no valides](../analiza-no-valides/): convierte las cadenas en tipos precisos una sola vez, en la frontera.
- [Constructor inteligente](../constructor-inteligente/): la función de fábrica que garantiza que solo existan valores válidos.
- [Tipo de datos algebraico](../tipo-de-datos-algebraico/): uniones discriminadas para eventos y estados con verificación de exhaustividad.
- [Reemplazar primitivo con objeto](../reemplazar-primitivo-con-objeto/): la refactorización que mueve un campo de cadena a un tipo adecuado.
- [Número mágico](../número-mágico/): el hermano numérico, literales sin explicación dispersos por el código.

## Referencias y lecturas adicionales

- Jeff Atwood, «New Programming Jargon», Coding Horror, 2012. <https://blog.codinghorror.com/new-programming-jargon/>
- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, 2.ª edición, Addison-Wesley, 2018. Describe el olor Primitive Obsession y la refactorización Replace Primitive with Object. <https://refactoring.com/catalog/replacePrimitiveWithObject.html>
- Alexis King, «Parse, don't validate», 2019. <https://lexi-lambda.github.io/blog/2019/11/05/parse-don-t-validate/>
- Scott Wlaschin, *Domain Modeling Made Functional*, Pragmatic Bookshelf, 2018. Muestra cómo modelar dominios con tipos para que los estados inválidos no se puedan representar.
- Eric Evans, *Domain-Driven Design: Tackling Complexity in the Heart of Software*, Addison-Wesley, 2003. El tratamiento original de los Value Objects.
- Manual de TypeScript, «Template Literal Types». <https://www.typescriptlang.org/docs/handbook/2/template-literal-types.html>
- Manual de TypeScript, «Narrowing», que incluye las uniones discriminadas y la verificación de exhaustividad. <https://www.typescriptlang.org/docs/handbook/2/narrowing.html>
- Wikipedia, «Magic string». <https://en.wikipedia.org/wiki/Magic_string>
- Wikipedia, «Strong and weak typing». <https://en.wikipedia.org/wiki/Strong_and_weak_typing>
