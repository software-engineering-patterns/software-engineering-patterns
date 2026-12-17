---
title: Divisor
slug: divisor
category: enterprise-integration
kind: pattern
summary: Rompe un mensaje que contiene varios elementos en una serie de mensajes más pequeños, uno por elemento, para que cada uno pueda procesarse por separado.
aliases:
  - Divisor de mensajes
  - Divisor iterativo
  - Splitter
  - Message Splitter
  - Iterating Splitter
tags:
  - messaging
  - routing
  - integration
  - batch
related:
  - agregador
  - secuencia-de-mensajes
  - procesador-de-mensajes-compuesto
  - identificador-de-correlación
  - lista-de-destinatarios
  - filtro-de-contenido
  - comprobante-de-reclamo
  - receptor-idempotente
---
# Divisor

## Resumen

Un divisor toma un mensaje compuesto, como un pedido con veinte partidas o un archivo con cincuenta mil registros de pago, y publica un mensaje separado por cada elemento. Cada mensaje nuevo lleva suficiente contexto para procesarse de forma independiente, más metadatos (un identificador de correlación, una posición y un recuento o una bandera de «último») que permiten que un paso posterior vuelva a juntar los resultados. Es la primera mitad de la combinación más común en la integración basada en mensajes: dividir, procesar, agregar.

## También conocido como

Divisor de mensajes (message splitter). Hohpe y Woolf llaman divisor iterativo (iterating splitter) a la variante común que recorre una colección dentro del mensaje, y divisor estático (static splitter) a un divisor que siempre corta un mensaje en el mismo conjunto fijo de partes. En el procesamiento de flujos, la misma operación es un «flat map».

## Intención

Permitir que los componentes posteriores trabajen con un elemento a la vez, a su propio ritmo y posiblemente en paralelo, aunque los elementos hayan llegado empaquetados juntos en un solo mensaje.

## Problema

Una tienda en línea recibe los pedidos como mensajes individuales. Un pedido típico tiene un encabezado (cliente, dirección de envío, referencia de pago) y una lista de partidas. La preparación de pedidos, sin embargo, trabaja por artículo: cada artículo puede enviarse desde un almacén distinto, necesita su propia reserva de inventario y puede quedar pendiente por falta de existencias mientras el resto del pedido sale.

Si el servicio de preparación de pedidos recibe el pedido completo, tiene que recorrer los artículos por su cuenta. Ahora un servicio es dueño de la lógica de cada almacén. Una reserva que falla hace fallar todo el mensaje, así que el broker lo vuelve a entregar y los artículos que ya tuvieron éxito se reservan dos veces, a menos que agregues contabilidad. Un pedido de 400 artículos de un cliente mayorista tarda minutos en procesarse mientras los pedidos pequeños esperan detrás. Y no puedes escalar el procesamiento de artículos entre varios consumidores, porque la unidad de trabajo que ve el broker es el pedido.

La misma forma aparece en todas partes: un banco envía un archivo de liquidación con miles de transacciones; un proveedor envía una fuente de catálogo con cada producto; una API acepta una solicitud por lotes con cien comandos. El mensaje es la unidad de transporte, pero es la unidad de trabajo equivocada.

## Contexto y fuerzas

- **Las unidades de transporte y las unidades de trabajo difieren.** Los emisores agrupan por eficiencia; los receptores quieren tareas pequeñas e independientes.
- **Cada elemento necesita algo de contexto compartido.** Una partida sin el cliente y la dirección de envío no sirve de nada más adelante, pero copiar el pedido completo en cada parte desperdicia espacio.
- **A menudo los resultados tienen que volver a juntarse.** El cliente recibe un correo de confirmación, no veinte, así que las partes deben poder correlacionarse después.
- **Los fallos deberían aislarse.** Un registro malo en un archivo de cincuenta mil no debería bloquear los otros 49 999.
- **Las entradas grandes pueden no caber en memoria.** Un archivo de varios gigabytes debe dividirse como un flujo, sin conocer de antemano el recuento final.
- **Dividir no es atómico.** Si el divisor se cae después de publicar doce de veinte partes, un reintento no debe crear una segunda copia de las primeras doce.

## Solución

Inserta un divisor entre el productor del mensaje compuesto y los consumidores de sus elementos. Para cada mensaje entrante, el divisor:

1. **Extrae los elementos**: las partidas, los registros o los subdocumentos que forman la unidad de trabajo.
2. **Construye un mensaje por elemento**, copiando el contexto compartido que necesita cada elemento (por ejemplo, el ID del cliente y la dirección de envío) y dejando fuera el resto.
3. **Estampa los metadatos de secuencia**: un [Identificador de correlación](../identificador-de-correlación/) que apunta de vuelta al mensaje original, la posición del elemento y el recuento total o una bandera de «último elemento». Son los mismos metadatos que usa una [Secuencia de mensajes](../secuencia-de-mensajes/).
4. **Le da a cada parte una identidad determinista**, como `orderId:lineNumber`, para que si la división se reintenta, los receptores posteriores que aplican el patrón [Receptor idempotente](../receptor-idempotente/) reconozcan los duplicados.
5. **Publica las partes** en un canal de salida, desde el cual pueden enrutarse, procesarse en paralelo por [Consumidores en competencia](../consumidores-en-competencia/) o enviarse a destinos distintos.

Los participantes son:

- **Mensaje compuesto**: la entrada, que contiene una colección o varias partes distintas.
- **Divisor**: conoce la estructura de la entrada y cómo cortarla.
- **Mensajes parte**: autocontenidos, cada uno con su propio cuerpo y sus metadatos de secuencia.
- **Procesadores posteriores**: trabajan con una parte a la vez.
- **Agregador** (a menudo): vuelve a montar los resultados usando los metadatos de correlación y de secuencia.

Un divisor se distingue de un [Filtro de contenido](../filtro-de-contenido/), que quita campos y conserva un mensaje, y de una [Lista de destinatarios](../lista-de-destinatarios/), que copia el mensaje completo a varios lugares. Un divisor produce varios mensajes distintos a partir de uno.

## Estructura

```mermaid
flowchart LR
    O[Order service] --> IN[(orders)]
    IN --> S[[Splitter]]
    S -->|line 1 of 3| OUT[(order-lines)]
    S -->|line 2 of 3| OUT
    S -->|line 3 of 3| OUT
    OUT --> W1[Fulfillment worker]
    OUT --> W2[Fulfillment worker]
    W1 --> R[(line-results)]
    W2 --> R
    R --> A[[Aggregator]]
    A --> C[Order confirmation]
```

Un pedido con tres líneas llega por el canal `orders`. El divisor publica tres mensajes de línea, cada uno etiquetado con el ID del pedido, su posición y el total de tres. Varios trabajadores de preparación de pedidos compiten por esos mensajes, así que las líneas se reservan en paralelo. Los resultados fluyen hacia un [Agregador](../agregador/) que espera hasta haber visto tres resultados del pedido y luego produce una confirmación. El agregador es opcional; si nada necesita una respuesta combinada, las partes divididas simplemente siguen su camino.

## Ejemplo

El ejemplo muestra dos divisores. El primero es un divisor iterativo para pedidos, donde todo el mensaje está en memoria y el recuento se conoce. El segundo es un divisor en flujo para un archivo de liquidación, donde el recuento no se conoce hasta el final, así que cada parte lleva una bandera de «último» en su lugar.

```typescript
export interface Envelope<T> {
  messageId: string;
  correlationId: string;
  sequence?: { position: number; size?: number; last: boolean };
  body: T;
}

interface Address { line1: string; city: string; postalCode: string; country: string }
interface OrderLine { lineNumber: number; sku: string; quantity: number; unitPriceCents: number }
interface Order {
  orderId: string;
  customerId: string;
  shipTo: Address;
  paymentReference: string;
  lines: OrderLine[];
}

// What fulfillment needs per line: the line plus a little shared context.
export interface LineFulfillmentTask {
  orderId: string;
  customerId: string;
  shipTo: Address;
  line: OrderLine;
}

export function splitOrder(message: Envelope<Order>): Envelope<LineFulfillmentTask>[] {
  const { orderId, customerId, shipTo, lines } = message.body;
  if (lines.length === 0) return [];

  return lines.map((line, index) => ({
    messageId: `${orderId}:line:${line.lineNumber}`, // deterministic, so a retried split is deduplicated downstream
    correlationId: orderId,
    sequence: { position: index + 1, size: lines.length, last: index === lines.length - 1 },
    body: { orderId, customerId, shipTo, line },
  }));
}
```

El divisor en flujo usa un generador asíncrono. Retiene un registro para poder saber si el actual es el último, que es como se fija una bandera de «último» sin conocer el total de antemano.

```typescript
export interface SettlementRecord {
  transactionId: string;
  merchantId: string;
  amountCents: number;
  currency: string;
}

function parseSettlementLine(line: string): SettlementRecord {
  const [transactionId, merchantId, amount, currency] = line.split(",");
  if (!transactionId || !merchantId || !amount || !currency) {
    throw new Error(`malformed settlement line: ${line}`);
  }
  return { transactionId, merchantId, amountCents: Number.parseInt(amount, 10), currency };
}

export async function* splitSettlementFile(
  batchId: string,
  lines: AsyncIterable<string>,
): AsyncGenerator<Envelope<SettlementRecord>> {
  let pending: SettlementRecord | undefined;
  let position = 0;

  for await (const raw of lines) {
    if (raw.trim() === "" || raw.startsWith("#")) continue;
    const record = parseSettlementLine(raw);
    if (pending) yield toPart(batchId, pending, ++position, false);
    pending = record;
  }
  if (pending) yield toPart(batchId, pending, ++position, true);
}

function toPart(batchId: string, record: SettlementRecord, position: number, last: boolean): Envelope<SettlementRecord> {
  return {
    messageId: `${batchId}:${record.transactionId}`,
    correlationId: batchId,
    sequence: { position, last },
    body: record,
  };
}
```

Uso: el divisor de pedidos se ejecuta dentro de un manejador de mensajes, y el divisor de archivos transmite desde el almacenamiento de objetos hacia el broker sin tener nunca el archivo completo.

```typescript
declare function publish(channel: string, message: Envelope<unknown>): Promise<void>;
declare function readLines(objectKey: string): AsyncIterable<string>;

export async function onOrderPlaced(message: Envelope<Order>): Promise<void> {
  const parts = splitOrder(message);
  // Publish sequentially to keep ordering simple; a retry republishes the same deterministic IDs.
  for (const part of parts) await publish("order-lines", part);
}

export async function onSettlementFileArrived(objectKey: string, batchId: string): Promise<number> {
  let count = 0;
  for await (const part of splitSettlementFile(batchId, readLines(objectKey))) {
    await publish("settlement-records", part);
    count++;
  }
  return count;
}
```

Observa lo que se copia en cada tarea de línea: el ID del pedido, el ID del cliente y la dirección de envío, porque preparación de pedidos los necesita. La referencia de pago se deja fuera, porque preparación de pedidos no la necesita, y cada campo que copias es un campo que puede quedar obsoleto o filtrarse.

## Cuándo usarlo

- Un mensaje empaqueta varios elementos que los pasos posteriores deben procesar uno a la vez.
- Los elementos necesitan un tratamiento distinto o destinos distintos, por ejemplo, artículos que se envían desde almacenes distintos.
- Quieres procesar los elementos en paralelo entre varios consumidores, o aislar los fallos para que un elemento malo no haga fallar el lote.
- Llega un archivo o un lote grande que debería alimentarse de forma incremental, como un flujo, a un sistema dirigido por mensajes.
- Tienes previsto volver a montar los resultados después con un [Agregador](../agregador/), posiblemente como parte de un [Procesador de mensajes compuesto](../procesador-de-mensajes-compuesto/).

## Cuándo no usarlo

- Los elementos solo tienen significado juntos, por ejemplo, los lados de débito y crédito de un asiento contable. Dividirlos invita al procesamiento parcial de algo que debe ser atómico.
- El sistema posterior ya acepta lotes de forma eficiente, como una inserción masiva en la base de datos o una API masiva. Dividir y luego volver a agrupar solo agrega coste adicional.
- El mensaje es grande solo por un adjunto. Usa en su lugar un [Comprobante de reclamo](../comprobante-de-reclamo/) para sacar la carga del mensaje.
- Quieres descartar campos irrelevantes, no crear varios mensajes. Eso es un [Filtro de contenido](../filtro-de-contenido/).
- Quieres enviar el mismo mensaje completo a varios lugares. Eso es una [Lista de destinatarios](../lista-de-destinatarios/) o un [Canal de publicación-suscripción](../canal-de-publicación-suscripción/).

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Unidades de trabajo pequeñas e independientes que pueden reintentarse de forma individual | Más mensajes, más carga en el broker y más coste adicional por mensaje |
| Habilita el procesamiento en paralelo con consumidores en competencia | El orden entre las partes se pierde a menos que agregues un [Resecuenciador](../resecuenciador/) |
| Los fallos quedan aislados en el elemento que las causó | Volver a armar necesita metadatos de correlación y un agregador con estado |
| Las divisiones en flujo gestionan entradas más grandes que la memoria | Las divisiones parciales después de una caída deben hacerse seguras con IDs deterministas |
| Cada parte lleva solo el contexto que necesita | El contexto copiado puede desviarse del origen y debe elegirse con cuidado |

La tensión central está entre la independencia y la coherencia. Dividir te compra paralelismo y aislamiento de fallas, pero rompe la frontera transaccional natural del mensaje original: una vez que veinte partidas están en tránsito por separado, «el pedido» solo existe como un ID de correlación. Si el negocio necesita un resultado de todo o nada, necesitarás un agregador que detecte los conjuntos incompletos y posiblemente una [Saga](../saga/) o pasos de compensación para deshacer el trabajo parcial. Divide cuando los elementos son genuinamente independientes a nivel de negocio, no solo porque estén físicamente separados en los datos.

## Notas de implementación

- **Estampa siempre los metadatos de secuencia, aunque hoy nada vuelva a armar.** Agregarlos después implica cambiar cada consumidor. Un ID de correlación, una posición y un tamaño o una bandera de último cuestan unos cuantos bytes.
- **Haz deterministas los IDs de los hijos.** Derívalos del ID del padre y de una clave estable del elemento, no de un UUID aleatorio. Eso convierte una división reintentada en duplicados inofensivos en lugar de trabajo doble.
- **Gestiona de forma explícita el caso vacío.** Un pedido con cero líneas produce cero partes, así que un agregador que espera «tamaño» partes nunca se disparará. Envía un solo mensaje marcador de «vacío» u omite la agregación para ese mensaje.
- **Decide qué hacer con los elementos malos.** En una división en flujo, un registro mal formado puede abortar toda la división o enrutarse a un [Canal de mensajes inválidos](../canal-de-mensajes-inválidos/) mientras el resto continúa. El ejemplo lanza una excepción; las fuentes de producción normalmente lo desvían.
- **Cuida la frontera transaccional.** Si consumir la entrada y publicar las partes no ocurren en una transacción, usa una [Bandeja de salida transaccional](../bandeja-de-salida-transaccional/) o apóyate en consumidores idempotentes que toleren las reproducciones.
- **Variante: divisiones jerárquicas.** Las estructuras anidadas (pedido, luego grupos de envío, luego líneas) pueden dividirse por etapas. Conserva una cadena de correlación para que cada nivel pueda volver a montarse a su vez.
- **Pruebas.** Dividir normalmente es una función pura de un mensaje a una lista. Pruébala como tal: recuento, posiciones, bandera de último, contexto copiado, y los casos vacío y de un solo elemento.

## Usos conocidos

- El procesador `split` de Apache Camel admite flujos, procesamiento en paralelo y una estrategia de agregación opcional, y fija en cada parte encabezados como `CamelSplitIndex`, `CamelSplitSize` y `CamelSplitComplete`.
- Los divisores de Spring Integration aplican por defecto los detalles de secuencia (encabezados de ID de correlación, número de secuencia y tamaño de secuencia) que entienden sus agregadores y resecuenciadores.
- El estado Map de AWS Step Functions ejecuta un conjunto de pasos para cada elemento de un array de entrada, y su modo distribuido puede iterar sobre conjuntos de datos grandes guardados en Amazon S3.
- Los procesadores de flujos como Kafka Streams y Apache Flink exponen la misma idea como una operación `flatMap` que convierte un registro en cero o más registros.

## Patrones relacionados

- [Agregador](../agregador/): el inverso; reúne de vuelta los mensajes relacionados en uno.
- [Secuencia de mensajes](../secuencia-de-mensajes/): divide una sola carga grande para transportarla y la vuelve a montar en el receptor, mientras que un divisor crea unidades de trabajo independientes.
- [Procesador de mensajes compuesto](../procesador-de-mensajes-compuesto/): divisor, enrutador y agregador combinados para procesar un mensaje compuesto.
- [Identificador de correlación](../identificador-de-correlación/): los metadatos que ligan las partes con su padre.
- [Lista de destinatarios](../lista-de-destinatarios/): copia un mensaje completo a varios destinos en lugar de cortarlo en partes.
- [Filtro de contenido](../filtro-de-contenido/): reduce un mensaje a menos campos en lugar de producir varios mensajes.
- [Comprobante de reclamo](../comprobante-de-reclamo/): gestiona los mensajes grandes guardando la carga, no dividiéndola.
- [Receptor idempotente](../receptor-idempotente/): hace inofensivas las partes duplicadas de una división reintentada.

## Referencias y lecturas adicionales

- Gregor Hohpe y Bobby Woolf, *Enterprise Integration Patterns: Designing, Building, and Deploying Messaging Solutions*, Addison-Wesley, 2003. El patrón «Splitter», incluidos los divisores iterativos y estáticos. <https://www.informit.com/store/enterprise-integration-patterns-designing-building-9780321200686>
- Gregor Hohpe y Bobby Woolf, «Splitter», sitio web de Enterprise Integration Patterns. <https://www.enterpriseintegrationpatterns.com/patterns/messaging/Sequencer.html>
- Gregor Hohpe y Bobby Woolf, «Message Sequence», sitio web de Enterprise Integration Patterns. <https://www.enterpriseintegrationpatterns.com/patterns/messaging/MessageSequence.html>
- Documentación de Apache Camel, «Split». <https://camel.apache.org/components/latest/eips/split-eip.html>
- Referencia de Spring Integration, «Splitter». <https://docs.spring.io/spring-integration/reference/splitter.html>
- Documentación de AWS, «Map workflow state», AWS Step Functions Developer Guide. <https://docs.aws.amazon.com/step-functions/latest/dg/state-map.html>
- Claus Ibsen y Jonathan Anstey, *Camel in Action*, 2.ª edición, Manning, 2018. <https://www.manning.com/books/camel-in-action-second-edition>
- Wikipedia, «Batch processing». <https://en.wikipedia.org/wiki/Batch_processing>
