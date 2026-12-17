---
title: Canal de mensajes inválidos
slug: canal-de-mensajes-inválidos
category: enterprise-integration
kind: pattern
summary: Cuando un receptor recibe un mensaje que no puede entender, mueve el mensaje a un canal dedicado a los mensajes malos en lugar de descartarlo o atascarse con él.
aliases:
  - Cola de mensajes inválidos
  - Aparcamiento para mensajes mal formados
  - Invalid Message Channel
  - Invalid message queue
  - Parking lot for malformed messages
tags:
  - messaging
  - error-handling
  - validation
  - integration
related:
  - canal-de-mensajes-muertos
  - canal-de-mensajes
  - canal-por-tipo-de-datos
  - filtro-de-mensajes
  - indicador-de-formato
  - receptor-idempotente
  - almacén-de-mensajes
  - validación-de-entradas
---
# Canal de mensajes inválidos

## Resumen

Un canal de mensajes inválidos es un canal que los receptores usan para apartar los mensajes que no pueden interpretar: cargas mal formadas, tipos de mensaje desconocidos o contenido que rompe el contrato que promete el canal. En lugar de descartar el mensaje o atascarse con él una y otra vez, el receptor lo reenvía, con una explicación, a un lugar donde las personas y las herramientas pueden inspeccionarlo. El canal en sí sigue adelante con el tráfico válido.

## También conocido como

Cola de mensajes inválidos. Los equipos a menudo la llaman cola de «aparcamiento» o de «cuarentena». Muchos brokers la confunden con el [Canal de mensajes muertos](../canal-de-mensajes-muertos/) al ofrecer una sola cola de mensajes muertos para ambos propósitos; la distinción de abajo igual vale la pena mantenerla en tu cabeza y en tus metadatos.

## Intención

Darle a un receptor una forma segura, explícita y observable de rechazar los mensajes cuyo contenido no puede procesar, para que los datos malos ni desaparezcan en silencio ni bloqueen el flujo de datos buenos que vienen detrás.

## Problema

Imagina un servicio de inventario que consume ajustes de inventario de un canal llamado `inventory.adjustments`. Los almacenes, el sistema de devoluciones y un trabajo de conciliación nocturno publican en él. Se supone que cada mensaje es [JSON](https://en.wikipedia.org/wiki/JSON) con un SKU, un código de almacén, un delta de cantidad entero y un motivo.

Una mañana, un almacén recién incorporado empieza a enviar las cantidades como cadenas con decimales (`"3.0"`), y un bug en el sistema de devoluciones envía mensajes sin ningún SKU. ¿Qué debería hacer con ellos el servicio de inventario?

- **Lanzar una excepción y dejar que el broker vuelva a entregar.** El mensaje vuelve, falla de nuevo y vuelve otra vez. Nunca tendrá éxito, porque nada en él va a cambiar. En una cola ordenada, bloquea cada ajuste válido que viene detrás.
- **Registrar y confirmar.** La cola sigue avanzando, pero el mensaje desaparece. Una línea de log que dice «carga inválida» es un mal sustituto de la carga misma, y nadie lo notará hasta que un recuento de inventario esté mal.
- **Adivinar.** Convertir `"3.0"` en `3`, poner un valor por defecto al SKU faltante. Ahora los datos malos se esparcen en silencio en el sistema de registro.

Nada de esto es aceptable. El receptor necesita una cuarta opción: «este mensaje está mal, y esta es la razón; ponlo en algún lugar donde yo y los responsables del emisor podamos verlo».

## Contexto y fuerzas

- **Los receptores no pueden confiar en los emisores.** Un canal con varios publicadores tarde o temprano llevará algo que no coincide con el contrato, por bugs, desviación de versiones o mala configuración.
- **Reintentar no arregla el contenido malo.** La reentrega ayuda con los fallos transitorios, como un tiempo de espera agotado de la base de datos. Un mensaje que falla al analizarse fallará al analizarse para siempre.
- **La evidencia importa.** Para arreglar al emisor necesitas los bytes exactos que envió, el canal del que vino y la razón por la que se rechazó.
- **El flujo válido debe seguir fluyendo.** Un mensaje mal formado no debería detener miles de mensajes buenos.
- **El rechazo es una decisión con consecuencias.** Descartar un mensaje que en realidad era válido (porque el receptor tenía un bug o un esquema desactualizado) pierde datos. Apartarlo conserva la opción de reproducirlo después.
- **No todo fallo significa que el mensaje es inválido.** Un receptor debe separar «no puedo entender esto» de «no puedo procesar esto en este momento».

## Solución

Define un canal dedicado para los mensajes inválidos y haz que cada receptor que valida la entrada enrute ahí los rechazos. Cuando un mensaje falla el análisis, la validación de esquema (consulta [validación de datos](https://en.wikipedia.org/wiki/Data_validation)) o una verificación semántica que ningún reintento puede arreglar, el receptor lo publica en el canal de mensajes inválidos, enriquecido con encabezados de diagnóstico, y luego confirma el original para que salga del canal de origen.

Los participantes son:

- **Canal de origen**: el canal normal que consume el receptor, como `inventory.adjustments`.
- **Receptor**: el consumidor que analiza y valida cada mensaje antes de procesarlo.
- **Validador**: el código que decide si un mensaje es válido. Debería devolver una razón, no solo un booleano.
- **Canal de mensajes inválidos**: un canal como `inventory.adjustments.invalid` que guarda los mensajes rechazados. Puede haber uno por canal de origen o uno compartido en todo un sistema.
- **Metadatos de diagnóstico**: el canal original, el motivo del rechazo, los errores de validación, el nombre y la versión del receptor, la marca de tiempo, y el identificador y el cuerpo originales del mensaje, conservados byte por byte.
- **Inspector**: lo que sea que lea el canal de inválidos: una alerta, un panel, una herramienta de soporte o un trabajo de reproducción después de una corrección.

Hohpe y Woolf trazan con claridad la línea clave. El [Canal de mensajes muertos](../canal-de-mensajes-muertos/) es para los mensajes que el *sistema de mensajería* no pudo entregar: sin ruta, expirados, demasiados intentos de entrega. El canal de mensajes inválidos es para los mensajes que se entregaron bien, pero que la *aplicación receptora* juzgó como un sinsentido. El primero es una preocupación de infraestructura; el segundo es una preocupación de contrato.

## Estructura

```mermaid
flowchart LR
    S1[Warehouse publisher] --> C[(inventory.adjustments)]
    S2[Returns publisher] --> C
    C --> R[Inventory receiver]
    R --> V{Valid?}
    V -- yes --> H[Apply adjustment]
    V -- no --> I[(inventory.adjustments.invalid)]
    I --> O[Alerts and inspection tool]
    O -. after fix .-> C
```

Varios publicadores escriben en el canal de origen. El receptor valida cada mensaje. Los mensajes válidos van al manejador de negocio. Los inválidos se copian, con encabezados de diagnóstico, al canal de inválidos, y el original se confirma. Una persona de operaciones o una herramienta vigila el canal de inválidos, le plantea el problema a los responsables del emisor y, una vez corregida la causa, puede volver a publicar los mensajes corregidos en el canal de origen.

## Ejemplo

El receptor de abajo consume ajustes de inventario. Usa un validador pequeño que devuelve una lista de problemas, separa el contenido inválido de los fallos transitorios y reenvía los rechazos con suficiente contexto para depurarlos.

```typescript
interface IncomingMessage {
  id: string;
  channel: string;
  body: Uint8Array;
  headers: Record<string, string>;
}

interface Publisher {
  publish(channel: string, body: Uint8Array, headers: Record<string, string>): Promise<void>;
}

interface StockAdjustment {
  sku: string;
  warehouse: string;
  delta: number;
  reason: "receipt" | "sale" | "return" | "count-correction";
}

type Validation<T> = { ok: true; value: T } | { ok: false; errors: string[] };

const REASONS = new Set(["receipt", "sale", "return", "count-correction"]);

function parseAdjustment(body: Uint8Array): Validation<StockAdjustment> {
  let data: unknown;
  try {
    data = JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(body));
  } catch {
    return { ok: false, errors: ["body is not valid UTF-8 JSON"] };
  }
  if (typeof data !== "object" || data === null) {
    return { ok: false, errors: ["body is not a JSON object"] };
  }
  const d = data as Record<string, unknown>;
  const errors: string[] = [];
  if (typeof d.sku !== "string" || !/^[A-Z0-9-]{4,32}$/.test(d.sku)) errors.push("sku missing or malformed");
  if (typeof d.warehouse !== "string" || d.warehouse.length !== 4) errors.push("warehouse must be a 4-character code");
  if (typeof d.delta !== "number" || !Number.isInteger(d.delta) || d.delta === 0) errors.push("delta must be a non-zero integer");
  if (typeof d.reason !== "string" || !REASONS.has(d.reason)) errors.push("reason is not a known value");
  return errors.length > 0
    ? { ok: false, errors }
    : { ok: true, value: d as unknown as StockAdjustment };
}

// Thrown by handlers for faults that may succeed later (database down, lock timeout).
export class TransientError extends Error {}

export class InvalidMessageRouter {
  constructor(
    private readonly publisher: Publisher,
    private readonly receiverName: string,
    private readonly receiverVersion: string,
  ) {}

  async reject(message: IncomingMessage, errors: string[]): Promise<void> {
    await this.publisher.publish(`${message.channel}.invalid`, message.body, {
      ...message.headers,
      "x-original-message-id": message.id,
      "x-original-channel": message.channel,
      "x-rejected-by": `${this.receiverName}@${this.receiverVersion}`,
      "x-rejected-at": new Date().toISOString(),
      "x-rejection-reason": "validation-failed",
      "x-validation-errors": JSON.stringify(errors),
    });
  }
}

export async function handleAdjustmentMessage(
  message: IncomingMessage,
  invalid: InvalidMessageRouter,
  apply: (adjustment: StockAdjustment) => Promise<void>,
): Promise<"processed" | "rejected"> {
  const parsed = parseAdjustment(message.body);
  if (!parsed.ok) {
    await invalid.reject(message, parsed.errors); // must succeed before we acknowledge
    return "rejected";
  }
  // TransientError propagates: the broker redelivers and we try again later.
  await apply(parsed.value);
  return "processed";
}
```

Y así es como un bucle de consumo lo integra. La confirmación ocurre solo después de que el manejador de negocio tiene éxito o de que el rechazo se publicó de forma segura, así que una caída entre ambos pasos lleva a una reentrega, nunca a un mensaje perdido.

```typescript
interface Consumer {
  onMessage(handler: (message: IncomingMessage) => Promise<void>): void;
  ack(message: IncomingMessage): Promise<void>;
  nack(message: IncomingMessage, options: { requeue: boolean }): Promise<void>;
}

declare const consumer: Consumer;
declare const publisher: Publisher;
declare function applyToStockLedger(adjustment: StockAdjustment): Promise<void>;
declare const metrics: { increment(name: string, tags?: Record<string, string>): void };

const invalidRouter = new InvalidMessageRouter(publisher, "inventory-service", "4.12.0");

consumer.onMessage(async (message) => {
  try {
    const outcome = await handleAdjustmentMessage(message, invalidRouter, applyToStockLedger);
    if (outcome === "rejected") {
      metrics.increment("inventory.adjustments.rejected", { channel: message.channel });
    }
    await consumer.ack(message);
  } catch (error) {
    // Transient or unexpected: let the broker redeliver; its own limits move
    // repeat offenders to the dead letter channel.
    await consumer.nack(message, { requeue: true });
    throw error;
  }
});
```

Observa que el receptor nunca convierte `"3.0"` en `3`. Un receptor que repara la entrada en silencio oculta los bugs del emisor e invita a que haya más. Ser estricto aquí, y hacerlo visible, es más amable con todos a la larga.

## Cuándo usarlo

- Un canal tiene varios publicadores, o publicadores de otros equipos, así que no puedes garantizar que cada mensaje coincida con el contrato.
- Los mensajes llegan de fuera de tu organización (socios, dispositivos, webhooks puenteados a una cola), donde la entrada mal formada es rutina.
- Necesitas un rastro de auditoría de los datos rechazados, por ejemplo, en finanzas, salud o inventario, donde un mensaje descartado se vuelve un problema de conciliación.
- Validas contra un esquema o un [Indicador de formato](../indicador-de-formato/) y quieres que las discrepancias de versión sean visibles en lugar de fatales.
- El consumo ordenado o particionado implica que un mensaje atascado bloquearía todo lo que viene detrás.

## Cuándo no usarlo

- Para los fallos transitorios, como una caída de la base de datos o una API posterior con límite de tasa. Reintenta esas; moverlas a un canal de inválidos convierte un tropiezo temporal en trabajo manual.
- Para los mensajes que son válidos pero simplemente no le interesan a este receptor. Eso es un [Filtro de mensajes](../filtro-de-mensajes/) o un [Consumidor selectivo](../consumidor-selectivo/), y descartarlos es lo correcto.
- Cuando el emisor y el receptor son el mismo equipo pequeño que despliega junto con un esquema tipado compartido, y una violación de contrato debería hacer fallar la compilación, no caer en una cola en tiempo de ejecución.
- Cuando nadie va a mirar nunca el canal. Una cola de inválidos sin vigilancia es una forma más lenta de descartar datos; arregla primero quién es responsable.
- Para la telemetría de alto volumen, donde perder una muestra mal formada es inofensivo y basta con un contador.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Los mensajes malos se conservan con contexto en lugar de perderse | Alguien tiene que ser responsable del canal, supervisarlo y vaciarlo |
| El tráfico válido sigue fluyendo más allá de los mensajes malos | Los mensajes que se sacan del flujo rompen las garantías de orden para esa clave |
| Separa los errores de contrato de los errores de infraestructura | Un bug en el validador puede rechazar mensajes buenos en masa |
| Les da a los equipos emisores evidencia concreta y reproducible | Los canales de inválidos pueden guardar datos sensibles que necesitan la misma protección que el origen |
| Hace observable la desviación de esquemas mediante métricas | Reproducir los mensajes corregidos necesita herramientas y cuidado para evitar duplicados |

La tensión central está entre la rigurosidad y la continuidad. Un receptor estricto protege la calidad de los datos pero rechaza más mensajes, y cada rechazo es trabajo para una persona. Un receptor indulgente mantiene fluyendo más mensajes pero deja entrar datos malos. El canal de mensajes inválidos hace asequible la rigurosidad: como el rechazo es visible y reversible, puedes permitirte ser estricto, y luego relajar una regla de forma deliberada si el canal de inválidos muestra que la variación de un emisor en realidad es legítima. Esta es la respuesta práctica a los debates alrededor del [Principio de robustez](../principio-de-robustez/): sé liberal solo donde decidiste serlo, y conserva la evidencia de todo lo que rechazaste.

## Notas de implementación

- **Clasifica los errores con precisión.** Solo los errores de contenido van al canal de inválidos. Envuelve los errores de infraestructura en un tipo distinto (como `TransientError` arriba) para que una refactorización no pueda enviar por accidente un tiempo de espera agotado de la base de datos a la cola de inválidos.
- **Conserva los bytes originales.** Reenvía el cuerpo en bruto, no un objeto vuelto a serializar. Volver a serializar puede ocultar justo el defecto que intentas diagnosticar, como una codificación equivocada.
- **Nombra los canales de forma consistente.** Una convención de sufijo (`<channel>.invalid`) permite que las herramientas encuentren cada canal de inválidos y lo relacionen con su origen.
- **Publica antes de confirmar.** Si publicar en el canal de inválidos falla, no confirmes el original. Trata el rechazo como un fallo transitorio.
- **Alerta sobre la tasa, no sobre la existencia.** Un goteo de rechazos de un socio externo puede ser normal. Un pico repentino después de un despliegue es un incidente.
- **Versiona el validador.** Incluye la versión del receptor en los metadatos para que, cuando se encuentre un bug en el validador, puedas identificar y reproducir cada mensaje que rechazó por error.
- **Planifica la reproducción.** Después de que el emisor corrija su bug, puede que quieras volver a publicar los mensajes del canal de inválidos. Haz que el receptor sea un [Receptor idempotente](../receptor-idempotente/) para que las reproducciones sean seguras, y considera un [Almacén de mensajes](../almacén-de-mensajes/) si necesitas una retención larga.
- **Protege los datos.** Los canales de inválidos a menudo contienen las cargas más inusuales y sensibles. Aplica los mismos controles de acceso, cifrado y reglas de retención que al canal de origen.
- **Prueba el camino de rechazo.** Prueba unitariamente el validador con entradas malas representativas, y ejecuta una prueba de integración que confirme que un mensaje malo termina en el canal de inválidos con sus encabezados intactos.

## Usos conocidos

- Azure Service Bus permite que un receptor mande explícitamente un mensaje a mensajes muertos con un motivo y una descripción personalizados, que es como las aplicaciones implementan un canal de mensajes inválidos en esa plataforma.
- Spring for Apache Kafka combina un `ErrorHandlingDeserializer` con un `DeadLetterPublishingRecoverer` para que los registros que no pueden deserializarse se publiquen en un tópico separado con encabezados de excepción en lugar de bloquear la partición.
- Kafka Connect puede enrutar los registros que fallan la conversión o la transformación a un tópico de errores configurado (`errors.deadletterqueue.topic.name`), con encabezados que describen el fallo.
- El manejador de errores de canal de mensajes muertos de Apache Camel comúnmente se configura como un canal de mensajes inválidos para los fallos de validación que surgen dentro de las rutas.

## Patrones relacionados

- [Canal de mensajes muertos](../canal-de-mensajes-muertos/): la contraparte de infraestructura, para los mensajes que no pudieron entregarse en lugar de los mensajes que no pudieron entenderse.
- [Canal de mensajes](../canal-de-mensajes/): el canal de inválidos es solo otro canal con un propósito especializado.
- [Canal por tipo de datos](../canal-por-tipo-de-datos/): un tipo por canal hace fácil definir y detectar lo «inválido».
- [Indicador de formato](../indicador-de-formato/): permite que un receptor distinga un formato legítimamente más nuevo de uno roto.
- [Filtro de mensajes](../filtro-de-mensajes/): descarta los mensajes válidos pero no deseados; el canal de inválidos conserva los inválidos.
- [Receptor idempotente](../receptor-idempotente/): hace segura la reproducción de los mensajes rechazados después de una corrección.
- [Almacén de mensajes](../almacén-de-mensajes/): retención a largo plazo y búsqueda de los mensajes rechazados.
- [Validación de entradas](../validación-de-entradas/): la disciplina general que aplica el receptor antes de confiar en un mensaje.

## Referencias y lecturas adicionales

- Gregor Hohpe y Bobby Woolf, *Enterprise Integration Patterns: Designing, Building, and Deploying Messaging Solutions*, Addison-Wesley, 2003. La fuente del patrón y de su distinción con Dead Letter Channel. <https://www.informit.com/store/enterprise-integration-patterns-designing-building-9780321200686>
- Gregor Hohpe y Bobby Woolf, «Invalid Message Channel», enterpriseintegrationpatterns.com. <https://www.enterpriseintegrationpatterns.com/patterns/messaging/InvalidMessageChannel.html>
- Microsoft, «Overview of Service Bus dead-letter queues», documentación de Azure Service Bus. <https://learn.microsoft.com/en-us/azure/service-bus-messaging/service-bus-dead-letter-queues>
- Referencia de Spring for Apache Kafka, «Handling Exceptions». <https://docs.spring.io/spring-kafka/reference/kafka/annotation-error-handling.html>
- Robin Moffatt, «Kafka Connect Deep Dive: Error Handling and Dead Letter Queues», blog de Confluent. <https://www.confluent.io/blog/kafka-connect-deep-dive-error-handling-dead-letter-queues/>
- Documentación de Apache Kafka, «Kafka Connect». <https://kafka.apache.org/documentation/#connect>
- JSON Schema, la especificación que muchos equipos usan para validar las cargas de los mensajes. <https://json-schema.org/>
- Wikipedia, «Data validation». <https://en.wikipedia.org/wiki/Data_validation>
