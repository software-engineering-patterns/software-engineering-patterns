---
title: Función de orden superior
slug: función-de-orden-superior
category: functional
kind: pattern
summary: Una función que recibe otras funciones como argumentos o devuelve una función como resultado, para que el comportamiento pueda pasarse y armarse como si fuera datos.
aliases:
  - Funcional (en matemáticas)
  - Higher-Order Function
  - Functional (in mathematics)
tags:
  - functional-programming
  - first-class-functions
  - abstraction
  - reuse
related:
  - estrategia
  - decorador
  - clausura
  - composición-de-funciones
  - aplicación-parcial
  - currificación
  - plegado
  - infierno-de-callbacks
---
# Función de orden superior

## Resumen

Una función de orden superior acepta una o más funciones como argumentos, devuelve una función, o ambas cosas. Te permite escribir una sola vez la forma de un cómputo (recorrer estos elementos, reintentar esta llamada, medir el tiempo de esta operación) y dejar un hueco donde quien llama conecta el comportamiento específico. `map`, `filter`, `reduce`, `sort` con un comparador, y cada función que devuelve una versión envuelta de otra función son funciones de orden superior.

## También conocido como

En matemáticas, a una función que mapea funciones a valores a menudo se le llama funcional, y a una que mapea funciones a funciones, operador. No confundas ninguno de los dos con un [Funtor](../funtor/), que es un tipo sobre el que puedes mapear, no una función.

## Intención

Abstraer sobre el comportamiento de la misma forma en que los parámetros ordinarios abstraen sobre los valores: capturar una estructura de control recurrente en un solo lugar y dejar que quienes llaman aporten como función la parte que varía.

## Problema

Un servicio de inventario tiene que responder varias preguntas sobre las existencias en los almacenes. ¿Qué artículos están por debajo de su punto de reorden? ¿Cuáles son perecederos y caducan dentro de una semana? ¿Qué proveedores tienen entregas atrasadas? Cada pregunta se escribió como su propia función:

```typescript
function itemsBelowReorderPoint(items: StockItem[]): StockItem[] {
  const result: StockItem[] = [];
  for (const item of items) {
    if (item.onHand < item.reorderPoint) result.push(item);
  }
  return result;
}

function itemsExpiringSoon(items: StockItem[], now: Date): StockItem[] {
  const result: StockItem[] = [];
  for (const item of items) {
    if (item.expiresAt && item.expiresAt.getTime() - now.getTime() < 7 * 86_400_000) result.push(item);
  }
  return result;
}
// ...a dozen more, each with the same loop and a different "if"
```

El ciclo, el arreglo de resultados y el push son idénticos cada vez. Solo difiere la condición. La misma duplicación aparece alrededor de las llamadas a la API del proveedor: cada punto de llamada tiene su propio ciclo de reintentos hecho a mano con retrasos ligeramente distintos, y solo algunos registran el tiempo transcurrido. Cuando alguien corrige un error en un ciclo de reintentos, los otros siete lo conservan.

La parte duplicada es una estructura de control, y la mayoría de los lenguajes sin funciones de primera clase no te dan ninguna forma de nombrar una estructura de control con un hueco. TypeScript sí.

## Contexto y fuerzas

- **Las estructuras de control se repiten.** Iterar, filtrar, acumular, reintentar, guardar en caché, medir el tiempo y envolver en una transacción se repiten a lo largo de una base de código, cambiando solo el paso interno.
- **Las funciones son valores en TypeScript.** Pueden guardarse, pasarse y devolverse como números u objetos, una propiedad llamada [funciones de primera clase](https://en.wikipedia.org/wiki/First-class_function).
- **Quienes llaman conocen los detalles; las bibliotecas conocen la estructura.** El auxiliar de reintentos no debería saber de proveedores, y el cliente de proveedores no debería reimplementar los reintentos.
- **La indirección cuesta legibilidad.** Cada función que se pasa como argumento es un salto que quien lee tiene que seguir. Tres callbacks anidados son más difíciles de leer que un ciclo.
- **Los tipos deben mantenerse precisos.** Un auxiliar de orden superior que borra los tipos a `any` cambia duplicación por errores silenciosos.

## Solución

Escribe una función cuyos parámetros incluyan funciones, o cuyo resultado sea una función. La función de orden superior es dueña de la estructura fija; el argumento de función aporta el paso variable.

Dos formas cubren casi todos los usos:

- **Funciones que reciben funciones.** `filter(items, predicate)`, `map(items, transform)`, `reduce(items, step, initial)` (un [Plegado](../plegado/)), `sort(compare)`, la suscripción a eventos con un manejador y `withTransaction(db, work)`. Quien llama aporta el comportamiento; la función de orden superior decide cuándo y cuántas veces llamarlo.
- **Funciones que devuelven funciones.** `withRetry(fn)`, `memoize(fn)`, `debounce(fn, ms)` y fábricas como `isOlderThan(days)` que construyen un predicado a partir de la configuración. La función devuelta normalmente recuerda su configuración mediante una [Clausura](../clausura/).

Los participantes son:

- **Función de orden superior**: implementa la estructura reutilizable y declara el tipo de función que espera o devuelve.
- **Argumento de función** (a menudo llamado callback o, en el ordenamiento, comparador): implementa el paso variable y nada más.
- **Función devuelta**: una función nueva que envuelve o especializa la entrada, con la misma firma o una relacionada.
- **Quien llama**: elige el argumento de función y usa el resultado.

Una prueba útil: si borraras el argumento de función, ¿lo que queda sería una idea reutilizable con nombre? `retry`, `filter` y `time` pasan. Un "auxiliar" que recibe tres callbacks y los llama en secuencia normalmente no.

## Estructura

```mermaid
flowchart LR
    Caller -- "items, predicate" --> Filter["filter (higher-order)"]
    Filter -- "calls once per item" --> Pred["predicate (function argument)"]
    Pred -- "boolean" --> Filter
    Filter -- "matching items" --> Caller
    Caller -- "fetchQuote" --> Retry["withRetry (higher-order)"]
    Retry -- "returns" --> Wrapped["retryingFetchQuote (new function)"]
```

La mitad de arriba muestra una función de orden superior que recibe una función: `filter` ejecuta el ciclo y llama al predicado por cada elemento. La mitad de abajo muestra una que devuelve una función: `withRetry` recibe `fetchQuote` y devuelve una función nueva con la misma firma que agrega el comportamiento de reintentos. En ambos casos quien llama nunca reescribe la estructura.

## Ejemplo

Las preguntas de inventario se reducen a una sola llamada a `filter` con predicados pequeños y con nombre. Las fábricas de predicados son ellas mismas de orden superior: reciben configuración y devuelven una función.

```typescript
interface StockItem {
  readonly sku: string;
  readonly warehouse: string;
  readonly onHand: number;
  readonly reorderPoint: number;
  readonly expiresAt?: Date;
  readonly supplierId: string;
}

type Predicate<T> = (value: T) => boolean;

const belowReorderPoint: Predicate<StockItem> = (item) => item.onHand < item.reorderPoint;

const expiresWithin =
  (days: number, now: Date): Predicate<StockItem> =>
  (item) =>
    item.expiresAt !== undefined && item.expiresAt.getTime() - now.getTime() < days * 86_400_000;

const inWarehouse =
  (code: string): Predicate<StockItem> =>
  (item) =>
    item.warehouse === code;

// Higher-order combinators that build predicates from predicates.
const allOf =
  <T>(...predicates: Predicate<T>[]): Predicate<T> =>
  (value) =>
    predicates.every((p) => p(value));

const not =
  <T>(predicate: Predicate<T>): Predicate<T> =>
  (value) =>
    !predicate(value);
```

Las preguntas ahora se leen como las hizo el negocio:

```typescript
const stock: StockItem[] = await loadStock();
const now = new Date();

const reorderInDenver = stock.filter(allOf(belowReorderPoint, inWarehouse("DEN-1")));
const clearanceCandidates = stock.filter(allOf(expiresWithin(7, now), not(belowReorderPoint)));
const unitsBySupplier = stock.reduce<Map<string, number>>(
  (totals, item) => totals.set(item.supplierId, (totals.get(item.supplierId) ?? 0) + item.onHand),
  new Map(),
);

declare function loadStock(): Promise<StockItem[]>;
```

La segunda mitad del problema, los ciclos de reintentos duplicados, necesita una función que devuelva una función. `withRetry` recibe cualquier función asíncrona y devuelve una con los mismos tipos de parámetros y de retorno:

```typescript
interface RetryOptions {
  attempts: number;
  baseDelayMs: number;
  shouldRetry?: (error: unknown) => boolean;
}

const sleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

export function withRetry<Args extends unknown[], R>(
  fn: (...args: Args) => Promise<R>,
  { attempts, baseDelayMs, shouldRetry = () => true }: RetryOptions,
): (...args: Args) => Promise<R> {
  return async (...args: Args): Promise<R> => {
    let lastError: unknown;
    for (let attempt = 1; attempt <= attempts; attempt++) {
      try {
        return await fn(...args);
      } catch (error) {
        lastError = error;
        if (attempt === attempts || !shouldRetry(error)) break;
        await sleep(baseDelayMs * 2 ** (attempt - 1));
      }
    }
    throw lastError;
  };
}

export function withTiming<Args extends unknown[], R>(
  name: string,
  fn: (...args: Args) => Promise<R>,
  record: (name: string, ms: number) => void,
): (...args: Args) => Promise<R> {
  return async (...args: Args): Promise<R> => {
    const started = performance.now();
    try {
      return await fn(...args);
    } finally {
      record(name, performance.now() - started);
    }
  };
}
```

Envolver ahora es una línea por cada asunto, y los tipos fluyen: `getQuote` todavía recibe un ID de proveedor y una lista de SKUs y todavía devuelve un `Promise<SupplierQuote>`.

```typescript
interface SupplierQuote { supplierId: string; unitCostCents: Record<string, number>; leadTimeDays: number }

async function fetchQuote(supplierId: string, skus: readonly string[]): Promise<SupplierQuote> {
  const response = await fetch(`https://suppliers.example.com/${supplierId}/quotes`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ skus }),
    signal: AbortSignal.timeout(3_000),
  });
  if (!response.ok) throw new Error(`quote request failed: ${response.status}`);
  return (await response.json()) as SupplierQuote;
}

const getQuote = withTiming(
  "supplier.quote",
  withRetry(fetchQuote, { attempts: 3, baseDelayMs: 200 }),
  (name, ms) => console.info(`${name} took ${ms.toFixed(0)} ms`),
);

const quote = await getQuote("SUP-42", reorderInDenver.map((item) => item.sku));
```

Las firmas genéricas importan. `Args extends unknown[]` con un parámetro rest preserva la lista de parámetros de la función envuelta, así que quien llama pasando el tipo de argumento equivocado obtiene un error de compilación en el punto de llamada en lugar de una sorpresa en tiempo de ejecución.

## Cuándo usarlo

- Varias funciones comparten un ciclo, un recorrido o un flujo de control y difieren solo en un paso: usa `map`, `filter`, `reduce`, `find`, `some`, `every`, o escribe tu propio recorrido.
- Necesitas un comportamiento transversal alrededor de las llamadas (reintentos, medición de tiempo, caché, revisiones de autorización, transacciones) sin editar cada punto de llamada.
- Las reglas de selección vienen de la configuración y pueden representarse como pequeños predicados o comparadores combinados en tiempo de ejecución.
- Una biblioteca o un framework debe llamar al código del usuario en el momento correcto: manejadores de eventos, middleware, ganchos del ciclo de vida, fixtures de pruebas.
- Una interfaz de un solo método existe solo para llevar un comportamiento; un tipo de función es el equivalente más ligero de la [Estrategia](../estrategia/).

## Cuándo no usarlo

- El "paso variable" es toda la función. Pasarle un callback a un auxiliar que no hace nada más que llamarlo es indirección sin abstracción.
- Los callbacks se anidan varios niveles de profundidad para secuenciar trabajo asíncrono. Eso es el [Infierno de callbacks](../infierno-de-callbacks/); usa `async`/`await` en su lugar.
- El comportamiento necesita varias operaciones relacionadas, su propio estado o una identidad que puedas inspeccionar. Un objeto que implementa una interfaz (una Estrategia clásica o un [Decorador](../decorador/)) es más claro que un montón de funciones sueltas.
- Un ciclo simple es más claro. Un ciclo `for` con un `break` temprano y dos acumuladores a menudo se lee mejor que un `reduce` que construye una tupla.
- Ciclos internos críticos para el rendimiento donde el perfilado muestra que el costo de las llamadas o los arreglos intermedios de encadenar `map` y `filter` importan.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Elimina las estructuras de control duplicadas; las correcciones caen en un solo lugar | Agrega indirección: el código que se ejecuta se pasa como argumento, no se escribe en línea |
| El comportamiento puede configurarse y combinarse en tiempo de ejecución | Las trazas de la pila muestran funciones flecha anónimas y marcos de envoltorios |
| Los predicados y las transformaciones pequeñas son fáciles de nombrar y de probar | El uso excesivo produce cadenas densas e ingeniosas que pocas personas del equipo pueden leer |
| Los envoltorios agregan asuntos transversales sin tocar los puntos de llamada | La tipificación genérica de los envoltorios es engañosa y fácil de hacer mal de forma sutil |
| Coincide con el vocabulario integrado de los arreglos y las promesas de JavaScript | Los métodos de arreglo encadenados asignan arreglos intermedios |

La tensión central está entre la abstracción y la localidad. Una función de orden superior te permite nombrar un patrón y reutilizarlo, lo que es una gran ganancia cuando el patrón se repite y tiene casos límite sutiles, como los reintentos. También saca de la vista parte de la lógica, lo que es una pérdida cuando quien lee tiene que saltar entre cinco funciones diminutas para entender una línea. Nombra tus argumentos de función cuando codifiquen reglas de negocio, mantén cortas las lambdas anónimas y deja de extraer cuando el nombre de la abstracción sea menos claro que el código que reemplaza.

## Notas de implementación

- **Preserva los tipos.** Usa genéricos con `Args extends unknown[]` y parámetros rest para los envoltorios, y dales nombres a los tipos de predicados y comparadores, como `Predicate<T>`, para que las firmas sigan siendo legibles.
- **Cuidado con `this`.** Pasar un método como callback (`items.map(service.format)`) pierde su enlace de `this`. Usa una función flecha o `bind`, o escribe los métodos como propiedades de función flecha.
- **Cuidado con los argumentos extra.** `Array.prototype.map` pasa `(value, index, array)`. `["1", "2", "3"].map(parseInt)` devuelve `[1, NaN, NaN]` porque `parseInt` lee el índice como una base. Envuelve los callbacks cuyos parámetros opcionales podrían chocar.
- **Mantén puros los argumentos de función cuando se pueda.** `map` con una transformación pura es fácil de razonar; `map` con una transformación que escribe en una base de datos es un ciclo disfrazado y debería escribirse como uno.
- **Nombra las capas de envoltorios.** `withRetry(withTiming(...))` se lee de adentro hacia afuera. Compón los envoltorios con un auxiliar, como se describe en [Composición de funciones](../composición-de-funciones/), o aplícalos en una lista claramente ordenada.
- **Prueba las partes por separado.** Prueba `withRetry` con una función falsa que falla dos veces y luego tiene éxito, y prueba los predicados como funciones simples de valores.

## Usos conocidos

- `Array.prototype.map`, `filter`, `reduce`, `find` y `sort` de JavaScript, más `Promise.prototype.then`.
- El middleware de Express y Koa: funciones que reciben una cadena de manejadores de solicitudes y deciden si llamar al siguiente y cuándo.
- Los componentes de orden superior de React, funciones que reciben un componente y devuelven un componente mejorado, y los hooks que aceptan callbacks.
- Lodash y Ramda, bibliotecas hechas en gran parte de utilidades de orden superior como `debounce`, `throttle`, `memoize` y `partial`.
- La API `java.util.stream` de Java y LINQ de C#, que llevaron las operaciones al estilo de `map`/`filter`/`reduce` a los lenguajes orientados a objetos más usados.
- `mapcar` de Lisp y los muchos procedimientos de orden superior de *Structure and Interpretation of Computer Programs*, que hicieron de la idea un básico de la enseñanza.

## Patrones relacionados

- [Estrategia](../estrategia/): una función de orden superior que recibe una función es la Estrategia sin la interfaz ni la clase.
- [Decorador](../decorador/): una función que envuelve y devuelve una función, como `withRetry`, es la forma funcional del Decorador.
- [Clausura](../clausura/): las funciones devueltas recuerdan su configuración cerrando sobre ella.
- [Composición de funciones](../composición-de-funciones/): una operación de orden superior que combina funciones en un pipeline.
- [Aplicación parcial](../aplicación-parcial/) y [Currificación](../currificación/): técnicas de orden superior para producir funciones especializadas a partir de funciones generales.
- [Plegado](../plegado/): el recorrido de orden superior más general; tanto `map` como `filter` pueden escribirse como plegados.
- [Infierno de callbacks](../infierno-de-callbacks/): lo que pasa cuando los callbacks se usan para secuenciar trabajo asíncrono.

## Referencias y lecturas adicionales

- Wikipedia, "Higher-order function". <https://en.wikipedia.org/wiki/Higher-order_function>
- Harold Abelson y Gerald Jay Sussman con Julie Sussman, *Structure and Interpretation of Computer Programs*, 2.ª edición, MIT Press, 1996. Sección 1.3, "Formulating Abstractions with Higher-Order Procedures". <https://en.wikipedia.org/wiki/Structure_and_Interpretation_of_Computer_Programs>
- John Hughes, "Why Functional Programming Matters", *The Computer Journal* 32(2), 1989. Argumenta que las funciones de orden superior y la evaluación perezosa son el pegamento que hace posibles los programas modulares. <https://doi.org/10.1093/comjnl/32.2.98>
- Peter Norvig, "Design Patterns in Dynamic Languages", 1996. Muestra cómo las funciones de primera clase reemplazan varios patrones orientados a objetos. <https://norvig.com/design-patterns/>
- Kyle Simpson, *Functional-Light JavaScript*, 2017. <https://github.com/getify/Functional-Light-JS>
- Luis Atencio, *Functional Programming in JavaScript*, Manning, 2016. <https://www.manning.com/books/functional-programming-in-javascript>
- Miran Lipovača, *Learn You a Haskell for Great Good!*, No Starch Press, 2011. Capítulo "Higher-Order Functions".
- Manual de TypeScript, "More on Functions". <https://www.typescriptlang.org/docs/handbook/2/functions.html>
- Wikipedia, "Map (higher-order function)" y "Fold (higher-order function)". <https://en.wikipedia.org/wiki/Map_(higher-order_function)> y <https://en.wikipedia.org/wiki/Fold_(higher-order_function)>
