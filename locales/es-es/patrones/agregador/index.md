---
title: Agregador
slug: agregador
category: enterprise-integration
kind: pattern
summary: Reúne los mensajes relacionados, decide cuándo el conjunto está completo y los combina en un solo mensaje.
aliases:
  - Agregador de mensajes
  - Recolección
  - Aggregator
  - Message Aggregator
  - Gather
tags:
  - messaging
  - integration
  - stateful
  - correlation
related:
  - divisor
  - identificador-de-correlación
  - dispersión-recolección
  - procesador-de-mensajes-compuesto
  - resecuenciador
  - gestor-de-procesos
  - ventanas
  - receptor-idempotente
---
# Agregador

## Resumen

Un agregador es un filtro con estado que recibe un flujo de mensajes, agrupa los relacionados por un identificador de correlación y, cuando un grupo está completo, publica un mensaje combinado construido a partir del grupo. Las tres preguntas que todo agregador debe responder son: qué mensajes van juntos, cuándo está terminado un grupo y cómo se combina. La mayor parte de la dificultad vive en la segunda pregunta.

## También conocido como

Agregador de mensajes (message aggregator). En las configuraciones de dispersión-recolección, el paso de agregación a menudo se llama simplemente «gather» (recolección) o «join».

No lo confundas con el [Agregado](../agregado/) del diseño guiado por el dominio, que es una frontera de consistencia alrededor de objetos del dominio, ni con la [Agregación en la pasarela](../agregación-en-la-pasarela/), que combina llamadas síncronas a APIs dentro de una sola solicitud.

## Intención

Convertir varios mensajes individuales pero relacionados de vuelta en un solo mensaje que los consumidores posteriores puedan procesar como un todo, sin que esos consumidores necesiten saber que el trabajo alguna vez se dividió.

## Problema

Tu sistema de pedidos divide cada pedido en partidas para que los almacenes puedan reservar inventario en paralelo (consulta [Divisor](../divisor/)). Cada trabajador de almacén publica un resultado: reservado, pendiente por falta de existencias o fallido. El cliente, sin embargo, debería recibir un correo que diga «tres artículos se envían hoy, uno está pendiente», no cuatro correos separados en orden aleatorio. Facturación debería cobrar una vez por lo que realmente se envía.

Así que algo tiene que escuchar el flujo de resultados, que mezcla líneas de miles de pedidos, y deducir que estos cuatro resultados pertenecen al pedido 81723 y que debería haber cuatro. Luego tiene que esperar, porque los resultados llegan en momentos distintos. Y debe lidiar con los casos incómodos: un almacén está caído y su resultado nunca llega; un resultado se entrega dos veces; un resultado llega diez minutos después de que ya te rendiste y enviaste el correo.

Ninguno de esos casos es exótico. En cualquier sistema donde los mensajes viajan de forma independiente, son el caso normal.

## Contexto y fuerzas

- **Los mensajes relacionados llegan intercalados y fuera de orden.** El agregador ve un flujo mezclado y debe clasificarlo por correlación.
- **La completitud es una decisión de negocio.** «Las cuatro líneas respondieron» es una regla; «las tres mejores cotizaciones en dos segundos» es otra; «lo que tengamos a las 6 p. m.» es una tercera.
- **Algunos mensajes nunca llegan.** Esperar para siempre fuga memoria y deja a los clientes sin respuesta, así que necesitas un tiempo de espera y una política para los resultados parciales.
- **Los mensajes pueden duplicarse.** La entrega al menos una vez significa que la misma parte puede aparecer dos veces y no debe contarse dos veces.
- **El estado debe sobrevivir a los reinicios.** Un agregador que guarda los grupos solo en memoria los pierde en cada despliegue.
- **Las llegadas tardías necesitan un hogar.** Una parte que llega después de que se liberó su grupo no debe iniciar un grupo nuevo que nunca se completará.

## Solución

Coloca un agregador en el canal donde llegan los mensajes relacionados. Mantiene un almacén de grupos abiertos indexado por identificador de correlación. Para cada mensaje entrante:

1. **Correlaciona**: lee el [Identificador de correlación](../identificador-de-correlación/) y encuentra o crea el grupo. Si el grupo ya estaba cerrado, trata el mensaje como una llegada tardía (normalmente lo registra y lo descarta, o lo enruta a otro sitio).
2. **Deduplica**: ignora una parte cuyo ID de mensaje ya guardó.
3. **Guarda** la parte en el grupo y persiste el grupo.
4. **Revisa la completitud** usando la estrategia elegida.
5. **Libera** el grupo cuando está completo: combina las partes con el algoritmo de agregación, publica el resultado, quita el grupo y registra el ID de correlación como cerrado.

Un temporizador separado revisa los grupos abiertos y libera (o hace fallar) los que llevan demasiado tiempo esperando.

Hohpe y Woolf enumeran varias estrategias de completitud, y te encontrarás con todas:

- **Esperar a todos**: completo cuando llegó el número esperado de partes. El recuento esperado normalmente viene de los metadatos de secuencia del divisor.
- **Tiempo de espera**: completo después de un tiempo fijo, con lo que haya llegado.
- **El primero mejor**: completo en cuanto llega la primera respuesta aceptable.
- **Tiempo de espera con anulación**: espera hasta el tiempo de espera, pero libera antes si aparece una respuesta lo bastante buena.
- **Evento externo**: completo cuando un mensaje separado lo dice, como una señal de fin de día.

El algoritmo de agregación es igual de variado: elegir la mejor parte (la cotización más baja), condensar las partes en un resumen (importe total, promedio) o reunirlas todas en una lista para evaluarlas después.

Los participantes son el canal de entrada, el agregador con su almacén de grupos, la estrategia de completitud, la función de agregación, un temporizador y el canal de salida.

## Estructura

```mermaid
flowchart LR
    IN[(line-results)] --> A{{Aggregator}}
    A <--> ST[(Group store)]
    T[Timeout sweeper] --> A
    A -->|complete group| OUT[(order-confirmations)]
    A -->|timed-out group| OUT
    A -. late or duplicate .-> LOG[Discard and log]
```

Los resultados de muchos pedidos llegan intercalados por un canal. El agregador archiva cada uno en un grupo dentro de un almacén durable. Cuando un grupo cumple su regla de completitud, el agregador lo combina y publica una confirmación. Un barredor libera periódicamente los grupos que llevan demasiado tiempo esperando, marcándolos como incompletos. Los mensajes de grupos que ya están cerrados, y los duplicados exactos, se registran y se descartan.

## Ejemplo

El agregador de abajo es genérico respecto al tipo de parte y al tipo de salida. Admite un predicado de completitud, un tiempo de espera con liberación parcial, deduplicación por ID de mensaje y el seguimiento de grupos cerrados para las llegadas tardías. El almacén es una interfaz; se muestra una versión en memoria por claridad, pero en producción la respaldarías con una base de datos o con el propio estado del broker.

```typescript
export interface Part<T> {
  messageId: string;
  correlationId: string;
  sequence?: { position: number; size?: number; last: boolean };
  body: T;
}

export interface Group<T> {
  correlationId: string;
  parts: Map<string, Part<T>>;
  openedAt: number;
  expectedSize?: number;
}

export interface GroupStore<T> {
  load(correlationId: string): Promise<Group<T> | undefined>;
  save(group: Group<T>): Promise<void>;
  close(correlationId: string): Promise<void>; // removes the group and remembers it as closed
  isClosed(correlationId: string): Promise<boolean>;
  openedBefore(timestamp: number): Promise<Group<T>[]>;
}

export type IsComplete<T> = (group: Group<T>) => boolean;
export type Combine<T, R> = (correlationId: string, parts: T[], complete: boolean, expectedSize?: number) => R;

export const waitForAll = <T>(): IsComplete<T> => (group) =>
  group.expectedSize !== undefined && group.parts.size >= group.expectedSize;

export type AcceptOutcome = "pending" | "released" | "duplicate" | "late";

export class Aggregator<T, R> {
  private readonly now: () => number;

  constructor(
    private readonly options: {
      store: GroupStore<T>;
      isComplete: IsComplete<T>;
      combine: Combine<T, R>;
      emit: (result: R, correlationId: string) => Promise<void>;
      timeoutMs: number;
      now?: () => number;
    },
  ) {
    this.now = options.now ?? Date.now;
  }

  async accept(part: Part<T>): Promise<AcceptOutcome> {
    const { store } = this.options;
    if (await store.isClosed(part.correlationId)) return "late";

    const group = (await store.load(part.correlationId)) ?? {
      correlationId: part.correlationId,
      parts: new Map<string, Part<T>>(),
      openedAt: this.now(),
    };
    if (group.parts.has(part.messageId)) return "duplicate";

    group.parts.set(part.messageId, part);
    if (part.sequence?.size !== undefined) group.expectedSize = part.sequence.size;
    else if (part.sequence?.last) group.expectedSize = part.sequence.position;

    if (this.options.isComplete(group)) {
      await this.release(group, true);
      return "released";
    }
    await store.save(group);
    return "pending";
  }

  /** Call periodically; releases groups that waited longer than the timeout. */
  async sweep(): Promise<number> {
    const stale = await this.options.store.openedBefore(this.now() - this.options.timeoutMs);
    for (const group of stale) await this.release(group, false);
    return stale.length;
  }

  private async release(group: Group<T>, complete: boolean): Promise<void> {
    const ordered = [...group.parts.values()].sort(
      (a, b) => (a.sequence?.position ?? 0) - (b.sequence?.position ?? 0),
    );
    const result = this.options.combine(group.correlationId, ordered.map((p) => p.body), complete, group.expectedSize);
    await this.options.emit(result, group.correlationId);
    await this.options.store.close(group.correlationId);
  }
}

export class InMemoryGroupStore<T> implements GroupStore<T> {
  private readonly open = new Map<string, Group<T>>();
  private readonly closed = new Set<string>();

  async load(id: string) { return this.open.get(id); }
  async save(group: Group<T>) { this.open.set(group.correlationId, group); }
  async close(id: string) { this.open.delete(id); this.closed.add(id); }
  async isClosed(id: string) { return this.closed.has(id); }
  async openedBefore(ts: number) { return [...this.open.values()].filter((g) => g.openedAt < ts); }
}
```

Aquí está agregando los resultados de los almacenes en una confirmación de pedido. Si un almacén nunca responde en 15 minutos, el cliente de todos modos recibe una confirmación, marcada como parcial para que atención al cliente pueda darle seguimiento.

```typescript
interface LineResult {
  lineNumber: number;
  sku: string;
  status: "reserved" | "backordered" | "failed";
  warehouse?: string;
}

interface OrderConfirmation {
  orderId: string;
  complete: boolean;
  shipping: LineResult[];
  backordered: LineResult[];
  failed: LineResult[];
  missingLines: number;
}

declare function publish(channel: string, payload: unknown): Promise<void>;

const confirmations = new Aggregator<LineResult, OrderConfirmation>({
  store: new InMemoryGroupStore<LineResult>(),
  isComplete: waitForAll(),
  timeoutMs: 15 * 60_000,
  combine: (orderId, results, complete, expectedSize) => ({
    orderId,
    complete,
    shipping: results.filter((r) => r.status === "reserved"),
    backordered: results.filter((r) => r.status === "backordered"),
    failed: results.filter((r) => r.status === "failed"),
    missingLines: expectedSize === undefined ? 0 : Math.max(0, expectedSize - results.length),
  }),
  emit: (confirmation) => publish("order-confirmations", confirmation),
});

export async function onLineResult(message: Part<LineResult>): Promise<void> {
  const outcome = await confirmations.accept(message);
  if (outcome === "late") console.warn("late line result discarded", message.messageId);
}

setInterval(() => {
  confirmations.sweep().catch((error: unknown) => console.error("aggregator sweep failed", error));
}, 30_000);
```

Tres detalles importan más de lo que parece. El agregador aprende el tamaño esperado de las propias partes, así que no necesita un canal lateral hacia el divisor. Registra los IDs de correlación cerrados, así que una parte rezagada no puede abrir un grupo zombi que nunca se completa. Y ordena las partes por posición antes de combinarlas, así que la salida es determinista aunque el orden de llegada no lo haya sido.

## Cuándo usarlo

- Dividiste un mensaje antes y necesitas después un resultado combinado.
- Enviaste una solicitud a varios respondedores y necesitas fusionar las respuestas o elegir entre ellas, como en la [Dispersión-recolección](../dispersión-recolección/).
- Los sistemas posteriores quieren lotes: por ejemplo, combinar los eventos de pago individuales en un archivo de liquidación por comercio por día.
- Necesitas una semántica de «primera respuesta aceptable» o de «mejor respuesta antes de una fecha límite» entre respondedores asíncronos.
- Los mensajes relacionados llevan un identificador de correlación o algo que pueda servir como tal.

## Cuándo no usarlo

- Solo necesitas los mensajes en el orden correcto, no combinados. Usa un [Resecuenciador](../resecuenciador/).
- Estás combinando flujos de eventos continuos y sin límite en cubetas de tiempo (por ejemplo, clics por minuto). Las ventanas del procesamiento de flujos, como en las [Ventanas](../ventanas/), gestionan el tiempo del evento, las marcas de agua y los datos tardíos de forma más robusta.
- Las respuestas vuelven dentro de una sola solicitud síncrona. Las llamadas concurrentes simples, como en la [Composición de API](../composición-de-api/) o la [Agregación en la pasarela](../agregación-en-la-pasarela/), son más simples que un estado de agregación durable.
- Después de combinar, debes decidir pasos posteriores, compensar o ramificar. Eso es un [Gestor de procesos](../gestor-de-procesos/) o una [Saga](../saga/), de los cuales un agregador es un caso especial estrecho.
- Nadie puede decirte cuándo está completo un grupo. Un agregador sin regla de completitud solo acumula estado hasta un tiempo de espera, lo que es un trabajo por lotes disfrazado.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Restaura un solo resultado coherente después de un trabajo en paralelo o distribuido | Con estado: necesita un almacén durable, limpieza y planificación de capacidad |
| Los consumidores posteriores nunca ven la división | Las reglas de completitud y los tiempos de espera son difíciles de hacer bien |
| Admite políticas flexibles: todos, el primero, el mejor, por fecha límite | La concurrencia sobre el mismo grupo necesita cerrojos o particionamiento |
| La deduplicación y la gestión de las llegadas tardías viven en un solo lugar | Introduce latencia: el resultado espera a la parte más lenta |
| La lógica de combinación es una función pura y fácil de probar | Los resultados parciales le pasan decisiones difíciles al negocio |

La tensión central está entre la completitud y la oportunidad. Esperar cada parte da el resultado más exacto y la peor latencia, y si cualquier parte se pierde no da ningún resultado. Liberar antes da respuestas rápidas que pueden estar mal o incompletas. No hay una respuesta técnica para esto: pregúntale al negocio cuánto vale un resultado parcial y cuánto puede esperar un cliente, y luego codifícalo como un tiempo de espera y una bandera de «parcial» que los sistemas posteriores deben gestionar de forma explícita.

## Notas de implementación

- **Protégete de las actualizaciones concurrentes.** Si dos consumidores procesan partes del mismo grupo a la vez, ambos pueden cargar, agregar y guardar, y una escritura gana. Particiona el canal de entrada por ID de correlación para que un consumidor sea dueño de cada grupo, o usa concurrencia optimista sobre el registro del grupo.
- **Persiste el estado, y acótalo.** Usa un almacén que sobreviva a los reinicios. Expira los marcadores de IDs cerrados después de un periodo razonable, o crecerán sin límite.
- **Libera exactamente una vez.** Emitir el resultado y cerrar el grupo son dos pasos. Si te caes entre ellos, el grupo se liberará otra vez; haz idempotente la salida, por ejemplo, usando el ID de correlación como el ID de mensaje de la salida.
- **Cuidado con el grupo vacío.** Si un divisor produce cero partes, el agregador nunca ve nada y nunca se dispara. Gestiónalo en el divisor.
- **Elige el tiempo de espera en relación con el respondedor sano más lento**, no con el promedio, y mide con qué frecuencia los grupos agotan su tiempo de espera. Una tasa alta significa un respondedor roto, no un problema de ajuste.
- **Mantén pura la etapa de combinación.** Dadas las mismas partes en el mismo orden, debería producir la misma salida. Eso la hace trivial de probar unitariamente, y seguras las reproducciones.
- **Prueba con un reloj inyectable.** La opción `now` permite que las pruebas adelanten el tiempo para disparar el barredor sin dormir.

## Usos conocidos

- El procesador `aggregate` de Apache Camel usa una `AggregationStrategy` intercambiable, condiciones de terminación como tamaño, tiempo de espera, intervalo y predicado, y un `AggregationRepository` intercambiable para el estado persistente.
- El agregador de Spring Integration usa un `MessageGroupStore`, una estrategia de liberación y una estrategia de correlación, con soporte para tiempos de espera de grupo y para descartar los mensajes tardíos.
- El enrutador Scatter-Gather de MuleSoft agrega los resultados de sus rutas en paralelo en un solo mensaje.
- Los procesadores de flujos como Apache Flink y Kafka Streams ofrecen agregación por ventanas, un pariente de este patrón orientado al tiempo.

## Patrones relacionados

- [Divisor](../divisor/): produce las partes que un agregador vuelve a montar después.
- [Identificador de correlación](../identificador-de-correlación/): cómo sabe el agregador qué mensajes van juntos.
- [Dispersión-recolección](../dispersión-recolección/): difunde una solicitud y usa un agregador para reunir las respuestas.
- [Procesador de mensajes compuesto](../procesador-de-mensajes-compuesto/): divisor, enrutador y agregador trabajando juntos.
- [Resecuenciador](../resecuenciador/): también con estado y dirigido por correlación, pero reordena los mensajes en lugar de combinarlos.
- [Gestor de procesos](../gestor-de-procesos/): un coordinador general con estado; un agregador es uno especializado que solo espera y combina.
- [Ventanas](../ventanas/): la agregación sobre ventanas de tiempo en el procesamiento de flujos.
- [Receptor idempotente](../receptor-idempotente/): la deduplicación que el agregador realiza por parte.

## Referencias y lecturas adicionales

- Gregor Hohpe y Bobby Woolf, *Enterprise Integration Patterns: Designing, Building, and Deploying Messaging Solutions*, Addison-Wesley, 2003. El patrón «Aggregator», incluidas las condiciones de completitud y los algoritmos de agregación. <https://www.informit.com/store/enterprise-integration-patterns-designing-building-9780321200686>
- Gregor Hohpe y Bobby Woolf, «Aggregator», sitio web de Enterprise Integration Patterns. <https://www.enterpriseintegrationpatterns.com/patterns/messaging/Aggregator.html>
- Documentación de Apache Camel, «Aggregate». <https://camel.apache.org/components/latest/eips/aggregate-eip.html>
- Referencia de Spring Integration, «Aggregator». <https://docs.spring.io/spring-integration/reference/aggregator.html>
- Claus Ibsen y Jonathan Anstey, *Camel in Action*, 2.ª edición, Manning, 2018. <https://www.manning.com/books/camel-in-action-second-edition>
- Documentación de Apache Flink, «Windows». <https://nightlies.apache.org/flink/flink-docs-stable/docs/dev/datastream/operators/windows/>
- Microsoft, «Gateway Aggregation pattern», Azure Architecture Center. El primo síncrono, en tiempo de solicitud. <https://learn.microsoft.com/en-us/azure/architecture/patterns/gateway-aggregation>
- Martin Kleppmann, *Designing Data-Intensive Applications*, O'Reilly, 2017. El capítulo 11, «Stream Processing», cubre los joins, las ventanas y la tolerancia a fallos de los operadores de flujos con estado.
