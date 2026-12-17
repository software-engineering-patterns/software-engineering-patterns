---
title: Máquina de estados finitos
slug: máquina-de-estados-finitos
category: object-oriented-design
kind: pattern
summary: Modela el ciclo de vida de un componente como un conjunto fijo de estados con nombre y transiciones explícitas impulsadas por eventos entre ellos, para que cada cambio permitido esté declarado y cualquier otro cambio se rechace.
aliases:
  - FSM
  - Máquina de estados
  - Autómata finito
  - Finite-State Machine
  - State machine
  - Finite automaton
tags:
  - state
  - behavioral
  - modeling
  - workflow
related:
  - estado
  - estado-de-tipo
  - haz-irrepresentables-los-estados-ilegales
  - reductor
  - saga
  - gestor-de-procesos
  - fuente-de-eventos
  - tipo-de-datos-algebraico
---
# Máquina de estados finitos

## Resumen

Una [máquina de estados finitos](https://en.wikipedia.org/wiki/Finite-state_machine) (FSM, por sus siglas en inglés) describe algo que siempre está en exactamente uno de un número finito de estados y se mueve entre ellos solo en respuesta a eventos, a lo largo de transiciones que listaste por adelantado. Como patrón de diseño, reemplaza las banderas booleanas dispersas y las verificaciones de estado improvisadas con un solo modelo explícito: los estados, los eventos, las transiciones permitidas, cualquier guarda sobre ellas y los efectos secundarios que dispara cada transición. Todo lo que no está en el modelo es un error que puedes detectar, registrar y probar.

## También conocido como

FSM, máquina de estados (state machine), autómata finito (finite automaton). La forma extendida con estados anidados, regiones paralelas e historial es el statechart, presentado por David Harel en 1987 y adoptado en UML (Unified Modeling Language) como la [máquina de estados de UML](https://en.wikipedia.org/wiki/UML_state_machine).

## Intención

Hacer explícito y exigible el ciclo de vida legal de un componente: nombrar cada estado, nombrar cada evento, definir exactamente qué evento mueve qué estado a qué siguiente estado y rechazar todo lo demás.

## Problema

Un servicio de pedidos empezó con una cadena `status` y unos cuantos booleanos. En dos años le crecieron `isPaid`, `isShipped`, `isCanceled`, `refundIssued`, `trackingNumber` y `packedAt`. Cada endpoint verifica una combinación distinta:

```typescript
if (order.isPaid && !order.isCanceled && !order.isShipped) { /* allow cancel with refund */ }
if (order.status === "packed" || (order.isPaid && order.packedAt)) { /* allow ship */ }
```

Con seis booleanos hay 64 combinaciones, y la base de datos contiene varias que deberían ser imposibles: pedidos que están cancelados y enviados a la vez, reembolsos de pedidos que nunca se pagaron, un número de rastreo en un pedido cancelado. Un webhook del almacén que llega tarde envía un pedido que un cliente canceló un minuto antes. Un reintento del webhook de pagos vuelve a marcar como pagado un pedido reembolsado. Nadie puede responder la simple pregunta "¿qué le puede pasar a un pedido que está empacado?" sin leer cinco archivos.

El ciclo de vida real es pequeño y el negocio lo entiende bien: colocado, pagado, empacado, enviado, entregado, más cancelado y reembolsado como finales. El código simplemente nunca lo escribió en un solo lugar.

## Contexto y fuerzas

- **El dominio tiene un ciclo de vida.** Los pedidos, los pagos, los tickets, los documentos, los dispositivos y las conexiones pasan por fases reconocibles.
- **Los eventos llegan de muchas fuentes.** Las acciones de los usuarios, los webhooks, los temporizadores y los reintentos pueden llegar tarde, dos veces o fuera de orden.
- **Algunas combinaciones son ilegales.** El modelo debería hacerlas imposibles en lugar de solo desaconsejarlas.
- **El comportamiento depende de la fase actual.** "Cancelar" significa liberar existencias en un estado, reembolsar y liberar en otro, y está prohibido en un tercero.
- **El negocio quiere ver las reglas.** Un diagrama que los dueños de producto puedan revisar es valioso, y la deriva entre el diagrama y el código es costosa.
- **Demasiada formalidad perjudica.** Un interruptor de dos estados no necesita un framework, y una máquina plana enorme con cientos de transiciones se vuelve ilegible.

## Solución

Modela el ciclo de vida de forma explícita:

1. **Estados**: un conjunto cerrado de nombres, cada uno con los datos que solo son válidos en ese estado (un número de rastreo solo existe una vez enviado).
2. **Eventos**: un conjunto cerrado de entradas, cada uno con su carga útil.
3. **Función de transición**: dado el estado actual y un evento, devuelve el siguiente estado, o rechaza el evento. Opcionalmente, las **guardas** deciden si una transición está permitida según los datos (reembolsos solo dentro de los 30 días posteriores a la entrega).
4. **Efectos**: acciones que acompañan una transición, como enviar un correo o liberar existencias. Los efectos ligados a las transiciones forman una [máquina de Mealy](https://en.wikipedia.org/wiki/Mealy_machine); los efectos ligados a entrar en un estado forman una [máquina de Moore](https://en.wikipedia.org/wiki/Moore_machine). Ambas están bien en la práctica.
5. **Estados finales**: estados sin transiciones salientes.

Mantén pura la función de transición: decide, no hace. Devuelve los efectos como datos y deja que una capa exterior los realice. Eso mantiene la máquina trivial de probar y hace seguro volver a reproducir los eventos.

Participantes:

- **Tipo de estado**: el conjunto cerrado de estados y sus datos.
- **Tipo de evento**: el conjunto cerrado de entradas.
- **Función de transición** (o tabla): las reglas, en un solo lugar.
- **Ejecutor**: carga el estado actual, aplica un evento, persiste el resultado y ejecuta los efectos devueltos.

¿Cómo se relaciona esto con el patrón [Estado](../estado/)? El Estado es una forma orientada a objetos de implementar una FSM: una clase por estado, con el comportamiento delegado al objeto del estado actual. Esta página trata del modelo mismo, que se puede implementar con clases de Estado, una tabla de transiciones, un `switch` o una biblioteca. En TypeScript, una unión discriminada más una función de transición pura suele ser la opción más clara.

## Estructura

```mermaid
stateDiagram-v2
    [*] --> placed
    placed --> paid : PAYMENT_CAPTURED
    placed --> canceled : CANCEL
    paid --> packed : PACKED
    paid --> canceled : CANCEL / refund
    packed --> shipped : SHIPPED
    packed --> canceled : CANCEL / refund
    shipped --> delivered : DELIVERED
    delivered --> refunded : REFUND [within 30 days]
    canceled --> [*]
    refunded --> [*]
```

Cada flecha es una transición etiquetada con su evento y, donde importa, una guarda entre corchetes o un efecto después de una diagonal. No hay flecha de `shipped` a `canceled`, así que una solicitud de cancelación tardía después del envío se rechaza por construcción y no por un `if` olvidado. `canceled` y `refunded` son finales.

## Ejemplo

Los estados y los eventos son uniones discriminadas, así que cada estado lleva solo los datos que son válidos en él:

```typescript
interface OrderBase { orderId: string; amountCents: number }

type OrderState =
  | (OrderBase & { status: "placed" })
  | (OrderBase & { status: "paid"; paymentId: string })
  | (OrderBase & { status: "packed"; paymentId: string; parcelId: string })
  | (OrderBase & { status: "shipped"; paymentId: string; parcelId: string; trackingNumber: string })
  | (OrderBase & { status: "delivered"; paymentId: string; deliveredAt: string })
  | (OrderBase & { status: "canceled"; reason: string })
  | (OrderBase & { status: "refunded"; refundReason: string });

type OrderEvent =
  | { type: "PAYMENT_CAPTURED"; paymentId: string }
  | { type: "PACKED"; parcelId: string }
  | { type: "SHIPPED"; trackingNumber: string }
  | { type: "DELIVERED"; at: string }
  | { type: "CANCEL"; reason: string }
  | { type: "REFUND"; requestedAt: string; reason: string };

type Effect =
  | { kind: "email"; template: "order-confirmed" | "order-shipped" | "order-canceled" }
  | { kind: "releaseInventory" }
  | { kind: "refundPayment"; paymentId: string; amountCents: number };

class InvalidTransition extends Error {
  constructor(readonly from: OrderState["status"], readonly event: OrderEvent["type"], detail = "") {
    super(`cannot apply ${event} in state ${from}${detail ? `: ${detail}` : ""}`);
  }
}
```

La función de transición es pura y guarda cada regla. La verificación de `never` al final hace que el compilador se queje si alguien agrega un estado y olvida manejarlo:

```typescript
const REFUND_WINDOW_MS = 30 * 24 * 60 * 60 * 1000;

interface Step { next: OrderState; effects: Effect[] }

function transition(state: OrderState, event: OrderEvent): Step {
  const base: OrderBase = { orderId: state.orderId, amountCents: state.amountCents };
  const refund = (paymentId: string): Effect => ({ kind: "refundPayment", paymentId, amountCents: state.amountCents });

  switch (state.status) {
    case "placed":
      if (event.type === "PAYMENT_CAPTURED")
        return { next: { ...base, status: "paid", paymentId: event.paymentId }, effects: [{ kind: "email", template: "order-confirmed" }] };
      if (event.type === "CANCEL")
        return { next: { ...base, status: "canceled", reason: event.reason }, effects: [{ kind: "releaseInventory" }] };
      break;

    case "paid":
    case "packed":
      if (event.type === "PACKED" && state.status === "paid")
        return { next: { ...state, status: "packed", parcelId: event.parcelId }, effects: [] };
      if (event.type === "SHIPPED" && state.status === "packed")
        return { next: { ...state, status: "shipped", trackingNumber: event.trackingNumber }, effects: [{ kind: "email", template: "order-shipped" }] };
      if (event.type === "CANCEL")
        return {
          next: { ...base, status: "canceled", reason: event.reason },
          effects: [refund(state.paymentId), { kind: "releaseInventory" }, { kind: "email", template: "order-canceled" }],
        };
      break;

    case "shipped":
      if (event.type === "DELIVERED")
        return { next: { ...base, status: "delivered", paymentId: state.paymentId, deliveredAt: event.at }, effects: [] };
      break;

    case "delivered":
      if (event.type === "REFUND") {
        const age = Date.parse(event.requestedAt) - Date.parse(state.deliveredAt);
        if (age > REFUND_WINDOW_MS) throw new InvalidTransition(state.status, event.type, "refund window closed");
        return { next: { ...base, status: "refunded", refundReason: event.reason }, effects: [refund(state.paymentId)] };
      }
      break;

    case "canceled":
    case "refunded":
      break; // final states accept nothing

    default: {
      const unreachable: never = state;
      throw new Error(`unknown state ${JSON.stringify(unreachable)}`);
    }
  }
  throw new InvalidTransition(state.status, event.type);
}
```

El ejecutor es la capa imperativa. Carga, decide, guarda y luego actúa:

```typescript
interface OrderRepository {
  load(orderId: string): Promise<{ state: OrderState; version: number }>;
  save(state: OrderState, expectedVersion: number): Promise<void>; // rejects on version conflict
}
interface EffectRunner { run(orderId: string, effect: Effect): Promise<void> }

async function handle(orderId: string, event: OrderEvent, repo: OrderRepository, effects: EffectRunner) {
  const { state, version } = await repo.load(orderId);
  try {
    const { next, effects: toRun } = transition(state, event);
    await repo.save(next, version);
    for (const effect of toRun) await effects.run(orderId, effect);
    return next.status;
  } catch (err) {
    if (err instanceof InvalidTransition) {
      console.warn(err.message); // e.g. a late warehouse webhook after cancellation
      return state.status;
    }
    throw err;
  }
}
```

Como `transition` es pura, reproducir un historial de eventos es un fold, y las pruebas no necesitan mocks:

```typescript
const history: OrderEvent[] = [
  { type: "PAYMENT_CAPTURED", paymentId: "pay_71" },
  { type: "PACKED", parcelId: "pcl_19" },
  { type: "SHIPPED", trackingNumber: "1Z999AA10123456784" },
  { type: "DELIVERED", at: "2026-11-20T15:04:00Z" },
];
const initial: OrderState = { orderId: "ord_8812", amountCents: 12_900, status: "placed" };
const current = history.reduce<OrderState>((s, e) => transition(s, e).next, initial);
console.log(current.status); // "delivered"

transition(current, { type: "REFUND", requestedAt: "2026-12-11T09:00:00Z", reason: "damaged" }); // allowed: 21 days
// transition(current, { type: "CANCEL", reason: "changed mind" }) throws InvalidTransition
```

## Cuándo usarlo

- Una entidad tiene un ciclo de vida reconocible: pedidos, pagos, suscripciones, tickets de soporte, documentos en revisión, dispositivos, trabajos, conexiones de red.
- Los eventos pueden llegar tarde, duplicados o fuera de orden, y debes rechazar los que ya no aplican.
- Estás acumulando banderas booleanas cuyas combinaciones incluyen algunas imposibles.
- Las mismas verificaciones de "en qué estado estamos" se repiten en endpoints, manejadores y componentes de interfaz.
- Flujos de interfaz con modos: asistentes, pasos del checkout, reproductores multimedia, envío de formularios con carga, error y reintento.
- Analizadores, analizadores léxicos y manejadores de protocolos, donde el modelo formal encaja de forma natural.
- El negocio necesita un diagrama revisable de las reglas, y quieres que el código sea la fuente de verdad del diagrama.

## Cuándo no usarlo

- Hay dos estados y una transición. Un booleano o un campo que acepta nulos es más claro.
- El comportamiento es genuinamente libre, como un documento cuyos campos se pueden editar en cualquier orden sin fases.
- La máquina necesitaría cientos de estados planos para expresar combinaciones de preocupaciones independientes. Usa un statechart con regiones paralelas, o divídela en varias máquinas más pequeñas.
- El flujo abarca servicios y necesita compensación ante fallas. Modela cada servicio de forma local como una FSM si quieres, pero coordínalos con una [Saga](../saga/) o un [Gestor de procesos](../gestor-de-procesos/).
- Solo necesitas impedir el mal uso en tiempo de compilación de un objeto de vida corta (abrir, luego escribir, luego cerrar). El [Estado de tipo](../estado-de-tipo/) lo atrapa antes de que el código se ejecute.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Todas las transiciones legales en un solo lugar; todo lo demás se rechaza | Esfuerzo de modelado por adelantado; el equipo debe ponerse de acuerdo en los estados y los eventos |
| Las combinaciones imposibles se vuelven irrepresentables | Las máquinas planas explotan en tamaño cuando las preocupaciones se multiplican |
| Las funciones de transición puras son triviales de probar y reproducir | Cambiar el modelo requiere migrar los datos de las entidades en estados eliminados |
| Los diagramas se pueden generar a partir del código, o verificar contra él | Los efectos y la persistencia todavía necesitan un manejo cuidadoso y separado |
| Los eventos tardíos y duplicados se manejan de forma deliberada | Excesivo para interruptores simples; los frameworks agregan costo de aprendizaje |

La tensión central está entre lo explícito y la flexibilidad. Una FSM le dice que no a todo lo que no anticipaste, que es exactamente lo que quieres para los pagos y los pedidos y exactamente lo que se siente restrictivo en una funcionalidad exploratoria. Cuanto más dinero, seguridad o integraciones externas dependan del ciclo de vida, más se paga solo el modelo explícito.

## Notas de implementación

- **Mantén puras las transiciones y separados los efectos.** Devuelve los efectos como datos. Ejecutarlos después de persistir el estado nuevo, o mediante una [Bandeja de salida transaccional](../bandeja-de-salida-transaccional/), evita enviar un correo por una transición que nunca se guardó.
- **Persiste el estado, no los booleanos.** Guarda una columna `status` más los campos específicos de cada estado, y agrega una restricción de verificación en la base de datos para que otro código no pueda escribir estados inválidos.
- **Usa concurrencia optimista.** Dos eventos para la misma entidad pueden competir; una verificación de versión al guardar hace que el perdedor reintente contra el estado nuevo.
- **Decide cómo tratar los eventos rechazados.** Los webhooks tardíos son normales. Regístralos y confírmalos en lugar de fallar con estruendo, pero alerta sobre los rechazos que indican errores.
- **Variantes guiadas por tablas.** Para máquinas grandes, una tabla `Record<Status, Partial<Record<EventType, Handler>>>` es más fácil de recorrer con la vista y puede generar el diagrama. Bibliotecas como XState agregan características de statechart (anidamiento, estados paralelos, transiciones diferidas) y visualización.
- **Fuente de eventos encaja de forma natural.** Si guardas eventos, el estado actual es el fold de la función de transición sobre ellos; ver [Fuente de eventos](../fuente-de-eventos/).
- **Pruebas.** Prueba cada transición, cada límite de guarda y una muestra de pares ilegales. Las pruebas basadas en propiedades pueden generar secuencias de eventos aleatorias y verificar que las invariantes se cumplen en cada estado alcanzable.

## Usos conocidos

- El ciclo de vida de las conexiones TCP se especifica como una máquina de estados (LISTEN, SYN-SENT, ESTABLISHED, etcétera) en el RFC 9293.
- Los motores de expresiones regulares y los generadores de analizadores léxicos como lex y flex compilan los patrones en autómatas finitos.
- AWS Step Functions define flujos de trabajo como máquinas de estados en el Amazon States Language.
- XState implementa statecharts para aplicaciones JavaScript y TypeScript, y su diseño se basa en la especificación SCXML (State Chart XML) del W3C.
- La IA de los juegos suele usar máquinas de estados para el comportamiento de los personajes, como describe *Game Programming Patterns* de Robert Nystrom.

## Patrones relacionados

- [Estado](../estado/): una implementación orientada a objetos de una FSM, con una clase por estado; la FSM es el modelo, el Estado es una forma de programarlo.
- [Estado de tipo](../estado-de-tipo/): codifica la máquina de estados en el sistema de tipos para que las llamadas ilegales no compilen.
- [Haz irrepresentables los estados ilegales](../haz-irrepresentables-los-estados-ilegales/): el principio detrás de darle a cada estado su propia forma de datos.
- [Reductor](../reductor/): una función pura `(state, event) => state`; la función de transición de una FSM es un reductor con un conjunto cerrado de estados.
- [Saga](../saga/) y [Gestor de procesos](../gestor-de-procesos/): coordinan flujos de trabajo de larga duración entre servicios, a menudo implementados como máquinas de estados persistentes.
- [Fuente de eventos](../fuente-de-eventos/): guarda los eventos y los reproduce a través de la función de transición para reconstruir el estado.
- [Tipo de datos algebraico](../tipo-de-datos-algebraico/): las uniones discriminadas que se usan aquí para modelar estados y eventos.

## Referencias y lecturas adicionales

- David Harel, "Statecharts: A Visual Formalism for Complex Systems", *Science of Computer Programming*, 8(3), 1987. <https://doi.org/10.1016/0167-6423(87)90035-9>
- John E. Hopcroft, Rajeev Motwani y Jeffrey D. Ullman, *Introduction to Automata Theory, Languages, and Computation*, 3.ª edición, Addison-Wesley, 2006.
- Miro Samek, *Practical UML Statecharts in C/C++: Event-Driven Programming for Embedded Systems*, 2.ª edición, Newnes, 2008.
- Erich Gamma, Richard Helm, Ralph Johnson y John Vlissides, *Design Patterns: Elements of Reusable Object-Oriented Software*, Addison-Wesley, 1994. El patrón State.
- Robert Nystrom, *Game Programming Patterns*, Genever Benning, 2014. Capítulo "State". <https://gameprogrammingpatterns.com/state.html>
- W3C, "State Chart XML (SCXML): State Machine Notation for Control Abstraction", W3C Recommendation, 2015. <https://www.w3.org/TR/scxml/>
- Stately, documentación de XState. <https://stately.ai/docs>
- Wikipedia, "Finite-state machine". <https://en.wikipedia.org/wiki/Finite-state_machine>
