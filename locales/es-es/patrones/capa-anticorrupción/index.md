---
title: Capa anticorrupción
slug: capa-anticorrupción
category: microservices
kind: pattern
summary: Pon una capa de traducción entre tu modelo y un sistema ajeno o heredado, para que los conceptos, los códigos y las rarezas del otro sistema se detengan en la frontera en lugar de filtrarse a tu diseño.
aliases:
  - ACL
  - Capa anti-corrupción
  - Anti-Corruption Layer
  - Anticorruption Layer
tags:
  - domain-driven-design
  - integration
  - legacy-modernization
  - microservices
  - bounded-context
related:
  - contexto-delimitado
  - mapa-de-contextos
  - conformista
  - servicio-de-host-abierto
  - lenguaje-publicado
  - adaptador
  - fachada
  - aplicación-higuera-estranguladora
---
# Capa anticorrupción

## Resumen

Una capa anticorrupción (ACL, por sus siglas en inglés) es un componente de frontera que traduce entre tu modelo y el modelo de otro sistema con el que tienes que integrarte, típicamente una aplicación heredada o una plataforma de terceros. Tu código le habla a la capa en tus propios términos; la capa le habla al otro sistema en sus términos y convierte en ambas direcciones. Cuando el otro sistema cambia o se reemplaza, el daño queda contenido en un solo lugar.

## También conocido como

ACL. *Domain-Driven Design* de Eric Evans lo escribe «Anticorruption Layer». No confundas la abreviatura con las listas de control de acceso.

## Intención

Aislar un [Contexto delimitado](../contexto-delimitado/) del modelo de un sistema del que depende, para que puedas diseñar tu propio modelo de forma limpia aun cuando el modelo del otro sistema sea incómodo, anticuado o esté fuera de tu control.

## Problema

Estás construyendo un nuevo servicio de preparación de pedidos que sigue los envíos para la clientela. Los pedidos y las operaciones del almacén de la empresa todavía se ejecutan en un sistema de [planificación de recursos empresariales](https://en.wikipedia.org/wiki/Enterprise_resource_planning) (ERP) de veinte años, y durante los próximos dos años la preparación de pedidos tiene que leer de él el estado de los envíos.

La API de integración del ERP devuelve registros como este:

```json
{ "ORDNO": "0000481516", "STAT": "03", "WHSE": "W2", "SHPDT": "00000000",
  "CARR": "UPSG", "TRKNO": "", "LINES": [{ "ITMNO": "TOOL-0042", "QTY": "0005", "UOM": "EA" }] }
```

El estado `"03"` significa «preparación de pedidos», a menos que el almacén sea `W9`, donde significa «devuelto a existencias» por razones históricas. Una fecha de envío de `"00000000"` significa «no enviado». Las cantidades son cadenas rellenadas con ceros. Los códigos de transportista son un mnemónico de cuatro letras de una tabla que el equipo del ERP mantiene en una hoja de cálculo.

La forma más rápida de integrarse es usar estos registros directamente: pasar `STAT` de un lado a otro, compararlo con `"03"` en el código de notificaciones a la clientela, analizar `SHPDT` en la página de seguimiento y buscar los transportistas en tres lugares distintos. En un año, el servicio nuevo está lleno de códigos del ERP. Tus personas expertas en el dominio hablan de «envíos que están en tránsito», pero el código habla de «STAT 04 con un SHPDT distinto de cero». El servicio nuevo se volvió en silencio una extensión del antiguo. Cuando por fin se reemplaza el ERP, cada uno de esos lugares tiene que cambiar, y nadie recuerda por qué `W9` es especial.

## Contexto y fuerzas

- **No puedes cambiar el otro sistema.** Le pertenece a otro equipo, a un proveedor o al pasado.
- **Aun así necesitas sus datos y su comportamiento.** La integración no es opcional.
- **Tu modelo debería reflejar tu dominio.** La preparación de pedidos tiene su propio [Lenguaje ubicuo](../lenguaje-ubicuo/), y el código que refleja el lenguaje del ERP lo erosiona.
- **El otro sistema cambiará o desaparecerá.** Los esfuerzos de modernización normalmente buscan retirar el sistema heredado, así que la integración debería ser fácil de cambiar.
- **La traducción cuesta esfuerzo y latencia.** Una capa de código de mapeo es más código que escribir, probar y ejecutar.
- **La semántica es sutil.** La parte más difícil no es renombrar campos, es conciliar significados distintos (qué cuenta como «enviado», qué almacén es dueño de una devolución).

## Solución

Crea una capa que pertenezca a tu contexto delimitado y que esté entre él y el sistema externo. Dentro de tu contexto, todo se expresa en tu modelo. El trabajo de la capa es proporcionar las interfaces de tu modelo, implementadas llamando al sistema externo y traduciendo.

Evans describe la capa como construida típicamente con tres tipos de pieza, que corresponden a los participantes:

- **Interfaz de cara al dominio (puerto)**: una interfaz definida en los términos de tu modelo, como `ShipmentTracking`. Tu código de aplicación depende solo de ella.
- **Fachada**: un cliente simplificado para el sistema externo que esconde su protocolo, su autenticación, su paginación y sus formatos de error. Todavía habla el modelo externo. Consulta [Fachada](../fachada/).
- **Traductor**: funciones puras que convierten los registros y códigos externos en tus objetos de dominio, y tus comandos en solicitudes externas. Aquí es donde viven las decisiones semánticas.
- **Adaptador**: la clase que implementa tu puerto combinando la fachada y el traductor. Consulta [Adaptador](../adaptador/).
- **Sistema externo**: el sistema heredado o de terceros, sin cambios.

La capa puede ejecutarse dentro de tu servicio, que es el caso común para un solo consumidor, o como un servicio separado cuando varios servicios nuevos necesitan la misma traducción. El Azure Architecture Center de Microsoft describe ambas opciones y señala que un servicio separado añade un salto de red y otra cosa que escalar y operar.

La ACL es una de las relaciones de un [Mapa de contextos](../mapa-de-contextos/), y es más fácil de entender por contraste. Un equipo río abajo [Conformista](../conformista/) se rinde y adopta el modelo de río arriba tal como es: barato, y está bien cuando el modelo de río arriba es bueno. Un [Servicio de host abierto](../servicio-de-host-abierto/) con un [Lenguaje publicado](../lenguaje-publicado/) es el lado de río arriba haciéndose fácil de consumir. Una ACL es la elección defensiva del equipo río abajo cuando el modelo de río arriba encaja mal y el de río arriba no va a cambiar. También es más que un [Adaptador](../adaptador/): un adaptador convierte una interfaz en otra, mientras que una ACL convierte un modelo en otro, a menudo a través de muchas interfaces y con decisiones semánticas reales. Y es más que un [Lector tolerante](../lector-tolerante/), que solo hace resistente al cambio el análisis; una ACL cambia lo que significan los datos en tus términos.

## Estructura

```mermaid
flowchart LR
    subgraph Fulfillment context
        APP[Notification and tracking code] --> PORT[ShipmentTracking port]
        subgraph Anti-corruption layer
            AD[ErpShipmentTracking adapter] --> TR[ErpShipmentTranslator]
            AD --> FA[ErpClient facade]
        end
        PORT -.implemented by.-> AD
    end
    FA -->|ERP records and codes| ERP[(Legacy ERP)]
```

El código de aplicación llama al puerto `ShipmentTracking` y recibe objetos `Shipment` con estado como `"in-transit"`. El adaptador obtiene los registros en bruto mediante la fachada y se los entrega al traductor. Cada código del ERP, cada cadena rellenada y cada excepción de almacén se gestiona dentro de la frontera punteada. Nada a la izquierda de la capa importa un tipo del ERP.

## Ejemplo

El modelo propio del contexto de preparación de pedidos es pequeño y se expresa en su propio lenguaje:

```typescript
// fulfillment/domain/shipment.ts
export type ShipmentStatus = "awaiting-pick" | "picked" | "in-transit" | "returned" | "canceled" | "on-hold";

export interface Shipment {
  orderId: string;
  status: ShipmentStatus;
  shippedOn: Date | null;
  carrier: { name: string; trackingUrl: string | null } | null;
  items: Array<{ sku: string; quantity: number }>;
}

export interface ShipmentTracking {
  forOrder(orderId: string): Promise<Shipment | null>;
  requestCancellation(orderId: string, reason: "customer-request" | "fraud"): Promise<void>;
}
```

La fachada conoce el protocolo del ERP pero no intenta interpretar sus datos:

```typescript
// fulfillment/erp-acl/erp-client.ts
export interface ErpOrderRecord {
  ORDNO: string;
  STAT: string;
  WHSE: string;
  SHPDT: string;
  CARR: string;
  TRKNO: string;
  LINES: Array<{ ITMNO: string; QTY: string; UOM: string }>;
}

export class ErpClient {
  constructor(private readonly baseUrl: string, private readonly apiKey: string) {}

  async getOrder(erpOrderNumber: string): Promise<ErpOrderRecord | null> {
    const response = await fetch(`${this.baseUrl}/api/ord/${erpOrderNumber}`, {
      headers: { "x-api-key": this.apiKey },
      signal: AbortSignal.timeout(3_000),
    });
    if (response.status === 404) return null;
    if (!response.ok) throw new Error(`ERP returned ${response.status}`);
    return (await response.json()) as ErpOrderRecord;
  }

  async submitHold(erpOrderNumber: string, holdCode: string): Promise<void> {
    const response = await fetch(`${this.baseUrl}/api/ord/${erpOrderNumber}/hold`, {
      method: "POST",
      headers: { "x-api-key": this.apiKey, "content-type": "application/json" },
      body: JSON.stringify({ HOLDCD: holdCode }),
      signal: AbortSignal.timeout(3_000),
    });
    if (!response.ok) throw new Error(`ERP hold failed with ${response.status}`);
  }
}
```

El traductor guarda cada decisión semántica sobre el ERP, en funciones puras que son fáciles de probar:

```typescript
// fulfillment/erp-acl/erp-shipment-translator.ts
import type { Shipment, ShipmentStatus } from "../domain/shipment.js";
import type { ErpOrderRecord } from "./erp-client.js";

const CARRIERS: Record<string, { name: string; tracking: (n: string) => string }> = {
  UPSG: { name: "UPS Ground", tracking: (n) => `https://www.ups.com/track?tracknum=${n}` },
  FDXE: { name: "FedEx Express", tracking: (n) => `https://www.fedex.com/fedextrack/?trknbr=${n}` },
  LTL1: { name: "Regional freight", tracking: () => "" },
};

export class UntranslatableRecordError extends Error {}

export const erpOrderNumber = (orderId: string): string => orderId.replace(/^ORD-/, "").padStart(10, "0");
export const orderIdFromErp = (ordno: string): string => `ORD-${ordno.replace(/^0+/, "")}`;

function status(record: ErpOrderRecord): ShipmentStatus {
  // W9 is the returns warehouse; there, "03" historically means back in stock.
  if (record.WHSE === "W9" && record.STAT === "03") return "returned";
  switch (record.STAT) {
    case "01":
    case "02": return "awaiting-pick";
    case "03": return "picked";
    case "04": return "in-transit";
    case "09": return "canceled";
    case "99": return "on-hold";
    default: throw new UntranslatableRecordError(`unknown ERP status ${record.STAT} on ${record.ORDNO}`);
  }
}

function date(yyyymmdd: string): Date | null {
  if (!/^\d{8}$/.test(yyyymmdd) || yyyymmdd === "00000000") return null;
  const [y, m, d] = [yyyymmdd.slice(0, 4), yyyymmdd.slice(4, 6), yyyymmdd.slice(6, 8)];
  return new Date(`${y}-${m}-${d}T00:00:00Z`);
}

export function toShipment(record: ErpOrderRecord): Shipment {
  const carrier = CARRIERS[record.CARR.trim()];
  const trackingNumber = record.TRKNO.trim();
  return {
    orderId: orderIdFromErp(record.ORDNO),
    status: status(record),
    shippedOn: date(record.SHPDT),
    carrier: carrier
      ? { name: carrier.name, trackingUrl: trackingNumber ? carrier.tracking(trackingNumber) || null : null }
      : null,
    items: record.LINES.filter((l) => l.UOM === "EA").map((l) => ({
      sku: l.ITMNO.trim(),
      quantity: Number.parseInt(l.QTY, 10),
    })),
  };
}

export function toHoldCode(reason: "customer-request" | "fraud"): string {
  return reason === "fraud" ? "FR" : "CX";
}
```

El adaptador implementa el puerto del dominio componiendo los dos:

```typescript
// fulfillment/erp-acl/erp-shipment-tracking.ts
import type { Shipment, ShipmentTracking } from "../domain/shipment.js";
import { ErpClient } from "./erp-client.js";
import { erpOrderNumber, toHoldCode, toShipment } from "./erp-shipment-translator.js";

export class ErpShipmentTracking implements ShipmentTracking {
  constructor(private readonly erp: ErpClient) {}

  async forOrder(orderId: string): Promise<Shipment | null> {
    const record = await this.erp.getOrder(erpOrderNumber(orderId));
    return record ? toShipment(record) : null;
  }

  async requestCancellation(orderId: string, reason: "customer-request" | "fraud"): Promise<void> {
    // In the ERP, a cancellation request is a hold with a reason code; fulfillment staff release or cancel it.
    await this.erp.submitHold(erpOrderNumber(orderId), toHoldCode(reason));
  }
}
```

El código de aplicación se lee como el dominio, sin rastro del ERP:

```typescript
// fulfillment/app/notify-shipment.ts
import type { ShipmentTracking } from "../domain/shipment.js";

export async function shipmentNotice(tracking: ShipmentTracking, orderId: string): Promise<string> {
  const shipment = await tracking.forOrder(orderId);
  if (!shipment) return "We could not find that order.";
  if (shipment.status !== "in-transit") return `Your order is ${shipment.status.replace("-", " ")}.`;
  const where = shipment.carrier?.trackingUrl ? ` Track it at ${shipment.carrier.trackingUrl}` : "";
  return `Your order shipped on ${shipment.shippedOn?.toDateString() ?? "an unknown date"} via ${shipment.carrier?.name ?? "our carrier"}.${where}`;
}

// main.ts
const tracking = new ErpShipmentTracking(new ErpClient("https://erp.internal", process.env.ERP_API_KEY ?? ""));
console.log(await shipmentNotice(tracking, "ORD-481516"));
```

Cuando el ERP se reemplace con un nuevo servicio de gestión de pedidos, escribes una segunda implementación de `ShipmentTracking` y la cambias. El modelo del dominio, el código de notificaciones y las pruebas de ambos quedan sin tocar.

## Cuándo usarlo

- Debes integrarte con un sistema heredado cuyo modelo es confuso, inconsistente o está lleno de códigos que contaminarían tu diseño.
- Dependes de una plataforma de terceros (un proveedor de pagos, un ERP, un CRM) cuyo modelo refleja la visión del mundo de su proveedor en lugar de la tuya.
- Estás separando servicios de un monolito con una [Aplicación higuera estranguladora](../aplicación-higuera-estranguladora/) y los servicios nuevos todavía deben leer o escribir los datos del sistema antiguo durante la transición.
- El equipo de río arriba no puede o no quiere cambiar su interfaz para ti, y su modelo difiere de forma significativa del de tu dominio.
- Esperas reemplazar el sistema externo después y quieres que el reemplazo toque solo un componente.

## Cuándo no usarlo

- El modelo de río arriba es bueno, o lo bastante parecido al tuyo. Ser [Conformista](../conformista/) es más barato y perfectamente respetable.
- El de río arriba ya ofrece un [Servicio de host abierto](../servicio-de-host-abierto/) con un [Lenguaje publicado](../lenguaje-publicado/) limpio que cubre tus necesidades.
- La integración es pequeña y de vida corta, como una importación de datos de una sola vez. Un script de mapeo simple basta.
- La latencia es crítica y la traducción requeriría viajes de ida y vuelta extra o una agregación que no puedes costear.
- Tu equipo todavía no es dueño de un modelo distinto. Traducir a un modelo que no existe produce una capa de campos renombrados sin valor protector.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Mantiene limpios el modelo y el lenguaje de tu dominio | Añade código, pruebas y posiblemente un servicio que mantener |
| Concentra en un solo lugar el conocimiento del sistema externo | La traducción puede añadir latencia, sobre todo como un servicio separado |
| Hace del reemplazo del sistema externo un cambio local | Los traductores pueden volverse grandes si el modelo externo es extenso |
| Las funciones traductoras puras son fáciles de probar unitariamente | Los desajustes semánticos todavía necesitan decisiones humanas; la capa solo les da un hogar |
| Limita el radio de impacto de los cambios de río arriba | Algunos conceptos se traducen mal en ambas direcciones, causando viajes redondos con pérdida |

La tensión central está entre la integridad del modelo y el coste de integración. Cada concepto que traduce la ACL es un concepto alrededor del cual tu dominio no tiene que doblarse, y cada uno es código de mapeo que alguien debe escribir y mantener. Invierte el esfuerzo donde el modelo externo más choca con el tuyo y donde tu código más depende de él, y confórmate donde los conceptos externos ya encajan bien.

## Notas de implementación

- **Define el puerto desde tu dominio hacia adentro.** Escribe `ShipmentTracking` como si el ERP no existiera, y luego haz que el ERP encaje en él. Si el puerto menciona códigos externos, la capa tiene fugas.
- **Mantén puro el traductor.** Sin E/S en las funciones de traducción; eso las hace triviales de probar con registros externos grabados.
- **Falla de forma ruidosa ante los códigos desconocidos** de los que dependes, y envíalos a la supervisión. Un valor por defecto silencioso (tratar un estado desconocido como «esperando preparación de pedidos») esconde problemas reales.
- **Registra las decisiones semánticas.** Comentarios como la nota sobre `W9` en el traductor son la memoria institucional que el sistema heredado nunca escribió.
- **Traduce en ambas direcciones.** Los comandos salientes (cancelaciones, retenciones) merecen el mismo cuidado que los datos entrantes.
- **Considera los eventos.** Cuando el sistema externo puede publicar cambios, o puedes capturarlos con la [Captura de datos de cambios](../captura-de-datos-de-cambios/), la ACL puede traducirlos a tus propios eventos según el patrón [Evento de dominio](../evento-de-dominio/) y mantener un modelo de lectura local, lo que elimina el acoplamiento en tiempo de ejecución.
- **Despliega por separado solo por una razón.** Un servicio ACL compartido tiene sentido cuando varios servicios necesitan una traducción idéntica; si no, mantenlo dentro del proceso para evitar un salto extra.
- **Prueba con muestras reales.** Junta registros anonimizados del sistema externo, incluidos los raros, y úsalos como datos de prueba del traductor.

## Usos conocidos

- Eric Evans introdujo el patrón en *Domain-Driven Design* (2003), en la parte del libro sobre mantener la integridad del modelo entre contextos delimitados, y lo ilustró con el dominio de transporte de carga que recorre todo el libro.
- El Azure Architecture Center de Microsoft documenta el patrón para la migración de sistemas heredados y para integrar sistemas con semánticas distintas.
- El microservices.io de Chris Richardson lo cataloga entre los patrones de refactorización para pasar de un monolito a microservicios.
- *Monolith to Microservices* de Sam Newman e *Implementing Domain-Driven Design* de Vaughn Vernon tratan las ACL como la integración defensiva estándar entre contextos delimitados.

## Patrones relacionados

- [Contexto delimitado](../contexto-delimitado/): la frontera que protege una ACL.
- [Mapa de contextos](../mapa-de-contextos/): donde registras que un contexto se protege de otro con una ACL.
- [Conformista](../conformista/): la elección opuesta, adoptar el modelo de río arriba sin traducción.
- [Servicio de host abierto](../servicio-de-host-abierto/): la forma del de río arriba de hacerse fácil de consumir, que puede hacer innecesaria una ACL.
- [Lenguaje publicado](../lenguaje-publicado/): un modelo compartido bien documentado desde el cual traducen los contextos río abajo.
- [Adaptador](../adaptador/): convierte una interfaz en otra; una ACL usa adaptadores pero traduce modelos completos.
- [Fachada](../fachada/): simplifica el acceso al sistema externo dentro de la capa.
- [Aplicación higuera estranguladora](../aplicación-higuera-estranguladora/): las ACL permiten que los servicios nuevos coexistan con el sistema heredado durante una migración incremental.

## Referencias y lecturas adicionales

- Eric Evans, *Domain-Driven Design: Tackling Complexity in the Heart of Software*, Addison-Wesley, 2003, capítulo 14, «Maintaining Model Integrity». <https://www.informit.com/store/domain-driven-design-tackling-complexity-in-the-heart-9780321125217>
- Eric Evans, *Domain-Driven Design Reference*, Domain Language, 2015. <https://www.domainlanguage.com/ddd/reference/>
- Vaughn Vernon, *Implementing Domain-Driven Design*, Addison-Wesley, 2013. <https://www.informit.com/store/implementing-domain-driven-design-9780321834577>
- Microsoft, «Anti-corruption Layer pattern», Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/patterns/anti-corruption-layer>
- Chris Richardson, «Pattern: Anti-corruption layer», microservices.io. <https://microservices.io/patterns/refactoring/anti-corruption-layer.html>
- Sam Newman, *Monolith to Microservices*, O'Reilly Media, 2019. <https://samnewman.io/books/monolith-to-microservices/>
- Martin Fowler, «BoundedContext», martinfowler.com, 2014. <https://martinfowler.com/bliki/BoundedContext.html>
- Gregor Hohpe y Bobby Woolf, «Message Translator», *Enterprise Integration Patterns*, Addison-Wesley, 2003. <https://www.enterpriseintegrationpatterns.com/patterns/messaging/MessageTranslator.html>
- Wikipedia, «Domain-driven design». <https://en.wikipedia.org/wiki/Domain-driven_design>
