---
title: Envoltura de sobre
slug: envoltura-de-sobre
category: enterprise-integration
kind: pattern
summary: Envuelve los datos de la aplicación en un sobre que lleva los encabezados, la codificación y la seguridad que requiere la infraestructura de mensajería, y vuelve a desenvolverlos antes de que la aplicación receptora los vea.
aliases:
  - Sobre
  - Sobre de mensaje
  - Envelope Wrapper
  - Envelope
  - Message envelope
tags:
  - messaging
  - transformation
  - integration
  - metadata
related:
  - mensaje
  - traductor-de-mensajes
  - indicador-de-formato
  - adaptador-de-canal
  - pasarela-de-mensajería
  - comprobante-de-reclamo
  - enriquecedor-de-contenido
  - identificador-de-correlación
---
# Envoltura de sobre

## Resumen

Una envoltura de sobre pone el mensaje de una aplicación dentro de un sobre que la infraestructura de mensajería entiende: encabezados de enrutamiento, identificadores, marcas de tiempo, tipo de contenido y, a menudo, codificación, compresión o una firma. La infraestructura lee solo el sobre. Del otro lado, un desenvolvedor quita el sobre y le entrega los datos originales al receptor, que nunca tiene que saber que el sobre existió.

## También conocido como

Sobre (envelope), sobre de mensaje (message envelope). El SOAP Envelope y la especificación CloudEvents son sobres estandarizados muy conocidos.

## Intención

Permitir que sistemas que no saben nada de los requisitos de la infraestructura de mensajería participen en un intercambio de mensajes, agregando esos requisitos en un paso de envoltura a la entrada y quitándolos en un paso de desenvoltura a la salida.

## Problema

Una cadena regional de supermercados tiene un sistema de gestión de almacenes escrito hace quince años. Cada cinco minutos escribe un informe de niveles de inventario como un pequeño documento JSON. Un nuevo servicio de reabastecimiento en las oficinas centrales necesita esos informes, y la plataforma de integración de la empresa tiene reglas para cada mensaje que viaja por ella:

- Cada mensaje debe llevar un ID de mensaje único, un tipo, un origen y una marca de tiempo, para poder enrutarse, deduplicarse y auditarse.
- Los mensajes que cruzan de la red de una tienda hacia las oficinas centrales deben ir firmados, para que el receptor pueda distinguir un informe real de uno falsificado.
- Los mensajes con más de diez minutos de antigüedad deben descartarse, porque los niveles de inventario obsoletos causan pedidos malos.

El sistema del almacén no puede cambiarse sin una contratación con el proveedor que nadie quiere pagar. El servicio de reabastecimiento, por su parte, debería ocuparse de los niveles de inventario, no de firmas ni de formatos de encabezados. Si cada lado gestiona por su cuenta las reglas de la infraestructura, el sistema heredado necesita cambios que no puede obtener y el servicio nuevo se llena de preocupaciones de transporte. Y cuando la plataforma cambia su algoritmo de firma, cada productor y cada consumidor cambian también.

## Contexto y fuerzas

- **La infraestructura tiene requisitos que a la aplicación no le importan.** Encabezados de enrutamiento, IDs, expiración, cifrado, firmas.
- **Algunos participantes no pueden cambiarse.** Las aplicaciones empaquetadas y heredadas producen lo que producen.
- **Los receptores quieren datos limpios.** El código de negocio no debería analizar metadatos de transporte.
- **Los metadatos y los datos tienen dueños distintos.** El equipo de plataforma es dueño de los encabezados y la seguridad; los equipos de negocio son dueños de las cargas.
- **Las capas ayudan.** Las redes han demostrado durante décadas que el [encapsulamiento](https://en.wikipedia.org/wiki/Encapsulation_(networking)) permite que cada capa agregue y quite su propio encabezado sin entender las capas de arriba ni de abajo.
- **Cada envoltura es un coste adicional.** Bytes extra, CPU para firmar o cifrar, y un paso de transformación más.

## Solución

Pon un envolvedor entre la aplicación emisora y el canal, y un desenvolvedor entre el canal y la aplicación receptora. El envolvedor toma los datos de la aplicación como una carga opaca, los codifica si hace falta y los coloca dentro de un sobre con los encabezados requeridos. También puede cifrar o firmar la carga. El sistema de mensajería enruta y guarda el sobre solo por sus encabezados. El desenvolvedor verifica y decodifica el sobre y le pasa la carga original al receptor.

Los participantes son:

- **Aplicación de origen**: produce datos en su propio formato, sin saber del sobre.
- **Envolvedor**: construye el sobre, asigna identificadores y marcas de tiempo, codifica, firma o cifra.
- **Sobre**: encabezados más un cuerpo que contiene la carga. Los encabezados son lo que lee la infraestructura.
- **Infraestructura de mensajería**: canales, enrutadores y brokers que actúan solo sobre los encabezados.
- **Desenvolvedor**: valida el sobre (firma, expiración, versión), decodifica la carga y la entrega.
- **Aplicación de destino**: recibe los datos originales.

El sistema postal es la analogía natural. Pones una carta en un sobre y escribes una dirección en él; el servicio postal lee solo el sobre, y quien la recibe tira el sobre. Los sobres también pueden anidarse. Un mensaje envuelto en el sobre de tu plataforma puede envolverse otra vez por un puente hacia la red de un socio, y desenvolverse por el puente correspondiente del otro lado.

La envoltura de sobre es un tipo especial de [Traductor de mensajes](../traductor-de-mensajes/), pero no cambia el significado ni la forma de la carga; agrega y quita una capa. Eso la distingue de un [Enriquecedor de contenido](../enriquecedor-de-contenido/), que agrega datos de negocio a la propia carga, y de un [Indicador de formato](../indicador-de-formato/), que es un encabezado (a menudo dentro de un sobre) que dice en qué formato está la carga. Un [Adaptador de canal](../adaptador-de-canal/) o una [Pasarela de mensajería](../pasarela-de-mensajería/) es a menudo donde ocurre la envoltura en la práctica.

## Estructura

```mermaid
flowchart LR
    WMS[Warehouse system] -->|raw JSON| Wrap[Wrapper]
    Wrap -->|"envelope: id, type, source, time, signature + payload"| Channel[(Message channel)]
    Channel --> Router[Router reads headers]
    Router --> Unwrap[Unwrapper]
    Unwrap -->|raw JSON| Repl[Replenishment service]
```

El sistema del almacén emite su JSON de siempre. El envolvedor agrega los encabezados de la plataforma y una firma. Todo lo que está en medio, incluidos los enrutadores y la auditoría, lee solo los encabezados. El desenvolvedor verifica la firma y la antigüedad del mensaje, quita el sobre, y el servicio de reabastecimiento recibe exactamente el JSON que escribió el almacén.

## Ejemplo

El sobre de abajo sigue la forma de CloudEvents (`specversion`, `id`, `source`, `type`, `time`, `datacontenttype`), con dos atributos de extensión para la expiración y una firma HMAC. La carga viaja codificada en base64 para que la firma cubra exactamente los bytes que produjo el origen.

```typescript
import { createHmac, randomUUID, timingSafeEqual } from "node:crypto";

interface Envelope {
  specversion: "1.0";
  id: string;
  source: string;
  type: string;
  time: string;
  datacontenttype: string;
  expiresat: string;
  correlationid?: string;
  signature: string;     // hex HMAC-SHA256 over headers and payload
  data_base64: string;
}

interface WrapOptions {
  source: string;
  type: string;
  contentType: string;
  ttlMs: number;
  correlationId?: string;
}

class EnvelopeRejectedError extends Error {
  constructor(public readonly reason: "bad-signature" | "expired" | "unsupported-version", public readonly envelopeId: string) {
    super(`envelope ${envelopeId} rejected: ${reason}`);
    this.name = "EnvelopeRejectedError";
  }
}

function signingInput(e: Omit<Envelope, "signature">): string {
  // Fixed field order, so wrapper and unwrapper sign the same string.
  return [e.specversion, e.id, e.source, e.type, e.time, e.datacontenttype, e.expiresat, e.correlationid ?? "", e.data_base64].join("\n");
}

export class EnvelopeWrapper {
  constructor(private readonly signingKey: Buffer, private readonly now: () => Date = () => new Date()) {}

  wrap(payload: Uint8Array, options: WrapOptions): Envelope {
    const time = this.now();
    const unsigned = {
      specversion: "1.0" as const,
      id: randomUUID(),
      source: options.source,
      type: options.type,
      time: time.toISOString(),
      datacontenttype: options.contentType,
      expiresat: new Date(time.getTime() + options.ttlMs).toISOString(),
      correlationid: options.correlationId,
      data_base64: Buffer.from(payload).toString("base64"),
    };
    return { ...unsigned, signature: this.sign(unsigned) };
  }

  unwrap(envelope: Envelope): { payload: Buffer; contentType: string; type: string } {
    if (envelope.specversion !== "1.0") throw new EnvelopeRejectedError("unsupported-version", envelope.id);

    const { signature, ...unsigned } = envelope;
    const expected = Buffer.from(this.sign(unsigned), "hex");
    const actual = Buffer.from(signature, "hex");
    if (actual.length !== expected.length || !timingSafeEqual(actual, expected)) {
      throw new EnvelopeRejectedError("bad-signature", envelope.id);
    }
    if (Date.parse(envelope.expiresat) <= this.now().getTime()) {
      throw new EnvelopeRejectedError("expired", envelope.id);
    }
    return { payload: Buffer.from(envelope.data_base64, "base64"), contentType: envelope.datacontenttype, type: envelope.type };
  }

  private sign(unsigned: Omit<Envelope, "signature">): string {
    return createHmac("sha256", this.signingKey).update(signingInput(unsigned)).digest("hex");
  }
}
```

Del lado de la tienda, un pequeño adaptador recoge los archivos del sistema heredado y los envuelve. Del lado de las oficinas centrales, el consumidor desenvuelve antes de que se ejecute cualquier código de negocio:

```typescript
interface Channel {
  publish(topic: string, envelope: Envelope): Promise<void>;
  consume(topic: string, handler: (envelope: Envelope) => Promise<void>): void;
}

interface StockReport { storeId: string; takenAt: string; levels: { sku: string; onHand: number }[] }

declare const channel: Channel;
declare const signingKey: Buffer;
declare function readNewReportFiles(): AsyncIterable<{ storeId: string; bytes: Uint8Array }>;
declare function planReplenishment(report: StockReport): Promise<void>;
declare function quarantine(envelope: Envelope, reason: string): Promise<void>;

const wrapper = new EnvelopeWrapper(signingKey);

// Store side: the warehouse system is unchanged; the adapter adds the envelope.
for await (const file of readNewReportFiles()) {
  const envelope = wrapper.wrap(file.bytes, {
    source: `urn:store:${file.storeId}:wms`,
    type: "com.example.inventory.stock-report.v1",
    contentType: "application/json",
    ttlMs: 10 * 60_000,
  });
  await channel.publish("inventory.stock-reports", envelope);
}

// Headquarters side: business code sees a StockReport, never an envelope.
channel.consume("inventory.stock-reports", async (envelope) => {
  try {
    const { payload } = wrapper.unwrap(envelope);
    await planReplenishment(JSON.parse(payload.toString("utf8")) as StockReport);
  } catch (error) {
    if (error instanceof EnvelopeRejectedError) return quarantine(envelope, error.reason);
    throw error;
  }
});
```

El sistema del almacén no cambió, y `planReplenishment` no tiene idea de que existen las firmas o la expiración. Cuando la plataforma rota las claves o cambia de algoritmo, solo cambia el envolvedor.

## Cuándo usarlo

- Una aplicación heredada o empaquetada debe enviar o recibir mensajes en una infraestructura que requiere encabezados, codificación o seguridad que la aplicación no puede producir.
- Quieres que los enrutadores, la auditoría y la supervisión funcionen a partir de un conjunto estándar de encabezados, sea cual sea el formato de la carga.
- Los mensajes cruzan una frontera de confianza y necesitan que se les aplique y se les revise una firma o un cifrado en un solo lugar consistente.
- Las cargas son binarias o están en un formato que el transporte no puede llevar directamente, y necesitan codificarse.
- Haces de puente entre sistemas de mensajería que usan convenciones de sobre distintas.

## Cuándo no usarlo

- Tu producto de mensajería ya ofrece los encabezados que necesitas como propiedades nativas del mensaje. Usa esas en lugar de construir un segundo sobre dentro del cuerpo.
- Cada productor y cada consumidor son código moderno que puede fijar encabezados por sí mismo mediante una biblioteca compartida. Una [Pasarela de mensajería](../pasarela-de-mensajería/) puede ser la costura más limpia.
- Necesitas cambiar la estructura o el significado de la carga. Eso es un [Traductor de mensajes](../traductor-de-mensajes/) o un [Enriquecedor de contenido](../enriquecedor-de-contenido/), no un sobre.
- La carga es muy grande. Envolverla no ayuda; guárdala en otro sitio y envía una referencia con un [Comprobante de reclamo](../comprobante-de-reclamo/).
- La seguridad a nivel de transporte, como TLS mutuo entre todas las partes, ya te da las garantías que ibas a agregar por mensaje.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Las aplicaciones sin cambios pueden unirse a un intercambio con requisitos estrictos | Agrega tamaño, CPU y un paso de transformación a cada mensaje |
| La infraestructura funciona a partir de un conjunto estándar de encabezados | El envolvedor y el desenvolvedor deben coincidir exactamente en el formato y las claves |
| La seguridad y la codificación se aplican de forma consistente en un solo lugar | Los sobres anidados pueden hacer más difíciles la depuración y la traza |
| Los receptores obtienen datos limpios, libres de preocupaciones de transporte | Duplica funciones nativas del broker si se aplica sin pensar |
| El formato del sobre puede evolucionar sin tocar las cargas | Perder el sobre al desenvolver puede descartar metadatos útiles, como el ID de correlación |

La tensión central está entre la separación y la duplicación. Un sobre limpio permite que la plataforma y el negocio evolucionen de forma independiente, y esa separación es lo que hace que valga la pena envolver para los sistemas heredados y el tráfico que cruza fronteras. Pero cada producto de mensajería ya tiene algún sobre propio, y envolver un sobre dentro de otro que tú controlas debería ser una decisión deliberada. Usa los encabezados nativos donde basten, y agrega tu propia capa solo para lo que no pueden expresar, como las firmas de extremo a extremo que sobreviven a un salto por un broker distinto.

## Notas de implementación

- **Firma una forma canónica.** El orden de las claves y los espacios en blanco de JSON no son estables. Firma una cadena determinista, como arriba, o firma los bytes de la carga codificada más una lista fija de encabezados.
- **Deja pasar los metadatos útiles.** El desenvolvedor debería entregarle el ID de correlación y el ID de mensaje al contexto de logging del receptor, aunque el código de negocio nunca vea el sobre. Consulta [Identificador de correlación](../identificador-de-correlación/).
- **Versiona el sobre.** Un campo `specversion` te permite cambiar el sobre sin romper a los consumidores antiguos.
- **Usa un estándar donde puedas.** CloudEvents define atributos y vinculaciones para HTTP, AMQP, Kafka y otros, así que las herramientas de ambos lados ya entienden el sobre.
- **Revisa la expiración al desenvolver.** Envolver es el lugar natural para fijar una expiración y desenvolver es el lugar natural para hacerla cumplir (consulta [Expiración de mensajes](../expiración-de-mensajes/)).
- **Prueba los viajes de ida y vuelta.** Para cada tipo de carga, envuelve, luego desenvuelve y compara los bytes. Agrega una prueba de manipulación que cambie un byte y espere `bad-signature`.

## Usos conocidos

- Los mensajes SOAP, donde un elemento Envelope contiene un Header opcional y un Body.
- CloudEvents, una especificación de la Cloud Native Computing Foundation para describir datos de eventos en un sobre común entre transportes.
- El correo electrónico según el RFC 5322, donde campos de encabezado como From, To y Message-ID envuelven el cuerpo del mensaje y los servidores de correo actúan sobre los encabezados.
- La pila de protocolos TCP/IP, donde cada capa envuelve los datos de la capa de arriba con su propio encabezado.
- Los frameworks de mensajería como NServiceBus y MassTransit, que envuelven los mensajes de la aplicación con sus propios encabezados para el tipo, la correlación y el seguimiento de conversaciones.

## Patrones relacionados

- [Mensaje](../mensaje/): la estructura básica de encabezado y cuerpo que un sobre formaliza.
- [Traductor de mensajes](../traductor-de-mensajes/): el patrón general de transformación; una envoltura de sobre es un traductor que agrega y quita una capa.
- [Indicador de formato](../indicador-de-formato/): el encabezado que les dice a los receptores cómo leer la carga, normalmente llevado en el sobre.
- [Adaptador de canal](../adaptador-de-canal/): conecta una aplicación con un canal, y es un lugar común para envolver y desenvolver.
- [Pasarela de mensajería](../pasarela-de-mensajería/): oculta la mensajería del código de la aplicación, incluida la gestión del sobre.
- [Comprobante de reclamo](../comprobante-de-reclamo/): reemplaza una carga grande con una referencia; a menudo se combina con un sobre.
- [Enriquecedor de contenido](../enriquecedor-de-contenido/): agrega datos de negocio a la propia carga en lugar de envolverla.
- [Identificador de correlación](../identificador-de-correlación/): uno de los encabezados más importantes que lleva un sobre.

## Referencias y lecturas adicionales

- Gregor Hohpe y Bobby Woolf, *Enterprise Integration Patterns: Designing, Building, and Deploying Messaging Solutions*, Addison-Wesley, 2003. La entrada original del catálogo para Envelope Wrapper. <https://www.informit.com/store/enterprise-integration-patterns-designing-building-9780321200686>
- Gregor Hohpe y Bobby Woolf, «Envelope Wrapper», enterpriseintegrationpatterns.com. <https://www.enterpriseintegrationpatterns.com/patterns/messaging/EnvelopeWrapper.html>
- CloudEvents, «CloudEvents Specification», versión 1.0. <https://github.com/cloudevents/spec/blob/main/cloudevents/spec.md>
- W3C, «SOAP Version 1.2 Part 1: Messaging Framework». <https://www.w3.org/TR/soap12-part1/>
- P. Resnick (editor), «Internet Message Format», RFC 5322, IETF, 2008. <https://www.rfc-editor.org/rfc/rfc5322>
- Documentación de RabbitMQ, «AMQP 0-9-1 Model Explained». <https://www.rabbitmq.com/tutorials/amqp-concepts>
- Wikipedia, «Encapsulation (networking)». <https://en.wikipedia.org/wiki/Encapsulation_(networking)>
- Wikipedia, «SOAP». <https://en.wikipedia.org/wiki/SOAP>
