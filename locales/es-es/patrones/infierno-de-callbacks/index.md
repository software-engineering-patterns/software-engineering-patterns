---
title: Infierno de callbacks
slug: infierno-de-callbacks
category: anti-patterns
kind: anti-pattern
summary: Los pasos asíncronos se encadenan anidando callbacks dentro de callbacks, así que el flujo de control, la gestión de errores y la forma del código se desplazan constantemente hacia la derecha y fuera de alcance.
aliases:
  - Pirámide de la perdición
  - Pirámide de callbacks
  - Callback Hell
  - Pyramid of doom
  - Callback pyramid
tags:
  - asynchronous-programming
  - javascript
  - error-handling
  - readability
  - concurrency
related:
  - futuro-y-promesa
  - estilo-de-paso-de-continuaciones
  - código-en-flecha
  - código-espagueti
  - ocultamiento-de-errores
  - bucle-de-eventos
  - concurrencia-estructurada
---
# Infierno de callbacks

## Resumen

El infierno de callbacks es la forma que toma el código asíncrono cuando cada paso que depende de uno anterior se escribe como una función que se le pasa a ese paso anterior. Cada paso nuevo añade un nivel de anidamiento, las verificaciones de errores se repiten en cada nivel y el código forma una pirámide acostada que es difícil de leer, difícil de cambiar y fácil de hacer mal. Fue el dolor que definió a los primeros [Node.js](https://en.wikipedia.org/wiki/Node.js) y JavaScript de navegador, y todavía aparece dondequiera que una API informe que terminó solo mediante un [callback](https://en.wikipedia.org/wiki/Callback_(computer_programming)).

## También conocido como

Pirámide de la perdición, por la forma triangular que hace la sangría (Wikipedia tiene un artículo sobre la [pirámide de la perdición](https://en.wikipedia.org/wiki/Pyramid_of_doom_(programming)), que también cubre las condicionales profundamente anidadas). Pirámide de callbacks. El sitio callbackhell.com de Max Ogden popularizó el nombre en la comunidad de JavaScript y dio consejos prácticos para escapar de él antes de que las promesas fueran parte del lenguaje.

## Síntomas

- **Una sangría que marcha hacia la derecha.** El camino feliz está a cinco o seis niveles de profundidad, y las líneas de cierre son una escalera de `});`.
- **Verificaciones de errores repetidas.** Cada callback empieza con `if (err) return callback(err);`, y a uno le falta.
- **Variables elevadas hacia fuera para compartir resultados.** Como un paso necesita un valor de dos niveles más arriba, el código declara `let order;` al principio y lo asigna desde dentro de un callback.
- **Llamadas secuenciales que podrían ser paralelas.** Las búsquedas independientes se ejecutan una tras otra porque el anidamiento es la única herramienta de composición a la vista.
- **Callbacks que se llaman dos veces o nunca.** Falta un `return` temprano después de un error, así que se ejecutan tanto el camino del error como el del éxito; o una rama olvida llamar de vuelta y la solicitud se queda colgada.
- **Excepciones que escapan.** Un `throw` dentro de un callback no lo captura el `try` alrededor de la llamada exterior, porque la llamada exterior ya devolvió.
- **Trazas de pila difíciles de seguir.** Los errores salen a la superficie con trazas que empiezan en el bucle de eventos, no en el código que inició la operación.

## Causas

- **API que solo usan callbacks.** Los módulos centrales más antiguos de Node.js y muchas bibliotecas indicaban que terminaban con callbacks de error primero, `(err, result) => void`. El estilo es una forma de [Estilo de paso de continuaciones](../estilo-de-paso-de-continuaciones/), y sin ayuda se anida por construcción.
- **Escribir código asíncrono en el orden en que lo piensas.** «Carga el pedido, después reserva el inventario, después cobra, después envía el correo» se traduce de forma natural en funciones anónimas anidadas.
- **Funciones anónimas por todas partes.** Los closures en línea hacen imposible nombrar, probar o reutilizar cada paso por separado.
- **Ningún vocabulario compartido para la composición.** Sin [Futuro y promesa](../futuro-y-promesa/), no hay un valor que represente «un resultado que llegará después», así que no lo puedes pasar, combinar ni devolver.
- **Crecimiento incremental.** Cada requisito nuevo («también escribe un registro de auditoría») añade un nivel más, y ningún cambio individual parece el que lo hizo ilegible.

## Consecuencias

- **La gestión de errores no es fiable.** Cada nivel debe acordarse de reenviar los errores. Una sola verificación faltante convierte un fallo de la base de datos en un cuelgue silencioso o en una caída sin contexto, lo que a menudo desemboca en el [Ocultamiento de errores](../ocultamiento-de-errores/).
- **El flujo de control es difícil de razonar.** Los bucles, los reintentos, los tiempos de espera y las salidas tempranas son incómodos de expresar, así que a menudo están mal o no existen.
- **Refactorizar es arriesgado.** Mover un paso significa mover un closure y todo lo que captura de los ámbitos exteriores.
- **Las pruebas son de grano grueso.** Los pasos enterrados dentro de los closures no se pueden probar por separado, así que las pruebas gestionan toda la cadena.
- **Se desperdicia rendimiento.** El trabajo que podría ejecutarse de forma concurrente se ejecuta en secuencia porque el paralelismo con callbacks crudos requiere contadores escritos a mano.
- **La cancelación es casi imposible.** No hay un descriptor que cancelar, así que una solicitud que el cliente abandonó sigue cobrando tarjetas y enviando correos.

## Ejemplo

Un gestor de preparación de pedidos en Node.js, escrito contra clientes de acceso a datos, de pagos y de correo al estilo de los callbacks.

```typescript
type Callback<T> = (err: Error | null, result?: T) => void;

interface Order { id: string; customerId: string; items: { sku: string; qty: number }[]; totalCents: number }
interface Customer { id: string; email: string; defaultCardToken: string }

declare const ordersDb: { load(id: string, cb: Callback<Order>): void; markPaid(id: string, chargeId: string, cb: Callback<void>): void };
declare const customersDb: { load(id: string, cb: Callback<Customer>): void };
declare const inventory: { reserve(items: Order["items"], cb: Callback<string>): void; release(reservationId: string, cb: Callback<void>): void };
declare const payments: { charge(token: string, cents: number, cb: Callback<{ chargeId: string }>): void };
declare const mailer: { send(to: string, subject: string, cb: Callback<void>): void };

export function fulfillOrder(orderId: string, done: Callback<string>): void {
  ordersDb.load(orderId, (err, order) => {
    if (err || !order) return done(err ?? new Error("order not found"));
    customersDb.load(order.customerId, (err, customer) => {
      if (err || !customer) return done(err ?? new Error("customer not found"));
      inventory.reserve(order.items, (err, reservationId) => {
        if (err || !reservationId) return done(err ?? new Error("reservation failed"));
        payments.charge(customer.defaultCardToken, order.totalCents, (err, charge) => {
          if (err || !charge) {
            inventory.release(reservationId, () => {
              // Release error ignored; original error reported.
              done(err ?? new Error("charge failed"));
            });
            return;
          }
          ordersDb.markPaid(order.id, charge.chargeId, (err) => {
            if (err) return done(err);
            mailer.send(customer.email, "Your order is confirmed", (err) => {
              if (err) console.warn("email failed", err); // keep going
              done(null, charge.chargeId);
            });
          });
        });
      });
    });
  });
}
```

Fíjate en lo que cuesta leer y cambiar esto. Cargar el pedido y el cliente no podría ser paralelo aunque fueran independientes, porque el ID del cliente viene del pedido, pero la lógica de liberación ante un fallo se tiene que entretejer en un nivel específico. Si `markPaid` lanza una excepción de forma síncrona en lugar de llamar de vuelta con un error, la excepción escapa al bucle de eventos y tumba el proceso. Añadir un tiempo de espera alrededor de la llamada de pago significa envolver un nivel en la contabilidad de un temporizador y asegurarse de que `done` no se pueda disparar dos veces.

## Solución refactorizada

La cura es representar «un resultado que llega después» como un valor, y después componer esos valores con flujo de control ordinario. En JavaScript y TypeScript ese valor es la [Promise](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Promise), y el flujo de control ordinario viene de [async/await](https://en.wikipedia.org/wiki/Async/await) (estandarizado en ECMAScript 2017).

Primero convierte las API de callbacks una sola vez, en el borde. `util.promisify` de Node hace esto para los callbacks de error primero; para tu propio código, basta con un pequeño adaptador.

```typescript
import { promisify } from "node:util";

const loadOrder = promisify(ordersDb.load).bind(ordersDb) as (id: string) => Promise<Order>;
const loadCustomer = promisify(customersDb.load).bind(customersDb) as (id: string) => Promise<Customer>;
const reserve = promisify(inventory.reserve).bind(inventory) as (items: Order["items"]) => Promise<string>;
const release = promisify(inventory.release).bind(inventory) as (id: string) => Promise<void>;
const charge = promisify(payments.charge).bind(payments) as (token: string, cents: number) => Promise<{ chargeId: string }>;
const markPaid = promisify(ordersDb.markPaid).bind(ordersDb) as (id: string, chargeId: string) => Promise<void>;
const sendMail = promisify(mailer.send).bind(mailer) as (to: string, subject: string) => Promise<void>;

export async function fulfillOrder(orderId: string, signal?: AbortSignal): Promise<string> {
  const order = await loadOrder(orderId);
  const customer = await loadCustomer(order.customerId);
  signal?.throwIfAborted();

  const reservationId = await reserve(order.items);
  let chargeId: string;
  try {
    ({ chargeId } = await charge(customer.defaultCardToken, order.totalCents));
  } catch (err) {
    await release(reservationId).catch((releaseErr) =>
      console.error("release failed after charge failure", { reservationId, releaseErr }));
    throw new Error(`charge failed for order ${order.id}`, { cause: err });
  }

  await markPaid(order.id, chargeId);
  // Confirmation email is best-effort, and the decision is explicit.
  await sendMail(customer.email, "Your order is confirmed").catch((mailErr) =>
    console.warn("confirmation email failed", { orderId, mailErr }));
  return chargeId;
}

// Usage from an HTTP handler, with cancellation tied to the request.
export async function handleFulfill(orderId: string, request: { signal: AbortSignal }) {
  const chargeId = await fulfillOrder(orderId, request.signal);
  return { status: 200, body: { chargeId } };
}
```

La función ahora se lee de arriba abajo. Un solo `try`/`catch` cubre tanto las excepciones síncronas como los rechazos asíncronos. La compensación ante un fallo de pago es explícita y local. Las causas de los errores se encadenan con la opción `cause` de ES2022, así que los logs muestran lo que de verdad salió mal. La cancelación viaja como un [AbortSignal](https://developer.mozilla.org/en-US/docs/Web/API/AbortController).

Cuando los pasos de verdad son independientes, digamos, cargar el estado de fidelización del cliente y las tarifas de envío actuales, ejecútalos juntos con `Promise.all` en lugar de anidarlos o esperarlos uno tras otro.

Las promesas y `await` son la corrección más común, pero no la única. Callbackhell.com recomienda tres técnicas que funcionan incluso sin promesas, y vale la pena conservarlas: ponle nombre a tus funciones, mantenlas poco profundas y muévelas al nivel superior o a sus propios módulos. Para flujos de eventos en lugar de resultados únicos, un [Observador](../observador/) o un iterador asíncrono (`for await`) encaja mejor que una cadena de promesas.

### Migrar una base de código existente

Rara vez puedes reescribir todos los callbacks de una vez, y no lo necesitas. Un orden práctico de trabajo:

1. **Envuelve en la frontera.** Crea versiones que devuelvan promesas de cada API de callbacks en un solo módulo, como arriba, y deja en paz los originales. El código nuevo solo usa las envolturas.
2. **Convierte de las hojas hacia dentro.** Empieza con los callbacks más internos, que no tienen dependientes, y convierte cada función que los envuelve en una función `async` una vez que todo lo que llama devuelva una promesa.
3. **Conserva una fachada de callbacks para los llamadores antiguos.** `util.callbackify` de Node convierte una función `async` de vuelta en una función de error primero, así que los llamadores existentes siguen funcionando mientras los migras.
4. **Enciende los linters.** Las reglas que marcan las promesas flotantes (sin `await`) y las promesas pasadas donde se espera un callback detectan la mayoría de los bugs que introducen las migraciones. En TypeScript, `no-floating-promises` y `no-misused-promises` de typescript-eslint son el par habitual.
5. **Prueba primero los caminos de fallo.** La gestión de errores del código original era la parte más frágil, así que escribe pruebas que hagan fallar cada dependencia y verifiquen que la compensación se ejecuta y que el error sale a la superficie con su causa.

Cuidado con un cambio de comportamiento: una API de callbacks pudo haber llamado de vuelta de forma síncrona en algunas ramas y de forma asíncrona en otras (a veces llamado «liberar a Zalgo»). Después de la migración, cada continuación se ejecuta de forma asíncrona, lo que es más predecible pero puede reordenar efectos secundarios de los que el código antiguo dependía por accidente.

Una cadena de promesas puede recrear la pirámide si cada `.then` anida al siguiente en lugar de devolverlo. Devuelve las promesas desde los gestores de `.then`, o simplemente usa `await`.

## Cuándo usarlo

Los callbacks en sí están bien; el infierno es el anidamiento. Los callbacks anidados son una elección razonable en unas cuantas situaciones acotadas:

- **Uno o dos niveles de profundidad.** Un solo callback para un listener de eventos o un gestor de terminación de un paso es claro y no necesita refactorización.
- **Gestores de eventos que se disparan muchas veces.** `server.on("request", ...)` y los listeners del DOM son callbacks por naturaleza; una promesa se resuelve una sola vez.
- **Código caliente de bajo nivel donde importa la asignación de memoria.** Algunas bibliotecas conservan partes internas basadas en callbacks para evitar asignar una promesa por llamada, mientras exponen una API de promesas encima.
- **Entornos sin promesas.** Los entornos de ejecución muy antiguos o los motores de JavaScript embebidos con recursos limitados pueden dejar los callbacks como la única herramienta, en cuyo caso las funciones con nombre y planas son la mitigación.

## Cuándo no usarlo

- **Cuando los pasos forman una secuencia con estado compartido.** Eso es exactamente lo que las funciones `async` expresan de forma directa.
- **Cuando necesitas una propagación de errores fiable.** Las verificaciones manuales `if (err)` en cada nivel tarde o temprano van a omitir una.
- **Cuando las operaciones independientes deberían ejecutarse de forma concurrente.** `Promise.all` y `Promise.allSettled` son más claros y más difíciles de hacer mal que los contadores.
- **Cuando necesitas tiempos de espera, reintentos o cancelación.** Estos se componen de forma natural con las promesas y `AbortSignal`, y de forma dolorosa con los callbacks anidados.
- **En código nuevo sobre un entorno de ejecución moderno.** Todos los entornos de ejecución de JavaScript populares y la mayoría de las bibliotecas ya ofrecen API basadas en promesas, como `node:fs/promises`.

## Patrones relacionados

- [Futuro y promesa](../futuro-y-promesa/): la abstracción que convierte un resultado pendiente en un valor; la cura principal.
- [Estilo de paso de continuaciones](../estilo-de-paso-de-continuaciones/): el estilo de programación que implementan los callbacks; el infierno de callbacks es CPS escrito a mano sin herramientas.
- [Código en flecha](../código-en-flecha/): el mismo desplazamiento hacia la derecha causado por condicionales anidadas en lugar de callbacks anidados.
- [Código espagueti](../código-espagueti/): la familia más amplia del flujo de control enredado.
- [Ocultamiento de errores](../ocultamiento-de-errores/): una consecuencia frecuente, cuando un `if (err)` olvidado descarta en silencio un fallo.
- [Bucle de eventos](../bucle-de-eventos/): el modelo de ejecución que hace necesarios los callbacks en primer lugar.
- [Concurrencia estructurada](../concurrencia-estructurada/): una disciplina más estricta que ata la vida de las tareas concurrentes a un ámbito léxico.

## Referencias y lecturas adicionales

- Max Ogden y colaboradores, «Callback Hell». <http://callbackhell.com/>
- Wikipedia, «Pyramid of doom (programming)». <https://en.wikipedia.org/wiki/Pyramid_of_doom_(programming)>
- Wikipedia, «Callback (computer programming)». <https://en.wikipedia.org/wiki/Callback_(computer_programming)>
- Wikipedia, «Futures and promises». <https://en.wikipedia.org/wiki/Futures_and_promises>
- MDN Web Docs, «Promise». <https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Promise>
- MDN Web Docs, «async function». <https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Statements/async_function>
- Documentación de Node.js, «JavaScript Asynchronous Programming and Callbacks». <https://nodejs.org/en/learn/asynchronous-work/javascript-asynchronous-programming-and-callbacks>
- Documentación de Node.js, «util.promisify» en el módulo Util. <https://nodejs.org/api/util.html>
- Kyle Simpson, *You Don't Know JS: Async & Performance*, O'Reilly, 2015. Explica por qué los callbacks pierden confianza y legibilidad y cómo las promesas las recuperan.
