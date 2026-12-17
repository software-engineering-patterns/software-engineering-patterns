---
title: Gestor de procesos
slug: gestor-de-procesos
category: enterprise-integration
kind: pattern
summary: Coordina un proceso de varios pasos dirigido por mensajes desde un componente con estado que recibe cada resultado intermedio y decide qué mensaje enviar después.
aliases:
  - Coordinador de procesos
  - Coordinador de flujos de trabajo
  - Process Manager
  - Process coordinator
  - Workflow coordinator
tags:
  - messaging
  - workflow
  - orchestration
  - integration
  - state-machine
related:
  - hoja-de-ruta
  - saga
  - orquestación
  - coreografía
  - identificador-de-correlación
  - agregador
  - mediador
  - almacén-de-mensajes
---
# Gestor de procesos

## Resumen

Un gestor de procesos es un componente que ejecuta un proceso de negocio formado por varios intercambios de mensajes. Guarda un registro de estado por cada instancia del proceso en ejecución, recibe cada respuesta y cada evento que pertenecen a esa instancia, y decide, a partir del estado actual y del mensaje nuevo, qué enviar después. Los pasos siguen siendo servicios simples; el gestor de procesos sostiene el flujo.

## También conocido como

Coordinador de procesos, coordinador de flujos de trabajo. En los círculos del diseño guiado por el dominio y de CQRS, a la misma idea a menudo se le llama «saga», lo que se solapa con el patrón [Saga](../saga/) para transacciones distribuidas, pero no es lo mismo.

## Intención

Enrutar un mensaje a través de varios pasos de procesamiento cuando los pasos no se conocen en tiempo de diseño y no son estrictamente secuenciales: cuando el siguiente paso depende de resultados intermedios, cuando los pasos se ejecutan en paralelo y cuando el proceso debe esperar, agotar un tiempo de espera o compensar.

## Problema

Considera la preparación de pedidos en una tienda en línea. Cuando se hace un pedido:

1. El servicio de inventario debe reservar existencias, y el servicio de pagos debe autorizar la tarjeta. Esto puede ejecutarse al mismo tiempo.
2. Si ambos tienen éxito, el servicio de envíos reserva una paquetería.
3. Si el pago se rechaza, la reserva de existencias debe liberarse y hay que avisarle al cliente.
4. Si faltan existencias, el pedido puede dividirse: enviar lo que esté disponible ahora, dejar pendiente el resto y cobrar solo lo que se envía.
5. Si el servicio de pagos no ha respondido en 15 minutos, el pedido va a una cola de revisión manual.

Una [Hoja de ruta](../hoja-de-ruta/) no puede expresar esto, porque planea toda la ruta al inicio y los pasos 3 a 5 dependen de resultados que todavía no existen. Podrías dejar que los servicios reaccionen a los eventos de los demás (inventario publica «reservado», pagos escucha y autoriza, envíos escucha «autorizado»), pero entonces las reglas del proceso quedan repartidas en cuatro bases de código. Pregunta «¿qué pasa cuando el pago agota su tiempo de espera después de que se reservaron las existencias?» y nadie puede señalar la respuesta.

El proceso tiene reglas propias, y necesitan un hogar.

## Contexto y fuerzas

- **El siguiente paso depende de lo que acaba de pasar.** Las ramas, los reintentos y los caminos alternativos los impulsan los resultados intermedios.
- **Algunos pasos se ejecutan en paralelo y deben unirse.** Envíos espera tanto la reserva como la autorización.
- **Los procesos toman tiempo.** Pueden pasar minutos, días o semanas entre pasos, y el proceso debe sobrevivir a reinicios y despliegues.
- **Los mensajes llegan fuera de orden y más de una vez.** El coordinador debe gestionar duplicados y respuestas tardías.
- **Los servicios deberían seguir ignorando el flujo.** El servicio de pagos autoriza pagos; no debería saber que después sigue envíos.
- **Un coordinador central es una dependencia.** Debe estar disponible, ser escalable y correcto, y puede crecer hasta volverse un objeto dios si cada regla cae ahí.

## Solución

Introduce un gestor de procesos que se ubique en el centro del flujo. Un mensaje disparador (aquí, `OrderPlaced`) crea una nueva instancia del proceso con su propio registro de estado. El gestor de procesos envía mensajes de comando a los servicios y les pide que respondan a su propio canal de entrada. Cada respuesta lleva un [Identificador de correlación](../identificador-de-correlación/) para que el gestor de procesos pueda cargar la instancia correcta. Para cada mensaje entrante, carga el estado, aplica las reglas del proceso, guarda el nuevo estado y envía los siguientes comandos.

Los participantes son:

- **Mensaje disparador**: inicia una nueva instancia del proceso.
- **Gestor de procesos**: la lógica de procesamiento sin estado más las reglas de enrutamiento. A menudo se modela como una [máquina de estados finitos](https://en.wikipedia.org/wiki/Finite-state_machine).
- **Estado de la instancia del proceso**: un registro durable por proceso en ejecución, indexado por ID de correlación, que guarda el estado actual y cualquier dato que necesiten los pasos restantes.
- **Pasos de procesamiento**: los servicios que hacen el trabajo real, cada uno con un canal de solicitudes y un canal de respuestas.
- **Temporizadores**: mensajes programados que despiertan al gestor de procesos cuando una respuesta esperada no llega a tiempo.

El gestor de procesos es la forma de mensajería de la [Orquestación](../orquestación/). Su contraparte es la [Coreografía](../coreografía/), donde no hay centro y cada servicio reacciona a eventos. También es la forma habitual de implementar una [Saga](../saga/) orquestada: la saga describe cómo mantener los datos consistentes entre servicios con acciones de compensación, y un gestor de procesos es el componente que impulsa esas acciones. Un [Agregador](../agregador/) también tiene estado y es dirigido por correlación, pero solo reúne mensajes relacionados en uno; un gestor de procesos decide qué pasa después.

## Estructura

```mermaid
sequenceDiagram
    participant Shop as Order service
    participant PM as Fulfillment process manager
    participant Store as Process state store
    participant Inv as Inventory
    participant Pay as Payments
    participant Ship as Shipping
    Shop->>PM: OrderPlaced(orderId)
    PM->>Store: create instance (Started)
    PM->>Inv: ReserveStock(orderId)
    PM->>Pay: AuthorizePayment(orderId)
    Inv-->>PM: StockReserved(orderId)
    PM->>Store: save (Reserved, awaiting payment)
    Pay-->>PM: PaymentAuthorized(orderId)
    PM->>Store: save (ReadyToShip)
    PM->>Ship: BookShipment(orderId)
    Ship-->>PM: ShipmentBooked(orderId)
    PM->>Store: save (Completed)
```

Cada flecha que entra al gestor de procesos es una respuesta correlacionada por ID de pedido. Después de cada respuesta, el gestor de procesos carga la instancia, decide, guarda y envía. Los servicios nunca hablan entre sí. Si hubiera llegado `PaymentDeclined` en su lugar, el gestor de procesos habría enviado `ReleaseStock` a inventario y `NotifyCustomer` al servicio de notificaciones.

## Ejemplo

El núcleo de un buen gestor de procesos es una función de decisión pura: dado el estado actual y un mensaje, devuelve el nuevo estado y los comandos que hay que enviar. Mantenerla pura hace que las reglas sean fáciles de leer y de probar. El manejador que la rodea se ocupa de cargar, guardar y enviar.

```typescript
type FulfillmentEvent =
  | { type: "OrderPlaced"; orderId: string; amountCents: number; skus: string[] }
  | { type: "StockReserved"; orderId: string }
  | { type: "StockUnavailable"; orderId: string; missingSkus: string[] }
  | { type: "PaymentAuthorized"; orderId: string; authorizationId: string }
  | { type: "PaymentDeclined"; orderId: string; reason: string }
  | { type: "PaymentTimedOut"; orderId: string }
  | { type: "ShipmentBooked"; orderId: string; trackingNumber: string };

type Command =
  | { to: "inventory"; type: "ReserveStock" | "ReleaseStock"; orderId: string; skus: string[] }
  | { to: "payments"; type: "AuthorizePayment"; orderId: string; amountCents: number }
  | { to: "payments"; type: "VoidAuthorization"; orderId: string; authorizationId: string }
  | { to: "shipping"; type: "BookShipment"; orderId: string }
  | { to: "notifications"; type: "NotifyCustomer"; orderId: string; template: string }
  | { to: "review"; type: "OpenManualReview"; orderId: string; reason: string }
  | { to: "timer"; type: "ScheduleTimeout"; orderId: string; event: "PaymentTimedOut"; afterMs: number };

type Status = "Started" | "ReadyToShip" | "Shipping" | "Completed" | "Canceled" | "InReview";

interface FulfillmentState {
  orderId: string;
  status: Status;
  skus: string[];
  stockReserved: boolean;
  authorizationId?: string;
  version: number;
}

interface Decision { state: FulfillmentState; commands: Command[] }

const PAYMENT_TIMEOUT_MS = 15 * 60_000;

function decide(state: FulfillmentState | undefined, event: FulfillmentEvent): Decision | undefined {
  if (event.type === "OrderPlaced") {
    if (state) return undefined; // duplicate trigger
    return {
      state: { orderId: event.orderId, status: "Started", skus: event.skus, stockReserved: false, version: 0 },
      commands: [
        { to: "inventory", type: "ReserveStock", orderId: event.orderId, skus: event.skus },
        { to: "payments", type: "AuthorizePayment", orderId: event.orderId, amountCents: event.amountCents },
        { to: "timer", type: "ScheduleTimeout", orderId: event.orderId, event: "PaymentTimedOut", afterMs: PAYMENT_TIMEOUT_MS },
      ],
    };
  }
  if (!state || state.status !== "Started") {
    return state?.status === "Shipping" && event.type === "ShipmentBooked"
      ? { state: { ...state, status: "Completed" }, commands: [{ to: "notifications", type: "NotifyCustomer", orderId: state.orderId, template: "order-shipped" }] }
      : undefined; // late or duplicate message for a finished step: ignore
  }

  switch (event.type) {
    case "StockReserved":
      return advance({ ...state, stockReserved: true });
    case "PaymentAuthorized":
      return advance({ ...state, authorizationId: event.authorizationId });
    case "PaymentDeclined":
      return cancel(state, "payment-declined");
    case "StockUnavailable":
      return cancel(state, "out-of-stock");
    case "PaymentTimedOut":
      return state.authorizationId
        ? undefined // already authorized; the timer fired late
        : { state: { ...state, status: "InReview" }, commands: [{ to: "review", type: "OpenManualReview", orderId: state.orderId, reason: "payment timeout" }] };
    default:
      return undefined;
  }
}

// Join point: ship only when both parallel branches have succeeded.
function advance(state: FulfillmentState): Decision {
  if (state.stockReserved && state.authorizationId) {
    return { state: { ...state, status: "Shipping" }, commands: [{ to: "shipping", type: "BookShipment", orderId: state.orderId }] };
  }
  return { state, commands: [] };
}

// Compensate whatever already succeeded.
function cancel(state: FulfillmentState, template: string): Decision {
  const commands: Command[] = [{ to: "notifications", type: "NotifyCustomer", orderId: state.orderId, template }];
  if (state.stockReserved) commands.push({ to: "inventory", type: "ReleaseStock", orderId: state.orderId, skus: state.skus });
  if (state.authorizationId) commands.push({ to: "payments", type: "VoidAuthorization", orderId: state.orderId, authorizationId: state.authorizationId });
  return { state: { ...state, status: "Canceled" }, commands };
}
```

El manejador envuelve la decisión en la mecánica: carga por ID de correlación, decide, guarda con una revisión de versión optimista y luego envía. Guardar y enviar deberían ser atómicos; la [Bandeja de salida transaccional](../bandeja-de-salida-transaccional/) es la forma habitual de lograrlo.

```typescript
class ConcurrencyError extends Error {}

interface ProcessStore {
  load(orderId: string): Promise<FulfillmentState | undefined>;
  // Writes the state and queues the commands in one transaction; throws ConcurrencyError on a stale version.
  saveAndQueue(state: FulfillmentState, expectedVersion: number | undefined, commands: Command[]): Promise<void>;
}

class FulfillmentProcessManager {
  constructor(private readonly store: ProcessStore) {}

  async handle(event: FulfillmentEvent): Promise<void> {
    for (let attempt = 1; attempt <= 3; attempt++) {
      const current = await this.store.load(event.orderId);
      const decision = decide(current, event);
      if (!decision) return;
      const next = { ...decision.state, version: (current?.version ?? -1) + 1 };
      try {
        await this.store.saveAndQueue(next, current?.version, decision.commands);
        return;
      } catch (error) {
        if (!(error instanceof ConcurrencyError) || attempt === 3) throw error;
        // Another reply for the same order won the race; reload and decide again.
      }
    }
  }
}
```

Probar las reglas no necesita ninguna infraestructura:

```typescript
const placed = decide(undefined, { type: "OrderPlaced", orderId: "o-1", amountCents: 12_500, skus: ["PUMP-7"] })!;
const reserved = decide(placed.state, { type: "StockReserved", orderId: "o-1" })!;
const declined = decide(reserved.state, { type: "PaymentDeclined", orderId: "o-1", reason: "insufficient funds" })!;
console.log(declined.state.status, declined.commands.map((c) => c.type));
// Canceled [ 'NotifyCustomer', 'ReleaseStock' ]
```

## Cuándo usarlo

- Un proceso de negocio abarca varios servicios, y el siguiente paso depende de los resultados de los anteriores.
- Los pasos se ejecutan en paralelo y deben unirse, o el proceso debe esperar temporizadores, fechas límite o decisiones de personas.
- Los fallos en los pasos finales requieren compensar los anteriores, y quieres esas reglas en un solo lugar.
- Necesitas responder «¿dónde está el pedido 4711 ahora mismo, y por qué?» a partir de un solo registro.
- El proceso cambia con más frecuencia que los servicios que hacen el trabajo.

## Cuándo no usarlo

- La ruta puede decidirse por completo al inicio y es lineal. Una [Hoja de ruta](../hoja-de-ruta/) es más ligera y no necesita estado central.
- El flujo es una reacción simple (se hace un pedido, así que envía un correo de confirmación). La [Coreografía](../coreografía/) mediante eventos basta, y un coordinador solo agrega un salto.
- Todo el trabajo ocurre dentro de un servicio y una base de datos. Una transacción local o un [Mediador](../mediador/) dentro del proceso es más simple.
- Terminarías moviendo la lógica de negocio de los servicios al gestor de procesos. Si empieza a calcular precios por su cuenta, lleva esa lógica de vuelta a los servicios.
- Tu equipo está a punto de construir su propia maquinaria durable de temporizadores, reintentos y versionado. Considera primero un motor de flujos de trabajo existente.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Las reglas del proceso viven en un solo lugar legible y que puede probarse | Agrega un componente con estado que debe ser durable y altamente disponible |
| Admite ramificaciones, pasos en paralelo, uniones, tiempos de espera y compensación | Cada paso cuesta un salto extra a través del centro |
| Los servicios siguen enfocados e ignoran el flujo | Riesgo de un objeto dios que absorbe la lógica de dominio de los servicios |
| El estado de cada instancia responde «¿dónde está y por qué?» | Requiere correlación, idempotencia y control de concurrencia |
| Cambiar el flujo es un cambio en un componente | Las instancias de larga duración hacen de los cambios al proceso un problema de versionado |

La tensión central está entre la visibilidad y el acoplamiento. Poner el flujo en un solo lugar lo hace fácil de entender, supervisar y cambiar, y por eso los procesos críticos para el negocio normalmente terminan con un coordinador. Ese mismo lugar central se vuelve algo de lo que depende cada paso, y un sitio cómodo para volcar lógica que pertenece a los servicios. Mantén el gestor de procesos enfocado en la secuenciación y las decisiones, mantén las reglas de dominio en los servicios y haz durable su estado desde el primer día.

## Notas de implementación

- **Modélalo como una máquina de estados.** Los estados y las transiciones explícitos hacen obvio qué mensajes son válidos y cuándo, y qué hacer con los que no lo son.
- **Espera duplicados y rezagados.** La mensajería normalmente es al menos una vez. Ignora los mensajes que no aplican al estado actual en lugar de fallar con ellos, y haz idempotentes los comandos para que reenviar sea seguro (consulta [Receptor idempotente](../receptor-idempotente/)).
- **Usa concurrencia optimista.** Dos respuestas para la misma instancia pueden llegar a la vez. Una revisión de versión más un reintento, como arriba, mantiene consistente el estado.
- **Guarda y envía de forma atómica.** Si guardas el estado y luego te caes antes de enviar, el proceso se detiene; si envías y luego no logras guardar, envías dos veces. Una tabla de bandeja de salida arregla ambas cosas.
- **Versiona los procesos en ejecución.** Cuando cambias el flujo, las instancias iniciadas con las reglas antiguas pueden seguir ejecutándose durante días. Lleva una versión del proceso en el estado y conserva la rama antigua hasta que esas instancias se vacíen.
- **Mantén los tiempos de espera como mensajes.** Un mensaje programado por el canal normal sobrevive a los reinicios; un temporizador en memoria no.
- **Prefiere un motor para los flujos complejos.** Temporal, AWS Step Functions, Camunda y el soporte de sagas de NServiceBus y MassTransit te dan estado durable, temporizadores y reintentos. El patrón sigue guiando cómo diseñas lo que se ejecuta sobre ellos.

## Usos conocidos

- Las sagas de NServiceBus: manejadores de mensajes con estado persistido, correlación por propiedades del mensaje y solicitudes de tiempo de espera.
- Las sagas de máquina de estados de MassTransit, que surgieron de su biblioteca de máquinas de estados Automatonymous.
- Temporal y su predecesor Cadence, donde una función de flujo de trabajo es un gestor de procesos durable escrito como código común.
- AWS Step Functions y Azure Logic Apps, que ejecutan definiciones de procesos con ramas, estados en paralelo, esperas y reintentos.
- Los motores BPMN como Camunda, que ejecutan procesos de negocio modelados.

## Patrones relacionados

- [Hoja de ruta](../hoja-de-ruta/): la alternativa descentralizada para las rutas que pueden planificarse de antemano.
- [Saga](../saga/): el patrón de consistencia que un gestor de procesos a menudo implementa, usando acciones de compensación.
- [Orquestación](../orquestación/): el estilo arquitectónico más amplio; un gestor de procesos es la forma de mensajería de un orquestador.
- [Coreografía](../coreografía/): la alternativa sin centro, donde los servicios reaccionan a los eventos de los demás.
- [Identificador de correlación](../identificador-de-correlación/): cómo encuentran las respuestas la instancia correcta del proceso.
- [Agregador](../agregador/): también con estado y correlacionado, pero solo combina mensajes en lugar de dirigir un proceso.
- [Mediador](../mediador/): el primo orientado a objetos dentro del proceso que coordina colaboradores sin que se refieran entre sí.
- [Almacén de mensajes](../almacén-de-mensajes/): útil junto a un gestor de procesos para auditar cada mensaje que recibió una instancia.

## Referencias y lecturas adicionales

- Gregor Hohpe y Bobby Woolf, *Enterprise Integration Patterns: Designing, Building, and Deploying Messaging Solutions*, Addison-Wesley, 2003. La entrada original del catálogo para Process Manager. <https://www.informit.com/store/enterprise-integration-patterns-designing-building-9780321200686>
- Gregor Hohpe y Bobby Woolf, «Process Manager», enterpriseintegrationpatterns.com. <https://www.enterpriseintegrationpatterns.com/patterns/messaging/ProcessManager.html>
- Gregor Hohpe, «Starbucks Does Not Use Two-Phase Commit», enterpriseintegrationpatterns.com. <https://www.enterpriseintegrationpatterns.com/ramblings/18_starbucks.html>
- Chris Richardson, *Microservices Patterns*, Manning, 2018. El capítulo 4 cubre las sagas basadas en orquestación. <https://www.manning.com/books/microservices-patterns>
- Chris Richardson, «Pattern: Saga», microservices.io. <https://microservices.io/patterns/data/saga.html>
- Microsoft, «Saga distributed transactions pattern», Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/patterns/saga>
- Particular Software, «Sagas», documentación de NServiceBus. <https://docs.particular.net/nservicebus/sagas/>
- Documentación de Temporal, «Workflows». <https://docs.temporal.io/workflows>
- Hector Garcia-Molina y Kenneth Salem, «Sagas», Proceedings of the 1987 ACM SIGMOD International Conference on Management of Data, 1987. <https://doi.org/10.1145/38713.38742>
