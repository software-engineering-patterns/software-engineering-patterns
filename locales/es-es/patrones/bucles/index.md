---
title: Bucles
slug: bucles
category: code-smells
kind: code-smell
summary: Un bucle escrito a mano que filtra, transforma y acumula en un solo cuerpo esconde lo que calcula el código; un pipeline de colecciones normalmente lo dice con más claridad.
aliases:
  - Loops
tags:
  - refactoring
  - collections
  - functional-programming
  - readability
related:
  - reemplazar-bucle-con-pipeline
  - dividir-bucle
  - función-de-orden-superior
  - plegado
  - función-larga
  - datos-mutables
  - iterador
  - extraer-función
---
# Bucles

## Resumen

El olor de los bucles es un bucle `for` o `while` que hace varios trabajos a la vez: salta algunos elementos, calcula algo a partir del resto y acumula resultados en variables declaradas arriba de él. El bucle funciona, pero quien lee tiene que simularlo en su cabeza para saber qué produce. Martin Fowler añadió este olor a la segunda edición de *Refactoring* (2018), con el argumento de que, una vez que un lenguaje tiene funciones de primera clase, un [pipeline de colecciones](https://martinfowler.com/articles/collection-pipeline/) de operaciones como filter, map y reduce normalmente expresa la misma intención de forma más directa.

## Síntomas

- El cuerpo de un bucle contiene una mezcla de guardas `continue`, cálculos y sentencias `push` o `+=` hacia varias variables externas.
- Las variables acumuladoras (`let total = 0`, `const result = []`) se declaran antes del bucle y solo tienen sentido una vez que el bucle terminó.
- El bucle calcula dos o tres resultados sin relación en una sola pasada «por eficiencia».
- Aparece aritmética de índices (`items[i]`, `i < items.length`) donde el índice mismo nunca se usa para nada más que alcanzar el elemento.
- Deduplicación, agrupación o búsqueda hechas a mano (`indexOf(x) === -1`, bucles anidados para encontrar una coincidencia) que la biblioteca estándar ya ofrece.
- Un comentario arriba del bucle explica qué calcula, porque el código no lo dice.

Ninguno de estos por sí solo demuestra un problema. El olor es más fuerte cuando el bucle es la principal razón por la que una función es larga, y cuando no puedes nombrar la salida del bucle sin leer cada una de sus líneas.

## Por qué perjudica

**La intención queda enterrada en la mecánica.** Un bucle te dice *cómo* recorrer una colección, un paso a la vez. Un pipeline te dice *qué* quieres: «los artículos descontinuados fuera, el resto convertido en líneas de reabastecimiento, ordenado por coste». Cuando lees `filter(needsReorder).map(toReorderLine)`, cada etapa nombra su propósito. Cuando lees un bucle de 20 líneas, reconstruyes tú mismo esas etapas, cada vez.

**Varias responsabilidades comparten un cuerpo.** Un bucle que calcula una lista, un total y un conjunto de claves distintas enreda tres cálculos. Cambiar uno arriesga romper los otros, y ninguno se puede extraer ni reutilizar sin desenredar primero el bucle. Aquí es donde los bucles y la [Función larga](../función-larga/) se refuerzan entre sí: el bucle suele ser el bloque más grande de la función, y se resiste a [Extraer función](../extraer-función/) porque todas sus piezas escriben en variables compartidas.

**Los acumuladores mutables invitan bugs.** Cada acumulador es una pequeña pieza de [Datos mutables](../datos-mutables/). Los errores de desfase por uno, un `continue` puesto arriba de una acumulación que debería ejecutarse de todos modos, o un reinicio olvidado cuando después se envuelve el bucle en otro bucle, son fallos clásicos. Los pipelines reemplazan la mayoría de estas variables con valores que se calculan una vez.

**Esconde el coste de lo que estás haciendo.** Irónicamente, el bucle de «una sola pasada por eficiencia» a menudo contiene un `indexOf` adentro, lo que convierte un recorrido lineal en trabajo cuadrático. Cuando cada etapa es una operación con nombre, es más fácil ver dónde corresponde un `Set` o un `Map`.

## Causas

- **Costumbre e historia.** Muchos desarrolladores aprendieron a programar en lenguajes donde un bucle explícito era la única forma de procesar una colección. La costumbre sobrevive a la limitación.
- **Crecimiento incremental.** El bucle empezó con un solo trabajo. Se le añadió un segundo acumulador para un campo nuevo del informe, después un filtro para una regla de negocio nueva, y nadie se detuvo a mirar.
- **Preocupación prematura por el rendimiento.** «Un bucle es más rápido que tres» suena correcto, y para la mayoría de las colecciones en memoria de cientos o miles de elementos no hace ninguna diferencia medible.
- **Funciones de la biblioteca desconocidas.** Si nadie del equipo usa `flatMap`, `some`, `Object.groupBy` o `new Set`, todo se convierte en un bucle.
- **Plantillas de copiar y pegar.** Un bucle copiado de otro sitio llega con su estructura, y la lógica nueva se aprieta dentro de él.

## Ejemplo

Un servicio de inventario construye un informe de reabastecimiento: cada artículo de inventario activo por debajo de su punto de reorden se convierte en una línea, el informe necesita el coste total, y compras quiere la lista de almacenes involucrados.

```typescript
interface StockItem {
  sku: string;
  warehouse: string;
  onHand: number;
  reorderPoint: number;
  unitCostCents: number;
  discontinued: boolean;
}

interface ReorderLine {
  sku: string;
  warehouse: string;
  shortfall: number;
  costCents: number;
}

interface ReorderReport {
  lines: ReorderLine[];
  totalCostCents: number;
  warehouses: string[];
}

function buildReorderReport(items: StockItem[]): ReorderReport {
  const lines: ReorderLine[] = [];
  let totalCostCents = 0;
  const warehouses: string[] = [];

  for (let i = 0; i < items.length; i++) {
    const item = items[i];
    if (item.discontinued) continue;
    if (item.onHand >= item.reorderPoint) continue;
    const shortfall = item.reorderPoint - item.onHand;
    const costCents = shortfall * item.unitCostCents;
    lines.push({ sku: item.sku, warehouse: item.warehouse, shortfall, costCents });
    totalCostCents += costCents;
    if (warehouses.indexOf(item.warehouse) === -1) {
      warehouses.push(item.warehouse);
    }
  }

  lines.sort((a, b) => b.costCents - a.costCents);
  return { lines, totalCostCents, warehouses };
}
```

Nada aquí está mal, pero el bucle calcula tres cosas, usa un índice que nunca necesita y deduplica los almacenes con una búsqueda lineal por cada elemento. Para conocer la regla de «necesita reabastecerse» tienes que leer dos sentencias `continue` e invertirlas.

Aplicar [Dividir bucle](../dividir-bucle/) y después [Reemplazar bucle con pipeline](../reemplazar-bucle-con-pipeline/) le da a cada resultado su propia expresión, y la regla de negocio recibe un nombre:

```typescript
const needsReorder = (item: StockItem): boolean =>
  !item.discontinued && item.onHand < item.reorderPoint;

const toReorderLine = (item: StockItem): ReorderLine => {
  const shortfall = item.reorderPoint - item.onHand;
  return {
    sku: item.sku,
    warehouse: item.warehouse,
    shortfall,
    costCents: shortfall * item.unitCostCents,
  };
};

function buildReorderReport(items: readonly StockItem[]): ReorderReport {
  const lines = items
    .filter(needsReorder)
    .map(toReorderLine)
    .toSorted((a, b) => b.costCents - a.costCents); // ES2023

  return {
    lines,
    totalCostCents: lines.reduce((sum, line) => sum + line.costCents, 0),
    warehouses: [...new Set(lines.map((line) => line.warehouse))],
  };
}
```

El uso muestra dónde un bucle sigue siendo la herramienta correcta. Enviar órdenes de compra es una secuencia de efectos secundarios que deberían ejecutarse uno a la vez, así que un `for...of` con `await` se lee mejor que cualquier truco de reduce sobre promesas:

```typescript
interface InventoryClient {
  listStock(): Promise<StockItem[]>;
}

interface PurchasingClient {
  submitOrder(warehouse: string, lines: ReorderLine[]): Promise<void>;
}

async function submitReorders(inventory: InventoryClient, purchasing: PurchasingClient): Promise<number> {
  const report = buildReorderReport(await inventory.listStock());
  const byWarehouse = Object.groupBy(report.lines, (line) => line.warehouse); // ES2024

  for (const [warehouse, lines = []] of Object.entries(byWarehouse)) {
    await purchasing.submitOrder(warehouse, lines);
  }
  return report.totalCostCents;
}
```

La versión refactorizada recorre la lista unas cuantas veces en lugar de una. Para unos cuantos miles de artículos de inventario ese coste es invisible junto a las llamadas de red. Si el perfilado alguna vez muestra lo contrario, puedes volver a fusionar las etapas en ese único lugar, con un comentario que diga por qué.

## Refactorizaciones que ayudan

- [Reemplazar bucle con pipeline](../reemplazar-bucle-con-pipeline/): la cura principal. Convierte cada parte del cuerpo del bucle en una etapa (filter para las guardas, map para los cálculos, reduce o un constructor como `new Set` para la acumulación).
- [Dividir bucle](../dividir-bucle/): el primer paso habitual cuando un bucle calcula varios resultados. Dale a cada resultado su propio bucle, y después convierte cada bucle por separado.
- [Extraer función](../extraer-función/): ponles nombre al predicado y a la transformación (`needsReorder`, `toReorderLine`) para que el pipeline se lea como una oración.
- [Sustituir algoritmo](../sustituir-algoritmo/): reemplaza la búsqueda, la agrupación o la deduplicación hechas a mano con una llamada a la biblioteca o con una mejor estructura de datos.
- [Deslizar sentencias](../deslizar-sentencias/): mueve las declaraciones de los acumuladores junto al código que los usa, lo que a menudo revela que un bucle se puede dividir.

## Cuándo usarlo

Tolerar un bucle explícito es una elección razonable cuando:

- El bucle hace efectos secundarios secuenciales, sobre todo con `await`, donde importan el orden y la contrapresión. `for...of` es más claro que encadenar promesas dentro de un `reduce`.
- El perfilado muestra una ruta caliente donde asignar arrays intermedios importa, como al analizar búferes grandes o en código numérico ajustado.
- El algoritmo carga un estado complejo de un paso al siguiente (un tokenizador, una máquina de estados, una fusión de dos listas ordenadas), y un pipeline necesitaría un `reduce` incómodo con un acumulador de tupla.
- Necesitas una salida anticipada con resultados parciales y ninguna función de la biblioteca (`find`, `some`, `every`, `findIndex`) encaja.
- El bucle es corto, hace exactamente una cosa y ya es fácil de leer.

## Cuándo no usarlo

Corrige el bucle en lugar de tolerarlo cuando:

- El bucle calcula más de un resultado, o contiene varias cláusulas de guarda acompañadas de una acumulación.
- Está dentro de una función que necesitas cambiar, y el bucle es lo que hace arriesgado el cambio.
- Vuelve a implementar algo que hace la biblioteca estándar: agrupar, deduplicar, buscar, sumar, aplanar.
- Ya aparecieron bugs en él, como un acumulador equivocado o un reinicio olvidado.
- La misma forma de bucle está copiada en varios lugares, una señal de [Código duplicado](../código-duplicado/) que una etapa compartida con nombre eliminaría.

## Patrones relacionados

- [Reemplazar bucle con pipeline](../reemplazar-bucle-con-pipeline/): la refactorización que elimina este olor; esta página trata de reconocer cuándo aplicarla.
- [Dividir bucle](../dividir-bucle/): separa las responsabilidades de un bucle de varios propósitos antes de convertirlo.
- [Función larga](../función-larga/): un bucle grande a menudo es la razón por la que una función es larga; corregir el bucle acorta la función.
- [Datos mutables](../datos-mutables/): los acumuladores de los bucles son una forma local de estado mutable.
- [Función de orden superior](../función-de-orden-superior/): `filter`, `map` y `reduce` reciben funciones como argumentos, que es lo que hace posibles los pipelines.
- [Plegado](../plegado/): la operación general detrás de `reduce`; cualquier bucle de acumulación es un plegado disfrazado.
- [Iterador](../iterador/): el patrón que permite que los pipelines y `for...of` recorran cualquier colección, incluidas las perezosas construidas con generadores.

## Referencias y lecturas adicionales

- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, 2.ª edición, Addison-Wesley, 2018, capítulo 3, «Bad Smells in Code» (con Kent Beck). <https://martinfowler.com/books/refactoring.html>
- Martin Fowler, «Replace Loop with Pipeline», catálogo de Refactoring. <https://refactoring.com/catalog/replaceLoopWithPipeline.html>
- Martin Fowler, «Split Loop», catálogo de Refactoring. <https://refactoring.com/catalog/splitLoop.html>
- Martin Fowler, «Refactoring with Loops and Collection Pipelines», martinfowler.com, 2015. <https://martinfowler.com/articles/refactoring-pipelines.html>
- Martin Fowler, «Collection Pipeline», martinfowler.com, 2015. <https://martinfowler.com/articles/collection-pipeline/>
- MDN Web Docs, «Object.groupBy()». <https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Object/groupBy>
- Wikipedia, «Map (higher-order function)». <https://en.wikipedia.org/wiki/Map_(higher-order_function)>
- Wikipedia, «Fold (higher-order function)». <https://en.wikipedia.org/wiki/Fold_(higher-order_function)>
- Wikipedia, «Code smell». <https://en.wikipedia.org/wiki/Code_smell>
