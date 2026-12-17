---
title: Resecuenciador
slug: resecuenciador
category: enterprise-integration
kind: pattern
summary: Retiene en un búfer los mensajes que llegan fuera de orden y los libera en su secuencia correcta.
aliases:
  - Búfer de reordenamiento
  - Resequencer
  - Reorder Buffer
tags:
  - messaging
  - ordering
  - integration
  - stateful
related:
  - secuencia-de-mensajes
  - agregador
  - identificador-de-correlación
  - convoy-secuencial
  - consumidores-en-competencia
  - divisor
  - contrapresión
  - receptor-idempotente
---
# Resecuenciador

## Resumen

Un resecuenciador se coloca en un canal donde los mensajes pueden llegar fuera de orden, retiene en un búfer los que llegan antes de tiempo y deja pasar los mensajes estrictamente en secuencia. Depende de que cada mensaje lleve un número de secuencia, para poder saber qué mensaje debería seguir y si falta algo. No cambia nada de los mensajes en sí; solo cambia cuándo se entregan.

## También conocido como

Búfer de reordenamiento (reorder buffer). Apache Camel llama a las dos variantes principales resecuenciación por lotes y resecuenciación en flujo. El mismo mecanismo vive dentro de [TCP](https://en.wikipedia.org/wiki/Transmission_Control_Protocol), que reordena los segmentos antes de entregarle los bytes a la aplicación.

## Intención

Restaurar un orden conocido en un flujo de mensajes relacionados después de que el procesamiento en paralelo, las múltiples rutas de entrega o los reintentos lo revolvieron, para que los consumidores sensibles al orden los vean en la secuencia que el productor pretendía.

## Problema

Un proveedor de pagos te envía eventos de cuenta mediante webhooks: `funds.deposited`, `funds.reserved`, `funds.captured`, `funds.released`. Cada evento lleva el ID de la cuenta y un número de secuencia con alcance de cuenta. Tu proyección de saldo debe aplicarlos en orden, porque aplicar «captured» antes de «reserved» hace que el saldo disponible sea negativo por un momento y dispara una alerta de fraude.

Pero los webhooks los entrega una flota de emisores por conexiones HTTP separadas, se reintentan cuando fallan y, de tu lado, los procesan varias instancias detrás de un balanceador de carga. El evento 42 puede llegar antes que el 41. El evento 40 puede reintentarse y volver a llegar después del 43. Nada en la red garantiza el orden, y tú agregaste el paralelismo a propósito para tener rendimiento.

El mismo problema aparece después de un [Divisor](../divisor/) y un grupo de [Consumidores en competencia](../consumidores-en-competencia/): los elementos terminan en el orden en que los trabajadores hayan querido procesarlos, y un sistema posterior que los espera en el orden del documento ve un caos. En general, esto es la [entrega fuera de orden](https://en.wikipedia.org/wiki/Out-of-order_delivery), y cada vez que cambias una sola tubería por varias en paralelo, la invitas.

## Contexto y fuerzas

- **El paralelismo y el orden tiran en direcciones opuestas.** Los consumidores en competencia, las múltiples particiones y los reintentos aumentan el rendimiento y rompen el orden.
- **Algunos consumidores de verdad necesitan orden.** Las proyecciones de saldo, las máquinas de estados y los logs de solo anexado a menudo no toleran el reordenamiento.
- **Los mensajes pueden perderse o llegar muy tarde.** Si el mensaje 41 nunca llega, esperarlo para siempre bloquea cada mensaje posterior: el clásico [bloqueo de cabeza de línea](https://en.wikipedia.org/wiki/Head-of-line_blocking).
- **Los búferes son finitos.** Si el hueco persiste mientras el productor sigue enviando, el búfer crece hasta agotar la memoria.
- **El orden normalmente se necesita por clave, no de forma global.** Los eventos de la cuenta A deben estar ordenados; la cuenta A y la cuenta B no necesitan estar ordenadas entre sí.
- **Los duplicados ocurren.** Un mensaje reintentado cuyo número de secuencia ya se liberó no debe liberarse de nuevo.

## Solución

Inserta un resecuenciador delante del consumidor sensible al orden. Para cada clave de ordenamiento (por ejemplo, un ID de cuenta), conserva el siguiente número de secuencia esperado y un búfer de los mensajes que llegaron antes de tiempo. Para cada mensaje entrante:

1. **Descarta los duplicados y los mensajes obsoletos**: cualquiera con un número de secuencia menor que el siguiente esperado, o que ya esté en el búfer.
2. **Retiene en el búfer** el mensaje si va adelante del siguiente número esperado.
3. **Libera** el mensaje si es exactamente el siguiente esperado, y luego sigue liberando del búfer mientras los números siguientes estén presentes.
4. **Maneja los huecos** con una política: si el mensaje más antiguo del búfer lleva esperando más que un tiempo de espera de hueco, salta los números faltantes y continúa, o detente y levanta una alarma, según qué tan dañino sea un mensaje saltado.
5. **Se protege a sí mismo** acotando el búfer y empujando hacia atrás (rechazando o retrasando el acuse de recibo) cuando se llena.

Los participantes son:

- **Productor**: asigna números de secuencia sin huecos y monótonamente crecientes por clave. Sin esto, el patrón no puede funcionar.
- **Canal sin orden**: cualquier cosa que pueda reordenar, incluidos los trabajadores en paralelo y los reintentos.
- **Resecuenciador**: guarda el estado por clave (siguiente número esperado, búfer, tiempo de espera más antiguo).
- **Canal de salida ordenado** y el **consumidor sensible al orden**.

Hay dos estilos principales. Un **resecuenciador por lotes** reúne un grupo de mensajes relacionados (por ejemplo, todas las partes de un pedido dividido) y los ordena antes de liberarlos; se parece mucho a un [Agregador](../agregador/) que emite las partes en lugar de combinarlas. Un **resecuenciador en flujo** libera de forma continua en cuanto llega el siguiente número, lo que conviene para los flujos sin límite como los eventos de cuenta. El ejemplo de abajo es un resecuenciador en flujo.

## Estructura

```mermaid
sequenceDiagram
    participant P as Webhook handlers
    participant R as Resequencer (account 7)
    participant C as Balance projection
    Note over R: next expected = 40
    P->>R: event 41
    Note over R: buffer {41}
    P->>R: event 43
    Note over R: buffer {41, 43}
    P->>R: event 40
    R->>C: event 40
    R->>C: event 41
    Note over R: next expected = 42, buffer {43}
    P->>R: event 42
    R->>C: event 42
    R->>C: event 43
    P->>R: event 40 (retry)
    Note over R: stale, dropped
```

Los eventos 41 y 43 llegan antes que el 40, así que esperan en el búfer. Cuando llega el 40, se libera junto con el 41, el siguiente en la fila. El evento 43 se queda en el búfer hasta que aparece el 42. Un reintento tardío del 40 se reconoce como ya liberado y se descarta. Si el 42 nunca hubiera llegado, el tiempo de espera de hueco decidiría si saltarlo o detenerse.

## Ejemplo

El resecuenciador guarda el estado por clave y lo impulsan dos puntos de entrada: `accept` para cada mensaje y `checkGaps` con un temporizador. La política de huecos es configurable porque la respuesta correcta cambia según el dominio: para una proyección de saldo, saltar un evento es peor que detenerse, mientras que para un flujo de precios en vivo, saltar una actualización obsoleta está bien.

```typescript
export interface Sequenced<T> {
  key: string;
  sequence: number;
  body: T;
}

export type GapPolicy = "skip" | "halt";

export class ResequencerBufferFullError extends Error {
  constructor(public readonly key: string, public readonly size: number) {
    super(`resequencer buffer for ${key} is full (${size} messages)`);
    this.name = "ResequencerBufferFullError";
  }
}

interface KeyState<T> {
  next: number;
  buffer: Map<number, Sequenced<T>>;
  waitingSince?: number;
  halted: boolean;
}

export interface ResequencerOptions<T> {
  firstSequence: (key: string) => Promise<number>; // e.g. last applied + 1, from the consumer's store
  deliver: (message: Sequenced<T>) => Promise<void>;
  onGap: (key: string, missingFrom: number, missingTo: number, policy: GapPolicy) => void;
  gapTimeoutMs: number;
  maxBufferPerKey: number;
  gapPolicy: GapPolicy;
  now?: () => number;
}

export class Resequencer<T> {
  private readonly states = new Map<string, KeyState<T>>();
  private readonly now: () => number;

  constructor(private readonly options: ResequencerOptions<T>) {
    this.now = options.now ?? Date.now;
  }

  async accept(message: Sequenced<T>): Promise<"delivered" | "buffered" | "stale"> {
    const state = await this.stateFor(message.key);
    if (message.sequence < state.next || state.buffer.has(message.sequence)) return "stale";

    if (message.sequence === state.next && !state.halted) {
      await this.options.deliver(message);
      state.next++;
      await this.drain(message.key, state);
      return "delivered";
    }

    if (state.buffer.size >= this.options.maxBufferPerKey) {
      throw new ResequencerBufferFullError(message.key, state.buffer.size); // caller should not ack
    }
    state.buffer.set(message.sequence, message);
    state.waitingSince ??= this.now();
    return "buffered";
  }

  /** Call on a timer. Applies the gap policy to keys that have waited too long. */
  async checkGaps(): Promise<void> {
    const deadline = this.now() - this.options.gapTimeoutMs;
    for (const [key, state] of this.states) {
      if (state.halted || state.waitingSince === undefined || state.waitingSince > deadline) continue;
      const lowestBuffered = Math.min(...state.buffer.keys());
      this.options.onGap(key, state.next, lowestBuffered - 1, this.options.gapPolicy);
      if (this.options.gapPolicy === "halt") {
        state.halted = true; // an operator must resolve the gap; messages keep buffering until full
        continue;
      }
      state.next = lowestBuffered;
      await this.drain(key, state);
    }
  }

  private async drain(key: string, state: KeyState<T>): Promise<void> {
    let candidate = state.buffer.get(state.next);
    while (candidate) {
      await this.options.deliver(candidate);
      state.buffer.delete(state.next);
      state.next++;
      candidate = state.buffer.get(state.next);
    }
    state.waitingSince = state.buffer.size > 0 ? this.now() : undefined;
    if (state.buffer.size === 0) this.states.delete(key); // reload from the consumer next time
  }

  private async stateFor(key: string): Promise<KeyState<T>> {
    let state = this.states.get(key);
    if (!state) {
      state = { next: await this.options.firstSequence(key), buffer: new Map(), halted: false };
      this.states.set(key, state);
    }
    return state;
  }
}
```

Uso para los eventos de cuenta. La proyección guarda la última secuencia aplicada por cuenta, que también sirve como punto de partida del resecuenciador después de un reinicio. El manejador de webhooks solo le acusa recibo al emisor una vez que el evento se entregó o quedó guardado de forma segura en el búfer.

```typescript
type AccountEvent =
  | { type: "funds.deposited"; amountCents: number }
  | { type: "funds.reserved"; amountCents: number; reservationId: string }
  | { type: "funds.captured"; reservationId: string }
  | { type: "funds.released"; reservationId: string };

declare const projection: {
  lastAppliedSequence(accountId: string): Promise<number>;
  apply(accountId: string, sequence: number, event: AccountEvent): Promise<void>;
};
declare function alertOnCall(summary: string): void;

const accountResequencer = new Resequencer<AccountEvent>({
  firstSequence: async (accountId) => (await projection.lastAppliedSequence(accountId)) + 1,
  deliver: (m) => projection.apply(m.key, m.sequence, m.body),
  onGap: (accountId, from, to, policy) =>
    alertOnCall(`account ${accountId}: events ${from}-${to} missing, policy ${policy}`),
  gapTimeoutMs: 60_000,
  maxBufferPerKey: 500,
  gapPolicy: "halt", // a skipped ledger event corrupts the balance, so stop instead
});

export async function handleWebhook(accountId: string, sequence: number, event: AccountEvent): Promise<number> {
  try {
    await accountResequencer.accept({ key: accountId, sequence, body: event });
    return 200;
  } catch (error) {
    if (error instanceof ResequencerBufferFullError) return 503; // sender retries later
    throw error;
  }
}

setInterval(() => void accountResequencer.checkGaps().catch(console.error), 10_000);
```

Esta versión en memoria supone que todos los eventos de una cuenta dada llegan a la misma instancia del proceso, por ejemplo mediante enrutamiento con afinidad o una cola particionada por cuenta, y que las llamadas de una clave se manejan una a la vez. De otro modo, dos copias concurrentes del mismo evento podrían pasar ambas la revisión de «siguiente esperado» mientras la primera entrega todavía está esperando; una cola por clave o un consumidor de partición te da esa serialización gratis. Con varias instancias y sin afinidad, moverías el estado por clave a un almacén compartido y pondrías un candado por clave, lo cual es una buena razón para preferir de entrada la entrega particionada.

## Cuándo usarlo

- Un consumidor necesita los mensajes en el orden del productor, y algo anterior (trabajadores en paralelo, reintentos, varias rutas de red) los reordena.
- Los mensajes llevan, o pueden recibir, números de secuencia sin huecos por clave de ordenamiento.
- Quieres conservar el procesamiento en paralelo antes, por rendimiento, y restaurar el orden solo en el único punto que lo necesita.
- Después de un [Divisor](../divisor/) y un procesamiento en paralelo, las partes deben llegar a un sistema posterior en el orden original del documento, sin combinarse.

## Cuándo no usarlo

- Tu broker puede conservar el orden por clave por ti, mediante claves de partición, sesiones de mensajes o grupos de mensajes FIFO. Usa eso, como en el patrón [Convoy secuencial](../convoy-secuencial/), en lugar de reconstruir el orden en el código de la aplicación.
- Los mensajes no tienen números de secuencia confiables. Las marcas de tiempo de máquinas distintas no son un sustituto; los relojes se desfasan y hay empates.
- El consumidor puede volverse insensible al orden, por ejemplo usando operaciones conmutativas, revisiones de versión o «gana el último escritor» sobre un número de versión. Eso normalmente es más barato y más robusto.
- Necesitas combinar mensajes relacionados en uno. Eso es un [Agregador](../agregador/).
- La latencia importa más que el orden, y los mensajes obsoletos pueden simplemente descartarse. Una revisión de versión en el consumidor basta.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Restaura el orden sin renunciar al paralelismo anterior | Agrega latencia: un mensaje tardío retrasa todo lo que viene detrás |
| Mantiene simple la lógica sensible al orden más adelante | Con estado, con búferes que necesitan límites y persistencia |
| Detecta de forma explícita los mensajes faltantes | El manejo de huecos es una decisión de negocio sin un valor predeterminado seguro |
| Descarta duplicados y reintentos obsoletos como efecto secundario | Requiere números de secuencia sin huecos del productor |
| Funciona por clave, así que los flujos no relacionados no se bloquean entre sí | Escalar horizontalmente necesita afinidad por clave o un estado compartido con candados |

La tensión central está entre el orden y la vitalidad. Un resecuenciador estricto nunca entrega fuera de orden, pero un solo mensaje perdido detiene su clave para siempre. Uno indulgente sigue fluyendo al saltar los huecos, a costa de entregar de vez en cuando un historial incompleto. La mayoría de los sistemas necesitan ambos, elegidos por flujo: detenerse y alertar para los libros contables financieros, saltar y registrar para la telemetría. Elijas lo que elijas, haz visibles los huecos como métricas y alertas, porque una detención silenciosa se ve exactamente igual que un día tranquilo.

## Notas de implementación

- **Los números de secuencia vienen del productor.** Deben asignarse donde se conoce el orden verdadero, normalmente en la fuente de verdad, por clave, sin huecos. Si el productor no puede garantizar números sin huecos, la detección de huecos se vuelve una adivinanza.
- **Persiste el siguiente número esperado junto con el estado del consumidor.** Guardarlo junto a la proyección, en la misma transacción que el evento aplicado, hace seguros los reinicios y hace reconstruible el propio estado del resecuenciador.
- **Acota el búfer y empuja hacia atrás.** Cuando el búfer de una clave se llena, deja de acusar recibo de los mensajes nuevos para que el broker o el emisor los retenga. Hohpe y Woolf sugieren frenar al productor mediante los acuses de recibo por la misma razón; consulta [Contrapresión](../contrapresión/).
- **Elige con cuidado la clave de ordenamiento.** Demasiado gruesa (una sola secuencia global) serializa todo; demasiado fina pierde el orden que necesitabas.
- **Prefiere el orden de la infraestructura donde esté disponible.** Kafka conserva el orden dentro de una partición; las sesiones de Azure Service Bus y los grupos de mensajes FIFO de Amazon SQS conservan el orden por grupo. Un resecuenciador es el último recurso cuando el camino entre el productor y el consumidor no puede conservar el orden.
- **Prueba los casos feos.** Fuera de orden, duplicado, hueco y luego llegada tardía, búfer lleno, reinicio a la mitad de un hueco. Un reloj inyectable hace que los tiempos de espera de hueco puedan probarse sin dormir.

## Usos conocidos

- El procesador `resequence` de Apache Camel ofrece resecuenciación por lotes y en flujo, con tiempos de espera y capacidad configurables.
- Spring Integration ofrece un resecuenciador que usa el encabezado de número de secuencia que fijan sus divisores, con una opción para liberar secuencias parciales.
- TCP numera cada byte y reordena los segmentos recibidos antes de entregárselos a la aplicación, como especifica el RFC 9293.
- Las sesiones de mensajes de Azure Service Bus y las colas FIFO de Amazon SQS conservan el orden por grupo en el broker, lo que elimina la necesidad de un resecuenciador en muchos diseños.

## Patrones relacionados

- [Secuencia de mensajes](../secuencia-de-mensajes/): define los metadatos de secuencia de los que depende un resecuenciador.
- [Agregador](../agregador/): también correlaciona y retiene en un búfer, pero combina los mensajes en uno en lugar de liberarlos en orden.
- [Identificador de correlación](../identificador-de-correlación/): identifica la clave de ordenamiento o el grupo al que pertenece un mensaje.
- [Convoy secuencial](../convoy-secuencial/): conserva el orden por grupo en el broker, y a menudo elimina la necesidad de un resecuenciador.
- [Consumidores en competencia](../consumidores-en-competencia/): la fuente habitual del reordenamiento que repara un resecuenciador.
- [Divisor](../divisor/): estampa las posiciones por las que ordena un resecuenciador por lotes.
- [Contrapresión](../contrapresión/): lo que un búfer de resecuenciador lleno debe aplicar hacia atrás.
- [Receptor idempotente](../receptor-idempotente/): el descarte de duplicados que un resecuenciador hace como efecto secundario.

## Referencias y lecturas adicionales

- Gregor Hohpe y Bobby Woolf, *Enterprise Integration Patterns: Designing, Building, and Deploying Messaging Solutions*, Addison-Wesley, 2003. El patrón «Resequencer». <https://www.informit.com/store/enterprise-integration-patterns-designing-building-9780321200686>
- Gregor Hohpe y Bobby Woolf, «Resequencer», sitio web de Enterprise Integration Patterns. <https://www.enterpriseintegrationpatterns.com/patterns/messaging/Resequencer.html>
- Documentación de Apache Camel, «Resequence». <https://camel.apache.org/components/latest/eips/resequence-eip.html>
- Referencia de Spring Integration, «Resequencer». <https://docs.spring.io/spring-integration/reference/resequencer.html>
- Microsoft, «Sequential Convoy pattern», Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/patterns/sequential-convoy>
- Microsoft, «Message sessions», documentación de Azure Service Bus. <https://learn.microsoft.com/en-us/azure/service-bus-messaging/message-sessions>
- W. Eddy (editor), «Transmission Control Protocol (TCP)», RFC 9293, IETF, 2022. <https://www.rfc-editor.org/rfc/rfc9293>
- Martin Kleppmann, *Designing Data-Intensive Applications*, O'Reilly, 2017. El capítulo 9, «Consistency and Consensus», trata las garantías de orden y la difusión de orden total.
