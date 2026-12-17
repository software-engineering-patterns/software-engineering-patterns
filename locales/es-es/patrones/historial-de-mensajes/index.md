---
title: Historial de mensajes
slug: historial-de-mensajes
category: enterprise-integration
kind: pattern
summary: Adjunta a cada mensaje una lista de cada componente por el que ha pasado, para que puedas rastrear, depurar y auditar su camino por un sistema débilmente acoplado.
aliases:
  - Rastro de mensajes
  - Lista de saltos
  - Message History
  - Message trail
  - Hop list
tags:
  - messaging
  - system-management
  - observability
  - debugging
related:
  - escucha-de-línea
  - almacén-de-mensajes
  - rastreo-distribuido
  - identificador-de-correlación
  - hoja-de-ruta
  - agregador
  - envoltura-de-sobre
  - agregación-de-registros
---
# Historial de mensajes

## Resumen

El historial de mensajes agrega un registro pequeño y creciente al encabezado de cada mensaje: cada componente que procesa el mensaje, empezando por el que lo creó, agrega una entrada con su nombre. Cuando algo sale mal, el propio mensaje te dice por dónde ha pasado. El patrón recupera parte de la visibilidad que quita el acoplamiento débil, sin hacer que los emisores y los receptores sepan unos de otros.

## También conocido como

Rastro de mensajes (message trail) o lista de saltos (hop list). La idea es anterior a la mensajería empresarial: el correo electrónico lleva desde hace mucho un encabezado `Received:` por cada retransmisor por el que pasa, y los proxies HTTP se agregan a sí mismos al encabezado `Via`.

## Intención

Hacer visible, a partir del propio mensaje, el camino que tomó un mensaje por un sistema de mensajería distribuido, para apoyar la depuración, el análisis de impacto, la detección de ciclos y la auditoría.

## Problema

Un servicio de facturación empieza a recibir mensajes `InvoiceRequested` con importes de impuestos desfasados por unos cuantos céntimos. El mensaje en su canal de entrada es solo un documento: un ID de pedido, partidas, totales. No dice qué componentes lo produjeron. En este sistema, un pedido puede pasar por un traductor regional, uno de tres enriquecedores de impuestos según el país, un agregador que combina envíos parciales y, a veces, una herramienta de corrección manual que usa operaciones. Cada uno de ellos publica en un canal y se olvida del mensaje.

Ese acoplamiento débil es el punto de la mensajería. El receptor no necesita saber quién envió el mensaje, y el emisor no necesita saber quién lo recibe. Pero ahora necesitas exactamente ese conocimiento. ¿Qué enriquecedor de impuestos procesó esta factura? ¿Pasó por la herramienta de corrección? ¿El agregador la combinó con un envío parcial obsoleto? Sin un registro, te quedas correlacionando marcas de tiempo entre cinco juegos de logs, si es que siquiera comparten un ID.

La misma ceguera duele de otras formas. Antes de cambiar el formato de `OrderPlaced`, quieres saber qué componentes lo tocan alguna vez. Y si un error de enrutamiento manda mensajes a dar vueltas en un ciclo, quieres que el mensaje note que ha visitado el mismo enrutador doce veces.

## Contexto y fuerzas

- **El acoplamiento débil oculta los caminos.** Los componentes no conocen a sus vecinos, así que nadie tiene el panorama completo de la ruta de un mensaje.
- **Los logs están dispersos.** Cada componente registra de forma local, posiblemente en formatos y con periodos de retención distintos, y puede que no compartan un identificador.
- **El mensaje viaja con su contexto.** Cualquier información que viaje en el mensaje llega de forma automática a cada componente posterior y al receptor final.
- **Los encabezados tienen límites de tamaño.** Los brokers limitan el tamaño de los encabezados, y un historial que crece sin límite tarde o temprano romperá la entrega.
- **El historial es dato de control, no dato de negocio.** Mezclarlo en el cuerpo acopla los esquemas de negocio con preocupaciones de infraestructura.
- **Los mensajes se dividen y se fusionan.** Un divisor produce muchos mensajes a partir de uno; un agregador produce uno a partir de muchos. Una lista plana no puede capturar fielmente una fusión.

## Solución

Adjunta al mensaje un historial de mensajes: una lista de todos los componentes por los que pasó el mensaje desde su origen. Cada componente que procesa el mensaje, incluido el que lo origina, agrega una entrada. Guarda el historial en el encabezado del mensaje, porque es información de control a nivel de sistema, separada de los datos de la aplicación en el cuerpo.

Cada entrada normalmente registra:

- **Componente**: un nombre estable, como `tax-enricher-eu`.
- **Tipo**: qué tipo de paso fue (enrutador, traductor, enriquecedor, agregador, extremo).
- **Instancia**: qué instancia en ejecución lo procesó, por ejemplo, el nombre de un host o de un pod.
- **Marca de tiempo**: cuándo procesó el componente el mensaje.

Cuando un [Agregador](../agregador/) combina varios mensajes, cada uno con su propio historial, tienes dos opciones, como señalan Hohpe y Woolf. Guardar el historial como un árbol, para que la entrada del agregado contenga los historiales de todas sus entradas. O mantener una lista simple y continuar solo un historial, normalmente el del mensaje que completó el agregado, apoyándote en los IDs de correlación para el resto.

Los participantes son:

- **Originador**: crea el mensaje y la primera entrada del historial.
- **Componentes intermedios**: enrutadores, traductores, enriquecedores y agregadores que agregan cada uno una entrada antes de publicar.
- **Encabezado de historial**: la lista (o el árbol) serializada que viaja con el mensaje.
- **Consumidores del historial**: el receptor final, los manejadores de errores, un [Almacén de mensajes](../almacén-de-mensajes/) o una herramienta de depuración.

## Estructura

```mermaid
flowchart LR
    O[Order service] -->|history: order-service| T[Regional translator]
    T -->|"history: order-service, translator-us"| E[Tax enricher US]
    E -->|"history: ..., tax-enricher-us"| A[Shipment aggregator]
    A -->|"history: ..., aggregator (with child histories)"| I[Invoicing service]
    I -. on error .-> DLQ[(dead letters, history attached)]
```

Cada flecha es un canal, y cada etiqueta muestra el encabezado de historial tal como sale de ese componente. Para cuando la solicitud de factura llega al servicio de facturación, su encabezado lista cada paso que tomó, incluido el enriquecedor de impuestos específico. Si facturación rechaza el mensaje, el historial viaja con él al canal de mensajes muertos, así que quien investigue ve todo el camino de una vez.

## Ejemplo

Una pequeña biblioteca en TypeScript para leer y agregar al historial. Hace cumplir un tope de tamaño, admite historiales anidados para la agregación y detecta ciclos.

```typescript
export interface HistoryEntry {
  component: string;
  type: "endpoint" | "router" | "translator" | "enricher" | "aggregator" | "splitter";
  instance: string;
  at: string;                    // ISO 8601 timestamp
  children?: HistoryEntry[][];   // histories of messages merged by an aggregator
}

export interface Message<T> {
  id: string;
  headers: Record<string, string>;
  body: T;
}

const HISTORY_HEADER = "x-message-history";
const MAX_HEADER_BYTES = 8_192;
const MAX_VISITS_PER_COMPONENT = 5;

export class RoutingLoopError extends Error {
  constructor(public readonly component: string, public readonly history: HistoryEntry[]) {
    super(`Message visited ${component} more than ${MAX_VISITS_PER_COMPONENT} times`);
    this.name = "RoutingLoopError";
  }
}

export function readHistory(message: Message<unknown>): HistoryEntry[] {
  const raw = message.headers[HISTORY_HEADER];
  if (!raw) return [];
  try {
    const parsed: unknown = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as HistoryEntry[]) : [];
  } catch {
    return []; // a corrupt history must never block delivery
  }
}

export function withHistory<T>(
  message: Message<T>,
  entry: Omit<HistoryEntry, "at">,
  previous: HistoryEntry[] = readHistory(message),
): Message<T> {
  const visits = previous.filter((e) => e.component === entry.component).length;
  if (visits >= MAX_VISITS_PER_COMPONENT) throw new RoutingLoopError(entry.component, previous);

  let history = [...previous, { ...entry, at: new Date().toISOString() }];
  let serialized = JSON.stringify(history);
  // Trim the oldest intermediate entries, keeping the originator, until it fits.
  while (new TextEncoder().encode(serialized).length > MAX_HEADER_BYTES && history.length > 2) {
    history = [history[0], { component: "...truncated", type: "endpoint", instance: "-", at: history[1].at }, ...history.slice(3)];
    serialized = JSON.stringify(history);
  }
  return { ...message, headers: { ...message.headers, [HISTORY_HEADER]: serialized } };
}

export function mergeHistories(inputs: Message<unknown>[]): HistoryEntry[][] {
  return inputs.map((m) => readHistory(m));
}
```

Cada componente se agrega a sí mismo antes de publicar. Aquí está el enriquecedor de impuestos, y el agregador que combina envíos parciales en una solicitud de factura conservando el camino de cada entrada como un historial hijo.

```typescript
interface ShipmentLine { sku: string; quantity: number; netCents: number; taxCents?: number }
interface PartialShipment { orderId: string; shipmentId: string; lines: ShipmentLine[] }
interface InvoiceRequested { orderId: string; lines: ShipmentLine[]; totalTaxCents: number }

declare const instanceName: string;
declare function lookupTaxRate(sku: string, country: string): Promise<number>;
declare function publish<T>(channel: string, message: Message<T>): Promise<void>;

export async function enrichWithUsTax(message: Message<PartialShipment>): Promise<void> {
  const lines = await Promise.all(
    message.body.lines.map(async (line) => ({
      ...line,
      taxCents: Math.round(line.netCents * (await lookupTaxRate(line.sku, "US"))),
    })),
  );
  const enriched = withHistory(
    { ...message, body: { ...message.body, lines } },
    { component: "tax-enricher-us", type: "enricher", instance: instanceName },
  );
  await publish("shipments.taxed", enriched);
}

export async function aggregateShipments(orderId: string, parts: Message<PartialShipment>[]): Promise<void> {
  const lines = parts.flatMap((p) => p.body.lines);
  const invoice: Message<InvoiceRequested> = {
    id: crypto.randomUUID(),
    headers: { "correlation-id": orderId },
    body: { orderId, lines, totalTaxCents: lines.reduce((sum, l) => sum + (l.taxCents ?? 0), 0) },
  };
  const tracked = withHistory(
    invoice,
    { component: "shipment-aggregator", type: "aggregator", instance: instanceName, children: mergeHistories(parts) },
    [], // the aggregate starts a new top-level history; inputs live in children
  );
  await publish("invoices.requested", tracked);
}
```

Cuando el servicio de facturación encuentra un importe de impuesto equivocado, registra `readHistory(message)` junto con el error. La línea del log muestra que un envío parcial pasó por `tax-enricher-us` en una instancia particular, y el otro pasó por la herramienta de corrección manual, que es de donde vino la diferencia de redondeo. No hizo falta correlacionar logs entre servicios.

La protección contra ciclos convierte un ciclo infinito silencioso en un error claro: después de que el mismo enrutador aparece cinco veces, `withHistory` lanza una excepción y el mensaje puede enviarse a un [Canal de mensajes muertos](../canal-de-mensajes-muertos/) con su historial intacto.

## Cuándo usarlo

- Los mensajes pasan por varios componentes independientes y necesitas responder con regularidad «¿por dónde ha pasado este mensaje?».
- Debes evaluar el impacto de un cambio de formato de mensaje y quieres saber qué componentes procesan de verdad un tipo de mensaje.
- El enrutamiento es dinámico, mediante un [Enrutador basado en contenido](../enrutador-basado-en-contenido/), un [Enrutador dinámico](../enrutador-dinámico/) o una [Hoja de ruta](../hoja-de-ruta/), así que el camino varía por mensaje y no puede leerse en un diagrama.
- Quieres detectar los ciclos de enrutamiento antes de que consuman recursos de forma indefinida.
- Los mensajes enviados a mensajes muertos o rechazados necesitan suficiente contexto para que alguien los diagnostique sin buscar en cada log.

## Cuándo no usarlo

- Ya ejecutas [Rastreo distribuido](../rastreo-distribuido/) con el contexto de rastreo propagado mediante los encabezados de los mensajes. Un rastro te da el camino más los tiempos, enviados a un recolector central, y un encabezado de historial separado lo duplica.
- El flujo es corto y estático, como un productor y un consumidor. El camino se conoce; un [Identificador de correlación](../identificador-de-correlación/) en los logs basta.
- El volumen de mensajes es alto y los mensajes son pequeños, así que el encabezado de historial dominaría su tamaño y su coste.
- Necesitas el historial completo de cada mensaje para cumplimiento, independientemente de que el mensaje sobreviva. Guárdalo en un [Almacén de mensajes](../almacén-de-mensajes/) alimentado por una [Escucha de línea](../escucha-de-línea/), porque un encabezado desaparece cuando se consume el mensaje.
- Los propios nombres de los componentes son sensibles y los mensajes salen de tu frontera de confianza, por ejemplo, hacia el sistema de un socio.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| El camino viaja con el mensaje, así que cualquier receptor o manejador de errores puede verlo | Agrega bytes a cada mensaje, que crecen con cada salto |
| Funciona sin un recolector central ni logging compartido | Cada componente debe cooperar; uno que no agrega su entrada deja un hueco |
| Permite la detección de ciclos y el análisis de impacto | Los límites de tamaño de los encabezados obligan a truncar los caminos largos |
| Sobrevive en las colas de mensajes muertos junto al mensaje fallido | Las fusiones y las divisiones necesitan un árbol o una simplificación con pérdida |
| Sencillo y agnóstico del broker | Se solapa con el rastreo distribuido, que la mayoría de los equipos ya ejecutan de todos modos |

La tensión central está entre el contexto autocontenido y la observación centralizada. Un historial dentro del mensaje siempre está ahí cuando miras el mensaje, y no necesita infraestructura extra. Pero solo describe ese mensaje, crece con cada salto y solo es tan completo como el componente menos cooperativo. El rastreo distribuido saca el registro del mensaje hacia un almacén central, conservando solo un pequeño ID de rastreo en el encabezado, lo que escala mejor y agrega los tiempos. Muchos sistemas terminan con un híbrido: propagar el contexto de rastreo en todas partes, y conservar en el encabezado una lista compacta de nombres de componentes para la detección de ciclos y para diagnosticar los mensajes muertos sin ir al backend de rastreo.

## Notas de implementación

- **Agrega las entradas en código compartido.** Pon la gestión del historial en una biblioteca de mensajería o en un interceptor del framework, no en la lógica de negocio de cada componente, para que nadie lo olvide.
- **Pon un tope al tamaño.** Decide un límite en bytes por debajo del límite de encabezados de tu broker, y trunca de forma predecible, conservando al originador y las entradas más recientes.
- **Nunca hagas fallar la entrega por un historial malo.** Un encabezado corrupto o faltante debería registrarse y reemplazarse, no causar un rechazo. La protección contra ciclos es la única excepción deliberada.
- **Usa nombres estables.** Los nombres de los componentes deberían ser nombres lógicos de servicios, no IDs de contenedores que cambian en cada despliegue; pon la instancia en un campo separado.
- **Copia el historial a través de los traductores.** Un [Traductor de mensajes](../traductor-de-mensajes/) o una [Envoltura de sobre](../envoltura-de-sobre/) que construye un mensaje nuevo debe pasar el encabezado de historial, o el rastro se rompe.
- **Conéctalo con el rastreo.** Si también ejecutas rastreo, incluye el ID de rastreo en cada entrada del historial o junto a ella, para que puedas saltar del historial de un mensaje muerto al rastro completo.

## Usos conocidos

- Spring Integration mantiene un encabezado de mensaje `history` cuando el historial de mensajes está habilitado, agregando una entrada por cada componente rastreado por el que pasa el mensaje.
- Apache Camel registra el historial de mensajes de los nodos que visita un intercambio dentro de un contexto de Camel y lo imprime como un «route stack trace» cuando un manejador de errores registra una excepción agotada.
- Los retransmisores de correo agregan un encabezado de rastreo `Received:` por cada salto, como especifica el RFC 5321, y los intermediarios HTTP se agregan a sí mismos al encabezado `Via` definido en el RFC 9110.
- La especificación Trace Context del W3C estandariza los encabezados para propagar los identificadores de rastreo, la base de la alternativa del rastreo distribuido.

## Patrones relacionados

- [Rastreo distribuido](../rastreo-distribuido/): registra el camino y los tiempos de forma central, llevando solo un ID de rastreo con el mensaje; el pariente moderno y más pesado.
- [Identificador de correlación](../identificador-de-correlación/): liga mensajes relacionados; el historial registra por qué componentes pasó un solo mensaje.
- [Hoja de ruta](../hoja-de-ruta/): lleva los pasos que dará un mensaje; el historial de mensajes lleva los pasos que ya dio.
- [Escucha de línea](../escucha-de-línea/): muestra todo el tráfico en un punto del flujo, mientras que el historial muestra un mensaje a lo largo de todos los puntos.
- [Almacén de mensajes](../almacén-de-mensajes/): guarda copias de los mensajes de forma central, lo que puede incluir sus historiales para un análisis posterior.
- [Agregador](../agregador/): el componente que hace que los historiales se ramifiquen en árboles.
- [Envoltura de sobre](../envoltura-de-sobre/): debe conservar el encabezado de historial al envolver y desenvolver.
- [Agregación de registros](../agregación-de-registros/): la alternativa centralizada para reconstruir los caminos a partir de los logs de cada componente.

## Referencias y lecturas adicionales

- Gregor Hohpe y Bobby Woolf, *Enterprise Integration Patterns: Designing, Building, and Deploying Messaging Solutions*, Addison-Wesley, 2003. El capítulo 11, «System Management», presenta Message History. <https://www.informit.com/store/enterprise-integration-patterns-designing-building-9780321200686>
- Gregor Hohpe y Bobby Woolf, «Message History», enterpriseintegrationpatterns.com. <https://www.enterpriseintegrationpatterns.com/patterns/messaging/MessageHistory.html>
- Documentación de referencia de Spring Integration, «Message History». <https://docs.spring.io/spring-integration/reference/message-history.html>
- Documentación de Apache Camel, «Message History». <https://camel.apache.org/components/latest/eips/message-history.html>
- J. Klensin, «Simple Mail Transfer Protocol», RFC 5321, IETF, 2008, sección 4.4, «Trace Information». <https://www.rfc-editor.org/rfc/rfc5321>
- R. Fielding, M. Nottingham y J. Reschke (editores), «HTTP Semantics», RFC 9110, IETF, 2022, sección 7.6.3, «Via». <https://www.rfc-editor.org/rfc/rfc9110>
- W3C, «Trace Context», Recomendación del W3C. <https://www.w3.org/TR/trace-context/>
- Documentación de OpenTelemetry, «Context propagation». <https://opentelemetry.io/docs/concepts/context-propagation/>
