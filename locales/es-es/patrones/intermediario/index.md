---
title: Intermediario
slug: intermediario
category: architecture
kind: pattern
summary: Desacopla a los clientes de la ubicación y la implementación de los servicios remotos enrutando cada solicitud a través de un intermediario que encuentra el servidor correcto, reenvía la llamada y devuelve el resultado.
aliases:
  - Arquitectura de intermediario
  - Intermediario de solicitudes de objetos
  - Broker
  - Broker architecture
  - Object request broker
tags:
  - architecture-style
  - distributed-systems
  - middleware
  - location-transparency
related:
  - proxy
  - invocación-de-procedimiento-remoto
  - intermediario-de-mensajes
  - arquitectura-cliente-servidor
  - registro-de-servicios
  - descubrimiento-del-lado-del-servidor
  - malla-de-servicios
  - pasarela-de-api
---
# Intermediario

## Resumen

El patrón Intermediario (Broker) pone un intermediario entre los clientes y los servidores de un sistema distribuido. Los servidores registran sus servicios con el intermediario; los clientes llaman a los servicios mediante proxies locales como si fueran objetos locales; el intermediario localiza un servidor adecuado, reenvía la solicitud y transmite la respuesta. Los clientes nunca necesitan saber dónde se ejecuta un servicio, en qué lenguaje está escrito ni cuántas copias existen.

## También conocido como

Arquitectura de intermediario, intermediario de solicitudes de objetos (ORB, por sus siglas en inglés), el término que usa CORBA (Common Object Request Broker Architecture).

## Intención

Estructurar un sistema distribuido de componentes desacoplados que interactúan mediante invocaciones de servicios remotos, ocultando la ubicación en la red, el transporte y las diferencias de plataforma detrás de un intermediario uniforme, para que los componentes se puedan agregar, mover, reemplazar y replicar sin cambiar a quienes los llaman.

## Problema

Una empresa de logística opera un flujo de pago para sus clientes empresariales. Para cotizar un envío, el código del pago necesita una tarifa del servicio de tarifas, un horario del programador del almacén y una estimación aduanera para los paquetes internacionales. Cada servicio lo construyó un equipo distinto, en un lenguaje distinto, y se ejecuta en sus propios hosts.

Hoy el código del pago llama a cada uno directamente. Tiene nombres de host codificados, un cliente HTTP escrito a mano por cada servicio, un formato de serialización distinto para el servicio de aduanas y tres bucles de reintento distintos. Cuando el equipo de tarifas se mudó a un centro de datos nuevo, hubo que volver a desplegar el pago con las direcciones nuevas. Cuando el programador se dividió en dos instancias regionales, cada llamador tuvo que aprender a qué región llamar. Agregar un cuarto servicio significa escribir a mano otro cliente más.

Los llamadores están llenos de fontanería de distribución que no tiene nada que ver con cotizar envíos. Quieren escribir `rates.quote(shipment)` y obtener una respuesta, dondequiera que se ejecute hoy el servicio de tarifas.

## Contexto y fuerzas

- **Los componentes están distribuidos y son heterogéneos.** Los servicios se ejecutan en distintos hosts, lenguajes y plataformas.
- **Las ubicaciones cambian.** Los servicios se mudan, escalan, conmutan por error y se dividen, y a los llamadores no debería importarles.
- **Las llamadas remotas deberían parecer simples.** Quienes desarrollan aplicaciones quieren invocar un servicio con una llamada a método, no montar solicitudes a mano.
- **Las llamadas remotas no son llamadas locales.** Fallan parcialmente, llevan tiempo y cuestan ancho de banda; demasiada transparencia esconde eso.
- **Los servicios deben poder descubrirse.** Algo tiene que saber qué servidores ofrecen qué servicios en este momento.
- **Interoperabilidad.** Los sistemas construidos sobre distintos intermediarios o protocolos a veces necesitan hablar entre sí.
- **El intermediario está en cada camino.** Lo que sea que esté en medio agrega latencia y debe tener alta disponibilidad.

## Solución

Introduce un componente **intermediario** responsable de coordinar la comunicación: registrar servidores, localizarlos para los clientes, reenviar solicitudes y devolver resultados y errores. Los clientes y los servidores hablan solo con el intermediario, mediante proxies que ocultan la mecánica remota.

Los participantes, como se describen en *Pattern-Oriented Software Architecture* (POSA1), son:

- **Cliente**: el código de aplicación que quiere un servicio. Llama a métodos sobre un proxy del lado del cliente.
- **Proxy del lado del cliente**: un sustituto local con la misma interfaz que el servicio remoto. Serializa la llamada (convierte el nombre del método y los argumentos en un mensaje), la envía al intermediario, espera la respuesta y deserializa el resultado o el error. Es un [Proxy](../proxy/) remoto.
- **Intermediario**: mantiene un registro de qué servidores ofrecen qué servicios, recibe las solicitudes, elige un servidor (posiblemente balanceando la carga entre varios), reenvía la solicitud y enruta la respuesta de vuelta. También puede ofrecer servicios de nombres, seguridad y ciclo de vida.
- **Proxy del lado del servidor** (a menudo llamado esqueleto): recibe las solicitudes reenviadas, las deserializa, invoca la implementación real del servicio y serializa la respuesta.
- **Servidor**: la implementación real del servicio. Se registra con el intermediario al arrancar.
- **Puente** (opcional): conecta dos intermediarios que usan protocolos distintos, para que un cliente en una red pueda alcanzar un servidor en otra.

Las interfaces normalmente se definen una sola vez en un [lenguaje de descripción de interfaces](https://en.wikipedia.org/wiki/Interface_description_language) (CORBA IDL, Protocol Buffers, Thrift) y los proxies se generan a partir de él.

### Intermediario frente a Intermediario de mensajes y patrones similares

El catálogo contiene varios intermediarios fáciles de confundir:

- El [Intermediario de mensajes](../intermediario-de-mensajes/) (de *Enterprise Integration Patterns*) es un concentrador que recibe mensajes asíncronos y los enruta a sus destinos. Quienes envían publican y siguen adelante. El Intermediario de POSA trata de la invocación remota síncrona: un llamador hace lo que parece una llamada a método y espera un resultado tipado. Los productos modernos llamados «message brokers» (RabbitMQ, ActiveMQ) son lo primero.
- La [Invocación de procedimiento remoto](../invocación-de-procedimiento-remoto/) es el estilo de interacción que soporta un Intermediario; el Intermediario agrega transparencia de ubicación y un registro encima. Los clientes RPC simples normalmente se conectan directamente a un servidor conocido.
- El [Registro de servicios](../registro-de-servicios/) con el [Descubrimiento del lado del servidor](../descubrimiento-del-lado-del-servidor/) es la descomposición en microservicios de las mismas responsabilidades: un registro sabe dónde están las instancias, y un router o balanceador de carga reenvía las solicitudes.
- Una [Pasarela de API](../pasarela-de-api/) es un intermediario en el borde para clientes externos, enfocado en el enrutamiento, la agregación y la seguridad en la frontera del sistema, y no un tejido general de invocación entre componentes internos.
- Una [Malla de servicios](../malla-de-servicios/) reparte las tareas del intermediario (descubrimiento, enrutamiento, reintentos, cifrado) en un sidecar junto a cada servicio, lo que elimina el salto central único.

## Estructura

```mermaid
sequenceDiagram
    participant C as Checkout (client)
    participant CP as RatingService proxy
    participant B as Broker
    participant SP as Skeleton
    participant S as Rating server
    S->>B: register("RatingService", endpoint)
    C->>CP: quote(shipment)
    CP->>B: request {service, method, args}
    B->>B: look up a live server
    B->>SP: forward request
    SP->>S: quote(shipment)
    S-->>SP: Quote
    SP-->>B: response
    B-->>CP: response
    CP-->>C: Quote
```

Al arrancar, cada servidor registra sus servicios con el intermediario. Cuando el cliente llama a un método de su proxy, el proxy serializa la llamada en una solicitud y se la entrega al intermediario. El intermediario busca un servidor que ofrezca el servicio, reenvía la solicitud al esqueleto de ese servidor y transmite la respuesta. Para el cliente, `quote` es un método asíncrono ordinario. Si el servicio de tarifas se muda o gana una segunda instancia, solo cambia el registro del intermediario.

## Ejemplo

Este intermediario en TypeScript conecta servicios que se registran por nombre. El proxy del lado del cliente se genera en tiempo de ejecución con un `Proxy` de JavaScript, tipado según la interfaz del servicio, así que el código del cliente se lee como llamadas locales. La red se abstrae detrás de una función `Endpoint`; en producción sería una llamada HTTP o gRPC, y el intermediario se ejecutaría como su propio proceso.

```typescript
// ---- protocol shared by everyone ----
interface BrokerRequest { requestId: string; service: string; method: string; args: unknown[] }
type BrokerResponse =
  | { requestId: string; ok: true; result: unknown }
  | { requestId: string; ok: false; error: { code: string; message: string } };

type Endpoint = (request: string) => Promise<string>; // serialized in, serialized out

export class ServiceUnavailableError extends Error {
  constructor(service: string) {
    super(`No live server for service "${service}"`);
    this.name = "ServiceUnavailableError";
  }
}

export class RemoteError extends Error {
  constructor(public readonly code: string, message: string) {
    super(message);
    this.name = "RemoteError";
  }
}

// ---- broker ----
export class Broker {
  private readonly registry = new Map<string, Endpoint[]>();
  private readonly cursor = new Map<string, number>();

  register(service: string, endpoint: Endpoint): () => void {
    this.registry.set(service, [...(this.registry.get(service) ?? []), endpoint]);
    return () => this.registry.set(service, (this.registry.get(service) ?? []).filter((e) => e !== endpoint));
  }

  async forward(raw: string): Promise<string> {
    const request = JSON.parse(raw) as BrokerRequest;
    const endpoints = this.registry.get(request.service) ?? [];
    // Try each registered server once, starting from the next one in round-robin order.
    const start = this.cursor.get(request.service) ?? 0;
    this.cursor.set(request.service, start + 1);
    for (let i = 0; i < endpoints.length; i++) {
      const endpoint = endpoints[(start + i) % endpoints.length]!;
      try {
        return await endpoint(raw);
      } catch {
        // transport failure: try the next server
      }
    }
    const failure: BrokerResponse = {
      requestId: request.requestId,
      ok: false,
      error: { code: "UNAVAILABLE", message: new ServiceUnavailableError(request.service).message },
    };
    return JSON.stringify(failure);
  }
}

// ---- server-side proxy (skeleton) ----
export function skeleton<T extends object>(implementation: T): Endpoint {
  return async (raw) => {
    const { requestId, method, args } = JSON.parse(raw) as BrokerRequest;
    const fn = (implementation as Record<string, unknown>)[method];
    let response: BrokerResponse;
    if (typeof fn !== "function") {
      response = { requestId, ok: false, error: { code: "NO_SUCH_METHOD", message: method } };
    } else {
      try {
        response = { requestId, ok: true, result: await fn.apply(implementation, args) };
      } catch (e) {
        response = { requestId, ok: false, error: { code: "SERVER_ERROR", message: (e as Error).message } };
      }
    }
    return JSON.stringify(response);
  };
}

// ---- client-side proxy ----
type Remote<T> = { [K in keyof T]: T[K] extends (...a: infer A) => infer R ? (...a: A) => Promise<Awaited<R>> : never };

export function clientProxy<T extends object>(service: string, toBroker: Endpoint): Remote<T> {
  return new Proxy({} as Remote<T>, {
    get(_target, method) {
      if (typeof method !== "string" || method === "then") return undefined; // not a thenable
      return async (...args: unknown[]) => {
        const request: BrokerRequest = { requestId: crypto.randomUUID(), service, method, args };
        const response = JSON.parse(await toBroker(JSON.stringify(request))) as BrokerResponse;
        if (!response.ok) {
          if (response.error.code === "UNAVAILABLE") throw new ServiceUnavailableError(service);
          throw new RemoteError(response.error.code, response.error.message);
        }
        return response.result;
      };
    },
  });
}
```

Dos servidores de tarifas y un programador se registran con el intermediario; el código del pago solo conoce los nombres de los servicios y sus interfaces.

```typescript
interface Shipment { originZip: string; destinationCountry: string; weightKg: number }
interface Quote { carrier: string; priceCents: number; transitDays: number }

interface RatingService { quote(shipment: Shipment): Promise<Quote> }
interface SchedulerService { nextPickupSlot(warehouseId: string): Promise<string> }

const broker = new Broker();

// Servers register at startup (in production: over the network, with health checks).
const ratingImpl = (carrier: string): RatingService => ({
  async quote({ weightKg, destinationCountry }) {
    const base = destinationCountry === "US" ? 899 : 2_499;
    return { carrier, priceCents: base + Math.ceil(weightKg) * 120, transitDays: destinationCountry === "US" ? 3 : 7 };
  },
});
broker.register("RatingService", skeleton(ratingImpl("rating-east-1")));
const deregisterWest = broker.register("RatingService", skeleton(ratingImpl("rating-west-1")));
broker.register("SchedulerService", skeleton<SchedulerService>({
  async nextPickupSlot(warehouseId) { return `${warehouseId}: 2026-12-12T09:00-11:00`; },
}));

// Client side: the transport to the broker would be an HTTP call in production.
const toBroker: Endpoint = (raw) => broker.forward(raw);
const rates = clientProxy<RatingService>("RatingService", toBroker);
const scheduler = clientProxy<SchedulerService>("SchedulerService", toBroker);

async function quoteCheckout(shipment: Shipment, warehouseId: string) {
  const [quote, slot] = await Promise.all([rates.quote(shipment), scheduler.nextPickupSlot(warehouseId)]);
  return { ...quote, pickup: slot };
}

console.log(await quoteCheckout({ originZip: "60601", destinationCountry: "DE", weightKg: 4.2 }, "wh-chicago"));
deregisterWest(); // the west server is retired; checkout code does not change
console.log(await quoteCheckout({ originZip: "60601", destinationCountry: "US", weightKg: 1.0 }, "wh-chicago"));
```

El pago llama a `rates.quote(shipment)` y recibe un `Quote`; nunca ve nombres de host, serialización ni cuál de los dos servidores de tarifas respondió. Retirar un servidor, agregar un tercero o mudar uno a otro centro de datos solo cambia los registros. Los errores siguen saliendo como excepciones tipadas, porque ocultar por completo el fallo haría deshonesta la llamada remota.

## Cuándo usarlo

- Varios servicios distribuidos, posiblemente en distintos lenguajes o plataformas, se llaman entre sí con semántica de solicitud y respuesta.
- Las ubicaciones, la cantidad o las versiones de los servicios cambian a menudo, y los llamadores deberían estar aislados de eso.
- Quieres que quienes desarrollan aplicaciones invoquen la funcionalidad remota mediante interfaces tipadas en lugar de solicitudes montadas a mano.
- Necesitas lugares centrales para aplicar políticas transversales a las llamadas remotas: autenticación, cuotas, auditoría, enrutamiento.
- Debes conectar sistemas construidos sobre middleware distinto, usando puentes entre intermediarios.

## Cuándo no usarlo

- Solo hay dos o tres servicios con direcciones estables. Un cliente directo con una entrada de configuración es más simple; ver [Arquitectura cliente-servidor](../arquitectura-cliente-servidor/).
- La comunicación es por naturaleza asíncrona y de disparar y olvidar. Usa [Mensajería](../mensajería/) con un [Intermediario de mensajes](../intermediario-de-mensajes/) en lugar de llamadas remotas bloqueantes.
- Los presupuestos de latencia son estrechos y un salto de red extra por llamada es inaceptable. Prefiere el descubrimiento del lado del cliente o una [Malla de servicios](../malla-de-servicios/), que enrutan directamente entre servicios.
- No puedes operar un componente central con alta disponibilidad. Una caída del intermediario detiene cada interacción.
- Las llamadas son parlanchinas y de grano fino. Hacer que las llamadas remotas parezcan locales fomenta diseños que hacen cientos de viajes de ida y vuelta; diseña primero interfaces de grano grueso, como en la [Fachada remota](../fachada-remota/).

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Transparencia de ubicación: los servidores se mudan y escalan sin cambios en los clientes | Cada llamada paga un salto extra por el intermediario |
| Interfaces tipadas y de apariencia local para los servicios remotos | Las llamadas de apariencia local esconden la latencia y el fallo parcial |
| Un registro central permite el balanceo de carga y la conmutación por error | El intermediario es un punto único de fallo y un posible cuello de botella |
| Interoperabilidad entre lenguajes y plataformas | Los stubs generados y los IDL agregan coste de herramientas y de versionado |
| Un solo lugar para la seguridad, la auditoría y las cuotas | La depuración abarca los procesos del cliente, el intermediario y el servidor |
| Los puentes conectan mundos de middleware distintos | Las plataformas de intermediario pesadas históricamente han sido complejas de operar |

La tensión central es la transparencia frente a la honestidad sobre la distribución. La promesa del intermediario es que los servicios remotos parezcan locales, lo que los hace fáciles de usar y fáciles de usar mal: un bucle que llama a un método remoto por cada línea de pedido parece inofensivo y cuesta un viaje de ida y vuelta por la red en cada iteración. Los sistemas exitosos basados en intermediarios conservan la transparencia de ubicación (los llamadores no saben dónde están los servidores) y abandonan la ilusión de localidad (los llamadores saben que una llamada es remota, asíncrona y falible). Por eso los frameworks RPC modernos devuelven promesas, exigen plazos y exponen códigos de error tipados.

## Notas de implementación

- **Genera los proxies a partir de un contrato.** Usa un IDL o un esquema (Protocol Buffers, OpenAPI, Thrift) y genera los stubs del cliente y del servidor, para que el contrato se versione en un solo lugar.
- **Haz que cada llamada lleve un plazo.** Un [Tiempo de espera](../tiempo-de-espera/) en el cliente y la propagación del plazo a través del intermediario evitan que un servidor lento bloquee a todos los llamadores.
- **Mantén el intermediario con alta disponibilidad.** Ejecuta varias instancias del intermediario detrás de un balanceador de carga, con el estado de los registros replicado o reconstruido a partir de los latidos de los servidores.
- **Usa verificaciones de salud, no solo el registro.** Los servidores deberían renovar periódicamente sus registros, y el intermediario debería expulsar a los servidores que dejan de renovar.
- **Distingue los errores de transporte de los errores de aplicación.** Reintenta los primeros en otro servidor cuando la operación es idempotente; nunca reintentes a ciegas los segundos.
- **Considera quitar el salto central.** Muchos sistemas modernos conservan el registro del intermediario pero dejan que el proxy del lado del cliente llame directamente a los servidores después de una búsqueda ([Descubrimiento del lado del cliente](../descubrimiento-del-lado-del-cliente/)), o empujan el enrutamiento a sidecars ([Malla de servicios](../malla-de-servicios/)).
- **Propaga el contexto.** Lleva un ID de correlación, la identidad de quien llama y el plazo en cada sobre de solicitud, para que las trazas abarquen al cliente, al intermediario y al servidor.

## Usos conocidos

- CORBA, estandarizado por el Object Management Group, definió intermediarios de solicitudes de objetos con stubs y esqueletos generados a partir del IDL y puentes entre ORB mediante IIOP (Internet Inter-ORB Protocol).
- Java RMI (Remote Method Invocation) usa stubs del cliente y el registro de RMI para los nombres; las primeras versiones también generaban esqueletos del lado del servidor.
- Microsoft DCOM (Distributed Component Object Model) intermediaba las llamadas entre componentes COM en distintas máquinas.
- Muchos despliegues de gRPC usan un proxy o un balanceador de carga como Envoy como intermediario entre los stubs de cliente generados y los servidores.
- Los buses de servicios empresariales y las plataformas de gestión de API a menudo desempeñan el papel de intermediario entre consumidores y proveedores internos.

## Patrones relacionados

- [Proxy](../proxy/): los proxies del lado del cliente y del lado del servidor son proxies remotos.
- [Invocación de procedimiento remoto](../invocación-de-procedimiento-remoto/): el estilo de interacción que media un intermediario.
- [Intermediario de mensajes](../intermediario-de-mensajes/): un concentrador de enrutamiento de mensajes asíncronos; la misma palabra, otro patrón.
- [Arquitectura cliente-servidor](../arquitectura-cliente-servidor/): la disposición directa más simple sobre el que se construye el intermediario.
- [Registro de servicios](../registro-de-servicios/) y [Descubrimiento del lado del servidor](../descubrimiento-del-lado-del-servidor/): las tareas de registro y reenvío de un intermediario, como patrones de microservicios separados.
- [Malla de servicios](../malla-de-servicios/): un sucesor descentralizado que mueve las tareas del intermediario a sidecars por servicio.
- [Pasarela de API](../pasarela-de-api/): un intermediario en el borde del sistema para los clientes externos.
- [Puente de mensajería](../puente-de-mensajería/): conecta dos sistemas de mensajería, de forma muy parecida a como un puente de intermediarios conecta dos intermediarios.

## Referencias y lecturas adicionales

- Frank Buschmann, Regine Meunier, Hans Rohnert, Peter Sommerlad y Michael Stal, *Pattern-Oriented Software Architecture, Volume 1: A System of Patterns*, Wiley, 1996. El patrón «Broker». <https://www.wiley.com/en-us/Pattern-Oriented+Software+Architecture%2C+Volume+1%2C+A+System+of+Patterns-p-9780471958697>
- Douglas Schmidt, Michael Stal, Hans Rohnert y Frank Buschmann, *Pattern-Oriented Software Architecture, Volume 2: Patterns for Concurrent and Networked Objects*, Wiley, 2000.
- Frank Buschmann, Kevlin Henney y Douglas C. Schmidt, *Pattern-Oriented Software Architecture, Volume 4: A Pattern Language for Distributed Computing*, Wiley, 2007. Vuelve sobre Broker dentro de un lenguaje más amplio de patrones de distribución.
- Gregor Hohpe y Bobby Woolf, *Enterprise Integration Patterns*, Addison-Wesley, 2003. «Message Broker», para contrastar. <https://www.enterpriseintegrationpatterns.com/patterns/messaging/MessageBroker.html>
- Michi Henning y Steve Vinoski, *Advanced CORBA Programming with C++*, Addison-Wesley, 1999.
- Documentación de gRPC, «Introduction to gRPC». <https://grpc.io/docs/what-is-grpc/introduction/>
- Wikipedia, «Broker pattern». <https://en.wikipedia.org/wiki/Broker_pattern>
- Wikipedia, «Common Object Request Broker Architecture». <https://en.wikipedia.org/wiki/Common_Object_Request_Broker_Architecture>
