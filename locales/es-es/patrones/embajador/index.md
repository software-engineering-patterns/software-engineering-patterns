---
title: Embajador
slug: embajador
category: cloud
kind: pattern
summary: Ejecuta un proceso auxiliar junto a tu servicio que haga de proxy de sus llamadas salientes a una dependencia remota, gestionando los detalles de conexión como los reintentos, los tiempos de espera, el enrutamiento y las credenciales para que la aplicación no tenga que hacerlo.
aliases:
  - Contenedor embajador
  - Sidecar proxy de salida
  - Ambassador
  - Ambassador container
  - Outbound proxy sidecar
tags:
  - containers
  - distributed-systems
  - networking
  - kubernetes
related:
  - sidecar
  - contenedor-adaptador
  - malla-de-servicios
  - proxy
  - reintento
  - interruptor-automático
  - pasarela-de-api
  - capa-anticorrupción
---
# Embajador

## Resumen

Un embajador es un proceso auxiliar, normalmente un segundo contenedor desplegado junto a tu servicio, que se interpone entre el servicio y una dependencia remota. El servicio le habla al embajador en `localhost` como si la dependencia fuera local, y el embajador se encarga de las partes engorrosas de la conversación: encontrar el extremo correcto, reintentar, agotar los tiempos de espera, adjuntar credenciales y registrar lo que pasó. Es un [Sidecar](../sidecar/) especializado cuyo único trabajo es la conectividad saliente.

## También conocido como

Contenedor embajador (ambassador container), sidecar proxy de salida (outbound proxy sidecar). Brendan Burns y David Oppenheimer lo nombraron en su artículo de 2016 sobre los patrones de diseño de contenedores, junto con el sidecar y el [Contenedor adaptador](../contenedor-adaptador/).

## Intención

Sacar de la aplicación los asuntos de conectividad del lado del cliente y llevarlos a un proceso separado y desplegable de forma independiente que represente localmente al servicio remoto, para que la aplicación se mantenga simple y la lógica de conectividad pueda compartirse, actualizarse y configurarse sin tocar el código de la aplicación.

## Problema

Imagina un servicio de pedidos escrito en TypeScript hace cinco años, y un servicio de preparación de pedidos más nuevo escrito en Go. Ambos llaman al mismo servicio de inventario. El equipo de inventario acaba de pasar a un despliegue fragmentado y multirregión: las lecturas deberían ir a la réplica más cercana, cada solicitud necesita un bearer token de vida corta tomado de un archivo que la plataforma rota cada hora, y las llamadas deben llevar un encabezado de traza W3C para que el equipo de operaciones pueda seguir una solicitud de punta a punta.

Cada equipo que llama ahora tiene un elemento en su backlog. El equipo de TypeScript escribe la rotación de tokens, la lógica de reintentos y la conmutación por error en Node.js. El equipo de Go escribe lo mismo en Go. Un tercer equipo, que mantiene un proceso por lotes heredado en Java que también lee el inventario, no puede publicar un cambio durante meses. Seis semanas después, el equipo de inventario cambia su guía de reintentos, y las tres implementaciones se separan aún más. Cuando ocurre un incidente, nadie está seguro de qué cliente reintentó qué, porque cada uno registra de forma distinta.

La lógica de conectividad es trabajo real, y pertenece a la relación con el servicio de inventario, no al dominio de negocio de ningún solicitante en particular. Duplicarla en cada lenguaje es caro, inconsistente y lento de cambiar.

## Contexto y fuerzas

- **La lógica de conectividad es genérica pero sutil.** Los reintentos, los tiempos de espera del patrón [Tiempo de espera](../tiempo-de-espera/), los interruptores del patrón [Interruptor automático](../interruptor-automático/), el descubrimiento de extremos y la renovación de credenciales son fáciles de hacer mal y tediosos de reescribir.
- **Los servicios son políglotas.** Una biblioteca compartida solo ayuda a quienes llaman escritos en el lenguaje al que apunta.
- **Algún código no puede cambiar.** Las aplicaciones heredadas o de terceros pueden ser imposibles de modificar y, aun así, necesitan el nuevo comportamiento.
- **La propiedad está dividida.** El equipo dueño de una dependencia a menudo sabe mejor cómo llamarla, pero no es dueño del código de quienes la llaman.
- **Cada salto cuesta.** Un proceso extra agrega latencia, memoria y otra cosa que desplegar y supervisar.
- **La localidad importa.** Un auxiliar que se ejecuta en el mismo host que quien llama agrega microsegundos por la interfaz de [loopback](https://en.wikipedia.org/wiki/Loopback); un proxy remoto y compartido agrega un viaje de ida y vuelta por la red y un punto de fallo compartido.

## Solución

Despliega un pequeño proceso proxy junto a cada instancia de la aplicación cliente, en la misma unidad de fallo y de planificación. En [Kubernetes](https://en.wikipedia.org/wiki/Kubernetes) esto es un segundo contenedor en el mismo pod; en máquinas virtuales es un segundo proceso o daemon en el mismo host. Los contenedores comparten un espacio de nombres de red, así que la aplicación llega al embajador en `127.0.0.1` y nunca ve la topología real.

Los participantes son:

- **Aplicación cliente**: tu servicio. Hace llamadas simples y sin autenticar a una dirección local y gestiona los resultados a nivel de negocio.
- **Embajador**: un [servidor proxy](https://en.wikipedia.org/wiki/Proxy_server) local que es dueño de cómo se llega al servicio remoto. Aplica el enrutamiento, los reintentos, los tiempos de espera, la autenticación y la telemetría.
- **Servicio remoto**: la dependencia, que puede ser una base de datos fragmentada, una API de terceros o el servicio de otro equipo.
- **Fuente de configuración**: variables de entorno, archivos montados o un plano de control que le dice al embajador dónde viven los servicios de arriba y cómo tratarlos.

El movimiento clave es que el embajador representa al servicio remoto *ante* el cliente. Es del lado del cliente y por instancia, lo que lo separa de una [Pasarela de API](../pasarela-de-api/), un punto de entrada compartido que representa a un grupo de servicios ante los clientes externos. También es distinto del [Proxy](../proxy/) a nivel de objetos: un embajador vive en su propio proceso, así que puede escribirse en un lenguaje distinto, desplegarse en su propio calendario y reutilizarse por cualquier aplicación sin importar su pila.

## Estructura

```mermaid
flowchart LR
    subgraph Pod["Pod or host (shared network namespace)"]
        App["Order service"] -- "HTTP to 127.0.0.1:9000" --> Amb["Inventory ambassador"]
    end
    Cfg[("Config and rotated token")] -.-> Amb
    Amb -- "TLS, auth, retries, trace headers" --> R1["Inventory replica, region A"]
    Amb -. "failover" .-> R2["Inventory replica, region B"]
```

El servicio de pedidos envía una solicitud HTTP simple al puerto local del embajador. El embajador lee su configuración y la credencial actual, elige un servicio de arriba, reenvía la solicitud con los encabezados de autenticación y de trazado, y reintenta en una réplica distinta si la primera falla de una forma reintentable. El servicio de pedidos recibe la respuesta del servicio de arriba o un `503` claro cuando todos los intentos fallaron. Como el embajador comparte el ciclo de vida del pod, escala hacia arriba y hacia abajo con la aplicación de forma automática.

## Ejemplo

El embajador de abajo es un pequeño proxy de Node.js para el servicio de inventario. Lee un token rotado del disco en cada solicitud, reintenta solo los métodos idempotentes, usa un tiempo de espera por intento, reparte los reintentos entre las réplicas con un retroceso con fluctuación y agrega un encabezado `traceparent` si quien llama no envió uno.

```typescript
// inventory-ambassador.ts: runs as a second container in the order service's pod.
import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import { readFile } from "node:fs/promises";
import { randomBytes } from "node:crypto";

const config = {
  listenPort: Number(process.env.LISTEN_PORT ?? 9000),
  upstreams: (process.env.UPSTREAMS ?? "https://inventory-a.internal.example.com").split(","),
  attemptTimeoutMs: Number(process.env.ATTEMPT_TIMEOUT_MS ?? 800),
  maxAttempts: Number(process.env.MAX_ATTEMPTS ?? 3),
  tokenPath: process.env.TOKEN_PATH ?? "/var/run/secrets/inventory/token",
};

const IDEMPOTENT_METHODS = new Set(["GET", "HEAD", "PUT", "DELETE", "OPTIONS"]);
const RETRYABLE_STATUS = new Set([502, 503, 504]);
const STRIP_REQUEST = new Set(["connection", "keep-alive", "transfer-encoding", "upgrade", "te", "trailer", "host", "content-length"]);
const STRIP_RESPONSE = new Set([...STRIP_REQUEST, "content-encoding"]); // fetch already decoded the body

const sleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

async function readBody(req: IncomingMessage): Promise<Uint8Array<ArrayBuffer> | undefined> {
  const chunks: Buffer[] = [];
  for await (const chunk of req) chunks.push(chunk as Buffer);
  return chunks.length > 0 ? new Uint8Array(Buffer.concat(chunks)) : undefined;
}

function upstreamHeaders(req: IncomingMessage, token: string): Headers {
  const headers = new Headers();
  for (const [name, value] of Object.entries(req.headers)) {
    if (value === undefined || STRIP_REQUEST.has(name)) continue;
    headers.set(name, Array.isArray(value) ? value.join(", ") : value);
  }
  headers.set("authorization", `Bearer ${token}`);
  if (!headers.has("traceparent")) {
    headers.set("traceparent", `00-${randomBytes(16).toString("hex")}-${randomBytes(8).toString("hex")}-01`);
  }
  return headers;
}

async function forward(req: IncomingMessage, body: Uint8Array<ArrayBuffer> | undefined): Promise<Response> {
  const method = req.method ?? "GET";
  const attempts = IDEMPOTENT_METHODS.has(method) ? config.maxAttempts : 1;
  const token = (await readFile(config.tokenPath, "utf-8")).trim(); // picks up rotation
  let lastError: unknown = new Error("no attempt made");

  for (let attempt = 0; attempt < attempts; attempt++) {
    const upstream = config.upstreams[attempt % config.upstreams.length]!;
    try {
      const response = await fetch(new URL(req.url ?? "/", upstream), {
        method,
        headers: upstreamHeaders(req, token),
        body,
        signal: AbortSignal.timeout(config.attemptTimeoutMs),
      });
      if (!RETRYABLE_STATUS.has(response.status) || attempt === attempts - 1) return response;
      await response.body?.cancel();
      lastError = new Error(`${upstream} answered ${response.status}`);
    } catch (error) {
      lastError = error;
    }
    if (attempt < attempts - 1) await sleep(Math.random() * 100 * 2 ** attempt); // full jitter
  }
  throw lastError;
}

async function relay(res: ServerResponse, upstream: Response): Promise<void> {
  const headers: Record<string, string> = {};
  upstream.headers.forEach((value, name) => {
    if (!STRIP_RESPONSE.has(name)) headers[name] = value;
  });
  res.writeHead(upstream.status, headers);
  res.end(Buffer.from(await upstream.arrayBuffer()));
}

createServer(async (req, res) => {
  const started = performance.now();
  try {
    const response = await forward(req, await readBody(req));
    await relay(res, response);
    console.log(JSON.stringify({ method: req.method, path: req.url, status: response.status, ms: Math.round(performance.now() - started) }));
  } catch (error) {
    console.error(JSON.stringify({ method: req.method, path: req.url, error: String(error) }));
    res.writeHead(503, { "content-type": "application/problem+json", "retry-after": "2" });
    res.end(JSON.stringify({ title: "Inventory service unavailable", status: 503 }));
  }
}).listen(config.listenPort, "127.0.0.1"); // never reachable from outside the pod
```

El código de la aplicación ahora es agradablemente aburrido. Conoce una URL local y el significado de negocio de las respuestas. Las reservas usan el ID del pedido como clave con `PUT`, así que los reintentos del embajador son seguros (consulta [Clave de idempotencia](../clave-de-idempotencia/)).

```typescript
// inventory-client.ts, inside the order service
const INVENTORY_URL = process.env.INVENTORY_URL ?? "http://127.0.0.1:9000";

export type ReservationResult = "reserved" | "insufficient-stock";

export async function reserveStock(orderId: string, sku: string, quantity: number): Promise<ReservationResult> {
  const response = await fetch(`${INVENTORY_URL}/v1/reservations/${encodeURIComponent(orderId)}`, {
    method: "PUT",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ sku, quantity }),
  });
  if (response.status === 409) return "insufficient-stock";
  if (!response.ok) throw new Error(`Inventory reservation failed with ${response.status}`);
  return "reserved";
}

const result = await reserveStock("ord_7Q2K", "SKU-1042", 3);
console.log(`Order ord_7Q2K: ${result}`);
```

Del lado de la infraestructura, la especificación del pod lista dos contenedores: la imagen del servicio de pedidos y la imagen del embajador. El embajador recibe la lista de servicios de arriba de variables de entorno y el token de un volumen de secretos montado que la plataforma refresca. El servicio de pedidos recibe `INVENTORY_URL=http://127.0.0.1:9000` y nada más sobre el inventario.

## Cuándo usarlo

- Varios servicios, posiblemente en distintos lenguajes, necesitan el mismo comportamiento de cliente no trivial hacia una dependencia.
- Debes agregar reintentos, tiempos de espera, TLS o autenticación a una aplicación heredada o de terceros que no puedes modificar.
- El equipo dueño de una dependencia quiere publicar y actualizar la lógica del lado del cliente para ella de forma independiente de quienes la llaman.
- Los detalles de conexión (mapas de fragmentos, extremos regionales, orden de conmutación por error) cambian con más frecuencia que la aplicación.
- Quieres una telemetría uniforme para un tipo de tráfico saliente sin importar qué servicio lo generó.

## Cuándo no usarlo

- La latencia es tan estrecha que incluso un salto por loopback y una copia extra de la carga útil importan, como en algunos caminos de trading o de control en tiempo real.
- Solo un servicio en un lenguaje llama a la dependencia; una biblioteca cliente bien probada es más simple de construir, probar y depurar.
- El cliente necesita una interacción rica y tipada con la dependencia (cursores de streaming, transacciones, funcionalidades específicas del driver) que un proxy genérico aplanaría.
- Ya ejecutas una [Malla de servicios](../malla-de-servicios/) cuyos proxies del plano de datos proporcionan los mismos reintentos, TLS mutuo y telemetría para todo el tráfico. Un embajador escrito a mano la duplicaría.
- La aplicación debe tomar decisiones finas con base en los detalles del fallo que un proxy ocultaría detrás de un `503` genérico.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| La lógica de conectividad se escribe una vez y se reutiliza entre lenguajes | Latencia extra y una copia extra de cada solicitud y respuesta |
| Las aplicaciones heredadas ganan resiliencia y seguridad sin cambios de código | Otro proceso por instancia consume memoria y CPU |
| Los dueños de las dependencias pueden publicar el comportamiento del cliente de forma independiente | Dos componentes que versionar, desplegar, supervisar y depurar juntos |
| El código de la aplicación se mantiene enfocado en los resultados de negocio | Los reintentos en el embajador pueden apilarse con los reintentos en la app o en el servicio de arriba |
| Registros, métricas y trazado uniformes para las llamadas salientes | Es fácil perder el detalle de los errores en la frontera del proxy |

La tensión central está entre la separación y la transparencia. Sacar la conectividad a un proceso separado la hace reutilizable y desplegable de forma independiente, y también la oculta: la aplicación ya no ve qué réplica respondió, cuántos intentos se hicieron ni por qué falló una llamada. Mantén esa tensión bajo control haciendo que el embajador emita una telemetría precisa, devuelva códigos de estado y encabezados significativos, y documente su política de reintentos para que quienes desarrollan la aplicación no agreguen la suya encima.

## Notas de implementación

- **Vincúlalo solo a loopback.** Un embajador que escucha en `0.0.0.0` permite que otras cargas de trabajo usen sus credenciales. Vincúlalo a `127.0.0.1` o a un socket de dominio Unix.
- **Reintenta solo lo que es seguro.** Reintenta los métodos idempotentes y las solicitudes que llevan una clave de idempotencia. Cuenta el total de intentos entre capas para que los reintentos de la app, el embajador y la pasarela no se multipliquen en una [Tormenta de reintentos](../tormenta-de-reintentos/).
- **Respeta los plazos.** Si quien llama envía un encabezado de plazo o de tiempo de espera, el embajador debería gastar como mucho ese presupuesto entre todos los intentos (consulta [Propagación de plazos](../propagación-de-plazos/)).
- **Coordina el arranque y el apagado.** La aplicación puede empezar a enviar solicitudes antes de que el embajador escuche. Usa el orden nativo de sidecars donde la plataforma lo ofrezca, o haz que la app reintente brevemente su primera conexión. Al apagarse, el embajador debería vaciarse después de que la app se detenga.
- **Prefiere los proxies existentes.** Envoy, HAProxy y NGINX pueden configurarse como embajadores y son más rápidos que cualquier cosa que escribas. Escribe el tuyo solo cuando la lógica sea específica, como un enrutamiento personalizado de fragmentos.
- **Pruébalo como unidad.** Ejecuta el embajador contra un servicio de arriba simulado que falle bajo demanda y verifica los intentos, los tiempos de espera y los encabezados, de forma independiente de la aplicación.

## Usos conocidos

- Burns y Oppenheimer describen un embajador twemproxy: la aplicación le habla a lo que cree que es un solo memcache en `localhost`, mientras twemproxy fragmenta las solicitudes entre muchas instancias de memcache. El libro de Burns agrega embajadores para la intermediación de servicios y para dividir las solicitudes entre las versiones de producción y experimentales de un servicio.
- Envoy se despliega con frecuencia como un proxy de salida por pod; las mallas de servicios como Istio automatizan ese despliegue para cada pod, generalizando el embajador en infraestructura de toda la malla.
- Dapr ejecuta un sidecar al que las aplicaciones llaman en `localhost` para llegar a almacenes de estado, brokers de publicación/suscripción y otros servicios mediante una API uniforme.
- Cloud SQL Auth Proxy se ejecuta junto a una aplicación y gestiona la autenticación y las conexiones cifradas a las bases de datos gestionadas en Google Cloud.

## Patrones relacionados

- [Sidecar](../sidecar/): el patrón general de un proceso auxiliar que comparte el ciclo de vida con la aplicación; un embajador es un sidecar especializado en las llamadas salientes.
- [Contenedor adaptador](../contenedor-adaptador/): la imagen espejo. Un embajador le presenta el mundo exterior a la app; un adaptador le presenta la app al mundo exterior en una forma estándar.
- [Malla de servicios](../malla-de-servicios/): embajadores para cada servicio, configurados desde un plano de control central.
- [Proxy](../proxy/): el ancestro a nivel de objetos, un sustituto que controla el acceso a otro objeto dentro de un proceso.
- [Pasarela de API](../pasarela-de-api/): un punto de entrada compartido del lado del servidor para el tráfico entrante, mientras que un embajador es un auxiliar por cliente para el tráfico saliente.
- [Reintento](../reintento/) e [Interruptor automático](../interruptor-automático/): políticas típicas que un embajador aplica en nombre de la aplicación.
- [Capa anticorrupción](../capa-anticorrupción/): traduce un modelo ajeno a nivel semántico; un embajador gestiona el transporte y la conectividad, y puede alojar una traducción delgada cuando hace falta.

## Referencias y lecturas adicionales

- Brendan Burns y David Oppenheimer, «Design patterns for container-based distributed systems», 8th USENIX Workshop on Hot Topics in Cloud Computing (HotCloud 16), 2016. <https://www.usenix.org/conference/hotcloud16/workshop-program/presentation/burns>
- Brendan Burns, *Designing Distributed Systems: Patterns and Paradigms for Scalable, Reliable Services*, O'Reilly Media, 2018, capítulo 3, «Ambassadors».
- Microsoft, «Ambassador pattern», Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/patterns/ambassador>
- Brendan Burns, «The Distributed System ToolKit: Patterns for Composite Containers», blog de Kubernetes, 2015. <https://kubernetes.io/blog/2015/06/the-distributed-system-toolkit-patterns/>
- Documentación de Kubernetes, «Sidecar Containers». <https://kubernetes.io/docs/concepts/workloads/pods/sidecar-containers/>
- Documentación de Envoy, «What is Envoy». <https://www.envoyproxy.io/docs/envoy/latest/intro/what_is_envoy>
- Chris Richardson, «Pattern: Sidecar», microservices.io. <https://microservices.io/patterns/deployment/sidecar.html>
- Michael T. Nygard, *Release It! Design and Deploy Production-Ready Software*, 2.ª edición, Pragmatic Bookshelf, 2018. <https://pragprog.com/titles/mnee2/release-it-second-edition/>
