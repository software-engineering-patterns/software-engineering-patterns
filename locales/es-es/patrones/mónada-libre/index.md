---
title: Mónada libre
slug: mónada-libre
category: functional
kind: pattern
summary: Describe un programa como una estructura de datos de instrucciones, y luego ejecútalo después con el intérprete que elijas.
aliases:
  - Estructura libre
  - Mónada operacional
  - Free Monad
  - Free Structure
  - Operational Monad
tags:
  - effects
  - interpreters
  - domain-specific-languages
  - testability
related:
  - mónada
  - intérprete
  - tagless-final
  - comando
  - tipo-de-datos-algebraico
  - núcleo-funcional-capa-imperativa
  - trampolín
  - doble-de-prueba
---
# Mónada libre

## Resumen

Una mónada libre convierte una secuencia de pasos con efectos («lee el nivel de inventario, luego reserva tres unidades, luego registra el resultado») en datos simples: un árbol de instrucciones donde cada paso lleva una continuación para el siguiente. Construir ese árbol no realiza ningún efecto. Un intérprete separado recorre el árbol y decide qué significa cada instrucción, así que el mismo programa de negocio puede ejecutarse contra una base de datos real, un conjunto de datos de prueba en memoria o una impresora de ensayo en seco.

## También conocido como

Estructura libre (free structure), mónada operacional (operational monad). Algunas bibliotecas nombran la codificación por su forma, como «Freer» para la variante que no necesita una instancia de funtor, o «programa como datos».

## Intención

Separar *qué* hace un programa de *cómo* se llevan a cabo sus efectos, representando el programa como un valor inspeccionable construido a partir de un pequeño conjunto de instrucciones, y aportando uno o más intérpretes que le dan su significado a ese conjunto de instrucciones.

## Problema

Imagina la lógica de reservas en un servicio de pedidos. Para cada línea de un pedido revisa cuántas unidades hay disponibles, reserva inventario cuando hay suficiente, registra un pedido pendiente cuando no, y escribe una línea en el registro de auditoría en cualquier caso. La primera versión llama directamente al cliente de la base de datos de inventario y al logger:

- Las pruebas unitarias necesitan una base de datos, o un montón de mocks cuyo orden de llamadas debe coincidir exactamente con la implementación.
- Una persona gerente de producto pide una vista previa de «qué pasaría» antes de confirmar un pedido de mayoreo grande, y la única forma de obtenerla es copiar la lógica en una segunda función que se salte las escrituras.
- El equipo de operaciones quiere cada llamada de inventario envuelta con un tiempo límite, un span de rastreo y un reintento. Ese envoltorio termina esparcido por el código de negocio porque las llamadas ocurren en línea.

El problema de fondo es que la decisión de negocio y el acto de llevarla a cabo están fusionados. Una vez que el código llamó a `reserve()`, la reserva ya ocurrió. Nada puede ver el plan antes de que se ejecute.

## Contexto y fuerzas

- **Las reglas de negocio deberían poder probarse sin infraestructura.** Quieres afirmar que «una línea con faltante produce un pedido pendiente» sin arrancar PostgreSQL.
- **La misma lógica necesita varias estrategias de ejecución.** Producción, pruebas, vistas previas y repeticiones por lotes quieren los mismos pasos con efectos distintos.
- **La secuencia importa.** Los pasos posteriores dependen de resultados anteriores (no puedes decidir reservar hasta que conozcas el nivel de inventario), así que una lista plana de comandos no basta.
- **Los asuntos transversales quieren un solo hogar.** El rastreo, los reintentos y las métricas son más fáciles de agregar en un intérprete que en cada punto de llamada.
- **La indirección cuesta algo.** Cada paso ahora asigna un objeto y una clausura, y las trazas de la pila apuntan al intérprete en lugar del código de negocio.
- **Tu lenguaje determina el costo.** Haskell y Scala tienen la maquinaria de tipos para hacer genérica la codificación; en TypeScript escribes un poco más a mano.

## Solución

Define las operaciones que necesita tu dominio como un conjunto cerrado de tipos de instrucciones, un [tipo de datos algebraico](https://en.wikipedia.org/wiki/Algebraic_data_type). Cada instrucción lleva sus entradas y una continuación: una función del resultado de la instrucción al resto del programa. Luego define un tipo de programa con dos casos:

- **Pure**: el programa terminó y guarda su resultado.
- **Step**: el programa tiene una instrucción por realizar, cuya continuación produce el programa restante.

Encima de eso, escribe `pure` y `flatMap`, que hacen del tipo de programa una [Mónada](../mónada/), para que los pasos puedan encadenarse y los pasos posteriores puedan depender de resultados anteriores. La mónada se llama «libre» porque no agrega significado propio: es la mónada más general que puedes construir a partir del conjunto de instrucciones, en el sentido de un [objeto libre](https://en.wikipedia.org/wiki/Free_object) en álgebra. Todo el significado viene del intérprete.

Los participantes son:

- **Conjunto de instrucciones (álgebra)**: el tipo de datos que enumera cada operación, como `GetStock`, `Reserve` y `Log`.
- **Programa**: la mónada libre sobre ese conjunto de instrucciones, construida a partir de `pure`, `flatMap` y un constructor inteligente por instrucción.
- **Programas de negocio**: funciones ordinarias que devuelven programas, compuestas a partir de los constructores inteligentes.
- **Intérpretes**: funciones que recorren un programa y realizan o simulan cada instrucción, produciendo una `Promise`, un resultado de prueba, un registro de las acciones planeadas o cualquier otra cosa.

Las mónadas libres son el primo funcional de los patrones [Comando](../comando/) e [Intérprete](../intérprete/): los comandos se vuelven datos, y un intérprete evalúa un lenguaje pequeño. Lo que la mónada libre agrega es la secuencia con dependencia de datos, para que un comando pueda decidir el siguiente comando a partir del resultado del anterior.

## Estructura

```mermaid
flowchart LR
    BP[Business program] -->|builds| P[Program value: tree of instructions]
    P --> I1[Production interpreter]
    P --> I2[Test interpreter]
    P --> I3[Dry-run interpreter]
    I1 --> DB[(Inventory database)]
    I1 --> LOG[Logger]
    I2 --> MEM[In-memory stock map]
    I3 --> PLAN[List of planned actions]
```

El programa de negocio nunca toca la base de datos. Devuelve un valor. Cada intérprete hace coincidencia de patrones sobre la instrucción actual, obtiene un resultado a su manera (una llamada de red, una búsqueda en un mapa, una respuesta enlatada), le pasa ese resultado a la continuación y repite hasta llegar a `Pure`. Como el intérprete es un ciclo en lugar de llamadas anidadas, también mantiene los programas profundos fuera de la pila de llamadas, de forma muy parecida a un [Trampolín](../trampolín/).

## Ejemplo

TypeScript no tiene tipos de orden superior, así que este ejemplo especializa la mónada libre en un solo conjunto de instrucciones en lugar de escribir un `Free<F, A>` genérico. Así es como la mayoría de las bases de código de TypeScript usan la idea en la práctica.

```typescript
// The instruction set. Each instruction holds its inputs and a continuation.
type InventoryOp<Next> =
  | { readonly kind: "getStock"; readonly sku: string; readonly next: (onHand: number) => Next }
  | {
      readonly kind: "reserve";
      readonly sku: string;
      readonly quantity: number;
      readonly next: (reservationId: string) => Next;
    }
  | { readonly kind: "log"; readonly message: string; readonly next: () => Next };

// The free monad over InventoryOp.
type Program<A> =
  | { readonly tag: "pure"; readonly value: A }
  | { readonly tag: "step"; readonly op: InventoryOp<Program<A>> };

function mapOp<A, B>(op: InventoryOp<A>, f: (a: A) => B): InventoryOp<B> {
  switch (op.kind) {
    case "getStock":
      return { kind: "getStock", sku: op.sku, next: (onHand) => f(op.next(onHand)) };
    case "reserve":
      return { kind: "reserve", sku: op.sku, quantity: op.quantity, next: (id) => f(op.next(id)) };
    case "log":
      return { kind: "log", message: op.message, next: () => f(op.next()) };
  }
}

const pure = <A>(value: A): Program<A> => ({ tag: "pure", value });

function flatMap<A, B>(program: Program<A>, f: (a: A) => Program<B>): Program<B> {
  return program.tag === "pure"
    ? f(program.value)
    : { tag: "step", op: mapOp(program.op, (rest) => flatMap(rest, f)) };
}

// Smart constructors: one per instruction.
const getStock = (sku: string): Program<number> =>
  ({ tag: "step", op: { kind: "getStock", sku, next: (onHand) => pure(onHand) } });
const reserve = (sku: string, quantity: number): Program<string> =>
  ({ tag: "step", op: { kind: "reserve", sku, quantity, next: (id) => pure(id) } });
const log = (message: string): Program<void> =>
  ({ tag: "step", op: { kind: "log", message, next: () => pure(undefined) } });
```

La lógica de negocio se lee como código secuencial ordinario, excepto que devuelve una descripción en lugar de hacer el trabajo.

```typescript
interface OrderLine { sku: string; quantity: number }

type LineOutcome =
  | { status: "reserved"; sku: string; reservationId: string }
  | { status: "backordered"; sku: string; shortBy: number };

function reserveLine(line: OrderLine): Program<LineOutcome> {
  return flatMap(getStock(line.sku), (onHand) => {
    if (onHand < line.quantity) {
      const shortBy = line.quantity - onHand;
      return flatMap(log(`backorder ${line.sku}: short by ${shortBy}`), () =>
        pure<LineOutcome>({ status: "backordered", sku: line.sku, shortBy }),
      );
    }
    return flatMap(reserve(line.sku, line.quantity), (reservationId) =>
      flatMap(log(`reserved ${line.quantity} x ${line.sku} as ${reservationId}`), () =>
        pure<LineOutcome>({ status: "reserved", sku: line.sku, reservationId }),
      ),
    );
  });
}

function reserveOrder(lines: readonly OrderLine[]): Program<LineOutcome[]> {
  return lines.reduce<Program<LineOutcome[]>>(
    (acc, line) => flatMap(acc, (done) => flatMap(reserveLine(line), (outcome) => pure([...done, outcome]))),
    pure([]),
  );
}
```

Ahora los intérpretes. El de producción realiza E/S real. El de prueba es una función pura sobre un mapa en memoria. Ambos son ciclos, así que un pedido largo no hace crecer la pila mientras se ejecuta.

```typescript
interface InventoryClient {
  stockLevel(sku: string): Promise<number>;
  createReservation(sku: string, quantity: number): Promise<string>;
}

async function runWithClient<A>(
  program: Program<A>,
  client: InventoryClient,
  logger: (message: string) => void,
): Promise<A> {
  let current = program;
  while (current.tag === "step") {
    const op = current.op;
    switch (op.kind) {
      case "getStock":
        current = op.next(await client.stockLevel(op.sku));
        break;
      case "reserve":
        current = op.next(await client.createReservation(op.sku, op.quantity));
        break;
      case "log":
        logger(op.message);
        current = op.next();
        break;
    }
  }
  return current.value;
}

interface TestRun<A> { result: A; stock: Map<string, number>; logs: string[] }

function runInMemory<A>(program: Program<A>, initialStock: ReadonlyMap<string, number>): TestRun<A> {
  const stock = new Map(initialStock);
  const logs: string[] = [];
  let nextId = 1;
  let current = program;
  while (current.tag === "step") {
    const op = current.op;
    switch (op.kind) {
      case "getStock":
        current = op.next(stock.get(op.sku) ?? 0);
        break;
      case "reserve":
        stock.set(op.sku, (stock.get(op.sku) ?? 0) - op.quantity);
        current = op.next(`test-res-${nextId++}`);
        break;
      case "log":
        logs.push(op.message);
        current = op.next();
        break;
    }
  }
  return { result: current.value, stock, logs };
}

// Usage
const order: OrderLine[] = [
  { sku: "MUG-01", quantity: 2 },
  { sku: "TEE-XL", quantity: 5 },
];
const plan = reserveOrder(order); // nothing has happened yet

const preview = runInMemory(plan, new Map([["MUG-01", 10], ["TEE-XL", 3]]));
console.log(preview.result);
// [{ status: "reserved", ... }, { status: "backordered", sku: "TEE-XL", shortBy: 2 }]

declare const inventoryClient: InventoryClient;
const outcomes = await runWithClient(plan, inventoryClient, (m) => console.info(m));
```

El mismo valor `plan` sirvió como vista previa y como la ejecución real. El intérprete de prueba sirve también como la funcionalidad de «qué pasaría» del planteamiento del problema, dada una instantánea del inventario actual.

## Cuándo usarlo

- Tienes un conjunto pequeño y estable de operaciones del dominio y varias formas en que necesitas ejecutarlas: producción, pruebas, simulación, repetición o una estimación de costos.
- Quieres inspeccionar, registrar, optimizar o transformar un programa antes de que se ejecute, por ejemplo, agrupar varias llamadas `getStock` en una sola consulta.
- Estás construyendo un [lenguaje específico de dominio](https://en.wikipedia.org/wiki/Domain-specific_language) embebido para flujos de trabajo, escenarios de prueba o migraciones, y los pasos dependen de los resultados de los otros.
- Tu equipo ya trabaja en Haskell, Scala o PureScript, donde las bibliotecas hacen barata la codificación.
- Necesitas serializar un flujo de trabajo suspendido en un paso conocido, lo que es mucho más fácil cuando el flujo de trabajo son datos.

## Cuándo no usarlo

- El código tiene una sola estrategia de ejecución y la simple [inyección de dependencias](https://en.wikipedia.org/wiki/Dependency_injection) de una interfaz ya lo hace probable. Pasar un `InventoryClient` falso es más simple.
- El rendimiento es ajustado. Cada paso asigna objetos y clausuras, y el intérprete agrega un despacho por instrucción.
- El conjunto de instrucciones cambia seguido o debe combinarse con muchos otros. Combinar conjuntos de instrucciones necesita coproductos y maquinaria de inyección («data types à la carte» de Swierstra), lo que es pesado en TypeScript.
- Tu equipo no está familiarizado con el código monádico y la alternativa, [Tagless final](../tagless-final/) o una simple división de [Núcleo funcional, capa imperativa](../núcleo-funcional-capa-imperativa/), obtendría la misma capacidad de prueba con menos ceremonia.
- Necesitas una depuración rica. Las trazas de la pila a través de un ciclo de intérprete dicen poco sobre qué línea de negocio produjo un error.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| La lógica de negocio son datos puros, que se pueden probar sin mocks y sin E/S | Código repetitivo: tipos de instrucciones, mapeo de funtor, constructores inteligentes |
| Un programa, muchos intérpretes (producción, prueba, vista previa, auditoría) | Costo de asignación y despacho en cada paso |
| Los programas pueden inspeccionarse y reescribirse antes de ejecutarse | Los programas construidos con `flatMap` son opacos más allá del siguiente paso, así que el análisis estático es limitado |
| Los asuntos transversales viven en un intérprete en lugar de cada punto de llamada | Componer varios conjuntos de instrucciones es incómodo sin soporte del lenguaje |
| Los ciclos de intérprete son seguros para la pila en los programas secuenciales largos | La depuración y las trazas de la pila apuntan al intérprete, no al código de negocio |

La tensión central está entre la flexibilidad y lo directo. Una mónada libre te da la máxima libertad para reinterpretar un programa, porque el programa no es más que datos. Pagas esa libertad con indirección en cada línea. Gástala donde de verdad uses más de un intérprete, o donde inspeccionar el plan antes de la ejecución sea una funcionalidad real. Si tu único objetivo es la prueba unitaria, una interfaz inyectada o un [Doble de prueba](../doble-de-prueba/) es más barato y la mayoría de quienes leen lo entenderán de un vistazo.

## Notas de implementación

- **Mantén el conjunto de instrucciones pequeño y con forma de dominio.** `Reserve` es mejor que `SqlQuery`; una instrucción genérica filtra la infraestructura de vuelta al programa de negocio.
- **Escribe los intérpretes como ciclos.** Un intérprete recursivo desborda la pila en los programas largos. El ciclo del ejemplo procesa un paso a la vez.
- **El `flatMap` anidado a la izquierda es cuadrático.** Plegar una lista larga en `flatMap(flatMap(flatMap(...)))`, como hace `reserveOrder`, vuelve a recorrer los pasos anteriores. Para entradas grandes, usa una codificación «Freer» o de estilo codensidad que guarde las continuaciones en una cola, como se describe en «Freer Monads, More Extensible Effects» de Kiselyov e Ishii.
- **Considera la sintaxis de generadores.** Bibliotecas como Effect usan `function*` y `yield*` para darle al código monádico un aspecto secuencial, lo que elimina casi todo el anidamiento que se muestra arriba.
- **Las partes aplicativas pueden analizarse.** Si algunos pasos son independientes, una estructura aplicativa (en lugar de monádica) permite que un intérprete los vea todos a la vez y los agrupe en lotes o los paralelice. Consulta [Funtor aplicativo](../funtor-aplicativo/).
- **Prueba el intérprete por separado.** Los programas de negocio se prueban con el intérprete en memoria; el intérprete de producción recibe una pequeña prueba de integración contra la infraestructura real.

## Usos conocidos

- El paquete `free` de Haskell proporciona `Free`, `F` (con codificación de Church) y estructuras relacionadas, y se usa mucho para los DSL embebidos.
- Cats proporciona `Free` para Scala, con documentación que recorre un DSL de almacén clave-valor.
- Scalaz introdujo `Free` al ecosistema de Scala, y «Stackless Scala With Free Monads» de Rúnar Bjarnason lo usó para trampolines seguros para la pila en la máquina virtual de Java.
- Las bibliotecas de efectos de Haskell como `freer-simple` y `polysemy` se construyen sobre las ideas de las mónadas free y freer para componer efectos.

## Patrones relacionados

- [Mónada](../mónada/): la mónada libre es la mónada que obtienes de un conjunto de instrucciones sin reglas extra.
- [Tagless final](../tagless-final/): la principal alternativa; usa una interfaz de operaciones en lugar de una estructura de datos, cambiando la capacidad de inspección por menos asignaciones y una composición más fácil.
- [Intérprete](../intérprete/): el ancestro orientado a objetos; una mónada libre es un intérprete cuyo lenguaje admite la secuencia con resultados.
- [Comando](../comando/): las instrucciones de una mónada libre son comandos con continuaciones adjuntas.
- [Tipo de datos algebraico](../tipo-de-datos-algebraico/): el conjunto de instrucciones es un tipo suma.
- [Núcleo funcional, capa imperativa](../núcleo-funcional-capa-imperativa/): una forma más ligera de mantener pura la lógica de negocio; el intérprete es la capa.
- [Trampolín](../trampolín/): el ciclo del intérprete es un trampolín que mantiene los programas profundos fuera de la pila.
- [Doble de prueba](../doble-de-prueba/): la forma más simple y orientada a objetos de cambiar la infraestructura en las pruebas.

## Referencias y lecturas adicionales

- Wouter Swierstra, «Data types à la carte», *Journal of Functional Programming* 18(4), Cambridge University Press, 2008. El artículo que mostró cómo construir y combinar mónadas libres sobre conjuntos de instrucciones componibles. <https://doi.org/10.1017/S0956796808006758>
- Gabriella Gonzalez, «Why free monads matter», Haskell for all, 2012. <https://haskellforall.com/2012/06/you-could-have-invented-free-monads>
- Gabriella Gonzalez, «Purify code using free monads», Haskell for all, 2012. <https://haskellforall.com/2012/07/purify-code-using-free-monads>
- Rúnar Óli Bjarnason, «Stackless Scala With Free Monads», 2012. Introduce la mónada libre como un trampolín para la seguridad de la pila en la máquina virtual de Java.
- Oleg Kiselyov y Hiromi Ishii, «Freer Monads, More Extensible Effects», Haskell Symposium, ACM, 2015.
- Paul Chiusano y Rúnar Bjarnason, *Functional Programming in Scala*, Manning, 2014 (2.ª edición con Michael Pilquist, 2023), capítulo sobre los efectos externos y la E/S. <https://www.manning.com/books/functional-programming-in-scala-second-edition>
- Documentación de Cats, «Free Monad». <https://typelevel.org/cats/datatypes/freemonad.html>
- Edward Kmett, documentación del paquete `free`, Hackage. <https://hackage.haskell.org/package/free>
- Wikipedia, «Monad (functional programming)». <https://en.wikipedia.org/wiki/Monad_(functional_programming)>
