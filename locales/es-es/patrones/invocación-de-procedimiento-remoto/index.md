---
title: Invocación de procedimiento remoto
slug: invocación-de-procedimiento-remoto
category: enterprise-integration
kind: pattern
summary: Integra aplicaciones permitiendo que una llame a un procedimiento expuesto por otra y espere su resultado, como si la llamada fuera local.
aliases:
  - Llamada a procedimiento remoto
  - Remote Procedure Invocation
  - Remote Procedure Call
  - RPC
tags:
  - integration-styles
  - synchronous
  - eip
  - distributed-systems
related:
  - mensajería
  - base-de-datos-compartida
  - transferencia-de-archivos
  - solicitud-respuesta
  - proxy
  - interruptor-automático
  - tiempo-de-espera
  - clave-de-idempotencia
---
# Invocación de procedimiento remoto

## Resumen

La invocación de procedimiento remoto permite que una aplicación le pida a otra que haga algo y espere la respuesta. La aplicación dueña expone operaciones, no datos; quien llama las invoca a través de la red mediante un stub cliente que parece una función ordinaria. Es el estilo de integración más conocido, porque reutiliza el modelo de programación que todo el mundo ya conoce, y esa familiaridad es a la vez su fortaleza y su trampa.

## También conocido como

Llamada a procedimiento remoto ([RPC](https://en.wikipedia.org/wiki/Remote_procedure_call)). Las variantes orientadas a objetos se llaman invocación de métodos remotos, objetos distribuidos o servicios remotos. Las APIs HTTP con estilo de solicitud y respuesta, gRPC, SOAP y JSON-RPC son formas modernas del mismo patrón.

## Intención

Permitir que una aplicación use la funcionalidad y los datos de otra invocando sus operaciones de forma directa y síncrona, mientras el dueño mantiene sus datos y sus reglas de negocio encapsulados detrás de esas operaciones.

## Problema

El proceso de pago de una tienda en línea necesita reservar inventario antes de cobrar. El inventario vive en la aplicación de inventario, de otro equipo. Exportar los niveles de inventario como un archivo nocturno es demasiado desactualizado: para la tarde, la mitad de los artículos «disponibles» ya no están. Leer directamente la base de datos de inventario funcionaría hoy, pero el equipo de inventario perdería la capacidad de cambiar su esquema, y el pago tendría que reimplementar las reglas de reserva (inventario de seguridad, asignación por almacén, reservas para la recogida en tienda) que ya existen en el código de inventario.

Lo que el pago quiere realmente es decir «reserva dos unidades de KETTLE-1 para el pedido 8812» y recibir «reservado, reserva R-551, expira en 15 minutos» o «no hay suficiente inventario». Quiere pedirle al dueño de los datos que haga la operación, y quiere la respuesta antes de pasar al cobro.

## Contexto y fuerzas

- **Encapsulamiento.** La aplicación dueña debería proteger sus datos y sus reglas. Quienes llaman deberían depender de operaciones, no de tablas.
- **Inmediatez.** Muchas interacciones necesitan una respuesta ya: un precio, una autorización, una reserva. Quien llama no puede continuar sin ella.
- **Familiaridad.** Quienes desarrollan saben llamar funciones. Un modelo que parece una llamada a función se adopta rápido.
- **La red no es una llamada a función.** Las llamadas remotas pueden ser lentas, fallar a la mitad, agotar su tiempo sin decirte si ocurrieron y fallar de formas en que una llamada local nunca falla. Estas son las [falacias de la computación distribuida](https://en.wikipedia.org/wiki/Fallacies_of_distributed_computing).
- **Acoplamiento temporal.** Ambas aplicaciones deben estar en ejecución y sanas al mismo tiempo para que la llamada tenga éxito.
- **Conversación excesiva.** Las interfaces diseñadas como objetos locales (muchos getters pequeños) se vuelven dolorosamente lentas cuando cada llamada cruza una red.
- **Evolución del contrato.** Las firmas de las operaciones son un contrato compartido; cambiarlas requiere cuidado en ambos lados.

## Solución

La aplicación dueña publica un conjunto de procedimientos con una interfaz definida, normalmente en un [lenguaje de descripción de interfaces](https://en.wikipedia.org/wiki/Interface_description_language) como Protocol Buffers, OpenAPI o WSDL. Quienes llaman invocan un procedimiento enviando una solicitud con el nombre de la operación y los argumentos; el proveedor la ejecuta y devuelve un resultado o un error. Las herramientas generan un stub cliente (un [Proxy](../proxy/) remoto) para que, en el código, la llamada parezca un método de un objeto local.

Los participantes son:

- **Cliente**: la aplicación que necesita que se haga algo.
- **Stub cliente**: serializa los argumentos, envía la solicitud, espera y deserializa la respuesta o el error. Es donde pertenecen los tiempos de espera, los reintentos y la autenticación.
- **Transporte**: HTTP/1.1, HTTP/2 u otro protocolo que transporta la solicitud y la respuesta.
- **Esqueleto del servidor o despachador**: recibe las solicitudes, encuentra el procedimiento, deserializa los argumentos y lo invoca.
- **Implementación del servicio**: la lógica de negocio del dueño, que conserva el control exclusivo de sus datos.
- **Contrato de la interfaz**: las operaciones, los tipos de sus argumentos y resultados, y sus códigos de error.

La diferencia clave con la [Base de datos compartida](../base-de-datos-compartida/) es lo que se comparte: comportamiento en lugar de datos. La diferencia clave con la [Mensajería](../mensajería/) es el tiempo: quien llama espera, y ambos lados deben estar activos a la vez. La mensajería también puede transportar una solicitud y su respuesta, como el patrón [Solicitud-respuesta](../solicitud-respuesta/), pero ahí la solicitud queda a salvo en un canal si el proveedor está caído; con la invocación de procedimiento remoto, falla.

## Estructura

```mermaid
sequenceDiagram
    participant C as Checkout (client)
    participant S as Client stub
    participant D as Dispatcher
    participant I as Inventory service
    C->>S: reserve({sku, quantity, orderId})
    S->>D: POST /rpc {"method":"reserve", "params":...}
    D->>I: reserve(params)
    I-->>D: Reservation
    D-->>S: {"result": {...}}
    S-->>C: Promise resolves with Reservation
    Note over S,D: On timeout the client cannot know whether reserve ran
```

El cliente habla con un stub que implementa la misma interfaz que el servicio. El stub convierte la llamada en una solicitud, el despachador la vuelve a convertir en una llamada y el resultado viaja por la misma ruta en sentido inverso. La nota del diagrama es la parte que oculta la ilusión de la llamada local: cuando la respuesta se pierde, el cliente no sabe si la operación ocurrió, así que las operaciones que cambian el estado deben ser seguras de repetir.

## Ejemplo

Este ejemplo usa [JSON-RPC](https://en.wikipedia.org/wiki/JSON-RPC) 2.0 sobre HTTP para mantener visibles las piezas en movimiento; gRPC o una API HTTP tipada se verían igual desde el lado de quien llama. La interfaz se comparte como un tipo de TypeScript, el stub cliente se genera en tiempo de ejecución con un `Proxy`, y el stub impone un tiempo de espera y convierte los errores remotos en excepciones tipadas.

```typescript
// contract.ts: shared by client and server, the "interface description"
export interface Reservation {
  reservationId: string;
  sku: string;
  quantity: number;
  expiresAt: string;
}

export interface InventoryService {
  reserve(request: { orderId: string; sku: string; quantity: number }): Promise<Reservation>;
  release(request: { reservationId: string }): Promise<{ released: boolean }>;
}

export const RpcErrorCodes = { OutOfStock: 1001, MethodNotFound: -32601, InternalError: -32603 } as const;

export interface JsonRpcRequest { jsonrpc: "2.0"; id: number; method: string; params: unknown }
export type JsonRpcResponse =
  | { jsonrpc: "2.0"; id: number; result: unknown }
  | { jsonrpc: "2.0"; id: number; error: { code: number; message: string; data?: unknown } };

export class RemoteError extends Error {
  constructor(public readonly code: number, message: string, public readonly data?: unknown) {
    super(message);
    this.name = "RemoteError";
  }
}
```

El stub cliente:

```typescript
type Remote<T> = {
  [K in keyof T]: T[K] extends (...args: infer A) => Promise<infer R> ? (...args: A) => Promise<R> : never;
};

export function createRpcClient<T extends object>(
  endpoint: string,
  options: { timeoutMs: number; token: string },
): Remote<T> {
  let nextId = 1;
  return new Proxy({} as Remote<T>, {
    get(_target, method) {
      // Without this guard, awaiting the client would treat it as a thenable.
      if (typeof method !== "string" || method === "then") return undefined;
      return async (params: unknown) => {
        const request: JsonRpcRequest = { jsonrpc: "2.0", id: nextId++, method, params };
        const response = await fetch(endpoint, {
          method: "POST",
          headers: { "content-type": "application/json", authorization: `Bearer ${options.token}` },
          body: JSON.stringify(request),
          signal: AbortSignal.timeout(options.timeoutMs),
        });
        if (!response.ok) throw new RemoteError(response.status, `HTTP ${response.status} calling ${method}`);
        const body = (await response.json()) as JsonRpcResponse;
        if ("error" in body) throw new RemoteError(body.error.code, body.error.message, body.error.data);
        return body.result;
      };
    },
  });
}
```

El lado del servidor despacha las solicitudes a un objeto de implementación ordinario, así que el equipo de inventario escribe código de negocio simple:

```typescript
import { createServer } from "node:http";

export function createDispatcher<T extends object>(service: T) {
  return async (request: JsonRpcRequest): Promise<JsonRpcResponse> => {
    const handler = (service as Record<string, unknown>)[request.method];
    const isPublished = request.method !== "constructor" && Object.hasOwn(Object.getPrototypeOf(service), request.method);
    if (typeof handler !== "function" || !isPublished) {
      return { jsonrpc: "2.0", id: request.id, error: { code: RpcErrorCodes.MethodNotFound, message: "method not found" } };
    }
    try {
      const result: unknown = await handler.call(service, request.params);
      return { jsonrpc: "2.0", id: request.id, result };
    } catch (error) {
      if (error instanceof RemoteError) {
        return { jsonrpc: "2.0", id: request.id, error: { code: error.code, message: error.message, data: error.data } };
      }
      console.error(error);
      return { jsonrpc: "2.0", id: request.id, error: { code: RpcErrorCodes.InternalError, message: "internal error" } };
    }
  };
}

class InventoryServiceImpl implements InventoryService {
  // Reservations are keyed by orderId and sku, so a retried call returns the original reservation.
  private readonly reservations = new Map<string, Reservation>();
  private readonly available = new Map<string, number>([["KETTLE-1", 40]]);

  async reserve(req: { orderId: string; sku: string; quantity: number }): Promise<Reservation> {
    const key = `${req.orderId}:${req.sku}`;
    const existing = this.reservations.get(key);
    if (existing) return existing;
    const onHand = this.available.get(req.sku) ?? 0;
    if (onHand < req.quantity) {
      throw new RemoteError(RpcErrorCodes.OutOfStock, "out of stock", { sku: req.sku, available: onHand });
    }
    this.available.set(req.sku, onHand - req.quantity);
    const reservation: Reservation = {
      reservationId: crypto.randomUUID(),
      sku: req.sku,
      quantity: req.quantity,
      expiresAt: new Date(Date.now() + 15 * 60_000).toISOString(),
    };
    this.reservations.set(key, reservation);
    return reservation;
  }

  async release(req: { reservationId: string }): Promise<{ released: boolean }> {
    for (const [key, r] of this.reservations) {
      if (r.reservationId === req.reservationId) {
        this.reservations.delete(key);
        this.available.set(r.sku, (this.available.get(r.sku) ?? 0) + r.quantity);
        return { released: true };
      }
    }
    return { released: false };
  }
}

const dispatch = createDispatcher(new InventoryServiceImpl());
createServer(async (req, res) => {
  const chunks: Buffer[] = [];
  for await (const chunk of req) chunks.push(chunk as Buffer);
  const reply = await dispatch(JSON.parse(Buffer.concat(chunks).toString("utf8")) as JsonRpcRequest);
  res.writeHead(200, { "content-type": "application/json" }).end(JSON.stringify(reply));
}).listen(8080);
```

Y el pago usa el stub como si el inventario fuera un objeto local, sin dejar de gestionar los fallos que lo hacen remoto:

```typescript
const inventory = createRpcClient<InventoryService>("http://inventory.internal:8080/rpc", {
  timeoutMs: 800,
  token: process.env.INVENTORY_TOKEN ?? "",
});

export async function reserveForCheckout(orderId: string, sku: string, quantity: number) {
  try {
    return { ok: true as const, reservation: await inventory.reserve({ orderId, sku, quantity }) };
  } catch (error) {
    if (error instanceof RemoteError && error.code === RpcErrorCodes.OutOfStock) {
      return { ok: false as const, reason: "out-of-stock" };
    }
    // Timeout or network failure: the reservation may or may not exist. Retrying is safe
    // because reserve is idempotent per orderId and sku.
    throw error;
  }
}
```

Las líneas interesantes son las que una llamada local nunca necesitaría: un tiempo de espera, un código de error explícito para un resultado de negocio y un `reserve` idempotente para que un reintento después de un fallo ambiguo no pueda reservar el inventario dos veces.

## Cuándo usarlo

- Quien llama necesita una respuesta antes de poder continuar: una cotización de precio, una verificación de crédito, una reserva de inventario, una autorización.
- La aplicación dueña debe conservar el control de sus datos y sus reglas, y quienes llaman deberían ver operaciones en lugar de tablas.
- La interacción es una consulta o un comando con una carga pequeña y un resultado claro.
- Ambos lados se ejecutan en la misma organización, con redes fiables y objetivos de disponibilidad comparables.
- Estás exponiendo una API pública a clientes que esperan un protocolo de solicitud y respuesta, como los front ends web y móviles.

## Cuándo no usarlo

- Quien llama no necesita el resultado de inmediato, por ejemplo, al enviar un correo de confirmación o al actualizar un índice de búsqueda. Usa [Mensajería](../mensajería/) para que el trabajo sobreviva a que el receptor esté caído.
- Una cadena larga de llamadas síncronas haría que tu disponibilidad fuera el producto de la disponibilidad de cada servicio. Cinco servicios al 99,9 por ciento cada uno te dan, en el mejor caso, cerca del 99,5 por ciento.
- La operación tarda minutos. Usa [Solicitud-respuesta asíncrona](../solicitud-respuesta-asíncrona/) o mensajería en lugar de mantener una conexión abierta.
- Un evento necesita llegar a muchas aplicaciones interesadas. Llamar a cada una por turno acopla al emisor con cada receptor; publica un evento en su lugar.
- Necesitas mover datos en bloque, como extracciones nocturnas de millones de filas. La [Transferencia de archivos](../transferencia-de-archivos/) es más barata.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Encapsula los datos y las reglas detrás de operaciones | Quien llama y el proveedor deben estar disponibles al mismo tiempo |
| Respuestas inmediatas y síncronas | La latencia se acumula a lo largo de las cadenas de llamadas |
| Modelo de programación conocido con herramientas sólidas | Oculta los modos de fallo de la red detrás de una llamada de apariencia local |
| Los contratos pueden tiparse y generarse con código | Los fallos ambiguos requieren operaciones idempotentes |
| Es fácil razonar sobre una sola interacción | Las interfaces conversadoras rinden mal a través de la red |
| Funciona bien con balanceadores de carga, pasarelas y cachés | Fallos en cascada cuando una dependencia se vuelve lenta |

La tensión central está entre la comodidad y la honestidad sobre la red. La invocación de procedimiento remoto tiene éxito porque una llamada remota parece una local, y falla por la misma razón. Jim Waldo y sus colegas lo argumentaron en «A Note on Distributed Computing»: la latencia, el fallo parcial y la concurrencia hacen que las llamadas remotas y las locales sean fundamentalmente distintas, y una interfaz que oculta la diferencia invita a los bugs. Usa el patrón, pero diseña las interfaces para la red: operaciones de grano grueso, tiempos de espera explícitos, códigos de error tipados y escrituras idempotentes.

## Notas de implementación

- **Fija siempre un tiempo de espera.** Cada llamada remota necesita un [Tiempo de espera](../tiempo-de-espera/), y una fecha límite que se propague por las llamadas posteriores para que una solicitud no siga trabajando después de que quien la hizo se rindió.
- **Haz idempotentes las escrituras.** Usa claves naturales o una [Clave de idempotencia](../clave-de-idempotencia/) para que reintentar después de un fallo ambiguo sea seguro.
- **Reintenta de forma selectiva.** Aplica [Reintento](../reintento/) con espera creciente a los errores transitorios, nunca a los errores de negocio como «sin inventario».
- **Protégete de las dependencias lentas.** Envuelve las llamadas en un [Interruptor automático](../interruptor-automático/) y ofrece un plan alternativo cuando tenga sentido.
- **Diseña operaciones de grano grueso.** Una llamada que reserva todo un carrito es mejor que diez llamadas que reservan una línea cada una.
- **Versiona el contrato.** Agrega campos en lugar de cambiarlos, conserva las operaciones antiguas durante las migraciones y usa herramientas (la numeración de campos de Protocol Buffers, la comparación de OpenAPI) para detectar los cambios incompatibles.
- **No filtres los detalles internos.** Mapea las excepciones internas a códigos de error estables; nunca les envíes trazas de pila a quienes llaman.
- **Pruebas.** Las pruebas de contrato, ejecutadas tanto contra el stub como contra el despachador real, detectan las desviaciones que las pruebas unitarias de cualquiera de los dos lados pasan por alto.

## Usos conocidos

- gRPC, que genera stubs cliente y esqueletos de servidor a partir de definiciones de Protocol Buffers y se ejecuta sobre HTTP/2.
- ONC RPC, especificado en el RFC 5531, que es la base del Network File System (NFS).
- Java RMI, CORBA y los servicios web SOAP, generaciones anteriores de la misma idea.
- JSON-RPC 2.0, que usan, por ejemplo, el Language Server Protocol y muchas APIs de nodos de blockchain.
- La mayoría de las APIs HTTP internas entre microservicios, como sea que se llamen.

## Patrones relacionados

- [Mensajería](../mensajería/): la alternativa asíncrona, donde la solicitud espera en un canal en lugar de fallar cuando el receptor está caído.
- [Solicitud-respuesta](../solicitud-respuesta/): la solicitud y la respuesta transportadas por canales de mensajería, lo que da interacciones parecidas a RPC sin acoplamiento temporal.
- [Base de datos compartida](../base-de-datos-compartida/): comparte datos en lugar de comportamiento.
- [Transferencia de archivos](../transferencia-de-archivos/): comparte datos en bloque, según un calendario.
- [Proxy](../proxy/): el stub cliente es un proxy remoto del servicio.
- [Interruptor automático](../interruptor-automático/): evita que un proveedor que falla arrastre consigo a quienes lo llaman.
- [Tiempo de espera](../tiempo-de-espera/): limita cuánto tiempo espera quien llama.
- [Clave de idempotencia](../clave-de-idempotencia/): hace seguras las escrituras remotas reintentadas.

## Referencias y lecturas adicionales

- Gregor Hohpe y Bobby Woolf, *Enterprise Integration Patterns: Designing, Building, and Deploying Messaging Solutions*, Addison-Wesley, 2003. <https://www.informit.com/store/enterprise-integration-patterns-designing-building-9780321200686>
- Gregor Hohpe y Bobby Woolf, «Remote Procedure Invocation», sitio web de Enterprise Integration Patterns. <https://www.enterpriseintegrationpatterns.com/patterns/messaging/EncapsulatedSynchronousIntegration.html>
- Andrew D. Birrell y Bruce Jay Nelson, «Implementing Remote Procedure Calls», *ACM Transactions on Computer Systems*, 2(1), 1984. <https://doi.org/10.1145/2080.357392>
- Jim Waldo, Geoff Wyant, Ann Wollrath y Sam Kendall, «A Note on Distributed Computing», informe técnico de Sun Microsystems Laboratories, 1994.
- Chris Richardson, «Pattern: Remote Procedure Invocation (RPI)», microservices.io. <https://microservices.io/patterns/communication-style/rpi.html>
- JSON-RPC Working Group, «JSON-RPC 2.0 Specification». <https://www.jsonrpc.org/specification>
- Documentación de gRPC, «Core concepts, architecture and lifecycle». <https://grpc.io/docs/what-is-grpc/core-concepts/>
- R. Thurlow, «RPC: Remote Procedure Call Protocol Specification Version 2», RFC 5531, 2009. <https://www.rfc-editor.org/rfc/rfc5531>
- Microsoft, «Interservice communication in microservices», Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/microservices/design/interservice-communication>
