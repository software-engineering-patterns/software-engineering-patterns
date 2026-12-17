---
title: Malla de servicios
slug: malla-de-servicios
category: cloud
kind: pattern
summary: Una capa de infraestructura dedicada de proxies, gestionada por un plano de control central, que gestiona el tráfico entre servicios (cifrado, identidad, reintentos, tiempos de espera, enrutamiento y telemetría) fuera del código de tu aplicación.
aliases:
  - Malla
  - Service Mesh
  - Mesh
tags:
  - microservices
  - networking
  - security
  - observability
  - kubernetes
related:
  - sidecar
  - embajador
  - pasarela-de-api
  - chasis-de-microservicios
  - descubrimiento-del-lado-del-servidor
  - interruptor-automático
  - rastreo-distribuido
  - lanzamiento-canario
---
# Malla de servicios

## Resumen

Una [malla de servicios](https://en.wikipedia.org/wiki/Service_mesh) pone un pequeño proxy junto a cada instancia de servicio y enruta todo el tráfico entre servicios a través de esos proxies. Un plano de control configura los proxies de forma central, para que el cifrado, la identidad de los servicios, los reintentos, los tiempos de espera, el balanceo de carga, la división del tráfico y las métricas se comporten igual para cada servicio, sin importar en qué lenguaje esté escrito. Tus servicios se envían solicitudes simples entre sí; la malla hace que esas solicitudes sean seguras, observables y resilientes.

## También conocido como

Malla (mesh). Los productos describen las dos mitades como el plano de datos (los proxies) y el plano de control (el componente que los configura).

## Intención

Sacar de cada aplicación los asuntos transversales de la comunicación entre servicios y llevarlos a una capa de infraestructura uniforme y gestionada de forma central, para que los equipos de plataforma puedan cambiar la política de red sin cambiar ni volver a desplegar el código de las aplicaciones.

## Problema

Una empresa de logística opera 70 microservicios. La mayoría están en TypeScript, unos cuantos en Go, y la optimización de rutas está en Python. Cada equipo copió en algún momento un «cliente HTTP resiliente» de otro equipo, así que ahora hay nueve variantes con distintas reglas de reintento. Algunas reintentan los `POST`, algunas nunca agotan su tiempo de espera, y una reintenta cinco veces sin retroceso, lo que convirtió un breve tropiezo de la base de datos en una tormenta de reintentos el trimestre pasado.

Seguridad pidió cifrado y autenticación en cada llamada interna. Eso significa certificados en cada servicio, rotación en cada servicio y código de verificación en tres lenguajes. Operaciones quiere la latencia y las tasas de error por ruta en todo el grafo de llamadas, lo que hoy depende de si cada equipo se acordó de agregar métricas. Producto quiere enviar el 5 por ciento del tráfico a una versión nueva del servicio de precios. Cada una de estas cosas es un cambio de biblioteca, multiplicado por 70 servicios y tres lenguajes, seguido de 70 despliegues.

La lógica de comunicación es la misma en todos lados. Solo vive en el lugar equivocado.

## Contexto y fuerzas

- **Muchos servicios, muchos lenguajes.** Una biblioteca compartida funciona solo para los lenguajes que admite, y solo cuando cada equipo la actualiza.
- **Política uniforme.** Las reglas de seguridad y fiabilidad deberían ser las mismas en todas partes, y de forma demostrable.
- **Velocidad de cambio.** Los equipos de plataforma quieren ajustar tiempos de espera, enrutamiento y certificados sin esperar a 70 trenes de publicación.
- **Redes de confianza cero.** Dentro del clúster, la ubicación en la red no es una credencial; cada llamada debería llevar una identidad de carga de trabajo verificable.
- **Observabilidad.** Se necesitan métricas consistentes de las señales doradas (latencia, tráfico, errores, saturación) para cada salto.
- **Sobrecarga.** Cada salto extra por un proxy agrega latencia, memoria y CPU, y la malla en sí es un sistema distribuido complejo que operar.
- **Conocimiento de la aplicación.** Algunas decisiones de resiliencia (¿esta llamada es idempotente? ¿cuál es la alternativa?) necesitan un contexto de negocio que un proxy no tiene.

## Solución

Despliega un proxy con cada carga de trabajo, normalmente como un contenedor [Sidecar](../sidecar/) en el mismo pod, o como un proxy por nodo en los diseños «sin sidecar». Redirige de forma transparente el tráfico entrante y saliente de la carga de trabajo a través de él. Ejecuta un plano de control que conozca cada servicio y sus extremos, le emita a cada carga de trabajo una identidad criptográfica y les empuje a los proxies la configuración de enrutamiento, seguridad y resiliencia.

Participantes:

- **Proxies del plano de datos**: interceptan cada solicitud, establecen TLS mutuo ([autenticación mutua](https://en.wikipedia.org/wiki/Mutual_authentication)) con el proxy par, aplican tiempos de espera, reintentos y balanceo de carga, imponen la autorización y emiten métricas y spans de trazas. Envoy y el proxy de Linkerd son las implementaciones comunes.
- **Plano de control**: vigila el registro de servicios (a menudo la API de Kubernetes), distribuye las listas de extremos y las políticas, y funciona como autoridad certificadora para las identidades de las cargas de trabajo, a menudo en el formato SPIFFE.
- **Servicios**: hablan entre sí por nombre lógico sobre HTTP o gRPC simple, propagan los encabezados de contexto de trazado y exponen extremos de salud.
- **Personas operadoras**: declaran las políticas (divisiones de tráfico, presupuestos de reintentos, reglas de autorización) como configuración en lugar de código.

Lo que una malla típicamente proporciona:

- **Seguridad**: TLS mutuo automático, rotación de certificados y autorización basada en identidad entre servicios.
- **Confiabilidad**: tiempos de espera, reintentos con presupuestos, detección de atípicos que expulsa a los extremos que no están sanos (un comportamiento parecido a un interruptor) y balanceo de carga consciente de la latencia.
- **Gestión del tráfico**: divisiones ponderadas, enrutamiento por encabezados, espejeo e inyección de fallos.
- **Observabilidad**: métricas de solicitudes por ruta, registros de acceso y spans de trazas para cada salto.

## Estructura

```mermaid
flowchart LR
    subgraph CP[Control plane]
        CA[Certificate authority]
        CFG[Config and service discovery]
    end
    subgraph PodA[Orders pod]
        A[Orders service] <--> PA[Proxy]
    end
    subgraph PodB[Inventory pod]
        PB[Proxy] <--> B[Inventory service]
    end
    PA <-->|mutual TLS| PB
    CFG -.->|routes, policy, endpoints| PA
    CFG -.->|routes, policy, endpoints| PB
    CA -.->|workload certificates| PA
    CA -.->|workload certificates| PB
    PA -.->|metrics and spans| OBS[(Telemetry backend)]
    PB -.->|metrics and spans| OBS
```

El servicio de pedidos envía una solicitud ordinaria a `http://inventory`. Su proxy local elige un extremo de inventario sano, abre una conexión TLS mutua con el proxy de ese extremo usando certificados del plano de control, aplica la política configurada de tiempo de espera y reintentos, y registra la llamada. El proxy receptor revisa la identidad de quien llama contra la política de autorización antes de reenviar al servicio de inventario en localhost. Ninguno de los servicios gestiona certificados, reintentos ni métricas para el salto. El plano de control no está en el camino de la solicitud; si se cae, los proxies siguen funcionando con su última configuración conocida.

## Ejemplo

La malla en sí se configura en YAML o mediante una API de la plataforma, así que el TypeScript que vale la pena mostrar es lo que cambia en la aplicación. Antes de la malla, cada servicio cargaba su propio código de reintentos, tiempos de espera, TLS y métricas. Con la malla, el cliente se hace más pequeño, y la aplicación conserva solo lo que el proxy no puede saber: los plazos de la solicitud de la persona usuaria, el contexto de trazado y las alternativas a nivel de negocio.

```typescript
import { AsyncLocalStorage } from "node:async_hooks";

// Trace headers the proxies emit spans for. The app must copy them from inbound to outbound requests,
// because the proxy cannot tell which outbound call belongs to which inbound one.
const PROPAGATED_HEADERS = ["traceparent", "tracestate", "baggage", "x-request-id"] as const;

interface RequestContext {
  headers: Record<string, string>;
  deadline: number; // epoch ms after which the user no longer cares
}

export const requestContext = new AsyncLocalStorage<RequestContext>();

export class ServiceUnavailableError extends Error {
  constructor(public readonly service: string, public readonly status: number) {
    super(`${service} answered HTTP ${status}`);
  }
}

// No TLS, retries, or metrics here: the sidecar owns them. Plain HTTP to a logical name.
export async function callService<T>(service: string, path: string, init: RequestInit = {}): Promise<T> {
  const ctx = requestContext.getStore();
  const headers = new Headers(init.headers);
  for (const name of PROPAGATED_HEADERS) {
    const value = ctx?.headers[name];
    if (value) headers.set(name, value);
  }

  // Respect the caller's remaining time budget; the mesh timeout is only an upper bound.
  const remaining = ctx ? ctx.deadline - Date.now() : 5_000;
  if (remaining <= 0) throw new ServiceUnavailableError(service, 504);

  const response = await fetch(`http://${service}${path}`, {
    ...init,
    headers,
    signal: AbortSignal.timeout(remaining),
  });
  if (!response.ok) throw new ServiceUnavailableError(service, response.status);
  return (await response.json()) as T;
}
```

El servicio vincula el contexto una vez por solicitud entrante, luego llama a otros servicios como si la red fuera simple.

```typescript
import { createServer, type IncomingMessage } from "node:http";

interface StockLevel { sku: string; available: number }

function contextFrom(req: IncomingMessage): RequestContext {
  const headers: Record<string, string> = {};
  for (const name of PROPAGATED_HEADERS) {
    const value = req.headers[name];
    if (typeof value === "string") headers[name] = value;
  }
  return { headers, deadline: Date.now() + 2_000 };
}

const server = createServer((req, res) => {
  requestContext.run(contextFrom(req), async () => {
    const sku = new URL(req.url ?? "/", "http://localhost").searchParams.get("sku") ?? "";
    try {
      const stock = await callService<StockLevel>("inventory", `/stock/${encodeURIComponent(sku)}`);
      res.writeHead(200, { "Content-Type": "application/json" }).end(JSON.stringify({ sku, inStock: stock.available > 0 }));
    } catch (error) {
      // Business fallback the mesh cannot choose for us: show "availability unknown" instead of failing the page.
      const status = error instanceof ServiceUnavailableError ? error.status : 500;
      res.writeHead(200, { "Content-Type": "application/json" }).end(JSON.stringify({ sku, inStock: null, degraded: status }));
    }
  });
});

server.listen(8080);
```

Mientras tanto, el equipo de plataforma declara el resto. En términos de Istio, un `VirtualService` para `inventory` fija un tiempo de espera de 1,5 segundos y hasta dos reintentos ante fallos de conexión y respuestas `503`, y divide el tráfico 95 a 5 entre las versiones `v1` y `v2`. Un `DestinationRule` activa la detección de atípicos, y una política `PeerAuthentication` en modo `STRICT` exige TLS mutuo para el espacio de nombres. Linkerd expresa una intención parecida con sus propios recursos. Nada de esto toca el TypeScript.

## Cuándo usarlo

- Operas muchos servicios, en varios lenguajes, y necesitas seguridad, fiabilidad y telemetría consistentes entre ellos.
- Seguridad exige tráfico entre servicios cifrado y con autenticación mutua, y gestionar certificados por servicio no es realista.
- Necesitas un control fino del tráfico (canarios, enrutamiento por encabezados, espejeo) entre muchos servicios sin cambios de código.
- Existe, o está planificado, un equipo de plataforma con las habilidades y el tiempo para operar la malla como un producto para otros equipos.
- Ya operas sobre un orquestador de contenedores como Kubernetes, que la mayoría de las mallas suponen.

## Cuándo no usarlo

- Tienes un puñado de servicios en un lenguaje; una biblioteca compartida bien mantenida o un [Chasis de microservicios](../chasis-de-microservicios/) da la mayor parte del beneficio a una fracción del coste.
- Los presupuestos de latencia son tan apretados que dos saltos extra por proxy en cada llamada importan, como en algunos sistemas de trading o de tiempo real.
- Nadie puede hacerse cargo de la malla. Las actualizaciones, la salud de la autoridad certificadora y la depuración de la configuración de los proxies son trabajo continuo, y una malla sin dueño se vuelve la caída.
- Tu necesidad principal es gestionar el tráfico de los clientes externos hacia el sistema; ese es el trabajo de una [Pasarela de API](../pasarela-de-api/).
- Esperas que la malla arregle un [Monolito distribuido](../monolito-distribuido/); hace más observables las llamadas conversadoras y fuertemente acopladas, no menos acopladas.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| TLS mutuo e identidad de carga de trabajo uniformes sin cambios en las aplicaciones | Latencia y uso de recursos agregados por los proxies en cada salto |
| Métricas, registros y spans de trazas consistentes para cada llamada | Un sistema distribuido complejo que instalar, actualizar y depurar |
| Cambios de política (tiempos de espera, enrutamiento, autorización) sin volver a desplegar servicios | Los fallos pueden ser más difíciles de diagnosticar: ¿fue la app, el proxy o la configuración? |
| Agnóstica del lenguaje: funciona igual para cada entorno de ejecución | Los reintentos genéricos pueden estar mal para las llamadas no idempotentes o con plazos |
| Habilita canarios, espejeo e inyección de fallos a nivel de plataforma | Los equipos pueden perder el entendimiento de cómo se comportan sus propias llamadas de red |

La tensión central está entre la uniformidad y el contexto. La malla aplica las mismas reglas a cada llamada, de forma barata y fiable, porque no sabe nada sobre lo que significan las llamadas. Esa es exactamente la razón por la que no puede decidir si un `POST /payments` es seguro de reintentar, cuál es una alternativa aceptable o cuánto queda del plazo de la persona usuaria. Usa la malla para el mecanismo (cifrado, identidad, reintentos a nivel de conexión, enrutamiento, telemetría) y conserva el significado (idempotencia, plazos, alternativas) en la aplicación. Los equipos que empujan todo a la malla obtienen tormentas de reintentos con mejores paneles.

## Notas de implementación

- **Propaga los encabezados de trazas.** Los proxies emiten spans, pero solo la aplicación puede vincular una solicitud entrante con sus llamadas salientes. Sin propagación, el [Rastreo distribuido](../rastreo-distribuido/) muestra fragmentos desconectados.
- **Reintenta con cuidado, una sola vez.** Si tanto la aplicación como la malla reintentan, los intentos se multiplican en cada capa. Elige un solo dueño por camino de llamada, reintenta solo las operaciones idempotentes y usa presupuestos de reintentos.
- **Mantén los plazos en la app.** Un tiempo de espera de la malla es por salto; el plazo de la persona usuaria abarca varios saltos. Consulta [Propagación de plazos](../propagación-de-plazos/).
- **Implántala gradualmente.** Empieza con TLS mutuo permisivo y solo observabilidad, luego impón el modo estricto espacio de nombres por espacio de nombres.
- **Cuida el orden de arranque y apagado.** Una aplicación que empieza a hacer llamadas antes de que su sidecar esté listo, o un sidecar que sale antes de que la aplicación termine de drenar, causa fallos espurios. Las versiones recientes de Kubernetes admiten contenedores sidecar nativos que arrancan antes y se detienen después del contenedor principal.
- **Considera los modos sin sidecar.** El modo ambient de Istio y otros diseños por nodo reducen la sobrecarga por pod, con distintas disyuntivas de aislamiento.
- **Presupuesta los recursos.** El CPU y la memoria de los proxies se suman entre cientos de pods; mide y fija límites.
- **Prueba con inyección de fallos.** Usa la inyección de retrasos y abortos de la malla para verificar que las alternativas de la aplicación de verdad funcionan.

## Usos conocidos

- Istio, construido sobre el proxy Envoy, con planos de datos con sidecar y ambient (sin sidecar).
- Linkerd, creado por Buoyant, con su propio proxy ligero en Rust; el proyecto que popularizó el término «service mesh».
- Consul service mesh de HashiCorp, utilizable en Kubernetes y en máquinas virtuales.
- Cilium service mesh, que usa eBPF en el kernel más un Envoy por nodo para las funcionalidades de capa 7.
- Ofertas gestionadas como el complemento de malla de servicios basado en Istio para Azure Kubernetes Service y Google Cloud Service Mesh.

## Patrones relacionados

- [Sidecar](../sidecar/): el mecanismo de despliegue que usan la mayoría de las mallas; una malla es una flota de sidecars más un plano de control.
- [Embajador](../embajador/): un proxy fuera del proceso para las llamadas salientes de un servicio; una malla lo generaliza a cada servicio con gestión central.
- [Pasarela de API](../pasarela-de-api/): gestiona el tráfico norte-sur de los clientes externos; la malla gestiona el tráfico este-oeste entre servicios. Muchos sistemas ejecutan ambos.
- [Chasis de microservicios](../chasis-de-microservicios/): la alternativa dentro del proceso, que pone los mismos asuntos en una biblioteca compartida por lenguaje.
- [Descubrimiento del lado del servidor](../descubrimiento-del-lado-del-servidor/): el proxy de la malla funciona como el enrutador que resuelve los nombres lógicos a extremos.
- [Interruptor automático](../interruptor-automático/): las mallas lo aproximan con la detección de atípicos y los límites de conexiones; los interruptores a nivel de aplicación todavía son dueños de las alternativas.
- [Rastreo distribuido](../rastreo-distribuido/): la malla emite spans, la aplicación propaga el contexto.
- [Lanzamiento canario](../lanzamiento-canario/): el enrutamiento ponderado en la malla es una forma común de ejecutar uno.

## Referencias y lecturas adicionales

- William Morgan, «What's a service mesh? And why do I need one?», blog de Buoyant, 2017. El artículo que definió el término para la mayoría de las personas practicantes.
- Buoyant, «What is a service mesh?». <https://buoyant.io/what-is-a-service-mesh>
- Documentación de Linkerd, «What is a service mesh?». <https://linkerd.io/what-is-a-service-mesh/>
- Documentación de Istio, «The Istio service mesh». <https://istio.io/latest/about/service-mesh/>
- Documentación de Envoy, «What is Envoy». <https://www.envoyproxy.io/docs/envoy/latest/intro/what_is_envoy>
- Chris Richardson, «Pattern: Service mesh», microservices.io. <https://microservices.io/patterns/deployment/service-mesh.html>
- Sam Newman, *Building Microservices*, 2.ª edición, O'Reilly, 2021. Analiza las mallas de servicios y cuándo vale la pena adoptarlas.
- SPIFFE, Secure Production Identity Framework for Everyone. <https://spiffe.io/>
- Wikipedia, «Service mesh». <https://en.wikipedia.org/wiki/Service_mesh>
