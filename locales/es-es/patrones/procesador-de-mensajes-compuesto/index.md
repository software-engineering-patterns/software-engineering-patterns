---
title: Procesador de mensajes compuesto
slug: procesador-de-mensajes-compuesto
category: enterprise-integration
kind: pattern
summary: Procesa un mensaje compuesto dividiéndolo en partes, enrutando cada parte al procesador que la gestiona y agregando los resultados en una sola respuesta.
aliases:
  - Dividir-enrutar-agregar
  - Composed Message Processor
  - Split-Route-Aggregate
tags:
  - messaging
  - routing
  - integration
  - composite
related:
  - divisor
  - agregador
  - enrutador-basado-en-contenido
  - dispersión-recolección
  - hoja-de-ruta
  - gestor-de-procesos
  - composición-de-api
  - identificador-de-correlación
---
# Procesador de mensajes compuesto

## Resumen

Un procesador de mensajes compuesto procesa un mensaje formado por varios elementos, cada uno de los cuales necesita un tipo distinto de procesamiento. Divide el mensaje en partes con un [Divisor](../divisor/), envía cada parte al procesador apropiado mediante un [Enrutador basado en contenido](../enrutador-basado-en-contenido/) y reúne los resultados individuales de vuelta en un solo mensaje con un [Agregador](../agregador/). Desde fuera se comporta como un solo filtro: entra un mensaje, sale un mensaje.

## También conocido como

Dividir-enrutar-agregar (split-route-aggregate), o dividir-procesar-unir (split-process-join). Hohpe y Woolf lo presentan como un patrón compuesto construido a partir de tres más simples, y muchos frameworks de integración lo documentan como una receta y no como un solo componente.

## Intención

Procesar cada elemento de un mensaje compuesto con el sistema que se especializa en él, mientras se presenta toda la operación al resto de la integración como un solo paso con un solo resultado combinado.

## Problema

Un minorista vende tres tipos de bienes en el mismo proceso de pago: productos físicos almacenados en almacenes, productos digitales como licencias de software y libros electrónicos, y tarjetas de regalo. Antes de aceptar un pedido, debe confirmar que cada línea puede servirse. Cada tipo de línea lo revisa un sistema distinto: el servicio de inventario de almacén, el servidor de licencias y el emisor de tarjetas de regalo. Cada uno tiene su propia API, su latencia y sus modos de fallo.

El servicio de pedidos quiere una respuesta: «este pedido puede servirse» o «estas líneas no pueden». No debería saber que existen tres sistemas, y mucho menos llamarlos de la forma correcta. Los sistemas individuales, a su vez, no deberían recibir pedidos completos llenos de líneas que no entienden.

Podrías hacer que el servicio de pedidos recorra las líneas y llame a cada sistema. Eso funciona hasta que llega un cuarto tipo de producto (las suscripciones), hasta que el servidor de licencias se pone lento y el pago agota su tiempo de espera, o hasta que otro equipo quiere la misma validación en un flujo distinto y copia el bucle. Lo que quieres es empaquetar «revisa cada línea con quien sea su dueño y luego resume» como un paso reutilizable.

## Contexto y fuerzas

- **Un mensaje, varios especialistas.** Cada elemento del mensaje le pertenece a un sistema de procesamiento distinto.
- **Quien llama quiere un resultado.** La lógica posterior debería tratar con «el pedido validado», no un montón disperso de respuestas por línea.
- **Los procesadores no deberían ver datos irrelevantes.** Enviar pedidos completos a cada sistema los acopla al formato del pedido y filtra datos.
- **Las partes pueden procesarse en paralelo.** Las líneas son independientes, así que la latencia total debería acercarse a la revisión más lenta, no a la suma.
- **Algunas partes fallarán o nunca responderán.** El resultado combinado debe decir qué líneas se desconocen, y el paso debe terminar antes de una fecha límite.
- **Aparecerán nuevos tipos de elementos.** Agregar uno debería implicar agregar una ruta y un procesador, no reescribir el flujo.

## Solución

Compón tres patrones en una sola unidad:

1. **Divisor**: rompe el mensaje entrante en partes, una por elemento, cada una etiquetada con el [Identificador de correlación](../identificador-de-correlación/) del mensaje original, su posición y el recuento total.
2. **Enrutador**: envía cada parte al procesador que gestiona su tipo. Normalmente es un [Enrutador basado en contenido](../enrutador-basado-en-contenido/) indexado por un campo como el tipo de producto.
3. **Procesadores**: cada uno procesa sus partes y responde a un canal de resultados compartido, conservando los metadatos de correlación.
4. **Agregador**: reúne los resultados por identificador de correlación, decide cuándo el conjunto está completo (todas las partes respondieron, o pasó la fecha límite) y los combina en un mensaje saliente.

Los participantes son el mensaje compuesto de entrada, el divisor, el enrutador, los procesadores especializados, el canal de resultados, el agregador y el mensaje compuesto de salida.

La característica que lo define, y la diferencia con la [Dispersión-recolección](../dispersión-recolección/), es lo que recibe cada procesador. En un procesador de mensajes compuesto, cada procesador recibe una parte distinta del mensaje, elegida por contenido. En la dispersión-recolección, varios procesadores reciben la misma solicitud y compiten o aportan respuestas. Contrástalo también con una [Hoja de ruta](../hoja-de-ruta/), donde un mensaje visita varios procesadores en secuencia, y con un [Gestor de procesos](../gestor-de-procesos/), que decide el siguiente paso de forma dinámica según los resultados intermedios.

## Estructura

```mermaid
flowchart LR
    IN[(orders-to-validate)] --> S[[Splitter]]
    S --> R{Content-Based Router}
    R -->|physical| INV[Inventory service]
    R -->|digital| LIC[License server]
    R -->|gift card| GC[Gift card issuer]
    INV --> RES[(line-results)]
    LIC --> RES
    GC --> RES
    RES --> A[[Aggregator]]
    A --> OUT[(validated-orders)]
```

Llega un pedido y se divide en líneas. El enrutador envía las líneas físicas a inventario, las líneas digitales al servidor de licencias y las líneas de tarjetas de regalo al emisor. Cada procesador responde en un canal de resultados común con el ID del pedido y la posición de la línea. El agregador espera hasta que cada línea del pedido tenga un resultado, o pase la fecha límite, y publica un pedido validado. Todo lo que hay entre `orders-to-validate` y `validated-orders` es invisible para el servicio de pedidos.

## Ejemplo

En un sistema basado en un broker, cada caja del diagrama es un componente separado, y lo construirías a partir de los ejemplos de [Divisor](../divisor/) y [Agregador](../agregador/) en sus propias páginas. Muchos equipos empiezan en cambio con una versión dentro del proceso, donde las partes se procesan de forma concurrente con promesas y los «canales» son llamadas a funciones. La estructura es la misma, y pasar a colas después es sobre todo cuestión de conexiones. Aquí está esa versión como una clase reutilizable.

```typescript
export type PartProcessor<P, R> = (part: P, signal: AbortSignal) => Promise<R>;

export interface ComposedOptions<M, P, R, O> {
  split: (message: M) => P[];
  route: (part: P) => string;
  processors: Readonly<Record<string, PartProcessor<P, R>>>;
  onPartFailure: (part: P, error: unknown) => R; // turn a failure into a result, so one bad part cannot sink the rest
  aggregate: (message: M, results: R[]) => O;
  partTimeoutMs: number;
  maxConcurrency: number;
}

export class ComposedMessageProcessor<M, P, R, O> {
  constructor(private readonly options: ComposedOptions<M, P, R, O>) {}

  async process(message: M): Promise<O> {
    const parts = this.options.split(message);
    const results = new Array<R>(parts.length);
    let nextIndex = 0;

    const worker = async (): Promise<void> => {
      while (nextIndex < parts.length) {
        const index = nextIndex++;
        const part = parts[index];
        results[index] = await this.processPart(part);
      }
    };

    const workers = Array.from({ length: Math.min(this.options.maxConcurrency, parts.length) }, worker);
    await Promise.all(workers);
    return this.options.aggregate(message, results); // results keep the original part order
  }

  private async processPart(part: P): Promise<R> {
    const destination = this.options.route(part);
    const processor = this.options.processors[destination];
    if (!processor) return this.options.onPartFailure(part, new Error(`no processor for route "${destination}"`));
    try {
      return await processor(part, AbortSignal.timeout(this.options.partTimeoutMs));
    } catch (error) {
      return this.options.onPartFailure(part, error);
    }
  }
}
```

Ahora la validación de pedidos construida sobre ella. El enrutador se indexa por el tipo de producto, cada procesador adapta un sistema externo y el agregador decide si el pedido como un todo es aceptable.

```typescript
type ProductKind = "physical" | "digital" | "gift-card";

interface OrderLine { lineId: string; sku: string; kind: ProductKind; quantity: number; amountCents?: number }
interface Order { orderId: string; customerId: string; country: string; lines: OrderLine[] }

interface LineCheck {
  lineId: string;
  status: "available" | "unavailable" | "unknown";
  detail?: string;
  etaDays?: number;
}

interface OrderValidation {
  orderId: string;
  decision: "accept" | "reject" | "review";
  lines: LineCheck[];
}

declare const inventory: { reserveCheck(sku: string, qty: number, country: string, signal: AbortSignal): Promise<{ inStock: boolean; etaDays: number }> };
declare const licenses: { canIssue(sku: string, qty: number, country: string, signal: AbortSignal): Promise<boolean> };
declare const giftCards: { validateDenomination(sku: string, amountCents: number, signal: AbortSignal): Promise<boolean> };

type LinePart = { order: Pick<Order, "orderId" | "country">; line: OrderLine };

const validateOrder = new ComposedMessageProcessor<Order, LinePart, LineCheck, OrderValidation>({
  split: (order) => order.lines.map((line) => ({ order: { orderId: order.orderId, country: order.country }, line })),
  route: ({ line }) => line.kind,
  processors: {
    physical: async ({ order, line }, signal) => {
      const result = await inventory.reserveCheck(line.sku, line.quantity, order.country, signal);
      return { lineId: line.lineId, status: result.inStock ? "available" : "unavailable", etaDays: result.etaDays };
    },
    digital: async ({ order, line }, signal) => ({
      lineId: line.lineId,
      status: (await licenses.canIssue(line.sku, line.quantity, order.country, signal)) ? "available" : "unavailable",
      detail: "license availability depends on country",
    }),
    "gift-card": async ({ line }, signal) => ({
      lineId: line.lineId,
      status: (await giftCards.validateDenomination(line.sku, line.amountCents ?? 0, signal)) ? "available" : "unavailable",
    }),
  },
  onPartFailure: ({ line }, error) => ({ lineId: line.lineId, status: "unknown", detail: String(error) }),
  aggregate: (order, lines) => ({
    orderId: order.orderId,
    lines,
    decision: lines.some((l) => l.status === "unavailable")
      ? "reject"
      : lines.some((l) => l.status === "unknown")
        ? "review"
        : "accept",
  }),
  partTimeoutMs: 1_500,
  maxConcurrency: 8,
});

export async function onOrderSubmitted(order: Order): Promise<OrderValidation> {
  const validation = await validateOrder.process(order);
  if (validation.decision === "review") console.warn("order needs manual review", validation);
  return validation;
}
```

Observa cómo los procesadores nunca ven el pedido completo, solo la línea y los dos campos que necesitan. Los resultados desconocidos, por tiempos de espera agotados o por un tipo de producto sin asignar, se vuelven una decisión explícita de «revisión» en lugar de una caída o una aceptación silenciosa.

## Cuándo usarlo

- Un mensaje contiene varios elementos, y elementos distintos deben ser procesados por sistemas o servicios distintos.
- El resto del flujo debería ver un resultado combinado, como si un solo paso hubiera procesado el mensaje.
- Los elementos pueden procesarse de forma independiente e, idealmente, en paralelo.
- Esperas que aparezcan nuevos tipos de elementos y quieres agregarlos registrando una ruta y un procesador.
- Quieres reutilizar la misma lógica de «revisa cada línea con su dueño» en varios flujos.

## Cuándo no usarlo

- Todos los elementos van al mismo procesador. Un [Divisor](../divisor/) con [Consumidores en competencia](../consumidores-en-competencia/) y un agregador basta; no hay nada que enrutar.
- La misma solicitud debe ir a varios procesadores que la responden cada uno, por ejemplo, para obtener cotizaciones de precio en competencia. Eso es [Dispersión-recolección](../dispersión-recolección/).
- Los pasos de procesamiento dependen unos de otros o deben ejecutarse en secuencia. Usa una [Hoja de ruta](../hoja-de-ruta/) o un [Gestor de procesos](../gestor-de-procesos/).
- Las partes divididas nunca necesitan volver a combinarse. Quita el agregador y solo divide y enruta.
- Estás montando un modelo de lectura para una sola respuesta síncrona de API a partir de varios servicios. La [Composición de API](../composición-de-api/) es el mejor nombre y el mejor ajuste, sin estado de agregación durable.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Quienes llaman ven un solo paso con un resultado | Tres piezas móviles (dividir, enrutar, agregar) que construir, desplegar y supervisar |
| Cada procesador recibe solo las partes que entiende | La latencia total está acotada por la parte más lenta, más el coste de agregar |
| Las partes se ejecutan en paralelo, aisladas de los fallos de las demás | Los resultados parciales deben expresarse y gestionarse de forma explícita |
| Los nuevos tipos de elementos significan una ruta y un procesador nuevos, nada más | La correlación, los tiempos de espera y el estado del agregador agregan complejidad operativa |
| Reutilizable entre flujos que necesitan el mismo procesamiento compuesto | La depuración abarca varios componentes a menos que la traza siga el ID de correlación |

La tensión central está entre el encapsulamiento y la visibilidad. El valor del patrón es que oculta un reparto y una reunión detrás de una interfaz, así que quien llama ve entrar un mensaje y salir un mensaje. Ese mismo ocultamiento hace fácil olvidar que una sola llamada de «validar pedido» depende de tres sistemas, cada uno de los cuales puede estar lento o caído. Expón las partes en tu observabilidad aunque las ocultes en tus interfaces: etiqueta cada parte con el ID de correlación del padre, rastrea a través de la división y haz de «parcial» un resultado explícito que quien llama deba gestionar.

## Notas de implementación

- **Decide si va dentro del proceso o distribuido.** La versión dentro del proceso de arriba es simple y rápida, pero su estado vive en memoria mientras dura la llamada. La versión basada en un broker sobrevive a los reinicios y escala los procesadores de forma independiente, a costa de un estado de agregador durable y de la fontanería de correlación.
- **Mantén determinista el orden de los resultados.** Guarda cada resultado en el índice de su parte, u ordena por número de secuencia en el agregador, para que la salida no dependa de qué procesador terminó primero.
- **Convierte los fallos en resultados.** Una parte que falla o agota su tiempo de espera debería producir un resultado tipado de «desconocido», para que el agregador pueda completarse y quien llama pueda decidir. Lanzar una excepción desde una parte no debería descartar las demás.
- **Acota la concurrencia.** Un pedido con 400 líneas no debe abrir 400 conexiones simultáneas al servicio de inventario. El ejemplo usa un grupo pequeño de trabajadores por esa razón.
- **Enruta los tipos desconocidos a algún lugar visible.** Un elemento sin procesador que coincida debería producir un resultado de fallo explícito o ir a un [Canal de mensajes inválidos](../canal-de-mensajes-inválidos/), nunca desaparecer.
- **Prueba las tres partes por separado.** Dividir, enrutar y agregar son cada una funciones puras sobre datos simples. Pruébalas directamente y luego prueba la composición con procesadores falsos que fallan, se cuelgan y tienen éxito.

## Usos conocidos

- Apache Camel documenta el Composed Message Processor y lo implementa con su procesador `split` más una estrategia de agregación que construye la respuesta combinada a partir de las partes procesadas.
- Los flujos de Spring Integration combinan comúnmente un divisor, un enrutador y un agregador, apoyándose en los encabezados de secuencia que aplica el divisor para la correlación.
- El estado Map de AWS Step Functions, con un estado Choice dentro de la iteración, implementa la misma forma de dividir-enrutar-agregar como un flujo de trabajo, con los resultados de todas las iteraciones reunidos en un array.
- Hohpe y Woolf lo usan en su ejemplo de procesamiento de pedidos, donde cada artículo del pedido se valida contra el sistema de inventario responsable de ese tipo de artículo.

## Patrones relacionados

- [Divisor](../divisor/): la primera etapa; rompe el mensaje en partes.
- [Enrutador basado en contenido](../enrutador-basado-en-contenido/): la etapa intermedia; envía cada parte a su procesador.
- [Agregador](../agregador/): la última etapa; vuelve a montar los resultados en un mensaje.
- [Dispersión-recolección](../dispersión-recolección/): envía el mismo mensaje a varios procesadores en lugar de partes distintas a procesadores distintos.
- [Hoja de ruta](../hoja-de-ruta/): procesa un mensaje a través de varios pasos en secuencia.
- [Gestor de procesos](../gestor-de-procesos/): coordina flujos de varios pasos cuyo siguiente paso depende de los resultados anteriores.
- [Composición de API](../composición-de-api/): el primo síncrono, del lado de las consultas, que se usa para construir una respuesta de API a partir de varios servicios.
- [Identificador de correlación](../identificador-de-correlación/): liga cada parte y cada resultado con el mensaje original.

## Referencias y lecturas adicionales

- Gregor Hohpe y Bobby Woolf, *Enterprise Integration Patterns: Designing, Building, and Deploying Messaging Solutions*, Addison-Wesley, 2003. El patrón «Composed Message Processor». <https://www.informit.com/store/enterprise-integration-patterns-designing-building-9780321200686>
- Gregor Hohpe y Bobby Woolf, «Composed Message Processor», sitio web de Enterprise Integration Patterns. <https://www.enterpriseintegrationpatterns.com/patterns/messaging/DistributionAggregate.html>
- Gregor Hohpe y Bobby Woolf, «Splitter», sitio web de Enterprise Integration Patterns. El ejemplo de pedidos sobre el que se construye este patrón. <https://www.enterpriseintegrationpatterns.com/patterns/messaging/Sequencer.html>
- Documentación de Apache Camel, «Composed Message Processor». <https://camel.apache.org/components/latest/eips/composed-message-processor.html>
- Referencia de Spring Integration, «Splitter» y «Aggregator». <https://docs.spring.io/spring-integration/reference/splitter.html>
- Documentación de AWS, «Map workflow state», AWS Step Functions Developer Guide. <https://docs.aws.amazon.com/step-functions/latest/dg/state-map.html>
- Chris Richardson, «Pattern: API Composition», microservices.io. <https://microservices.io/patterns/data/api-composition.html>
- Claus Ibsen y Jonathan Anstey, *Camel in Action*, 2.ª edición, Manning, 2018. <https://www.manning.com/books/camel-in-action-second-edition>
