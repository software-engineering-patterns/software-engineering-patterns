---
title: Señales doradas
slug: señales-doradas
category: devops
kind: pattern
summary: Monitoriza cada servicio de cara a las personas usuarias mediante cuatro señales (latencia, tráfico, errores y saturación) para que los paneles y las alertas partan de lo que sienten las personas usuarias y no de las métricas que dé la casualidad que existan.
aliases:
  - Cuatro señales doradas
  - Golden Signals
  - Four Golden Signals
tags:
  - site-reliability-engineering
  - observability
  - monitoring
  - metrics
related:
  - métricas-de-aplicación
  - objetivo-de-nivel-de-servicio
  - presupuesto-de-errores
  - monitorización-sintética
  - trazado-distribuido
  - descarte-de-carga
  - manual-de-operaciones
  - monitorización-de-extremos-de-salud
---
# Señales doradas

## Resumen

Las señales doradas son cuatro mediciones que, juntas, describen la salud de casi cualquier sistema que atiende peticiones: **latencia** (cuánto tardan las peticiones), **tráfico** (cuánta demanda hay), **errores** (cuántas peticiones fallan) y **saturación** (lo lleno que está el servicio). El libro *Site Reliability Engineering* de Google las propuso como el conjunto mínimo que monitorizar en un sistema de cara a las personas usuarias. Si solo puedes medir cuatro cosas, mide estas, y construye primero los paneles y las alertas alrededor de ellas.

## También conocido como

Cuatro señales doradas (Four Golden Signals).

## Intención

Darle a cada servicio un conjunto pequeño, consistente y centrado en las personas usuarias de mediciones de salud, para que cualquiera pueda saber de un vistazo si un servicio está sano, y para que las alertas se disparen por síntomas que sienten las personas usuarias en lugar de por causas internas.

## Problema

Una empresa de logística opera cuarenta servicios. Cada equipo eligió sus propias métricas. El servicio de planificación de rutas exporta doscientas series temporales, incluidas las pausas de recolección de basura, los tamaños de los pools de hilos y las tasas de aciertos de caché, pero nada que diga cuánto tarda una petición de ruta. El servicio de seguimiento de envíos informa del tiempo de respuesta medio, que parecía correcto durante el incidente de la semana pasada porque unas cuantas verificaciones de salud rápidas diluyeron las peticiones lentas. El servicio de impresión de etiquetas cuenta los errores pero no el total de peticiones, así que nadie puede saber si cincuenta errores por hora son una crisis o ruido.

Cuando un incidente abarca varios servicios, la persona ingeniera de guardia abre cinco paneles construidos por cinco equipos con cinco vocabularios y trata de averiguar qué servicio es el origen y cuáles son víctimas. Las alertas son igual de irregulares: algunos servicios llaman a alguien por el uso de CPU, otros por nada en absoluto. La organización tiene muchas [Métricas de aplicación](../métricas-de-aplicación/); le falta un acuerdo sobre cuáles pocas importan.

## Contexto y fuerzas

- **Demasiadas métricas esconden las importantes.** La instrumentación es barata, la atención no. Un panel con cincuenta gráficos es un panel que nadie lee durante una caída.
- **Las personas usuarias notan síntomas, no causas.** Las páginas lentas, las peticiones fallidas y los timeouts son lo que les importa a las personas usuarias. Una CPU alta importa solo si causa alguno de esos.
- **Los promedios mienten.** La latencia media esconde las peticiones lentas que hacen que las personas usuarias se vayan; el 1 % más lento puede ser lo que más importa, como describen Dean y Barroso en «The Tail at Scale».
- **Los modos de fallo interactúan.** Un pico de errores puede bajar la latencia (fallar rápido), y la saturación puede subir la latencia mucho antes de subir los errores. Necesitas varias señales para interpretar cualquiera de ellas.
- **Los equipos necesitan un lenguaje compartido.** Nombres y significados consistentes entre servicios hacen posibles los paneles entre servicios y las rotaciones de guardia.
- **Los problemas de capacidad llegan de forma gradual.** La saturación a menudo advierte de problemas horas o días antes de que se muevan la latencia y los errores.

## Solución

Instrumenta cada componente que atiende peticiones para que informe de las mismas cuatro señales, con nombres y dimensiones consistentes, y construye a partir de ellas el panel principal de cada servicio y sus primeras alertas.

- **Latencia**: el tiempo que se tarda en atender una petición, registrado como una distribución para que puedas leer percentiles como el 50, el 95 y el 99. Sigue por separado las peticiones exitosas y las fallidas. El libro de SRE señala que un error rápido (un `500` inmediato) puede hacer que la latencia parezca mejor mientras las personas usuarias sufren, y que un error lento es peor que uno rápido.
- **Tráfico**: la demanda sobre el sistema en una unidad que tenga sentido para él, como peticiones HTTP por segundo, mensajes consumidos por segundo, transacciones por segundo o sesiones concurrentes.
- **Errores**: la tasa de peticiones que fallan, ya sea de forma explícita (un estado `5xx`), implícita (un `200` con el contenido equivocado) o por política (cualquier respuesta más lenta que un umbral comprometido cuenta como error).
- **Saturación**: lo lleno que está el recurso más limitado, como la memoria, los pools de conexiones, los pools de hilos, la profundidad de las colas, la E/S de disco o el retraso del event loop. Elige lo que limita a *este* servicio. A menudo la saturación se expresa mejor como un indicador adelantado: una utilización cercana a un límite conocido, o una cola que está creciendo.

Las cuatro señales corresponden a la estructura de un sistema de [colas](https://en.wikipedia.org/wiki/Queueing_theory): llegadas (tráfico), tiempo de servicio (latencia), fallos (errores) y la cola y la capacidad (saturación). Por eso se generalizan tan bien.

Dos métodos relacionados cubren el terreno vecino. El método RED de Tom Wilkie (rate, errors, duration: tasa, errores, duración) son las señales doradas sin la saturación, dirigido a los microservicios basados en peticiones. El método USE de Brendan Gregg (utilization, saturation, errors: utilización, saturación, errores) se aplica a cada *recurso* (CPU, discos, interfaces de red) en lugar de a cada servicio. Muchos equipos usan RED o las señales doradas para los servicios y USE para la infraestructura debajo de ellos.

## Estructura

```mermaid
flowchart LR
    Clients[Clients] -->|requests| Svc[Order service]
    Svc --> Dep[(Database and dependencies)]
    Svc -.->|"traffic: requests/s"| M[(Metrics backend)]
    Svc -.->|"errors: failed requests/s"| M
    Svc -.->|"latency: histogram by outcome"| M
    Svc -.->|"saturation: pool use, event loop delay"| M
    M --> Dash[Golden signals dashboard]
    M --> Alerts["Symptom alerts (errors, latency)"]
    M --> Cap["Capacity warnings (saturation)"]
```

Cada servicio emite las mismas cuatro señales, con los mismos nombres y etiquetas (servicio, ruta, resultado). El backend de métricas las convierte en un panel estándar por servicio, alertas basadas en síntomas sobre los errores y la latencia (idealmente expresadas como un [Objetivo de nivel de servicio](../objetivo-de-nivel-de-servicio/)) y advertencias de capacidad sobre la saturación que abren tickets en lugar de llamar a alguien.

## Ejemplo

El TypeScript de abajo instrumenta un servicio de pedidos con la API de métricas de OpenTelemetry. Un envoltorio registra el tráfico, los errores y la latencia de cada petición; la saturación viene del pool de conexiones de la base de datos y del retraso del event loop de Node.js, los dos recursos que este servicio agota primero.

```typescript
import { metrics, type Attributes } from "@opentelemetry/api";
import { monitorEventLoopDelay } from "node:perf_hooks";

const meter = metrics.getMeter("order-service", "1.4.0");

// Latency histogram doubles as the traffic and error source: its count gives
// requests per second and the outcome attribute separates failures.
const requestDuration = meter.createHistogram("http.server.request.duration", {
  description: "Duration of inbound HTTP requests",
  unit: "s",
});
const inFlight = meter.createUpDownCounter("http.server.active_requests", {
  description: "Requests currently being served",
});

type Outcome = "success" | "client_error" | "server_error";

function outcomeFor(status: number): Outcome {
  if (status >= 500) return "server_error";
  if (status >= 400) return "client_error";
  return "success";
}

interface HttpResult { status: number; body: unknown }

export async function instrumented(
  route: string,
  method: string,
  handler: () => Promise<HttpResult>,
): Promise<HttpResult> {
  const base: Attributes = { "http.route": route, "http.request.method": method };
  const started = performance.now();
  inFlight.add(1, base);
  let status = 500;
  try {
    const result = await handler();
    status = result.status;
    return result;
  } finally {
    inFlight.add(-1, base);
    requestDuration.record((performance.now() - started) / 1000, {
      ...base,
      "http.response.status_code": status,
      outcome: outcomeFor(status),
    });
  }
}
```

La saturación es específica del servicio. Aquí, la utilización del pool de conexiones y el retraso del event loop en el percentil 99 se notifican como medidores observables que el SDK lee en cada ciclo de recolección.

```typescript
interface ConnectionPool { readonly size: number; readonly inUse: number; readonly waiting: number }
declare const ordersDbPool: ConnectionPool;

const loopDelay = monitorEventLoopDelay({ resolution: 20 });
loopDelay.enable();

meter
  .createObservableGauge("db.client.connection.utilization", {
    description: "Fraction of database connections in use",
  })
  .addCallback((result) => {
    result.observe(ordersDbPool.inUse / ordersDbPool.size, { pool: "orders-db" });
  });

meter
  .createObservableGauge("db.client.connection.waiting", { description: "Requests waiting for a connection" })
  .addCallback((result) => result.observe(ordersDbPool.waiting, { pool: "orders-db" }));

meter
  .createObservableGauge("nodejs.eventloop.delay.p99", { description: "Event loop delay, 99th percentile", unit: "s" })
  .addCallback((result) => {
    result.observe(loopDelay.percentile(99) / 1e9); // nanoseconds to seconds
    loopDelay.reset();
  });

// Usage in a route handler.
declare function createOrder(input: unknown): Promise<{ id: string }>;

async function postOrders(body: unknown): Promise<HttpResult> {
  return instrumented("/orders", "POST", async () => {
    const order = await createOrder(body);
    return { status: 201, body: order };
  });
}
```

En el panel, los cuatro gráficos se leen de forma natural. El tráfico es la tasa del recuento del histograma. Los errores son la tasa de `outcome="server_error"` dividida entre el tráfico. La latencia es el percentil 99 de `outcome="success"`, representado junto al mismo percentil de los fallos. La saturación es la utilización del pool, las peticiones en espera y el retraso del event loop. Las alertas llaman a alguien por los errores y la latencia mediante un SLO; una saturación por encima del 80 % durante una hora abre un ticket para trabajo de capacidad.

## Cuándo usarlo

- Estás diseñando la monitorización de un servicio nuevo y necesitas un valor predeterminado sensato antes de conocer sus modos de fallo.
- Una organización quiere paneles y prácticas de guardia consistentes en muchos servicios y equipos.
- Las alertas existentes se basan sobre todo en causas (CPU, memoria, disco) y quieres moverte hacia alertas basadas en síntomas.
- Necesitas indicadores candidatos para los [Objetivos de nivel de servicio](../objetivo-de-nivel-de-servicio/): los errores y la latencia corresponden directamente a los SLI de disponibilidad y de latencia.
- Los incidentes abarcan varios servicios y quienes responden necesitan saber rápido qué servicio es el origen.

## Cuándo no usarlo

- Como la imagen completa para los trabajos por lotes y los pipelines de datos. Ahí, la frescura, el throughput, la completitud y la corrección importan más que la latencia por petición; adapta las señales en lugar de forzarlas.
- Como razón para dejar de recopilar diagnósticos más profundos. Las señales doradas te dicen *que* algo está mal y más o menos *dónde*; el [Trazado distribuido](../trazado-distribuido/), los logs y el profiling te dicen *por qué*.
- Para llamar a alguien solo por la saturación. Una utilización alta sin impacto en las personas usuarias es un ticket de capacidad, no un despertar a las 3:00.
- Para los recursos de infraestructura puros (un disco, una interfaz de red), donde encaja mejor el método USE.
- Como sustituto de comprobar el recorrido desde fuera. Las señales internas se pierden los fallos del DNS, la CDN y los certificados; añade el [Monitorización sintética](../monitorización-sintética/).

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Pequeñas, fáciles de recordar y aplicables a casi cualquier sistema que atiende peticiones | Demasiado burdas para diagnosticar las causas de fondo por sí solas |
| Centran la monitorización en los síntomas visibles para las personas usuarias | La saturación es específica de cada servicio y requiere pensar de verdad para elegirla |
| Vocabulario consistente entre servicios y equipos | Los errores se pueden esconder en respuestas que parecen exitosas a menos que los definas con cuidado |
| Fuente natural de los SLI y de las alertas basadas en SLO | La latencia por percentiles necesita histogramas, que cuestan más almacenamiento que los promedios |
| La saturación da una advertencia temprana de los problemas de capacidad | Las señales agregadas pueden esconder un tenant, una región o un endpoint que falla a menos que añadas dimensiones |

La tensión central está entre la simplicidad y la cobertura. Cuatro señales son fáciles de estandarizar y de leer bajo estrés, que es justo el punto, pero ninguna lista fija captura todos los modos de fallo. Trata las señales doradas como el suelo, no como el techo: cada servicio las tiene, con nombres consistentes, antes que cualquier otra cosa; después cada equipo añade las pocas métricas específicas del servicio que sus propios incidentes han demostrado que importan.

## Notas de implementación

- **Usa histogramas, no promedios, para la latencia.** Registra las duraciones en un histograma para que el backend pueda calcular percentiles entre instancias. No puedes promediar correctamente percentiles que cada instancia calculó por su cuenta.
- **Divide la latencia por resultado.** Los fallos rápidos tiran hacia abajo la latencia general y esconden los problemas. Representa por separado la latencia de las peticiones exitosas.
- **Define los errores desde el lado de la persona usuaria.** Cuenta las respuestas `5xx` y los timeouts, y también las respuestas con el contenido equivocado. Decide de forma explícita si las respuestas `4xx` son culpa de quien llama (por lo general) o tuya (por ejemplo, `429 Too Many Requests` bajo el [Descarte de carga](../descarte-de-carga/)).
- **Elige la saturación por servicio.** Para un servicio de Node.js, el retraso del event loop y el uso del pool de conexiones son típicos. Para un servicio en la JVM, los pools de hilos y el heap. Para un consumidor de colas, la profundidad de la cola y la antigüedad del mensaje más antiguo.
- **Vigila la cardinalidad.** Las etiquetas como la ruta y el código de estado están bien; los identificadores de usuario y las URLs en bruto van a hacer explotar tu backend de métricas.
- **Sigue las convenciones semánticas.** Las convenciones semánticas de OpenTelemetry para las métricas HTTP dan nombres y atributos que las herramientas entienden sin configuración personalizada.
- **Mide en más de un lugar.** La vista del balanceador de carga incluye peticiones que tu servicio nunca vio. Compara ambas.
- **Enlaza las alertas a un [Manual de operaciones](../manual-de-operaciones/).** Cada alerta de señales doradas debería decir qué significa la señal para este servicio y dónde buscar después.

## Usos conocidos

- Los equipos de SRE de Google usan las cuatro señales doradas como la base para monitorizar los sistemas de cara a las personas usuarias, como se describe en el libro de SRE.
- Grafana Labs promueve el método RED para los microservicios, y muchos paneles basados en Prometheus siguen su organización de tasa, errores y duración.
- Las mallas de servicios como Istio y Linkerd emiten automáticamente el volumen de peticiones, la tasa de éxito y la latencia de cada servicio, lo que cubre tres de las cuatro señales sin cambios de código.
- Los productos de observabilidad gestionados, incluidos Google Cloud Monitoring, Azure Monitor Application Insights y Datadog APM, presentan la tasa de peticiones, la tasa de errores y la latencia como la vista predeterminada del servicio.

## Patrones relacionados

- [Métricas de aplicación](../métricas-de-aplicación/): el mecanismo para recopilar las mediciones; las señales doradas dicen qué mediciones recopilar primero.
- [Objetivo de nivel de servicio](../objetivo-de-nivel-de-servicio/): los errores y la latencia pasan a ser SLI, y el SLO los convierte en alertas.
- [Presupuesto de errores](../presupuesto-de-errores/): las alertas por tasa de consumo por lo general se calculan a partir de las señales de errores y de latencia.
- [Monitorización sintética](../monitorización-sintética/): la vista externa que complementa estas mediciones internas.
- [Trazado distribuido](../trazado-distribuido/): explica un pico de latencia o de errores mostrando en qué se fue el tiempo.
- [Descarte de carga](../descarte-de-carga/): una respuesta a la saturación; las peticiones descartadas aparecen como errores, así que clasifícalas de forma deliberada.
- [Monitorización de extremos de salud](../monitorización-de-extremos-de-salud/): una verificación binaria a nivel de instancia, más burda que las señales doradas.
- [Manual de operaciones](../manual-de-operaciones/): lo que lee quien responde cuando se dispara una alerta de señales doradas.

## Referencias y lecturas adicionales

- Betsy Beyer, Chris Jones, Jennifer Petoff y Niall Richard Murphy (editores), *Site Reliability Engineering: How Google Runs Production Systems*, O'Reilly, 2016, capítulo 6, «Monitoring Distributed Systems». <https://sre.google/sre-book/monitoring-distributed-systems/>
- Betsy Beyer, Niall Richard Murphy, David K. Rensin, Kent Kawahara y Stephen Thorne (editores), *The Site Reliability Workbook*, O'Reilly, 2018, capítulo «Monitoring». <https://sre.google/workbook/monitoring/>
- Tom Wilkie, «The RED Method: How to Instrument Your Services», blog de Grafana Labs, 2018. <https://grafana.com/blog/2018/08/02/the-red-method-how-to-instrument-your-services/>
- Brendan Gregg, «The USE Method». <https://www.brendangregg.com/usemethod.html>
- Jeffrey Dean y Luiz André Barroso, «The Tail at Scale», *Communications of the ACM*, 56(2), 2013. <https://doi.org/10.1145/2408776.2408794>
- Brendan Gregg, *Systems Performance: Enterprise and the Cloud*, 2.ª edición, Addison-Wesley, 2020.
- OpenTelemetry, documentación de «Signals». <https://opentelemetry.io/docs/concepts/signals/>
- Cindy Sridharan, *Distributed Systems Observability*, O'Reilly, 2018.
