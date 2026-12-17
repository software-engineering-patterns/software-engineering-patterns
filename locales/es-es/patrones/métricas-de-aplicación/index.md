---
title: Métricas de aplicación
slug: métricas-de-aplicación
category: devops
kind: pattern
summary: Instrumenta los servicios para registrar mediciones numéricas como recuentos de peticiones, distribuciones de latencia y resultados del negocio, y agrégalas como series temporales para paneles y alertas.
aliases:
  - Métricas de servicio
  - Instrumentación
  - Application Metrics
  - Service metrics
  - Instrumentation
tags:
  - observability
  - monitoring
  - prometheus
  - alerting
related:
  - señales-doradas
  - objetivo-de-nivel-de-servicio
  - presupuesto-de-errores
  - trazado-distribuido
  - agregación-de-registros
  - registro-estructurado
  - monitorización-de-extremos-de-salud
  - monitorización-sintética
---
# Métricas de aplicación

## Resumen

Las métricas de aplicación son mediciones numéricas que un servicio registra sobre su propio comportamiento, como cuántas peticiones gestionó, cuánto tardaron, cuántas fallaron y cuántos pedidos registró, agregadas en memoria y exportadas como [series de tiempo](https://en.wikipedia.org/wiki/Time_series_database). Como una métrica resume miles de eventos en unos cuantos números por intervalo, es barata de guardar, rápida de consultar e ideal para paneles y alertas. Las métricas te dicen que algo cambió y cuánto; después los logs y los traces te dicen por qué.

## También conocido como

Métricas de servicio (Service metrics), instrumentación (Instrumentation) o métricas de telemetría. Los catálogos de patrones de microservicios lo listan como Application metrics.

## Intención

Darles a quienes operan y a quienes desarrollan una vista cuantitativa, continua y de bajo coste de la salud y del comportamiento de negocio de cada servicio, adecuada para el análisis de tendencias, la planificación de capacidad y las alertas.

## Problema

Un servicio de pagos gestiona 1500 peticiones por segundo en 12 instancias. El equipo se entera de los problemas por los clientes: el martes pasado, un cambio de proveedor hizo que los rechazos de tarjetas subieran del 4 % al 19 % durante tres horas antes de que alguien lo notara. El servicio registró cada rechazo, pero nadie se queda mirando un flujo de logs, y calcular una proporción de rechazos a partir de los logs significa recorrer millones de líneas.

Cuando alguien sí investigó, no pudo responder rápido preguntas básicas. ¿La latencia estaba peor que la semana pasada? ¿Qué ruta estaba lenta? ¿Todas las instancias estaban afectadas o solo una? ¿El pool de hilos estaba saturado? Cada pregunta significaba una consulta de logs lenta y cara, y algunas (como la saturación del pool) ni siquiera se registraban.

Lo que le faltaba al equipo era un conjunto de números mantenidos de forma continua, lo bastante baratos para conservarlos para cada instancia en cada momento, que una regla de alerta pudiera vigilar.

## Contexto y fuerzas

- **Volumen.** Registrar cada evento con detalle es caro; resumirlos dentro del proceso es barato.
- **Las preguntas son sobre todo de tasas y distribuciones.** «Peticiones por segundo», «proporción de errores» y «latencia en el percentil 99» guían la mayoría de las decisiones operativas.
- **Las alertas necesitan consultas rápidas y fiables.** Una regla de alerta evaluada cada 30 segundos no puede recorrer logs en bruto.
- **Los promedios mienten.** La latencia media esconde la cola lenta que las personas usuarias de verdad sienten; necesitas distribuciones.
- **Las dimensiones ayudan hasta que explotan.** Desglosar las métricas por ruta, estado y región es valioso; desglosarlas por ID de usuario crea millones de series y puede tumbar el sistema de monitorización.
- **Las instancias van y vienen.** Las métricas deben agregarse entre instancias y sobrevivir de forma ordenada a los reinicios.

## Solución

Instrumenta la aplicación para mantener en memoria un conjunto pequeño de objetos de métricas y exponer o empujar periódicamente sus valores actuales a un backend de métricas, que los guarda como series temporales y admite consultas, paneles y reglas de alerta.

Usa los tipos de métricas estándar:

- **Counter** (contador): un valor que solo aumenta, como las peticiones gestionadas o los pagos rechazados. El backend deriva tasas a partir de él. Los contadores se reinician al reiniciar el proceso, y las funciones de tasa lo toman en cuenta.
- **Gauge** (medidor): un valor que sube y baja, como las peticiones en curso, la profundidad de una cola o las conexiones del pool en uso.
- **Histogram** (histograma): recuentos de observaciones en cubos configurables, más su suma y su recuento, como las duraciones de las peticiones. Los histogramas se pueden agregar entre instancias y usar para estimar [percentiles](https://en.wikipedia.org/wiki/Percentile).
- **Summary** (resumen): cuantiles calculados en el cliente. Más baratos de consultar, pero los cuantiles de distintas instancias no se pueden combinar con sentido, así que prefiere los histogramas para los servicios que escalan horizontalmente.

Cada métrica tiene un nombre y un conjunto de **etiquetas** (también llamadas atributos o dimensiones) con conjuntos de valores acotados, como `route`, `method`, `status_code` u `outcome`. Cada combinación única de valores de etiquetas es una serie temporal aparte, así que el número de combinaciones posibles, la cardinalidad, es el principal factor de coste.

Instrumenta en tres niveles:

1. **Nivel de petición**: tasa, errores y duración de cada endpoint y de cada dependencia saliente (el método RED).
2. **Nivel de recurso**: utilización, saturación y errores de los pools, las colas y los runtimes (el método USE), más las métricas del runtime como las pausas de recolección de basura y el retraso del event loop.
3. **Nivel de negocio**: pagos capturados, rechazos por razón, pedidos realizados, registros. Estos a menudo detectan problemas que las métricas técnicas no ven.

Los participantes son el **código instrumentado**, la **biblioteca de métricas** (dueña del registro en memoria y de los tipos de métricas), el **mecanismo de exposición o exportación** (un endpoint de pull que el backend raspa, o un push a un colector), el **backend de series temporales** y los **paneles y reglas de alerta** que lo consumen.

## Estructura

```mermaid
flowchart LR
    subgraph Instance1[payment-service instance]
        C1[Handlers and clients] -->|inc, observe, set| REG1[Metrics registry]
        REG1 --> EP1["/metrics endpoint"]
    end
    subgraph Instance2[payment-service instance]
        C2[Handlers and clients] -->|inc, observe, set| REG2[Metrics registry]
        REG2 --> EP2["/metrics endpoint"]
    end
    TSDB[(Time-series backend)] -->|scrape every 15 s| EP1
    TSDB -->|scrape every 15 s| EP2
    TSDB --> DASH[Dashboards]
    TSDB --> ALERT[Alert rules]
    ALERT --> PAGE[On-call notification]
```

El código de la aplicación actualiza objetos de métricas en un registro local, lo que cuesta unos cuantos nanosegundos por actualización y nunca se bloquea en la red. En el modelo de pull que se muestra aquí, el backend descubre las instancias y raspa el endpoint de cada una en un intervalo fijo, guardando una muestra por serie en cada raspado. Las consultas agregan entre instancias, y las reglas de alerta evalúan esas consultas de forma continua. En el modelo de push, la aplicación o un colector local envía en su lugar los mismos datos al backend; OpenTelemetry admite ambos.

## Ejemplo

Este servicio de pagos en Node.js usa `prom-client`, el cliente de Prometheus para Node.js de uso extendido. Registra métricas RED para las peticiones HTTP, un medidor de peticiones en curso para la saturación y métricas de negocio para los resultados de los pagos, y protege al backend de las explosiones de cardinalidad usando plantillas de rutas y un conjunto fijo de razones de rechazo.

```typescript
import { createServer, type IncomingMessage } from "node:http";
import { Counter, Gauge, Histogram, Registry, collectDefaultMetrics } from "prom-client";

const registry = new Registry();
registry.setDefaultLabels({ service: "payment-service" });
collectDefaultMetrics({ register: registry }); // process CPU, memory, event-loop lag, GC

const httpDuration = new Histogram({
  name: "http_server_request_duration_seconds",
  help: "Duration of HTTP requests handled by this service.",
  labelNames: ["method", "route", "status_code"] as const,
  buckets: [0.005, 0.01, 0.025, 0.05, 0.1, 0.25, 0.5, 1, 2.5, 5],
  registers: [registry],
});

const inFlight = new Gauge({
  name: "http_server_requests_in_flight",
  help: "HTTP requests currently being handled.",
  registers: [registry],
});

const paymentsTotal = new Counter({
  name: "payments_total",
  help: "Payment attempts by outcome and provider.",
  labelNames: ["outcome", "provider"] as const,
  registers: [registry],
});

const declinesTotal = new Counter({
  name: "payment_declines_total",
  help: "Declined payments by normalized reason.",
  labelNames: ["reason", "provider"] as const,
  registers: [registry],
});

const capturedAmount = new Counter({
  name: "payment_captured_amount_cents_total",
  help: "Sum of captured payment amounts in minor currency units.",
  labelNames: ["currency"] as const,
  registers: [registry],
});

interface PaymentInput { orderId: string; amountCents: number; currency: string; cardToken: string }
type PaymentResult =
  | { kind: "captured"; paymentId: string; provider: string }
  | { kind: "declined"; declineCode: string; provider: string };

declare function capturePayment(input: PaymentInput): Promise<PaymentResult>;
declare function readJson(request: IncomingMessage): Promise<PaymentInput>;

// Bounded label values: unknown provider codes collapse into "other".
const KNOWN_DECLINE_REASONS = new Set(["insufficient_funds", "expired_card", "do_not_honor", "fraud_suspected"]);

async function handlePayment(input: PaymentInput): Promise<{ status: number; body: unknown }> {
  const result = await capturePayment(input);
  if (result.kind === "captured") {
    paymentsTotal.inc({ outcome: "captured", provider: result.provider });
    capturedAmount.inc({ currency: input.currency }, input.amountCents);
    return { status: 201, body: { paymentId: result.paymentId } };
  }
  const reason = KNOWN_DECLINE_REASONS.has(result.declineCode) ? result.declineCode : "other";
  paymentsTotal.inc({ outcome: "declined", provider: result.provider });
  declinesTotal.inc({ reason, provider: result.provider });
  return { status: 402, body: { declined: true, reason } };
}

const server = createServer(async (request, response) => {
  if (request.method === "GET" && request.url === "/metrics") {
    response.writeHead(200, { "content-type": registry.contentType });
    response.end(await registry.metrics());
    return;
  }

  // Label with the route template and a bounded method, never the raw URL.
  const method = request.method === "GET" || request.method === "POST" ? request.method : "OTHER";
  const route = method === "POST" && request.url === "/payments" ? "/payments" : "unmatched";
  const stopTimer = httpDuration.startTimer({ method, route });
  inFlight.inc();
  let status = 500;

  try {
    if (route === "unmatched") {
      status = 404;
      response.writeHead(status).end();
      return;
    }
    const result = await handlePayment(await readJson(request));
    status = result.status;
    response.writeHead(status, { "content-type": "application/json" }).end(JSON.stringify(result.body));
  } catch {
    paymentsTotal.inc({ outcome: "error", provider: "unknown" });
    status = 500;
    response.writeHead(status).end();
  } finally {
    inFlight.dec();
    stopTimer({ status_code: String(status) });
  }
});

server.listen(8080);
```

Con estas métricas raspadas en Prometheus, las preguntas del Problema se convierten en consultas cortas de PromQL que pueden alimentar paneles y alertas:

```text
# 99th-percentile latency per route over 5 minutes, across all instances
histogram_quantile(0.99, sum by (le, route) (rate(http_server_request_duration_seconds_bucket[5m])))

# Decline ratio, the number that went from 4% to 19% unnoticed
sum(rate(payments_total{outcome="declined"}[5m])) / sum(rate(payments_total[5m]))

# Saturation: in-flight requests per instance
max by (instance) (http_server_requests_in_flight)
```

Una alerta cuando la proporción de rechazos supere, digamos, el doble de su nivel semanal habitual durante diez minutos habría llamado a alguien a los pocos minutos del cambio de proveedor del martes pasado. Después, el desglose de `declinesTotal` por razón muestra de inmediato si el aumento es `do_not_honor` de un proveedor o `insufficient_funds` en todos.

## Cuándo usarlo

- Operas cualquier servicio en producción y necesitas saber si está sano sin esperar a que te lo digan las personas usuarias.
- Quieres alertas sobre tasas, proporciones y percentiles de latencia, incluidas alertas atadas a un [Objetivo de nivel de servicio](../objetivo-de-nivel-de-servicio/).
- Necesitas datos de planificación de capacidad y de tendencias a lo largo de semanas y meses, de forma barata.
- Quieres vigilar los resultados del negocio (pagos capturados, registros, rechazos) junto a la salud técnica.
- Operas muchas instancias y necesitas una vista de toda la flota que las agregue correctamente.

## Cuándo no usarlo

- Para investigar peticiones o personas usuarias individuales. Las métricas son agregados por diseño; usa el [Trazado distribuido](../trazado-distribuido/) y el [Registro estructurado](../registro-estructurado/) para el detalle por petición.
- Para dimensiones con valores no acotados como IDs de usuario, IDs de pedido, direcciones de correo o URLs en bruto. Pon eso en los spans y en los eventos de log.
- Para la contabilidad exacta. Los contadores se reinician al reiniciar, los raspados se pueden perder y las tasas son estimaciones; la facturación y la conciliación financiera necesitan un registro transaccional.
- Como sustituto de revisar el servicio desde fuera. Las métricas internas pueden verse perfectas mientras el DNS o un balanceador de carga están rotos; compleméntalas con la [Monitorización sintética](../monitorización-sintética/) y la [Monitorización de extremos de salud](../monitorización-de-extremos-de-salud/).

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Muy baratas por evento; el coste es por serie, no por petición | La agregación descarta el detalle de los eventos individuales |
| Las consultas rápidas hacen posibles alertas fiables y de baja latencia | Hay que gestionar la cardinalidad o el backend sufre |
| Retención larga para tendencias y planificación de capacidad | Los percentiles de los histogramas son estimaciones limitadas por la elección de cubos |
| Se agregan correctamente entre muchas instancias (contadores, histogramas) | Los modelos de pull necesitan descubrimiento de servicios; los de push necesitan colectores |
| La salud del negocio y la técnica en un solo panel | La instrumentación debe diseñarse por adelantado para responder preguntas futuras |

La tensión central está entre la dimensionalidad y el coste. Cada etiqueta que añades hace las métricas más útiles para rebanar y diagnosticar, y multiplica el número de series que el backend guarda y consulta. Una métrica con etiquetas para 20 rutas, 5 métodos y 40 códigos de estado en 50 instancias ya puede significar decenas de miles de series. Mantén acotados y significativos los valores de las etiquetas, lleva el contexto de alta cardinalidad a los traces y los logs, y usa exemplars (trace IDs adjuntos a las muestras de los histogramas) para tender un puente entre un pico agregado y una petición de ejemplo.

## Notas de implementación

- **Prefiere los histogramas sobre los resúmenes** cuando las instancias escalan horizontalmente, porque los cubos de los histogramas se pueden sumar entre instancias antes de calcular los cuantiles.
- **Elige los cubos alrededor de tus objetivos.** Si tu objetivo de latencia es de 300 milisegundos, asegúrate de que haya un límite de cubo cerca, o la estimación del percentil será burda justo donde importa.
- **Nombra las métricas de forma consistente.** Las convenciones de Prometheus usan unidades base (`_seconds`, `_bytes`) y un sufijo `_total` para los contadores. Las convenciones semánticas de OpenTelemetry definen nombres estándar como `http.server.request.duration`.
- **Inicializa las combinaciones de etiquetas sobre las que alertas.** Un contador que nunca se ha incrementado no produce ninguna serie, así que una alerta basada en una tasa no puede dispararse. Algunas bibliotecas te permiten crear las series de antemano con valores en cero.
- **Instrumenta también las dependencias.** Registra la duración y los errores de cada llamada saliente; una dependencia lenta aparece ahí antes de aparecer en la latencia de tus propios endpoints.
- **Usa los métodos RED y USE como listas de verificación**, y las [Señales doradas](../señales-doradas/) (latencia, tráfico, errores, saturación) como el conjunto central que todo servicio debería exponer.
- **Alerta sobre los síntomas, no sobre las causas.** Llama a alguien por las proporciones de error y la latencia de cara a las personas usuarias contra un [Presupuesto de errores](../presupuesto-de-errores/); usa las métricas de recursos para el diagnóstico y no para llamar a nadie.
- **Mantén el endpoint de métricas barato, y sin autenticación solo en las redes internas.** Revela detalles operativos, así que protégelo como cualquier interfaz interna.

## Usos conocidos

- Prometheus, desarrollado originalmente en SoundCloud y el segundo proyecto en unirse a la Cloud Native Computing Foundation después de Kubernetes, popularizó las métricas de aplicación basadas en pull y orientadas a etiquetas.
- StatsD, publicado por Etsy, y Graphite introdujeron a muchos equipos a los contadores y temporizadores basados en push.
- Dropwizard Metrics para Java y Micrometer (que usa Spring Boot) ofrecen registros de métricas con backends intercambiables.
- OpenTelemetry Metrics ofrece instrumentos neutrales respecto al proveedor (contadores, contadores de subida y bajada, histogramas, medidores) y el protocolo de exportación OTLP.
- Los backends gestionados incluyen Amazon CloudWatch, Azure Monitor Metrics, Google Cloud Monitoring, Datadog y Grafana Cloud.

## Patrones relacionados

- [Señales doradas](../señales-doradas/): decide qué métricas importan más; este patrón es cómo las produces.
- [Objetivo de nivel de servicio](../objetivo-de-nivel-de-servicio/): convierte las métricas en objetivos de fiabilidad explícitos.
- [Presupuesto de errores](../presupuesto-de-errores/): usa las métricas de los SLO para decidir entre entregar funcionalidades e invertir en fiabilidad.
- [Trazado distribuido](../trazado-distribuido/): explica los valores atípicos individuales que revelan las métricas; los exemplars enlazan ambos.
- [Agregación de registros](../agregación-de-registros/): guarda los eventos detallados que las métricas resumen.
- [Registro estructurado](../registro-estructurado/): el lugar correcto para los campos de alta cardinalidad que no deben convertirse en etiquetas de métricas.
- [Monitorización de extremos de salud](../monitorización-de-extremos-de-salud/): una verificación binaria de vitalidad o disponibilidad, complementaria a las mediciones continuas.
- [Monitorización sintética](../monitorización-sintética/): mide el servicio desde fuera, detectando fallos que las métricas internas no pueden ver.

## Referencias y lecturas adicionales

- Chris Richardson, «Pattern: Application metrics», microservices.io. <https://microservices.io/patterns/observability/application-metrics.html>
- Chris Richardson, *Microservices Patterns*, Manning, 2018, capítulo 11, «Developing production-ready services». <https://www.manning.com/books/microservices-patterns>
- Documentación de Prometheus, «Metric types». <https://prometheus.io/docs/concepts/metric_types/>
- Documentación de Prometheus, buenas prácticas de «Instrumentation». <https://prometheus.io/docs/practices/instrumentation/>
- Documentación de Prometheus, «Histograms and summaries». <https://prometheus.io/docs/practices/histograms/>
- Documentación de Prometheus, «Metric and label naming». <https://prometheus.io/docs/practices/naming/>
- OpenTelemetry, «Metrics». <https://opentelemetry.io/docs/concepts/signals/metrics/>
- Rob Ewaschuk, «Monitoring Distributed Systems», en Betsy Beyer, Chris Jones, Jennifer Petoff y Niall Richard Murphy (editores), *Site Reliability Engineering*, O'Reilly, 2016, capítulo 6. <https://sre.google/sre-book/monitoring-distributed-systems/>
- Tom Wilkie, «The RED Method: How to Instrument Your Services», blog de Grafana Labs, 2018. <https://grafana.com/blog/the-red-method-how-to-instrument-your-services/>
- Brendan Gregg, «The USE Method». <https://www.brendangregg.com/usemethod.html>
- Brian Brazil, *Prometheus: Up & Running*, O'Reilly, 2018.
- `prom-client`, cliente de Prometheus para Node.js. <https://github.com/siimon/prom-client>
