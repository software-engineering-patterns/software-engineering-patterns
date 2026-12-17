---
title: Memoización
slug: memoización
category: functional
kind: pattern
summary: Recuerda el resultado de una función pura para cada entrada distinta, para que las llamadas repetidas con los mismos argumentos devuelvan la respuesta guardada en lugar de volver a calcularla.
aliases:
  - Función memo
  - Caché de resultados de funciones
  - Memoization
  - Memo function
  - Function result caching
tags:
  - performance
  - caching
  - pure-functions
  - dynamic-programming
related:
  - función-pura
  - evaluación-perezosa
  - fusión-de-solicitudes
  - caché-lateral
  - caché-de-lectura-directa
  - función-de-orden-superior
  - clausura
  - proxy
---
# Memoización

## Resumen

La [memoización](https://en.wikipedia.org/wiki/Memoization) envuelve una función con una tabla privada de argumentos a resultados. La primera llamada con una entrada dada calcula y guarda la respuesta; las llamadas posteriores con la misma entrada la devuelven directo de la tabla. Convierte el trabajo repetido en una búsqueda, y puede convertir algoritmos recursivos exponenciales en polinomiales. Donald Michie acuñó el término «memo function» en 1968.

## También conocido como

Función memo (memo function), caché de resultados de funciones (function result caching), tabulación (tabling, en la programación lógica).

## Intención

Cambiar memoria por tiempo haciendo que una función determinista recuerde sus propias respuestas, sin cambiar su interfaz ni a quienes la llaman.

## Problema

Una ferretería en línea vende tornillos solo en paquetes: 5 por 0,90 $, 12 por 1,80 $, 50 por 6,50 $ y 100 por 11,00 $. Un cliente escribe «necesito 237 tornillos». El carrito debería sugerir la combinación de paquetes más barata que dé al menos 237.

La solución natural es recursiva: la forma más barata de obtener `n` tornillos es la más barata, sobre cada tamaño de paquete, de comprar ese paquete más la forma más barata de obtener los `n - size` restantes. Ese código son cinco líneas y es obviamente correcto. También es inútil. Los mismos subproblemas (lo más barato para 120, lo más barato para 115, lo más barato para 108) se resuelven una y otra vez en distintas ramas, y el número de llamadas crece de forma exponencial con `n`. Para 237 tornillos la solicitud agota su tiempo.

Un segundo problema está justo al lado. Cada línea del carrito también necesita una tarifa de paquetería para su código postal de destino, de un servicio remoto de tarifas. En una página con mucho tráfico el mismo código postal se consulta docenas de veces por minuto, pagando cada vez 150 milisegundos de latencia de red por una respuesta que cambia una vez al día.

Ambos problemas comparten una forma: una función que siempre devuelve la misma salida para la misma entrada se llama repetidamente con la misma entrada.

## Contexto y fuerzas

- **Subproblemas repetidos.** Los algoritmos recursivos sobre subproblemas que se solapan ([programación dinámica](https://en.wikipedia.org/wiki/Dynamic_programming)) recalculan los mismos valores muchas veces.
- **Se requiere pureza.** Guardar en caché solo es seguro cuando el resultado no depende de nada más que los argumentos, que es la definición de una [función pura](https://en.wikipedia.org/wiki/Pure_function), o cuando aceptas algo de desactualización.
- **La memoria es finita.** Una tabla sin límite en un servidor de larga duración es una fuga de memoria con un nombre bonito.
- **Las claves deben capturar la identidad.** Dos listas de argumentos que deberían llegar a la misma entrada deben producir la misma clave, y dos que difieren no.
- **Quienes llaman no deberían notarlo.** La función memoizada debería tener la misma firma que la original.
- **El trabajo asíncrono tiene modos de fallo extra.** Quienes llaman de forma concurrente, las promesas rechazadas y los datos desactualizados necesitan todos una política.

## Solución

Escribe una [función de orden superior](https://en.wikipedia.org/wiki/Higher-order_function) que reciba una función y devuelva una función nueva con la misma firma. La función devuelta cierra sobre un mapa de claves a resultados. En cada llamada deriva una clave de los argumentos, devuelve el resultado guardado si existe y, si no, llama a la original, guarda el resultado y lo devuelve.

Los participantes son:

- **Función objetivo**: un cómputo puro (o que se trata a propósito como puro).
- **Función de clave**: convierte los argumentos en una clave estable y comparable.
- **Tabla memo**: un mapa de claves a resultados, guardado en una [clausura](https://en.wikipedia.org/wiki/Closure_(computer_programming)).
- **Política de desalojo**: límite opcional de tamaño o de antigüedad, a menudo el menos usado recientemente (LRU).
- **Envoltorio memoizado**: el reemplazo directo que usan quienes llaman.

Para las funciones recursivas, las llamadas recursivas deben pasar por el envoltorio memoizado; de lo contrario, solo se beneficia la llamada más externa.

## Estructura

```mermaid
sequenceDiagram
    participant Caller
    participant Memo as Memoized wrapper
    participant Table as Memo table
    participant Fn as Target function
    Caller->>Memo: cheapest(237)
    Memo->>Table: lookup key "237"
    Table-->>Memo: miss
    Memo->>Fn: compute(237)
    Fn->>Memo: cheapest(232), cheapest(225), ...
    Note over Memo,Fn: each subproblem is computed once, then served from the table
    Fn-->>Memo: result
    Memo->>Table: store "237"
    Memo-->>Caller: result
```

Quien llama ve una función ordinaria. Por dentro, la primera evaluación de cada clave distinta va a la función objetivo; cada repetición, incluidas las muchas repeticiones recursivas, es un acierto en la tabla.

## Ejemplo

Un memoizador general con una función de clave y un límite LRU, construido sobre el orden de inserción de `Map`:

```typescript
interface MemoOptions<Args extends unknown[]> {
  key: (...args: Args) => string;
  maxEntries?: number;
}

type Memoized<Args extends unknown[], R> = ((...args: Args) => R) & { clear(): void; readonly size: number };

function memoize<Args extends unknown[], R>(
  fn: (...args: Args) => R,
  { key, maxEntries = 10_000 }: MemoOptions<Args>,
): Memoized<Args, R> {
  const table = new Map<string, R>();

  const memoized = (...args: Args): R => {
    const k = key(...args);
    if (table.has(k)) {
      const hit = table.get(k) as R;
      table.delete(k); // move to most recently used
      table.set(k, hit);
      return hit;
    }
    const result = fn(...args);
    table.set(k, result);
    if (table.size > maxEntries) {
      const oldest = table.keys().next().value;
      if (oldest !== undefined) table.delete(oldest);
    }
    return result;
  };

  return Object.defineProperties(memoized, {
    clear: { value: () => table.clear() },
    size: { get: () => table.size },
  }) as Memoized<Args, R>;
}
```

El problema de los precios de los paquetes, escrito de forma recursiva, con la recursión pasando por la función memoizada:

```typescript
interface Pack { size: number; priceCents: number }
interface Plan { costCents: number; packs: Record<number, number> }

function makePackPlanner(packs: readonly Pack[]) {
  const cheapest: Memoized<[number], Plan> = memoize(
    (needed: number): Plan => {
      if (needed <= 0) return { costCents: 0, packs: {} };
      let best: Plan | undefined;
      for (const pack of packs) {
        const rest = cheapest(needed - pack.size); // recursive call hits the memo
        const cost = rest.costCents + pack.priceCents;
        if (!best || cost < best.costCents) {
          best = { costCents: cost, packs: { ...rest.packs, [pack.size]: (rest.packs[pack.size] ?? 0) + 1 } };
        }
      }
      if (!best) throw new Error("no packs configured");
      return best;
    },
    { key: (needed) => String(Math.max(0, needed)) },
  );
  return cheapest;
}

const screwPacks: Pack[] = [
  { size: 5, priceCents: 90 },
  { size: 12, priceCents: 180 },
  { size: 50, priceCents: 650 },
  { size: 100, priceCents: 1100 },
];

const planScrews = makePackPlanner(screwPacks);
console.log(planScrews(237)); // { costCents: 2830, packs: { '5': 5, '12': 1, '100': 2 } }
console.log(planScrews.size); // 216: one entry per subproblem, each computed once
```

La consulta de la tarifa de paquetería es asíncrona. Memoizar la promesa en lugar del valor resuelto significa que quienes llaman de forma concurrente comparten una solicitud, y borrar las promesas rechazadas significa que un fallo no se recuerda para siempre. Un tiempo de vida evita que la tarifa diaria se desactualice:

```typescript
interface Rate { carrier: string; cents: number }

function memoizeAsync<K, V>(fn: (key: K) => Promise<V>, keyOf: (key: K) => string, ttlMs: number) {
  const table = new Map<string, { promise: Promise<V>; expiresAt: number }>();
  return (arg: K): Promise<V> => {
    const k = keyOf(arg);
    const now = Date.now();
    const entry = table.get(k);
    if (entry && entry.expiresAt > now) return entry.promise;
    const promise = fn(arg).catch((error: unknown) => {
      table.delete(k); // do not cache failures
      throw error;
    });
    table.set(k, { promise, expiresAt: now + ttlMs });
    return promise;
  };
}

const fetchRate = async (dest: { country: string; postalCode: string }): Promise<Rate> => {
  const res = await fetch(`https://rates.example.com/v1/quote?country=${dest.country}&zip=${dest.postalCode}`);
  if (!res.ok) throw new Error(`rate lookup failed: ${res.status}`);
  return (await res.json()) as Rate;
};

const rateFor = memoizeAsync(fetchRate, (d) => `${d.country}:${d.postalCode}`, 24 * 60 * 60 * 1000);

// Twenty cart lines to the same destination make one network call.
const destination = { country: "US", postalCode: "94107" };
const rates = await Promise.all(Array.from({ length: 20 }, () => rateFor(destination)));
```

## Cuándo usarlo

- Una función pura se llama repetidamente con los mismos argumentos, y calcularla cuesta notablemente más que una búsqueda en un mapa.
- Algoritmos recursivos con subproblemas que se solapan: empaque óptimo, distancia de edición, análisis sintáctico, recuento de caminos, árboles de precios.
- Valores derivados en las interfaces de usuario, como listas filtradas y ordenadas que se recalculan en cada renderizado a partir de entradas que rara vez cambian (`useMemo` de React, selectores de reselect).
- Consultas caras cuyos resultados son estables durante un periodo conocido, donde aceptas un tiempo de vida como parte del contrato.
- El análisis sintáctico packrat y otros algoritmos cuya garantía de complejidad depende de la memoización.

## Cuándo no usarlo

- La función tiene efectos secundarios o depende de estado oculto (el reloj, una base de datos, una bandera de funcionalidad). Memoizarla devuelve respuestas desactualizadas y se salta los efectos secundarios.
- Los argumentos rara vez se repiten. Pagas por las claves y la memoria y no obtienes aciertos.
- El cómputo es más barato que construir la clave. Serializar un objeto grande a una cadena para ahorrarte unas cuantas sumas es una pérdida neta.
- Los resultados son grandes y el espacio de entradas no tiene límite, y no puedes elegir una política de desalojo sensata.
- Necesitas una caché compartida entre procesos, con invalidación impulsada por las escrituras. Eso es una caché de datos como la [Caché lateral](../caché-lateral/) o la [Caché de lectura directa](../caché-de-lectura-directa/), no memoización.
- Los resultados son objetos mutables que quienes llaman modifican. Entonces todos los que llaman comparten y corrompen la misma instancia.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Puede convertir la recursión exponencial en tiempo polinomial. | La memoria crece con el número de entradas distintas a menos que se limite. |
| Transparente para quienes llaman: la misma firma, los mismos resultados. | La corrección depende de la pureza, que el sistema de tipos rara vez hace cumplir. |
| Fácil de agregar y quitar; un envoltorio de una línea. | Derivar la clave es sutil: la identidad de los objetos, el orden de los argumentos y los valores de punto flotante muerden. |
| Memoizar promesas elimina la duplicación de las llamadas asíncronas concurrentes. | Resultados desactualizados si la función «pura» en realidad depende de datos que cambian. |
| Mantiene el código recursivo en su forma clara y natural. | El estado oculto dentro de una función complica las pruebas y el razonamiento sobre la memoria. |

La tensión central está entre la velocidad y la veracidad. La memoización es rendimiento gratis solo para las funciones de verdad puras; en el momento en que el resultado depende de algo fuera de los argumentos, estás gestionando una caché, y las cachés necesitan invalidación, expiración y una historia sobre la consistencia. Decide cuál de las dos estás construyendo y diseña la clave y la política de desalojo para eso.

## Notas de implementación

- **Diseño de claves.** Para un solo argumento primitivo, úsalo directamente. Para varios, únelos con un delimitador que no pueda aparecer en los valores, o usa mapas anidados. `JSON.stringify` funciona para datos simples pero es sensible al orden de las propiedades. Para argumentos de objeto que son inmutables, un `WeakMap` con la identidad como clave evita tanto la serialización como las fugas.
- **La recursión debe llegar al memo.** Un error común es memoizar la función externa mientras las llamadas recursivas siguen yendo a la original. Define la función recursiva en términos del nombre memoizado, como hace `cheapest` arriba.
- **Alternativa de abajo hacia arriba.** La programación dinámica también puede llenar una tabla de forma iterativa desde el subproblema más pequeño hacia arriba. Eso evita la recursión profunda (y el desbordamiento de la pila) a costa de calcular subproblemas que quizá no necesites.
- **Cachés limitadas.** LRU con un tamaño fijo es el valor por defecto seguro en los servidores. Un tiempo de vida es lo correcto cuando los resultados cambian con el tiempo.
- **Detalles asíncronos.** Guarda la promesa, no el valor, para unir las llamadas concurrentes; desaloja ante un rechazo. Es la misma idea que la [Fusión de solicitudes](../fusión-de-solicitudes/), aplicada durante la vida de la entrada de la caché en lugar de solo mientras una solicitud está en curso.
- **Pruebas.** Cuenta las llamadas a la función objetivo con un espía y afirma que las entradas repetidas no vuelven a llamarla. Prueba el desalojo excediendo `maxEntries`.
- **Soporte de bibliotecas.** `functools.lru_cache` y `functools.cache` de Python, `memoize` de lodash, `useMemo` y `memo` de React y los selectores de reselect son memoizadores de calidad de producción.

## Usos conocidos

- La biblioteca estándar de Python proporciona `functools.lru_cache` como un decorador para memoizar funciones.
- React expone `useMemo` y `React.memo` para saltarse el recálculo y el re-renderizado cuando las entradas no cambiaron.
- Reselect construye selectores memoizados para el estado de Redux, recalculando los datos derivados solo cuando cambian sus entradas.
- Los analizadores packrat memoizan los resultados del análisis por posición para garantizar un análisis en tiempo lineal de las gramáticas de expresiones de análisis.
- Los sistemas de Prolog como XSB implementan la tabulación, que es memoización de las consultas lógicas.

## Patrones relacionados

- [Función pura](../función-pura/): la precondición que hace segura la memoización.
- [Evaluación perezosa](../evaluación-perezosa/): la llamada por necesidad es memoización de un solo valor diferido; la memoización la extiende a una función sobre muchas entradas.
- [Fusión de solicitudes](../fusión-de-solicitudes/): comparte una solicitud en curso entre quienes llaman de forma concurrente; la memoización de promesas hace lo mismo y luego conserva la respuesta.
- [Caché lateral](../caché-lateral/): una caché de datos gestionada por la aplicación con invalidación explícita, para datos que cambian.
- [Caché de lectura directa](../caché-de-lectura-directa/): una caché que carga ante un fallo detrás de una interfaz de almacén de datos, normalmente compartida entre procesos.
- [Función de orden superior](../función-de-orden-superior/): `memoize` recibe una función y devuelve una.
- [Clausura](../clausura/): la tabla memo vive en la clausura del envoltorio.
- [Proxy](../proxy/): la contraparte orientada a objetos, un proxy de caché frente a un objeto de servicio caro.

## Referencias y lecturas adicionales

- Donald Michie, «'Memo' Functions and Machine Learning», *Nature* 218, 1968, páginas 19 a 22. El artículo que acuñó el término. <https://doi.org/10.1038/218019a0>
- Peter Norvig, «Techniques for Automatic Memoization with Applications to Context-Free Parsing», *Computational Linguistics* 17(1), 1991.
- Thomas H. Cormen, Charles E. Leiserson, Ronald L. Rivest y Clifford Stein, *Introduction to Algorithms*, MIT Press. El capítulo de programación dinámica cubre las soluciones memoizadas de arriba hacia abajo.
- Harold Abelson y Gerald Jay Sussman con Julie Sussman, *Structure and Interpretation of Computer Programs*, 2.ª edición, MIT Press, 1996. El ejercicio 3.27 introduce la memoización con tablas.
- Documentación de Python, «functools: Higher-order functions and operations on callable objects». <https://docs.python.org/3/library/functools.html>
- Documentación de React, «useMemo». <https://react.dev/reference/react/useMemo>
- Documentación de Reselect. <https://reselect.js.org/>
- Wikipedia, «Memoization». <https://en.wikipedia.org/wiki/Memoization>
