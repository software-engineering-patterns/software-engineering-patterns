---
title: Arquitectura cliente-servidor
slug: arquitectura-cliente-servidor
category: architecture
kind: pattern
summary: Divide un sistema en servidores que son dueños de recursos y ofrecen servicios, y clientes que solicitan esos servicios a través de una red.
aliases:
  - Modelo cliente-servidor
  - Cliente/servidor
  - Client-Server Architecture
  - Client-server model
  - Client/server
tags:
  - architecture-style
  - distributed-systems
  - networking
related:
  - arquitectura-entre-pares
  - arquitectura-en-capas
  - intermediario
  - invocación-de-procedimiento-remoto
  - solicitud-respuesta
  - pasarela-de-api
  - backends-para-frontends
  - tiempo-de-espera
---
# Arquitectura cliente-servidor

## Resumen

En una arquitectura cliente-servidor, un servidor es dueño de un recurso (datos, cómputo, un dispositivo) y lo expone como un servicio, y los clientes envían solicitudes al servidor y reciben respuestas. Los clientes inician cada interacción; los servidores esperan, responden y nunca llaman a los clientes sin que se lo pidan. Es la forma por defecto de la web, de las bases de datos, del correo electrónico y de la mayoría de los sistemas de negocio, y su fortaleza es que un lugar con autoridad guarda el estado compartido.

## También conocido como

Modelo cliente-servidor, cliente/servidor, arquitectura de solicitud-respuesta.

## Intención

Centralizar los recursos compartidos y las reglas que los protegen en un solo lugar (el servidor), dejar que muchos consumidores independientes (los clientes) los usen a través de una red y permitir que ambos lados evolucionen, escalen y se desplieguen por separado mientras se mantenga el protocolo entre ellos.

## Problema

Una cadena regional maneja doce ferreterías. Cada tienda tiene su propia aplicación de punto de venta con su propia base de datos local de inventario. Cada noche, las tiendas envían por correo hojas de cálculo de inventario a la oficina central, donde alguien las combina a mano.

Durante el día, un contratista llama a la Tienda 3 para pedir cuarenta bultos de cemento. La Tienda 3 tiene diez. El dependiente llama a la Tienda 7, que «debería tener de sobra», y manda al contratista al otro lado de la ciudad. La Tienda 7 vendió sus últimos treinta bultos hace una hora. Mientras tanto, la tienda en línea, que lee la hoja combinada de anoche, sigue vendiendo cemento que ninguna tienda tiene. Los cambios de precio tardan una semana en llegar a cada caja porque alguien tiene que actualizar cada base de datos. Cuando falla el disco de una caja, esa tienda pierde un día de registros de ventas.

Las tiendas necesitan una vista compartida y actual del inventario y los precios, protegida por reglas que cada caja obedezca, sin que cada caja tenga que saber de todas las demás.

## Contexto y fuerzas

- **El estado compartido necesita un solo dueño.** Los niveles de existencias, los saldos de cuentas y las reservaciones deben ser consistentes; muchas copias se desalinean.
- **Los consumidores son muchos y variados.** Las cajas, un sitio web, una app móvil y una herramienta de informes necesitan los mismos datos en formas distintas.
- **Los clientes son menos confiables y menos estables.** Corren en dispositivos que no controlas, se desconectan y pueden ser manipulados. Las reglas de negocio impuestas solo en el cliente son sugerencias.
- **La red no es gratis.** Cada solicitud agrega latencia y puede fallar, agotar su tiempo de espera o llegar dos veces.
- **Lo central se vuelve un cuello de botella.** Un solo servidor es un límite de capacidad y un punto único de falla.
- **Evolución independiente.** Quieres actualizar el servidor sin obligar a cada cliente a actualizarse el mismo día, y al revés.

## Solución

Divide el sistema en dos roles conectados por un protocolo de red, como se describe en el [modelo cliente-servidor](https://en.wikipedia.org/wiki/Client%E2%80%93server_model):

- **Servidor**: un proceso de larga duración que es dueño de un recurso, escucha en una dirección conocida, impone las reglas para usar el recurso y responde solicitudes. Atiende a muchos clientes de forma concurrente.
- **Cliente**: un proceso que conoce la dirección del servidor, envía solicitudes cuando necesita algo y presenta o usa las respuestas. Los clientes no hablan entre sí.
- **Protocolo**: el contrato entre ellos: formatos de mensajes, operaciones, códigos de error y reglas de versionado. HTTP, los protocolos de transmisión de SQL, SMTP (Simple Mail Transfer Protocol) y gRPC son todos protocolos cliente-servidor.

La asimetría es justamente el punto. El servidor es la autoridad; el cliente es un consumidor. Los clientes van y vienen, y el servidor no necesita saber que existen hasta que llaman.

Dos decisiones moldean cada diseño cliente-servidor:

- **Cliente delgado o grueso.** Un [cliente delgado](https://en.wikipedia.org/wiki/Thin_client) hace poco más que mostrar lo que envía el servidor; un [cliente grueso](https://en.wikipedia.org/wiki/Fat_client) ejecuta lógica sustancial de forma local. Los clientes gruesos se sienten más rápidos y funcionan sin conexión, pero duplican lógica y son más difíciles de actualizar.
- **Interacción con el servidor sin estado o con estado.** Un [protocolo sin estado](https://en.wikipedia.org/wiki/Stateless_protocol) pone todo lo necesario para procesar una solicitud dentro de la solicitud misma, así que cualquier réplica del servidor puede responderla. El estilo REST (Representational State Transfer) de Roy Fielding se construye sobre cliente-servidor más la ausencia de estado justamente para que los servidores puedan escalar horizontalmente detrás de un balanceador de carga.

Cliente-servidor es una decisión de distribución, y se combina con decisiones estructurales. Por dentro, el servidor suele ser una [Arquitectura en capas](../arquitectura-en-capas/), y el sistema clásico de tres niveles pone la presentación en el cliente, la lógica de negocio en un servidor de aplicaciones y los datos en un servidor de base de datos.

## Estructura

```mermaid
flowchart LR
    R1[Register, Store 3] -->|HTTPS request| LB
    R2[Register, Store 7] -->|HTTPS request| LB
    W[Online shop] -->|HTTPS request| LB
    LB[Load balancer] --> S1[Inventory server A]
    LB --> S2[Inventory server B]
    S1 --> DB[(Inventory database)]
    S2 --> DB
```

Cada flecha empieza en un cliente. Las cajas y la tienda en línea envían solicitudes a una dirección bien conocida. Un balanceador de carga las reparte entre réplicas del servidor idénticas y sin estado, que comparten una base de datos como fuente de verdad. Las respuestas devuelven por la misma conexión. Ninguna caja habla nunca con otra caja; cuando la Tienda 3 quiere saber qué tiene la Tienda 7, le pregunta al servidor.

## Ejemplo

El servidor de inventario expone dos operaciones: consultar existencias y reservar existencias. La reservación es la regla que debe vivir en el servidor, porque dos cajas pueden intentar vender el último bulto de cemento en el mismo momento. El servidor usa el módulo integrado `http` de Node.

```typescript
import { createServer, type IncomingMessage, type ServerResponse } from "node:http";

interface StockLevel { sku: string; storeId: string; onHand: number }
interface ReserveRequest { sku: string; storeId: string; quantity: number; requestId: string }

// Stand-in for the database; a real server would use a transaction or a conditional UPDATE.
const stock = new Map<string, number>([["CEMENT-40LB@store-3", 10], ["CEMENT-40LB@store-7", 0]]);
const completedRequests = new Map<string, StockLevel>(); // makes reserve idempotent

function key(sku: string, storeId: string): string {
  return `${sku}@${storeId}`;
}

async function readJson(req: IncomingMessage): Promise<unknown> {
  const chunks: Buffer[] = [];
  for await (const chunk of req) chunks.push(chunk as Buffer);
  return JSON.parse(Buffer.concat(chunks).toString("utf8"));
}

function send(res: ServerResponse, status: number, body: unknown): void {
  res.writeHead(status, { "content-type": "application/json" });
  res.end(JSON.stringify(body));
}

const server = createServer(async (req, res) => {
  try {
    const url = new URL(req.url ?? "/", "http://localhost");

    if (req.method === "GET" && url.pathname === "/stock") {
      const sku = url.searchParams.get("sku") ?? "";
      const levels: StockLevel[] = [...stock.entries()]
        .filter(([k]) => k.startsWith(`${sku}@`))
        .map(([k, onHand]) => ({ sku, storeId: k.split("@")[1]!, onHand }));
      return send(res, 200, levels);
    }

    if (req.method === "POST" && url.pathname === "/reservations") {
      const body = (await readJson(req)) as ReserveRequest;
      const previous = completedRequests.get(body.requestId);
      if (previous) return send(res, 200, previous); // retry of a request we already handled

      const k = key(body.sku, body.storeId);
      const onHand = stock.get(k) ?? 0;
      if (!Number.isInteger(body.quantity) || body.quantity <= 0) {
        return send(res, 400, { error: "quantity must be a positive integer" });
      }
      if (onHand < body.quantity) {
        return send(res, 409, { error: "insufficient stock", onHand });
      }
      stock.set(k, onHand - body.quantity);
      const result: StockLevel = { sku: body.sku, storeId: body.storeId, onHand: onHand - body.quantity };
      completedRequests.set(body.requestId, result);
      return send(res, 201, result);
    }

    send(res, 404, { error: "not found" });
  } catch {
    send(res, 500, { error: "internal error" });
  }
});

server.listen(8080);
```

El cliente es un pequeño envoltorio tipado que comparten cada caja y la tienda en línea. Oculta el protocolo, aplica un tiempo de espera y convierte los códigos de estado HTTP en resultados con significado.

```typescript
import type { ReserveRequest, StockLevel } from "./inventory-protocol"; // types shared with the server

export class InsufficientStockError extends Error {
  constructor(public readonly onHand: number) {
    super(`Only ${onHand} in stock`);
    this.name = "InsufficientStockError";
  }
}

export class InventoryClient {
  constructor(private readonly baseUrl: string, private readonly timeoutMs = 3_000) {}

  async stockFor(sku: string): Promise<StockLevel[]> {
    const response = await fetch(`${this.baseUrl}/stock?sku=${encodeURIComponent(sku)}`, {
      signal: AbortSignal.timeout(this.timeoutMs),
    });
    if (!response.ok) throw new Error(`Stock query failed: HTTP ${response.status}`);
    return (await response.json()) as StockLevel[];
  }

  // Pass the same requestId when retrying, so the server can deduplicate.
  async reserve(sku: string, storeId: string, quantity: number, requestId: string = crypto.randomUUID()): Promise<StockLevel> {
    const response = await fetch(`${this.baseUrl}/reservations`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ sku, storeId, quantity, requestId } satisfies ReserveRequest),
      signal: AbortSignal.timeout(this.timeoutMs),
    });
    if (response.status === 409) {
      const body = (await response.json()) as { onHand: number };
      throw new InsufficientStockError(body.onHand);
    }
    if (!response.ok) throw new Error(`Reservation failed: HTTP ${response.status}`);
    return (await response.json()) as StockLevel;
  }
}

// At the Store 3 register
const inventory = new InventoryClient("https://inventory.example.internal");

const levels = await inventory.stockFor("CEMENT-40LB");
const elsewhere = levels.filter((l) => l.storeId !== "store-3" && l.onHand >= 30);
console.log(elsewhere.length ? `Try ${elsewhere[0]!.storeId}` : "No other store has 30 bags");

try {
  await inventory.reserve("CEMENT-40LB", "store-3", 10);
} catch (error) {
  if (error instanceof InsufficientStockError) console.log(`Sold out here: ${error.onHand} left`);
  else throw error;
}
```

La regla «nunca vendas existencias que no tienes» vive solo en el servidor; una caja modificada o con errores no puede romperla. El `requestId` permite que un cliente reintente con seguridad una reservación después de un tiempo de espera agotado sin reservar dos veces, una técnica que se trata en [Clave de idempotencia](../clave-de-idempotencia/). Los tipos `StockLevel` y `ReserveRequest` se comparten entre ambos lados, que es el contrato del protocolo expresado en código.

## Cuándo usarlo

- Varias personas usuarias o dispositivos deben compartir un conjunto de datos consistente y actual.
- Las reglas de negocio, las verificaciones de seguridad o las licencias deben imponerse en un lugar que la persona usuaria no pueda manipular.
- Quieres actualizar la lógica de forma central sin volver a desplegar cada cliente.
- Los clientes tienen recursos limitados (navegadores, teléfonos, quioscos, dispositivos embebidos) y el trabajo pesado corresponde a hardware administrado.
- Necesitas auditoría, respaldo y control de acceso centrales sobre un recurso.

## Cuándo no usarlo

- Los participantes tienen roles y recursos más o menos iguales, y un servidor central sería el único cuello de botella; considera la [Arquitectura entre pares](../arquitectura-entre-pares/).
- La aplicación debe funcionar por completo sin conexión durante periodos largos, y no hay una autoridad central disponible; usa diseños local-first con replicación, por ejemplo un [Tipo de datos replicado libre de conflictos](../tipo-de-datos-replicado-libre-de-conflictos/).
- El servidor debe empujar eventos a muchos consumidores a medida que ocurren y los clientes sobre todo escuchan; una [Arquitectura dirigida por eventos](../arquitectura-dirigida-por-eventos/) con un [Canal de publicación-suscripción](../canal-de-publicación-suscripción/) encaja mejor que el sondeo repetido.
- Los clientes y los servidores necesitan transparencia de ubicación, descubrimiento dinámico y muchos servicios heterogéneos; agrega un [Intermediario](../intermediario/) entre ellos.
- Todo corre en un solo proceso en una sola máquina. Una frontera de red agrega modos de falla sin ningún beneficio.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Una sola copia con autoridad de los datos compartidos | El servidor es un cuello de botella y, sin replicación, un punto único de falla |
| Reglas y seguridad impuestas donde los clientes no pueden saltárselas | Cada interacción paga latencia de red y puede fallar a medias |
| El servidor y los clientes se despliegan y evolucionan de forma independiente | Los cambios del protocolo necesitan versionado y compatibilidad hacia atrás |
| Modelo mental simple: siempre está claro quién llama a quién | La capacidad del servidor debe crecer con el número de clientes |
| Los clientes pueden ser delgados y baratos | Los clientes no sirven de nada cuando el servidor o la red están caídos |
| Respaldo, auditoría y control de acceso centrales | Quienes operan el servidor cargan con el costo de las solicitudes de todos |

La tensión central es la centralización. Poner el recurso y sus reglas en un solo lugar es lo que hace consistentes los datos y confiables las reglas, y también es lo que convierte al servidor en un cuello de botella, un centro de costos y un blanco. La mayor parte de la infraestructura moderna (balanceadores de carga, réplicas de lectura, cachés, CDN, conmutación por error) existe para conservar la simplicidad lógica de «un servidor» mientras se reparte físicamente la carga. Cuando ni eso alcanza, o cuando no se debe confiar en ninguna parte como autoridad central, estás en territorio entre pares.

## Notas de implementación

- **Nunca confíes en el cliente.** Valida cada entrada en el servidor, aunque el cliente ya la haya validado.
- **Prefiere el manejo de solicitudes sin estado.** Mantén el estado de la sesión en la solicitud (un token) o en un almacén compartido, para que cualquier réplica pueda atender cualquier solicitud y puedas escalar horizontalmente.
- **Diseña para las fallas parciales.** Los clientes necesitan un [Tiempo de espera](../tiempo-de-espera/) en cada llamada, un comportamiento cuidadoso de [Reintento](../reintento/) y operaciones idempotentes en el servidor.
- **Versiona el protocolo.** Agrega campos en lugar de cambiarlos; da soporte a los clientes viejos durante un periodo definido. Las cajas de las tiendas pueden actualizarse semanas después que el servidor.
- **Elige el estilo de interacción de forma deliberada.** [Solicitud-respuesta](../solicitud-respuesta/) sobre HTTP es lo predeterminado; los frameworks de [Invocación de procedimiento remoto](../invocación-de-procedimiento-remoto/) como gRPC hacen que las llamadas parezcan locales, lo cual es cómodo y puede esconder los costos de red.
- **Dale a la API la forma de cada tipo de cliente cuando divergen.** Una [Pasarela de API](../pasarela-de-api/) o los [Backends para frontends](../backends-para-frontends/) se ubican del lado del servidor y adaptan las respuestas para los clientes web, móviles y de socios.
- **Prueba el contrato.** Comparte tipos o un esquema (OpenAPI, Protocol Buffers) entre el cliente y el servidor, y ejecuta pruebas de contrato en ambas compilaciones.

## Usos conocidos

- La World Wide Web: los navegadores son clientes y los servidores web responden solicitudes HTTP, como se especifica en el RFC 9110.
- Las bases de datos relacionales como PostgreSQL y MySQL: las aplicaciones se conectan como clientes mediante un protocolo de transmisión.
- El correo electrónico: los clientes de correo usan SMTP para enviar e IMAP para leer de los servidores de correo.
- El Domain Name System: los resolvedores consultan a los servidores de nombres, que a su vez son clientes de otros servidores de nombres.
- X Window System: un caso de nombres invertidos donde el «servidor» es la pantalla en la máquina de la persona usuaria y las aplicaciones son sus clientes.

## Patrones relacionados

- [Arquitectura entre pares](../arquitectura-entre-pares/): la alternativa simétrica, donde cada nodo es cliente y servidor a la vez.
- [Arquitectura en capas](../arquitectura-en-capas/): la estructura interna habitual de un servidor, y la base de los despliegues de n niveles.
- [Intermediario](../intermediario/): agrega un intermediario que localiza servidores y reenvía solicitudes, desacoplando a los clientes de la ubicación de los servidores.
- [Invocación de procedimiento remoto](../invocación-de-procedimiento-remoto/): una forma en que los clientes llaman a los servidores, haciendo que las llamadas remotas parezcan locales.
- [Solicitud-respuesta](../solicitud-respuesta/): el intercambio básico de mensajes en el que se apoya cliente-servidor.
- [Pasarela de API](../pasarela-de-api/): un solo punto de entrada del lado del servidor frente a muchos servidores.
- [Backends para frontends](../backends-para-frontends/): un servidor por tipo de cliente, para que cada cliente reciba una API con la forma que necesita.
- [Tiempo de espera](../tiempo-de-espera/): la primera defensa que necesita cada cliente contra un servidor lento.

## Referencias y lecturas adicionales

- Len Bass, Paul Clements y Rick Kazman, *Software Architecture in Practice*, 4.ª edición, Addison-Wesley, 2021. Trata cliente-servidor como un patrón de componentes y conectores.
- Roy Thomas Fielding, «Architectural Styles and the Design of Network-based Software Architectures», tesis doctoral, University of California, Irvine, 2000. El capítulo 3 revisa cliente-servidor y sus variantes; el capítulo 5 deriva REST de ellos. <https://ics.uci.edu/~fielding/pubs/dissertation/top.htm>
- David Garlan y Mary Shaw, «An Introduction to Software Architecture», informe técnico de Carnegie Mellon University CMU-CS-94-166, 1994. <https://www.cs.cmu.edu/afs/cs/project/able/www/paper_abstracts/intro_softarch.html>
- R. Fielding, M. Nottingham y J. Reschke (editores), «HTTP Semantics», RFC 9110, IETF, 2022. <https://www.rfc-editor.org/rfc/rfc9110>
- Andrew S. Tanenbaum y Maarten van Steen, *Distributed Systems: Principles and Paradigms*, 2.ª edición, Pearson Prentice Hall, 2007. Capítulo 2, sobre las arquitecturas de sistemas.
- Microsoft, «N-tier architecture style», Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/guide/architecture-styles/n-tier>
- Wikipedia, «Client-server model». <https://en.wikipedia.org/wiki/Client%E2%80%93server_model>
