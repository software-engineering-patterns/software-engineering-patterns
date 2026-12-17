---
title: Cola de prioridad
slug: cola-de-prioridad
category: cloud
kind: pattern
summary: Procesa los mensajes urgentes antes que los rutinarios dándoles una prioridad a las solicitudes y dejando que los consumidores tomen primero el trabajo de mayor prioridad.
aliases:
  - Cola priorizada
  - Carriles de prioridad
  - Priority Queue
  - Prioritized Queue
  - Priority Lanes
tags:
  - messaging
  - scheduling
  - quality-of-service
  - scalability
related:
  - nivelación-de-carga-basada-en-colas
  - consumidores-en-competencia
  - estrangulamiento
  - descarte-de-carga
  - enrutador-basado-en-contenido
  - escalado-automático
  - convoy-secuencial
---
# Cola de prioridad

## Resumen

Una cola de prioridad permite que el trabajo importante se salte la fila. Cada solicitud lleva una prioridad, y los consumidores toman las solicitudes de mayor prioridad antes que las de menor prioridad, ya sea de una sola cola que el broker mantiene ordenada o de colas separadas por nivel de prioridad. El resultado es que una ráfaga de trabajo rutinario no puede retrasar las solicitudes que más importan.

## También conocido como

Cola priorizada (prioritized queue). En los diseños de varias colas, a las colas separadas a menudo se les llama carriles (priority lanes) o niveles de prioridad.

## Intención

Darles a distintas clases de trabajo asíncrono distintos niveles de servicio, para que las solicitudes de alta prioridad se procesen rápido incluso cuando el sistema está ocupado con trabajo de menor prioridad.

## Problema

Una empresa de logística opera un servicio en segundo plano que genera etiquetas de envío. Las solicitudes llegan a una cola desde tres fuentes: el flujo de checkout, donde un cliente está esperando una confirmación; el almacén, que reimprime las etiquetas dañadas de paquetes que ya están en la banda transportadora; y un proceso por lotes nocturno que pregenera etiquetas para 200 000 pedidos de suscripción programados.

Cada noche a la 1 a.m., el proceso por lotes deja caer 200 000 mensajes en la cola. Los workers los procesan a unos 500 por minuto, así que el rezago tarda más de seis horas en despejarse. A las 2 a.m., una persona trabajadora del almacén escanea una etiqueta rota y pide una reimpresión. Esa solicitud queda detrás de unos 170 000 mensajes del lote, y el paquete pierde el camión. Un cliente que hace checkout a las 3 a.m. espera horas una confirmación que normalmente tarda segundos.

Una cola simple es [primero en entrar, primero en salir (FIFO)](https://en.wikipedia.org/wiki/FIFO_(computing_and_electronics)): trata cada mensaje como igual de urgente. Agregar workers ayuda, pero necesitarías capacidad suficiente para despejar la peor ráfaga al instante, y esa capacidad estaría ociosa la mayor parte del día. Lo que de verdad quieres es que la reimpresión y el checkout se adelanten al lote.

## Contexto y fuerzas

- **No todo el trabajo es igual de urgente.** Algunas solicitudes tienen a una persona esperando, un contrato con un plazo o dinero de por medio; otras pueden esperar horas.
- **La capacidad es finita y costosa.** Aprovisionar para la peor ráfaga a máxima velocidad para cada clase de trabajo es un desperdicio.
- **Las ráfagas son desiguales.** El trabajo de baja prioridad a menudo llega en lotes grandes que inundarían una cola FIFO compartida.
- **La inanición es un riesgo real.** Si el trabajo de alta prioridad nunca se detiene, el trabajo de baja prioridad puede no ejecutarse nunca.
- **Los brokers difieren.** Algunos brokers de mensajes ordenan por prioridad de forma nativa; muchas colas en la nube no, y solo ofrecen FIFO u orden de mejor esfuerzo.
- **La prioridad debe ser fiable.** Si cualquier productor puede marcar todo como urgente, la prioridad deja de significar algo.

## Solución

Adjunta una prioridad a cada mensaje y haz que los consumidores favorezcan las prioridades más altas. Hay dos implementaciones comunes.

**Una sola cola con ordenamiento por prioridad.** El broker mantiene los mensajes ordenados por prioridad, así que un consumidor siempre recibe el mensaje disponible más urgente. Internamente, esta es la estructura de datos clásica de [cola de prioridad](https://en.wikipedia.org/wiki/Priority_queue), normalmente un heap. Es simple para los productores y los consumidores, pero requiere soporte del broker, y la mayoría de los brokers solo aproximan el orden estricto bajo concurrencia.

**Varias colas, una por prioridad.** Los productores enrutan cada mensaje a la cola de su prioridad. Luego los consumidores:

- se ejecutan como **pools separados por cola**, dimensionados para que el pool de alta prioridad tenga más capacidad relativa a su carga esperada; o
- se ejecutan como **un solo pool compartido** que revisa primero la cola de alta prioridad y pasa a las de menor prioridad solo cuando las superiores están vacías, o que lee las colas en una proporción ponderada.

Los pools separados dan un aislamiento fuerte y son fáciles de escalar de forma independiente. Un pool compartido usa la capacidad con más eficiencia, pero necesita una política de selección justa para no dejar sin servicio a los niveles inferiores.

Los participantes son:

- **Productor**: crea la solicitud y le asigna su prioridad según reglas de negocio, no según la preferencia de quien llama.
- **Enrutador**: coloca el mensaje en la cola correcta, o fija el atributo de prioridad por el que ordena el broker. A menudo es un [Enrutador basado en contenido](../enrutador-basado-en-contenido/).
- **Colas**: una cola ordenada, o una cola por nivel de prioridad.
- **Consumidores**: toman el trabajo según una política de selección: prioridad estricta, ponderada o estricta con envejecimiento.
- **Dueño de la política**: la persona o la configuración que decide qué significa cada prioridad, a menudo expresado como una latencia objetivo por nivel.

Para evitar la [inanición](https://en.wikipedia.org/wiki/Starvation_(computer_science)), la mayoría de los diseños de producción usan una de dos salvaguardas: el [envejecimiento](https://en.wikipedia.org/wiki/Aging_(scheduling)), donde el trabajo que espera gana prioridad gradualmente, o la selección ponderada, donde a cada nivel se le garantiza alguna parte de la atención de los consumidores.

## Estructura

```mermaid
flowchart LR
    Checkout[Checkout] --> Router
    Warehouse[Warehouse reprints] --> Router
    Batch[Nightly batch] --> Router
    Router{Assign priority} -->|high| QH[[High queue]]
    Router -->|normal| QN[[Normal queue]]
    Router -->|low| QL[[Low queue]]
    QH --> Pool[Shared worker pool]
    QN --> Pool
    QL --> Pool
    QH --> Dedicated[Dedicated high-priority workers]
```

Los productores nunca eligen una cola directamente; describen la solicitud y el enrutador asigna una prioridad a partir de reglas de negocio. El pool de workers compartido sondea las colas según su política de selección, así que vacía primero la cola alta mientras todavía le da a la cola baja una porción garantizada. Un pequeño pool dedicado a la cola alta mantiene un piso de latencia para el trabajo urgente incluso cuando el pool compartido está ocupado con un trabajo largo de baja prioridad. La profundidad de cada cola y la edad de su mensaje más antiguo son señales separadas para el [Escalado automático](../escalado-automático/).

## Ejemplo

Este worker en TypeScript lee de tres colas usando selección ponderada con una anulación estricta: si la cola alta ha esperado más que su objetivo, el worker la atiende a continuación sin importar los pesos. El cliente de la cola es una interfaz delgada, así que la misma lógica funciona con cualquier broker que ofrezca operaciones de recibir, completar y abandonar.

```typescript
type Priority = "high" | "normal" | "low";

interface QueueMessage<T> {
  id: string;
  body: T;
  enqueuedAt: number; // epoch ms
}

interface QueueClient<T> {
  receive(): Promise<QueueMessage<T> | undefined>; // undefined when empty
  peekOldestEnqueuedAt(): Promise<number | undefined>;
  complete(message: QueueMessage<T>): Promise<void>;
  abandon(message: QueueMessage<T>): Promise<void>; // makes it visible again for retry
}

interface TierConfig<T> {
  priority: Priority;
  queue: QueueClient<T>;
  weight: number;      // share of attention when every tier has work
  maxWaitMs: number;   // latency target; exceeding it forces this tier next
}

export class PriorityWorker<T> {
  private credits = new Map<Priority, number>();

  constructor(
    private readonly tiers: TierConfig<T>[], // ordered from highest to lowest priority
    private readonly handle: (body: T, priority: Priority) => Promise<void>,
    private readonly now: () => number = Date.now,
  ) {
    for (const t of tiers) this.credits.set(t.priority, 0);
  }

  async runOnce(): Promise<boolean> {
    const order = await this.selectionOrder();
    for (const tier of order) {
      const message = await tier.queue.receive();
      if (!message) {
        this.credits.set(tier.priority, 0); // an empty tier forfeits its share this round
        continue;
      }
      this.credits.set(tier.priority, (this.credits.get(tier.priority) ?? 0) - 1);
      try {
        await this.handle(message.body, tier.priority);
        await tier.queue.complete(message);
      } catch (error) {
        await tier.queue.abandon(message);
        console.error(`failed ${tier.priority} message ${message.id}`, error);
      }
      return true;
    }
    return false; // nothing to do anywhere
  }

  private async selectionOrder(): Promise<TierConfig<T>[]> {
    // 1. Any tier past its latency target goes first, highest priority first.
    const now = this.now();
    const overdue: TierConfig<T>[] = [];
    for (const tier of this.tiers) {
      const oldest = await tier.queue.peekOldestEnqueuedAt();
      if (oldest !== undefined && now - oldest > tier.maxWaitMs) overdue.push(tier);
    }

    // 2. Otherwise, weighted round robin: refill credits when all are spent.
    if ([...this.credits.values()].every((c) => c <= 0)) {
      for (const t of this.tiers) this.credits.set(t.priority, t.weight);
    }
    const byCredit = [...this.tiers].sort(
      (a, b) => (this.credits.get(b.priority) ?? 0) - (this.credits.get(a.priority) ?? 0),
    );
    return [...overdue, ...byCredit.filter((t) => !overdue.includes(t))];
  }
}
```

Los productores no eligen un nivel por sí mismos. Una pequeña función de enrutamiento codifica las reglas de negocio en un solo lugar:

```typescript
interface LabelRequest {
  orderId: string;
  source: "checkout" | "warehouse-reprint" | "subscription-batch";
  carrier: string;
}

function priorityFor(request: LabelRequest): Priority {
  switch (request.source) {
    case "warehouse-reprint": return "high";   // parcel is physically waiting
    case "checkout": return "normal";          // customer is waiting, seconds matter
    case "subscription-batch": return "low";   // due tomorrow
  }
}

declare const queues: Record<Priority, QueueClient<LabelRequest> & { send(body: LabelRequest): Promise<void> }>;
declare function generateLabel(request: LabelRequest): Promise<void>;

export async function requestLabel(request: LabelRequest): Promise<void> {
  await queues[priorityFor(request)].send(request);
}

const worker = new PriorityWorker<LabelRequest>(
  [
    { priority: "high", queue: queues.high, weight: 6, maxWaitMs: 30_000 },
    { priority: "normal", queue: queues.normal, weight: 3, maxWaitMs: 60_000 },
    { priority: "low", queue: queues.low, weight: 1, maxWaitMs: 8 * 60 * 60_000 },
  ],
  (request) => generateLabel(request),
);

export async function runWorker(signal: AbortSignal): Promise<void> {
  while (!signal.aborted) {
    const didWork = await worker.runOnce();
    if (!didWork) await new Promise((resolve) => setTimeout(resolve, 500));
  }
}
```

Con pesos de 6, 3 y 1, un worker que ve las tres colas ocupadas pasa aproximadamente 60, 30 y 10 por ciento de su tiempo en cada una, así que el lote sigue avanzando durante la noche. El `maxWaitMs` por nivel agrega una garantía dura: si las reimpresiones empiezan a acumularse más allá de 30 segundos, van primero sin importar lo que digan los pesos. Nota que el objetivo de ocho horas del nivel bajo todavía asegura que nunca se quede sin servicio indefinidamente.

## Cuándo usarlo

- Distintas solicitudes tienen urgencias realmente distintas, y puedes expresarlas como una regla de negocio (cliente esperando, plazo contractual, nivel de pago, emergencia operativa).
- Grandes ráfagas de trabajo poco urgente comparten infraestructura con trabajo sensible a la latencia.
- Ofreces niveles de servicio con compromisos de tiempo de respuesta distintos y quieres que una sola plataforma los atienda a todos.
- Aprovisionar suficiente capacidad para atender cada solicitud a máxima velocidad durante los picos es demasiado caro.

## Cuándo no usarlo

- Todo el trabajo tiene la misma urgencia. Una cola FIFO simple con [Consumidores en competencia](../consumidores-en-competencia/) es más simple y más justa.
- Los mensajes de la misma entidad deben procesarse en orden. Las prioridades reordenan los mensajes por diseño; usa el [Convoy secuencial](../convoy-secuencial/) y mantén los mensajes relacionados en una sola prioridad.
- El problema real es que la demanda total supera la capacidad total. Las prioridades solo deciden quién espera; todavía necesitas [Escalado automático](../escalado-automático/), [Estrangulamiento](../estrangulamiento/) o [Descarte de carga](../descarte-de-carga/).
- La prioridad la eligen quienes llaman sin ser de confianza y sin límites. Todos marcarán sus solicitudes como urgentes.
- El trabajo es síncrono y quien llama está esperando en la conexión. La admisión de solicitudes y la [Limitación de tasa](../limitación-de-tasa/) son mejores herramientas ahí que una cola.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| El trabajo urgente cumple su latencia objetivo durante las ráfagas | El trabajo de baja prioridad puede quedarse sin servicio sin envejecimiento o pesos |
| La capacidad puede dimensionarse para la carga urgente en lugar de para el pico total | Más colas, más consumidores y más configuración que operar |
| Permite niveles de servicio escalonados sobre infraestructura compartida | Rompe el orden global; los mensajes relacionados pueden procesarse fuera de orden |
| Hace explícitas y auditables las prioridades del negocio | Las prioridades nativas de los brokers a menudo son aproximadas bajo concurrencia |
| Las colas separadas dan métricas y señales de escalamiento independientes | La inflación de prioridades erosiona el esquema a menos que se gobierne a los productores |

La tensión central está entre la capacidad de respuesta para el trabajo urgente y la justicia para todo lo demás. La prioridad estricta da la mejor latencia al nivel superior pero puede dejar sin servicio al nivel inferior para siempre durante un aumento sostenido. Las políticas ponderadas o de envejecimiento protegen al nivel inferior pero permiten que algo de trabajo de baja prioridad se ejecute mientras el trabajo urgente espera. Resuélvelo fijando una latencia objetivo para cada nivel, incluido el más bajo, eligiendo pesos que cumplan todos los objetivos con la carga esperada y supervisando la edad del mensaje más antiguo en cada cola, no solo la profundidad de la cola.

## Notas de implementación

- **Mantén pequeño el número de niveles.** Dos o tres niveles son fáciles de razonar. Diez niveles dan una falsa sensación de precisión y dificultan la planificación de capacidad.
- **Asigna la prioridad del lado de confianza.** Deriva la prioridad del origen de la solicitud, el nivel del cliente o el plazo en un enrutador que controles, y valida cualquier prioridad que mande quien llama.
- **Cuidado con los trabajos largos de baja prioridad.** Un worker compartido que acaba de empezar un trabajo de baja prioridad de 20 minutos no puede interrumpirlo. Mantén cortos los trabajos, divide los grandes o reserva workers dedicados para el nivel alto.
- **Conoce tu broker.** RabbitMQ admite prioridades por cola cuando la cola se declara con una prioridad máxima. JMS define niveles de prioridad de mensajes del 0 al 9, que los brokers respetan como mejor esfuerzo. Las colas de Amazon SQS y de Azure Service Bus no tienen prioridad de mensajes, así que el enfoque de varias colas (o tópicos de Service Bus con suscripciones filtradas por prioridad) es la respuesta habitual.
- **Los reintentos conservan su prioridad.** Un mensaje de alta prioridad fallido que vuelve a la cola baja perderá su objetivo. Los mensajes enviados a mensajes muertos también necesitan un camino consciente de la prioridad (consulta [Canal de mensajes muertos](../canal-de-mensajes-muertos/)).
- **Escala los niveles de forma independiente.** Usa la profundidad y la edad de los mensajes por cola como entradas del escalado automático; el nivel alto normalmente necesita escalar antes.
- **Prueba con una ráfaga sintética.** Carga la cola baja con un lote grande, mete mensajes de alta prioridad a cuentagotas y verifica que la latencia de alta prioridad se mantenga dentro del objetivo mientras el lote todavía termina.

## Usos conocidos

- Las colas de prioridad de RabbitMQ, habilitadas mediante el argumento de cola `x-max-priority`.
- La API de Java Message Service (JMS), cuyos mensajes llevan una prioridad del 0 al 9 que brokers como Apache ActiveMQ usan para ordenar.
- Sidekiq, el procesador de trabajos de Ruby, que admite listas de colas con orden estricto y ponderadas.
- Los planificadores de procesos de los sistemas operativos, que han usado clases de prioridad y envejecimiento durante décadas; el patrón en la nube aplica las mismas ideas al procesamiento de mensajes.

## Patrones relacionados

- [Nivelación de carga basada en colas](../nivelación-de-carga-basada-en-colas/): suaviza las ráfagas con un búfer; la cola de prioridad agrega una opinión sobre qué trabajo en el búfer va primero.
- [Consumidores en competencia](../consumidores-en-competencia/): escala el consumo de una cola; cada nivel de prioridad normalmente lo atienden consumidores en competencia.
- [Estrangulamiento](../estrangulamiento/): limita cuánto trabajo puede enviar un tenant o quien llama; las prioridades deciden el orden de lo que se aceptó.
- [Descarte de carga](../descarte-de-carga/): descarta trabajo cuando hay sobrecarga, normalmente empezando por la prioridad más baja.
- [Enrutador basado en contenido](../enrutador-basado-en-contenido/): enruta cada mensaje a la cola de su prioridad.
- [Escalado automático](../escalado-automático/): agrega consumidores cuando un nivel se atrasa respecto a su latencia objetivo.
- [Convoy secuencial](../convoy-secuencial/): preserva el orden dentro de un grupo; entra en conflicto con el reordenamiento por prioridad a menos que un grupo se quede en un solo nivel.

## Referencias y lecturas adicionales

- Microsoft, «Priority Queue pattern», Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/patterns/priority-queue>
- Microsoft, «Queue-Based Load Leveling pattern», Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/patterns/queue-based-load-leveling>
- Gregor Hohpe y Bobby Woolf, *Enterprise Integration Patterns: Designing, Building, and Deploying Messaging Solutions*, Addison-Wesley, 2003. <https://www.enterpriseintegrationpatterns.com/>
- Thomas H. Cormen, Charles E. Leiserson, Ronald L. Rivest y Clifford Stein, *Introduction to Algorithms*, 4.ª edición, MIT Press, 2022. El capítulo 6 trata los heaps y las colas de prioridad.
- David Yanacek, «Avoiding insurmountable queue backlogs», Amazon Builders' Library. <https://aws.amazon.com/builders-library/avoiding-insurmountable-queue-backlogs/>
- Documentación de RabbitMQ, «Priority Support in Queues». <https://www.rabbitmq.com/docs/priority>
- Wikipedia, «Priority queue». <https://en.wikipedia.org/wiki/Priority_queue>
- Wikipedia, «Aging (scheduling)». <https://en.wikipedia.org/wiki/Aging_(scheduling)>
