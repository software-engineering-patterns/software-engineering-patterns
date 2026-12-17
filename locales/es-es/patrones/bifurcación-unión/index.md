---
title: Bifurcación-unión
slug: bifurcación-unión
category: concurrency
kind: pattern
summary: Divide una tarea en subtareas independientes, ejecútalas en paralelo, espera a que todas terminen y combina sus resultados, de forma recursiva hasta que las piezas sean lo bastante pequeñas para resolverse directamente.
aliases:
  - Paralelismo de divide y vencerás
  - Fork-Join
  - Fork/Join
  - Divide and conquer parallelism
  - Spawn-sync
tags:
  - parallelism
  - divide-and-conquer
  - multicore
  - data-parallelism
related:
  - robo-de-trabajo
  - pool-de-hilos
  - mapreduce
  - dispersión-recolección
  - barrera
  - concurrencia-estructurada
  - futuro-y-promesa
  - monoide
---
# Bifurcación-unión

## Resumen

La bifurcación-unión paraleliza un cómputo dividiéndolo en subtareas (la bifurcación), ejecutándolas de forma concurrente, esperando a cada una de ellas (la unión) y fusionando sus resultados. Aplicada de forma recursiva, convierte un [algoritmo de divide y vencerás](https://en.wikipedia.org/wiki/Divide-and-conquer_algorithm) en uno paralelo: los problemas grandes se dividen hasta que las piezas quedan por debajo de un umbral, las piezas pequeñas se resuelven de forma secuencial y los resultados se fusionan de vuelta por el árbol. Es la forma estándar de usar cada núcleo de una máquina para un solo trabajo grande limitado por CPU.

## También conocido como

Fork/Join (el framework de Java), paralelismo de divide y vencerás (divide-and-conquer parallelism) y spawn-sync (las palabras clave de Cilk para bifurcar y unir).

## Intención

Reducir el tiempo transcurrido de un cómputo grande y divisible ejecutando en paralelo sus partes independientes, mientras se mantiene la estructura del programa tan simple como la versión secuencial de divide y vencerás.

## Problema

Cada noche, una empresa de pagos concilia el libro mayor del día anterior: unos 20 millones de asientos de cargos, reembolsos y comisiones de 40 000 comercios. El proceso calcula el volumen bruto, los reembolsos y las comisiones por comercio y los compara con el archivo de liquidación del banco. Escrito como un solo bucle tarda 40 minutos en un núcleo, mientras los otros 15 núcleos de la máquina de lotes están ociosos. La ventana de liquidación es de 30 minutos.

La corrección obvia es cortar el libro mayor en 16 pedazos iguales, uno por núcleo. Eso ayuda, pero menos de lo esperado: los pedazos no son igual de caros (algunos contienen conversiones de moneda, algunos comercios tienen cantidades patológicas de reembolsos diminutos), así que unos cuantos pedazos terminan tarde y el resto de la máquina los espera. Mientras tanto, alguien sugiere compartir un `Map` global de totales entre los hilos, lo que trae candados, contención y el riesgo de una [condición de carrera](https://en.wikipedia.org/wiki/Race_condition) en el código más sensible al dinero que tiene la empresa.

Lo que el proceso necesita es una forma de dividir el trabajo en piezas lo bastante pequeñas para equilibrarse, que cada pieza produzca su propio resultado parcial sin escrituras compartidas y combinar los resultados parciales de una forma que dé exactamente la misma respuesta que el bucle secuencial.

## Contexto y fuerzas

- **El trabajo es divisible.** La entrada puede dividirse en partes que pueden procesarse de forma independiente.
- **Los resultados parciales deben combinarse.** La operación de fusión tiene que ser [asociativa](https://en.wikipedia.org/wiki/Associative_property) para que la agrupación de la división no cambie la respuesta; los totales, los recuentos, los mínimos y las secuencias ordenadas califican.
- **La granularidad importa.** Cada tarea tiene un coste de creación, de planificación y (en algunos entornos de ejecución) de copiar los datos. Las tareas demasiado finas desperdician tiempo en ese coste; las demasiado gruesas dejan núcleos ociosos. Consulta la [granularidad](https://en.wikipedia.org/wiki/Granularity_(parallel_computing)).
- **La carga es desigual.** Las piezas de datos del mismo tamaño rara vez son piezas de trabajo del mismo coste.
- **Las partes secuenciales limitan la aceleración.** Dividir, fusionar y cargar la entrada suelen ser secuenciales, y la [ley de Amdahl](https://en.wikipedia.org/wiki/Amdahl%27s_law) pone un tope a la ganancia en consecuencia.
- **Las escrituras compartidas destruyen el beneficio.** Los candados o los atómicos disputados dentro de la parte paralela convierten el código paralelo de nuevo en código serial con pasos extra.

## Solución

Escribe el cómputo como una función recursiva con un caso base secuencial:

1. Si el problema es más pequeño que un umbral, resuélvelo directamente con código secuencial ordinario.
2. Si no, divídelo en dos o más subproblemas independientes.
3. Bifurca: empieza a resolver los subproblemas de forma concurrente. Un refinamiento común es bifurcar todos menos uno y resolver el último en el hilo actual, lo que ahorra una tarea.
4. Une: espera a que cada subproblema termine.
5. Combina los resultados parciales y retorna.

Melvin Conway describió la bifurcación y la unión como primitivas para sistemas multiprocesador en 1963. El artículo de 2000 de Doug Lea, «A Java Fork/Join Framework», convirtió la forma recursiva en una biblioteca práctica, y el mismo diseño está debajo de `ForkJoinPool` de Java, los streams paralelos y muchos otros entornos de ejecución.

Los participantes son:

- **Tarea**: una descripción de un subproblema, a menudo solo un rango de índices sobre una entrada compartida de solo lectura.
- **Umbral**: el tamaño por debajo del cual una tarea se ejecuta de forma secuencial.
- **Divisor**: divide una tarea en subtareas.
- **Resolvedor**: el algoritmo secuencial para las tareas pequeñas.
- **Combinador**: fusiona los resultados parciales; idealmente asociativo y con un valor identidad, lo que lo vuelve un [Monoide](../monoide/).
- **Ejecutor**: un pool de hilos worker que ejecuta las tareas bifurcadas, normalmente planificado con [Robo de trabajo](../robo-de-trabajo/) para que las tareas desiguales se equilibren solas.

La bifurcación-unión describe la *forma* del cómputo. El robo de trabajo describe cómo un entorno de ejecución *planifica* las tareas que crea. Son ideas separadas que casi siempre se usan juntas.

## Estructura

```mermaid
flowchart TB
    R["reconcile(0..20M)"] -->|fork| A["reconcile(0..10M)"]
    R -->|fork| B["reconcile(10M..20M)"]
    A -->|fork| A1["solve 0..5M"]
    A -->|fork| A2["solve 5M..10M"]
    B -->|fork| B1["solve 10M..15M"]
    B -->|fork| B2["solve 15M..20M"]
    A1 -->|join| MA[merge]
    A2 -->|join| MA
    B1 -->|join| MB[merge]
    B2 -->|join| MB
    MA -->|join| M[merge: totals per merchant]
    MB -->|join| M
```

El árbol crece hacia abajo dividiéndose hasta que cada hoja queda por debajo del umbral (en una ejecución real hay muchos más niveles y hojas de los dibujados). Las hojas se ejecutan en paralelo en el pool de workers. Los resultados fluyen de vuelta hacia arriba: cada nodo interno une a sus hijos y fusiona sus resultados, y la fusión de la raíz es la respuesta final. Como la fusión es asociativa, el resultado no depende del orden en que terminen las hojas.

## Ejemplo

Node.js ejecuta JavaScript en un hilo por isolate, así que el paralelismo de CPU significa [worker threads](https://nodejs.org/api/worker_threads.html). La recursión y la fusión se ejecutan en el hilo principal; las hojas se ejecutan en un pequeño pool de workers. El mismo archivo sirve como programa principal y como script del worker.

```typescript
import { Worker, isMainThread, parentPort } from "node:worker_threads";
import { availableParallelism } from "node:os";

interface LedgerEntry {
  merchantId: string;
  kind: "charge" | "refund" | "fee";
  amountCents: number;
}

interface MerchantTotal { grossCents: number; refundsCents: number; feesCents: number }
type MerchantTotals = Record<string, MerchantTotal>;

// Sequential solver: runs inside a worker on one leaf.
function summarize(entries: readonly LedgerEntry[]): MerchantTotals {
  const totals: MerchantTotals = {};
  for (const entry of entries) {
    const total = (totals[entry.merchantId] ??= { grossCents: 0, refundsCents: 0, feesCents: 0 });
    if (entry.kind === "charge") total.grossCents += entry.amountCents;
    else if (entry.kind === "refund") total.refundsCents += entry.amountCents;
    else total.feesCents += entry.amountCents;
  }
  return totals;
}

// Combiner: associative, with {} as the identity.
function mergeTotals(left: MerchantTotals, right: MerchantTotals): MerchantTotals {
  const merged: MerchantTotals = { ...left };
  for (const [merchantId, r] of Object.entries(right)) {
    const l = merged[merchantId];
    merged[merchantId] = l
      ? { grossCents: l.grossCents + r.grossCents, refundsCents: l.refundsCents + r.refundsCents, feesCents: l.feesCents + r.feesCents }
      : r;
  }
  return merged;
}
```

Un pool mínimo le entrega cada hoja a un worker inactivo y encola el resto. Un pool de producción también reemplazaría a los workers caídos; consulta [Pool de hilos](../pool-de-hilos/).

```typescript
interface QueuedJob<In, Out> { input: In; resolve: (output: Out) => void; reject: (error: unknown) => void }

class WorkerPool<In, Out> {
  private readonly idle: Worker[] = [];
  private readonly queue: QueuedJob<In, Out>[] = [];

  constructor(script: URL, size: number) {
    for (let i = 0; i < size; i++) this.idle.push(new Worker(script));
  }

  run(input: In): Promise<Out> {
    return new Promise((resolve, reject) => {
      this.queue.push({ input, resolve, reject });
      this.dispatch();
    });
  }

  private dispatch(): void {
    while (this.idle.length > 0 && this.queue.length > 0) {
      const worker = this.idle.pop() as Worker;
      const job = this.queue.shift() as QueuedJob<In, Out>;
      const onMessage = (output: Out) => {
        cleanup();
        this.idle.push(worker);
        job.resolve(output);
        this.dispatch();
      };
      const onError = (error: unknown) => {
        cleanup();
        job.reject(error);
      };
      const cleanup = () => {
        worker.off("message", onMessage);
        worker.off("error", onError);
      };
      worker.on("message", onMessage);
      worker.on("error", onError);
      worker.postMessage(job.input);
    }
  }

  async close(): Promise<void> {
    await Promise.all(this.idle.map((worker) => worker.terminate()));
  }
}
```

La función de bifurcación-unión en sí es corta. Ambas mitades se bifurcan, `Promise.all` es la unión y la fusión ocurre en el camino de vuelta hacia arriba.

```typescript
const LEAF_SIZE = 250_000; // tuned by measurement: large enough to amortize copying to a worker

async function reconcile(
  entries: readonly LedgerEntry[],
  from: number,
  to: number,
  pool: WorkerPool<readonly LedgerEntry[], MerchantTotals>,
): Promise<MerchantTotals> {
  if (to - from <= LEAF_SIZE) return pool.run(entries.slice(from, to));
  const middle = from + Math.floor((to - from) / 2);
  const [left, right] = await Promise.all([
    reconcile(entries, from, middle, pool),
    reconcile(entries, middle, to, pool),
  ]);
  return mergeTotals(left, right);
}

declare function loadLedger(day: string): Promise<LedgerEntry[]>;
declare function compareWithSettlement(day: string, totals: MerchantTotals): Promise<void>;

if (isMainThread) {
  const day = "2026-12-10";
  const entries = await loadLedger(day);
  const pool = new WorkerPool<readonly LedgerEntry[], MerchantTotals>(new URL(import.meta.url), availableParallelism());
  try {
    const totals = await reconcile(entries, 0, entries.length, pool);
    await compareWithSettlement(day, totals);
  } finally {
    await pool.close();
  }
} else {
  parentPort?.on("message", (chunk: LedgerEntry[]) => parentPort?.postMessage(summarize(chunk)));
}
```

Las hojas superan en número a los workers (partir a la mitad 20 millones de asientos hasta que cada pieza tenga como máximo 250 000 da 128 hojas para 16 workers), lo que es deliberado: cuando una hoja resulta inesperadamente cara, los otros workers siguen extrayendo las hojas restantes en lugar de esperar, así que el problema de los pedazos desiguales casi desaparece. Y como `mergeTotals` es asociativa, la respuesta es idéntica a ejecutar `summarize` sobre todo el libro mayor, lo que hace fácil probar la versión paralela contra la secuencial.

## Cuándo usarlo

- Un trabajo limitado por CPU sobre un conjunto de datos grande puede dividirse en partes independientes: agregaciones, ordenamiento, búsqueda, procesamiento de imágenes o vídeo, simulaciones con pruebas independientes.
- El algoritmo es recursivo por naturaleza (merge sort, quicksort, recorrido de árboles, integración numérica por subdivisión).
- Los resultados parciales se combinan con una operación asociativa.
- Tienes varios núcleos y el tiempo transcurrido del trabajo importa.
- Dentro de una solicitud, necesitas varios cómputos independientes cuyos resultados se combinan antes de responder.

## Cuándo no usarlo

- Los datos caben en unos cuantos milisegundos de trabajo secuencial. El coste de las tareas superará la ganancia.
- Las subtareas dependen de los resultados intermedios de las otras durante el cómputo. Usa una [Barrera](../barrera/) entre fases o un pipeline en su lugar.
- El trabajo es mayormente esperar E/S. La concurrencia simple con futuros basta; no necesitas CPUs en paralelo.
- El conjunto de datos es más grande que una máquina. Usa [MapReduce](../mapreduce/) o un motor distribuido, que aplican la misma idea de dividir y combinar a través de un clúster con tolerancia a fallos.
- La fusión no es asociativa o no es barata. Una fusión tan cara como las hojas vuelve a la raíz un cuello de botella secuencial.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Usa cada núcleo para un solo trabajo, a menudo con una aceleración casi lineal | Crear, planificar y copiar datos para las tareas agrega coste |
| Conserva la estructura y la legibilidad del algoritmo secuencial | Ajustar el umbral depende de la carga de trabajo y del hardware |
| Los resultados parciales evitan las escrituras compartidas y los candados | Se requiere asociatividad para tener resultados correctos y deterministas |
| Muchas tareas pequeñas equilibran automáticamente el trabajo desigual | La división, la fusión y la E/S secuenciales limitan la aceleración (ley de Amdahl) |
| Los resultados deterministas facilitan probar contra la versión secuencial | Las excepciones y la cancelación a través de muchas subtareas requieren cuidado |

La tensión central es la granularidad. Las tareas de grano fino equilibran bien la carga y mantienen ocupado cada núcleo, y las de grano grueso mantienen bajo el coste. La forma recursiva con un umbral resuelve ambas cosas: el árbol es lo bastante profundo para producir muchas más tareas que núcleos, y las hojas son lo bastante grandes para amortizar su coste. Empieza con una hoja que tome más o menos un milisegundo o más de trabajo, mide y ajusta; la respuesta correcta para una JVM con memoria compartida es muy distinta de Node.js, donde la entrada de cada hoja se copia a otro hilo.

## Notas de implementación

- **Evita copiar en Node.js.** Clonar de forma estructurada arrays de objetos es caro. Para cargas de trabajo reales, guarda el libro mayor en arrays tipados por columnas sobre un `SharedArrayBuffer` y envía solo rangos de índices a los workers, para que la bifurcación casi no cueste nada.
- **Calcula una mitad tú mismo.** En los entornos de ejecución basados en hilos, el modismo clásico es bifurcar la mitad izquierda, calcular la mitad derecha en el hilo actual y luego unir la izquierda. Reduce a la mitad el número de tareas.
- **No bloquees un hilo del pool mientras unes** a menos que el entorno de ejecución lo admita. `ForkJoinPool` de Java permite que un hilo que une ejecute otras tareas mientras espera; un pool de hilos fijo simple puede interbloquearse cuando cada hilo espera tareas que siguen en la cola.
- **Propaga los fallos y cancela a los hermanos.** Cuando una hoja falla, normalmente no tiene sentido terminar las demás. Las APIs basadas en alcances de la [Concurrencia estructurada](../concurrencia-estructurada/) cancelan a los hermanos automáticamente.
- **Cuidado con las fusiones de punto flotante.** La suma de punto flotante no es exactamente asociativa, así que las sumas paralelas pueden diferir de las secuenciales en los últimos dígitos. Usa enteros (céntimos, como arriba) o suma compensada cuando la reproducibilidad exacta importe.
- **Compara el rendimiento contra la versión secuencial** con varios tamaños de entrada. Por debajo de cierto tamaño, la versión paralela será más lenta, y el código que despacha debería recurrir a la secuencial.

## Usos conocidos

- `ForkJoinPool` y `RecursiveTask` de Java (Java 7), que también impulsan los streams paralelos.
- La Task Parallel Library de .NET: `Parallel.Invoke`, `Parallel.For` y PLINQ.
- Cilk y OpenCilk, cuyas palabras clave `cilk_spawn` y `cilk_sync` expresan directamente la bifurcación y la unión.
- Las regiones paralelas y las tareas con `taskwait` de OpenMP en C, C++ y Fortran.
- La biblioteca Rayon de Rust, cuya función `join` es el bloque de construcción de sus iteradores paralelos.
- `parallel_invoke`, `task_group` y `parallel_reduce` de Intel oneTBB.

## Patrones relacionados

- [Robo de trabajo](../robo-de-trabajo/): el algoritmo de planificación que hace eficiente la bifurcación-unión al permitir que los workers inactivos tomen tareas de los ocupados.
- [Pool de hilos](../pool-de-hilos/): los hilos worker que ejecutan las tareas bifurcadas.
- [MapReduce](../mapreduce/): dividir, procesar y combinar a través de un clúster en lugar de a través de núcleos.
- [Dispersión-recolección](../dispersión-recolección/): el pariente de mensajería, que distribuye una solicitud entre varios destinatarios y agrega sus respuestas.
- [Barrera](../barrera/): sincroniza a los workers paralelos entre las fases de un cómputo, donde una unión espera una sola vez al final.
- [Concurrencia estructurada](../concurrencia-estructurada/): hace de la bifurcación y la unión alcances léxicos, con cancelación y propagación de errores automáticas.
- [Futuro y promesa](../futuro-y-promesa/): las subtareas bifurcadas normalmente devuelven futuros, y unir es esperarlos.
- [Monoide](../monoide/): la forma algebraica (fusión asociativa más identidad) que hace correcta la combinación de resultados parciales.

## Referencias y lecturas adicionales

- Doug Lea, «A Java Fork/Join Framework», Proceedings of the ACM 2000 Conference on Java Grande, 2000. <https://doi.org/10.1145/337449.337465>
- Doug Lea, *Concurrent Programming in Java: Design Principles and Patterns*, 2.ª edición, Addison-Wesley, 1999.
- Melvin E. Conway, «A Multiprocessor System Design», AFIPS Fall Joint Computer Conference, 1963.
- Timothy G. Mattson, Beverly A. Sanders y Berna L. Massingill, *Patterns for Parallel Programming*, Addison-Wesley, 2004.
- Michael McCool, Arch D. Robison y James Reinders, *Structured Parallel Programming: Patterns for Efficient Computation*, Morgan Kaufmann, 2012.
- Oracle, documentación de la API de Java SE 21, «ForkJoinPool». <https://docs.oracle.com/en/java/javase/21/docs/api/java.base/java/util/concurrent/ForkJoinPool.html>
- Microsoft, «Task Parallel Library (TPL)». <https://learn.microsoft.com/en-us/dotnet/standard/parallel-programming/task-parallel-library-tpl>
- Wikipedia, «Fork–join model». <https://en.wikipedia.org/wiki/Fork%E2%80%93join_model>
