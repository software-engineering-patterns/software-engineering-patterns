---
title: Comprobante de reclamo
slug: comprobante-de-reclamo
category: enterprise-integration
kind: pattern
summary: Guarda la carga grande de un mensaje en un almacenamiento externo, envía solo una pequeña referencia por el sistema de mensajería y deja que el receptor canjee la referencia cuando necesite los datos.
aliases:
  - Mensajería basada en referencias
  - Descarga de mensajes grandes
  - Claim Check
  - Reference-Based Messaging
  - Large Message Offloading
tags:
  - messaging
  - message-transformation
  - storage
  - payload-size
related:
  - filtro-de-contenido
  - enriquecedor-de-contenido
  - almacén-de-mensajes
  - envoltura-de-sobre
  - clave-de-valet
  - expiración-de-mensajes
  - entrega-garantizada
---
# Comprobante de reclamo

## Resumen

Un comprobante de reclamo divide un mensaje en dos: la carga voluminosa va a un almacén de datos, y un mensaje pequeño que lleva una referencia a ella (el «comprobante») viaja por el sistema de mensajería. El receptor usa la referencia para obtener la carga cuando, y solo si, la necesita. La idea viene de un guardarropa: entregas el abrigo, te quedas con una ficha numerada y la canjeas después.

## También conocido como

Mensajería basada en referencias (reference-based messaging), descarga de mensajes grandes (large message offloading). Algunos productos describen el mismo mecanismo como una función de «data bus» o de «adjuntos».

## Intención

Mantener los mensajes lo bastante pequeños para que la infraestructura de mensajería los gestione de forma rápida y barata, sin perder acceso a los datos completos, sacando la parte pesada de un mensaje por fuera del canal y pasando una referencia en su lugar.

## Problema

Imagina una plataforma de reclamaciones de seguros. Cuando un cliente presenta una reclamación, el servicio de recepción publica un evento `ClaimSubmitted`. El evento lleva el número de póliza, la fecha del incidente, una descripción breve y la evidencia: una docena de fotos tomadas con el teléfono y un informe policial escaneado, a menudo de 20 a 40 megabytes en total.

El primer síntoma es un fallo grave. La mayoría de los brokers limitan el tamaño de los mensajes. Amazon SQS y Azure Service Bus Standard permiten mensajes de cientos de kilobytes, y el límite predeterminado del broker de Apache Kafka es de alrededor de 1 megabyte. El servicio de recepción empieza a recibir rechazos en cada reclamación con fotos.

Subir el límite empeora las cosas de formas más silenciosas. Los mensajes grandes hacen más lento el broker para todos, porque debe replicarlos, persistirlos y paginarlos. La memoria de los consumidores se dispara cuando llega a la vez un lote de mensajes grandes. Los reintentos reenvían la carga completa. Y la mayoría de los consumidores ni siquiera quieren las fotos: el servicio de puntuación de fraude lee el número de póliza y el importe, el servicio de notificaciones lee el ID del cliente, y solo la mesa de trabajo del ajustador abre alguna imagen. Cada suscriptor paga el coste de ancho de banda y de almacenamiento de datos que solo uno de ellos usa.

También hay un ángulo de seguridad. Las fotos de bienes dañados y los informes policiales son sensibles. Una vez que están dentro del mensaje, se copian en la cola de cada suscriptor, en cada reintento, en cada [Canal de mensajes muertos](../canal-de-mensajes-muertos/) y en cada log de auditoría que captura los cuerpos de los mensajes.

## Contexto y fuerzas

- **Los brokers están hechos para muchos mensajes pequeños.** El rendimiento, la latencia y la replicación se degradan a medida que crece el tamaño de los mensajes, y los límites de tamaño a menudo son topes duros que no puedes negociar.
- **No todo receptor necesita cada byte.** El reparto multiplica los costes de la carga por el número de suscriptores, aunque la mayoría ignore los campos pesados.
- **El almacenamiento es mejor para los objetos grandes.** Los almacenes de objetos y las bases de datos gestionan datos binarios grandes de forma barata y durable, con su propio control de acceso y sus propias reglas de ciclo de vida.
- **Los datos deben seguir siendo alcanzables.** Una referencia que no apunta a nada es peor que ningún mensaje. El almacén debe durar más que cada mensaje que se refiera a él.
- **Ahora dos sistemas tienen que ponerse de acuerdo.** Escribir la carga y enviar el mensaje son operaciones separadas que pueden fallar de forma independiente.
- **Los datos sensibles se esparcen.** Menos copias de una carga significan menos lugares que asegurar y menos lugares de donde borrarla.

## Solución

Antes de enviar, el emisor (o un transformador intermedio) guarda la carga en un almacén durable y recibe una clave única. Luego envía un mensaje que contiene la clave, más los campos pequeños que los receptores necesiten para el enrutamiento y las decisiones. Un receptor que necesita los datos completos presenta la clave al almacén y los recupera. Un receptor que no los necesita simplemente ignora la referencia.

Los participantes son:

- **Emisor**: produce el mensaje original.
- **Paso de registro**: un transformador que quita la carga, la escribe en el almacén y la reemplaza con un comprobante. Puede vivir dentro del emisor o ser un filtro separado en el pipeline.
- **Almacén de datos**: almacenamiento durable para las cargas, comúnmente un almacén de objetos como Amazon S3 o Azure Blob Storage, a veces una tabla de base de datos.
- **Comprobante de reclamo**: la referencia, normalmente una clave o un URI, a menudo con un hash del contenido, el tamaño y el tipo de contenido para que el receptor pueda validar lo que obtiene.
- **Paso de retiro**: un transformador del lado receptor que canjea el comprobante y restaura la carga, ya sea de forma anticipada para cada mensaje o de forma perezosa en el primer acceso.
- **Receptor**: consume el mensaje delgado y, cuando hace falta, la carga restaurada.

En el catálogo de Hohpe y Woolf, el comprobante de reclamo está junto al [Filtro de contenido](../filtro-de-contenido/) y al [Enriquecedor de contenido](../enriquecedor-de-contenido/). Es la combinación de ambos: un filtro de contenido quita datos a la entrada, y un enriquecedor de contenido los vuelve a poner a la salida, con un almacén en medio.

## Estructura

```mermaid
sequenceDiagram
    participant S as Sender
    participant CI as Check-in
    participant DS as Data store
    participant Q as Message channel
    participant CO as Check-out
    participant R as Receiver
    S->>CI: full message (metadata + payload)
    CI->>DS: put(payload)
    DS-->>CI: key
    CI->>Q: slim message (metadata + claim check)
    Q->>CO: slim message
    CO->>DS: get(key)
    DS-->>CO: payload
    CO->>R: full message
```

El mensaje completo del emisor nunca toca el canal. Solo el mensaje delgado viaja por el broker, así que los límites de tamaño y las características de rendimiento del broker siguen holgados. El paso de retiro es opcional por receptor: un servicio de enrutamiento o de puntuación puede actuar solo con los metadatos y nunca llamar al almacén.

## Ejemplo

Este ejemplo en TypeScript descarga a un almacén de blobs cualquier carga que supere un umbral. La clave se deriva de un hash SHA-256 del contenido, así que escribir la misma carga dos veces es inofensivo, y el receptor puede verificar la integridad después de la descarga.

```typescript
import { createHash } from "node:crypto";

export interface BlobStore {
  put(key: string, body: Uint8Array, contentType: string): Promise<void>;
  get(key: string): Promise<Uint8Array>;
}

export interface MessagePublisher {
  publish(topic: string, body: string, headers: Record<string, string>): Promise<void>;
}

export interface ClaimCheck {
  store: "claims-evidence";
  key: string;
  sha256: string;
  sizeBytes: number;
  contentType: string;
}

export type Payload =
  | { kind: "inline"; contentType: string; base64: string }
  | { kind: "claim-check"; ticket: ClaimCheck };

const INLINE_LIMIT_BYTES = 64 * 1024;

export class ClaimCheckIn {
  constructor(private readonly blobs: BlobStore) {}

  async checkIn(body: Uint8Array, contentType: string): Promise<Payload> {
    if (body.byteLength <= INLINE_LIMIT_BYTES) {
      return { kind: "inline", contentType, base64: Buffer.from(body).toString("base64") };
    }
    const sha256 = createHash("sha256").update(body).digest("hex");
    const key = `evidence/${sha256}`;
    await this.blobs.put(key, body, contentType); // write before publishing
    return {
      kind: "claim-check",
      ticket: { store: "claims-evidence", key, sha256, sizeBytes: body.byteLength, contentType },
    };
  }
}

export class ClaimCheckOut {
  constructor(private readonly blobs: BlobStore) {}

  async redeem(payload: Payload): Promise<Uint8Array> {
    if (payload.kind === "inline") return Buffer.from(payload.base64, "base64");
    const body = await this.blobs.get(payload.ticket.key);
    const actual = createHash("sha256").update(body).digest("hex");
    if (actual !== payload.ticket.sha256) {
      throw new Error(`Claim check ${payload.ticket.key} failed integrity check`);
    }
    return body;
  }
}
```

El emisor conserva en el mensaje los campos relevantes para el enrutamiento y pasa cada pieza de evidencia por el paso de registro:

```typescript
interface ClaimSubmitted {
  type: "ClaimSubmitted";
  claimId: string;
  policyNumber: string;
  incidentDate: string;
  estimatedAmountCents: number;
  evidence: Payload[];
}

async function submitClaim(
  publisher: MessagePublisher,
  checkIn: ClaimCheckIn,
  claim: Omit<ClaimSubmitted, "type" | "evidence">,
  files: { body: Uint8Array; contentType: string }[],
): Promise<void> {
  const evidence = await Promise.all(files.map((f) => checkIn.checkIn(f.body, f.contentType)));
  const event: ClaimSubmitted = { type: "ClaimSubmitted", ...claim, evidence };
  await publisher.publish("claims.submitted", JSON.stringify(event), {
    "content-type": "application/json",
    "message-type": "ClaimSubmitted",
  });
}

// Fraud scoring never redeems the claim checks; it only reads metadata.
function scoreClaim(event: ClaimSubmitted): number {
  return event.estimatedAmountCents > 1_000_000 ? 0.8 : 0.1;
}

// The adjuster workbench redeems them lazily, when an adjuster opens the claim.
async function loadEvidence(checkOut: ClaimCheckOut, event: ClaimSubmitted): Promise<Uint8Array[]> {
  return Promise.all(event.evidence.map((p) => checkOut.redeem(p)));
}
```

Vale la pena copiar tres decisiones. Las cargas pequeñas se quedan en línea, así que el caso común evita un viaje de ida y vuelta al almacén. La carga se escribe antes de publicar el mensaje, así que un receptor nunca puede tener una ficha de datos que todavía no existen. Y el hash del contenido como clave hace [idempotente](https://en.wikipedia.org/wiki/Idempotence) la escritura: si el emisor se cae después de guardar pero antes de publicar y luego reintenta, sobrescribe el blob con bytes idénticos.

## Cuándo usarlo

- Las cargas de los mensajes superan el límite de tamaño del broker, o se acercan a él.
- Un mensaje se reparte a muchos suscriptores, y solo unos cuantos necesitan la parte voluminosa.
- Contenido binario grande (documentos, imágenes, vídeo, exportaciones de datos) debe acompañar a un evento.
- Los datos sensibles deberían vivir en un almacén con control de acceso en lugar de copiarse en cada cola, reintento y log.
- Los mensajes pasan por varios pasos intermedios (enrutadores, filtros, traductores) que solo necesitan los encabezados y los campos pequeños.

## Cuándo no usarlo

- Las cargas son pequeñas y están holgadamente dentro de los límites. El almacén extra, el salto de red extra y el modo de fallo extra no compran nada.
- Los receptores están del otro lado de una frontera de confianza que no puede alcanzar tu almacén, y no puedes darles acceso.
- Cada consumidor siempre necesita la carga completa de inmediato y la latencia importa más que la carga del broker. Considera primero un broker o un nivel con límites más grandes.
- Los datos cambian después de enviar el mensaje y los receptores necesitan la versión del momento del envío, pero tu almacén sobrescribe en el lugar. Usa claves inmutables o no uses un comprobante de reclamo.
- Necesitas que el mensaje se describa por completo a sí mismo para una reproducción a largo plazo, como un log con event sourcing, y no puedes garantizar que el almacén conserve las cargas tanto tiempo como el log conserva los eventos.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Mantiene los mensajes pequeños, rápidos y dentro de los límites del broker | Agrega un segundo sistema que debe estar disponible para que los receptores hagan su trabajo |
| Evita pagar los costes de la carga por los suscriptores que la ignoran | Introduce un hueco de consistencia entre escribir y publicar, y blobs huérfanos |
| Centraliza los datos sensibles en un almacén con control de acceso | Requiere una política de retención que coincida con la vida de los mensajes |
| Permite que los receptores obtengan las cargas de forma perezosa o nunca | Agrega latencia para los receptores que sí necesitan la carga |
| Funciona con cualquier broker, sin funciones de un proveedor | Complica la reproducción, el archivado y la depuración, porque el mensaje ya no es autocontenido |

La tensión central está entre un flujo de mensajes esbelto y un mensaje autocontenido. Un mensaje con su carga en línea es fácil de razonar: llegó o no llegó. Un comprobante de reclamo reparte un mensaje lógico entre dos sistemas con durabilidad, control de acceso y retención distintos. Ese es el intercambio correcto cuando las cargas son grandes o se reparten ampliamente, y uno malo cuando son pequeñas. Fija un umbral de tamaño, conserva en línea las cargas pequeñas y trata el almacén como parte de tu infraestructura de mensajería, con el mismo cuidado de la disponibilidad y la supervisión.

## Notas de implementación

- **Escribe primero, luego publica.** Nunca publiques una ficha antes de que la carga sea durable. El fallo inverso (carga escrita, mensaje nunca enviado) deja un huérfano, que es barato y fácil de limpiar.
- **Planifica la limpieza.** Usa las reglas de ciclo de vida del almacén para expirar las cargas después de la vida de mensaje más larga plausible, incluido el tiempo de permanencia en mensajes muertos y las ventanas de reproducción. Borrar al consumir solo funciona cuando exactamente un receptor consume cada mensaje. Consulta [Expiración de mensajes](../expiración-de-mensajes/) para la mitad del mismo problema del lado del mensaje.
- **Prefiere claves inmutables.** Las claves por hash del contenido o los IDs únicos significan que una ficha siempre se refiere a los mismos bytes. Nunca reutilices una clave para contenido distinto.
- **Controla el acceso.** Los receptores necesitan acceso de lectura al almacén. En lugar de credenciales amplias, puedes poner en la ficha una URL firmada de vida corta, que es el patrón [Clave de valet](../clave-de-valet/). Mantén la vida de la URL más larga que el retraso esperado de la cola, o deja que los receptores pidan URLs nuevas.
- **Mantén en línea los datos de enrutamiento.** Todo lo que inspeccionan los enrutadores, los filtros o los predicados de un [Filtro de mensajes](../filtro-de-mensajes/) debe quedarse en el mensaje delgado o en sus encabezados.
- **Cuidado con el problema inverso.** Si cada receptor canjea cada ficha de inmediato, moviste la carga del broker al almacén, no la eliminaste.
- **Prueba los caminos infelices.** Simula un blob faltante, un hash que no coincide y una caída del almacén. Decide si esos mensajes van a una cola de reintentos o al [Canal de mensajes inválidos](../canal-de-mensajes-inválidos/).

## Usos conocidos

- La Amazon SQS Extended Client Library para Java guarda las cargas en Amazon S3 y envía una referencia por SQS; existe un cliente extendido similar para Amazon SNS.
- El Azure Architecture Center de Microsoft documenta Claim-Check como un patrón de diseño en la nube, incluidas variantes automáticas impulsadas por Azure Event Grid cuando se escribe un blob.
- Apache Camel ofrece un EIP Claim Check con operaciones push, pop, get y set contra un repositorio.
- Spring Integration ofrece transformadores de entrada y salida de claim check respaldados por un almacén de mensajes.
- NServiceBus ofrece desde hace mucho una función de data bus que escribe las propiedades grandes de los mensajes en un almacenamiento compartido y envía una referencia.

## Patrones relacionados

- [Filtro de contenido](../filtro-de-contenido/): quita datos de un mensaje; la mitad de registro del comprobante de reclamo es un filtro de contenido que guarda lo que quita.
- [Enriquecedor de contenido](../enriquecedor-de-contenido/): agrega datos a un mensaje; la mitad de retiro es un enriquecedor de contenido que busca la carga por clave.
- [Almacén de mensajes](../almacén-de-mensajes/): guarda copias de los mensajes para auditoría y análisis; el comprobante de reclamo guarda las cargas para que el propio mensaje pueda seguir siendo pequeño.
- [Envoltura de sobre](../envoltura-de-sobre/): envuelve un mensaje con encabezados de infraestructura; los metadatos del comprobante a menudo viven en el sobre.
- [Clave de valet](../clave-de-valet/): otorga acceso acotado y por tiempo limitado a un objeto de almacenamiento; una forma natural de permitir que los receptores canjeen las fichas.
- [Expiración de mensajes](../expiración-de-mensajes/): limita cuánto tiempo es válido un mensaje; la retención de la carga debe cubrir al menos esa ventana.
- [Entrega garantizada](../entrega-garantizada/): hace durable el mensaje; el almacén debe ser al menos igual de durable para que la ficha sea útil.

## Referencias y lecturas adicionales

- Gregor Hohpe y Bobby Woolf, *Enterprise Integration Patterns: Designing, Building, and Deploying Messaging Solutions*, Addison-Wesley, 2003. El capítulo 8, «Message Transformation», presenta Claim Check.
- Gregor Hohpe y Bobby Woolf, «Claim Check», sitio web de Enterprise Integration Patterns. <https://www.enterpriseintegrationpatterns.com/patterns/messaging/StoreInLibrary.html>
- Microsoft, «Claim-Check pattern», Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/patterns/claim-check>
- Amazon Web Services, «Managing large Amazon SQS messages using Java and Amazon S3», Amazon SQS Developer Guide. <https://docs.aws.amazon.com/AWSSimpleQueueService/latest/SQSDeveloperGuide/sqs-s3-messages.html>
- Amazon Web Services, Amazon SQS Extended Client Library for Java, GitHub. <https://github.com/awslabs/amazon-sqs-java-extended-client-lib>
- Amazon Web Services, «Publishing large messages with Amazon SNS», Amazon SNS Developer Guide. <https://docs.aws.amazon.com/sns/latest/dg/large-message-payloads.html>
- Documentación de Apache Camel, «Claim Check». <https://camel.apache.org/components/latest/eips/claimCheck-eip.html>
- Documentación de referencia de Spring Integration, «Claim Check». <https://docs.spring.io/spring-integration/reference/claim-check.html>
- Microsoft, «Azure Blob Storage lifecycle management overview», documentación de Azure Blob Storage. <https://learn.microsoft.com/en-us/azure/storage/blobs/lifecycle-management-overview>
