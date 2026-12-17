---
title: Concurrencia estructurada
slug: concurrencia-estructurada
category: concurrency
kind: pattern
summary: Ata cada tarea concurrente a un alcance léxico que no puede salir hasta que todas sus tareas hayan terminado, para que los errores y la cancelación fluyan a lo largo del árbol de llamadas.
aliases:
  - Viveros
  - Grupos de tareas
  - Alcances de tareas
  - Structured Concurrency
  - Nurseries
  - Task groups
  - Task scopes
tags:
  - concurrency
  - cancellation
  - error-handling
  - async
related:
  - bifurcación-unión
  - futuro-y-promesa
  - propagación-de-plazos
  - tiempo-de-espera
  - la-adquisición-de-recursos-es-inicialización
  - déjalo-fallar
  - solicitudes-de-cobertura
  - pool-de-hilos
---
# Concurrencia estructurada

## Resumen

La concurrencia estructurada dice que las tareas concurrentes, como las llamadas a funciones ordinarias, deben tener un padre claro y un final claro. Arrancas las tareas dentro de un alcance, y el alcance no devuelve hasta que cada tarea que arrancó haya terminado. Si una tarea falla, el alcance cancela a sus hermanas, espera a que se detengan y le reporta el error a quien llamó, así que ninguna tarea sobrevive a su padre y ninguna falla pasa desapercibida.

## También conocido como

Viveros (nurseries, el nombre en Trio), grupos de tareas (task groups, en `asyncio` de Python y en Swift), alcances de tareas (task scopes, el `StructuredTaskScope` de Java) y alcances de corrutinas (en Kotlin).

## Intención

Hacer que la vida del trabajo concurrente siga la estructura del código, para que la cancelación, la propagación de errores y la limpieza de recursos funcionen para las tareas igual que funcionan para las llamadas a funciones anidadas.

## Problema

Tu manejador de la página de producto carga tres cosas en paralelo: los detalles del catálogo, los niveles de existencias y las reseñas. La primera versión se ve así: arrancar tres promesas y luego hacer `await` sobre ellas una por una. Es rápido y funciona en la demostración.

Luego el servicio de inventario se cae. El `await` sobre las existencias lanza un error, el manejador devuelve un error 503 y la solicitud se acaba. Excepto que no: las llamadas al catálogo y a las reseñas siguen ejecutándose. Nadie las canceló, así que terminan cuando terminen, reteniendo sockets y lugares del pool de conexiones. Si luego la llamada de reseñas también falla, su rechazo ya no tiene manejador, y Node.js registra un rechazo no manejado o tumba el proceso, según la configuración. Bajo un pico de tráfico con un servicio de inventario enfermo, las llamadas huérfanas se acumulan más rápido de lo que se vacían.

El problema de fondo es que «arrancar una tarea» es un `goto`. Nathaniel J. Smith presentó este argumento en su ensayo de 2018 sobre el tema: un `spawn` de disparar y olvidar, una sentencia `go` o una promesa sin esperar hacen que el flujo de control salte al vacío, sin garantía de que devuelva alguna vez. Así como la [programación estructurada](https://en.wikipedia.org/wiki/Structured_programming) domó los saltos insistiendo en que cada bloque tenga una entrada y una salida, la concurrencia estructurada doma la creación de tareas insistiendo en que cada tarea se una de vuelta al final del bloque que la arrancó.

## Contexto y fuerzas

- **El paralelismo ahorra latencia.** Las llamadas independientes deberían ejecutarse al mismo tiempo.
- **Los errores no deben desaparecer.** Una falla en cualquier hija debería llegar a quien llama y pueda manejarla.
- **El trabajo abandonado desperdicia recursos.** Cuando el resultado ya no se necesita, el trabajo debería detenerse.
- **La limpieza debe ser confiable.** El código que abre un recurso para un bloque de trabajo espera que nada lo use después de que el bloque sale.
- **La cancelación debe ser cooperativa.** La mayoría de los entornos de ejecución no pueden matar una tarea con seguridad; la tarea tiene que notar una señal y detenerse en un punto seguro.
- **Cierto trabajo de verdad debería sobrevivir a la solicitud.** Los trabajos en segundo plano, las cachés y los ciclos del servidor existen, y necesitan un hogar deliberado.

## Solución

Introduce un objeto alcance (un vivero o grupo de tareas) y hazlo la única forma de arrancar trabajo concurrente.

1. Abre un alcance. Es dueño de un token de cancelación que comparten todas sus tareas, y él mismo es hijo del token de cancelación de quien llama.
2. Crea tareas dentro del alcance. Cada una recibe el token de cancelación del alcance.
3. Cuando cualquier tarea falla, el alcance registra el error y cancela cada otra tarea.
4. Al final del bloque, el alcance espera a que cada tarea termine, con éxito, con un error o reconociendo la cancelación.
5. Solo entonces el alcance devuelve su resultado o vuelve a lanzar el error (o un grupo de errores).

Los participantes son:

- **Alcance**: es dueño de las tareas, del token de cancelación y de los errores recolectados. Es el punto de unión.
- **Tareas hijas**: unidades de trabajo concurrente que observan el token de cancelación.
- **Token de cancelación**: en JavaScript, un `AbortSignal`; se encadena del alcance padre al alcance hijo.
- **Cuerpo**: el código dentro del alcance que crea tareas y normalmente combina sus resultados.

El resultado es un árbol de tareas que refleja el árbol de llamadas. Cancelar un nodo cancela su subárbol, un error en una hoja viaja hacia arriba hasta el manejador más cercano, y cuando una función devuelve, sabes que no dejó nada ejecutándose. Esa última propiedad es lo que hace que el patrón se componga: una función que usa concurrencia por dentro se ve, desde afuera, exactamente igual que una función que no la usa.

La concurrencia estructurada es una disciplina sobre otros mecanismos. [Futuro y promesa](../futuro-y-promesa/) es el descriptor de un resultado; la [Bifurcación-unión](../bifurcación-unión/) es una estrategia para dividir un cómputo en partes paralelas y unirlas. La concurrencia estructurada agrega las reglas sobre la vida, las fallas y la cancelación que hacen seguro usar cualquiera de los dos en todos lados.

## Estructura

```mermaid
flowchart TD
    Caller[caller with request signal] --> Scope[task group scope]
    Scope --> A[task: load product]
    Scope --> B[task: load stock]
    Scope --> C[task: load reviews]
    B -. fails .-> Scope
    Scope -. cancels .-> A
    Scope -. cancels .-> C
    Scope --> Join{all tasks settled?}
    Join -- yes --> Result[return value or rethrow error to caller]
```

Quien llama abre un alcance que hereda su señal de cancelación. El alcance arranca tres tareas. Cuando la tarea de existencias falla, el alcance cancela las otras dos y luego espera en el punto de unión hasta que las tres se hayan detenido de verdad. Solo entonces el control vuelve a quien llamó, llevando el error de existencias. Si la propia señal de quien llama se dispara primero, por ejemplo, porque el cliente HTTP se desconectó, la cancelación fluye hacia abajo a través del alcance hasta cada tarea.

## Ejemplo

JavaScript no tiene un grupo de tareas integrado, pero `AbortController` y las promesas bastan para construir uno. Esta versión recolecta las fallas reales, ignora los errores de cancelación que ella misma causó y se encadena a una señal padre opcional.

```typescript
export class TaskGroup {
  private readonly controller = new AbortController();
  private readonly running = new Set<Promise<void>>();
  private readonly errors: unknown[] = [];
  private readonly detachParent: () => void;
  private closed = false;

  constructor(parent?: AbortSignal) {
    const onParentAbort = () => this.cancel(parent?.reason);
    if (parent?.aborted) onParentAbort();
    else parent?.addEventListener("abort", onParentAbort, { once: true });
    this.detachParent = () => parent?.removeEventListener("abort", onParentAbort);
  }

  get signal(): AbortSignal {
    return this.controller.signal;
  }

  spawn<T>(task: (signal: AbortSignal) => Promise<T>): Promise<T> {
    if (this.closed) throw new Error("cannot spawn into a closed task group");
    const result = (async () => task(this.signal))();
    const settled = result.then(
      () => undefined,
      (error: unknown) => {
        if (this.isCancellation(error)) return;
        this.errors.push(error);
        this.cancel(error); // first real failure cancels the siblings
      },
    );
    this.running.add(settled);
    void settled.finally(() => this.running.delete(settled));
    return result;
  }

  cancel(reason: unknown = new Error("task group canceled")): void {
    if (!this.controller.signal.aborted) this.controller.abort(reason);
  }

  async drain(): Promise<unknown[]> {
    while (this.running.size > 0) await Promise.all(this.running); // tasks may spawn tasks
    this.closed = true;
    this.detachParent();
    return this.errors;
  }

  private isCancellation(error: unknown): boolean {
    const signal = this.controller.signal;
    return signal.aborted && (error === signal.reason || (error instanceof Error && error.name === "AbortError"));
  }
}

export async function withTaskGroup<T>(
  body: (group: TaskGroup) => Promise<T>,
  parent?: AbortSignal,
): Promise<T> {
  const group = new TaskGroup(parent);
  let outcome: { ok: true; value: T } | { ok: false; error: unknown };
  try {
    outcome = { ok: true, value: await body(group) };
  } catch (error) {
    outcome = { ok: false, error };
    group.cancel(error);
  }
  const childErrors = await group.drain(); // never return while children run
  if (childErrors.length === 1) throw childErrors[0];
  if (childErrors.length > 1) throw new AggregateError(childErrors, "several tasks failed");
  if (!outcome.ok) throw outcome.error;
  return outcome.value;
}
```

Aquí está el manejador de la página de producto reescrito con él. Las reseñas son opcionales, así que esa tarea convierte su propia falla en una lista vacía, pero aun así vuelve a lanzar el error cuando la falla es una cancelación.

```typescript
interface Product { sku: string; name: string; priceCents: number }
interface StockLevel { sku: string; available: number }
interface Review { author: string; rating: number; body: string }
interface ProductPage { product: Product; stock: StockLevel; reviews: Review[] }

async function getJson<T>(path: string, signal: AbortSignal): Promise<T> {
  const response = await fetch(new URL(path, "https://internal.example.com"), { signal });
  if (!response.ok) throw new Error(`${path} returned ${response.status}`);
  return (await response.json()) as T;
}

export function loadProductPage(sku: string, signal: AbortSignal): Promise<ProductPage> {
  return withTaskGroup(async (group) => {
    const product = group.spawn((s) => getJson<Product>(`/catalog/${sku}`, s));
    const stock = group.spawn((s) => getJson<StockLevel>(`/inventory/${sku}`, s));
    const reviews = group.spawn(async (s) => {
      try {
        return await getJson<Review[]>(`/reviews/${sku}?limit=20`, s);
      } catch (error) {
        if (s.aborted) throw error; // cancellation is not ours to swallow
        return []; // reviews are optional
      }
    });
    return { product: await product, stock: await stock, reviews: await reviews };
  }, signal);
}

// In the HTTP handler: one deadline for the whole tree of work.
const page = await loadProductPage("KB-101", AbortSignal.timeout(800));
```

Si la llamada de inventario falla, las solicitudes del catálogo y de las reseñas se abortan, `loadProductPage` espera a que se detengan y quien llama recibe el error de inventario. Si pasa la fecha límite de 800 milisegundos, las tres se abortan juntas. En ambos casos, cuando la función devuelve, nada de lo que arrancó sigue ejecutándose.

## Cuándo usarlo

- Manejadores de solicitudes que se distribuyen a varios servicios y combinan los resultados.
- Cualquier código que arranca tareas y necesita que las fallas de esas tareas lleguen a quien llama.
- Trabajo que debería detenerse cuando la persona usuaria se va a otra página, el cliente se desconecta o pasa una fecha límite.
- Carreras o coberturas: arrancar varios intentos, tomar la primera buena respuesta y cancelar el resto (consulta [Solicitudes de cobertura](../solicitudes-de-cobertura/)).
- Bibliotecas que usan concurrencia por dentro pero quieren verse como funciones ordinarias para quienes las llaman.

## Cuándo no usarlo

- Trabajo en segundo plano de verdad de vida larga, como el ciclo de aceptación de un servidor o un refrescador de caché. Todavía pertenece a un alcance, pero ese alcance es la vida de la aplicación, no la de la solicitud; no lo fuerces dentro de un alcance de solicitud.
- Efectos secundarios de disparar y olvidar que deben sobrevivir a la solicitud, como enviar un correo de recibo después del checkout. Entrégalos a una cola durable en lugar de a una tarea.
- Entornos de ejecución o bibliotecas que ignoran la cancelación. Un alcance que espera una tarea que no se puede cancelar simplemente espera; corrige primero el soporte de cancelación o aísla la llamada.
- Operaciones secuenciales individuales. Un alcance con una sola tarea agrega ceremonia y nada más.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| No hay tareas huérfanas: la concurrencia de una función termina cuando devuelve | El alcance espera a que la hija más lenta reconozca la cancelación |
| Los errores siempre llegan a quien llama, nunca a un rechazo no manejado | Requiere cancelación cooperativa en todos los niveles |
| La cancelación y las fechas límite se propagan automáticamente hacia abajo del árbol | El trabajo en segundo plano necesita un alcance explícito de vida más larga |
| La limpieza es confiable porque los recursos sobreviven a cada tarea que los usa | Varias fallas concurrentes necesitan agregarse, por ejemplo, con `AggregateError` |
| El código concurrente se compone como el código secuencial | Es poco familiar para los equipos acostumbrados a crear tareas con libertad; algunas APIs se resisten |

La tensión central está entre el control y la conveniencia. Crear tareas sin estructura es fácil de escribir y fácil de hacer mal, porque la vida de cada tarea es un acuerdo privado que nadie hace cumplir. La concurrencia estructurada hace cumplir el acuerdo, lo que de vez en cuando te obliga a esperar una cancelación lenta o a crear un alcance a nivel de aplicación para el trabajo en segundo plano genuino. Ese costo es pequeño comparado con depurar una solicitud que «terminó» mientras sus tareas seguían escribiendo en una conexión de base de datos cerrada.

## Notas de implementación

- **Pasa la señal a todos lados.** Cada llamada de E/S dentro de una tarea debería recibir el `AbortSignal` de la tarea. Una llamada que lo ignora mantiene esperando a todo el alcance.
- **Separa la cancelación de la falla.** Tragarse los errores en una tarea está bien solo cuando el error no es una cancelación, como muestra la tarea de reseñas. Si no, conviertes «detente» en «sigue adelante».
- **Pon las fechas límite arriba.** Una fecha límite en la señal externa llega a cada tarea, que es la mitad dentro del proceso de la [Propagación de plazos](../propagación-de-plazos/). Las tareas individuales pueden agregar un [Tiempo de espera](../tiempo-de-espera/) más estricto.
- **Decide la política de errores.** «Fallar con el primer error, cancelar el resto» es el comportamiento por defecto común. Algunos alcances en cambio recolectan todos los resultados, o tienen éxito con el primer éxito; el alcance de tareas estructurado de Java los ofrece como políticas de unión.
- **Limpia con alcances.** Combina un grupo de tareas con una limpieza al estilo de [La adquisición de recursos es inicialización](../la-adquisición-de-recursos-es-inicialización/), como `try`/`finally` o `await using`, para que los recursos se cierren solo después de que terminen sus tareas.
- **Usa linters para las promesas sueltas.** Reglas como `@typescript-eslint/no-floating-promises` atrapan las tareas arrancadas fuera de cualquier alcance.

## Usos conocidos

- Trio, la biblioteca asíncrona de Python, introdujo los viveros, y Python 3.11 agregó `asyncio.TaskGroup` en la misma línea.
- Las corrutinas de Kotlin exigen que cada corrutina se lance en un `CoroutineScope`, y un padre espera a sus hijas.
- La concurrencia de Swift proporciona `withTaskGroup` y `async let`, con cancelación automática de las tareas hijas.
- Java agregó `StructuredTaskScope` como una API en vista previa, primero en JDK 21 (JEP 453) y revisada en versiones posteriores.
- Tokio, en Rust, ofrece `JoinSet`, que aborta sus tareas cuando se suelta.
- libdill de Martin Sústrik, una biblioteca de C, fue una implementación temprana que usó el término en 2016.

## Patrones relacionados

- [Bifurcación-unión](../bifurcación-unión/): una estrategia de descomposición paralela; la concurrencia estructurada aporta las reglas de vida y de fallas alrededor de la bifurcación y la unión.
- [Futuro y promesa](../futuro-y-promesa/): el descriptor del resultado de cada hija; por sí solo no dice nada sobre quién lo espera.
- [Propagación de plazos](../propagación-de-plazos/): lleva las fechas límite a través de las fronteras entre servicios, como las señales de cancelación las llevan a través del árbol de tareas.
- [Tiempo de espera](../tiempo-de-espera/): un límite local sobre una tarea, a menudo combinado con la fecha límite general del alcance.
- [La adquisición de recursos es inicialización](../la-adquisición-de-recursos-es-inicialización/): la misma idea de vida atada a un alcance, aplicada a los recursos en lugar de a las tareas.
- [Déjalo fallar](../déjalo-fallar/): los árboles de supervisión de Erlang también enlazan las vidas de las tareas en una jerarquía, pero reinician a las hijas que fallan en lugar de hacer fallar al padre.
- [Solicitudes de cobertura](../solicitudes-de-cobertura/): una carrera estructurada donde las perdedoras se cancelan.
- [Pool de hilos](../pool-de-hilos/): un ejecutor de tareas; la concurrencia estructurada gobierna la vida de las tareas sin importar qué pool las ejecute.

## Referencias y lecturas adicionales

- Nathaniel J. Smith, «Notes on structured concurrency, or: Go statement considered harmful», 2018. <https://vorpus.org/blog/notes-on-structured-concurrency-or-go-statement-considered-harmful/>
- Martin Sústrik, «Structured Concurrency», 250bpm, 2016. <https://250bpm.com/p/structured-concurrency>
- Wikipedia, «Structured concurrency». <https://en.wikipedia.org/wiki/Structured_concurrency>
- OpenJDK, «JEP 453: Structured Concurrency (Preview)». <https://openjdk.org/jeps/453>
- Documentación de Python, «Coroutines and Tasks», sección «Task Groups». <https://docs.python.org/3/library/asyncio-task.html>
- Documentación de Trio, «Trio's core functionality». <https://trio.readthedocs.io/en/stable/reference-core.html>
- Documentación de Kotlin, «Coroutines basics». <https://kotlinlang.org/docs/coroutines-basics.html>
- Apple Developer Documentation, «TaskGroup». <https://developer.apple.com/documentation/swift/taskgroup>
- Edsger W. Dijkstra, «Go To Statement Considered Harmful», *Communications of the ACM*, 11(3), 1968. El argumento que la concurrencia estructurada extiende a las tareas.
