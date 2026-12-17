---
title: Iterador
slug: iterador
category: object-oriented-design
kind: pattern
summary: Da acceso secuencial a los elementos de una colección a través de un objeto cursor separado, sin exponer cómo los almacena la colección.
aliases:
  - Cursor
  - Iterator
  - Enumerador
tags:
  - gof
  - behavioral
  - collections
  - lazy-evaluation
related:
  - compuesto
  - visitante
  - método-de-fábrica
  - memento
  - evaluación-perezosa
  - paginación
  - plegado
  - reemplazar-bucle-con-pipeline
---
# Iterador

## Resumen

El Iterador separa el recorrido de una colección de la colección misma. La colección entrega un objeto iterador que recuerda por dónde va y devuelve un elemento a la vez, de modo que el código cliente puede recorrer un árbol, un mapa hash, una API paginada o un flujo infinito con el mismo bucle `for`. En los lenguajes modernos el patrón viene integrado: en TypeScript es el protocolo de iteración detrás de `for...of`, la sintaxis de propagación y los [generadores](https://en.wikipedia.org/wiki/Generator_(computer_programming)).

## También conocido como

Cursor, el nombre que el libro [Design Patterns](https://en.wikipedia.org/wiki/Design_Patterns) da como alias. Quienes programan bases de datos conocen la misma idea como un [cursor](https://en.wikipedia.org/wiki/Cursor_(databases)) sobre un conjunto de resultados. C# y .NET lo llaman enumerador.

## Intención

Proporcionar una forma de acceder secuencialmente a los elementos de un objeto agregado sin exponer su representación interna. Dicho de otro modo: la colección decide cómo se organizan sus datos, el iterador decide cómo recorrerlos y el cliente solo pregunta «¿siguiente?» hasta que la respuesta es «terminado».

## Problema

Piensa en un sistema de asignación de personal para un almacén. Los turnos se guardan en un `Map` indexado por fecha, porque la consulta más común es «¿quién trabaja el martes?». Varias otras partes del sistema también necesitan recorrer los turnos:

- Nómina recorre cada turno en orden de fecha para sumar las horas.
- La pantalla de programación lista los turnos de un empleado para las próximas dos semanas.
- Una verificación de cumplimiento busca a cualquiera que trabaje más de seis días seguidos.

La primera implementación exponía el mapa con un método `getShiftsByDate()`, y cada consumidor escribía su propio bucle anidado: ordenar las claves, buscar cada día, recorrer los turnos de ese día, filtrar. Tres meses después el equipo movió los turnos a un array ordenado para acelerar las consultas por rango. Todos los consumidores se rompieron, porque todos conocían la disposición del almacenamiento.

Un segundo problema llegó con la exportación del historial de pedidos. Los pedidos viven detrás de una API REST que devuelve 100 a la vez con un token `nextCursor`. La primera función de exportación cargaba cada página en un array gigante antes de procesar nada. Para un comerciante grande eso significaba cientos de miles de pedidos en memoria y dos minutos de espera antes de escribir la primera fila. Cuando la exportación solo necesitaba «el primer pedido de más de 1000 $», traía todo igualmente.

Ambos problemas tienen la misma raíz: el código que consume los elementos está enredado con el código que sabe de dónde vienen los elementos y cómo obtener el siguiente.

## Contexto y fuerzas

- **La representación debe mantenerse privada.** Las colecciones cambian su disposición interna por rendimiento; los consumidores no deberían notarlo.
- **Una colección, muchos recorridos.** En orden, en orden inverso, filtrado por empleado, dentro de un rango de fechas, primero en profundidad o primero en anchura.
- **Puede haber varios recorridos en curso a la vez.** Dos consumidores que iteran la misma colección no deben compartir una posición.
- **Los elementos pueden ser costosos o ilimitados.** Las páginas llegan por la red, los archivos pueden ser más grandes que la memoria y algunas secuencias nunca terminan.
- **Una interfaz uniforme es valiosa.** El código que recorre «una secuencia de turnos» no debería preocuparse de si esos turnos vinieron de un array, un árbol o una API.
- **La iteración y la mutación se llevan mal.** Cambiar una colección mientras se recorre puede saltar o repetir elementos.

## Solución

Saca el estado del recorrido (la posición actual) y la lógica del recorrido (cómo llegar al siguiente elemento) de la colección y ponlos en un objeto iterador. La colección ofrece un método que crea un iterador. El iterador ofrece una operación esencial: dame el siguiente elemento o dime que ya no quedan. Como cada llamada crea un iterador nuevo, varios recorridos pueden ejecutarse a la vez sin estorbarse.

Los participantes son:

- **Iterador**: la interfaz para recorrer, en TypeScript `Iterator<T>` con `next(): IteratorResult<T>` (y su hermano asíncrono `AsyncIterator<T>`).
- **Iterador concreto**: lleva la posición de un recorrido. La mayoría de las veces una función generadora lo escribe por ti.
- **Agregado**: la interfaz para crear iteradores, en TypeScript `Iterable<T>` con `[Symbol.iterator]()`.
- **Agregado concreto**: la colección, como `ShiftSchedule`, que devuelve iteradores que conocen su disposición interna.

El libro del GoF distingue los **iteradores externos**, donde el cliente llama a `next()` y controla el bucle, de los **iteradores internos**, donde el cliente pasa una función y la colección ejecuta el bucle (`forEach`, `map`, `reduce`). El protocolo de JavaScript es externo; los métodos de los arrays son internos. Los iteradores externos son más flexibles (puedes detenerte antes, intercalar dos secuencias o hacer pausas entre elementos), y por eso son la base sobre la que se construye el lenguaje.

Los generadores hacen baratos de escribir los iteradores concretos. Una función generadora es una [corrutina](https://en.wikipedia.org/wiki/Coroutine) que se pausa en cada `yield` y se reanuda en la siguiente llamada a `next()`, así que la posición del iterador es simplemente el estado local suspendido del generador. La iteración a través de un generador también es perezosa: ningún elemento se calcula hasta que alguien lo pide, que es lo que hace práctica la [Evaluación perezosa](../evaluación-perezosa/) de secuencias grandes o infinitas.

## Estructura

```mermaid
classDiagram
    class Client
    class Iterable~T~ {
        <<interface>>
        +[Symbol.iterator]() Iterator~T~
    }
    class Iterator~T~ {
        <<interface>>
        +next() IteratorResult~T~
        +return?() IteratorResult~T~
    }
    class ShiftSchedule {
        -byDate: Map~string, Shift[]~
        +[Symbol.iterator]() Iterator~Shift~
        +forEmployee(id) Generator~Shift~
    }
    class ShiftGenerator {
        -suspended position
    }
    Client --> Iterable~T~ : asks for iterator
    Client --> Iterator~T~ : calls next()
    Iterable~T~ <|.. ShiftSchedule
    Iterator~T~ <|.. ShiftGenerator
    ShiftSchedule ..> ShiftGenerator : creates
```

El cliente le pide un iterador a `ShiftSchedule` y luego llama a `next()` hasta que indica `done`. El iterador del horario es un generador que conoce la disposición del mapa por fecha; el cliente nunca ve ese mapa. `return()` es el gancho opcional que un bucle `for...of` llama cuando sale antes, dándole al iterador la oportunidad de liberar recursos.

## Ejemplo

La colección mantiene privado su almacenamiento y expone varios recorridos, todos como iteradores:

```typescript
type Role = "picker" | "packer" | "driver";

interface Shift {
  id: string;
  employeeId: string;
  date: string;  // YYYY-MM-DD
  start: string; // HH:MM
  end: string;
  role: Role;
}

class ShiftSchedule implements Iterable<Shift> {
  // Stored by date for fast daily lookups; consumers never see this layout.
  private readonly byDate = new Map<string, Shift[]>();

  add(shift: Shift): void {
    const day = this.byDate.get(shift.date) ?? [];
    day.push(shift);
    day.sort((a, b) => a.start.localeCompare(b.start));
    this.byDate.set(shift.date, day);
  }

  on(date: string): readonly Shift[] {
    return this.byDate.get(date) ?? [];
  }

  // Default traversal: every shift in date and start-time order.
  *[Symbol.iterator](): Generator<Shift> {
    for (const date of [...this.byDate.keys()].sort()) {
      yield* this.on(date);
    }
  }

  *between(from: string, to: string): Generator<Shift> {
    for (const shift of this) {
      if (shift.date > to) return; // sorted, so stop early
      if (shift.date >= from) yield shift;
    }
  }

  *forEmployee(employeeId: string): Generator<Shift> {
    for (const shift of this) if (shift.employeeId === employeeId) yield shift;
  }
}
```

Los consumidores usan construcciones ordinarias del lenguaje. Ninguno sabe del mapa:

```typescript
const schedule = new ShiftSchedule();
schedule.add({ id: "s1", employeeId: "e7", date: "2026-12-14", start: "06:00", end: "14:00", role: "picker" });
schedule.add({ id: "s2", employeeId: "e9", date: "2026-12-14", start: "14:00", end: "22:00", role: "packer" });
schedule.add({ id: "s3", employeeId: "e7", date: "2026-12-15", start: "06:00", end: "12:00", role: "driver" });

const hours = (s: Shift) => {
  const [sh = 0, sm = 0] = s.start.split(":").map(Number);
  const [eh = 0, em = 0] = s.end.split(":").map(Number);
  return (eh * 60 + em - (sh * 60 + sm)) / 60;
};

let total = 0;
for (const shift of schedule) total += hours(shift);       // payroll: 22 hours

const mine = [...schedule.forEmployee("e7")].map((s) => s.date); // ["2026-12-14", "2026-12-15"]
const monday = Array.from(schedule.between("2026-12-14", "2026-12-14"), (s) => s.id); // ["s1", "s2"]
```

Por debajo, `for...of` es iteración externa simple. Escrito a mano, es el bucle que describe el libro del GoF:

```typescript
const it = schedule[Symbol.iterator]();
for (let step = it.next(); !step.done; step = it.next()) {
  console.log(step.value.id);
}
```

Ahora la exportación de pedidos. Un generador asíncrono oculta la paginación y solo trae la siguiente página cuando el consumidor terminó con la actual:

```typescript
interface OrderSummary {
  id: string;
  placedAt: string;
  totalCents: number;
  status: "paid" | "shipped" | "refunded";
}

interface OrdersPage { orders: OrderSummary[]; nextCursor: string | null }

async function* allOrders(baseUrl: string, since: string, pageSize = 100): AsyncGenerator<OrderSummary> {
  let cursor: string | null = null;
  do {
    const url = new URL("/v1/orders", baseUrl);
    url.searchParams.set("since", since);
    url.searchParams.set("limit", String(pageSize));
    if (cursor) url.searchParams.set("cursor", cursor);

    const response = await fetch(url, { signal: AbortSignal.timeout(5_000) });
    if (!response.ok) throw new Error(`orders request failed: ${response.status}`);
    const page = (await response.json()) as OrdersPage;

    yield* page.orders;
    cursor = page.nextCursor;
  } while (cursor);
}
```

Los consumidores tienen exactamente el mismo aspecto que los síncronos, más `await`:

```typescript
const api = "https://api.shop.example";

// Streams every order through, one page in memory at a time.
let refundedCents = 0;
for await (const order of allOrders(api, "2026-11-01")) {
  if (order.status === "refunded") refundedCents += order.totalCents;
}

// Stops after the first match; later pages are never requested.
async function firstLargeOrder(since: string): Promise<OrderSummary | undefined> {
  for await (const order of allOrders(api, since)) {
    if (order.totalCents > 100_000) return order;
  }
  return undefined;
}
```

Salir antes del bucle llama al `return()` del generador, así que el generador se detiene en su `yield` actual y nunca trae otra página. Si hubiera abierto un archivo o un cursor de base de datos, un `try...finally` alrededor del cuerpo del bucle dentro del generador lo cerraría.

Pequeños auxiliares genéricos componen iteradores sin materializar arrays:

```typescript
function* take<T>(source: Iterable<T>, count: number): Generator<T> {
  if (count <= 0) return;
  for (const item of source) {
    yield item;
    if (--count === 0) return;
  }
}

const nextThreeShifts = [...take(schedule.between("2026-12-14", "2026-12-31"), 3)];
```

Los entornos de ejecución de JavaScript recientes incluyen auxiliares de iteradores (`map`, `filter`, `take`, `drop`) en `Iterator.prototype`, así que a menudo puedes encadenar estas operaciones directamente en lugar de escribir las tuyas.

## Cuándo usarlo

- Quieres que los clientes recorran una colección sin depender de cómo se almacena, para poder cambiar el almacenamiento después.
- Una colección soporta varios recorridos útiles (por fecha, por empleado, en orden inverso, primero en profundidad) y quieres que cada uno sea un método reutilizable con nombre.
- Los elementos se producen de forma perezosa: API paginadas, archivos leídos línea por línea, conjuntos de resultados de bases de datos, secuencias generadas o flujos infinitos.
- Los consumidores pueden detenerse antes, y no quieres pagar por elementos que nunca miran.
- Quieres que las colecciones personalizadas funcionen con los bucles, la propagación, la desestructuración y las funciones de biblioteca del lenguaje.

## Cuándo no usarlo

- Los datos ya son un array y los consumidores necesitan acceso aleatorio, longitud o indexación. Devuelve un `readonly T[]` y ahórrate la ceremonia.
- Necesitas aplicar muchas operaciones distintas a una estructura heterogénea, no solo recorrerla. Eso es un [Visitante](../visitante/), que puede usar un iterador por debajo.
- El consumidor necesita volver a visitar elementos o iterar dos veces. Un generador solo se puede consumir una vez; da a quienes llaman un iterable nuevo o un array materializado.
- Otro código muta la colección durante el recorrido. Los iteradores sobre datos que cambian o fallan rápido o saltan y repiten elementos en silencio; toma una instantánea primero o usa una estructura inmutable.
- Lo único que alguien quiere es un resultado agregado. Un [Plegado](../plegado/) (`reduce`) o una consulta en la base de datos expresa la intención con más claridad que un bucle.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Oculta a los clientes la representación de la colección | Un objeto más por recorrido, con un pequeño coste en tiempo de ejecución |
| Varios recorridos de la misma colección pueden ejecutarse de forma independiente | Los iteradores de una sola pasada sorprenden a quienes intentan iterar dos veces |
| Perezoso: los elementos se calculan o se traen solo cuando se piden | La pereza traslada los errores y los efectos secundarios en el momento del consumo, que puede estar lejos del lugar de la llamada |
| Un protocolo uniforme funciona con `for...of`, la propagación y el código de biblioteca | El comportamiento ante la modificación concurrente es fácil de dejar indefinido |
| Salir antes detiene el trabajo y libera recursos mediante `return()` | Los pipelines largos de generadores son más difíciles de depurar que los arrays que puedes inspeccionar |

La tensión central está entre la pereza y la visibilidad. Un array es ansioso e inspeccionable: puedes registrarlo, medirlo e iterarlo dos veces. Un iterador es perezoso y opaco: puede transmitir gigabytes en memoria constante y detenerse en el instante en que terminas, pero hace su trabajo después, una sola vez y fuera de la vista. Devuelve arrays cuando las colecciones son pequeñas y finitas, y devuelve iteradores cuando el tamaño, el coste o la salida anticipada importan.

## Notas de implementación

- **Prefiere los generadores a las clases iteradoras escritas a mano.** Un generador gestiona correctamente por ti el estado, `done` y `return()`. Escribe una clase solo cuando el iterador necesite métodos adicionales, como `peek()`.
- **Devuelve un iterador nuevo desde `[Symbol.iterator]()` cada vez.** Un iterable que devuelve el mismo iterador dos veces rompe en silencio el segundo bucle.
- **Limpia en `finally`.** El código después de un `yield` puede no ejecutarse nunca si el consumidor sale antes, pero un bloque `finally` sí se ejecuta. Cierra ahí archivos, cursores y conexiones.
- **Decide qué pasa con la modificación concurrente.** Documenta que la mutación durante la iteración no está definida, detéctala con un contador de versión y lanza un error (como hacen las colecciones de Java), o itera sobre una instantánea. Para el estado persistente que no debe cambiar a mitad del recorrido, un iterador puede capturar un [Memento](../memento/) de la posición.
- **Mantén dentro los detalles de la paginación.** En las API, el iterador debería ser dueño de los cursores, los tamaños de página y los reintentos. Los consumidores solo deberían ver elementos. Es la pareja natural del lado del cliente de la [Paginación](../paginación/) del lado del servidor.
- **Cuida la contrapresión en los iteradores asíncronos.** Un bucle `for await` extrae un elemento a la vez, lo que es contrapresión natural. Traer por adelantado la siguiente página mientras se procesa la actual acelera las cosas, pero limita el búfer.
- **Los compuestos necesitan iteradores de árbol.** Iterar un [Compuesto](../compuesto/) primero en profundidad es un generador recursivo con `yield*` sobre cada hijo. El [Método de fábrica](../método-de-fábrica/) de la colección (aquí `[Symbol.iterator]`) elige qué iterador concreto devolver.
- **Los bucles pueden volverse pipelines.** Cuando un bucle con iterador filtra y transforma, [Reemplazar bucle con pipeline](../reemplazar-bucle-con-pipeline/) a menudo aclara la intención.

## Usos conocidos

- JavaScript y TypeScript definen los protocolos de iterable e iterador que usan `for...of`, la propagación, `Array.from`, `Map`, `Set` y los generadores, además de los iterables asíncronos para `for await...of`.
- Java define `Iterable` e `Iterator`, que usa el bucle `for` mejorado; sus colecciones lanzan `ConcurrentModificationException` cuando se modifican durante la iteración.
- C# define `IEnumerable<T>` e `IEnumerator<T>`, y `yield return` genera enumeradores.
- El protocolo de iteradores de Python (PEP 234) y los generadores (PEP 255) sustentan cada bucle `for` del lenguaje.
- El trait `Iterator` de Rust ofrece adaptadores perezosos como `map` y `filter` que se compilan a bucles ajustados.
- La biblioteca de Node.js de Stripe y el AWS SDK for JavaScript v3 exponen los endpoints de listas paginadas como iterables asíncronos, así que quienes llaman recorren los resultados sin gestionar tokens de página.
- El lenguaje de programación CLU, diseñado por el grupo de Barbara Liskov en los años setenta, introdujo los iteradores como funcionalidad del lenguaje.

## Patrones relacionados

- [Compuesto](../compuesto/): los iteradores son la forma estándar de recorrer estructuras compuestas, a menudo de forma recursiva.
- [Visitante](../visitante/): aplica una operación a cada elemento de una estructura; el Iterador solo proporciona los elementos.
- [Método de fábrica](../método-de-fábrica/): el método de una colección para crear su iterador es un método de fábrica que elige el iterador concreto correcto.
- [Memento](../memento/): un iterador puede capturar su posición como un memento para que un recorrido se pueda pausar y reanudar.
- [Evaluación perezosa](../evaluación-perezosa/): los generadores hacen perezosa la iteración, calculando los elementos solo bajo demanda.
- [Paginación](../paginación/): el patrón del lado del servidor que un iterador paginador oculta al código cliente.
- [Plegado](../plegado/): la contraparte de iteración interna que consume toda una secuencia en un solo valor.
- [Reemplazar bucle con pipeline](../reemplazar-bucle-con-pipeline/): la refactorización que convierte bucles explícitos sobre iteradores en operaciones encadenadas.

## Referencias y lecturas adicionales

- Erich Gamma, Richard Helm, Ralph Johnson y John Vlissides, *Design Patterns: Elements of Reusable Object-Oriented Software*, Addison-Wesley, 1994. La entrada original del catálogo para Iterator.
- Eric Freeman y Elisabeth Robson, *Head First Design Patterns*, 2.ª edición, O'Reilly Media, 2020. El capítulo 9 trata Iterator junto con Composite.
- Barbara Liskov, Alan Snyder, Russell Atkinson y Craig Schaffert, «Abstraction Mechanisms in CLU», *Communications of the ACM*, 1977. Introduce los iteradores como construcción del lenguaje.
- Jeremy Gibbons y Bruno C. d. S. Oliveira, «The Essence of the Iterator Pattern», *Journal of Functional Programming*, 2009. Una explicación funcional de lo que la iteración realmente requiere.
- MDN Web Docs, «Iteration protocols». <https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Iteration_protocols>
- Ka-Ping Yee y Guido van Rossum, «PEP 234: Iterators», 2001. <https://peps.python.org/pep-0234/>
- Refactoring.Guru, «Iterator». <https://refactoring.guru/design-patterns/iterator>
- Wikipedia, «Iterator pattern». <https://en.wikipedia.org/wiki/Iterator_pattern>
