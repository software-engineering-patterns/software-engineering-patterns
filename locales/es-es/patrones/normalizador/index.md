---
title: Normalizador
slug: normalizador
category: enterprise-integration
kind: pattern
summary: Enruta cada mensaje entrante a un traductor elegido según su formato, para que los mensajes semánticamente equivalentes que llegan con formas distintas salgan todos en un formato común.
aliases:
  - Normalizer
tags:
  - messaging
  - message-transformation
  - data-formats
  - integration
related:
  - traductor-de-mensajes
  - modelo-de-datos-canónico
  - enrutador-basado-en-contenido
  - indicador-de-formato
  - canal-por-tipo-de-datos
  - canal-de-mensajes-inválidos
  - capa-anticorrupción
  - lector-tolerante
---
# Normalizador

## Resumen

Un normalizador acepta mensajes que significan lo mismo pero llegan en formatos distintos, detecta qué formato usa cada uno y lo entrega al traductor correspondiente. Cada traductor produce el mismo formato de salida, así que todo lo posterior ve una sola forma. Es un [Enrutador basado en contenido](../enrutador-basado-en-contenido/) seguido de un conjunto de traductores del patrón [Traductor de mensajes](../traductor-de-mensajes/), empaquetados como un solo componente.

## Intención

Permitir que un sistema reciba el mismo tipo de mensaje de negocio de muchos orígenes, cada uno con su propio formato, mientras el resto del sistema trata con exactamente un formato.

## Problema

Considera una empresa de logística que sigue paquetes enviados por varias paqueterías. Cada paquetería empuja actualizaciones de seguimiento a un extremo de [webhook](https://en.wikipedia.org/wiki/Webhook), y cada una habla su propio dialecto:

- La paquetería A envía JSON con `trackingNumber`, una marca de tiempo [ISO 8601](https://en.wikipedia.org/wiki/ISO_8601) y códigos de estado como `"OUT_FOR_DELIVERY"`.
- La paquetería B envía JSON con `awb` (guía aérea), una marca de tiempo Unix en segundos y códigos de estado numéricos donde `30` significa «en tránsito».
- La paquetería C, un socio regional más antiguo, sube líneas de texto separadas por punto y coma con un formato de fecha local y una columna de estado en texto libre.

Las tres describen el mismo evento: «el paquete X alcanzó el estado Y en el momento Z, en la ubicación L». Aun así, si cada formato fluye directo hacia el servicio de seguimiento, el servicio de notificaciones a clientes y el pipeline de analítica de entregas, cada uno de esos consumidores crece con tres ramas de análisis. Agregar una cuarta paquetería implica cambiarlos todos. Peor aún, las ramas se separan: analítica asigna el código `35` de la paquetería B a «retrasado» mientras que notificaciones lo trata como «en tránsito», y los clientes reciben correos que contradicen el panel.

Lo que quieres es un solo lugar donde «una actualización de rastreo de una paquetería en el formato que sea» se convierta en «un evento de seguimiento en nuestro formato».

## Contexto y fuerzas

- **Los orígenes están fuera de tu control.** Los socios, los sistemas adquiridos y los proveedores tienen cada uno sus propios formatos y no los van a cambiar por ti.
- **El significado se comparte, la sintaxis no.** Los mensajes llevan los mismos hechos de negocio, así que es posible una representación común.
- **Los consumidores no deberían saber de los orígenes.** Un consumidor que debe reconocer cada formato de origen se acopla a cada socio.
- **Los orígenes nuevos llegan con el tiempo.** Agregar uno debería ser un cambio local.
- **Detectar el formato no siempre es trivial.** A veces un encabezado, un extremo o un canal identifica el formato; a veces debes olfatear el contenido.
- **La entrada no reconocida debe ir a algún sitio.** Descartar en silencio o analizar a medias un mensaje es peor que rechazarlo ruidosamente.

## Solución

Pon un normalizador en el punto de entrada de este tipo de mensaje. Tiene dos partes que trabajan juntas:

- **Detector de formato (enrutador)**: examina cada mensaje entrante y decide en qué formato está. Puede usar un encabezado como un [Indicador de formato](../indicador-de-formato/), el canal o el extremo por el que llegó el mensaje, o el propio contenido (un elemento raíz, un nombre de campo, un prefijo mágico).
- **Traductores**: uno por formato de origen, cada uno convierte ese formato al formato de salida común. Cada traductor conoce exactamente un dialecto.

Todo lo que producen los traductores va a un solo canal de salida. Los mensajes que el detector no puede clasificar, o que un traductor no puede analizar, van a un [Canal de mensajes inválidos](../canal-de-mensajes-inválidos/) para su inspección.

El formato de salida normalmente es un mensaje del [Modelo de datos canónico](../modelo-de-datos-canónico/), aunque no tiene por qué serlo. La distinción importa: el modelo de datos canónico es el formato de destino acordado y compartido entre muchas integraciones, mientras que el normalizador es el mecanismo que convierte muchas variantes de un tipo de mensaje a un solo formato. Puedes normalizar a un formato privado de un consumidor.

Compara con los vecinos. Un traductor de mensajes simple convierte un formato conocido en otro. Un enrutador basado en contenido elige un destino sin cambiar el mensaje. El normalizador los combina, y su característica definitoria es la forma de muchos a uno: muchos formatos de entrada, un formato de salida, para un tipo de mensaje.

## Estructura

```mermaid
flowchart LR
    IN[Incoming tracking updates] --> D{Format detector}
    D -->|carrier A JSON| TA[Translator A]
    D -->|carrier B JSON| TB[Translator B]
    D -->|carrier C text| TC[Translator C]
    D -->|unknown| INV[Invalid message channel]
    TA --> OUT[Normalized TrackingEvent channel]
    TB --> OUT
    TC --> OUT
```

El detector se ubica delante de los traductores y nunca cambia un mensaje; solo clasifica. Cada traductor gestiona un origen y emite el formato común. Los consumidores posteriores se suscriben al único canal de salida y nunca ven un mensaje específico de una paquetería. Agregar una paquetería implica agregar un traductor y una regla de detección.

## Ejemplo

Este normalizador en TypeScript gestiona los tres formatos de paquetería del problema. Las reglas de detección usan el encabezado de origen del webhook cuando está presente y, si no, recurren a olfatear el contenido. Cada traductor es un objeto pequeño con una revisión `canHandle` y una función `translate`, así que agregar una paquetería es cuestión de agregar una entrada a la lista.

```typescript
export type TrackingStatus = "label-created" | "in-transit" | "out-for-delivery" | "delivered" | "exception";

export interface TrackingEvent {
  carrier: "carrier-a" | "carrier-b" | "carrier-c";
  trackingNumber: string;
  status: TrackingStatus;
  occurredAt: string; // ISO 8601, UTC
  location?: string;
}

export interface RawMessage {
  headers: Record<string, string | undefined>;
  body: string;
}

interface FormatTranslator {
  readonly name: TrackingEvent["carrier"];
  canHandle(message: RawMessage): boolean;
  translate(message: RawMessage): TrackingEvent[];
}

class UnparseableMessageError extends Error {}

const carrierA: FormatTranslator = {
  name: "carrier-a",
  canHandle: (m) => m.headers["x-source"] === "carrier-a" || m.body.includes('"trackingNumber"'),
  translate(m) {
    const data = JSON.parse(m.body) as { trackingNumber: string; status: string; timestamp: string; city?: string };
    const statuses: Record<string, TrackingStatus> = {
      LABEL_CREATED: "label-created",
      IN_TRANSIT: "in-transit",
      OUT_FOR_DELIVERY: "out-for-delivery",
      DELIVERED: "delivered",
    };
    return [{
      carrier: "carrier-a",
      trackingNumber: data.trackingNumber,
      status: statuses[data.status] ?? "exception",
      occurredAt: new Date(data.timestamp).toISOString(),
      location: data.city,
    }];
  },
};

const carrierB: FormatTranslator = {
  name: "carrier-b",
  canHandle: (m) => m.headers["x-source"] === "carrier-b" || m.body.includes('"awb"'),
  translate(m) {
    const data = JSON.parse(m.body) as { awb: string; code: number; ts: number; hub?: string };
    const status: TrackingStatus =
      data.code === 10 ? "label-created"
      : data.code === 30 ? "in-transit"
      : data.code === 40 ? "out-for-delivery"
      : data.code === 50 ? "delivered"
      : "exception";
    return [{
      carrier: "carrier-b",
      trackingNumber: data.awb,
      status,
      occurredAt: new Date(data.ts * 1000).toISOString(),
      location: data.hub,
    }];
  },
};

const carrierC: FormatTranslator = {
  name: "carrier-c",
  canHandle: (m) => m.headers["x-source"] === "carrier-c" || /^[A-Z0-9]+;\d{2}\.\d{2}\.\d{4}/.test(m.body),
  translate(m) {
    // One update per line: TRACKING;DD.MM.YYYY HH:MM;STATUS TEXT;DEPOT
    return m.body.trim().split("\n").map((line) => {
      const [trackingNumber, when, statusText, depot] = line.split(";");
      const match = /^(\d{2})\.(\d{2})\.(\d{4}) (\d{2}):(\d{2})$/.exec(when ?? "");
      if (!trackingNumber || !match || !statusText) throw new UnparseableMessageError(`Bad line: ${line}`);
      const [, dd, mm, yyyy, hh, min] = match;
      const text = statusText.toLowerCase();
      const status: TrackingStatus =
        text.includes("zugestellt") || text.includes("delivered") ? "delivered"
        : text.includes("zustellung") ? "out-for-delivery"
        : text.includes("transit") ? "in-transit"
        : "exception";
      return {
        carrier: "carrier-c" as const,
        trackingNumber,
        status,
        occurredAt: new Date(Date.UTC(+yyyy, +mm - 1, +dd, +hh, +min)).toISOString(),
        location: depot?.trim() || undefined,
      };
    });
  },
};

export class TrackingNormalizer {
  constructor(
    private readonly translators: readonly FormatTranslator[],
    private readonly publish: (event: TrackingEvent) => Promise<void>,
    private readonly reject: (message: RawMessage, reason: string) => Promise<void>,
  ) {}

  async handle(message: RawMessage): Promise<void> {
    const translator = this.translators.find((t) => t.canHandle(message));
    if (!translator) {
      await this.reject(message, "unrecognized format");
      return;
    }
    let events: TrackingEvent[];
    try {
      events = translator.translate(message);
    } catch (error) {
      await this.reject(message, `${translator.name}: ${(error as Error).message}`);
      return;
    }
    for (const event of events) await this.publish(event);
  }
}
```

Conectarlo requiere la lista de traductores y dos canales:

```typescript
const normalizer = new TrackingNormalizer(
  [carrierA, carrierB, carrierC],
  (event) => broker.send("tracking.events", JSON.stringify(event)),
  (message, reason) => broker.send("tracking.invalid", JSON.stringify({ reason, message })),
);

await normalizer.handle({
  headers: { "x-source": "carrier-b" },
  body: '{"awb":"7781200045","code":30,"ts":1765440000,"hub":"Leipzig"}',
});

declare const broker: { send(channel: string, body: string): Promise<void> };
```

Observa que el encabezado de origen gana sobre el olfateo. Olfatear el contenido es un último recurso, y el orden de la lista importa cuando dos olfateadores podrían coincidir. El traductor de la paquetería C también muestra que un normalizador puede dividir una entrada en varios mensajes de salida, lo cual es común con los formatos por lotes. (Las marcas de tiempo locales de la paquetería C se tratan aquí como UTC por brevedad; un traductor real aplicaría la zona horaria del socio).

## Cuándo usarlo

- Varios orígenes envían el mismo tipo de mensaje de negocio en formatos distintos, y no puedes hacer que se pongan de acuerdo.
- Integras socios, empresas adquiridas o productos de proveedores, y aparecen nuevos con el tiempo.
- De otro modo, varios consumidores analizarían cada uno todos los formatos de origen.
- Estás adoptando un [Modelo de datos canónico](../modelo-de-datos-canónico/) y necesitas un lugar donde convertir los formatos heredados a él.
- Necesitas un solo lugar para hacer cumplir una semántica consistente, como asignar los códigos de estado o las zonas horarias de forma idéntica para todos.

## Cuándo no usarlo

- Solo hay un formato de origen. Un solo [Traductor de mensajes](../traductor-de-mensajes/) basta.
- Los mensajes no son semánticamente equivalentes. Forzar un pedido y una factura en un solo esquema produce un tipo unión vago que no le sirve a nadie. Usa canales separados y un [Canal por tipo de datos](../canal-por-tipo-de-datos/) por tipo.
- Los orígenes difieren solo en campos opcionales que un [Lector tolerante](../lector-tolerante/) puede ignorar.
- Los consumidores de verdad necesitan detalles específicos del origen que el formato común descartaría, como los campos de diagnóstico propietarios de una paquetería. Normaliza el núcleo común y pasa el original junto con él, o deja que ese consumidor lea la fuente en bruto.
- Cada origen ya tiene su propio canal y tú controlas ambos extremos. Un traductor en cada canal es más simple que un enrutador más traductores.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Los consumidores ven un formato y siguen sin saber de los orígenes | El formato común puede perder detalles específicos del origen |
| Agregar un origen es un cambio local: un traductor, una regla | Olfatear el contenido puede clasificar mal los mensajes cuando los formatos se parecen |
| Un solo lugar para hacer cumplir la asignación semántica (códigos, unidades, zonas horarias) | Se vuelve un cuello de botella y un punto de coordinación si cada equipo lo edita |
| La entrada no reconocida falla de forma visible en un solo lugar | Los traductores que asignan en silencio valores desconocidos a valores predeterminados pueden ocultar problemas de calidad de datos |
| Fácil de probar: cada traductor es una función pura con entradas de muestra | Los cambios al formato común se propagan por cada traductor |

La tensión central está entre la uniformidad y la fidelidad. Cuanto más agresivamente normalices, más simples se vuelven los consumidores, y más matices del origen descartas. Elige el formato de salida según lo que los consumidores realmente necesitan, conserva una copia en bruto del original (o una referencia a él) para el diagnóstico, y enruta todo lo que no puedas asignar con confianza a un estado de excepción explícito o al canal de inválidos en lugar de adivinar.

## Notas de implementación

- **Prefiere la identificación explícita del formato.** Los extremos separados por origen, un encabezado de origen o un [Indicador de formato](../indicador-de-formato/) son mejores que olfatear el contenido. Olfatea solo como último recurso, y haz que las reglas sean mutuamente excluyentes.
- **Mantén puros los traductores.** Un traductor que solo convierte datos es fácil de probar unitariamente con mensajes de muestra grabados de cada origen. Guarda esas muestras en el repositorio como datos de prueba.
- **Cuenta los valores desconocidos.** Asignar un código de estado no reconocido a `"exception"` es razonable, pero emite una métrica cuando pase, o el nuevo código de un socio pasará desapercibido durante meses.
- **Conserva la procedencia.** Lleva el nombre del origen y el ID del mensaje original en la salida normalizada para que el personal de soporte pueda rastrear un evento extraño hasta su entrada en bruto.
- **Normaliza en el borde.** Pon el normalizador tan cerca del punto de entrada como sea posible, con el mismo espíritu que una [Capa anticorrupción](../capa-anticorrupción/), para que los formatos ajenos nunca se filtren hacia dentro.
- **Versiona la salida.** Cuando el formato común cambie, publica la nueva versión junto a la antigua hasta que los consumidores migren.

## Usos conocidos

- Apache Camel documenta el EIP Normalizer como un Content-Based Router combinado con Message Translators, usando sus bloques de construcción de enrutamiento y de transformación.
- Las plataformas de integración como MuleSoft Anypoint, Azure Logic Apps y Spring Integration implementan comúnmente la normalización como un paso de enrutamiento seguido de transformadores por formato.
- Las pasarelas de intercambio electrónico de datos (EDI) normalizan de forma rutinaria los documentos de los socios en formatos como ANSI X12, EDIFACT y archivos planos específicos de cada socio a un formato interno antes de pasarlos a los sistemas de planificación de recursos empresariales.
- Los centros de pagos y de banca normalizan los formatos de mensajes heredados a representaciones ISO 20022 durante los programas de migración.

## Patrones relacionados

- [Traductor de mensajes](../traductor-de-mensajes/): convierte un formato en otro; un normalizador contiene un traductor por formato de origen.
- [Enrutador basado en contenido](../enrutador-basado-en-contenido/): elige un destino según el contenido; el detector del normalizador es uno.
- [Modelo de datos canónico](../modelo-de-datos-canónico/): el formato de destino compartido que un normalizador produce a menudo.
- [Indicador de formato](../indicador-de-formato/): un campo o encabezado que le dice al detector qué formato tiene, evitando adivinar.
- [Canal por tipo de datos](../canal-por-tipo-de-datos/): un canal por tipo de mensaje; la normalización ocurre dentro de un tipo, no entre tipos.
- [Canal de mensajes inválidos](../canal-de-mensajes-inválidos/): a donde van los mensajes cuando ningún traductor los acepta.
- [Capa anticorrupción](../capa-anticorrupción/): una frontera del diseño guiado por el dominio que traduce modelos ajenos; un normalizador es a menudo su implementación del lado de la mensajería.
- [Lector tolerante](../lector-tolerante/): absorbe variaciones menores sin un traductor; úsalo cuando los formatos difieren solo un poco.

## Referencias y lecturas adicionales

- Gregor Hohpe y Bobby Woolf, *Enterprise Integration Patterns: Designing, Building, and Deploying Messaging Solutions*, Addison-Wesley, 2003. El capítulo 8, «Message Transformation», presenta Normalizer.
- Gregor Hohpe y Bobby Woolf, «Normalizer», sitio web de Enterprise Integration Patterns. <https://www.enterpriseintegrationpatterns.com/patterns/messaging/Normalizer.html>
- Gregor Hohpe y Bobby Woolf, «Message Translator», sitio web de Enterprise Integration Patterns. <https://www.enterpriseintegrationpatterns.com/patterns/messaging/MessageTranslator.html>
- Documentación de Apache Camel, «Normalizer». <https://camel.apache.org/components/latest/eips/normalizer.html>
- Documentación de referencia de Spring Integration, «Transformer». <https://docs.spring.io/spring-integration/reference/transformer.html>
- Eric Evans, *Domain-Driven Design: Tackling Complexity in the Heart of Software*, Addison-Wesley, 2003. El capítulo 14 cubre la Anti-Corruption Layer.
- Martin Fowler, «TolerantReader», martinfowler.com, 2011. <https://martinfowler.com/bliki/TolerantReader.html>
- Wikipedia, «Data mapping». <https://en.wikipedia.org/wiki/Data_mapping>
- Wikipedia, «Electronic Data Interchange». <https://en.wikipedia.org/wiki/Electronic_Data_Interchange>
