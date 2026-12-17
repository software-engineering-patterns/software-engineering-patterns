---
title: Debounce y throttle
slug: debounce-y-throttle
category: user-interface
kind: pattern
summary: Domestica las ráfagas de eventos ejecutando un gestor una sola vez después de que termina la ráfaga (debounce) o como mucho una vez por intervalo mientras dura (throttle).
aliases:
  - Limitación de gestores de eventos
  - Debounce and Throttle
  - Debouncing
  - Throttling (client-side)
  - Rate-limiting event handlers
tags:
  - events
  - performance
  - input-handling
  - frontend
related:
  - estrangulamiento
  - limitación-de-tasa
  - contrapresión
  - lista-virtualizada
  - bucle-de-eventos
  - observador
  - interfaz-optimista
---
# Debounce y throttle

## Resumen

Las interfaces de usuario reciben eventos en ráfagas: una pulsación de tecla cada 80 milisegundos, docenas de eventos de desplazamiento por segundo, un evento de cambio de tamaño por cada píxel que se arrastra una ventana. El debounce espera hasta que la ráfaga se ha detenido durante un tiempo fijo, y después ejecuta el gestor una sola vez con la entrada más reciente. El throttle ejecuta el gestor como mucho una vez por intervalo mientras la ráfaga continúa. Ambos convierten una avalancha de eventos en un goteo controlado de trabajo; se diferencian en si la persona usuaria ve resultados durante la ráfaga o solo después.

## También conocido como

Debouncing; throttling del lado del cliente; limitación de la tasa de los gestores de eventos. «Debounce» viene de la electrónica, donde un [interruptor](https://en.wikipedia.org/wiki/Switch#Contact_bounce) mecánico rebota entre abierto y cerrado durante unos milisegundos cuando se pulsa, y los circuitos o el firmware ignoran los rebotes para que una pulsación cuente una sola vez.

## Intención

Desacoplar la frecuencia con la que llegan los eventos de la frecuencia con la que se ejecuta el trabajo caro, para que la interfaz siga respondiendo y los backends no se inunden, sin dejar de reaccionar a la intención real de la persona usuaria: el valor final de una caja de búsqueda, la posición de desplazamiento actual, el tamaño ya asentado de una ventana.

## Problema

Una tienda en línea tiene una caja de búsqueda de productos con sugerencias en vivo. La primera implementación escucha el evento `input` y llama a la API de búsqueda en cada pulsación. Un cliente que escribe «auriculares inalámbricos» a velocidad normal dispara 22 peticiones en menos de dos segundos. Veinte de ellas son para prefijos que nadie quería («a», «au», «aur»...). La lista de sugerencias parpadea con cada conjunto de resultados. Peor aún, las respuestas llegan fuera de orden: la respuesta para «auriculares inalám» llega después de la de «auriculares inalámbricos» y la sobrescribe, así que el cliente ve sugerencias obsoletas para el texto que terminó de escribir.

En el mismo sitio, la página de producto guarda una posición de desplazamiento de «vistos recientemente» y carga las reseñas de forma diferida según la profundidad del desplazamiento. El gestor de desplazamiento ejecuta código que lee el layout en cada evento de desplazamiento, lo que en un teléfono significa docenas de veces por segundo, y el desplazamiento resulta entrecortado. Mientras tanto, el campo de notas del pedido se guarda automáticamente en cada pulsación, y el equipo de la API pregunta por qué un cliente produjo 600 peticiones PATCH en diez minutos.

Cada caso tiene la misma forma: los eventos llegan mucho más rápido de lo que vale la pena hacer el trabajo que disparan.

## Contexto y fuerzas

- **Los eventos son baratos de producir y caros de gestionar.** Una pulsación no cuesta nada; una petición de red, volver a dibujar una lista larga o leer el layout puede costar mucho.
- **A la persona usuaria le importa la intención, no cada estado intermedio.** El término de búsqueda final importa más que cada prefijo.
- **Parte de la retroalimentación debe seguir siendo continua.** Un encabezado fijo o un indicador de progreso que solo se actualiza cuando se deja de desplazar se siente roto.
- **La latencia es visible.** Cada milisegundo de retraso antes de actuar es un retraso que la persona usuaria puede sentir. Las esperas largas de debounce hacen que una interfaz se sienta lenta.
- **No se debe perder trabajo.** Un guardado automático que sigue esperando cuando la persona usuaria cierra la pestaña pierde datos.
- **Los resultados asíncronos pueden competir.** Reducir la frecuencia con la que llamas no impide por sí solo que una respuesta obsoleta sobrescriba una más nueva.

## Solución

Envuelve el gestor en una función que decide, para cada llamada entrante, si ejecutar el gestor ahora, después o nunca. Hay dos políticas.

**Debounce** retrasa el gestor hasta que no haya llegado ninguna llamada nueva durante `wait` milisegundos. Cada llamada nueva reinicia el temporizador. El gestor se ejecuta una vez, en el borde final de la ráfaga, con los argumentos más recientes. Una variante de borde inicial se ejecuta de inmediato en la primera llamada y después ignora el resto de la ráfaga, lo que encaja con los botones que no deben enviarse dos veces.

**Throttle** ejecuta el gestor como mucho una vez cada `interval` milisegundos. La primera llamada se ejecuta de inmediato; las llamadas durante el intervalo se colapsan en una llamada final con los argumentos más recientes, que se ejecuta cuando termina el intervalo. Durante una ráfaga continua, el gestor se ejecuta por lo tanto a un ritmo constante.

Reglas prácticas para elegir: si solo importa el valor final (términos de búsqueda, validación de formularios, layout después de cambiar el tamaño de la ventana), usa debounce. Si la persona usuaria necesita ver el avance durante la ráfaga (efectos ligados al desplazamiento, previsualizaciones al arrastrar, informe de progreso, guardado automático periódico), usa throttle. Para las actualizaciones visuales ligadas al desplazamiento o al movimiento del puntero, aplica throttle a la tasa de fotogramas de la pantalla con [requestAnimationFrame](https://developer.mozilla.org/en-US/docs/Web/API/Window/requestAnimationFrame) en lugar de un intervalo fijo.

Los participantes son:

- **Fuente de eventos**: la entrada, el contenedor de desplazamiento, la ventana o el socket que produce eventos.
- **Envoltorio**: la función con debounce o con throttle, que guarda un temporizador, los argumentos más recientes y la hora de la última ejecución.
- **Gestor**: el trabajo caro.
- **Métodos de control**: `cancel` para descartar el trabajo pendiente (por ejemplo cuando un componente se desmonta) y `flush` para ejecutar el trabajo pendiente de inmediato (por ejemplo antes de que la página se descargue).

No confundas este patrón con sus homónimos del lado del servidor. El [Estrangulamiento](../estrangulamiento/) en la arquitectura de la nube es un servicio que limita los recursos que un tenant o una operación pueden consumir, y la [Limitación de tasa](../limitación-de-tasa/) rechaza las peticiones que pasan de una cuota. Esos protegen un servicio compartido de sus clientes. El debounce y el throttle se ejecutan dentro del cliente y deciden con qué frecuencia el cliente produce trabajo en primer lugar; reducen la carga pero no hacen cumplir nada.

## Estructura

```mermaid
sequenceDiagram
    participant U as User events
    participant D as Debounced (wait 250 ms)
    participant T as Throttled (interval 250 ms)
    U->>D: event at 0 ms
    U->>T: event at 0 ms
    T-->>T: run now (leading)
    U->>D: event at 100 ms (timer restarts)
    U->>T: event at 100 ms (saved for trailing)
    U->>D: event at 200 ms (timer restarts)
    U->>T: event at 200 ms (replaces saved)
    T-->>T: run at 250 ms with 200 ms args
    D-->>D: quiet for 250 ms, run at 450 ms with 200 ms args
```

Llegan tres eventos con 100 milisegundos de separación. El envoltorio con throttle se ejecuta con el primer evento y otra vez cuando termina su intervalo, usando los argumentos más recientes, así que produce una salida regular durante la ráfaga. El envoltorio con debounce sigue posponiendo; se ejecuta una vez, 250 milisegundos después del último evento, con los argumentos finales.

## Ejemplo

Los dos envoltorios de abajo están tipados de forma genérica sobre los argumentos del gestor, colapsan las llamadas a los argumentos más recientes y exponen `cancel` y `flush`. El reloj se puede inyectar para las pruebas.

```typescript
export interface Controlled<A extends unknown[]> {
  (...args: A): void;
  cancel(): void;
  flush(): void;
}

type Timer = ReturnType<typeof setTimeout>;

export function debounce<A extends unknown[]>(
  fn: (...args: A) => void,
  waitMs: number,
  { leading = false, trailing = true }: { leading?: boolean; trailing?: boolean } = {},
): Controlled<A> {
  let timer: Timer | undefined;
  let pendingArgs: A | undefined;

  const invokePending = (): void => {
    const args = pendingArgs;
    pendingArgs = undefined;
    if (args) fn(...args);
  };

  const debounced = (...args: A): void => {
    const startingBurst = timer === undefined;
    if (timer !== undefined) clearTimeout(timer);
    if (leading && startingBurst) fn(...args);
    else pendingArgs = args;
    timer = setTimeout(() => {
      timer = undefined;
      if (trailing) invokePending();
      else pendingArgs = undefined;
    }, waitMs);
  };

  const cancel = (): void => {
    if (timer !== undefined) clearTimeout(timer);
    timer = undefined;
    pendingArgs = undefined;
  };

  const flush = (): void => {
    if (timer !== undefined) clearTimeout(timer);
    timer = undefined;
    invokePending();
  };

  return Object.assign(debounced, { cancel, flush });
}

export function throttle<A extends unknown[]>(
  fn: (...args: A) => void,
  intervalMs: number,
  now: () => number = () => performance.now(),
): Controlled<A> {
  let lastRun = Number.NEGATIVE_INFINITY;
  let timer: Timer | undefined;
  let pendingArgs: A | undefined;

  const run = (args: A): void => {
    lastRun = now();
    fn(...args);
  };

  const runPending = (): void => {
    timer = undefined;
    const args = pendingArgs;
    pendingArgs = undefined;
    if (args) run(args);
  };

  const throttled = (...args: A): void => {
    const remaining = intervalMs - (now() - lastRun);
    if (remaining <= 0 && timer === undefined) {
      run(args); // leading edge
      return;
    }
    pendingArgs = args; // keep only the latest call for the trailing edge
    timer ??= setTimeout(runPending, Math.max(remaining, 0));
  };

  const cancel = (): void => {
    if (timer !== undefined) clearTimeout(timer);
    timer = undefined;
    pendingArgs = undefined;
  };

  const flush = (): void => {
    if (timer === undefined) return;
    clearTimeout(timer);
    runPending();
  };

  return Object.assign(throttled, { cancel, flush });
}
```

La caja de búsqueda aplica debounce a las peticiones y además cancela la petición anterior con un `AbortController`, porque el debounce reduce el número de peticiones pero no puede impedir que una más antigua termine la última.

```typescript
interface Suggestion {
  sku: string;
  name: string;
}

const searchInput = document.querySelector<HTMLInputElement>("#product-search");
const suggestionList = document.querySelector<HTMLUListElement>("#suggestions");
if (!searchInput || !suggestionList) throw new Error("search markup missing");

let inFlight: AbortController | undefined;

function showSuggestions(items: Suggestion[]): void {
  suggestionList!.replaceChildren(
    ...items.map((item) => {
      const li = document.createElement("li");
      li.textContent = item.name;
      li.dataset.sku = item.sku;
      return li;
    }),
  );
}

const fetchSuggestions = debounce(async (query: string) => {
  inFlight?.abort();
  if (query.length < 2) {
    showSuggestions([]);
    return;
  }
  const controller = new AbortController();
  inFlight = controller;
  try {
    const url = `/api/products/suggest?q=${encodeURIComponent(query)}`;
    const response = await fetch(url, { signal: controller.signal });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    showSuggestions((await response.json()) as Suggestion[]);
  } catch (error) {
    if (!controller.signal.aborted) console.warn("suggestions failed", error);
  }
}, 250);

searchInput.addEventListener("input", () => fetchSuggestions(searchInput.value.trim()));
```

El campo de notas del pedido se guarda automáticamente con throttle, así que una sesión larga de escritura guarda cada cinco segundos en lugar de nunca (como haría un debounce mientras la persona usuaria siga escribiendo) o en cada pulsación. El trabajo pendiente se ejecuta con flush cuando la página se oculta, para que no se pierda la última edición.

```typescript
const notes = document.querySelector<HTMLTextAreaElement>("#order-notes");
if (!notes) throw new Error("notes markup missing");
const orderId = notes.dataset.orderId ?? "";

const saveNotes = throttle((text: string) => {
  void fetch(`/api/orders/${orderId}/notes`, {
    method: "PATCH",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ text }),
    keepalive: true, // lets the request finish if the page is closing
  });
}, 5_000);

notes.addEventListener("input", () => saveNotes(notes.value));
document.addEventListener("visibilitychange", () => {
  if (document.visibilityState === "hidden") saveNotes.flush();
});
```

## Cuándo usarlo

- Búsqueda mientras escribes, autocompletado y validación en vivo que llaman a un servidor: debounce.
- Recalcular el layout o los gráficos después de cambiar el tamaño de una ventana o de un panel: debounce.
- Efectos guiados por el desplazamiento o por el puntero, como encabezados fijos, parallax, previsualizaciones al arrastrar y verificaciones de «cargar más»: throttle, idealmente a fotogramas de animación.
- Guardado automático periódico, latidos de analítica o informe de progreso durante una actividad continua: throttle.
- Evitar el doble envío de un botón o un formulario: debounce de borde inicial (mejor todavía, deshabilita el control mientras se ejecuta la petición).
- Colapsar ráfagas de mensajes de un WebSocket o de una suscripción de [Observador](../observador/) antes de volver a dibujar.

## Cuándo no usarlo

- Cuando cada evento importa, como las pulsaciones en el historial de deshacer de un editor de texto o la captura de órdenes de compraventa. Descartar o fusionar eventos cambia el significado.
- Cuando el gestor es barato. Aplicar debounce a una función que tarda microsegundos solo añade latencia.
- Como protección para un servidor. Los clientes se pueden modificar o tener bugs; haz cumplir los límites en el servidor con [Limitación de tasa](../limitación-de-tasa/) o con [Estrangulamiento](../estrangulamiento/).
- Cuando un mecanismo nativo ya resuelve el problema: `IntersectionObserver` para «¿este elemento está visible?», `ResizeObserver` para el tamaño de un elemento, CSS para los estilos ligados al desplazamiento, oyentes `passive` para el rendimiento del desplazamiento.
- Cuando al productor se le puede pedir que vaya más lento. Entre componentes que controlas, la [Contrapresión](../contrapresión/) es más precisa que descartar los eventos intermedios.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Reduce de forma drástica el trabajo, las peticiones y los redibujados redundantes | Añade latencia: los resultados con debounce aparecen solo después de que la persona usuaria hace una pausa |
| Mantiene libre el hilo principal para la entrada y la animación | Los estados intermedios se descartan, lo que está mal cuando importan |
| Diminuto, sin dependencias, fácil de aplicar en el borde de un gestor | Los temporizadores hacen el código más difícil de probar sin relojes falsos |
| El throttle mantiene fluyendo la retroalimentación durante la entrada continua | El trabajo pendiente se puede perder al desmontar o al descargar la página sin `flush` |
| Se compone con la cancelación para domar las peticiones que compiten | Por sí solo no evita los resultados asíncronos fuera de orden |

La tensión central está entre la capacidad de respuesta y la eficiencia. Una espera de debounce más larga significa menos peticiones y una interfaz que se siente más lenta; una más corta se siente ágil y hace más trabajo. El throttle hace el mismo intercambio a través de su intervalo. Elige los números primero desde la perspectiva de la persona usuaria (de 150 a 300 milisegundos al escribir se siente natural para la mayoría) y después verifica que la carga resultante sea aceptable, en lugar de elegir un retraso largo para proteger un backend que debería protegerse solo.

## Notas de implementación

- **Conserva una sola instancia del envoltorio.** Crear una función con debounce nueva en cada render (un error común en los frameworks de componentes) le da a cada llamada su propio temporizador, y nada queda con debounce. Créala una vez y guárdala en una referencia estable.
- **Limpia.** Llama a `cancel` cuando un componente se desmonta o un diálogo se cierra, para que los gestores antiguos no se ejecuten contra elementos que ya se quitaron.
- **Ejecuta flush al salir.** Para los guardados, ejecuta flush en `visibilitychange` o en `pagehide` y usa `keepalive` o `navigator.sendBeacon` para que la petición sobreviva a la página.
- **Gestiona las carreras por separado.** Combina las peticiones con debounce con `AbortController`, o etiqueta las respuestas con un contador de peticiones e ignora las más antiguas.
- **Añade una espera máxima cuando haga falta.** Un debounce sin límite superior nunca se dispara mientras sigan llegando eventos. El `debounce` de Lodash ofrece una opción `maxWait` para esto; su `throttle` está implementado como un debounce cuyo `maxWait` es igual a la espera.
- **Throttle basado en fotogramas.** Para el trabajo visual, programa como mucho un callback de `requestAnimationFrame` a la vez y lee el estado más reciente dentro de él; ver la gestión del desplazamiento en [Lista virtualizada](../lista-virtualizada/).
- **Prueba con temporizadores falsos.** La mayoría de los ejecutores de pruebas pueden reemplazar `setTimeout` y adelantar el tiempo; el parámetro `now` también hace determinista al throttle.
- **Respeta el bucle de eventos.** Los callbacks de los temporizadores se ejecutan como tareas en el [Bucle de eventos](../bucle-de-eventos/); un hilo principal ocupado los retrasa, así que trata la espera como un mínimo, no como un tiempo exacto.

## Usos conocidos

- Lodash y Underscore ofrecen `debounce` y `throttle`, las implementaciones de referencia de facto en JavaScript.
- RxJS ofrece los operadores `debounceTime`, `throttleTime` y `auditTime` para los flujos.
- Los navegadores aplican throttle a los temporizadores en las pestañas en segundo plano y agrupan internamente los eventos de entrada a la tasa de fotogramas.
- El firmware de los teclados y el código de los microcontroladores aplican debounce a los interruptores mecánicos, el origen del término.

## Patrones relacionados

- [Estrangulamiento](../estrangulamiento/): el patrón del lado del servidor para limitar el uso de recursos de los tenants o de las operaciones; una palabra parecida, en otro lugar y con otro propósito.
- [Limitación de tasa](../limitación-de-tasa/): rechaza las peticiones que pasan de una cuota en el servidor o en el gateway; el cumplimiento que el throttle del lado del cliente no puede dar.
- [Contrapresión](../contrapresión/): permite que un consumidor le indique a un productor que vaya más lento, en lugar de que el consumidor descarte eventos en silencio.
- [Lista virtualizada](../lista-virtualizada/): depende de una gestión del desplazamiento con throttle por fotograma y a menudo de un filtro con debounce.
- [Bucle de eventos](../bucle-de-eventos/): el modelo de planificación que ejecuta los temporizadores de los que dependen estos envoltorios.
- [Observador](../observador/): las suscripciones a eventos son la fuente habitual de las ráfagas que se domestican.
- [Interfaz optimista](../interfaz-optimista/): se combina con los guardados con debounce para que la interfaz muestre los cambios de inmediato mientras el servidor se pone al día.

## Referencias y lecturas adicionales

- Documentación de Lodash, «_.debounce» y «_.throttle». <https://lodash.com/docs/#debounce>
- David Corbacho, «Debouncing and Throttling Explained Through Examples», CSS-Tricks, 2016. <https://css-tricks.com/debouncing-throttling-explained-examples/>
- MDN Web Docs, «Debounce» (glosario). <https://developer.mozilla.org/en-US/docs/Glossary/Debounce>
- MDN Web Docs, «Throttle» (glosario). <https://developer.mozilla.org/en-US/docs/Glossary/Throttle>
- MDN Web Docs, «Window: requestAnimationFrame() method». <https://developer.mozilla.org/en-US/docs/Web/API/Window/requestAnimationFrame>
- MDN Web Docs, «AbortController». <https://developer.mozilla.org/en-US/docs/Web/API/AbortController>
- web.dev, «Optimize Interaction to Next Paint». <https://web.dev/articles/optimize-inp>
- Wikipedia, «Switch», sección «Contact bounce». <https://en.wikipedia.org/wiki/Switch#Contact_bounce>
