---
title: Hoja de ruta
slug: hoja-de-ruta
category: enterprise-integration
kind: pattern
summary: Adjunta al propio mensaje la lista de pasos de procesamiento, para que cada paso haga su trabajo y reenvíe el mensaje al siguiente paso indicado en la hoja.
aliases:
  - Itinerario
  - Routing Slip
  - Itinerary
tags:
  - messaging
  - routing
  - integration
  - workflow
related:
  - gestor-de-procesos
  - enrutador-dinámico
  - lista-de-destinatarios
  - enrutador-basado-en-contenido
  - tuberías-y-filtros
  - saga
  - historial-de-mensajes
  - envoltura-de-sobre
---
# Hoja de ruta

## Resumen

Una hoja de ruta es una lista de pasos de procesamiento que viaja dentro de un mensaje, normalmente en su encabezado. Un enrutador decide la lista una vez, al inicio; después, cada paso hace su trabajo, se marca como terminado y envía el mensaje al siguiente paso de la hoja. No hay un coordinador central vigilando el viaje del mensaje: el plan viaja con el mensaje.

## También conocido como

Itinerario (itinerary). MassTransit, por ejemplo, llama itinerario a la lista planificada de actividades y registro de actividades (activity log) al registro de las ya terminadas.

## Intención

Enrutar un mensaje a través de una secuencia de pasos de procesamiento que no se conoce al diseñar el sistema y que puede ser distinta para cada mensaje, sin cablear la secuencia en los pasos y sin un componente central que deba seguir involucrado durante todo el recorrido.

## Problema

Imagina el pipeline de recepción de pedidos de una empresa que vende recambios industriales. Cada pedido necesita validación y cálculo de precio. Más allá de eso, depende:

- Los pedidos de clientes nuevos necesitan una revisión de fraude.
- Los pedidos enviados al extranjero necesitan una revisión de cumplimiento de exportación, y algunos de ellos también necesitan una declaración de mercancías peligrosas.
- Los clientes empresariales con condiciones de crédito necesitan una revisión del límite de crédito; los clientes que pagan con tarjeta no.
- Algunas cuentas grandes quieren que se genere una lista de embalaje personalizada antes de que el almacén vea el pedido.

Podrías construir esto como una cadena fija donde cada paso inspecciona el pedido y decide si le aplica. Eso funciona hasta que notas que cada paso ahora contiene lógica de enrutamiento que no tiene nada que ver con su propio trabajo, y que el equipo de cumplimiento no puede agregar una revisión nueva sin tocar el servicio de fraude. Podrías encadenar pasos con componentes de [Enrutador basado en contenido](../enrutador-basado-en-contenido/) entre ellos, pero entonces el conocimiento del enrutamiento queda disperso en una docena de enrutadores, y nadie puede responder «¿por qué pasos va a pasar este pedido?» sin rastrearlos todos.

Lo que quieres es decidir la ruta una vez, en un solo lugar, a partir de los datos que tienes al recibirlo, y luego dejar que los pasos sigan siendo simples: hacer el trabajo, pasarlo al siguiente.

## Contexto y fuerzas

- **La secuencia varía por mensaje.** El conjunto de pasos que aplican depende del contenido del mensaje, y las combinaciones se multiplican rápido.
- **Los pasos no deberían conocerse entre sí.** Una revisión de fraude que sabe que el siguiente paso es la revisión de cumplimiento no puede reutilizarse en otro flujo.
- **La ruta debería ser visible.** Quienes operan y quienes auditan quieren ver, para cualquier mensaje, qué pasos se planificaron y cuáles se ejecutaron.
- **La coordinación central cuesta algo.** Un coordinador al que cada mensaje vuelve después de cada paso agrega un salto, un cuello de botella y un componente con estado que operar.
- **La mayoría de las rutas son lineales.** En muchos flujos de recepción y enriquecimiento, los pasos se ejecutan uno tras otro, y la decisión de qué pasos aplican puede tomarse de antemano.
- **Las cosas fallan a la mitad.** Un mensaje puede atascarse en el paso tres de cinco, y alguien tiene que notarlo y decidir qué sigue.

## Solución

En el punto de entrada, un componente calcula el itinerario del mensaje y lo adjunta como una hoja de ruta. Cada paso de procesamiento está envuelto en un pequeño fragmento de código genérico que lee la hoja, ejecuta el paso, registra el paso como terminado y reenvía el mensaje a la dirección del siguiente paso. Cuando la hoja está vacía, la última envoltura envía el mensaje a un destino final.

Los participantes son:

- **Constructor de la hoja**: inspecciona el mensaje entrante y escribe el itinerario. Es el único lugar que conoce las reglas de enrutamiento.
- **Hoja de ruta**: una lista ordenada de direcciones de pasos (nombres de colas, tópicos o URIs de extremos), a menudo acompañada de un registro de los pasos terminados y sus resultados.
- **Pasos de procesamiento**: componentes comunes que transforman, validan o actúan sobre el mensaje. No saben nada del enrutamiento.
- **Enrutador de la hoja**: la envoltura genérica alrededor de cada paso que lee la hoja y reenvía el mensaje. Es el mismo código para cada paso.
- **Destino final**: a donde va el mensaje cuando se agota la hoja, a menudo indicado en la propia hoja.

El patrón se ubica entre dos vecinos. Una cadena fija de [Tuberías y filtros](../tuberías-y-filtros/) decide la ruta en tiempo de diseño. Un [Gestor de procesos](../gestor-de-procesos/) decide cada siguiente paso en tiempo de ejecución, después de ver el resultado anterior, desde un lugar central que guarda estado. Una hoja de ruta decide en tiempo de ejecución, una vez, y luego se hace a un lado. Como la hoja es solo datos dentro del mensaje, también te da de forma natural un [Historial de mensajes](../historial-de-mensajes/): la parte terminada de la hoja registra por dónde ha pasado el mensaje.

## Estructura

```mermaid
flowchart LR
    In[Incoming order] --> Builder[Slip builder]
    Builder -->|"slip: fraud, credit, pricing"| Fraud[Fraud screen]
    Fraud -->|"slip: credit, pricing"| Credit[Credit check]
    Credit -->|"slip: pricing"| Pricing[Pricing]
    Pricing -->|"slip: empty"| Out[Fulfillment queue]
    Builder -.->|"other order: compliance, pricing"| Compliance[Export compliance]
    Compliance -.-> Pricing
```

El constructor de la hoja adjunta un itinerario distinto a cada pedido. El camino sólido muestra un pedido nacional con condiciones de crédito; el camino punteado muestra un pedido internacional pagado con tarjeta. Cada paso ve solo la hoja restante, hace su trabajo y reenvía el mensaje. Ningún componente aparte del constructor decide nunca la ruta, y ningún paso nombra nunca a otro paso.

## Ejemplo

El ejemplo mantiene el código de los pasos libre de enrutamiento. Una interfaz `Transport` representa a tu cliente de colas (Amazon SQS, RabbitMQ, Azure Service Bus, o cualquier cosa que pueda enviar a una dirección con nombre).

```typescript
interface Transport {
  send(address: string, message: SlipMessage<unknown>): Promise<void>;
  subscribe(address: string, handler: (message: SlipMessage<unknown>) => Promise<void>): void;
}

interface CompletedStep {
  step: string;
  completedAt: string;
  note?: string;
}

interface RoutingSlip {
  itinerary: string[];        // remaining step addresses, in order
  completed: CompletedStep[]; // what has run so far
  finalDestination: string;
  faultAddress: string;
}

interface SlipMessage<T> {
  messageId: string;
  correlationId: string;
  slip: RoutingSlip;
  body: T;
}

interface Order {
  orderId: string;
  customerId: string;
  isNewCustomer: boolean;
  paymentTerms: "card" | "net30";
  shipToCountry: string;
  hazardousSkus: string[];
  lines: { sku: string; quantity: number }[];
  priceCents?: number;
}
```

El constructor de la hoja es el único lugar que conoce las reglas. Agregar un paso para un mercado nuevo implica editar esta única función:

```typescript
const HOME_COUNTRY = "US";

function planItinerary(order: Order): string[] {
  const steps = ["order.validate"];
  if (order.isNewCustomer) steps.push("order.fraud-screen");
  if (order.paymentTerms === "net30") steps.push("order.credit-check");
  if (order.shipToCountry !== HOME_COUNTRY) {
    steps.push("order.export-compliance");
    if (order.hazardousSkus.length > 0) steps.push("order.dangerous-goods");
  }
  steps.push("order.pricing");
  return steps;
}

async function acceptOrder(transport: Transport, order: Order): Promise<void> {
  const itinerary = planItinerary(order);
  const [first, ...rest] = itinerary;
  const message: SlipMessage<Order> = {
    messageId: crypto.randomUUID(),
    correlationId: order.orderId,
    slip: { itinerary: rest, completed: [], finalDestination: "fulfillment.orders", faultAddress: "order.faults" },
    body: order,
  };
  await transport.send(first, message);
}
```

Cada paso lo envuelve el mismo enrutador genérico. La función del paso recibe un cuerpo y devuelve un cuerpo (posiblemente cambiado). Nunca ve la hoja:

```typescript
type StepResult<T> = { body: T; note?: string };
type Step<T> = (body: T) => Promise<StepResult<T>>;

class StepRejectedError extends Error {
  constructor(public readonly reason: string) {
    super(reason);
    this.name = "StepRejectedError";
  }
}

function runOnSlip<T>(transport: Transport, address: string, step: Step<T>): void {
  transport.subscribe(address, async (raw) => {
    const message = raw as SlipMessage<T>;
    try {
      const { body, note } = await step(message.body);
      const [next, ...remaining] = message.slip.itinerary;
      const forwarded: SlipMessage<T> = {
        ...message,
        messageId: crypto.randomUUID(),
        body,
        slip: {
          ...message.slip,
          itinerary: remaining,
          completed: [...message.slip.completed, { step: address, completedAt: new Date().toISOString(), note }],
        },
      };
      await transport.send(next ?? message.slip.finalDestination, forwarded);
    } catch (error) {
      if (!(error instanceof StepRejectedError)) throw error; // let the transport redeliver transient failures
      await transport.send(message.slip.faultAddress, {
        ...message,
        slip: { ...message.slip, completed: [...message.slip.completed, { step: address, completedAt: new Date().toISOString(), note: error.reason }] },
      });
    }
  });
}
```

Conectar los pasos ahora no tiene nada de interesante, y ese es el punto:

```typescript
declare const transport: Transport;
declare function creditAvailableCents(customerId: string): Promise<number>;
declare function priceLines(lines: Order["lines"]): Promise<number>;

runOnSlip<Order>(transport, "order.credit-check", async (order) => {
  const available = await creditAvailableCents(order.customerId);
  const estimate = await priceLines(order.lines);
  if (estimate > available) throw new StepRejectedError(`credit limit exceeded by ${estimate - available} cents`);
  return { body: order, note: `credit ok, headroom ${available - estimate} cents` };
});

runOnSlip<Order>(transport, "order.pricing", async (order) => ({
  body: { ...order, priceCents: await priceLines(order.lines) },
}));
```

Tres detalles importan. Los errores transitorios se vuelven a lanzar para que el transporte vuelva a entregar el mensaje al mismo paso, lo que significa que los pasos deben ser [idempotentes](https://en.wikipedia.org/wiki/Idempotence) (consulta [Receptor idempotente](../receptor-idempotente/)). Los rechazos de negocio van a una dirección de fallos con la hoja intacta, para que una persona operadora pueda ver exactamente hasta dónde llegó el pedido. Y la lista de terminados le da gratis a cada pedido una [pista de auditoría](https://en.wikipedia.org/wiki/Audit_trail).

## Cuándo usarlo

- Cada mensaje necesita una secuencia de pasos distinta y mayormente lineal, y puedes decidir esa secuencia a partir del mensaje al recibirlo.
- Quieres que los pasos de procesamiento sean bloques de construcción reutilizables que no saben nada de los flujos en los que participan.
- Quieres evitar un coordinador central con estado para flujos que no lo necesitan.
- Quienes auditan u operan necesitan ver la ruta planificada y el avance de cada mensaje a partir del propio mensaje.
- Se agregan pasos nuevos con frecuencia, y quieres que el cambio toque una función de enrutamiento más el paso nuevo.

## Cuándo no usarlo

- El siguiente paso depende del resultado del anterior (aprobar o rechazar, reintentar o escalar). Usa un [Gestor de procesos](../gestor-de-procesos/), que ve cada resultado y decide.
- Los pasos deberían ejecutarse en paralelo. Una hoja es una secuencia; para repartir, usa una [Lista de destinatarios](../lista-de-destinatarios/) o una [Dispersión-recolección](../dispersión-recolección/).
- La ruta es la misma para cada mensaje. Una cadena fija de [Tuberías y filtros](../tuberías-y-filtros/) es más simple.
- El flujo necesita esperas largas, temporizadores o la aprobación de una persona. Eso necesita estado durable en algún lugar distinto de los mensajes en tránsito.
- Varios equipos son dueños de los pasos y no pueden ponerse de acuerdo en un formato de hoja y una biblioteca de envoltura compartidos. El patrón depende de que cada paso respete la hoja.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| La lógica de enrutamiento vive en un solo lugar, el constructor de la hoja | La ruta se fija al recibir el mensaje y no puede reaccionar a los resultados intermedios |
| Los pasos siguen siendo simples, reutilizables e ignorantes unos de otros | Cada paso debe ejecutar la misma envoltura que gestiona la hoja |
| No hay un coordinador central que escalar, operar o mantener disponible | Ningún lugar sabe dónde están todos los mensajes en tránsito |
| El mensaje lleva su propio plan y su historial | Los mensajes crecen, y el encabezado de la hoja se vuelve parte de tu contrato |
| Es fácil agregar pasos para casos nuevos | La gestión de fallos y la compensación quedan repartidos entre los pasos |

La tensión central está entre la descentralización y el control. Una hoja de ruta quita el coordinador y mantiene a los pasos ignorantes del flujo, lo cual es excelente para el rendimiento y la reutilización. El precio es que, una vez que un mensaje sale del constructor, nadie lo va conduciendo. Si un flujo necesita decisiones en el camino, esperas o un dueño claro que note los mensajes atascados, estás describiendo un gestor de procesos, y estirar la hoja para hacer ese trabajo va a doler.

## Notas de implementación

- **Pon la hoja en los encabezados cuando puedas.** Mantiene los metadatos de enrutamiento separados de los datos de negocio. Una [Envoltura de sobre](../envoltura-de-sobre/) es un hogar natural para ella.
- **Versiona el formato de la hoja.** Cada paso depende de él. Agrega un campo de versión desde el primer día.
- **Vigila los mensajes atascados.** Como ningún coordinador sigue el avance, emite una métrica o un evento en cada paso con el ID de correlación, y alerta sobre los pedidos que no hayan llegado al destino final antes de una fecha límite.
- **Permite ramificaciones ligeras con cuidado.** Algunas implementaciones dejan que un paso inserte pasos extra en la hoja restante (por ejemplo, una revisión de fraude que agrega una revisión manual). Es útil, pero cada regla así devuelve lógica de enrutamiento a los pasos.
- **La compensación es posible.** Las hojas de ruta de MassTransit (su funcionalidad «Courier») registran datos de compensación por cada actividad terminada y ejecutan las compensaciones en orden inverso cuando una actividad posterior falla, lo que convierte la hoja en una [Saga](../saga/) descentralizada.
- **Prueba el constructor como una función pura.** `planItinerary` recibe un pedido y devuelve una lista; las pruebas dirigidas por tablas cubren cada combinación a bajo coste.

## Usos conocidos

- Apache Camel ofrece un EIP Routing Slip que lee la lista de extremos de un encabezado del mensaje.
- MassTransit (para .NET) implementa hojas de ruta con actividades, un registro de actividades y compensación.
- Spring Integration admite un encabezado de hoja de ruta que lista los canales por los que debe pasar un mensaje.
- Las hojas de ruta en papel del correo interno de oficina y de las carpetas de documentos, que le dieron su nombre al patrón.

## Patrones relacionados

- [Gestor de procesos](../gestor-de-procesos/): la alternativa centralizada que decide cada paso después de ver el resultado anterior.
- [Enrutador dinámico](../enrutador-dinámico/): otra forma de elegir destinos en tiempo de ejecución, desde un enrutador que aprende sus reglas de los destinatarios.
- [Lista de destinatarios](../lista-de-destinatarios/): envía un mensaje a varios destinos a la vez; una hoja de ruta lo envía a varios destinos uno tras otro.
- [Enrutador basado en contenido](../enrutador-basado-en-contenido/): enruta un salto según el contenido; una hoja decide todos los saltos de antemano.
- [Tuberías y filtros](../tuberías-y-filtros/): el ancestro de ruta fija del patrón.
- [Saga](../saga/): una hoja de ruta con datos de compensación por paso es una forma de implementar una saga coreografiada.
- [Historial de mensajes](../historial-de-mensajes/): la parte terminada de la hoja sirve también como el historial del mensaje.
- [Envoltura de sobre](../envoltura-de-sobre/): un lugar común para llevar la hoja junto a la carga.

## Referencias y lecturas adicionales

- Gregor Hohpe y Bobby Woolf, *Enterprise Integration Patterns: Designing, Building, and Deploying Messaging Solutions*, Addison-Wesley, 2003. La entrada original del catálogo para Routing Slip. <https://www.informit.com/store/enterprise-integration-patterns-designing-building-9780321200686>
- Gregor Hohpe y Bobby Woolf, «Routing Slip», enterpriseintegrationpatterns.com. <https://www.enterpriseintegrationpatterns.com/patterns/messaging/RoutingTable.html>
- Documentación de Apache Camel, «Routing Slip». <https://camel.apache.org/components/latest/eips/routingSlip-eip.html>
- Documentación de MassTransit, «Routing Slips». <https://masstransit.io/documentation/concepts/routing-slips>
- Referencia de Spring Integration, «Routing Slip». <https://docs.spring.io/spring-integration/reference/router/routing-slip.html>
- Hector Garcia-Molina y Kenneth Salem, «Sagas», Proceedings of the 1987 ACM SIGMOD International Conference on Management of Data, 1987. <https://doi.org/10.1145/38713.38742>
- Microsoft, «Saga distributed transactions pattern», Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/patterns/saga>
- Wikipedia, «Enterprise Integration Patterns». <https://en.wikipedia.org/wiki/Enterprise_Integration_Patterns>
