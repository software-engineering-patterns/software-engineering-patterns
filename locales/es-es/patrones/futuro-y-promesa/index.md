---
title: Futuro y promesa
slug: futuro-y-promesa
category: concurrency
kind: pattern
summary: Representa un resultado que todavía no existe como un valor ordinario que puedes pasar, combinar y esperar, mientras un lado escritor separado lo llena exactamente una vez.
aliases:
  - Futuro
  - Promesa
  - Diferido
  - Tarea
  - Eventual
  - Future and Promise
  - Future
  - Promise
  - Deferred
  - Task
tags:
  - asynchrony
  - async-await
  - composition
  - non-blocking
related:
  - infierno-de-callbacks
  - token-de-finalización-asíncrona
  - solicitud-respuesta-asíncrona
  - bucle-de-eventos
  - concurrencia-estructurada
  - objeto-activo
  - fusión-de-solicitudes
  - mónada
---
# Futuro y promesa

## Resumen

Un futuro es un marcador de posición para un valor que algún cómputo concurrente producirá después; una promesa es el lado escribible que entrega ese valor, o un error, exactamente una vez. Como el marcador de posición es un valor ordinario, puedes devolverlo, guardarlo, entregárselo a otro código y combinarlo con otros marcadores antes de que el resultado exista. En TypeScript, `Promise<T>` cumple ambos roles, y [async/await](https://en.wikipedia.org/wiki/Async/await) es sintaxis construida encima de él.

## También conocido como

Future, Promise, Deferred (jQuery, Twisted), Task (.NET), `CompletableFuture` (Java) y «eventual» (el lenguaje E). Las palabras se usan de forma inconsistente. En Java, C++ y Scala, el *futuro* es el lado de lectura y la *promesa* es el lado de escritura. En JavaScript, un solo objeto llamado `Promise` es el lado de lectura, y las funciones `resolve` y `reject` que se le entregan a su ejecutor son el lado de escritura.

## Intención

Separar el inicio de un cómputo del consumo de su resultado, para que quien llama pueda seguir trabajando, arrancar otras operaciones en paralelo y componer resultados sin anidar callbacks ni estacionar un hilo mientras espera.

## Problema

Imagina una página de checkout que necesita tres cosas antes de poder renderizarse: una cotización de precio del servicio de precios, los niveles de existencias del inventario y una estimación de envío. Cada llamada tarda unos 150 ms. Con [callbacks](https://en.wikipedia.org/wiki/Callback_(computer_programming)), la forma natural de escribirlo es anidarlos: llamar a precios, y en su callback llamar a inventario, y en ese callback llamar a envíos. La página ahora tarda 450 ms en lugar de 150 ms, porque nada se ejecuta en paralelo. El manejo de errores se copia en cada callback. Y cuando la gerente de producto pide «espera a los tres, pero muestra la página sin envío si ese falla», el anidamiento se convierte en una máquina de estados hecha a mano con contadores y banderas. Así es como las bases de código caen en el [Infierno de callbacks](../infierno-de-callbacks/).

El enfoque opuesto, bloquear un hilo por llamada, se lee bien pero cuesta una pila de hilo por cada solicitud en curso y ni siquiera existe en un entorno de ejecución de un solo hilo como Node.js o el navegador.

Un segundo problema, más silencioso, está debajo. Supón que a estos servicios se llega mediante una sola conexión WebSocket que multiplexa las solicitudes. Las respuestas devuelven en un solo manejador `message`, en cualquier orden. El código que envió «cotiza el SKU 42» en algún lugar profundo del flujo de checkout necesita *su* respuesta, no la siguiente respuesta. Sin un descriptor de primera clase para «la respuesta a esta solicitud en particular», cada quien que llama tiene que registrar una continuación en alguna tabla compartida, y la lógica de tiempos de espera y conexiones caídas se dispersa entre todos ellos.

## Contexto y fuerzas

- **La espera domina.** La mayor parte del tiempo transcurrido en el código de servicios se gasta esperando la red o el disco, no calculando.
- **Quienes llaman quieren traslapar el trabajo.** Arrancar tres llamadas independientes a la vez debería ser tan fácil como arrancar una.
- **Los errores deben viajar con los resultados.** Una falla en un cómputo en segundo plano tiene que llegar al código que quería el valor, con su pila y su contexto, no desaparecer en un registro.
- **Un resultado se produce una vez.** Una respuesta, una fila de base de datos o un precio calculado llega una sola vez; los intentos posteriores de sobrescribirlo son errores.
- **El código de apariencia secuencial es más fácil de leer.** Las personas desarrolladoras razonan mejor sobre «obtén el precio, luego revisa las existencias» que sobre una red de callbacks.
- **El tiempo no es gratis.** Necesitas tiempos de espera y cancelación, y la abstracción básica no los proporciona.
- **Un valor, no un flujo.** Algunas fuentes producen muchos valores a lo largo del tiempo; un marcador de posición de una sola asignación no les queda.

## Solución

Divide el resultado en dos capacidades sobre una celda compartida que se escribe una sola vez:

- El **futuro** (lado de lectura) permite a cualquiera que lo tenga registrar qué debe pasar cuando llegue el valor, o suspenderse hasta que llegue (`then`, `await`). Es seguro compartirlo ampliamente, porque tenerlo no da ningún poder para cambiar el resultado.
- La **promesa** (lado de escritura, o resolvedor) permite al productor asentar la celda exactamente una vez, con un valor o un error. Cualquier intento posterior se ignora.

La celda pasa de *pendiente* a *cumplida* o *rechazada*, y una vez asentada nunca cambia. Las continuaciones registradas antes del asentamiento se ejecutan cuando se asienta; las registradas después se ejecutan pronto con el resultado guardado. Esa única regla elimina toda una clase de carreras: no importa si quien consume se suscribe antes o después de que el productor termine.

Encima de ese núcleo están los **combinadores**: transformar un resultado (`then`), recuperarse de un error (`catch`), esperar a todos de varios futuros (`Promise.all`), tomar el que se asiente primero (`Promise.race`) o recolectar cada resultado sin fallar rápido (`Promise.allSettled`). Encadenar con `then` hace que los futuros se compongan como una [Mónada](../mónada/), que es exactamente en lo que se traduce `async`/`await`.

Los participantes son:

- **Productor**: arranca el trabajo y tiene el resolvedor.
- **Promesa (resolvedor)**: la capacidad de escribir una sola vez.
- **Futuro**: el descriptor de solo lectura que se devuelve a quienes llaman.
- **Consumidor**: espera el futuro o le adjunta continuaciones.
- **Combinadores**: funciones que construyen futuros nuevos a partir de los existentes.

La idea es vieja. Daniel Friedman y David Wise usaron el término «promise» en 1976, Henry Baker y Carl Hewitt describieron los «futures» en 1977, y Robert Halstead los integró en Multilisp en 1985. El artículo de 1988 de Barbara Liskov y Liuba Shrira introdujo las promesas con tipos para las llamadas remotas asíncronas y mostró cómo permiten que un programa envíe muchas llamadas en flujo sin esperar cada respuesta, que todavía es la razón por la que el patrón importa en los sistemas distribuidos.

## Estructura

```mermaid
sequenceDiagram
    participant C as Consumer
    participant P as Producer
    participant R as Remote service
    C->>P: call("pricing.quote")
    P->>R: send request (id 7)
    P-->>C: future (pending)
    C->>C: start other calls, keep working
    R-->>P: reply (id 7)
    P->>P: resolver.resolve(value)
    P-->>C: future fulfilled, continuation runs
```

El consumidor recibe un futuro de inmediato, antes de que el servicio remoto haya hecho nada. Puede arrancar más trabajo o pasar el futuro a otro lado. Cuando llega la respuesta con el identificador correspondiente, el productor busca el resolvedor de ese identificador y lo asienta, y la continuación del consumidor se ejecuta en el siguiente turno del [Bucle de eventos](../bucle-de-eventos/). El identificador que se usa para encontrar el resolvedor correcto es un [Token de finalización asíncrona](../token-de-finalización-asíncrona/).

## Ejemplo

Este cliente RPC multiplexa llamadas sobre un WebSocket. Cada llamada crea una promesa con `Promise.withResolvers` (ES2024), archiva el lado de escritura bajo un identificador de solicitud nuevo y devuelve el lado de lectura. El manejador de mensajes asienta la promesa a la que pertenezca la respuesta. Los tiempos de espera y la pérdida de conexión rechazan los futuros pendientes, así que nadie que llama espera para siempre.

```typescript
type RpcResponse =
  | { id: string; ok: true; result: unknown }
  | { id: string; ok: false; error: string };

export class RpcTimeoutError extends Error {
  constructor(public readonly method: string, public readonly timeoutMs: number) {
    super(`RPC ${method} timed out after ${timeoutMs} ms`);
    this.name = "RpcTimeoutError";
  }
}

interface PendingCall {
  resolve: (value: unknown) => void;
  reject: (reason: Error) => void;
  timer: ReturnType<typeof setTimeout>;
}

export class RpcClient {
  private readonly pending = new Map<string, PendingCall>();

  constructor(private readonly socket: WebSocket) {
    socket.addEventListener("message", (event) => this.onMessage(String(event.data)));
    socket.addEventListener("close", () => this.failAll(new Error("connection closed")));
  }

  call<T>(method: string, params: unknown, timeoutMs = 2_000): Promise<T> {
    const id = crypto.randomUUID();
    const { promise, resolve, reject } = Promise.withResolvers<unknown>();
    const timer = setTimeout(() => {
      this.pending.delete(id);
      reject(new RpcTimeoutError(method, timeoutMs));
    }, timeoutMs);
    this.pending.set(id, { resolve, reject, timer });
    this.socket.send(JSON.stringify({ id, method, params }));
    return promise as Promise<T>; // the caller only ever sees the read side
  }

  private onMessage(raw: string): void {
    const message = JSON.parse(raw) as RpcResponse;
    const entry = this.pending.get(message.id);
    if (!entry) return; // a late reply after a timeout: nobody is waiting
    this.pending.delete(message.id);
    clearTimeout(entry.timer);
    if (message.ok) entry.resolve(message.result);
    else entry.reject(new Error(message.error));
  }

  private failAll(reason: Error): void {
    for (const [id, entry] of this.pending) {
      clearTimeout(entry.timer);
      entry.reject(reason);
      this.pending.delete(id);
    }
  }
}
```

El código del checkout arranca las tres llamadas antes de esperar cualquiera de ellas. El precio y las existencias son obligatorios, así que falla rápido si cualquiera de los dos falla. El envío es opcional, así que su resultado se recolecta con `allSettled`, y ese manejador se adjunta de inmediato para que una falla de envío nunca pueda aparecer como un rechazo no manejado mientras el código todavía espera los otros dos.

```typescript
interface PriceQuote { sku: string; unitPriceCents: number }
interface Availability { sku: string; inStock: number }
interface ShippingEstimate { carrier: string; days: number; costCents: number }

interface CheckoutSummary {
  sku: string;
  quantity: number;
  available: boolean;
  subtotalCents: number;
  shipping: ShippingEstimate | null;
}

async function buildCheckoutSummary(
  rpc: RpcClient,
  sku: string,
  quantity: number,
  postalCode: string,
): Promise<CheckoutSummary> {
  // Start everything first: each call returns a pending future immediately.
  const priceF = rpc.call<PriceQuote>("pricing.quote", { sku, quantity });
  const stockF = rpc.call<Availability>("inventory.check", { sku });
  const shippingF = Promise.allSettled([
    rpc.call<ShippingEstimate>("shipping.estimate", { sku, quantity, postalCode }, 800),
  ]);

  const [price, stock] = await Promise.all([priceF, stockF]);
  const [shipping] = await shippingF;

  return {
    sku,
    quantity,
    available: stock.inStock >= quantity,
    subtotalCents: price.unitPriceCents * quantity,
    shipping: shipping.status === "fulfilled" ? shipping.value : null,
  };
}
```

El error más común con los futuros es esperar cada llamada en cuanto la haces, lo que en silencio convierte el trabajo paralelo de vuelta en trabajo secuencial:

```typescript
// Sequential by accident: inventory is not asked until pricing has answered.
const price = await rpc.call<PriceQuote>("pricing.quote", { sku, quantity });
const stock = await rpc.call<Availability>("inventory.check", { sku });
```

Como un futuro es un valor, también puedes guardarlo en caché. Guardar el futuro en curso, en lugar del resultado final, significa que diez solicitudes simultáneas por el mismo SKU comparten una sola llamada de red. Esto es el núcleo de la [Fusión de solicitudes](../fusión-de-solicitudes/):

```typescript
const inFlight = new Map<string, Promise<PriceQuote>>();

function quoteOnce(rpc: RpcClient, sku: string): Promise<PriceQuote> {
  let future = inFlight.get(sku);
  if (!future) {
    future = rpc
      .call<PriceQuote>("pricing.quote", { sku, quantity: 1 })
      .finally(() => inFlight.delete(sku));
    inFlight.set(sku, future);
  }
  return future;
}
```

## Cuándo usarlo

- Llamas a servicios remotos, bases de datos o sistemas de archivos y quieres traslapar las esperas en lugar de serializarlas.
- Necesitas combinar varios resultados asíncronos: todos, el primero o cada resultado sin importar las fallas.
- Las respuestas llegan por un canal compartido y deben enrutarse de vuelta a quien preguntó, como en RPC sobre WebSockets, colas de mensajes o worker threads.
- Le entregas trabajo a otro hilo, a un worker o a un [Objeto activo](../objeto-activo/) y quieres un descriptor de su respuesta final.
- Quieres eliminar duplicados en las solicitudes concurrentes por la misma clave compartiendo un resultado en curso.
- Estás en un entorno de ejecución de un solo hilo donde bloquear no es opción en absoluto.

## Cuándo no usarlo

- La operación produce muchos valores a lo largo del tiempo (cambios de precio, líneas de registro, filas de consulta en páginas). Usa un iterador asíncrono, un flujo o un observable en lugar de un futuro por elemento.
- El trabajo es rápido, síncrono y limitado por CPU. Envolverlo en una promesa agrega un salto de microtarea y ningún paralelismo.
- Necesitas la cancelación como una operación de primera clase. Un futuro simple no puede detener el trabajo detrás de él; combínalo con un `AbortSignal` o con un alcance de la [Concurrencia estructurada](../concurrencia-estructurada/), o elige una biblioteca cuyas tareas se puedan cancelar.
- Quien llama no debe esperar en absoluto y no le importa el resultado. Disparar y olvidar a través de una cola dice eso con más honestidad que un futuro que nadie lee.
- El «después» está a minutos u horas y debe sobrevivir a un reinicio. Los futuros en memoria mueren con el proceso; usa la [Solicitud-respuesta asíncrona](../solicitud-respuesta-asíncrona/) con un extremo de estatus o un flujo de trabajo durable.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Arrancar y combinar trabajo paralelo es corto y legible | Es fácil serializar el trabajo por accidente con un `await` temprano |
| Los errores se propagan a lo largo de la cadena como excepciones | Los futuros olvidados convierten las fallas en rechazos no manejados o pérdidas silenciosas |
| La semántica de escribir una sola vez elimina las carreras de suscribirse antes o después | No hay cancelación integrada; el trabajo abandonado sigue ejecutándose |
| Los futuros son valores: se pueden guardar en caché, almacenar y pasar | Esconde el costo de lo que se ejecuta detrás; un `await` de apariencia barata puede ser un viaje redondo por la red |
| `async`/`await` hace que el código asíncrono se lea como código secuencial | Coloreado de funciones: en cuanto una función devuelve un futuro, quienes la llaman normalmente también deben hacerlo |

La tensión central está entre la conveniencia y la visibilidad. Los futuros hacen que la concurrencia se vea como código secuencial ordinario, que es su gran regalo, y esa misma suavidad esconde dónde ocurren las esperas, qué trabajo se ejecuta en paralelo y qué pasa con el trabajo que ya nadie espera. Conserva el regalo y recupera la visibilidad arrancando juntas a propósito las llamadas independientes, dándole a cada futuro un dueño que lo espere o lo ignore de forma explícita, y adjuntando un tiempo de espera o una señal de aborto a todo lo que cruce una red.

## Notas de implementación

- **Ansioso contra perezoso.** Las promesas de JavaScript y `CompletableFuture` de Java arrancan el trabajo al crearse. Los futuros de Rust y muchas bibliotecas de efectos son perezosos y no hacen nada hasta que se sondean o se ejecutan. Sabe cuál tienes antes de construir una lista de ellos «para después».
- **Nunca dejes un rechazo sin observar.** Node.js termina el proceso ante un rechazo no manejado por defecto. Adjunta los manejadores en cuanto crees un futuro que planeas esperar después, como hace la llamada `allSettled` de arriba.
- **Asienta exactamente una vez.** Si escribes tu propia lógica de resolvedor, protégete contra el doble asentamiento; la promesa integrada lo ignora en silencio, lo que puede esconder un error donde dos caminos de código creen ambos ser dueños del resultado.
- **Los tiempos de espera van en el punto de llamada.** Envuelve las llamadas remotas con una fecha límite (`AbortSignal.timeout` para `fetch`) y consulta [Propagación de plazos](../propagación-de-plazos/) para pasar el presupuesto restante río abajo.
- **Limpia en cada camino.** En el ejemplo, un tiempo de espera borra la entrada pendiente y una respuesta limpia el temporizador. Las entradas fugadas en una tabla de correlación son una fuga de memoria lenta.
- **Encadenamiento de promesas en pipeline.** Liskov y Shrira, y después el lenguaje E y Cap'n Proto, permiten que quien llama envíe una llamada al resultado de una llamada que todavía no ha devuelto, ahorrando viajes redondos. Las promesas ordinarias de JavaScript no hacen esto a través de la red.
- **Pruebas.** Inyecta el transporte y un reloj falso para que las pruebas puedan asentar los futuros en cualquier orden y adelantar el tiempo para disparar los tiempos de espera sin dormir.

## Usos conocidos

- `Promise` de JavaScript (estandarizada en ECMAScript 2015, basada en la especificación comunitaria Promises/A+) y `async`/`await` (ECMAScript 2017).
- `Future` de Java (Java 5) y `CompletableFuture` (Java 8), que separa la finalización del consumo.
- `Task<T>` de .NET con `TaskCompletionSource<T>` como el lado de escritura, y el patrón asíncrono basado en tareas construido sobre ellos.
- `std::future` y `std::promise` de C++ (C++11).
- `Future` y `Promise` de Scala en la biblioteca estándar.
- `asyncio.Future` y `concurrent.futures.Future` de Python.
- El trait `Future` de Rust, la variante perezosa basada en sondeo detrás de `async fn`.

## Patrones relacionados

- [Infierno de callbacks](../infierno-de-callbacks/): el antipatrón del que en gran parte se inventaron los futuros para escapar.
- [Token de finalización asíncrona](../token-de-finalización-asíncrona/): el identificador que enruta una respuesta al resolvedor correcto, como los IDs de solicitud del ejemplo.
- [Solicitud-respuesta asíncrona](../solicitud-respuesta-asíncrona/): la misma idea a través de fronteras entre servicios y duraciones largas, con un recurso de estatus durable en lugar de una celda en memoria.
- [Bucle de eventos](../bucle-de-eventos/): el planificador que ejecuta las continuaciones de las promesas en JavaScript.
- [Objeto activo](../objeto-activo/): devuelve futuros para las llamadas a métodos ejecutadas en su propio hilo.
- [Concurrencia estructurada](../concurrencia-estructurada/): les da dueños y alcances a los futuros para que ninguno quede abandonado ni se siga ejecutando.
- [Fusión de solicitudes](../fusión-de-solicitudes/): comparte un futuro en curso entre muchas personas que llaman.
- [Mónada](../mónada/): la estructura algebraica detrás del encadenamiento con `then`.
- [Modelo de actores](../modelo-de-actores/): los actores a menudo responden una solicitud completando un futuro que tiene quien preguntó.

## Referencias y lecturas adicionales

- Barbara Liskov y Liuba Shrira, «Promises: Linguistic Support for Efficient Asynchronous Procedure Calls in Distributed Systems», Proceedings of the ACM SIGPLAN Conference on Programming Language Design and Implementation (PLDI), 1988. <https://doi.org/10.1145/53990.54016>
- Henry G. Baker Jr. y Carl Hewitt, «The Incremental Garbage Collection of Processes», Proceedings of the Symposium on Artificial Intelligence and Programming Languages, ACM, 1977.
- Daniel P. Friedman y David S. Wise, «The Impact of Applicative Programming on Multiprocessing», International Conference on Parallel Processing, 1976.
- Robert H. Halstead Jr., «Multilisp: A Language for Concurrent Symbolic Computation», ACM Transactions on Programming Languages and Systems, 1985.
- Brian Goetz, Tim Peierls, Joshua Bloch, Joseph Bowbeer, David Holmes y Doug Lea, *Java Concurrency in Practice*, Addison-Wesley, 2006.
- Especificación Promises/A+. <https://promisesaplus.com/>
- MDN Web Docs, «Promise». <https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Promise>
- Microsoft, «Task-based asynchronous pattern (TAP) in .NET». <https://learn.microsoft.com/en-us/dotnet/standard/asynchronous-programming-patterns/task-based-asynchronous-pattern-tap>
- Wikipedia, «Futures and promises». <https://en.wikipedia.org/wiki/Futures_and_promises>
