---
title: Analiza, no valides
slug: analiza-no-valides
category: functional
kind: pattern
summary: Revisa la entrada no confiable una sola vez en la frontera convirtiéndola en un tipo más preciso, para que el resto del programa reciba la prueba de que las revisiones pasaron en lugar de volver a revisar.
aliases:
  - Analizar en la frontera
  - Parse
  - Don't Validate
  - Parse at the Boundary
tags:
  - type-driven-design
  - input-handling
  - correctness
  - security
related:
  - haz-irrepresentables-los-estados-ilegales
  - constructor-inteligente
  - tipo-con-marca
  - validación-de-entradas
  - tipo-resultado
  - combinador-de-analizadores
  - capa-anticorrupción
  - falla-rápido
---
# Analiza, no valides

## Resumen

Un validador mira la entrada y responde sí o no, y luego pasa el *mismo valor con tipos laxos* hacia adelante. Un analizador mira la entrada y falla o devuelve un *valor nuevo y más preciso* cuyo tipo registra lo que se revisó. Analiza, no valides dice: en cada frontera donde los datos no confiables entran a tu programa, escribe analizadores, no validadores, para que el código posterior pueda depender de los tipos en lugar de la esperanza de que alguien, en algún lugar, haya revisado.

## También conocido como

Analizar en la frontera (parse at the boundary). La frase «Parse, don't validate» es el título del ensayo de Alexis King de 2019 que le puso nombre al patrón.

## Intención

Hacer imposible que los datos sin revisar lleguen al código que asume que se revisaron, haciendo que el paso de revisión devuelva una evidencia en el sistema de tipos que el código posterior exige como entrada.

## Problema

Una API de pedidos recibe JSON desde una aplicación móvil. El manejador empieza con una función de validación:

```typescript
function validateOrderRequest(body: any): void {
  if (!Array.isArray(body.items) || body.items.length === 0) throw new Error("items required");
  for (const item of body.items) {
    if (!Number.isInteger(item.quantity) || item.quantity < 1) throw new Error("bad quantity");
  }
  if (typeof body.email !== "string" || !body.email.includes("@")) throw new Error("bad email");
}
```

Después de que `validateOrderRequest(body)` devuelve, `body` sigue siendo `any`. La función de precios hace `body.items[0].sku`, que el compilador acepta encantado aunque nada revisó `sku`. Un segundo extremo reutiliza la función de precios y olvida llamar al validador. Una refactorización mueve la validación después de una llamada que ya usaba `body.email`. Seis meses después, `items` puede estar vacío en un camino, una cantidad de `0` se cuela en otro, y alguien agrega un `if (items.length === 0) return 0` defensivo en lo profundo del código de precios, que en silencio le pone precio cero a un pedido.

Esta dispersión de revisiones por todo el código de procesamiento es lo que la comunidad de seguridad basada en la teoría de lenguajes (LangSec) llama «análisis de escopeta» (shotgun parsing). Cada revisión está en algún lado, así que ninguna revisión está en un lugar del que puedas depender.

## Contexto y fuerzas

- **La entrada no es confiable.** Cualquier cosa de la red, un archivo, una cola o una variable de entorno puede estar mal formada o ser hostil.
- **El código de dominio quiere garantías.** La lógica de precios debería poder asumir una lista no vacía de cantidades positivas sin volver a revisar.
- **Las revisiones se alejan de los usos.** Cuando la validación y el uso están separados, agregar un campo nuevo o un camino nuevo rompe el vínculo sin ningún error.
- **Falla temprano, falla una vez.** Rechazar la entrada mala antes de cualquier efecto secundario evita las solicitudes procesadas a medias.
- **El informe de errores importa.** Los clientes merecen todos los problemas de un contenido, con sus rutas, no solo la primera excepción.
- **Los tipos de TypeScript desaparecen en tiempo de ejecución.** Una anotación de tipo sobre la salida de `JSON.parse` es una promesa, no una revisión.

## Solución

Escribe una función para cada tipo de frontera que reciba `unknown` y devuelva un tipo de dominio preciso o un error estructurado, normalmente como un [Tipo resultado](../tipo-resultado/). El tipo preciso debería hacer que las propiedades revisadas sean parte de su forma:

- Una lista no vacía se vuelve `readonly [T, ...T[]]`, no `T[]`.
- Una cantidad entera positiva se vuelve un [Tipo con marca](../tipo-con-marca/) `Quantity` que solo el analizador puede crear.
- Un correo electrónico se vuelve `Email`, no `string`.
- Las opciones mutuamente excluyentes se vuelven una unión, siguiendo [Haz irrepresentables los estados ilegales](../haz-irrepresentables-los-estados-ilegales/).

Llama al analizador una vez, en el borde: el manejador HTTP, el consumidor de mensajes, el cargador de configuración. Todo lo de adentro acepta solo los tipos analizados. Si una función necesita una lista no vacía, su tipo de parámetro lo dice, y la única forma de obtener una es mediante un analizador o un [Constructor inteligente](../constructor-inteligente/).

Los participantes son:

- **Entrada en bruto**: datos `unknown` del exterior.
- **Analizadores**: funciones totales de la entrada en bruto a `Result<DomainType, ParseError[]>`, compuestas a partir de analizadores más pequeños para los campos y los primitivos, a menudo con el patrón [Combinador de analizadores](../combinador-de-analizadores/) o una biblioteca de esquemas.
- **Tipos del dominio**: tipos precisos cuya construcción está restringida a los analizadores.
- **Código de dominio**: funciones que reciben tipos del dominio y nunca los vuelven a revisar.

La diferencia con la simple [Validación de entradas](../validación-de-entradas/) es la salida. La validación de entradas, un control de seguridad, decide si se aceptan los datos. Analizar también decide, y luego *cambia el tipo* para que la decisión se recuerde. Los dos trabajan juntos: el analizador es donde se ejecutan tus reglas de validación.

## Estructura

```mermaid
flowchart LR
    RAW[unknown JSON] --> P{parsePlaceOrder}
    P -->|ok| CMD[PlaceOrder: NonEmpty of OrderLine, Email]
    P -->|error| ERR[400 with list of problems]
    CMD --> PRICE[priceOrder]
    CMD --> RESERVE[reserveStock]
    PRICE --> OUT[Order]
    RESERVE --> OUT
```

Hay una sola puerta. Los datos pasan por el analizador y salen con un tipo preciso, o se rechazan con cada problema enumerado. `priceOrder` y `reserveStock` no pueden llamarse con entrada en bruto, porque sus tipos de parámetro exigen la forma analizada.

## Ejemplo

Un pequeño kit de analizadores escrito a mano mantiene autocontenido el ejemplo. En un proyecto real, una biblioteca de esquemas generaría casi todo esto.

```typescript
type Result<T, E> = { ok: true; value: T } | { ok: false; error: E };
const ok = <T>(value: T): Result<T, never> => ({ ok: true, value });
const err = <E>(error: E): Result<never, E> => ({ ok: false, error });

interface ParseError { path: string; message: string }

type NonEmpty<T> = readonly [T, ...T[]];
type Sku = string & { readonly __brand: "Sku" };
type Quantity = number & { readonly __brand: "Quantity" };
type Email = string & { readonly __brand: "Email" };

interface OrderLine { readonly sku: Sku; readonly quantity: Quantity }
interface PlaceOrder {
  readonly customerEmail: Email;
  readonly lines: NonEmpty<OrderLine>;
  readonly delivery: { readonly kind: "pickup"; readonly storeId: string } | { readonly kind: "ship"; readonly postalCode: string };
}

const isRecord = (x: unknown): x is Record<string, unknown> => typeof x === "object" && x !== null && !Array.isArray(x);

function parseSku(x: unknown, path: string): Result<Sku, ParseError[]> {
  return typeof x === "string" && /^[A-Z0-9-]{3,32}$/.test(x)
    ? ok(x as Sku)
    : err([{ path, message: "expected an uppercase SKU of 3 to 32 characters" }]);
}

function parseQuantity(x: unknown, path: string): Result<Quantity, ParseError[]> {
  return typeof x === "number" && Number.isInteger(x) && x >= 1 && x <= 999
    ? ok(x as Quantity)
    : err([{ path, message: "expected an integer from 1 to 999" }]);
}

function parseEmail(x: unknown, path: string): Result<Email, ParseError[]> {
  return typeof x === "string" && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(x)
    ? ok(x.toLowerCase() as Email)
    : err([{ path, message: "expected an email address" }]);
}

function parseLine(x: unknown, path: string): Result<OrderLine, ParseError[]> {
  if (!isRecord(x)) return err([{ path, message: "expected an object" }]);
  const sku = parseSku(x.sku, `${path}.sku`);
  const quantity = parseQuantity(x.quantity, `${path}.quantity`);
  if (sku.ok && quantity.ok) return ok({ sku: sku.value, quantity: quantity.value });
  return err([...(sku.ok ? [] : sku.error), ...(quantity.ok ? [] : quantity.error)]);
}

function parseLines(x: unknown, path: string): Result<NonEmpty<OrderLine>, ParseError[]> {
  if (!Array.isArray(x)) return err([{ path, message: "expected an array" }]);
  const results = x.map((item, i) => parseLine(item, `${path}[${i}]`));
  const errors = results.flatMap((r) => (r.ok ? [] : r.error));
  if (errors.length > 0) return err(errors);
  const [first, ...rest] = results.flatMap((r) => (r.ok ? [r.value] : []));
  return first === undefined ? err([{ path, message: "expected at least one line" }]) : ok([first, ...rest]);
}

function parseDelivery(x: unknown, path: string): Result<PlaceOrder["delivery"], ParseError[]> {
  if (isRecord(x) && x.kind === "pickup" && typeof x.storeId === "string") return ok({ kind: "pickup", storeId: x.storeId });
  if (isRecord(x) && x.kind === "ship" && typeof x.postalCode === "string" && x.postalCode.trim() !== "") {
    return ok({ kind: "ship", postalCode: x.postalCode.trim() });
  }
  return err([{ path, message: 'expected { kind: "pickup", storeId } or { kind: "ship", postalCode }' }]);
}

export function parsePlaceOrder(body: unknown): Result<PlaceOrder, ParseError[]> {
  if (!isRecord(body)) return err([{ path: "$", message: "expected a JSON object" }]);
  const email = parseEmail(body.customerEmail, "$.customerEmail");
  const lines = parseLines(body.lines, "$.lines");
  const delivery = parseDelivery(body.delivery, "$.delivery");
  if (email.ok && lines.ok && delivery.ok) {
    return ok({ customerEmail: email.value, lines: lines.value, delivery: delivery.value });
  }
  return err([email, lines, delivery].flatMap((r) => (r.ok ? [] : r.error)));
}
```

El código de dominio recibe los tipos analizados y confía en ellos. Mira lo que `priceOrder` ya no tiene que hacer: ninguna revisión de vacío, ninguna revisión de cantidad, ningún `any`.

```typescript
declare function unitPriceCents(sku: Sku): number;

function priceOrder(order: PlaceOrder): number {
  const subtotal = order.lines.reduce((sum, line) => sum + unitPriceCents(line.sku) * line.quantity, 0);
  const shipping = order.delivery.kind === "ship" ? 599 : 0;
  return subtotal + shipping;
}

function largestLine(lines: NonEmpty<OrderLine>): OrderLine {
  // No "if empty" branch needed: the type guarantees lines[0] exists.
  return lines.reduce((best, line) => (line.quantity > best.quantity ? line : best), lines[0]);
}

// The HTTP handler is the only place raw input appears.
async function handlePlaceOrder(request: Request): Promise<Response> {
  const parsed = parsePlaceOrder(await request.json().catch(() => null));
  if (!parsed.ok) {
    return Response.json({ errors: parsed.error }, { status: 400 });
  }
  const order = parsed.value;
  return Response.json({ totalCents: priceOrder(order), biggestItem: largestLine(order.lines).sku });
}
```

Una solicitud con un arreglo `lines` vacío y una cantidad de cero recibe una sola respuesta 400 que enumera ambos problemas con sus rutas. Una solicitud que pasa se le entrega a código cuyos tipos demuestran que está bien formada.

## Cuándo usarlo

- Los datos cruzan una frontera de confianza: cuerpos HTTP, cadenas de consulta, contenidos de mensajes, archivos, variables de entorno, filas de bases de datos escritas por otros sistemas.
- Varias funciones posteriores de otro modo volverían a revisar las mismas condiciones o, peor aún, asumirían que alguien más lo hizo.
- Tienes invariantes que los tipos pueden llevar: no vacío, rangos, formatos, opciones mutuamente excluyentes.
- Carga de configuración: analiza `process.env` a un objeto de configuración con tipos al arrancar y falla rápido si falta algo, en lugar de leer cadenas sobre la marcha por todo el código.
- Quieres respuestas de error que enumeren todos los problemas con sus ubicaciones.

## Cuándo no usarlo

- La revisión depende de un estado externo mutable que puede cambiar después del análisis, como «el código de cupón existe y no se ha usado». Analiza el *formato* en la frontera, pero revisa la *disponibilidad* en el punto de uso, dentro de la transacción.
- Los datos son opacos para ti, como un blob que guardas y devuelves sin cambios. Revisa los límites de tamaño y sigue adelante.
- Las llamadas internas entre módulos que ya intercambian tipos precisos. Analizar otra vez agrega costo y ninguna seguridad.
- El sistema de tipos no puede llevar la propiedad de forma útil y un tipo con marca sería ruido, por ejemplo, un comentario de texto libre cuya única regla es una longitud máxima. Una revisión simple está bien.
- Los caminos calientes donde la entrada ya es confiable y asignar objetos nuevos por mensaje es demasiado caro. Mide primero; normalmente no lo es.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Las revisiones ocurren una vez, en un lugar conocido, antes de cualquier efecto secundario | Requiere tipos precisos, marcas y código de análisis para cada tipo de frontera |
| El código posterior no puede recibir datos sin revisar, por construcción | Las marcas necesitan conversiones forzadas dentro de los analizadores, que la revisión debe mantener honestas |
| No hay revisiones defensivas dispersas por el código de dominio | Analizar asigna valores nuevos; normalmente es despreciable, a veces se puede medir |
| Los errores pueden recolectarse y reportarse con sus rutas | Los tipos demasiado precisos pueden hacer verbosa la preparación de las pruebas simples |
| Cierra la clase de errores de seguridad de «se olvidó validar en este camino» | Solo revisa lo que puede saberse al momento del análisis; el momento de la revisión contra el momento del uso sigue aplicando al estado externo |

La tensión central está entre la precisión y la comodidad. Un analizador que devuelve `PlaceOrder` en lugar de `void` te obliga a nombrar y definir los tipos precisos, lo que es más código el primer día. A cambio, el sistema de tipos lleva la garantía a todas partes después, que es exactamente donde fallan los validadores: no en la revisión, sino en la distancia entre la revisión y el uso.

## Notas de implementación

- **Acepta `unknown`, nunca `any`.** `unknown` te obliga a estrechar antes de usar; `any` deja pasar en silencio el acceso sin revisar.
- **Usa una biblioteca de esquemas a escala.** Zod, Valibot, io-ts y Effect Schema te permiten declarar un esquema una vez y derivar tanto el analizador como el tipo de TypeScript. Asegúrate de que el tipo de salida de la biblioteca sea el preciso, incluidas las marcas.
- **Acumula los errores** en lugar de lanzar una excepción en el primero, para que los clientes puedan corregir todo en un solo viaje de ida y vuelta. Un [Funtor aplicativo](../funtor-aplicativo/) es la forma general para esto.
- **Normaliza mientras analizas.** Pasar los correos a minúsculas o recortar los espacios pertenece al analizador, para que cada valor posterior sea canónico.
- **Mantén las conversiones de marca dentro de los analizadores y los constructores inteligentes.** Una regla de lint que señale `as Sku` fuera de esos módulos mantiene honesta la garantía.
- **Analiza también las salidas.** Las respuestas de las API de terceros son entrada para ti. Analizarlas en una [Capa anticorrupción](../capa-anticorrupción/) atrapa los cambios de contrato río arriba en el borde.
- **Falla antes de los efectos secundarios.** Analiza toda la solicitud antes de reservar inventario o cobrar tarjetas, en el espíritu de [Falla rápido](../falla-rápido/).

## Usos conocidos

- La biblioteca `aeson` de Haskell decodifica JSON en valores con tipos mediante instancias de `FromJSON`, la forma cotidiana del enfoque en el lenguaje que usa el ensayo de Alexis King.
- Zod, Valibot y Effect Schema son bibliotecas de TypeScript muy usadas cuyas funciones `parse` devuelven valores con tipos o errores estructurados.
- Los decodificadores JSON de Elm son la única forma de traer JSON a un programa de Elm, así que todos los datos externos se analizan en la frontera por diseño.
- `serde` de Rust deriva deserializadores que producen structs con tipos completos o fallan, y el trait `TryFrom` es la forma idiomática de escribir analizadores para los newtypes.

## Patrones relacionados

- [Haz irrepresentables los estados ilegales](../haz-irrepresentables-los-estados-ilegales/): define los tipos precisos; este patrón es la forma en que los datos en bruto se convierten en ellos.
- [Constructor inteligente](../constructor-inteligente/): un analizador para un solo tipo de valor; los analizadores de estructuras más grandes se construyen a partir de ellos.
- [Tipo con marca](../tipo-con-marca/): la técnica de TypeScript que permite que el tipo recuerde una revisión.
- [Validación de entradas](../validación-de-entradas/): el control de seguridad; un analizador es un validador que además devuelve evidencia.
- [Tipo resultado](../tipo-resultado/): el tipo de retorno habitual de un analizador.
- [Combinador de analizadores](../combinador-de-analizadores/): una forma de construir analizadores grandes a partir de otros pequeños.
- [Capa anticorrupción](../capa-anticorrupción/): analiza y traduce el modelo de otro sistema en la frontera.
- [Falla rápido](../falla-rápido/): rechaza la entrada mala lo antes posible.

## Referencias y lecturas adicionales

- Alexis King, «Parse, don't validate», 2019. <https://lexi-lambda.github.io/blog/2019/11/05/parse-don-t-validate/>
- Len Sassaman, Meredith L. Patterson, Sergey Bratus y Anna Shubina, «The Halting Problems of Network Stack Insecurity», *;login:* 36(6), USENIX, 2011. El artículo de LangSec sobre reconocer la entrada por completo antes de procesarla.
- LangSec: Language-theoretic Security, sitio del proyecto. <https://langsec.org/>
- Scott Wlaschin, *Domain Modeling Made Functional*, Pragmatic Bookshelf, 2018. <https://pragprog.com/titles/swdddf/domain-modeling-made-functional/>
- Yaron Minsky, «Effective ML Revisited», Jane Street Tech Blog, 2011. <https://blog.janestreet.com/effective-ml-revisited/>
- Documentación de Zod. <https://zod.dev/>
- Manual de TypeScript, «Narrowing». <https://www.typescriptlang.org/docs/handbook/2/narrowing.html>
- Wikipedia, «Parsing». <https://en.wikipedia.org/wiki/Parsing>
