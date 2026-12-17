---
title: Tagless final
slug: tagless-final
category: functional
kind: pattern
summary: Escribe la lógica de negocio contra una interfaz abstracta de operaciones cuyo tipo de resultado es un parámetro, para que cada intérprete elija qué significa ejecutar el programa.
aliases:
  - Final sin etiquetas
  - Codificación final
  - Intérprete final con tipos
  - Tagless Final
  - Finally Tagless
  - Final Encoding
  - Typed Final Interpreter
tags:
  - effects
  - interpreters
  - domain-specific-languages
  - type-classes
related:
  - mónada-libre
  - intérprete
  - mónada
  - inyección-de-dependencias
  - núcleo-funcional-capa-imperativa
  - estrategia
  - doble-de-prueba
---
# Tagless final

## Resumen

Tagless final describe un conjunto de operaciones del dominio como una interfaz (un «álgebra») cuyos tipos de retorno están envueltos en un constructor de tipos abstracto, y escribe la lógica de negocio como funciones genéricas en ese constructor. Cada intérprete concreto fija el constructor: uno hace de cada operación una `Promise`, otro la hace una transición de estado pura para las pruebas, otro la hace una cadena para imprimir con formato. El programa nunca se convierte en una estructura de datos; es una función que espera un intérprete.

## También conocido como

Final sin etiquetas (finally tagless), codificación final (final encoding), intérprete final con tipos (typed final interpreter). En el código de aplicación de Scala y Haskell a menudo se llama «el estilo tagless final» o simplemente «estilo MTL», por la biblioteca `mtl` de Haskell, cuyas clases de tipos siguen la misma forma.

## Intención

Permitir que una pieza de lógica de negocio se ejecute bajo varias interpretaciones, con cada interpretación revisada por el sistema de tipos, sin construir una estructura de datos intermedia y sin comprometer la lógica con ningún tipo de efecto en particular.

## Problema

Toma la misma lógica de reservas de pedidos que se usa en [Mónada libre](../mónada-libre/): buscar el inventario, reservar cuando hay suficiente, registrar un pedido pendiente si no, y registrar el resultado. Quieres que se ejecute en producción contra un servicio de inventario que devuelve promesas, y en las pruebas como un cómputo rápido, determinista y puro sin bucle de eventos. También quieres un modo «describir» que imprima lo que haría el código para un rastro de auditoría.

Con una interfaz inyectada simple, cada operación devuelve `Promise<T>`, así que la versión de prueba todavía tiene que ser asíncrona y la versión de descripción tiene que simular promesas. Con una mónada libre, puedes interpretar el programa como quieras, pero construyes y recorres un árbol de objetos de instrucción en cada llamada, escribes una función de mapeo para cada instrucción y sufres cuando quieres mezclar las operaciones de inventario con, digamos, un conjunto de instrucciones de pagos.

Quieres la flexibilidad de la interpretación con menos maquinaria.

## Contexto y fuerzas

- **El tipo de efecto debería ser una elección, no algo dado.** Producción quiere promesas, las pruebas quieren valores puros síncronos, el análisis quiere algo completamente distinto.
- **Seguridad de tipos entre los intérpretes.** El compilador debería obligar a cada intérprete a implementar cada operación con los tipos correctos.
- **Composición de capacidades.** Una función que necesita inventario y pagos debería decirlo en su firma, y nada más.
- **Rendimiento.** Asignar una estructura de datos por cada paso, como hace una mónada libre, es un coste que preferirías evitar.
- **El soporte del lenguaje varía.** Tagless final depende de abstraer sobre un constructor de tipos (`F<_>`). Haskell y Scala lo admiten directamente. TypeScript necesita una codificación.
- **Legibilidad.** Las firmas muy genéricas asustan a las personas nuevas. Demasiada abstracción puede enterrar un flujo de trabajo simple.

## Solución

En lugar de un tipo de datos de instrucciones (la codificación «inicial» que usa una mónada libre), declara una interfaz de operaciones: la codificación «final». Parametrízala con un constructor de tipos `F`, para que una operación que devuelve un número tenga tipo `F<number>`. La lógica de negocio recibe el álgebra, más una instancia de [Mónada](../mónada/) para `F` para secuenciar los pasos, y devuelve `F<Result>`. Nunca se entera de qué es `F`.

El nombre viene de Carette, Kiselyov y Shan, que usaron la técnica para escribir intérpretes con tipos para lenguajes embebidos sin las «etiquetas» en tiempo de ejecución que distinguen los casos en una estructura de datos. Los métodos de la interfaz son los constructores del lenguaje; implementar la interfaz es escribir un intérprete.

Los participantes son:

- **Álgebra**: una interfaz como `Inventory<F>` con un método por operación del dominio, cada uno devolviendo `F<T>`.
- **Capacidad de secuencia**: un `Monad<F>` (`of` y `flatMap`) para que los programas puedan encadenar pasos dependientes.
- **Programa**: una función genérica en `F` que usa solo el álgebra y la mónada.
- **Intérpretes**: implementaciones concretas del álgebra y la mónada para un `F` elegido, como `Promise`, una función de estado pura o una cadena constante.

Comparado con la [Inyección de dependencias](../inyección-de-dependencias/) de una interfaz simple, la diferencia es que el *tipo de retorno* también es abstracto, así que los intérpretes son libres de elegir una noción de cómputo completamente distinta. Comparado con el patrón [Estrategia](../estrategia/), la «estrategia» aquí es todo un lenguaje de operaciones, elegido una vez en el borde del programa.

## Estructura

```mermaid
classDiagram
    class Inventory~F~ {
        <<interface>>
        stockLevel(sku) F~number~
        reserve(sku, qty) F~string~
        log(message) F~void~
    }
    class Monad~F~ {
        <<interface>>
        of(a) F~A~
        flatMap(fa, f) F~B~
    }
    class reserveLine~F~ {
        <<function>>
    }
    class PromiseInterpreter
    class StateInterpreter
    reserveLine ..> Inventory : uses
    reserveLine ..> Monad : uses
    PromiseInterpreter ..|> Inventory : F = Promise
    StateInterpreter ..|> Inventory : F = State
```

El programa depende de dos interfaces y nada más. En el borde de la aplicación eliges un intérprete, que fija `F`, y llamas al programa con él. El resultado es un `F<Result>` en el mundo de ese intérprete: una promesa que esperas en producción, o una función que aplicas a un estado inicial en las pruebas.

## Ejemplo

TypeScript no puede escribir `F<_>` directamente, así que este ejemplo usa una codificación pequeña y conocida de los tipos de orden superior: una interfaz con un campo `type` que se refiere a `this["A"]`. Bibliotecas como Effect usan el mismo truco.

```typescript
// Minimal higher-kinded type encoding.
interface HKT { readonly A: unknown; readonly type: unknown }
type Kind<F extends HKT, A> = (F & { readonly A: A })["type"];

interface Monad<F extends HKT> {
  of<A>(value: A): Kind<F, A>;
  flatMap<A, B>(fa: Kind<F, A>, f: (a: A) => Kind<F, B>): Kind<F, B>;
}

// The algebra: domain operations with an abstract result type.
interface Inventory<F extends HKT> {
  stockLevel(sku: string): Kind<F, number>;
  reserve(sku: string, quantity: number): Kind<F, string>;
  log(message: string): Kind<F, void>;
}
```

El programa de negocio es genérico en `F`. No puede esperar con await, no puede tocar una base de datos y no puede hacer trampa: lo único que puede hacer son las operaciones que se le dieron.

```typescript
interface OrderLine { sku: string; quantity: number }

type LineOutcome =
  | { status: "reserved"; sku: string; reservationId: string }
  | { status: "backordered"; sku: string; shortBy: number };

function reserveLine<F extends HKT>(M: Monad<F>, inv: Inventory<F>, line: OrderLine): Kind<F, LineOutcome> {
  return M.flatMap(inv.stockLevel(line.sku), (onHand) => {
    if (onHand < line.quantity) {
      const outcome: LineOutcome = { status: "backordered", sku: line.sku, shortBy: line.quantity - onHand };
      return M.flatMap(inv.log(`backorder ${line.sku}: short by ${outcome.shortBy}`), () => M.of(outcome));
    }
    return M.flatMap(inv.reserve(line.sku, line.quantity), (reservationId) => {
      const outcome: LineOutcome = { status: "reserved", sku: line.sku, reservationId };
      return M.flatMap(inv.log(`reserved ${line.quantity} x ${line.sku}`), () => M.of(outcome));
    });
  });
}

function reserveOrder<F extends HKT>(M: Monad<F>, inv: Inventory<F>, lines: readonly OrderLine[]): Kind<F, LineOutcome[]> {
  return lines.reduce<Kind<F, LineOutcome[]>>(
    (acc, line) => M.flatMap(acc, (done) => M.flatMap(reserveLine(M, inv, line), (o) => M.of([...done, o]))),
    M.of([]),
  );
}
```

El intérprete de producción elige `Promise` como `F`:

```typescript
interface PromiseK extends HKT { readonly type: Promise<this["A"]> }

const promiseMonad: Monad<PromiseK> = {
  of: (value) => Promise.resolve(value),
  flatMap: (fa, f) => fa.then(f),
};

interface InventoryClient {
  stockLevel(sku: string): Promise<number>;
  createReservation(sku: string, quantity: number): Promise<string>;
}

const liveInventory = (client: InventoryClient): Inventory<PromiseK> => ({
  stockLevel: (sku) => client.stockLevel(sku),
  reserve: (sku, quantity) => client.createReservation(sku, quantity),
  log: async (message) => console.info(message),
});
```

El intérprete de prueba elige una transición de estado pura como `F`: una función del estado actual del almacén a un resultado y un estado nuevo. Sin promesas, sin mocks, sin reloj.

```typescript
interface Warehouse { readonly stock: ReadonlyMap<string, number>; readonly logs: readonly string[]; readonly nextId: number }

interface StateK extends HKT { readonly type: (w: Warehouse) => readonly [this["A"], Warehouse] }

const stateMonad: Monad<StateK> = {
  of: (value) => (w) => [value, w],
  flatMap: (fa, f) => (w) => {
    const [a, w2] = fa(w);
    return f(a)(w2);
  },
};

const testInventory: Inventory<StateK> = {
  stockLevel: (sku) => (w) => [w.stock.get(sku) ?? 0, w],
  reserve: (sku, quantity) => (w) => {
    const stock = new Map(w.stock).set(sku, (w.stock.get(sku) ?? 0) - quantity);
    return [`res-${w.nextId}`, { ...w, stock, nextId: w.nextId + 1 }];
  },
  log: (message) => (w) => [undefined, { ...w, logs: [...w.logs, message] }],
};

// Usage: the same program, two interpreters.
const order: OrderLine[] = [
  { sku: "MUG-01", quantity: 2 },
  { sku: "TEE-XL", quantity: 5 },
];

const [outcomes, after] = reserveOrder(stateMonad, testInventory, order)({
  stock: new Map([["MUG-01", 10], ["TEE-XL", 3]]),
  logs: [],
  nextId: 1,
});
console.log(outcomes, after.stock.get("MUG-01")); // reserved + backordered, 8 left

declare const client: InventoryClient;
const live = await reserveOrder(promiseMonad, liveInventory(client), order);
```

Fíjate en que la ejecución de prueba es una llamada de función síncrona ordinaria. Las pruebas basadas en propiedades pueden ejecutarla miles de veces por segundo.

## Cuándo usarlo

- Necesitas que la misma lógica de negocio se ejecute bajo nociones de cómputo de verdad distintas: E/S asíncrona, estado puro para las pruebas, trazado, estimación de costes o generación de código.
- Trabajas en Scala o Haskell, donde las clases de tipos y los tipos de orden superior hacen idiomático el estilo y bibliotecas como Cats Effect y `mtl` lo admiten bien.
- Quieres que las firmas de las funciones declaren las capacidades con precisión: una función que recibe `Inventory<F>` y `Payments<F>` no puede enviar correos.
- Estás escribiendo un [lenguaje específico de dominio](https://en.wikipedia.org/wiki/Domain-specific_language) embebido con varias interpretaciones con tipos, como evaluar, imprimir con formato y optimizar, que es el escenario original de Carette, Kiselyov y Shan.
- Probaste una [Mónada libre](../mónada-libre/) y la asignación por paso o la dificultad de combinar conjuntos de instrucciones se volvió un problema.

## Cuándo no usarlo

- Cada intérprete que necesitas devuelve el mismo tipo de efecto, normalmente `Promise`. Una interfaz simple más la [Inyección de dependencias](../inyección-de-dependencias/) te da la misma capacidad de intercambio con tipos mucho más simples.
- Necesitas inspeccionar o transformar todo el programa antes de ejecutarlo, por ejemplo, para agrupar o reordenar llamadas. Una estructura libre o aplicativa expone el programa como datos; tagless final no.
- Tu equipo escribe principalmente TypeScript, Java o Go y no tiene apetito por las codificaciones de tipos de orden superior. El coste cognitivo es real y los mensajes de error son pobres.
- La lógica del dominio es lo bastante pequeña como para que una división de [Núcleo funcional, capa imperativa](../núcleo-funcional-capa-imperativa/) ya la mantenga pura.
- Te descubres escribiendo código genérico en `F` que solo se usa con un `F`. Eso es abstracción sin cliente.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| No hay estructura de datos intermedia, así que hay menos asignaciones que con una mónada libre | Los programas son funciones, así que no pueden inspeccionarse ni optimizarse como datos |
| El compilador revisa que los intérpretes cubran cada operación | Firmas genéricas pesadas; difíciles para las personas nuevas y para los lenguajes sin tipos de orden superior |
| Las capacidades se componen agregando parámetros o restricciones de clases de tipos | Las leyes (lo que `reserve` debe garantizar) viven en la documentación y las pruebas, no en los tipos |
| Los intérpretes de prueba pueden ser puros y síncronos | Es fácil abstraer de más el código que solo se ejecuta de una forma |
| Agregar un intérprete nuevo no requiere cambiar los programas | Agregar una operación nueva toca a cada intérprete (el [problema de la expresión](https://en.wikipedia.org/wiki/Expression_problem) en la otra dirección) |

La tensión central está entre la abstracción y la sencillez. Abstraer el tipo de efecto te compra intérpretes que serían imposibles con una `Promise` fija, pero cada quien lee paga esa abstracción en cada firma. En Scala y Haskell, donde la comunidad y las herramientas lo esperan, el precio es bajo. En TypeScript la codificación funciona, como muestra el ejemplo, pero la mayoría de los equipos obtienen casi todo el beneficio de una interfaz inyectada que devuelve promesas más un núcleo puro. Elige tagless final cuando de verdad vayas a ejecutar la lógica bajo más de un tipo de efecto.

## Notas de implementación

- **Mantén las álgebras pequeñas y cohesivas.** Separa `Inventory`, `Payments` y `Notifications` en lugar de una sola `AppAlgebra`. Así los programas declaran solo lo que usan.
- **Escribe las leyes.** «Reservar más de lo disponible está permitido y se vuelve negativo» o «reserve es idempotente por pedido» son contratos que cada intérprete debe respetar. Codifícalos como pruebas compartidas que se ejecutan contra cada intérprete.
- **Evita filtrar el intérprete.** En cuanto un programa llama a `.then` sobre su resultado, ya no es genérico. La revisión de código debería atrapar las llamadas específicas de `F` en el código genérico.
- **Cuida la seguridad de la pila.** El intérprete de estado de arriba anida clausuras; las secuencias muy largas pueden desbordar la pila. Un [Trampolín](../trampolín/) dentro de `flatMap` lo soluciona.
- **Prefiere `Applicative` donde los pasos son independientes.** Requerir solo un [Funtor aplicativo](../funtor-aplicativo/) permite que los intérpretes ejecuten los pasos independientes en paralelo.
- **En Scala 3 y Haskell, usa restricciones de clases de tipos** (`F[_]: Monad: Inventory`) en lugar de pasar las instancias a mano.

## Usos conocidos

- La biblioteca `mtl` de Haskell define clases como `MonadState` y `MonadReader` que se usan en el mismo estilo final, y mucho código de aplicación de Haskell se escribe contra ellas.
- Cats y Cats Effect en Scala fomentan escribir los servicios como `trait Service[F[_]]` con intérpretes para `IO` y efectos de prueba; el ecosistema de Typelevel (http4s, Doobie, FS2) está construido así.
- El curso y la colección de código de tagless final de Oleg Kiselyov muestran intérpretes para lenguajes embebidos con tipos, incluidos evaluadores parciales y compiladores.

## Patrones relacionados

- [Mónada libre](../mónada-libre/): la codificación inicial de la misma idea; los programas son datos, la interpretación ocurre después y los programas pueden inspeccionarse.
- [Intérprete](../intérprete/): la versión orientada a objetos; tagless final reemplaza el árbol de sintaxis con una interfaz de constructores.
- [Mónada](../mónada/): la capacidad de secuencia que los programas tagless final le exigen a `F`.
- [Inyección de dependencias](../inyección-de-dependencias/): la técnica más simple cuando el tipo de efecto es fijo.
- [Estrategia](../estrategia/): cambiar un algoritmo detrás de una interfaz; tagless final cambia todo un lenguaje.
- [Núcleo funcional, capa imperativa](../núcleo-funcional-capa-imperativa/): una alternativa arquitectónica para mantener pura la lógica sin abstraer el tipo de efecto.
- [Doble de prueba](../doble-de-prueba/): la forma convencional de reemplazar colaboradores; un intérprete de prueba puro es un doble que cumple por completo las leyes.

## Referencias y lecturas adicionales

- Jacques Carette, Oleg Kiselyov y Chung-chieh Shan, «Finally tagless, partially evaluated: Tagless staged interpreters for simpler typed languages», *Journal of Functional Programming* 19(5), Cambridge University Press, 2009. <https://doi.org/10.1017/S0956796809007205>
- Oleg Kiselyov, «Typed Tagless Final Interpreters», notas de clase, en *Generic and Indexed Programming*, Lecture Notes in Computer Science 7470, Springer, 2012. <https://okmij.org/ftp/tagless-final/course/lecture.pdf>
- Oleg Kiselyov, «Tagless-Final Style», artículos y código recopilados. <https://okmij.org/ftp/tagless-final/>
- Paul Chiusano y Rúnar Bjarnason, *Functional Programming in Scala*, Manning, 2014 (2.ª edición con Michael Pilquist, 2023). <https://www.manning.com/books/functional-programming-in-scala-second-edition>
- Documentación del paquete `mtl`, Hackage. <https://hackage.haskell.org/package/mtl>
- Typelevel, documentación de Cats Effect. <https://typelevel.org/cats-effect/>
- Wikipedia, «Expression problem». <https://en.wikipedia.org/wiki/Expression_problem>
- Wikipedia, «Type class». <https://en.wikipedia.org/wiki/Type_class>
