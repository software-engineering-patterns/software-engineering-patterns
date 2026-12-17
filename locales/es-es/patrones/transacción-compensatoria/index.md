---
title: Transacción compensatoria
slug: transacción-compensatoria
category: resilience
kind: pattern
summary: Deshaz los efectos de los pasos que ya se confirmaron ejecutando operaciones nuevas que los revierten semánticamente, cuando una operación de varios pasos no puede revertirse de forma atómica.
aliases:
  - Compensación
  - Acción compensatoria
  - Compensating Transaction
  - Compensation
  - Compensating Action
tags:
  - distributed-systems
  - transactions
  - consistency
  - microservices
related:
  - saga
  - confirmación-en-dos-fases
  - clave-de-idempotencia
  - reintento
  - bandeja-de-salida-transaccional
  - orquestación
  - coreografía
  - gestor-de-procesos
---
# Transacción compensatoria

## Resumen

Una transacción compensatoria revierte el efecto de negocio de un trabajo que ya se confirmó. Cuando una operación de varios pasos abarca servicios o almacenes de datos que no pueden compartir una sola transacción atómica, y un paso posterior falla, no puedes revertir los pasos anteriores. En su lugar, ejecutas operaciones nuevas que los deshacen en términos de negocio: reembolsar el cargo, liberar la reserva, cancelar el envío. El sistema termina consistente, aunque no como si nada hubiera pasado.

## También conocido como

Compensación (compensation), acción compensatoria (compensating action), deshacer semántico.

## Intención

Restaurar un sistema a un estado consistente después de que falla una operación parcialmente completada y eventualmente consistente, registrando cada paso completado y ejecutando una acción de reversión definida para cada uno.

## Problema

Una tienda en línea levanta un pedido en tres pasos, cada uno a cargo de un servicio distinto con su propia base de datos: reservar existencias en inventario, cobrar a la tarjeta mediante pagos y reservar un mensajero mediante envíos. Cada paso se confirma de forma local en cuanto tiene éxito.

Una tarde, el pago tiene éxito y las existencias quedan reservadas, pero el servicio de envíos rechaza la reserva porque la dirección de entrega está fuera del área de todos los mensajeros. El pedido no puede servirse. Sin embargo, a la tarjeta del cliente ya se le cobraron 84,00 $, y tres unidades de existencias están retenidas para un pedido que nunca se enviará.

Una reversión de la base de datos no está disponible. En algunos casos el cargo se confirmó en un sistema distinto hace una hora, y ya aparece en la app bancaria del cliente. La transacción de inventario se cerró hace mucho. Una [confirmación en dos fases](https://en.wikipedia.org/wiki/Two-phase_commit_protocol) entre tres servicios y un proveedor de pagos externo no es realista: el proveedor no la admite, y retener candados entre servicios durante segundos o minutos paralizaría el rendimiento.

Lo que la tienda necesita es una forma de decir, para cada paso que sí ocurrió, cuál es la acción de negocio opuesta, y una forma fiable de ejecutar esas acciones aunque el proceso se caiga a la mitad de la limpieza.

## Contexto y fuerzas

- **No hay transacción global.** Los servicios son dueños de sus datos, y los sistemas externos no se unen a tus transacciones. Las garantías [ACID](https://en.wikipedia.org/wiki/ACID) terminan en la frontera de cada servicio.
- **Los efectos son visibles de inmediato.** Otras personas usuarias y otros sistemas pueden haber visto el estado intermedio o haber actuado sobre él: el recuento de existencias bajó, el cargo se envió por correo.
- **Deshacer no siempre es exacto.** Algunas acciones no pueden revertirse literalmente. Un correo enviado no puede «desenviarse»; un reembolso es una transacción nueva, no el borrado de la anterior; una reserva cancelada puede tener un cargo.
- **La compensación también puede fallar.** La llamada de reembolso puede agotar su tiempo de espera. El proceso que ejecuta la compensación puede caerse.
- **El orden importa.** Los pasos a menudo dependen de los anteriores, así que las reversiones normalmente se ejecutan en orden inverso.
- **Las operaciones toman tiempo.** Un proceso de negocio de larga duración puede abarcar minutos o días, mucho más de lo que debería retenerse cualquier candado.

## Solución

Para cada paso de la operación de varios pasos, define una acción compensatoria junto con la acción de avance. Registra cada paso de forma durable a medida que se completa. Si un paso posterior falla, recorre hacia atrás el registro y ejecuta las compensaciones de los pasos completados, normalmente en orden inverso.

La acción compensatoria es un inverso semántico, no uno físico:

| Acción de avance | Acción compensatoria |
| --- | --- |
| Reservar 3 unidades del SKU-123 | Liberar la reserva |
| Cobrar 84,00 $ | Reembolsar 84,00 $ (una transacción nueva que hace referencia al cargo) |
| Reservar la recolección del mensajero | Cancelar la reserva (posiblemente con un cargo) |
| Enviar el correo de «pedido confirmado» | Enviar el correo de «pedido cancelado» |

Los participantes son:

- **Coordinador**: ejecuta los pasos de avance, registra el progreso, detecta el fallo y conduce la compensación. Puede ser un orquestador central o los propios participantes reaccionando a eventos.
- **Registro de compensación**: un registro durable de qué pasos se completaron, con los datos que necesita cada compensación, como el ID del cargo o el ID de la reserva.
- **Manejadores de pasos**: los servicios que realizan las acciones de avance y las compensatorias.
- **Compensaciones**: operaciones idempotentes y reintentables que revierten el efecto de negocio de cada paso.

El trabajo avanza sin candados que abarquen pasos, lo que hace que el enfoque escale y lo que hace visibles los estados intermedios. Hector Garcia-Molina y Kenneth Salem formalizaron esta idea en su artículo de 1987 sobre las sagas: una transacción de larga duración se divide en una secuencia de transacciones más cortas, cada una emparejada con una transacción compensatoria. Hoy, la [Saga](../saga/) es el nombre de toda la secuencia y su coordinación; la transacción compensatoria es el mecanismo de reversión dentro de ella. Puedes usar la compensación sin un framework de sagas completo (por ejemplo, para deshacer un solo efecto secundario en una operación que por lo demás es local), y cada saga que puede fallar después de su primer paso depende de la compensación.

## Estructura

```mermaid
sequenceDiagram
    participant C as Coordinator
    participant L as Compensation log
    participant I as Inventory
    participant P as Payments
    participant S as Shipping
    C->>I: reserve stock
    I-->>C: reservation r-91
    C->>L: record step 1 (r-91)
    C->>P: charge card
    P-->>C: charge ch-55
    C->>L: record step 2 (ch-55)
    C->>S: book courier
    S-->>C: rejected
    C->>L: mark compensating
    C->>P: refund ch-55
    C->>L: step 2 compensated
    C->>I: release r-91
    C->>L: step 1 compensated, order failed
```

El coordinador escribe en el registro después de cada paso de avance y después de cada compensación, así que una caída en cualquier punto deja suficiente información para reanudar. Ante un fallo, compensa los pasos completados en orden inverso. Si una compensación falla, la reintenta; si sigue fallando, la operación se estaciona para que una persona la atienda en lugar de abandonarse.

## Ejemplo

El orquestador de abajo ejecuta los pasos en orden, persiste el progreso después de cada paso, compensa en orden inverso ante un fallo, reintenta las compensaciones con retroceso y puede reanudar desde el registro después de una caída. Cada compensación recibe la salida de su paso de avance, como el ID del cargo.

```typescript
export interface Step<Ctx, Out> {
  name: string;
  execute: (ctx: Ctx) => Promise<Out>;
  compensate: (ctx: Ctx, output: Out) => Promise<void>;
}

type StepRecord = { name: string; output: unknown; compensated: boolean };

export interface OperationLog {
  id: string;
  status: "running" | "compensating" | "completed" | "compensated" | "needs-attention";
  steps: StepRecord[];
  failure?: string;
}

export interface LogStore {
  save(log: OperationLog): Promise<void>;
  load(id: string): Promise<OperationLog | undefined>;
}

export class CompensationFailedError extends Error {
  constructor(public readonly operationId: string, public readonly step: string, cause: unknown) {
    super(`Compensation of "${step}" failed for ${operationId}`, { cause });
    this.name = "CompensationFailedError";
  }
}

export class CompensatingOrchestrator<Ctx> {
  constructor(
    private readonly steps: ReadonlyArray<Step<Ctx, any>>,
    private readonly store: LogStore,
    private readonly maxCompensationAttempts = 5,
  ) {}

  async run(id: string, ctx: Ctx): Promise<OperationLog> {
    const log: OperationLog = (await this.store.load(id)) ?? { id, status: "running", steps: [] };
    if (log.status === "compensating") return this.compensate(log, ctx);
    if (log.status !== "running") return log; // already finished; running twice is safe

    for (const step of this.steps.slice(log.steps.length)) {
      try {
        const output = await step.execute(ctx);
        log.steps.push({ name: step.name, output, compensated: false });
        await this.store.save(log);
      } catch (error) {
        log.status = "compensating";
        log.failure = `${step.name}: ${String(error)}`;
        await this.store.save(log);
        return this.compensate(log, ctx);
      }
    }
    log.status = "completed";
    await this.store.save(log);
    return log;
  }

  private async compensate(log: OperationLog, ctx: Ctx): Promise<OperationLog> {
    for (const record of [...log.steps].reverse()) {
      if (record.compensated) continue;
      const step = this.steps.find((s) => s.name === record.name);
      if (!step) throw new Error(`Unknown step ${record.name}`);

      for (let attempt = 1; ; attempt++) {
        try {
          await step.compensate(ctx, record.output);
          record.compensated = true;
          await this.store.save(log);
          break;
        } catch (error) {
          if (attempt >= this.maxCompensationAttempts) {
            log.status = "needs-attention";
            await this.store.save(log);
            throw new CompensationFailedError(log.id, record.name, error);
          }
          await new Promise((r) => setTimeout(r, 2 ** attempt * 200 + Math.random() * 200));
        }
      }
    }
    log.status = "compensated";
    await this.store.save(log);
    return log;
  }
}
```

Estos son los pasos del pedido. Cada llamada pasa una clave de idempotencia derivada del ID del pedido y del paso, así que un paso de avance o una compensación que se reintenta nunca cobra ni reembolsa dos veces.

```typescript
interface PlaceOrder {
  orderId: string;
  customerId: string;
  lines: { sku: string; quantity: number }[];
  totalCents: number;
  currency: string;
  address: { postalCode: string; country: string };
}

const placeOrderSteps = [
  {
    name: "reserve-stock",
    execute: (o: PlaceOrder) => inventory.reserve(o.lines, { idempotencyKey: `${o.orderId}:reserve` }),
    compensate: (o: PlaceOrder, r: { reservationId: string }) =>
      inventory.release(r.reservationId, { idempotencyKey: `${o.orderId}:release` }),
  } satisfies Step<PlaceOrder, { reservationId: string }>,
  {
    name: "charge-card",
    execute: (o: PlaceOrder) =>
      payments.charge(o.customerId, o.totalCents, o.currency, { idempotencyKey: `${o.orderId}:charge` }),
    // A refund is a new transaction that references the original charge.
    compensate: (o: PlaceOrder, c: { chargeId: string }) =>
      payments.refund(c.chargeId, { reason: "order_failed", idempotencyKey: `${o.orderId}:refund` }),
  } satisfies Step<PlaceOrder, { chargeId: string }>,
  {
    name: "book-courier",
    execute: (o: PlaceOrder) => shipping.book(o.orderId, o.address, { idempotencyKey: `${o.orderId}:book` }),
    compensate: (o: PlaceOrder, b: { bookingId: string }) =>
      shipping.cancel(b.bookingId, { idempotencyKey: `${o.orderId}:cancel` }),
  } satisfies Step<PlaceOrder, { bookingId: string }>,
];

const orchestrator = new CompensatingOrchestrator<PlaceOrder>(placeOrderSteps, postgresLogStore);

const order: PlaceOrder = {
  orderId: "ord_2024_0611_7731",
  customerId: "cus_4410",
  lines: [{ sku: "SKU-123", quantity: 3 }],
  totalCents: 8_400,
  currency: "USD",
  address: { postalCode: "99723", country: "US" },
};

const result = await orchestrator.run(order.orderId, order);
if (result.status === "compensated") {
  await notifications.send(order.customerId, "order-could-not-ship", { orderId: order.orderId, reason: result.failure });
}

type Opts = { idempotencyKey: string };
declare const inventory: {
  reserve(lines: PlaceOrder["lines"], opts: Opts): Promise<{ reservationId: string }>;
  release(reservationId: string, opts: Opts): Promise<void>;
};
declare const payments: {
  charge(customerId: string, cents: number, currency: string, opts: Opts): Promise<{ chargeId: string }>;
  refund(chargeId: string, opts: Opts & { reason: string }): Promise<void>;
};
declare const shipping: {
  book(orderId: string, address: PlaceOrder["address"], opts: Opts): Promise<{ bookingId: string }>;
  cancel(bookingId: string, opts: Opts): Promise<void>;
};
declare const notifications: { send(customerId: string, template: string, data: object): Promise<void> };
declare const postgresLogStore: LogStore;
```

El flujo del problema ahora termina limpiamente: envíos rechaza la reserva, el orquestador reembolsa el cargo y libera las existencias, y el cliente recibe un mensaje claro en lugar de un cargo silencioso. Si el proceso se cae después del reembolso, un proceso de recuperación que llama a `run` con el mismo ID de pedido encuentra el registro en el estado `compensating`, se salta el reembolso ya marcado como hecho y libera las existencias. La notificación de cara al cliente pertenece fuera de las compensaciones, porque «tu pedido no pudo enviarse» es un evento de negocio nuevo, no la reversión de uno anterior.

## Cuándo usarlo

- Una operación de negocio abarca varios servicios, bases de datos o sistemas externos que no pueden unirse a una sola transacción atómica.
- Cada paso tiene una reversión de negocio significativa: liberar, reembolsar, cancelar, abonar.
- Retener candados a lo largo de todos los pasos sería demasiado lento, o imposible porque un participante es una API externa.
- La operación puede tolerar ser temporalmente inconsistente y visible en estados intermedios.
- Necesitas un registro fiable de lo que pasó y de lo que se deshizo, para soporte y auditoría.

## Cuándo no usarlo

- Cuando todos los datos viven en una base de datos que admite transacciones. Usa una transacción local; es más simple y más fuerte.
- Cuando un paso no puede revertirse de ninguna forma aceptable, como liberar un envío físico o publicar información. Reordena los pasos para que los irreversibles vengan al final, después de cada paso que puede fallar, y trátalos como el punto sin retorno.
- Cuando los estados intermedios nunca deben ser visibles para nadie, por ejemplo, en un libro contable que siempre debe cuadrar. Usa una transacción o un diseño que evite el estado intermedio.
- Cuando los pasos están tan acoplados que cada fallo necesita una recuperación distinta y hecha a mano. Modela el proceso de forma explícita con un [Gestor de procesos](../gestor-de-procesos/) en lugar de fingir que cada paso tiene un inverso genérico.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Funciona entre servicios y sistemas externos sin un gestor de transacciones compartido | Solo consistencia eventual; otros pueden observar los estados intermedios y actuar sobre ellos |
| Sin candados distribuidos retenidos por mucho tiempo, así que los pasos escalan de forma independiente | Cada paso necesita una compensación diseñada y probada, lo que más o menos duplica el trabajo |
| Las reversiones con significado de negocio se ajustan a las reglas del mundo real (reembolsos, cargos por cancelación) | Algunas acciones no tienen un verdadero inverso, o tienen efectos secundarios que permanecen |
| El registro durable da un rastro de auditoría y recuperación ante caídas | Las compensaciones pueden fallar y necesitan reintentos, alertas y caminos de intervención manual |
| Puede modelar procesos de larga duración que duran minutos o días | Las operaciones concurrentes sobre los mismos datos pueden entrar en conflicto con trabajo aplicado parcialmente |

La tensión central está entre la autonomía y el aislamiento. Las transacciones compensatorias permiten que cada servicio confirme de forma independiente y siga trabajando sin candados globales, y el precio es que otras operaciones pueden ver, y depender de, un trabajo que después se deshace. Un producto podría mostrarse como agotado durante unos segundos por una reserva que está por liberarse. Reduce el daño ordenando los pasos con cuidado (primero los reversibles y los que probablemente fallen, al final los irreversibles), usando estados pendientes o tentativos que otros lectores puedan reconocer, y haciendo idempotente cada paso de avance y cada compensación.

## Notas de implementación

- **Haz [idempotentes](https://en.wikipedia.org/wiki/Idempotence) las compensaciones.** Una compensación puede ejecutarse más de una vez después de caídas y reintentos. Usa una [Clave de idempotencia](../clave-de-idempotencia/) por paso, como en el ejemplo.
- **Persiste antes de actuar según el resultado.** Registra cada paso completado antes de empezar el siguiente. Usa una [Bandeja de salida transaccional](../bandeja-de-salida-transaccional/) cuando la escritura local de un paso y su mensaje saliente deban confirmarse juntos.
- **Gestiona la compensación de resultados desconocidos.** Si una llamada de avance agotó su tiempo de espera, no sabes si ocurrió. Las compensaciones deberían tolerar «no hay nada que deshacer», por ejemplo, el reembolso de un cargo que no existe.
- **Pon al final los pasos pivote.** Identifica el paso después del cual la operación debe completarse (como capturar el pago o despachar la mercancía), y asegúrate de que todo lo que venga después solo pueda reintentarse, nunca compensarse.
- **Planifica la resolución manual.** Algunas compensaciones fallarán de forma permanente. Envíalas a una cola que revisen las personas operadoras, con suficiente contexto en el registro para actuar.
- **Considera los candados semánticos.** Marca los registros como pendientes (un pedido en estado `PENDING`, una reserva que expira) para que otras operaciones puedan distinguir el trabajo tentativo del final.
- **Elige un estilo de coordinación.** Un coordinador central ([Orquestación](../orquestación/)) hace explícito y fácil de seguir el orden de compensación; los participantes dirigidos por eventos ([Coreografía](../coreografía/)) desacoplan los servicios pero reparten la lógica.

## Usos conocidos

- Las plataformas de pago modelan los reembolsos y las anulaciones como operaciones separadas que hacen referencia al cargo original, lo que es compensación por diseño.
- Los motores de flujos de trabajo como Temporal, Camunda y AWS Step Functions admiten pasos de compensación en flujos de trabajo de larga duración.
- El estándar Business Process Model and Notation (BPMN) incluye eventos de compensación y manejadores de compensación.
- El Azure Architecture Center de Microsoft documenta el patrón Compensating Transaction para flujos de trabajo en la nube, y Axon Framework y Eventuate Tram proporcionan soporte para sagas en Java.
- Los sistemas de reservas de viajes que reservan vuelos, hoteles y coches con distintos proveedores cancelan las reservas completadas cuando falla una reserva posterior.

## Patrones relacionados

- [Saga](../saga/): la secuencia de transacciones locales y compensaciones, y la coordinación a su alrededor.
- [Confirmación en dos fases](../confirmación-en-dos-fases/): la alternativa atómica, viable solo cuando todos los participantes la admiten y el bloqueo es aceptable.
- [Clave de idempotencia](../clave-de-idempotencia/): hace seguros de reintentar los pasos de avance y las compensaciones.
- [Reintento](../reintento/): la primera respuesta ante un fallo transitorio, antes de decidir compensar.
- [Bandeja de salida transaccional](../bandeja-de-salida-transaccional/): registra de forma fiable el progreso y publica juntos los eventos de los pasos.
- [Orquestación](../orquestación/): un coordinador central que conduce los pasos y las compensaciones.
- [Coreografía](../coreografía/): los participantes reaccionan a eventos, incluidos los eventos de fallo que disparan la compensación.
- [Gestor de procesos](../gestor-de-procesos/): modela un proceso de varios pasos con estado explícito cuando la lógica de recuperación es compleja.

## Referencias y lecturas adicionales

- Hector Garcia-Molina y Kenneth Salem, «Sagas», *Proceedings of the 1987 ACM SIGMOD International Conference on Management of Data*, ACM, 1987. <https://doi.org/10.1145/38713.38742>
- Jim Gray y Andreas Reuter, *Transaction Processing: Concepts and Techniques*, Morgan Kaufmann, 1992.
- Microsoft, «Compensating Transaction pattern», Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/patterns/compensating-transaction>
- Microsoft, «Saga design pattern», Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/patterns/saga>
- Chris Richardson, «Pattern: Saga», microservices.io. <https://microservices.io/patterns/data/saga.html>
- Chris Richardson, *Microservices Patterns*, Manning, 2018, capítulo 4, «Managing transactions with sagas». <https://www.manning.com/books/microservices-patterns>
- Martin Kleppmann, *Designing Data-Intensive Applications*, O'Reilly, 2017.
- Wikipedia, «Compensating transaction». <https://en.wikipedia.org/wiki/Compensating_transaction>
