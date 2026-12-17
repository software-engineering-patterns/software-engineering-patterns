---
title: Plegado
slug: plegado
category: functional
kind: pattern
summary: Colapsa una estructura de datos recursiva en un solo resultado aportando una función por caso y dejando que un recorrido genérico combine las piezas.
aliases:
  - Reducir
  - Acumular
  - Agregar
  - Catamorfismo
  - Fold
  - Reduce
  - Accumulate
  - Aggregate
  - Inject
  - Catamorphism
tags:
  - recursion
  - higher-order-functions
  - collections
  - data-processing
related:
  - reductor
  - monoide
  - función-de-orden-superior
  - visitante
  - tipo-de-datos-algebraico
  - mapreduce
  - reemplazar-bucle-con-pipeline
  - trampolín
---
# Plegado

## Resumen

Un plegado recorre una estructura de datos y combina sus elementos en un solo resultado, usando una función que aportas para cada tipo de elemento y un valor inicial para el caso vacío. `Array.prototype.reduce` es el plegado que todo el mundo conoce, pero la idea aplica a cualquier estructura recursiva: árboles, sintaxis de expresiones, registros de eventos. Una vez que escribes un plegado para una estructura, la mayoría de los bucles sobre ella se vuelven una elección de funciones de combinación en lugar de un recorrido escrito a mano.

## También conocido como

Reduce (JavaScript, Python, streams de Java), Accumulate (`std::accumulate` de C++), Aggregate (LINQ de C#), Inject (Ruby, Smalltalk), `foldLeft` y `foldRight` (Scala, `foldl` y `foldr` de Haskell). La forma general sobre cualquier [tipo de datos algebraico](https://en.wikipedia.org/wiki/Algebraic_data_type) se llama [catamorfismo](https://en.wikipedia.org/wiki/Catamorphism) en la literatura de investigación.

## Intención

Separar cómo se recorre una estructura recursiva de lo que se calcula durante el recorrido, para que el recorrido se escriba una vez y cada cómputo sobre la estructura se exprese como un pequeño conjunto de funciones de combinación.

## Problema

Un servicio de inventario guarda los productos en un árbol de categorías: «Cocina» contiene «Utensilios» y «Electrodomésticos pequeños», «Utensilios» contiene «Sartenes» y «Ollas», y los productos cuelgan de cada nivel. El negocio no deja de hacer preguntas nuevas sobre ese árbol. ¿Cuál es el valor total del inventario bajo «Cocina»? ¿Qué categorías no tienen productos a ninguna profundidad? ¿Qué profundidad tiene el árbol, para que el renderizador del menú pueda planificar su diseño? Renderiza el árbol como un menú de navegación anidado. Cuenta los productos con inventario bajo por categoría de primer nivel.

Cada pregunta se respondió con su propia función recursiva. Cada una reimplementa el recorrido: recursar en los hijos, tratar el caso de la hoja, combinar los resultados. Dos de ellas olvidaron que una categoría puede tener tanto productos como hijos. Una muta un contador compartido declarado fuera de la función, así que ejecutarla dos veces da una respuesta equivocada. Cuando el equipo agregó subcategorías «destacadas» guardadas en un segundo array, cinco funciones necesitaban la misma corrección y solo tres la recibieron.

Lo mismo pasa con las listas planas. El saldo de una cuenta bancaria, el total de comisiones y el número de sobregiros se calculan cada uno con un bucle `for` separado sobre las mismas entradas del libro mayor, cada uno con sus propios acumuladores mutables, cada uno con un tratamiento ligeramente distinto de los tipos de entrada.

El recorrido es el mismo cada vez. Solo difiere el paso de combinación. Aun así el código mezcla los dos, así que cada pregunta nueva repite el recorrido y cada cambio a la estructura toca cada pregunta.

## Contexto y fuerzas

- **Las estructuras recursivas son comunes.** Las listas, los árboles, el JSON anidado, los árboles de sintaxis y los organigramas comparten la forma «un nodo está vacío o es un valor más nodos más pequeños».
- **Las preguntas se multiplican más rápido que las estructuras.** Agregas cómputos nuevos sobre un árbol mucho con más frecuencia de lo que cambias la forma del árbol.
- **La recursión escrita a mano es propensa a errores.** Olvidar un caso, tratar mal la estructura vacía o filtrar estado mutable son errores típicos.
- **Quienes leen quieren la intención, no la mecánica.** «Suma el valor del inventario» debería leerse así, no como una pila de variables de índice.
- **El rendimiento y la profundidad de la pila importan.** Las estructuras profundas pueden desbordar la [pila de llamadas](https://en.wikipedia.org/wiki/Call_stack) de un recorrido recursivo ingenuo, y algunos lenguajes hacen mucho más barata una dirección de plegado que la otra.
- **El paralelismo necesita estructura algebraica.** Dividir un plegado entre workers solo es seguro cuando el paso de combinación es asociativo.

## Solución

Escribe una función genérica por estructura de datos que sepa cómo recorrerla. Recibe, para cada caso de la estructura, una función que describe qué hacer con ese caso, dados los resultados ya plegados de sus hijos. Para una lista, los casos son «vacía» (un valor inicial) y «elemento más el resto» (una función de combinación). Para un árbol, el caso es «nodo con los resultados de sus hijos».

Una forma útil de verlo: un plegado reemplaza cada constructor de los datos con una función. Una lista construida como `cons(1, cons(2, cons(3, empty)))` plegada con `(+)` y `0` se vuelve `1 + (2 + (3 + 0))`. El tutorial de Graham Hutton de 1999 muestra hasta dónde llega esta idea: `sum`, `length`, `map`, `filter`, `reverse` y muchas más son todas plegados, y la propiedad universal del plegado da una forma de demostrar hechos sobre ellas.

Los participantes son:

- **Estructura**: los datos recursivos, como un array, una lista o un árbol de categorías.
- **Función de plegado**: el recorrido genérico, como `reduce` o `foldCategory`. Se escribe una vez por estructura.
- **Álgebra**: las funciones por caso (y el valor inicial) que describen un cómputo. Álgebras distintas dan respuestas distintas a partir del mismo plegado.
- **Resultado**: el único valor producido, que puede ser un número, una cadena, una estructura nueva o un registro de varios resúmenes a la vez.

Las listas vienen con dos plegados. Un plegado por la izquierda (`reduce`) combina desde el primer elemento en adelante con un acumulador, y encaja de forma natural en un bucle. Un plegado por la derecha (`reduceRight`, `foldr` de Haskell) combina desde el final, coincide con la estructura de la lista y, en los lenguajes perezosos, puede detenerse temprano o trabajar sobre listas infinitas.

## Estructura

```mermaid
flowchart TB
    subgraph Data[Category tree]
        K[Kitchen] --> C[Cookware]
        K --> A[Small Appliances]
        C --> P[Pans]
        C --> T[Pots]
    end
    Data --> F["foldCategory(tree, algebra)"]
    Alg1["algebra: stock value"] --> F
    Alg2["algebra: max depth"] --> F
    Alg3["algebra: render menu"] --> F
    F --> R["one result per algebra"]
```

El plegado visita primero las hojas, calcula sus resultados con el álgebra y luego entrega esos resultados a cada padre, que los combina con sus propios datos, hasta que la raíz produce la respuesta final. El plegado nunca cambia; cambias el álgebra para hacer otra pregunta.

## Ejemplo

Empieza con un libro mayor plano. Un solo plegado por la izquierda calcula varios resúmenes en una sola pasada, sin estado mutable fuera de la función de paso:

```typescript
type LedgerEntry =
  | { kind: "deposit"; amountCents: number; at: string }
  | { kind: "withdrawal"; amountCents: number; at: string }
  | { kind: "fee"; amountCents: number; reason: string; at: string };

interface AccountSummary {
  balanceCents: number;
  feesCents: number;
  overdrafts: number;
}

const emptySummary: AccountSummary = { balanceCents: 0, feesCents: 0, overdrafts: 0 };

function applyEntry(acc: AccountSummary, entry: LedgerEntry): AccountSummary {
  switch (entry.kind) {
    case "deposit":
      return { ...acc, balanceCents: acc.balanceCents + entry.amountCents };
    case "withdrawal": {
      const balanceCents = acc.balanceCents - entry.amountCents;
      const wentNegative = acc.balanceCents >= 0 && balanceCents < 0;
      return { ...acc, balanceCents, overdrafts: acc.overdrafts + (wentNegative ? 1 : 0) };
    }
    case "fee":
      return { ...acc, balanceCents: acc.balanceCents - entry.amountCents, feesCents: acc.feesCents + entry.amountCents };
  }
}

const ledger: LedgerEntry[] = [
  { kind: "deposit", amountCents: 50_000, at: "2026-03-01" },
  { kind: "withdrawal", amountCents: 62_000, at: "2026-03-04" },
  { kind: "fee", amountCents: 3_500, reason: "overdraft", at: "2026-03-04" },
  { kind: "deposit", amountCents: 20_000, at: "2026-03-10" },
];

const summary = ledger.reduce(applyEntry, emptySummary);
// { balanceCents: 4500, feesCents: 3500, overdrafts: 1 }
```

Como `applyEntry` es una función de paso pura, sirve también como el manejador de eventos para la [Fuente de eventos](../fuente-de-eventos/): el estado actual de un agregado es un plegado sobre sus eventos.

Ahora el árbol. `foldCategory` se escribe una vez. Calcula primero los resultados de los hijos y se los da, junto con el nodo, al álgebra:

```typescript
interface Product { sku: string; name: string; unitCostCents: number; onHand: number; reorderLevel: number }

interface Category {
  name: string;
  products: readonly Product[];
  children: readonly Category[];
}

function foldCategory<R>(category: Category, algebra: (node: Category, childResults: R[]) => R): R {
  return algebra(category, category.children.map((child) => foldCategory(child, algebra)));
}

const sum = (xs: readonly number[]) => xs.reduce((a, b) => a + b, 0);

// Each question is now just an algebra.
const stockValueCents = (tree: Category) =>
  foldCategory<number>(tree, (node, kids) =>
    sum(node.products.map((p) => p.unitCostCents * p.onHand)) + sum(kids));

const depth = (tree: Category) =>
  foldCategory<number>(tree, (_node, kids) => 1 + Math.max(0, ...kids));

const emptyCategories = (tree: Category) =>
  foldCategory<{ hasProducts: boolean; empty: string[] }>(tree, (node, kids) => {
    const hasProducts = node.products.length > 0 || kids.some((k) => k.hasProducts);
    const empty = kids.flatMap((k) => k.empty);
    return { hasProducts, empty: hasProducts ? empty : [...empty, node.name] };
  }).empty;

const renderMenu = (tree: Category) =>
  foldCategory<string>(tree, (node, kids) =>
    kids.length === 0 ? `<li>${node.name}</li>` : `<li>${node.name}<ul>${kids.join("")}</ul></li>`);

const kitchen: Category = {
  name: "Kitchen",
  products: [],
  children: [
    {
      name: "Cookware",
      products: [{ sku: "PAN-28", name: "Skillet 28 cm", unitCostCents: 2_400, onHand: 40, reorderLevel: 10 }],
      children: [
        { name: "Pans", products: [], children: [] },
        { name: "Pots", products: [{ sku: "POT-5L", name: "Stockpot 5 L", unitCostCents: 3_100, onHand: 4, reorderLevel: 8 }], children: [] },
      ],
    },
    { name: "Small Appliances", products: [], children: [] },
  ],
};

console.log(stockValueCents(kitchen)); // 108400
console.log(depth(kitchen));           // 3
console.log(emptyCategories(kitchen)); // ["Pans", "Small Appliances"]
console.log(renderMenu(kitchen));
```

Agregar el array de «subcategorías destacadas» del problema ahora es un cambio de una línea en `foldCategory`, y cada álgebra lo recibe automáticamente.

## Cuándo usarlo

- Calculas resúmenes (totales, recuentos, máximos, salida renderizada) sobre una lista, un árbol u otra estructura recursiva.
- Varios cómputos recorren la misma estructura, y quieres que el recorrido se escriba y se pruebe una vez.
- Quieres funciones de paso puras y que se puedan probar en lugar de bucles con acumuladores mutables.
- Reconstruyes el estado a partir de una secuencia de eventos o comandos, como en la fuente de eventos o un [Reductor](../reductor/) al estilo de Redux.
- La operación de combinación es asociativa con un elemento neutro, así que el plegado puede dividirse entre hilos o máquinas.

## Cuándo no usarlo

- Un simple bucle `for...of` con un `break` temprano es más claro. `reduce` siempre visita cada elemento; si necesitas detenerte en la primera coincidencia, usa `find`, `some` o un bucle.
- La función de paso sería un bloque extenso que actualiza muchos campos no relacionados. Varias operaciones con nombre (`filter`, `map`, `sum`) o un bucle simple suelen leerse mejor que un `reduce` denso.
- Estás construyendo un array o un objeto grande esparciendo el acumulador en cada paso (`[...acc, x]`). Eso es cuadrático; usa `map`, `flatMap` o un acumulador local mutable dentro de una función que se mantenga pura desde fuera.
- La estructura es muy profunda y tu lenguaje carece de eliminación de llamadas de cola. Un plegado de árbol recursivo ingenuo puede desbordar la pila; usa una pila explícita o un [Trampolín](../trampolín/).
- El recorrido de verdad necesita variar su orden o saltarse subárboles según los resultados hasta el momento. Un recorrido escrito a mano o un zipper puede ser más honesto que un álgebra retorcida.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| El recorrido se escribe y se prueba una vez por estructura | Las llamadas densas a `reduce` pueden ser más difíciles de leer que un bucle equivalente |
| Cada cómputo es un álgebra pequeña, pura y reutilizable | No hay salida temprana en un plegado estricto sin maquinaria extra |
| Los cambios a la estructura se hacen en un solo lugar | Los plegados recursivos ingenuos pueden desbordar la pila con datos profundos |
| Admite el razonamiento ecuacional y las demostraciones (la propiedad universal) | Los plegados por la izquierda y por la derecha difieren en rendimiento y pereza según el lenguaje |
| Las álgebras asociativas se paralelizan de forma natural | Combinar varios resultados en una sola pasada necesita un acumulador de tupla o de registro |

La tensión central está entre la abstracción y lo directo. Un plegado nombra un patrón de recursión, así que quienes lo conocen ven la intención de un vistazo, y la lógica de recorrido de la estructura vive en un solo lugar. Quienes no lo conocen ven un `reduce` opaco con un callback de dos argumentos y un valor inicial al final de una línea larga. Usa plegados donde la función de paso sea pequeña y tenga nombre, dale una anotación de tipo al álgebra y prefiere los plegados especializados (`sum`, `some`, `groupBy`) cuando la biblioteca estándar ya tiene uno.

## Notas de implementación

- **Pasa siempre un valor inicial.** En JavaScript, `[].reduce(fn)` sin uno lanza un `TypeError`, y con tipos mezclados usa en silencio el primer elemento como acumulador.
- **Nombra la función de paso.** `ledger.reduce(applyEntry, emptySummary)` se lee como una oración. Las funciones flecha en línea de más de una o dos líneas esconden la intención.
- **Izquierda o derecha.** En los lenguajes estrictos como JavaScript, prefiere el plegado por la izquierda. En Haskell, `foldl` acumula thunks sin evaluar; usa `foldl'` para la acumulación estricta y `foldr` para el trabajo perezoso con cortocircuito, como explica la página de HaskellWiki sobre el tema.
- **Los plegados paralelos necesitan un [Monoide](../monoide/).** Si el paso es asociativo y tiene un elemento neutro, puedes plegar partes de forma independiente y combinarlas, que es como funcionan [MapReduce](../mapreduce/) y los streams paralelos.
- **Haz seguros para la pila los plegados de árboles cuando haga falta.** Para árboles con decenas de miles de niveles, reescribe el plegado con una pila explícita, o usa un trampolín.
- **Prueba las álgebras solas.** Como cada álgebra es una función de un nodo y los resultados de sus hijos, puedes probarla con entradas construidas a mano sin construir un árbol completo.

## Usos conocidos

- `Array.prototype.reduce` y `reduceRight` de JavaScript.
- La clase de tipos `Foldable` de Haskell, con `foldr`, `foldl'` y `foldMap`.
- `Stream.reduce` de Java, `Aggregate` de LINQ de C#, `Iterator::fold` de Rust, `foldLeft` y `foldRight` de Scala, y `functools.reduce` de Python.
- Los reductores de Redux calculan el siguiente estado de la aplicación plegando las acciones sobre el estado actual.
- Los sistemas con fuente de eventos reconstruyen el estado de los agregados plegando los eventos guardados a través de una función apply.
- Los compiladores implementan muchos análisis (variables libres, plegado de constantes, verificación de tipos) como plegados sobre un árbol de sintaxis.

## Patrones relacionados

- [Reductor](../reductor/): la función de paso de un plegado, usada por sí sola para procesar un flujo de acciones una a la vez; un plegado aplica un reductor a toda una colección.
- [Monoide](../monoide/): una operación asociativa con un elemento neutro, que hace seguro dividir y paralelizar un plegado.
- [Función de orden superior](../función-de-orden-superior/): el plegado es la función de orden superior arquetípica, que recibe la lógica del paso como argumento.
- [Visitante](../visitante/): la forma orientada a objetos de definir operaciones sobre una estructura; un plegado es un visitante cuyos métodos devuelven valores en lugar de mutar estado.
- [Tipo de datos algebraico](../tipo-de-datos-algebraico/): cada tipo de datos algebraico tiene un plegado que reemplaza cada constructor con una función.
- [MapReduce](../mapreduce/): un plegado distribuido, con una fase map y una fase reduce asociativa.
- [Reemplazar bucle con pipeline](../reemplazar-bucle-con-pipeline/): la refactorización que a menudo convierte los bucles con acumuladores en plegados y operaciones de colecciones relacionadas.
- [Trampolín](../trampolín/): evita que los plegados recursivos profundos desborden la pila.

## Referencias y lecturas adicionales

- Graham Hutton, «A tutorial on the universality and expressiveness of fold», *Journal of Functional Programming*, 9(4), 1999. <https://doi.org/10.1017/S0956796899003500>
- Erik Meijer, Maarten Fokkinga y Ross Paterson, «Functional Programming with Bananas, Lenses, Envelopes and Barbed Wire», *Functional Programming Languages and Computer Architecture* (FPCA), Springer, 1991. El artículo que popularizó los catamorfismos en la programación.
- Richard Bird, *Introduction to Functional Programming using Haskell*, 2.ª edición, Prentice Hall, 1998.
- Wikipedia, «Fold (higher-order function)». <https://en.wikipedia.org/wiki/Fold_(higher-order_function)>
- Wikipedia, «Catamorphism». <https://en.wikipedia.org/wiki/Catamorphism>
- MDN Web Docs, «Array.prototype.reduce()». <https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Array/reduce>
- HaskellWiki, «Foldr Foldl Foldl'». <https://wiki.haskell.org/Foldr_Foldl_Foldl%27>
- Documentación de Python, «functools.reduce». <https://docs.python.org/3/library/functools.html#functools.reduce>
