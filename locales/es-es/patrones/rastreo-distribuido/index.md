---
title: Rastreo distribuido
slug: rastreo-distribuido
category: devops
kind: pattern
summary: Sigue cada petición a través de las fronteras entre servicios como un árbol de spans cronometrados que comparten un trace ID, para que puedas ver en qué se fue el tiempo y dónde falló.
aliases:
  - Rastreo de peticiones
  - Rastreo de extremo a extremo
  - Distributed Tracing
  - Request tracing
  - End-to-end tracing
tags:
  - observability
  - microservices
  - latency
  - opentelemetry
related:
  - identificador-de-correlación
  - agregación-de-registros
  - registro-estructurado
  - métricas-de-aplicación
  - seguimiento-de-excepciones
  - arquitectura-de-microservicios
  - propagación-de-plazos
  - sidecar
---
# Rastreo distribuido

## Resumen

El rastreo distribuido registra el camino de una sola petición a través de cada servicio, cola y base de datos que toca. Cada unidad de trabajo se convierte en un span con una hora de inicio, una duración, atributos y un puntero a su padre; todos los spans de una petición comparten un trace ID que viaja con la petición en los encabezados. Una vez ensamblados, los spans forman una línea de tiempo que muestra exactamente qué salto fue lento o falló, algo que no pueden mostrarte los logs ni las métricas de ningún servicio por sí solo.

## También conocido como

Rastreo de peticiones (Request tracing), rastreo de extremo a extremo (End-to-end tracing). En el lenguaje de patrones de microservicios aparece como «Distributed tracing»; los sistemas más antiguos le llamaban al ID propagado «request ID» o «transaction ID».

## Intención

Hacer observables el camino causal y los tiempos de cada petición a través de un sistema distribuido, para que puedas explicar la latencia y los errores que surgen de la interacción entre servicios y no de alguno en particular.

## Problema

Un cliente informa de que el checkout a veces tarda ocho segundos. Las métricas de la API de checkout muestran una latencia en el percentil 95 de 7,9 segundos, así que es real. Pero la API de checkout llama al servicio del carrito, que llama a precios, que llama a un servicio de promociones, y el checkout también llama a inventario y a pagos en secuencia. Cada uno de esos servicios tiene sus propios paneles, y cada uno parece sano: ningún servicio tiene un p95 por encima de 900 milisegundos.

La lentitud vive en la combinación. Quizá precios llama a promociones una vez por cada línea del carrito, así que los carritos con 40 artículos hacen 40 llamadas secuenciales. Quizá inventario reintenta tres veces un timeout de bloqueo antes de tener éxito. Las métricas por servicio diluyen estos efectos en los promedios, y buscar en los logs de siete servicios una petición lenta es lento y muy a ciegas, a menos que cada línea lleve un identificador compartido y una marca de tiempo en la que confíes.

Lo que necesitas es una imagen de una petición lenta: cada llamada que hizo, en orden, con duraciones, anidamiento y errores.

## Contexto y fuerzas

- **La latencia es composicional.** El tiempo de extremo a extremo de una petición es la suma (o el máximo, en el trabajo en paralelo) de sus saltos, más el tiempo en cola entre ellos.
- **Ningún servicio ve el camino completo.** Cada equipo instrumenta su propio servicio; la forma general solo aparece cuando se unen las piezas.
- **El contexto debe cruzar las fronteras entre procesos.** HTTP, gRPC y las colas de mensajes necesitan llevar la identidad del trace, incluso a través de servicios que no son tuyos.
- **El overhead debe seguir siendo bajo.** La instrumentación en el camino caliente no puede añadir una latencia significativa, y guardar cada span de cada petición es caro.
- **La instrumentación debe ser barata de adoptar.** Si el rastreo requiere editar a mano cada sitio de llamada, la cobertura será irregular y los traces tendrán huecos.
- **Los datos son de alta dimensión.** Las preguntas útiles («lento solo para el tenant 42, solo en el clúster de la UE») necesitan atributos ricos en los spans.

## Solución

Asigna a cada petición entrante un **trace ID** globalmente único. Representa cada operación dentro de ella como un **span**: un registro con nombre y tiempo, con su propio span ID, el trace ID, el ID del span padre, un tipo (servidor, cliente, productor, consumidor, interno), un estado y atributos de clave y valor. Propaga el trace ID y el ID del span actual a cada llamada hacia abajo, para que el servicio que la recibe cree sus spans como hijos. Cada proceso exporta los spans terminados de forma asíncrona a un colector, que los reenvía a un backend de rastreo que los ensambla en árboles y ofrece búsqueda y visualización.

Los participantes son:

- **Instrumentación**: bibliotecas que crean spans, ya sea automáticamente (servidores y clientes HTTP, drivers de bases de datos, clientes de colas) o de forma manual alrededor de las operaciones del negocio.
- **Contexto**: el «span actual» dentro del proceso, llevado de forma implícita a través del código asíncrono para que los spans nuevos encuentren a su padre.
- **Propagador**: serializa el contexto en los encabezados salientes y lo lee de los entrantes. El estándar W3C Trace Context define para esto el encabezado `traceparent`.
- **Muestreador**: decide qué traces registrar, ya sea al inicio del trace (muestreo en la cabeza) o después de que termina (muestreo en la cola).
- **Exportador y colector**: agrupan los spans en lotes y los mandan fuera del proceso, a menudo a un agente local o a un [Sidecar](../sidecar/).
- **Backend**: guarda, indexa y visualiza los traces, por lo general como un diagrama de cascada.

El rastreo se distingue de un [Identificador de correlación](../identificador-de-correlación/) en su naturaleza, no solo en su grado. Un ID de correlación te dice qué líneas de log y qué mensajes van juntos. Un trace añade causalidad (qué llamada causó cuál), tiempos (cuánto tardó cada una) y estructura (qué se ejecutó en paralelo), y lo hace en un formato estándar que las herramientas entienden.

## Estructura

```mermaid
sequenceDiagram
    participant Client
    participant Checkout as checkout-api
    participant Inventory as inventory
    participant Payments as payments
    participant Collector
    Client->>Checkout: POST /checkout
    Note over Checkout: span A (server)<br/>new trace T
    Checkout->>Inventory: reserve, traceparent T/B
    Note over Inventory: span C, parent B
    Inventory-->>Checkout: 200 OK
    Checkout->>Payments: charge, traceparent T/D
    Note over Payments: span E, parent D
    Payments-->>Checkout: 201 Created
    Checkout-->>Client: 200 OK
    Checkout-)Collector: spans A, B, D
    Inventory-)Collector: span C
    Payments-)Collector: span E
```

La API de checkout empieza el trace T con el span de servidor A. Para cada llamada saliente abre un span de cliente (B, después D) y envía el trace ID y el ID de ese span en el encabezado `traceparent`. Inventario y pagos leen el encabezado y abren sus spans de servidor (C y E) como hijos. Cada proceso exporta sus propios spans de forma independiente y asíncrona; el backend los une por trace ID y por ID del padre en el árbol A → {B → C, D → E}. Dibujado como cascada, un C lento bajo un A rápido saltaría a la vista de inmediato.

## Ejemplo

En la práctica no deberías escribir un tracer tú mismo. OpenTelemetry ofrece una API neutral respecto al proveedor, instrumentación automática para las bibliotecas comunes y exportadores para cada backend importante. El código de abajo usa el paquete `@opentelemetry/api` en un servicio de checkout. Supone que el SDK de OpenTelemetry para Node.js se arrancó al iniciar el proceso con un propagador W3C Trace Context y un exportador OTLP; esa configuración es configuración, no código de la aplicación.

```typescript
import {
  context,
  propagation,
  trace,
  SpanKind,
  SpanStatusCode,
  type Attributes,
  type Span,
  type SpanOptions,
} from "@opentelemetry/api";

const tracer = trace.getTracer("checkout-service", "1.8.0");

interface OrderLine { sku: string; quantity: number }
interface Order { id: string; customerId: string; lines: OrderLine[]; totalCents: number; currency: string }
interface Receipt { orderId: string; reservationId: string; chargeId: string }

function recordFailure(span: Span, error: unknown): void {
  if (error instanceof Error) span.recordException(error);
  span.setStatus({ code: SpanStatusCode.ERROR, message: error instanceof Error ? error.message : String(error) });
}

// Run work inside a child of the current span, ending it on every path.
async function inSpan<T>(name: string, options: SpanOptions, work: (span: Span) => Promise<T>): Promise<T> {
  return tracer.startActiveSpan(name, options, async (span) => {
    try {
      return await work(span);
    } catch (error) {
      recordFailure(span, error);
      throw error;
    } finally {
      span.end();
    }
  });
}

// Outbound HTTP with the trace context injected into the headers.
async function tracedPost<T>(service: string, url: string, body: unknown): Promise<T> {
  const attributes: Attributes = { "peer.service": service, "http.request.method": "POST", "url.full": url };
  return inSpan(`POST ${service}`, { kind: SpanKind.CLIENT, attributes }, async (span) => {
    const headers: Record<string, string> = { "content-type": "application/json" };
    propagation.inject(context.active(), headers); // adds traceparent (and tracestate if present)
    const response = await fetch(url, { method: "POST", headers, body: JSON.stringify(body) });
    span.setAttribute("http.response.status_code", response.status);
    if (!response.ok) throw new Error(`${service} responded ${response.status}`);
    return (await response.json()) as T;
  });
}

async function reserveStock(order: Order): Promise<{ id: string }> {
  return tracedPost("inventory", "https://inventory.internal/reservations", {
    orderId: order.id,
    lines: order.lines,
  });
}

async function chargePayment(order: Order): Promise<{ id: string }> {
  return tracedPost("payments", "https://payments.internal/charges", {
    orderId: order.id,
    amountCents: order.totalCents,
    currency: order.currency,
  });
}

// Server entry point: continue the caller's trace, or start a new one.
export async function handleCheckout(incomingHeaders: Record<string, string>, order: Order): Promise<Receipt> {
  const parentContext = propagation.extract(context.active(), incomingHeaders);
  const options: SpanOptions = {
    kind: SpanKind.SERVER,
    attributes: { "http.request.method": "POST", "http.route": "/checkout", "order.id": order.id },
  };

  return tracer.startActiveSpan("POST /checkout", options, parentContext, async (span) => {
    try {
      span.setAttribute("order.line_count", order.lines.length);
      const reservation = await reserveStock(order);
      const charge = await inSpan("charge-with-fraud-check", { kind: SpanKind.INTERNAL }, async (inner) => {
        inner.setAttribute("customer.id", order.customerId);
        return chargePayment(order);
      });
      return { orderId: order.id, reservationId: reservation.id, chargeId: charge.id };
    } catch (error) {
      recordFailure(span, error);
      throw error;
    } finally {
      span.end();
    }
  });
}
```

Cuando un cliente llama a `handleCheckout` con un encabezado como `traceparent: 00-4bf92f3577b34da6a3ce929d0e0e4736-00f067aa0ba902b7-01`, el span de servidor se une al trace `4bf92f35...` como hijo del span `00f067aa...`. Las dos peticiones salientes llevan valores nuevos de `traceparent` con el mismo trace ID y sus propios IDs de span de cliente, así que los servicios de inventario y de pagos, instrumentados de la misma forma, cuelgan su trabajo debajo de ellos. El `01` final es el indicador de muestreo, que les dice a los servicios de abajo que este trace se está registrando, así que también deberían registrar sus spans.

Fíjate en tres decisiones. Cada span termina en un bloque `finally`, porque un span sin terminar nunca se exporta. Los errores se registran en el span donde ocurrieron y se vuelven a lanzar, así que la cascada muestra tanto el salto que falla como la propagación del fallo. Y los atributos siguen las convenciones semánticas de OpenTelemetry (`http.request.method`, `http.response.status_code`), para que los backends puedan construir vistas genéricas sin conocer tu servicio.

## Cuándo usarlo

- Las peticiones cruzan de forma rutinaria tres o más servicios, colas o almacenes de datos, y es difícil atribuir la latencia o los errores.
- Operas una [Arquitectura de microservicios](../arquitectura-de-microservicios/) donde distintos equipos son dueños de distintos saltos del mismo recorrido de la persona usuaria.
- Necesitas encontrar problemas de abanico (N+1 llamadas remotas), trabajo serializado que podría ir en paralelo o reintentos escondidos dentro de las dependencias.
- Quieres medir el camino crítico de una operación de cara a las personas usuarias, no solo los promedios por servicio.
- Quieres que los logs y las métricas enlacen de vuelta a peticiones de ejemplo concretas.

## Cuándo no usarlo

- Para un solo proceso o un monolito con una sola base de datos, donde un profiler y un buen [Registro estructurado](../registro-estructurado/) responden las mismas preguntas con menos maquinaria.
- Como reemplazo de las [Métricas de aplicación](../métricas-de-aplicación/). Los traces muestreados son malos para contar; usa métricas para las tasas, las proporciones y las alertas.
- Como registro de auditoría. El muestreo descarta traces por diseño, así que nunca dependas de los traces para datos de cumplimiento o de facturación; usa una [Pista de auditoría](../pista-de-auditoría/).
- Cuando no puedes propagar el contexto a través de saltos clave (un sistema de terceros que quita los encabezados, una transferencia de archivos por lotes). Espera traces fragmentados y decide si un valor parcial es suficiente.
- Para caminos de altísimo throughput y baja latencia donde incluso crear spans es demasiado caro, a menos que muestrees de forma agresiva en la cabeza.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Muestra en qué se gasta el tiempo entre servicios para una petición | Requiere propagar el contexto por cada salto, incluidos el código asíncrono y las colas |
| Revela la causalidad, el paralelismo, los reintentos y el abanico | La instrumentación, los colectores y el almacenamiento añaden coste |
| Señala el salto que falla en una cascada | El muestreo significa que una petición específica quizá no se registró |
| Los formatos estándar (W3C Trace Context, OTLP) evitan la dependencia de un proveedor | Los atributos de alta cardinalidad pueden filtrar datos personales si no se controlan |
| Los atributos ricos permiten preguntas ad hoc y de alta dimensión | Aparecen huecos donde sea que haya un componente sin instrumentar en el camino |

La tensión central está entre la completitud y el coste. Registrar cada span de cada petición da respuestas perfectas y una factura enorme; el muestreo en la cabeza con una tasa baja es barato pero a menudo se pierde justo la petición rara, lenta o fallida que te importa. El muestreo en la cola, donde un colector guarda en búfer traces completos y conserva los lentos, los que tienen errores o los que son interesantes por otra razón, resuelve buena parte de esto, a costa de operar una infraestructura de colectores con estado. Combina los traces con métricas para contar y alertar, y con logs que lleven el trace ID para el detalle, para que cada señal haga aquello en lo que es buena.

## Notas de implementación

- **Usa primero la instrumentación automática.** Las bibliotecas de HTTP, gRPC, bases de datos y mensajería producen la mayoría de los spans útiles sin cambios de código. Añade spans manuales para las operaciones del negocio que importan.
- **Propaga a través de la mensajería.** Pon `traceparent` en los encabezados o propiedades de los mensajes, y decide si el span del consumidor es hijo del productor (un solo trace) o está enlazado a él (un trace aparte con un span link). Los consumidores por lotes de larga vida suelen preferir los enlaces.
- **Lleva el contexto por el código asíncrono.** En Node.js, OpenTelemetry usa `AsyncLocalStorage` para que el span activo sobreviva a `await`. El código que programa trabajo mediante callbacks que no son tuyos puede necesitar `context.bind` o `context.with` explícitos.
- **Pon el trace ID en cada línea de log.** Eso convierte la [Agregación de registros](../agregación-de-registros/) en una forma de profundizar desde un trace, y viceversa.
- **Cuida la cardinalidad y la privacidad.** Los atributos como los IDs de usuario están bien en los spans (son por petición) pero no deben convertirse en etiquetas de métricas. Nunca pongas secretos, tokens ni números de tarjeta completos en los atributos.
- **Respeta el indicador de muestreo.** Los servicios de abajo deberían respetar la decisión de arriba para que los traces queden completos y no llenos de huecos.
- **Propaga los plazos junto con los traces.** Muchos sistemas llevan el presupuesto de tiempo restante en el mismo contexto; consulta [Propagación de plazos](../propagación-de-plazos/).
- **Prueba la propagación.** Una prueba de integración que asegure que el servicio de abajo recibió un `traceparent` con el trace ID esperado detecta la rotura más común.

## Usos conocidos

- Dapper de Google, descrito en un informe técnico de 2010, rastreaba peticiones a través de los servicios de producción de Google con poco overhead e inspiró a la mayoría de los sistemas posteriores.
- Zipkin, publicado como código abierto por Twitter, y Jaeger, creado en Uber y hoy un proyecto de la Cloud Native Computing Foundation (CNCF), son backends de rastreo de código abierto muy usados.
- OpenTelemetry, un proyecto de la CNCF formado a partir de la fusión de OpenTracing y OpenCensus, es el estándar común para las APIs y los SDKs de rastreo y para el protocolo OTLP.
- El sistema Canopy de Meta, descrito en SOSP 2017, recopila traces de rendimiento de extremo a extremo a través de la pila de Facebook.
- AWS X-Ray, Azure Monitor Application Insights y Google Cloud Trace ofrecen backends de rastreo gestionados.

## Patrones relacionados

- [Identificador de correlación](../identificador-de-correlación/): el ancestro más simple; un ID compartido sin tiempos ni estructura causal.
- [Agregación de registros](../agregación-de-registros/): centraliza los logs; con trace IDs en cada línea, puedes saltar entre un trace y sus logs.
- [Registro estructurado](../registro-estructurado/): hace del trace ID un campo consultable en lugar de texto dentro de un mensaje.
- [Métricas de aplicación](../métricas-de-aplicación/): cuentan y agregan; los traces explican los valores atípicos individuales que revelan las métricas.
- [Seguimiento de excepciones](../seguimiento-de-excepciones/): agrupa los errores; enlazar cada uno a un trace muestra la petición que lo produjo.
- [Arquitectura de microservicios](../arquitectura-de-microservicios/): el contexto donde el rastreo pasa a ser esencial.
- [Propagación de plazos](../propagación-de-plazos/): viaja en el mismo contexto de petición a través de los saltos.
- [Sidecar](../sidecar/): a menudo aloja el agente colector o el proxy que emite spans a nivel de red.

## Referencias y lecturas adicionales

- Benjamin H. Sigelman, Luiz André Barroso, Mike Burrows, Pat Stephenson, Manoj Plakal, Donald Beaver, Saul Jaspan y Chandan Shanbhag, «Dapper, a Large-Scale Distributed Systems Tracing Infrastructure», informe técnico de Google dapper-2010-1, 2010. <https://research.google/pubs/dapper-a-large-scale-distributed-systems-tracing-infrastructure/>
- W3C, «Trace Context», recomendación del W3C. <https://www.w3.org/TR/trace-context/>
- OpenTelemetry, «Traces». <https://opentelemetry.io/docs/concepts/signals/traces/>
- OpenTelemetry, «Context propagation». <https://opentelemetry.io/docs/concepts/context-propagation/>
- OpenTelemetry, «Sampling». <https://opentelemetry.io/docs/concepts/sampling/>
- Chris Richardson, «Pattern: Distributed tracing», microservices.io. <https://microservices.io/patterns/observability/distributed-tracing.html>
- Chris Richardson, *Microservices Patterns*, Manning, 2018, capítulo 11, «Developing production-ready services». <https://www.manning.com/books/microservices-patterns>
- Jonathan Kaldor et al., «Canopy: An End-to-End Performance Tracing and Analysis System», SOSP 2017. <https://research.facebook.com/publications/canopy-an-end-to-end-performance-tracing-and-analysis-system/>
- Charity Majors, Liz Fong-Jones y George Miranda, *Observability Engineering*, O'Reilly, 2022.
- Cindy Sridharan, *Distributed Systems Observability*, O'Reilly, 2018.
- Wikipedia, «Tracing (software)». <https://en.wikipedia.org/wiki/Tracing_(software)>
