---
title: Evaluación perezosa
slug: evaluación-perezosa
category: functional
kind: pattern
summary: Retrasa el cálculo de un valor hasta que algo de verdad lo necesite, y calcúlalo como máximo una vez, para que puedas describir datos grandes o infinitos y pagar solo por la parte que usas.
aliases:
  - Llamada por necesidad
  - Evaluación diferida
  - Evaluación no estricta
  - Lazy Evaluation
  - Call-by-need
  - Deferred evaluation
  - Non-strict evaluation
tags:
  - performance
  - streams
  - generators
  - functional-programming
related:
  - memoización
  - iterador
  - inicialización-diferida
  - carga-diferida
  - composición-de-funciones
  - tuberías-y-filtros
  - reemplazar-bucle-con-pipeline
  - lista-virtualizada
---
# Evaluación perezosa

## Resumen

La [evaluación perezosa](https://en.wikipedia.org/wiki/Lazy_evaluation) pospone la evaluación de una expresión hasta que se exige su valor, y luego guarda el resultado en caché para que se evalúe como máximo una vez. Te permite escribir un productor de datos grandes, caros o incluso infinitos, combinarlo con consumidores que toman solo lo que necesitan y hacer que el programa haga solo el trabajo que el consumidor extrae. Haskell es perezoso por defecto; en los lenguajes estrictos como TypeScript obtienes los mismos beneficios con thunks, iteradores y generadores.

## También conocido como

Llamada por necesidad (call-by-need), evaluación diferida (deferred evaluation), evaluación no estricta (non-strict evaluation; en sentido estricto, la no estrictez es la semántica y la pereza es una implementación de ella).

## Intención

Separar *qué* valores podría producir un cómputo de *cuántos* de ellos se necesitan, para que la generación y la selección puedan escribirse y reutilizarse de forma independiente, y el trabajo que nunca se necesita nunca se haga.

## Problema

Cuentas por cobrar quiere una «lista de seguimiento»: las primeras 20 facturas vencidas de clientes con buen historial, en el orden en que las devuelve la API de facturación. La API de facturación está paginada, 200 facturas por página, y un inquilino grande tiene 400 páginas.

El código obvio es ansioso. Obtiene todas las páginas en un arreglo, filtra las vencidas, filtra por buen historial (lo que necesita una búsqueda del cliente por factura) y luego toma las primeras 20. En un inquilino grande eso son 400 solicitudes HTTP, 80,000 facturas en memoria y miles de búsquedas de clientes, para producir una lista que estaba completa después de la segunda página.

Así que el equipo lo reescribe como un solo ciclo: obtener una página, revisar cada factura, buscar al cliente, agregarla al resultado, romper en 20, obtener la siguiente página. Ahora es rápido, pero cada asunto está enredado con los demás. La paginación, el filtrado, la revisión del cliente y el límite viven todos en una función de 60 líneas. Cuando otro informe necesita «las primeras 50 facturas de más de $10,000 de clientes europeos», nada se puede reutilizar, así que alguien copia el ciclo y lo edita.

John Hughes describió exactamente esta tensión en «Why Functional Programming Matters»: la evaluación ansiosa te obliga a fusionar productores y consumidores por eficiencia, lo que destruye la modularidad. La pereza te permite mantenerlos separados *y* eficientes.

## Contexto y fuerzas

- **La modularidad quiere etapas pequeñas y componibles.** «Todas las facturas», «solo las vencidas», «solo los buenos clientes» y «las primeras 20» son ideas separadas.
- **La eficiencia quiere la terminación temprana.** Deja de obtener datos en cuanto el consumidor tenga suficiente.
- **Algunos datos no tienen límite.** Los flujos de eventos, los reintentos con retrasos crecientes y las secuencias de ID no tienen un final natural.
- **Algunos valores son caros y a menudo no se usan.** Una diferencia de auditoría detallada, una sección grande de un informe o un objeto de configuración que solo necesita un camino del código.
- **El momento y el orden de los efectos importan.** En un lenguaje con efectos secundarios, diferir la evaluación también difiere cuándo ocurren los efectos, lo que puede sorprenderte.
- **La memoria puede ir para cualquier lado.** La pereza evita construir colecciones intermedias grandes, pero los thunks sin evaluar también pueden acumularse y fugarse.

## Solución

Representa un valor todavía no calculado como un *[thunk](https://en.wikipedia.org/wiki/Thunk)*: una función sin argumentos más un espacio para el resultado. Forzar el thunk la primera vez ejecuta la función y guarda el resultado; forzarlo otra vez devuelve el resultado guardado. Eso es la llamada por necesidad, y es [Memoización](../memoización/) de un solo valor.

Representa una secuencia perezosa como algo de lo que jalas un elemento a la vez. En TypeScript, las herramientas naturales son los [generadores](https://en.wikipedia.org/wiki/Generator_(computer_programming)) y el protocolo de iteradores: una función generadora se ejecuta solo hasta su siguiente `yield`, luego se suspende hasta que el consumidor pida más. Los generadores asíncronos hacen lo mismo para las fuentes que necesitan `await`, como las API paginadas.

Construye pipelines a partir de pequeñas etapas perezosas (`map`, `filter`, `take`), cada una de las cuales tira de la anterior. El consumidor al final impulsa toda la cadena; cuando deja de extraer, cada etapa se detiene.

Los participantes son:

- **Thunk**: un valor diferido y memoizado.
- **Productor**: un generador que puede producir una secuencia arbitrariamente larga, posiblemente infinita.
- **Transformadores perezosos**: etapas que reciben un iterable y devuelven un iterable sin consumirlo de forma ansiosa.
- **Consumidor**: el código que extrae los valores (`for...of`, `for await...of`, spread) y decide cuándo detenerse.

## Estructura

```mermaid
sequenceDiagram
    participant C as Consumer (take 20)
    participant F as filter(goodStanding)
    participant O as filter(overdue)
    participant P as invoicePages
    participant API as Billing API
    C->>F: next()
    F->>O: next()
    O->>P: next()
    P->>API: GET page 1 (only when buffer is empty)
    API-->>P: 200 invoices
    P-->>O: invoice
    O-->>F: overdue invoice
    F-->>C: invoice for good customer
    Note over C,P: repeats until the consumer has 20, then return() closes every stage
```

La demanda fluye de derecha a izquierda: el consumidor pide, cada etapa le pide a la etapa anterior, y solo el productor toca la API. Los datos fluyen de vuelta un elemento a la vez. Cuando el consumidor se detiene, `return()` se propaga de vuelta por la cadena para que el productor pueda liberar recursos.

## Ejemplo

Un thunk memoizado para valores diferidos individuales:

```typescript
class Lazy<T> {
  private state: { forced: false; thunk: () => T } | { forced: true; value: T };

  constructor(thunk: () => T) {
    this.state = { forced: false, thunk };
  }

  get value(): T {
    if (!this.state.forced) {
      this.state = { forced: true, value: this.state.thunk() };
    }
    return this.state.value;
  }

  map<U>(f: (t: T) => U): Lazy<U> {
    return new Lazy(() => f(this.value));
  }
}
```

Etapas perezosas reutilizables para secuencias asíncronas:

```typescript
async function* filterAsync<T>(source: AsyncIterable<T>, keep: (t: T) => boolean | Promise<boolean>): AsyncGenerator<T> {
  for await (const item of source) {
    if (await keep(item)) yield item;
  }
}

async function* takeAsync<T>(source: AsyncIterable<T>, count: number): AsyncGenerator<T> {
  if (count <= 0) return;
  let taken = 0;
  for await (const item of source) {
    yield item;
    if (++taken >= count) return; // leaving the loop calls source.return()
  }
}

async function toArray<T>(source: AsyncIterable<T>): Promise<T[]> {
  const out: T[] = [];
  for await (const item of source) out.push(item);
  return out;
}
```

El productor solo sabe de paginación. Obtiene una página cuando, y solo cuando, el consumidor agotó la anterior:

```typescript
interface Invoice { id: string; customerId: string; amountCents: number; dueDate: string; paid: boolean }
interface Page { items: Invoice[]; nextCursor: string | null }

interface BillingApi {
  listInvoices(cursor: string | null): Promise<Page>;
  customerStanding(customerId: string): Promise<"good" | "collections" | "closed">;
}

async function* allInvoices(api: BillingApi): AsyncGenerator<Invoice> {
  let cursor: string | null = null;
  let pages = 0;
  try {
    do {
      const page: Page = await api.listInvoices(cursor);
      pages++;
      yield* page.items;
      cursor = page.nextCursor;
    } while (cursor !== null);
  } finally {
    console.info(`invoice scan stopped after ${pages} page(s)`);
  }
}
```

La composición se lee como el requisito, y cada etapa es reutilizable:

```typescript
const isOverdue = (today: string) => (inv: Invoice) => !inv.paid && inv.dueDate < today;

function chaseList(api: BillingApi, today: string, limit = 20): Promise<Invoice[]> {
  const standing = new Map<string, Lazy<Promise<boolean>>>();
  const inGoodStanding = (inv: Invoice): Promise<boolean> => {
    let lazy = standing.get(inv.customerId);
    if (!lazy) {
      lazy = new Lazy(() => api.customerStanding(inv.customerId).then((s) => s === "good"));
      standing.set(inv.customerId, lazy);
    }
    return lazy.value; // looked up once per customer, and only for overdue invoices
  };

  return toArray(takeAsync(filterAsync(filterAsync(allInvoices(api), isOverdue(today)), inGoodStanding), limit));
}

// A different report reuses the same producer with different stages.
async function firstLargeOverdue(api: BillingApi, today: string): Promise<Invoice | undefined> {
  for await (const inv of filterAsync(allInvoices(api), (i) => isOverdue(today)(i) && i.amountCents > 1_000_000)) {
    return inv;
  }
  return undefined;
}
```

Para el inquilino grande, `chaseList` normalmente registra «stopped after 2 page(s)». Nada en `allInvoices` sabe del límite, y nada en `takeAsync` sabe de paginación: la pereza de los generadores es lo que les permite cooperar.

## Cuándo usarlo

- Un consumidor necesita solo un prefijo de un resultado potencialmente grande: las primeras N coincidencias, «¿algún elemento cumple X?», buscar hasta encontrar.
- La fuente está paginada, llega en flujo o es infinita (API basadas en cursores, flujos de mensajes, secuencias de ID o de fechas, calendarios de reintentos).
- Quieres componer un pipeline de transformaciones pequeñas y reutilizables sin materializar arreglos intermedios.
- Un valor es caro y solo se necesita en algunos caminos del código, como una diferencia detallada que se incluye solo cuando un nivel de registro está activado.
- Estás escribiendo Haskell, o usando estructuras perezosas en otros lenguajes (`LazyList` de Scala, los streams de Java, LINQ de C#, los generadores de Python), y quieres usarlas de forma idiomática.

## Cuándo no usarlo

- De todos modos necesitas cada elemento y la colección cabe cómodamente en memoria. Los arreglos ansiosos son más simples de depurar y a menudo más rápidos.
- La evaluación tiene efectos secundarios cuyo momento importa (escrituras, cobros, notificaciones). Diferirlos hace que el orden de los efectos dependa de quién extrae y cuándo.
- La secuencia perezosa se consumiría más de una vez. Los generadores son de un solo uso; una segunda pasada no ve nada en silencio, y volver a crear la fuente repite el trabajo.
- Los errores deben aparecer en un punto conocido. Con la pereza, una falla en la página 37 aparece dondequiera que esté el consumidor cuando extrae hasta ahí.
- Las estructuras perezosas de larga duración retendrían grandes cadenas de thunks sin evaluar o referencias a entradas grandes (una [fuga de espacio](https://en.wikipedia.org/wiki/Space_leak)).

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Los productores y los consumidores se mantienen separados y reutilizables, y aun así solo se hace el trabajo necesario. | Es más difícil predecir cuándo (y si) se ejecuta el código. |
| Funciona con fuentes sin límite y muy grandes. | Fugas de espacio por thunks acumulados o referencias retenidas. |
| Evita las colecciones intermedias en los pipelines. | Depurar es más difícil: las trazas de la pila muestran al consumidor, no la lógica del productor. |
| Los valores caros no cuestan nada cuando no se usan. | Los iteradores de un solo uso sorprenden a quienes iteran dos veces. |
| La terminación temprana cierra los recursos mediante `return()`. | El costo por elemento de los generadores puede superar a un ciclo ansioso ajustado. |

La tensión central es la modularidad y la eficiencia de un lado, la previsibilidad del otro. Hughes argumentó que la pereza es uno de los dos tipos de «pegamento» (junto con las funciones de orden superior) que hacen modulares a los programas funcionales. El precio es que el orden de evaluación ya no es el orden en que lees el código. En un lenguaje puro eso es casi inofensivo; en TypeScript, mantén los efectos secundarios en los bordes de los pipelines perezosos y haz del consumidor el único lugar que decide cuánto extraer.

## Notas de implementación

- **Estricto por defecto, perezoso a propósito.** En TypeScript, la pereza es opcional. Usa generadores para las secuencias y un thunk `Lazy` para los valores individuales. No la simules con getters que recalculan cada vez; eso es llamada por nombre, no llamada por necesidad.
- **Limpia en `finally`.** Cuando un consumidor sale de `for...of` o `for await...of` con break, el entorno de ejecución llama a `return()` sobre el iterador, lo que ejecuta el bloque `finally` del productor. Cierra ahí los cursores, las conexiones y los descriptores de archivos.
- **No olvides la contrapresión.** Un generador asíncrono basado en extraer tiene contrapresión natural: obtiene datos solo cuando se le pide. Convertirlo en un emisor de eventos o prefetchear pierde eso a menos que agregues un búfer limitado.
- **Memoiza, pero a propósito.** Los thunks recuerdan su valor para siempre. Guarda en caché por solicitud (como hace `chaseList` con su mapa `standing`), no de forma global, a menos que los datos de verdad nunca cambien.
- **Auxiliares de iteradores.** Los entornos de ejecución de JavaScript recientes incluyen `Iterator.prototype.map`, `filter`, `take` y `drop` para los iteradores síncronos, lo que hace innecesarias las etapas escritas a mano en muchos casos. Revisa tu entorno de ejecución objetivo antes de depender de ellos.
- **Pruebas.** Usa un productor falso que cuente cuántos elementos o páginas se extrajeron, y afirma que el consumidor se detuvo temprano.

## Usos conocidos

- Haskell evalúa de forma perezosa por defecto, y sus funciones de listas estándar están diseñadas alrededor de eso.
- Los generadores y `itertools` de Python, LINQ de C# con `IEnumerable`, los streams de Java, `LazyList` de Scala y las secuencias de Kotlin proporcionan todos pipelines perezosos basados en extraer.
- Los generadores y los generadores asíncronos de JavaScript implementan secuencias perezosas en el lenguaje, y los streams legibles de Node.js pueden consumirse de forma perezosa con `for await...of`.
- Los cursores de bases de datos y los constructores de consultas de los ORM difieren la ejecución hasta que se iteran los resultados.
- El lenguaje de expresiones de Nix es perezoso, así que evaluar un paquete de un conjunto grande de paquetes evalúa solo las definiciones de las que depende ese paquete.

## Patrones relacionados

- [Memoización](../memoización/): la llamada por necesidad memoiza un valor diferido; la memoización guarda en caché una función sobre muchas entradas.
- [Iterador](../iterador/): el protocolo orientado a objetos sobre el que se construyen las secuencias perezosas.
- [Inicialización diferida](../inicialización-diferida/): difiere la creación de un objeto hasta su primer uso; es evaluación perezosa aplicada a un campo o a un singleton.
- [Carga diferida](../carga-diferida/): difiere la carga de datos relacionados desde una base de datos hasta que se accede a ellos, una forma de aplicación empresarial de la misma idea.
- [Tuberías y filtros](../tuberías-y-filtros/): el primo arquitectónico; las etapas perezosas son filtros dentro del proceso con flujo basado en extraer.
- [Reemplazar bucle con pipeline](../reemplazar-bucle-con-pipeline/): la refactorización que convierte un ciclo fusionado a mano en etapas componibles, que la pereza mantiene eficientes.
- [Composición de funciones](../composición-de-funciones/): los pipelines perezosos son composiciones de transformadores de secuencias.
- [Lista virtualizada](../lista-virtualizada/): renderiza solo las filas visibles de una lista larga, pereza aplicada a la interfaz.

## Referencias y lecturas adicionales

- John Hughes, «Why Functional Programming Matters», *The Computer Journal* 32(2), 1989. <https://www.cse.chalmers.se/~rjmh/Papers/whyfp.html>
- Peter Henderson y James H. Morris Jr., «A Lazy Evaluator», *Proceedings of the 3rd ACM Symposium on Principles of Programming Languages* (POPL), 1976.
- Daniel P. Friedman y David S. Wise, «CONS Should Not Evaluate Its Arguments», en *Automata, Languages and Programming* (ICALP), Edinburgh University Press, 1976.
- Harold Abelson y Gerald Jay Sussman con Julie Sussman, *Structure and Interpretation of Computer Programs*, 2.ª edición, MIT Press, 1996. Sección 3.5, «Streams».
- Chris Okasaki, *Purely Functional Data Structures*, Cambridge University Press, 1998. La evaluación perezosa como herramienta para la eficiencia amortizada.
- John Launchbury, «A Natural Semantics for Lazy Evaluation», *Proceedings of the 20th ACM Symposium on Principles of Programming Languages* (POPL), 1993.
- MDN Web Docs, «function*». <https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Statements/function*>
- Wikipedia, «Lazy evaluation». <https://en.wikipedia.org/wiki/Lazy_evaluation>
