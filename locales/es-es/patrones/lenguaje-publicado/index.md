---
title: Lenguaje publicado
slug: lenguaje-publicado
category: domain-driven-design
kind: pattern
summary: Intercambia información entre contextos delimitados en un lenguaje compartido y bien documentado al que cada lado traduce de ida y de vuelta, en lugar de hacerlo en el modelo interno de algún contexto.
aliases:
  - PL
  - Published Language
tags:
  - domain-driven-design
  - strategic-design
  - context-mapping
  - integration
  - schemas
related:
  - servicio-de-host-abierto
  - capa-anticorrupción
  - conformista
  - modelo-de-datos-canónico
  - mapa-de-contextos
  - lector-tolerante
  - evento-de-dominio
  - contratos-dirigidos-por-el-consumidor
---
# Lenguaje publicado

## Resumen

Un lenguaje publicado es un formato compartido y documentado para intercambiar información del dominio entre contextos delimitados (consulta [Contexto delimitado](../contexto-delimitado/)). Cada contexto conserva su propio modelo interno y traduce hacia y desde el lenguaje publicado en su frontera. El lenguaje puede ser un estándar de la industria como iCalendar o HL7 FHIR, o uno que tu organización define y del que es dueña, como un conjunto versionado de esquemas de eventos. En cualquier caso, está por escrito, versionado e independiente del código de cualquier equipo en particular.

## También conocido como

PL (Published Language), sobre todo en los diagramas del [Mapa de contextos](../mapa-de-contextos/), donde a menudo aparece junto a OHS (consulta [Servicio de host abierto](../servicio-de-host-abierto/)).

## Intención

Darles a dos o más contextos delimitados un medio común de comunicación que sea preciso, documentado y estable, para que la traducción ocurra una vez por contexto hacia un lenguaje conocido en lugar de una vez por cada par de contextos hacia los modelos internos del otro.

## Problema

Una empresa de logística opera tres sistemas a los que les importan los envíos: el contexto de reservas donde las personas clientes crean envíos, el contexto de rutas que planifica los tramos de los camiones y el contexto de facturación que les cobra a las personas clientes. Al principio, reservas simplemente serializaba su clase `Shipment` a JSON y la enviaba a los demás. Rutas y facturación escribieron cada uno código para analizar ese JSON.

Después reservas renombró `weight` a `grossWeightKg` durante una refactorización. Rutas se rompió a las 2:00. Facturación no se rompió, pero empezó en silencio a facturar cada envío con peso cero, porque su analizador ponía en cero los campos faltantes. Nadie había escrito lo que significaba el mensaje, qué campos eran obligatorios ni qué unidades usaban. El «formato de integración» era como se viera la clase de reservas esa semana.

Ahora un cuarto contexto, aduanas, necesita los datos de los envíos, y un socio externo también los quiere. Copiarles el modelo interno de reservas encadenaría a los cuatro al calendario de refactorización de un equipo. Pedirle a cada par de sistemas que acuerde su propio formato crearía una red de formatos que crece con el cuadrado del número de sistemas.

## Contexto y fuerzas

- **Los modelos internos deberían evolucionar libremente.** Cada contexto delimitado refina su modelo a medida que aprende. Exponer ese modelo directamente convierte cada refactorización en un evento entre equipos.
- **La traducción es inevitable.** Los contextos tienen modelos distintos a propósito, así que algo debe traducir. La pregunta es entre qué.
- **Los formatos por pares no escalan.** Con n contextos intercambiando datos, las traducciones por pares se acercan a n al cuadrado. Un lenguaje central compartido necesita solo una traducción por contexto.
- **La ambigüedad es costosa.** Las unidades, las zonas horarias, la opcionalidad y los formatos de los identificadores causan defectos reales cuando se dan por sentados en lugar de declararse.
- **Puede que ya existan estándares.** Muchos dominios tienen lenguajes de intercambio maduros. Inventar el tuyo cuando ya existe uno desperdicia esfuerzo y limita a los socios.
- **Un lenguaje compartido es en sí mismo una dependencia.** Cambiarlo requiere coordinación con cada participante, así que debe cambiar despacio y de forma compatible.

## Solución

Elige, o diseña, un lenguaje compartido y bien documentado que pueda llevar la información del dominio que los contextos necesitan intercambiar, y haz que cada contexto traduzca hacia y desde él en su frontera. El lenguaje tiene un hogar: una especificación, un repositorio de esquemas o un documento de estándares, con un dueño y versionado de forma explícita.

Los participantes son:

- **Lenguaje publicado**: el vocabulario, la estructura y la semántica de la información intercambiada, escritos como una especificación (JSON Schema, Protocol Buffers, Avro, XML Schema, un documento OpenAPI o AsyncAPI, o un estándar de la industria), con prosa que describe el significado, las unidades y los invariantes.
- **Dueño**: el equipo o el organismo de estándares que mantiene el lenguaje y su política de versiones.
- **Productores**: contextos que traducen de su modelo interno al lenguaje al enviar.
- **Consumidores**: contextos que traducen del lenguaje a su modelo interno al recibir, a menudo en una [Capa anticorrupción](../capa-anticorrupción/), o que lo adoptan directamente como un [Conformista](../conformista/).
- **Validadores y herramientas**: tipos generados, validación en tiempo de ejecución, comprobaciones de compatibilidad y documentación producidos a partir de la especificación.

El lenguaje publicado trata del lenguaje; el [Servicio de host abierto](../servicio-de-host-abierto/) trata del protocolo (las operaciones y el acceso). A menudo se combinan: un servicio de host abierto habla un lenguaje publicado. Pero un lenguaje publicado también funciona sin ningún servicio, por ejemplo, como un formato de archivo intercambiado por lotes o como el contenido de los eventos en un broker de mensajes.

También se distingue de un [Modelo de datos canónico](../modelo-de-datos-canónico/), el patrón de integración empresarial de un solo modelo de datos al que se mapean todas las aplicaciones de una organización. Un modelo canónico a menudo aspira a cubrir toda la empresa y tiende a convertirse en un esquema lento que quiere ser todo para todos. Un lenguaje publicado se limita a un intercambio específico entre contextos específicos, y puede haber varios.

## Estructura

```mermaid
flowchart LR
    Booking["Booking context<br/>internal Shipment model"] -- translate out --> PL[("Published language<br/>shipment.booked v1<br/>schema + docs")]
    PL -- translate in --> Routing["Routing context<br/>Leg, Load"]
    PL -- translate in --> Billing["Billing context<br/>ChargeableItem"]
    PL -- translate in --> Customs["Customs context<br/>Declaration"]
    PL -- as-is --> Partner["External partner"]
```

El lenguaje publicado está en el centro como un artefacto documentado, no como un componente en ejecución. Reservas traduce su `Shipment` interno a un mensaje `shipment.booked` v1. Cada consumidor traduce ese mensaje a su propio modelo. Cuando reservas refactoriza, solo cambia la traducción de salida de reservas. Cuando el lenguaje mismo necesita crecer, su dueño añade campos opcionales de forma compatible o publica una versión nueva junto a la antigua.

## Ejemplo

El equipo de reservas es dueño de un pequeño lenguaje publicado para los eventos de envíos. La especificación vive en un paquete compartido; los tipos de TypeScript y un validador en tiempo de ejecución son su forma en código. Los equipos reales a menudo generan ambos a partir de JSON Schema o Protocol Buffers; esta versión escrita a mano muestra lo que importa.

```typescript
// @acme/shipping-language: the published language, versioned independently of any service.
export const SHIPMENT_BOOKED_V1 = "com.acme.shipping.shipment.booked.v1" as const;

/** Weights are in kilograms; dimensions in centimeters; times are ISO 8601 UTC. */
export interface ShipmentBookedV1 {
  type: typeof SHIPMENT_BOOKED_V1;
  shipmentId: string;          // "SHP-" followed by 10 digits
  bookedAt: string;
  origin: { countryCode: string; postalCode: string };      // ISO 3166-1 alpha-2
  destination: { countryCode: string; postalCode: string };
  pieces: { grossWeightKg: number; lengthCm: number; widthCm: number; heightCm: number }[];
  declaredValue?: { amount: string; currency: string };     // decimal string, ISO 4217
}

export type ValidationResult<T> = { ok: true; value: T } | { ok: false; errors: string[] };

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null;
const isPositive = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v) && v > 0;

export function parseShipmentBookedV1(input: unknown): ValidationResult<ShipmentBookedV1> {
  const errors: string[] = [];
  if (!isRecord(input)) return { ok: false, errors: ["message must be an object"] };
  if (input.type !== SHIPMENT_BOOKED_V1) errors.push(`unexpected type ${String(input.type)}`);
  if (typeof input.shipmentId !== "string" || !/^SHP-\d{10}$/.test(input.shipmentId)) errors.push("shipmentId is malformed");
  if (typeof input.bookedAt !== "string" || Number.isNaN(Date.parse(input.bookedAt))) errors.push("bookedAt must be ISO 8601");
  for (const end of ["origin", "destination"] as const) {
    const place = input[end];
    if (!isRecord(place) || typeof place.countryCode !== "string" || !/^[A-Z]{2}$/.test(place.countryCode)) {
      errors.push(`${end}.countryCode must be ISO 3166-1 alpha-2`);
    }
  }
  if (!Array.isArray(input.pieces) || input.pieces.length === 0) errors.push("pieces must be a non-empty array");
  else input.pieces.forEach((p: unknown, i) => {
    const piece = isRecord(p) ? p : undefined;
    if (!piece || !["grossWeightKg", "lengthCm", "widthCm", "heightCm"].every((k) => isPositive(piece[k]))) {
      errors.push(`pieces[${i}] needs positive weight and dimensions`);
    }
  });
  // Unknown extra fields are ignored on purpose, so the language can grow additively.
  return errors.length ? { ok: false, errors } : { ok: true, value: input as unknown as ShipmentBookedV1 };
}
```

El contexto de reservas traduce desde su propio modelo. Su `Shipment` interno usa libras y pulgadas porque sus clientes están mayormente en Estados Unidos; al lenguaje publicado no le importa.

```typescript
import { SHIPMENT_BOOKED_V1, type ShipmentBookedV1 } from "@acme/shipping-language";

interface Parcel { weightLb: number; dimsIn: [number, number, number] }
interface Shipment {
  id: string;
  createdAt: Date;
  from: { country: string; zip: string };
  to: { country: string; zip: string };
  parcels: Parcel[];
  insuredValueCents?: number;
}

const LB_TO_KG = 0.45359237;
const IN_TO_CM = 2.54;
const round = (n: number, places = 2) => Math.round(n * 10 ** places) / 10 ** places;

export function toShipmentBookedV1(s: Shipment): ShipmentBookedV1 {
  return {
    type: SHIPMENT_BOOKED_V1,
    shipmentId: s.id,
    bookedAt: s.createdAt.toISOString(),
    origin: { countryCode: s.from.country, postalCode: s.from.zip },
    destination: { countryCode: s.to.country, postalCode: s.to.zip },
    pieces: s.parcels.map((p) => ({
      grossWeightKg: round(p.weightLb * LB_TO_KG),
      lengthCm: round(p.dimsIn[0] * IN_TO_CM, 1),
      widthCm: round(p.dimsIn[1] * IN_TO_CM, 1),
      heightCm: round(p.dimsIn[2] * IN_TO_CM, 1),
    })),
    ...(s.insuredValueCents !== undefined && {
      declaredValue: { amount: (s.insuredValueCents / 100).toFixed(2), currency: "USD" },
    }),
  };
}
```

El contexto de facturación traduce hacia dentro, a un modelo que solo conoce el peso facturable.

```typescript
import { parseShipmentBookedV1 } from "@acme/shipping-language";

interface ChargeableItem { shipmentRef: string; chargeableKg: number; lane: string }

const VOLUMETRIC_DIVISOR = 5000; // cm³ per kg, a common carrier convention

export function onShipmentBooked(raw: unknown): ChargeableItem {
  const parsed = parseShipmentBookedV1(raw);
  if (!parsed.ok) throw new Error(`Rejected shipment.booked message: ${parsed.errors.join("; ")}`);
  const m = parsed.value;

  const chargeableKg = m.pieces.reduce((sum, p) => {
    const volumetric = (p.lengthCm * p.widthCm * p.heightCm) / VOLUMETRIC_DIVISOR;
    return sum + Math.max(p.grossWeightKg, volumetric);
  }, 0);

  return {
    shipmentRef: m.shipmentId,
    chargeableKg: Math.ceil(chargeableKg * 2) / 2, // bill in half-kilogram steps
    lane: `${m.origin.countryCode}-${m.destination.countryCode}`,
  };
}
```

Si reservas cambia después internamente al sistema métrico, solo cambia `toShipmentBookedV1`. Si rutas necesita una bandera de mercancías peligrosas, el dueño del lenguaje añade un campo opcional `dangerousGoods` a v1, y los consumidores que ignoran los campos desconocidos siguen funcionando.

## Cuándo usarlo

- Varios contextos, o socios externos, intercambian el mismo tipo de información.
- Quieres que los productores refactoricen sus modelos internos sin coordinarse con cada consumidor.
- El significado de los datos (unidades, códigos, zonas horarias, opcionalidad) ha causado o podría causar defectos.
- Ya existe un estándar de la industria para el intercambio: calendarios, expedientes médicos, mensajes financieros, [intercambio electrónico de datos](https://en.wikipedia.org/wiki/Electronic_data_interchange).
- Publicas eventos de dominio (consulta [Evento de dominio](../evento-de-dominio/)) a los que se suscriben muchos consumidores, y esos eventos necesitan un contrato duradero.
- Expones un [Servicio de host abierto](../servicio-de-host-abierto/) y necesitas una descripción precisa de sus mensajes.

## Cuándo no usarlo

- Dos contextos con un equipo muy unido y un solo punto de integración. Un [Núcleo compartido](../núcleo-compartido/) o un formato simple acordado puede ser más barato que un lenguaje formal.
- El dominio todavía es volátil y nadie sabe aún cuáles son los conceptos correctos. Formalizar demasiado pronto congela conjeturas.
- Te tienta modelar toda la empresa en un solo esquema. Eso es un [Modelo de datos canónico](../modelo-de-datos-canónico/), con sus propios costes; mantén los lenguajes publicados limitados a intercambios reales.
- Los datos son puramente internos a un contexto delimitado. Los formatos de persistencia internos no necesitan publicarse.
- Un estándar existente encaja pero preferirías inventar el tuyo por comodidad. Adoptar el estándar suele ser más barato a la larga.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Los productores y los consumidores hacen evolucionar sus modelos internos de forma independiente | Cada contexto paga por traducir hacia y desde el lenguaje |
| Las traducciones crecen linealmente con los participantes, no de forma cuadrática | El lenguaje pasa a ser una dependencia compartida que cambia despacio |
| La semántica precisa (unidades, códigos, opcionalidad) reduce los defectos de integración | Diseñar un buen lenguaje requiere experiencia en el dominio y cuidado |
| Los lenguajes estándar abren la puerta a socios y herramientas comerciales | Los estándares pueden ser grandes, complejos y solo en parte relevantes |
| Las especificaciones hacen posibles los tipos generados, la validación y la documentación | La gobernanza (propiedad, revisión, versionado) añade proceso |

La tensión central está entre un lenguaje lo bastante general para servir a muchos participantes y uno lo bastante específico para ser preciso. Un lenguaje que trata de cubrir todos los usos acaba siendo un esquema extenso y vago; uno que se ajusta demasiado a un solo productor es solo el modelo interno de ese productor con un número de versión. Limita cada lenguaje publicado a un intercambio claro, escribe la semántica con tanto cuidado como la sintaxis y hazlo evolucionar de forma aditiva.

## Notas de implementación

- **Escribe la semántica, no solo el esquema.** Un esquema dice que `grossWeightKg` es un número. La documentación debe decir que es bruto, en kilogramos, por pieza y mayor que cero.
- **Versiona el lenguaje aparte de los servicios.** Empaquétalo por separado, con su propio número de versión, idealmente siguiendo el [Versionado semántico](../versionado-semántico/).
- **Prefiere el cambio aditivo.** Añade campos opcionales; nunca reutilices uno existente para otro propósito. Los consumidores deberían leer con tolerancia (consulta [Lector tolerante](../lector-tolerante/)).
- **Comprueba la compatibilidad automáticamente.** Los registros de esquemas para Avro, Protocol Buffers o JSON Schema pueden rechazar cambios incompatibles en el momento de publicar. Los [Contratos dirigidos por el consumidor](../contratos-dirigidos-por-el-consumidor/) añaden evidencia de lo que los consumidores de verdad usan.
- **Usa sobres para los metadatos.** Estándares como CloudEvents separan los metadatos del evento (tipo, origen, momento, id) del contenido del dominio, lo que mantiene centrado tu lenguaje.
- **Mantén la traducción en el borde.** Los productores y los consumidores traducen en un módulo de mapeo dedicado, nunca disperso por el código del dominio.
- **No dejes que una biblioteca se convierta en el lenguaje.** Distribuir clases generadas es cómodo, pero la especificación, no el paquete, es la fuente de verdad.

## Usos conocidos

- iCalendar (RFC 5545) es un lenguaje publicado para datos de calendario al que traducen de ida y de vuelta aplicaciones de calendario de distintos proveedores.
- HL7 FHIR define recursos como `Patient` y `Observation` como un lenguaje publicado para el intercambio de datos de salud.
- ISO 20022 define los mensajes financieros que usan los sistemas de pago y los bancos en todo el mundo.
- Los estándares de intercambio electrónico de datos como UN/EDIFACT y ANSI X12 han servido desde hace mucho como lenguajes publicados entre socios comerciales.
- CloudEvents, una especificación de la Cloud Native Computing Foundation, estandariza el sobre de los mensajes de eventos entre plataformas.

## Patrones relacionados

- [Servicio de host abierto](../servicio-de-host-abierto/): el protocolo mediante el cual un contexto ofrece acceso; normalmente habla un lenguaje publicado.
- [Capa anticorrupción](../capa-anticorrupción/): donde un consumidor traduce del lenguaje publicado a su propio modelo.
- [Conformista](../conformista/): un consumidor que adopta el lenguaje publicado como su modelo; mucho más seguro cuando el lenguaje es un estándar bien diseñado.
- [Modelo de datos canónico](../modelo-de-datos-canónico/): un modelo compartido para toda la empresa; un lenguaje publicado es más estrecho y se limita a intercambios particulares.
- [Evento de dominio](../evento-de-dominio/): los eventos que cruzan las fronteras de los contextos son candidatos ideales a un lenguaje publicado.
- [Lector tolerante](../lector-tolerante/): la disciplina del consumidor que permite que el lenguaje crezca sin romper a nadie.
- [Contratos dirigidos por el consumidor](../contratos-dirigidos-por-el-consumidor/): pruebas que revelan de qué partes del lenguaje dependen los consumidores.
- [Mapa de contextos](../mapa-de-contextos/): donde se registran las relaciones PL.

## Referencias y lecturas adicionales

- Eric Evans, *Domain-Driven Design: Tackling Complexity in the Heart of Software*, Addison-Wesley, 2003, capítulo 14, «Maintaining Model Integrity». <https://www.informit.com/store/domain-driven-design-tackling-complexity-in-the-heart-9780321125217>
- Eric Evans, *Domain-Driven Design Reference: Definitions and Pattern Summaries*, Domain Language, 2015. <https://www.domainlanguage.com/ddd/reference/>
- Vaughn Vernon, *Implementing Domain-Driven Design*, Addison-Wesley, 2013, capítulo 3, «Context Maps», y capítulo 13, «Integrating Bounded Contexts». <https://www.informit.com/store/implementing-domain-driven-design-9780321834577>
- Vlad Khononov, *Learning Domain-Driven Design*, O'Reilly Media, 2021, capítulo 4, «Integrating Bounded Contexts». <https://www.oreilly.com/library/view/learning-domain-driven-design/9781098100124/>
- Gregor Hohpe y Bobby Woolf, «Canonical Data Model», *Enterprise Integration Patterns*, Addison-Wesley, 2003. <https://www.enterpriseintegrationpatterns.com/patterns/messaging/CanonicalDataModel.html>
- Microsoft, «Using domain analysis to model microservices», Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/microservices/model/domain-analysis>
- B. Desruisseaux (editor), «Internet Calendaring and Scheduling Core Object Specification (iCalendar)», RFC 5545, IETF, 2009. <https://www.rfc-editor.org/rfc/rfc5545>
- HL7, «FHIR». <https://hl7.org/fhir/>
- Especificación de CloudEvents, Cloud Native Computing Foundation. <https://cloudevents.io/>
- Wikipedia, «ISO 20022». <https://en.wikipedia.org/wiki/ISO_20022>
