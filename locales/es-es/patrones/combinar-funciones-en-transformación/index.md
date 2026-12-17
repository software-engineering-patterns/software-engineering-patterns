---
title: Combinar funciones en transformación
slug: combinar-funciones-en-transformación
category: refactorings
kind: refactoring
summary: Reúne los cálculos que derivan valores de un registro en una sola función que recibe el registro y devuelve una copia enriquecida con todos los campos derivados.
aliases:
  - Combine Functions into Transform
tags:
  - refactoring
  - functions
  - data-transformation
  - immutability
related:
  - combinar-funciones-en-clase
  - dividir-fase
  - extraer-función
  - reemplazar-variable-derivada-con-consulta
  - función-pura
  - enriquecedor-de-contenido
  - código-duplicado
---
# Combinar funciones en transformación

## Resumen

Combinar funciones en transformación toma los cálculos dispersos que derivan valores de un registro (un precio de presentación, un estado de disponibilidad, un importe de impuestos) y los reúne en una sola función, la transformación. La transformación recibe el registro de origen y devuelve un registro nuevo: una copia del original más cada campo derivado. Los clientes leen los campos precalculados en lugar de volver a calcularlos cada uno. Es la gemela orientada a datos de [Combinar funciones en clase](../combinar-funciones-en-clase/), y Martin Fowler presentó las dos en la segunda edición de *Refactoring*.

## Motivación

El software a menudo recibe datos, calcula cosas a partir de ellos y empuja los resultados hacia plantillas, respuestas de API, informes u otros sistemas. Las derivaciones tienden a aparecer dondequiera que se necesitan por primera vez. La página de producto calcula el precio de oferta, los resultados de búsqueda lo recalculan, y la exportación nocturna a un sitio de comparación de precios lo calcula una tercera vez con una diferencia de redondeo que nadie ha notado todavía.

La idea de Fowler es que ayuda tener todas estas derivaciones en un solo lugar, para que las puedas encontrar, actualizar de forma consistente y evitar el [Código duplicado](../código-duplicado/). Da dos formas de llegar ahí. Una es envolver los datos en una clase y convertir las derivaciones en métodos. La otra es una transformación: una sola función que calcula todos los valores derivados a la vez y adjunta los resultados a una copia de los datos.

¿Por qué elegir una transformación en lugar de una clase? La transformación mantiene los datos como datos simples. Eso importa cuando:

- Los datos fluyen hacia consumidores que esperan objetos simples: plantillas de vistas, `JSON.stringify`, logs, colas de mensajes, un frontend que los recibe por HTTP.
- El código ya prefiere la [Función pura](../función-pura/) y los registros [inmutables](https://en.wikipedia.org/wiki/Immutable_object) por encima de los objetos con comportamiento.
- Quieres calcular todo una vez, en un punto conocido del flujo, en lugar de forma diferida en cada acceso.

La pregunta decisiva, según Fowler, es si los datos de origen se actualizan. Una transformación toma una instantánea. Si después algún código cambia el precio del registro original, la copia enriquecida todavía lleva el precio de oferta antiguo, y ahora tienes dos fuentes de verdad que no coinciden. Cuando los datos cambian después de llegar, usa mejor una clase, porque una clase calcula los valores derivados a partir del estado actual.

Esta refactorización también está cerca de [Dividir fase](../dividir-fase/). Una transformación que produce una estructura de datos nueva, diseñada específicamente para la siguiente etapa del procesamiento, es la frontera entre dos fases. Dividir fase es el movimiento estructural más grande; Combinar funciones en transformación suele ser como empieza su primera fase.

No la confundas con el patrón de mensajería [Enriquecedor de contenido](../enriquecedor-de-contenido/). Un enriquecedor de contenido añade datos obtenidos de una fuente externa (buscar la dirección de un cliente por su ID) a un mensaje en tránsito. Una transformación en esta refactorización solo deriva valores de lo que el registro ya contiene.

## Mecánica

1. **Crea una función de transformación que reciba el registro y devuelva una copia de él.** Usa una copia profunda (para datos simples, [`structuredClone`](https://developer.mozilla.org/en-US/docs/Web/API/Window/structuredClone) funciona bien) para que nada de lo que añadas se pueda filtrar de vuelta al original. Escribe una prueba que verifique que la transformación no muta su entrada.
2. **Elige un cálculo derivado y mueve su lógica a la transformación como un campo nuevo del resultado.** Si el cálculo es largo, aplica primero [Extraer función](../extraer-función/) y haz que la transformación llame a la función extraída.
3. **Cambia el código cliente para que lea el campo nuevo** en lugar de calcular el valor por sí mismo.
4. **Ejecuta las pruebas.**
5. **Repite con cada cálculo restante.** Borra cada auxiliar antiguo cuando su último llamador se haya pasado al campo.

Ponle a la transformación el nombre de lo que hace. La convención de Fowler es `enrichX` cuando la salida es el mismo tipo de registro con más información, y `transformX` cuando la salida es algo distinto.

En TypeScript, dale a la transformación un tipo de retorno propio. El tipo del registro enriquecido (`ListedProduct`) es distinto del crudo (`ProductRecord`), así que el compilador le dice a cada función si recibió datos crudos o enriquecidos. Esa única distinción de tipos previene la mayoría de los bugs donde el código lee un campo derivado que nunca se calculó.

## Ejemplo

Una tienda en línea carga los productos desde su servicio de inventario. Tres funcionalidades necesitan valores derivados de esos registros.

```typescript
export interface ProductRecord {
  sku: string;
  name: string;
  listPriceCents: number;
  salePriceCents?: number;
  stockOnHand: number;
  reservedUnits: number;
}

// product-page.ts
export function renderPrice(p: ProductRecord): string {
  const price = p.salePriceCents !== undefined && p.salePriceCents < p.listPriceCents ? p.salePriceCents : p.listPriceCents;
  return `$${(price / 100).toFixed(2)}`;
}

// search-results.ts
export function availabilityBadge(p: ProductRecord): string {
  const available = p.stockOnHand - p.reservedUnits;
  if (available <= 0) return "Sold out";
  return available < 5 ? "Only a few left" : "In stock";
}

// feed-export.ts
export function feedRow(p: ProductRecord): string {
  const price = p.salePriceCents ?? p.listPriceCents; // differs from the product page
  const inStock = p.stockOnHand > 0; // ignores reservations
  return [p.sku, p.name, (price / 100).toFixed(2), inStock ? "in stock" : "out of stock"].join("\t");
}
```

La exportación no coincide con la página de producto en dos cosas: confía en un precio de oferta aunque sea mayor que el precio de lista, e ignora las unidades reservadas. Los clientes ven «en existencia» en el sitio de comparación y «Agotado» en la tienda.

**Paso 1: crea la transformación.** Empieza como una copia profunda con un tipo propio.

```typescript
export type Availability = "in-stock" | "low-stock" | "sold-out";

export interface ListedProduct extends Readonly<ProductRecord> {
  readonly effectivePriceCents: number;
  readonly discountPercent: number;
  readonly availableUnits: number;
  readonly availability: Availability;
}

export function enrichProduct(record: ProductRecord): ProductRecord {
  return structuredClone(record);
}
```

**Pasos 2 a 5: mueve dentro cada derivación.** Primero el precio, después la disponibilidad, pasando los clientes al campo conforme aparece cada uno. La transformación terminada:

```typescript
const LOW_STOCK_THRESHOLD = 5;

export function enrichProduct(record: ProductRecord): ListedProduct {
  const result = structuredClone(record);
  const effectivePriceCents = effectivePrice(result);
  const availableUnits = Math.max(result.stockOnHand - result.reservedUnits, 0);

  return {
    ...result,
    effectivePriceCents,
    discountPercent: Math.round((1 - effectivePriceCents / result.listPriceCents) * 100),
    availableUnits,
    availability: availableUnits === 0 ? "sold-out" : availableUnits < LOW_STOCK_THRESHOLD ? "low-stock" : "in-stock",
  };
}

function effectivePrice(p: ProductRecord): number {
  return p.salePriceCents !== undefined && p.salePriceCents < p.listPriceCents ? p.salePriceCents : p.listPriceCents;
}
```

Los clientes ahora reciben un `ListedProduct` y pasan a ser solo de presentación:

```typescript
const formatMoney = (cents: number): string => `$${(cents / 100).toFixed(2)}`;

const BADGE: Record<Availability, string> = {
  "in-stock": "In stock",
  "low-stock": "Only a few left",
  "sold-out": "Sold out",
};

export const renderPrice = (p: ListedProduct): string =>
  p.discountPercent > 0 ? `${formatMoney(p.effectivePriceCents)} (${p.discountPercent}% off)` : formatMoney(p.effectivePriceCents);

export const availabilityBadge = (p: ListedProduct): string => BADGE[p.availability];

export const feedRow = (p: ListedProduct): string =>
  [p.sku, p.name, formatMoney(p.effectivePriceCents), p.availability === "sold-out" ? "out of stock" : "in stock"].join("\t");

// At the boundary: enrich once, then hand plain data to every consumer.
const listed = (await inventory.fetchProducts()).map(enrichProduct);
response.json(listed.filter((p) => p.availability !== "sold-out"));
```

(`inventory` y `response` representan tu cliente de inventario y tu framework HTTP). La exportación y la página de producto ahora coinciden por construcción. Los productos enriquecidos se serializan directo a JSON para el frontend, que era la razón para preferir aquí una transformación: estos registros son instantáneas de solo lectura para mostrar, y nadie cambia los niveles de existencias a través de ellos.

Una prueba de la transformación es corta y no necesita mocks:

```typescript
import { test } from "node:test";
import assert from "node:assert/strict";

test("enrichProduct derives fields without mutating its input", () => {
  const record: ProductRecord = { sku: "MUG-01", name: "Mug", listPriceCents: 2_000, salePriceCents: 1_500, stockOnHand: 6, reservedUnits: 3 };
  const before = structuredClone(record);
  const listed = enrichProduct(record);

  assert.equal(listed.effectivePriceCents, 1_500);
  assert.equal(listed.discountPercent, 25);
  assert.equal(listed.availability, "low-stock");
  assert.deepEqual(record, before);
});
```

## Cuándo usarlo

- **Cuando varios módulos derivan los mismos valores del mismo registro de entrada**, y quieres una sola definición consistente.
- **Cuando los datos son de solo lectura después de llegar.** Los registros importados, las respuestas de API, los resultados de consultas y los eventos son típicos: se producen una vez y se consumen muchas.
- **Cuando la salida va a consumidores que quieren datos simples**: plantillas, serializadores, otros servicios o un frontend.
- **Cuando el código favorece el estilo funcional.** Una transformación es una función pura de un tipo de registro a otro, fácil de probar, componer y ejecutar en un pipeline.
- **Cuando preparas un [Dividir fase](../dividir-fase/).** Enriquecer la entrada en una estructura intermedia suele ser la primera mitad de separar el cálculo de la presentación.

## Cuándo no usarlo

- **Cuando los datos de origen se modifican después del enriquecimiento.** Los campos derivados se quedan obsoletos y son incorrectos en silencio. Usa [Combinar funciones en clase](../combinar-funciones-en-clase/), o recalcula bajo demanda con [Reemplazar variable derivada con consulta](../reemplazar-variable-derivada-con-consulta/).
- **Cuando los valores derivados son caros y la mayoría de los consumidores necesita solo uno.** Una transformación calcula todo por adelantado. Si un campo requiere un cálculo costoso que solo usa una pantalla, calcula ese de forma diferida.
- **Cuando la derivación necesita datos externos.** Buscar tipos de cambio o niveles de cliente convierte una transformación pura en una con entrada y salida y modos de fallo. Mantén la búsqueda separada (un paso de [Enriquecedor de contenido](../enriquecedor-de-contenido/), o un parámetro de la transformación) para que la transformación siga siendo pura.
- **Cuando la transformación crecería hasta convertirse en un cajón de sastre.** Cincuenta campos derivados para doce consumidores, la mayoría de los cuales usa dos, es una señal de que necesitas varias transformaciones más pequeñas y con propósito específico, u otro modelo.
- **Cuando no puedes impedir la mutación del origen.** En un código donde los registros se mutan en su lugar de forma rutinaria, una instantánea de valores derivados es una trampa. Corrige primero la gestión de la mutación, quizá con [Encapsular registro](../encapsular-registro/).

## Patrones relacionados

- [Combinar funciones en clase](../combinar-funciones-en-clase/): la alternativa para el mismo olor; prefiere la clase cuando los datos cambian después de crearse.
- [Dividir fase](../dividir-fase/): una transformación que produce una estructura intermedia nueva suele ser la costura entre dos fases.
- [Extraer función](../extraer-función/): se usa para sacar un cálculo largo antes de que la transformación lo llame.
- [Reemplazar variable derivada con consulta](../reemplazar-variable-derivada-con-consulta/): el compromiso opuesto, calcular un valor bajo demanda en lugar de guardarlo; recurre a ella si los campos derivados guardados siguen quedando obsoletos.
- [Función pura](../función-pura/): una transformación bien formada lo es, y eso es lo que la hace fácil de probar y reutilizar.
- [Enriquecedor de contenido](../enriquecedor-de-contenido/): un patrón de integración que añade a un mensaje datos de fuentes externas, a diferencia de derivarlos del registro mismo.
- [Código duplicado](../código-duplicado/): el olor que esta refactorización quita con más frecuencia.

## Referencias y lecturas adicionales

- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, 2.ª edición, Addison-Wesley, 2018. El capítulo 6 presenta Combine Functions into Transform y habla de cuándo preferirla en lugar de una clase. <https://martinfowler.com/books/refactoring.html>
- Martin Fowler, «Combine Functions into Transform», catálogo de Refactoring, refactoring.com. <https://refactoring.com/catalog/combineFunctionsIntoTransform.html>
- Martin Fowler, «Combine Functions into Class», catálogo de Refactoring, refactoring.com. <https://refactoring.com/catalog/combineFunctionsIntoClass.html>
- Martin Fowler, «Collection Pipeline», martinfowler.com, 2015. Pipelines de transformaciones sobre datos simples, el estilo en el que encaja esta refactorización. <https://martinfowler.com/articles/collection-pipeline/>
- Gregor Hohpe y Bobby Woolf, *Enterprise Integration Patterns*, Addison-Wesley, 2003. El patrón Content Enricher, como contraste.
- Documentación de Redux, «Deriving Data with Selectors». Una visión desde el frontend de cómo calcular valores derivados a partir de estado simple. <https://redux.js.org/usage/deriving-data-selectors>
- MDN Web Docs, «structuredClone()». <https://developer.mozilla.org/en-US/docs/Web/API/Window/structuredClone>
