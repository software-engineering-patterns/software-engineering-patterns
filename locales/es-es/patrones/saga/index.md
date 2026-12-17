---
title: Saga
slug: saga
category: distributed-systems
kind: pattern
summary: Ejecuta una transacción de negocio que abarca varios servicios como una secuencia de transacciones locales, deshaciendo los pasos completados con acciones compensatorias cuando falla un paso posterior.
aliases:
  - Transacción de larga duración
  - Transacción de larga vida
  - Saga
  - Long-running transaction
  - Long-lived transaction
tags:
  - distributed-systems
  - microservices
  - consistency
  - transactions
  - workflow
related:
  - transacción-compensatoria
  - confirmación-en-dos-fases
  - bandeja-de-salida-transaccional
  - orquestación
  - coreografía
  - gestor-de-procesos
  - receptor-idempotente
  - hoja-de-ruta
---
# Saga

## Resumen

Una saga divide una transacción de negocio en una secuencia de transacciones locales, cada una confirmada por un solo servicio contra su propia base de datos. Si un paso falla, la saga ejecuta transacciones compensatorias para los pasos que ya se confirmaron, en orden inverso, para que el sistema termine en un estado consistente sin retener nunca un candado entre servicios. Cambias la atomicidad instantánea de todo o nada de una transacción distribuida por [consistencia eventual](https://en.wikipedia.org/wiki/Eventual_consistency) y lógica explícita para deshacer.

## También conocido como

Transacción de larga duración (long-running transaction), transacción de larga vida (long-lived transaction, LLT). Hector Garcia-Molina y Kenneth Salem acuñaron «saga» en 1987 para las transacciones de larga vida dentro de una sola base de datos; la comunidad de microservicios tomó después el término para los flujos de trabajo que cruzan las fronteras entre servicios.

## Intención

Mantener los datos consistentes entre varios servicios, cada uno dueño de su propia base de datos, para una operación de negocio que debe completarse en su totalidad o deshacerse semánticamente, sin usar un candado distribuido ni un protocolo de confirmación global.

## Problema

Imagina una tienda en línea dividida en un servicio de pedidos, un servicio de inventario, un servicio de pagos y un servicio de envíos, cada uno con su propia base de datos (consulta [Base de datos por servicio](../base-de-datos-por-servicio/)). Hacer un pedido tiene que hacer cuatro cosas: crear el pedido, reservar existencias, cobrar a la tarjeta del cliente y reservar una paquetería. En un monolito con una base de datos relacional, envolverías las cuatro escrituras en una transacción [ACID](https://en.wikipedia.org/wiki/ACID) y dejarías que la base de datos revirtiera todo si fallaba la reserva de la paquetería.

Con cuatro bases de datos, no hay una sola transacción en la cual envolverlas. La respuesta de libro de texto es la [Confirmación en dos fases](../confirmación-en-dos-fases/) (2PC), pero aquí encaja mal. El proveedor de pagos es una API HTTP de terceros que nunca se unirá a tu coordinador de transacciones. Tu broker de mensajes y tu almacén de inventario NoSQL quizá no admitan el protocolo XA en absoluto. Y 2PC retiene candados en cada participante hasta que vota el más lento, así que un servicio lento bloquea las filas de existencias y de pagos para todos los demás.

Sin algo de disciplina, los fallos dejan un desorden. La tarjeta se cobra, la reserva de la paquetería falla, y ahora un cliente pagó por existencias que siguen reservadas y un pedido que nunca se enviará. Alguien tiene que notarlo, reembolsar el cargo y liberar las existencias. Una saga convierte a ese «alguien» en una parte diseñada y probada del sistema en lugar de un ticket de soporte.

## Contexto y fuerzas

- **Cada servicio es dueño de sus datos.** Ningún servicio puede escribir directamente en las tablas de otro, así que la atomicidad entre servicios tiene que construirse con mensajes o llamadas.
- **Los candados globales no escalan.** Retener candados entre servicios durante una llamada remota daña la disponibilidad y el rendimiento, y algunos participantes (APIs externas) no pueden retener candados en absoluto.
- **Algunos pasos no pueden revertirse.** Un correo enviado o una tarjeta cobrada quedan hechos. Lo mejor que puedes hacer es deshacerlos semánticamente: un correo de seguimiento, un reembolso.
- **Las operaciones de negocio a menudo tardan mucho.** Esperar una revisión antifraude, una aprobación humana o un almacén puede tardar minutos o días, mucho más de lo que cualquier transacción de base de datos debería permanecer abierta.
- **Los fallos ocurren a medio camino.** El proceso que ejecuta el flujo de trabajo puede caerse entre pasos, así que el progreso debe registrarse de forma durable y el flujo de trabajo debe reanudarse.
- **Los estados intermedios son visibles.** Sin aislamiento, otras solicitudes pueden ver un pedido que está «pendiente de pago» y deben comportarse de forma sensata.

## Solución

Modela la transacción de negocio como una lista ordenada de pasos. Cada paso es una transacción local en un servicio, y cada paso que podría necesitar deshacerse tiene una transacción compensatoria correspondiente que lo revierte semánticamente. Ejecuta los pasos uno por uno. Si cada paso tiene éxito, la saga está completa. Si el paso *n* falla, ejecuta las compensaciones de los pasos *n - 1* hasta el 1, y la saga termina en un estado consistente, aunque sin éxito.

La clasificación de los pasos de Chris Richardson es la herramienta más útil para diseñar una:

- **Las transacciones compensables** pueden deshacerse con una compensación: reservar existencias (compensación: liberarlas), crear un pedido en estado pendiente (compensación: marcarlo como rechazado).
- **La transacción pivote** es el punto de seguir o no seguir. Una vez que se confirma, la saga está comprometida a terminar. Autorizar el pago es un pivote típico.
- **Las transacciones reintentables** siguen al pivote y tienen garantía de tener éxito con el tiempo, con suficientes reintentos: confirmar el pedido, reservar el envío con una paquetería alternativa.

Ordena los pasos para que el trabajo arriesgado y fácil de deshacer vaya primero, el pivote quede a la mitad, y después de él solo vaya el trabajo que siempre puede reintentarse hasta tener éxito.

Hay dos formas de coordinar los pasos:

- **[Orquestación](../orquestación/):** un orquestador de la saga le dice a cada participante qué hacer y reacciona a su respuesta. El flujo vive en un solo lugar, lo que lo hace fácil de leer, probar y supervisar.
- **[Coreografía](../coreografía/):** no hay coordinador. Cada servicio escucha los eventos del paso anterior y publica los suyos. Esto mantiene desacoplados a los servicios, pero dispersa el flujo entre muchas bases de código.

Los participantes son:

- **Definición de la saga**: los pasos ordenados, sus compensaciones y su clasificación.
- **Coordinador de la saga** (el orquestador, o los manejadores de eventos en conjunto en la coreografía): impulsa los pasos y decide cuándo compensar.
- **Registro de la saga**: estado durable que registra qué pasos se confirmaron, para que un coordinador caído pueda reanudar.
- **Participantes**: los servicios que ejecutan las transacciones locales y las compensaciones, de forma idempotente.

## Estructura

```mermaid
sequenceDiagram
    participant O as Order saga orchestrator
    participant I as Inventory service
    participant P as Payment service
    participant S as Shipping service
    O->>I: reserveStock(orderId)
    I-->>O: reserved
    O->>P: authorizePayment(orderId) (pivot)
    P-->>O: declined
    Note over O: payment failed, compensate
    O->>I: releaseStock(orderId)
    I-->>O: released
    Note over O: saga ends as "compensated", order rejected
```

El orquestador persiste su progreso después de cada paso. Aquí el inventario confirma una reserva y luego el pago (el pivote) falla. El orquestador recorre hacia atrás los pasos confirmados y ejecuta sus compensaciones, así que las existencias vuelven al estante. Si el pago hubiera tenido éxito, la saga habría pasado el pivote y el paso de envío se reintentaría hasta tener éxito en lugar de disparar una reversión.

## Ejemplo

Este orquestador ejecuta los pasos en orden, persiste el progreso en un registro de la saga, compensa en orden inverso ante un fallo antes del pivote y reintenta los pasos posteriores al pivote en lugar de compensar. El ID de la saga sirve también como [Clave de idempotencia](../clave-de-idempotencia/) para cada llamada a un participante, así que los reintentos y las reproducciones después de una caída son seguros.

```typescript
type StepKind = "compensatable" | "pivot" | "retriable";
type SagaStatus = "running" | "compensating" | "completed" | "compensated" | "stuck";

interface SagaStep<C> {
  name: string;
  kind: StepKind;
  execute(ctx: C): Promise<void>;
  compensate?(ctx: C): Promise<void>; // required for compensatable steps
}

interface SagaRecord {
  sagaId: string;
  sagaType: string;
  status: SagaStatus;
  completedSteps: string[];
  failure?: string;
  updatedAt: Date;
}

interface SagaLog {
  save(record: SagaRecord): Promise<void>;
}

const sleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

async function withRetries(action: () => Promise<void>, attempts: number): Promise<void> {
  for (let attempt = 1; ; attempt++) {
    try {
      return await action();
    } catch (error) {
      if (attempt >= attempts) throw error;
      await sleep(Math.min(30_000, 200 * 2 ** attempt) * Math.random());
    }
  }
}

export class SagaOrchestrator<C extends { sagaId: string }> {
  constructor(
    private readonly sagaType: string,
    private readonly steps: readonly SagaStep<C>[],
    private readonly log: SagaLog,
  ) {
    for (const step of steps) {
      if (step.kind === "compensatable" && !step.compensate) {
        throw new Error(`Step "${step.name}" is compensatable but has no compensation`);
      }
    }
  }

  async run(ctx: C): Promise<SagaRecord> {
    const record: SagaRecord = {
      sagaId: ctx.sagaId,
      sagaType: this.sagaType,
      status: "running",
      completedSteps: [],
      updatedAt: new Date(),
    };
    await this.persist(record);

    let pastPivot = false;
    for (const step of this.steps) {
      try {
        // After the pivot there is no going back: retry hard instead of compensating.
        await withRetries(() => step.execute(ctx), pastPivot ? 10 : 1);
      } catch (error) {
        record.failure = `${step.name}: ${String(error)}`;
        if (pastPivot) {
          record.status = "stuck"; // needs an operator; never silently compensate past the pivot
          await this.persist(record);
          return record;
        }
        return this.compensate(ctx, record);
      }
      record.completedSteps.push(step.name);
      if (step.kind === "pivot") pastPivot = true;
      await this.persist(record);
    }

    record.status = "completed";
    await this.persist(record);
    return record;
  }

  private async compensate(ctx: C, record: SagaRecord): Promise<SagaRecord> {
    record.status = "compensating";
    await this.persist(record);
    for (const name of [...record.completedSteps].reverse()) {
      const step = this.steps.find((s) => s.name === name);
      if (!step?.compensate) continue;
      // Compensations must eventually succeed, so they get generous retries.
      await withRetries(() => step.compensate!(ctx), 20);
    }
    record.status = "compensated";
    await this.persist(record);
    return record;
  }

  private persist(record: SagaRecord): Promise<void> {
    record.updatedAt = new Date();
    return this.log.save({ ...record, completedSteps: [...record.completedSteps] });
  }
}
```

Esta es la saga de colocación de pedidos. Crear el pedido en estado pendiente y reservar existencias son compensables, autorizar el pago es el pivote, y confirmar el pedido y reservar el envío son reintentables.

```typescript
interface PlaceOrderContext {
  sagaId: string;
  orderId: string;
  customerId: string;
  lines: { sku: string; quantity: number }[];
  totalCents: number;
}

declare const orders: {
  createPending(orderId: string, customerId: string): Promise<void>;
  reject(orderId: string, reason: string): Promise<void>;
  confirm(orderId: string): Promise<void>;
};
declare const inventory: {
  reserve(key: string, lines: PlaceOrderContext["lines"]): Promise<void>;
  release(key: string): Promise<void>;
};
declare const payments: {
  authorize(key: string, customerId: string, amountCents: number): Promise<void>;
};
declare const shipping: { book(key: string, orderId: string): Promise<void> };
declare const sagaLog: SagaLog;

const placeOrder = new SagaOrchestrator<PlaceOrderContext>(
  "place-order",
  [
    {
      name: "create-order",
      kind: "compensatable",
      execute: (c) => orders.createPending(c.orderId, c.customerId),
      compensate: (c) => orders.reject(c.orderId, "saga compensated"),
    },
    {
      name: "reserve-stock",
      kind: "compensatable",
      execute: (c) => inventory.reserve(c.sagaId, c.lines),
      compensate: (c) => inventory.release(c.sagaId),
    },
    {
      name: "authorize-payment",
      kind: "pivot",
      execute: (c) => payments.authorize(c.sagaId, c.customerId, c.totalCents),
    },
    { name: "confirm-order", kind: "retriable", execute: (c) => orders.confirm(c.orderId) },
    { name: "book-shipping", kind: "retriable", execute: (c) => shipping.book(c.sagaId, c.orderId) },
  ],
  sagaLog,
);

const result = await placeOrder.run({
  sagaId: crypto.randomUUID(),
  orderId: "ord-10482",
  customerId: "cus-311",
  lines: [{ sku: "KB-TKL-RED", quantity: 1 }],
  totalCents: 12_900,
});
console.log(`Saga ${result.sagaId} finished as ${result.status}`);
```

Tres detalles cargan con la mayor parte del peso. El pedido se crea primero como «pendiente», así que los clientes y otros servicios ven un estado intermedio honesto en lugar de un pedido confirmado que podría desaparecer. Cada participante recibe el ID de la saga como clave de idempotencia, lo que hace inofensivas las llamadas repetidas. Y la saga nunca compensa después del pivote: un fallo de la reserva ahí se reintenta, y si se agotan los reintentos, la saga se estaciona como «atascada» para una persona en lugar de reembolsarle a un cliente cuyo pago sí pasó.

En producción no ejecutarías esto solo en memoria. Se llamaría a los participantes mediante mensajes escritos con una [Bandeja de salida transaccional](../bandeja-de-salida-transaccional/), y un proceso de recuperación recargaría los registros que quedaron en «running» o «compensating» después de una caída y los continuaría desde `completedSteps`.

## Cuándo usarlo

- Una operación de negocio debe actualizar datos de los que son dueños dos o más servicios, y cada servicio tiene su propia base de datos.
- Uno o más participantes no pueden formar parte de una transacción distribuida: APIs de terceros, brokers de mensajes o almacenes NoSQL sin soporte para XA.
- La operación puede tardar de segundos a días (aprobaciones, revisiones antifraude, preparación de pedidos en almacén), así que retener candados durante toda su duración es imposible.
- Cada paso que podría necesitar deshacerse tiene una reversión significativa a nivel de negocio: liberar, cancelar, reembolsar, acreditar.
- Puedes tolerar, y diseñar la experiencia de usuario en torno a, estados intermedios como «pendiente» o «en proceso».

## Cuándo no usarlo

- Todos los datos viven en una base de datos. Usa una transacción ACID local; es más simple y más fuerte.
- Necesitas aislamiento estricto, como un libro mayor bancario donde ningún lector puede ver nunca una transferencia aplicada a medias. Una saga no puede darte eso.
- Un paso no tiene una compensación sensata y no puede colocarse después de un pivote. Rediseña el flujo, o mantén ese trabajo dentro de un servicio.
- Los «servicios» en realidad son una sola unidad desplegable dividida por razones organizacionales. Fusionar los datos puede ser más barato que construir sagas entre ellos.
- La operación es una sola llamada a un servicio que reintenta internamente. Un [Reintento](../reintento/) con una clave de idempotencia basta.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Sin candados distribuidos, así que los servicios siguen disponibles e independientes | Sin aislamiento: otras transacciones ven los estados intermedios |
| Funciona con participantes que no pueden unirse a 2PC, como las APIs externas | Cada paso compensable necesita una compensación escrita a mano y probada |
| Admite procesos de negocio de larga duración, de minutos o días | La compensación es semántica, no exacta: un reembolso no es un cargo que nunca se hizo |
| El progreso es explícito y observable en el registro de la saga | Más piezas móviles: un coordinador o una cadena de eventos, un registro, procesos de recuperación |
| La gestión de fallos se vuelve una parte diseñada del dominio | Depurar una saga coreografiada significa correlacionar eventos entre servicios |

La tensión central está entre la autonomía y el aislamiento. Las sagas le compran a cada servicio la libertad de confirmar de forma local y seguir adelante, y la pagan con la «I» de ACID. Entre el primer paso y el último, el mundo puede ver un pedido reservado pero no pagado, y una saga concurrente puede actuar con base en ese estado. Trata esto como un problema de diseño, no como un error. Usa contramedidas como los candados semánticos (una bandera de «pendiente» que otras operaciones respetan), las actualizaciones conmutativas, volver a leer los valores antes del pivote y ordenar los pasos para que el trabajo más arriesgado ocurra antes de que se confirme cualquier cosa visible.

## Notas de implementación

- **Haz idempotentes cada paso y cada compensación.** Los mensajes se entregan al menos una vez y el coordinador puede reproducir un paso después de una caída. Los participantes deberían deduplicar, por ejemplo, con una [Bandeja de entrada transaccional](../bandeja-de-entrada-transaccional/) o un [Receptor idempotente](../receptor-idempotente/).
- **Las compensaciones no deben fallar de forma permanente.** Reinténtalas con retroceso, alerta cuando sigan fallando y dales a las personas operadoras una forma de terminarlas a mano.
- **Gestiona la condición de carrera de «compensar antes de ejecutar».** Con mensajería asíncrona, una solicitud de cancelación puede llegar antes que la solicitud original de reserva. Los participantes deberían registrar una lápida para que la reserva tardía se vuelva una operación nula.
- **Publica de forma fiable.** Un paso que actualiza su base de datos y luego envía un mensaje no debe perder el mensaje si se cae entre medio. Combina las sagas con la [Bandeja de salida transaccional](../bandeja-de-salida-transaccional/).
- **Correlaciona todo.** Pon el ID de la saga en cada mensaje y en cada línea de log (consulta [Identificador de correlación](../identificador-de-correlación/)); es la única forma de seguir una saga entre servicios.
- **Elige el estilo según la complejidad.** La coreografía está bien para tres o cuatro pasos de los que es dueño un equipo. Más allá de eso, un orquestador mantiene el flujo comprensible. Una saga orquestada es un uso específico del patrón [Gestor de procesos](../gestor-de-procesos/) de la integración empresarial.
- **Distínguela de sus vecinos.** La [Transacción compensatoria](../transacción-compensatoria/) describe cómo deshacer una pieza de trabajo; una saga es la secuencia completa que decide cuándo invocar esas deshechas. Una [Hoja de ruta](../hoja-de-ruta/) pasa una lista de pasos junto con el mensaje, lo que encaja con flujos lineales sin estado central, pero hace más difícil la compensación.
- **Prueba el fallo en cada paso.** Parametriza una prueba que haga fallar el paso 1, luego el paso 2, y así sucesivamente, y comprueba el estado final de cada participante.

## Usos conocidos

- Temporal y Cadence son motores de flujos de trabajo que se usan con frecuencia para implementar sagas orquestadas, con la ejecución durable en lugar del registro de la saga.
- La documentación de AWS Step Functions describe cómo implementar sagas con máquinas de estados y ramas de captura y compensación.
- El framework Eventuate Tram Sagas, de Chris Richardson, implementa sagas orquestadas para Java y Spring.
- NServiceBus y MassTransit ofrecen soporte para sagas (MassTransit llama a sus orquestadores «state machine sagas»).
- Axon Framework proporciona soporte para sagas en aplicaciones Java dirigidas por eventos.

## Patrones relacionados

- [Transacción compensatoria](../transacción-compensatoria/): la acción para deshacer un solo paso; las sagas componen muchas de ellas.
- [Confirmación en dos fases](../confirmación-en-dos-fases/): la alternativa atómica y con candados que las sagas reemplazan cuando los participantes son autónomos.
- [Bandeja de salida transaccional](../bandeja-de-salida-transaccional/): permite que cada paso de la saga confirme su estado y su mensaje saliente de forma atómica.
- [Bandeja de entrada transaccional](../bandeja-de-entrada-transaccional/): hace que los participantes estén a salvo de los comandos de la saga que se vuelven a entregar.
- [Orquestación](../orquestación/): estilo de coordinación central para las sagas.
- [Coreografía](../coreografía/): estilo de coordinación dirigido por eventos para las sagas.
- [Gestor de procesos](../gestor-de-procesos/): el patrón de mensajería sobre el que se construye una saga orquestada.
- [Hoja de ruta](../hoja-de-ruta/): una forma más ligera de secuenciar pasos, con una gestión de fallos más débil.

## Referencias y lecturas adicionales

- Hector Garcia-Molina y Kenneth Salem, «Sagas», *Proceedings of the 1987 ACM SIGMOD International Conference on Management of Data*, 1987. El artículo original. <https://doi.org/10.1145/38713.38742>
- Chris Richardson, *Microservices Patterns*, Manning, 2018, capítulo 4, «Managing transactions with sagas». <https://www.manning.com/books/microservices-patterns>
- Chris Richardson, «Pattern: Saga», microservices.io. <https://microservices.io/patterns/data/saga.html>
- Microsoft, «Saga design pattern», Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/patterns/saga>
- Microsoft, «Compensating Transaction pattern», Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/patterns/compensating-transaction>
- Gregor Hohpe y Bobby Woolf, *Enterprise Integration Patterns*, Addison-Wesley, 2003, «Process Manager». <https://www.enterpriseintegrationpatterns.com/patterns/messaging/ProcessManager.html>
- Pat Helland, «Life beyond Distributed Transactions: an Apostate's Opinion», Conference on Innovative Data Systems Research (CIDR), 2007.
- Martin Kleppmann, *Designing Data-Intensive Applications*, O'Reilly, 2017, capítulo 9, «Consistency and Consensus».
- Wikipedia, «Long-running transaction». <https://en.wikipedia.org/wiki/Long-running_transaction>
- Wikipedia, «Compensating transaction». <https://en.wikipedia.org/wiki/Compensating_transaction>
