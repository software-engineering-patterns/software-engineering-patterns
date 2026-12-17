---
title: Desistimiento
slug: desistimiento
category: concurrency
kind: pattern
summary: Cuando a un objeto se le pide hacer algo que no puede o no necesita hacer en su estado actual, retorna de inmediato en lugar de esperar o fallar de forma ruidosa.
aliases:
  - Patrón de desistimiento
  - Balking
  - Balking Pattern
tags:
  - concurrency
  - state-dependence
  - idempotence
  - scheduling
related:
  - suspensión-con-guarda
  - estado
  - falla-rápido
  - fusión-de-solicitudes
  - descarte-de-carga
  - estrangulamiento
  - objeto-monitor
  - receptor-idempotente
---
# Desistimiento

## Resumen

El desistimiento es la respuesta más simple a «¿qué debe hacer un objeto cuando se le pide actuar en el estado equivocado?»: nada. El objeto revisa su estado, y si la solicitud no tiene sentido en este momento (el trabajo ya se está ejecutando, el documento ya está guardado, el servicio se está apagando), retorna enseguida, normalmente con un resultado que lo dice. Sin esperar, sin encolar, sin una excepción para una situación perfectamente normal.

## También conocido como

El patrón de desistimiento (Balking Pattern). El nombre en inglés viene del béisbol, donde de un pitcher que empieza un movimiento y luego se detiene se dice que comete un *balk*.

## Intención

Permitir que un objeto rechace una solicitud de forma barata e inmediata cuando su estado actual hace que la solicitud sea innecesaria o imposible, para que quienes llaman nunca se bloqueen en, dupliquen ni corrompan un trabajo que ya está en marcha.

## Problema

Una tienda en línea mantiene sus niveles de existencias sincronizados con un sistema de gestión de almacén. Una sincronización lee el flujo de cambios del almacén desde un cursor y escribe los nuevos recuentos de existencias en el catálogo. Tres cosas disparan una sincronización: un temporizador cada cinco minutos, un webhook que envía el almacén cuando cambian las existencias y un botón de «Sincronizar ahora» en la pantalla de administración.

En una tarde ocupada el almacén envía cuarenta webhooks en un minuto, mientras se dispara el temporizador y una persona operadora presiona el botón dos veces. Cada disparador llama a `sync()`. Como cada sincronización abarca muchos puntos `await` (obtener el cursor, obtener los cambios, escribir en la base de datos), se intercalan. Dos sincronizaciones leen el mismo cursor, ambas aplican el mismo lote, y la que termina en segundo lugar escribe un cursor más antiguo sobre uno más nuevo. La siguiente ejecución vuelve a reproducir cambios que ya se aplicaron. Mientras tanto la API del almacén empieza a devolver `429 Too Many Requests`.

Esperar no ayudaría: quien llama y se forma detrás de una sincronización en curso solo para ejecutar la misma sincronización otra vez no logra nada, porque la sincronización en curso recogerá todo lo que le importaba igualmente. Lo que necesitan quienes llaman de más es un «ya estoy en eso» rápido y honesto.

## Contexto y fuerzas

- **Algunas solicitudes solo tienen sentido en ciertos estados.** Guardar un documento sin cambios, arrancar un trabajo que ya se ejecuta o cerrar una conexión cerrada no tienen nada que hacer.
- **El trabajo duplicado es dañino.** Cuesta dinero, choca con los límites de tasa o compite consigo mismo.
- **Esperar no tiene sentido** cuando el trabajo en curso satisfará la necesidad de quien llama, o cuando el estado podría nunca cambiar (un servicio detenido).
- **Quienes llaman no deberían tener que conocer el estado de antemano.** Un temporizador o un webhook debería poder dispararse a ciegas.
- **El rechazo silencioso puede esconder errores.** Si una solicitud que *debería* ejecutarse sigue desistiendo, necesitas notarlo.
- **La revisión y el cambio de estado deben ser atómicos.** Dos personas que llaman, ven ambas «inactivo» y ambas arrancan, anulan el patrón.

## Solución

Dale al objeto un estado explícito y una guarda al inicio de cada método que dependa del estado:

1. Revisa el estado.
2. Si la solicitud no es apropiada en ese estado, retorna de inmediato, idealmente con un resultado que le diga a quien llama que se desistió y por qué.
3. Si no, pasa al nuevo estado (por ejemplo, de inactivo a en ejecución) **en el mismo paso atómico** que la revisión, y luego haz el trabajo.
4. Al terminar, con éxito o con fallo, vuelve a un estado que acepte solicitudes.

En un lenguaje multihilo, los pasos 1 y 3 ocurren dentro de un bloque sincronizado o como una sola comparación e intercambio. En JavaScript, deben ocurrir de forma síncrona, antes del primer `await`, para que nadie más que llame pueda ejecutarse en medio.

Los participantes son:

- **Objeto que desiste**: es dueño del estado y de los métodos con guarda.
- **Estado**: a menudo una pequeña [máquina de estados finitos](https://en.wikipedia.org/wiki/Finite-state_machine) como inactivo, en ejecución, pausado, detenido.
- **Guarda**: la condición que decide si una solicitud procede o desiste.
- **Clientes**: quienes llaman y pueden invocar el método en cualquier momento y deben gestionar un resultado de desistimiento.

El desistimiento es hermano de la [Suspensión con guarda](../suspensión-con-guarda/). Ambos prueban una precondición. La suspensión con guarda espera hasta que la condición se vuelva verdadera; el desistimiento se rinde enseguida. Elige el desistimiento cuando esperar sería inútil o quien llama tiene mejores cosas que hacer.

## Estructura

```mermaid
stateDiagram-v2
    [*] --> Idle
    Idle --> Running: sync requested (claimed atomically)
    Running --> Running: sync requested, balks with already-running
    Running --> Idle: sync finished or failed
    Idle --> Paused: pause
    Paused --> Paused: sync requested, balks with paused
    Paused --> Idle: resume
```

Solo una transición hace trabajo real: de Idle a Running. Cada otra solicitud que llega mientras el objeto está en ejecución o pausado toma un bucle sobre sí misma y retorna de inmediato. Pase lo que pase dentro del trabajo, un bloque `finally` garantiza la transición de vuelta a Idle, así que una sincronización fallida nunca deja al objeto atascado en Running.

## Ejemplo

El sincronizador devuelve una unión discriminada, para que quienes llaman puedan distinguir una sincronización completada de un desistimiento y registrar o mostrar la razón.

```typescript
export interface StockChange { sku: string; onHand: number }
export interface WarehouseApi {
  latestCursor(): Promise<string>;
  changesSince(cursor: string | undefined): Promise<{ items: StockChange[]; cursor: string }>;
}
export interface CatalogRepository {
  applyStockLevels(changes: StockChange[]): Promise<void>;
}

export type SyncOutcome =
  | { status: "completed"; updatedSkus: number; cursor: string }
  | { status: "balked"; reason: "already-running" | "paused" | "up-to-date" };

export class InventorySynchronizer {
  private state: "idle" | "running" | "paused" = "idle";
  private cursor: string | undefined;
  balkCount = 0;

  constructor(
    private readonly warehouse: WarehouseApi,
    private readonly catalog: CatalogRepository,
  ) {}

  async syncNow(): Promise<SyncOutcome> {
    // Check and claim synchronously, before any await, so no other caller can interleave.
    if (this.state === "paused") return this.balk("paused");
    if (this.state === "running") return this.balk("already-running");
    this.state = "running";

    try {
      const head = await this.warehouse.latestCursor();
      if (head === this.cursor) return this.balk("up-to-date");

      const { items, cursor } = await this.warehouse.changesSince(this.cursor);
      await this.catalog.applyStockLevels(items);
      this.cursor = cursor;
      return { status: "completed", updatedSkus: items.length, cursor };
    } finally {
      // Back to idle on success, balk, or error; never overwrite a pause requested meanwhile.
      if (this.state === "running") this.state = "idle";
    }
  }

  pause(): void {
    this.state = "paused"; // a sync in flight finishes; new requests balk
  }

  resume(): void {
    if (this.state === "paused") this.state = "idle";
  }

  private balk(reason: "already-running" | "paused" | "up-to-date"): SyncOutcome {
    this.balkCount++;
    return { status: "balked", reason };
  }
}
```

Tres tipos de llamada muy distintos usan el mismo método, y cada uno gestiona un desistimiento a su manera.

```typescript
const sync = new InventorySynchronizer(warehouseClient, catalogRepository);

// 1. Timer: fire blindly; a balk is routine.
setInterval(() => {
  sync.syncNow().catch((error) => logger.error("scheduled stock sync failed", { error }));
}, 5 * 60 * 1_000);

// 2. Webhook: acknowledge fast whatever happens; the warehouse only needs a 2xx.
export async function handleStockChangedWebhook(): Promise<{ status: number }> {
  void sync.syncNow().catch((error) => logger.error("webhook stock sync failed", { error }));
  return { status: 202 };
}

// 3. Admin button: tell the operator what happened.
export async function handleSyncButton(): Promise<{ status: number; message: string }> {
  const outcome = await sync.syncNow();
  if (outcome.status === "completed") {
    return { status: 200, message: `Updated ${outcome.updatedSkus} SKUs` };
  }
  const messages = {
    "already-running": "A sync is already running. Refresh in a minute.",
    paused: "Stock sync is paused for maintenance.",
    "up-to-date": "Stock is already up to date.",
  } as const;
  return { status: 409, message: messages[outcome.reason] };
}

declare const warehouseClient: WarehouseApi;
declare const catalogRepository: CatalogRepository;
declare const logger: { error(message: string, fields: object): void };
```

Cuarenta webhooks en un minuto ahora producen un puñado de sincronizaciones, nunca dos a la vez, y el cursor solo avanza.

## Cuándo usarlo

- Un método puede invocarse repetidamente por disparadores que no controlas (temporizadores, webhooks, clics de personas usuarias), y ejecutarlo de forma concurrente o redundante es un desperdicio o es inseguro.
- El trabajo en curso satisfará a quien lo pidió de nuevo, así que no hay nada que esperar.
- Una operación no tiene nada que hacer en el estado actual: guardar un documento sin cambios, vaciar un búfer vacío, arrancar un componente ya arrancado.
- Un componente se está apagando o está pausado y debería rechazar el trabajo nuevo sin bloquear a quienes llaman.
- Quienes llaman pueden ignorar o notificar de forma sensata una respuesta de «ahora no».

## Cuándo no usarlo

- Quien llama necesita el resultado del trabajo. Usa la [Suspensión con guarda](../suspensión-con-guarda/) para esperar el estado, o comparte el resultado en curso con la [Fusión de solicitudes](../fusión-de-solicitudes/).
- Cada solicitud trae datos distintos que deben procesarse. El desistimiento los descartaría; encólalos en su lugar (consulta [Productor-consumidor](../productor-consumidor/)).
- El problema real es la tasa de solicitudes, no el estado. Limitar las llamadas por ventana de tiempo es [Limitación de tasa](../limitación-de-tasa/) o [Estrangulamiento](../estrangulamiento/); el desistimiento trata del estado del objeto, no del reloj.
- El rechazo indica un error de programación, como llamar a `write` sobre un flujo cerrado. Eso merece una excepción, según [Falla rápido](../falla-rápido/).
- Una solicitud que llega durante una ejecución trae noticias que la ejecución podría perderse. El desistimiento simple las pierde; usa la variante de «volver a ejecutar una vez» descrita abajo.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Quienes llaman nunca se bloquean en una operación que ya está en curso | Las solicitudes se descartan, lo que está mal si traen datos únicos |
| Evita el trabajo duplicado y solapado sin una cola | Los desistimientos silenciosos pueden esconder un estado atascado; necesita métricas |
| Muy barato: una revisión de estado | Un disparador que llega a mitad de una ejecución puede perderse a menos que añadas una bandera de reejecución |
| Hace explícito y fácil de probar el comportamiento que depende del estado | Quienes llaman deben gestionar un tercer resultado además del éxito y el fallo |
| Les da a los disparadores un comportamiento [idempotente](https://en.wikipedia.org/wiki/Idempotence) a nivel de método | Revisar y reclamar debe ser atómico, un requisito sutil en código con hilos |

La tensión central está entre la capacidad de respuesta y la completitud. El desistimiento mantiene rápido a cada quien que llama y tranquilo al sistema, al precio de ignorar solicitudes. Eso es exactamente lo correcto cuando la solicitud ignorada es redundante, y exactamente lo incorrecto cuando no lo es. La prueba es simple: si el trabajo ya en curso cubre por completo lo que quería quien llamó tarde, desiste. Si quien llamó tarde sabe algo que el trabajo en curso no sabe, espera, encola o recuerda ejecutar de nuevo.

## Notas de implementación

- **Revisión y reclamo atómicos.** En Java o C#, usa un bloque `synchronized` o un `AtomicBoolean.compareAndSet(false, true)`. En JavaScript, asegúrate de que ningún `await` quede entre la revisión y el cambio de estado.
- **Libera siempre.** Restablece el estado en `finally`, o una sola excepción deja al objeto desistiendo para siempre.
- **Variante de volver a ejecutar una vez.** Si un disparador puede llegar con noticias que la sincronización en curso podría perderse (un cambio confirmado justo después de leer el cursor), activa una bandera `pendingRerun` al desistir con «already-running», y haz que la sincronización en curso dé una vuelta más si la bandera está activa. Esto colapsa cualquier número de disparadores durante una ejecución en exactamente una ejecución de seguimiento.
- **Devuelve una razón.** Un booleano de «¿se ejecutó?» es mejor que nada; un código de razón es todavía mejor para los registros y las interfaces de usuario.
- **Cuenta los desistimientos.** Exporta los recuentos de desistimientos por razón. Un recuento de «already-running» que sube de forma constante sin finalizaciones significa que una sincronización está colgada.
- **Entre procesos, desiste sobre una bandera compartida.** Con varias instancias, una bandera en memoria solo evita el solape dentro de un proceso. Usa un arrendamiento o un [Candado distribuido](../candado-distribuido/) y desiste cuando no puedas adquirirlo.
- **Prueba las carreras.** Llama al método dos veces sin esperar la primera, y verifica que la segunda desiste y que el trabajo se ejecutó una vez.

## Usos conocidos

- `Thread.start()` de Java se niega a arrancar un hilo que ya se arrancó; lanza una excepción en lugar de retornar en silencio, lo que muestra la línea entre desistir y fallar rápido.
- Los editores de texto y los IDEs se saltan un autoguardado cuando el búfer no tiene cambios.
- Los planificadores de trabajos al estilo cron comúnmente ofrecen una política de solape de «saltar si todavía se está ejecutando», por ejemplo, `concurrencyPolicy: Forbid` del CronJob de Kubernetes, que se salta una ejecución nueva mientras la anterior sigue activa.
- Los bucles de refresco en segundo plano de las bibliotecas de caché se saltan un refresco cuando ya hay uno en curso para la misma clave.

## Patrones relacionados

- [Suspensión con guarda](../suspensión-con-guarda/): la alternativa que espera; la misma guarda, la reacción opuesta.
- [Estado](../estado/): una forma limpia de organizar los estados que deciden cuándo desistir.
- [Fusión de solicitudes](../fusión-de-solicitudes/): en lugar de rechazar a quienes llaman de forma duplicada, les entrega el resultado en curso.
- [Falla rápido](../falla-rápido/): cuando el rechazo señala un error, lanza una excepción en lugar de desistir en silencio.
- [Descarte de carga](../descarte-de-carga/): rechaza trabajo por la carga general en lugar de por el estado del objeto.
- [Estrangulamiento](../estrangulamiento/): limita cada cuánto ocurre el trabajo en el tiempo; el desistimiento lo limita por estado.
- [Objeto monitor](../objeto-monitor/): proporciona los métodos sincronizados en los que normalmente viven las guardas de desistimiento con hilos.
- [Receptor idempotente](../receptor-idempotente/): hace inofensivos los mensajes repetidos del lado receptor, una defensa complementaria contra los disparadores duplicados.

## Referencias y lecturas adicionales

- Mark Grand, *Patterns in Java, Volume 1: A Catalog of Reusable Design Patterns Illustrated with UML*, Wiley, 1998. Cataloga Balking entre sus patrones de concurrencia.
- Doug Lea, *Concurrent Programming in Java: Design Principles and Patterns*, 2.ª edición, Addison-Wesley, 1999, capítulo 3, «State Dependence». Trata el desistimiento junto con los métodos con guarda.
- Brian Goetz, Tim Peierls, Joshua Bloch, Joseph Bowbeer, David Holmes y Doug Lea, *Java Concurrency in Practice*, Addison-Wesley, 2006, capítulo 14, «Building Custom Synchronizers». <https://jcip.net/>
- Documentación de Kubernetes, «CronJob». <https://kubernetes.io/docs/concepts/workloads/controllers/cron-jobs/>
- Wikipedia, «Balking pattern». <https://en.wikipedia.org/wiki/Balking_pattern>
- Wikipedia, «Guarded suspension». <https://en.wikipedia.org/wiki/Guarded_suspension>
