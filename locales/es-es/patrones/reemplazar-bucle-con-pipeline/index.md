---
title: Reemplazar bucle con pipeline
slug: reemplazar-bucle-con-pipeline
category: refactorings
kind: refactoring
summary: Reescribe un bucle que filtra, transforma y acumula una colección como una cadena de operaciones de colecciones como filter, map y reduce.
aliases:
  - Reemplazar bucle con pipeline de colecciones
  - Replace Loop with Pipeline
  - Replace Loop with Collection Pipeline
tags:
  - refactoring
  - loops
  - functional-programming
  - collections
related:
  - dividir-bucle
  - bucles
  - función-de-orden-superior
  - función-pura
  - extraer-función
  - evaluación-perezosa
  - tuberías-y-filtros
  - datos-mutables
---
# Reemplazar bucle con pipeline

## Resumen

Reemplazar bucle con pipeline convierte un bucle imperativo sobre una colección en una cadena de operaciones, cada una de las cuales recibe una colección y devuelve una nueva: `filter` para descartar elementos, `map` para transformarlos, `flatMap` para expandirlos, `reduce` para plegarlos en un solo valor. Martin Fowler llama a esa cadena un pipeline de colecciones (collection pipeline). El pipeline se lee de arriba hacia abajo como una descripción de lo que le pasa a los datos, en lugar de una descripción de cómo un índice los recorre. En TypeScript, los métodos de arrays y las [funciones de orden superior](https://en.wikipedia.org/wiki/Higher-order_function) integradas en el lenguaje hacen que esta refactorización sea barata e idiomática.

## Motivación

Los bucles son la forma más antigua de procesar colecciones, y son flexibles: cualquier cosa puede pasar dentro del cuerpo. Esa flexibilidad es el problema. Para entender un bucle, lees todo el cuerpo, sigues cada variable que toca y averiguas qué `continue` se salta qué elementos. El bucle dice el cómo; tú tienes que reconstruir el qué.

Un pipeline pone el qué en la superficie. Compara «para cada pedido, sáltalo si está cancelado, sáltalo si está debajo del umbral, si no, añade el id de su cliente a una lista» con `orders.filter(isActive).filter(isLarge).map(o => o.customerId)`. Cada etapa tiene un trabajo, su nombre dice cuál es ese trabajo, y los datos fluyen en una sola dirección. La segunda edición de Fowler incluye los [Bucles](../bucles/) como un olor de código por esta razón: en un lenguaje con funciones de primera clase, un bucle simple a menudo es una oportunidad perdida de decir lo que quieres decir.

Hay beneficios prácticos más allá de la lectura:

- **Menos variables mutables.** Un bucle normalmente necesita un acumulador declarado con `let` o un array al que le hace push. Un pipeline produce su resultado como una expresión, así que el resultado puede ser un `const`. Eso quita una fuente de los bugs descritos en [Datos mutables](../datos-mutables/).
- **Etapas componibles.** Cada predicado o transformación es una función pequeña que puedes nombrar, probar y reutilizar. `isLowOnStock` lo pueden usar tanto el trabajo de reabastecimiento como el panel.
- **Cambios más fáciles.** Añadir una etapa, como «excluye también los artículos descontinuados», es insertar una línea en lugar de otro `if` enterrado en el cuerpo.
- **Inferencia de tipos.** TypeScript sigue el tipo de los elementos a través de cada etapa, y los predicados guardianes de tipo que se pasan a `filter` acotan el tipo de los elementos para las etapas siguientes.

Fowler exploró esto en su artículo de 2015 «Refactoring with Loops and Collection Pipelines» antes de que pasara a ser una refactorización con nombre en la segunda edición de *Refactoring*. La idea es más antigua que los dos: los [pipelines](https://en.wikipedia.org/wiki/Pipeline_(software)) del shell de Unix, el protocolo de colecciones de Smalltalk y las funciones de secuencias de Lisp expresan el cómputo como una serie de transformaciones sobre un flujo de valores.

No confundas esto con [Tuberías y filtros](../tuberías-y-filtros/), que es un patrón arquitectónico para conectar componentes de procesamiento independientes, a menudo entre procesos, con colas o streams entre ellos. Reemplazar bucle con pipeline trabaja dentro de una sola función sobre una colección en memoria.

## Mecánica

1. **Asegúrate de que el bucle haga una sola cosa.** Si acumula varios resultados, aplica primero [Dividir bucle](../dividir-bucle/). Un pipeline expresa un solo cómputo.
2. **Crea una variable para la entrada del pipeline.** Normalmente es la colección que recorre el bucle. Si el bucle recorre otra cosa, como un rango de índices o las líneas de una cadena, empieza con una expresión que produzca un array (`text.split("\n")`, `Array.from({ length: n }, (_, i) => i)`).
3. **Mueve cada parte del cuerpo del bucle a una etapa del pipeline, empezando desde arriba.** Una guarda con `continue` se convierte en un `filter` con la condición invertida. Un cálculo de un valor nuevo se convierte en un `map`. Un bucle anidado que produce varios valores por elemento se convierte en un `flatMap`. Ejecuta las pruebas después de cada etapa.
4. **Reemplaza la acumulación.** `result.push(x)` desaparece en cuanto `map` produce los valores. Un total acumulado se convierte en un `reduce`, o una operación dedicada como `some`, `every`, `find` o `length` cuando alguna encaja.
5. **Asigna el pipeline a la variable del resultado y borra el bucle.** Haz el resultado `const`.
6. **Extrae y nombra las etapas que no son obvias.** Una lambda de más de una o dos líneas debería convertirse en una función con nombre. Ejecuta las pruebas.

## Ejemplo

Un servicio de almacén construye una lista de reabastecimiento: los SKU (unidades de mantenimiento de inventario) de un almacén dado que bajaron de su punto de reorden, ignorando los productos descontinuados, con la cantidad a pedir, ordenados por urgencia. Esta es la versión con bucle:

```typescript
interface StockRecord {
  sku: string;
  warehouseId: string;
  onHand: number;
  reorderPoint: number;
  targetLevel: number;
  discontinued: boolean;
  supplierIds: string[];
}

interface ReorderLine {
  sku: string;
  quantity: number;
  coverage: number; // fraction of the reorder point still on hand
  supplierId: string;
}

export function buildReorderList(stock: readonly StockRecord[], warehouseId: string): ReorderLine[] {
  const result: ReorderLine[] = [];
  for (let i = 0; i < stock.length; i++) {
    const record = stock[i];
    if (record.warehouseId !== warehouseId) continue;
    if (record.discontinued) continue;
    if (record.onHand >= record.reorderPoint) continue;
    if (record.supplierIds.length === 0) continue;
    result.push({
      sku: record.sku,
      quantity: record.targetLevel - record.onHand,
      coverage: record.onHand / record.reorderPoint,
      supplierId: record.supplierIds[0],
    });
  }
  result.sort((a, b) => a.coverage - b.coverage);
  return result;
}
```

Con `noUncheckedIndexedAccess` activado en `tsconfig.json`, `stock[i]` y `record.supplierIds[0]` también tendrían el tipo `... | undefined`, lo que es una razón pequeña más para preferir la iteración sobre la indexación.

El bucle hace una sola cosa, así que no hay nada que dividir. Conviértelo etapa por etapa.

**Paso 1: inicia el pipeline y convierte la primera guarda.** El `continue` cuando el almacén es distinto se convierte en un `filter` cuando coincide.

```typescript
const candidates = stock.filter((r) => r.warehouseId === warehouseId);
for (const record of candidates) {
  // remaining guards and push unchanged
}
```

**Paso 2: convierte las guardas restantes.** Cada `continue` se convierte en otro `filter`. Ejecuta las pruebas después de cada uno.

**Paso 3: reemplaza el `push` con un `map`, y la ordenación.** El array que produce `map` es nuevo, así que ordenarlo no afecta los datos del llamador. Con una configuración `lib` de ES2023, `toSorted` lo hace explícito.

Después de nombrar los predicados que cargan reglas del dominio, el resultado es:

```typescript
const isAt = (warehouseId: string) => (r: StockRecord) => r.warehouseId === warehouseId;
const isActive = (r: StockRecord) => !r.discontinued;
const isBelowReorderPoint = (r: StockRecord) => r.onHand < r.reorderPoint;

type SourcedStock = StockRecord & { supplierIds: [string, ...string[]] };
const hasSupplier = (r: StockRecord): r is SourcedStock => r.supplierIds.length > 0;

const toReorderLine = (r: SourcedStock): ReorderLine => ({
  sku: r.sku,
  quantity: r.targetLevel - r.onHand,
  coverage: r.onHand / r.reorderPoint,
  supplierId: r.supplierIds[0],
});

export function buildReorderList(stock: readonly StockRecord[], warehouseId: string): ReorderLine[] {
  return stock
    .filter(isAt(warehouseId))
    .filter(isActive)
    .filter(isBelowReorderPoint)
    .filter(hasSupplier)
    .map(toReorderLine)
    .toSorted((a, b) => a.coverage - b.coverage);
}

// Usage
const lines = buildReorderList(
  [
    { sku: "TEA-07", warehouseId: "BER-1", onHand: 4, reorderPoint: 20, targetLevel: 60, discontinued: false, supplierIds: ["SUP-3"] },
    { sku: "MUG-02", warehouseId: "BER-1", onHand: 15, reorderPoint: 25, targetLevel: 80, discontinued: false, supplierIds: ["SUP-1"] },
    { sku: "OLD-99", warehouseId: "BER-1", onHand: 0, reorderPoint: 10, targetLevel: 10, discontinued: true, supplierIds: ["SUP-1"] },
  ],
  "BER-1",
);
console.log(lines.map((l) => `${l.sku}: ${l.quantity}`)); // ["TEA-07: 56", "MUG-02: 65"]
```

El cuerpo de la función ahora enuncia la regla de negocio en el orden en que una persona la explicaría. Vale la pena señalar dos detalles. `hasSupplier` es un guardián de tipo, así que después de esa etapa TypeScript sabe que cada registro tiene al menos un proveedor, y `toReorderLine` puede leer `supplierIds[0]` como `string` incluso con `noUncheckedIndexedAccess` activado. Y cada predicado es una [Función pura](../función-pura/), así que la regla «debajo del punto de reorden» se puede probar con un solo objeto literal.

Cuatro llamadas separadas a `filter` crean cada una un array intermedio. Para unos cuantos miles de registros de inventario ese coste es despreciable. Si esto se ejecutara sobre millones de filas en un camino crítico, podrías combinar los predicados en un solo `filter`, o usar los helpers de iteradores estandarizados en ECMAScript 2025 (`stock.values().filter(...).map(...)`), que procesan los elementos de forma perezosa uno a la vez sin arrays intermedios. Mide antes de recurrir a cualquiera de los dos.

## Cuándo usarlo

- **Cuando un bucle filtra, transforma o acumula una colección, y el cuerpo es sobre todo guardas y pushes.** Esta es la forma clásica, y se convierte casi línea por línea.
- **Cuando el resultado de un bucle se construye en un acumulador mutable.** Convertirlo en una expresión deja que el resultado sea `const` y quita una clase de bugs de orden.
- **Cuando la misma lógica de filtrado o de mapeo aparece en varios bucles.** Nombra el predicado una vez y úsalo en cada pipeline.
- **Cuando un bucle es difícil de cambiar porque las condiciones nuevas se siguen acumulando en el cuerpo.** Un pipeline hace de cada condición una etapa separada e insertable.
- **Cuando quieres que el acotamiento de tipos fluya a través del cómputo.** Los predicados guardianes de tipo en `filter` acotan el tipo de los elementos para cada etapa posterior.
- **Después de Dividir bucle.** En cuanto cada bucle calcula un valor, la mayoría se convierten en pipelines de una o dos etapas.

## Cuándo no usarlo

- **Cuando el bucle necesita una salida anticipada con estado complejo.** Encontrar el primer elemento que cumple una condición es fácil (`find`, `some`). Detenerse cuando un total acumulado cruza un umbral, o cuando dos condiciones interactúan entre iteraciones, es incómodo como pipeline y a menudo más claro como bucle.
- **Cuando cada iteración hace trabajo asíncrono secuencial.** `for (const x of xs) await process(x)` procesa uno a la vez. `xs.map(async ...)` arranca todo a la vez, y `forEach` con un callback asíncrono no espera en absoluto. Un bucle es la forma honesta de expresar awaits secuenciales; para una concurrencia controlada usa un helper dedicado, no un pipeline a secas.
- **Cuando el reduce sería más difícil de leer que el bucle.** Un `reduce` con un objeto acumulador complejo y varias ramas dentro del callback es un bucle disfrazado. Conserva el bucle, o divide más el cómputo.
- **Cuando el perfilado muestra que los arrays intermedios importan.** En caminos ajustados sobre arrays muy grandes, un solo bucle puede ser mediblemente más rápido y reservar menos memoria. Conserva el bucle, ponle un buen nombre y deja un comentario que apunte a la medición.
- **Cuando el cuerpo existe sobre todo por sus efectos secundarios.** Enviar un correo a cada cliente es un bucle, no un pipeline. Usar `map` por sus efectos y descartar el resultado confunde a quienes leen. Conserva la iteración con efectos como `for...of`, idealmente después de que un pipeline haya seleccionado sobre qué elementos actuar.
- **Cuando tu equipo no lee pipelines con fluidez.** Rara vez es una razón duradera, porque los métodos de arrays son JavaScript estándar, pero una cadena larga de etapas ingeniosas sin puntos puede perder a quienes sí seguirían un bucle. Prefiere predicados con nombre sobre lambdas densas en línea.

## Refactorización inversa

Fowler no nombra una inversa, aunque siempre puedes reemplazar un pipeline con un bucle. Hazlo por las razones listadas arriba: rendimiento medido, salidas anticipadas complejas o trabajo asíncrono secuencial. Cuando lo hagas, conserva los predicados como funciones con nombre y llámalos desde el cuerpo del bucle.

## Patrones relacionados

- [Dividir bucle](../dividir-bucle/): el primer paso habitual, para que cada bucle calcule un solo resultado antes de convertirlo.
- [Bucles](../bucles/): el olor de código que atiende esta refactorización.
- [Función de orden superior](../función-de-orden-superior/): la característica del lenguaje sobre la que se construyen las etapas del pipeline.
- [Función pura](../función-pura/): las etapas del pipeline funcionan mejor cuando los predicados y las transformaciones no tienen efectos secundarios.
- [Extraer función](../extraer-función/): nombra las etapas no triviales para que el pipeline se lea como una oración.
- [Evaluación perezosa](../evaluación-perezosa/): los pipelines basados en iteradores procesan los elementos bajo demanda en lugar de construir arrays intermedios.
- [Tuberías y filtros](../tuberías-y-filtros/): el patrón arquitectónico con la misma forma al nivel de componentes y procesos.
- [Datos mutables](../datos-mutables/): los pipelines quitan los acumuladores mutables que los bucles suelen necesitar.

## Referencias y lecturas adicionales

- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, 2.ª edición, Addison-Wesley, 2018. El capítulo 8, «Moving Features», describe Replace Loop with Pipeline. <https://martinfowler.com/books/refactoring.html>
- Martin Fowler, «Replace Loop with Pipeline», catálogo de Refactoring, refactoring.com. <https://refactoring.com/catalog/replaceLoopWithPipeline.html>
- Martin Fowler, «Collection Pipeline», martinfowler.com, 2015. Define el pipeline de colecciones y lo repasa en varios lenguajes. <https://martinfowler.com/articles/collection-pipeline/>
- Martin Fowler, «Refactoring with Loops and Collection Pipelines», martinfowler.com, 2015. Una serie de conversiones desarrolladas de bucles a pipelines. <https://martinfowler.com/articles/refactoring-pipelines.html>
- MDN Web Docs, «Array». Referencia de `filter`, `map`, `flatMap`, `reduce`, `toSorted` y métodos relacionados. <https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Array>
- MDN Web Docs, «Iterator». Referencia de los métodos helper de iteradores que permiten pipelines perezosos. <https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Iterator>
- Harold Abelson y Gerald Jay Sussman con Julie Sussman, *Structure and Interpretation of Computer Programs*, 2.ª edición, MIT Press, 1996. La sección 2.2.3 presenta las secuencias como interfaces convencionales, la idea detrás de los pipelines de colecciones.
- Wikipedia, «Pipeline (software)». <https://en.wikipedia.org/wiki/Pipeline_(software)>
