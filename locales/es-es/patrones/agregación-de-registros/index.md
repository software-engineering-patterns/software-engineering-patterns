---
title: Agregación de registros
slug: agregación-de-registros
category: devops
kind: pattern
summary: Reúne los logs de cada instancia de servicio en un almacén central y consultable para que puedas investigar el comportamiento de todo el sistema.
aliases:
  - Registro centralizado
  - Gestión de logs
  - Log Aggregation
  - Centralized logging
  - Log management
tags:
  - observability
  - logging
  - microservices
  - operations
related:
  - registro-estructurado
  - rastreo-distribuido
  - identificador-de-correlación
  - métricas-de-aplicación
  - seguimiento-de-excepciones
  - pista-de-auditoría
  - sidecar
  - chasis-de-microservicios
---
# Agregación de registros

## Resumen

La agregación de registros envía la salida de logs de cada proceso, contenedor y host a un servicio central que la analiza, la indexa y la retiene, y te permite buscar y alertar sobre todo eso a la vez. En lugar de entrar a doce máquinas para hacer grep en doce archivos, ejecutas una sola consulta sobre toda la flota, filtrada por servicio, hora, ID de petición o cualquier otro campo. Es la base que hace utilizables los logs en cuanto un sistema tiene más que un puñado de instancias.

## También conocido como

Registro centralizado (Centralized logging), gestión de logs (Log management) o un «pipeline de logs». Los catálogos de patrones de microservicios lo llaman Log aggregation.

## Intención

Hacer que cada evento de log de un sistema distribuido, efímero y escalado horizontalmente esté disponible en un solo lugar, de forma durable y lo bastante rápido para investigar incidentes y responder preguntas operativas.

## Problema

Una plataforma de facturación opera 14 servicios en Kubernetes. Cada servicio tiene entre 3 y 40 pods, y el escalador automático reemplaza pods todo el día. Un cliente dice que su factura se envió por correo dos veces ayer a eso de las 14:05.

Para averiguar por qué, necesitas los logs de la API de facturas, del worker de correo y del programador de ese minuto. Los pods que atendieron la petición ya no existen; cuando el escalador automático los quitó, sus logs de contenedor se fueron con ellos. Los que todavía existen guardan cada uno unos cuantos megabytes de salida reciente en su nodo. Incluso con acceso, ejecutarías `kubectl logs` contra docenas de pods, adivinarías el desfase de reloj entre nodos y pegarías fragmentos en un editor de texto para alinearlos.

Mientras tanto, el equipo de seguridad pregunta si alguien intentó iniciar sesión con una API key filtrada la semana pasada, lo que requiere buscar en cada instancia del gateway durante siete días. Esos datos simplemente ya no existen.

Los logs que solo viven donde se escribieron son efímeros, están dispersos y son imposibles de correlacionar.

## Contexto y fuerzas

- **Las instancias son efímeras.** Los contenedores, las funciones serverless y las máquinas virtuales con escalado automático se llevan sus discos locales con ellos.
- **Las preguntas abarcan servicios.** Los incidentes rara vez se quedan dentro de un componente, así que necesitas ver los logs de varios servicios lado a lado en una sola línea de tiempo.
- **El volumen es grande y llega en ráfagas.** Un incidente a menudo multiplica el volumen de logs justo cuando más necesitas que el pipeline aguante.
- **Registrar no debe dañar a la aplicación.** Un backend de logs lento o no disponible nunca debe bloquear la gestión de las peticiones ni tumbar el servicio.
- **La retención cuesta dinero y conlleva riesgo.** Guardar todo para siempre es caro, y los logs pueden contener datos personales sujetos a regulación.
- **Distintos consumidores quieren cosas distintas.** Quienes desarrollan quieren logs recientes y detallados; seguridad quiere una retención larga de un subconjunto; finanzas no quiere nada del coste.

## Solución

Trata los logs como un flujo de eventos que cada proceso escribe y que un pipeline aparte se lleva. La aplicación escribe un evento por línea en la salida estándar (o en un socket o archivo local), como recomienda The Twelve-Factor App. Un agente de recolección en cada nodo, o un [Sidecar](../sidecar/) junto a cada proceso, lee esos flujos, añade metadatos que la aplicación no conoce (nodo, pod, región, versión del despliegue) y reenvía los eventos a un pipeline central. El pipeline analiza y normaliza los eventos, oculta los campos sensibles y los escribe en un almacén hecho para buscar sobre datos ordenados en el tiempo. Una interfaz de consultas permite a las personas buscar, montar paneles y definir alertas.

Los participantes son:

- **Productores**: los procesos de la aplicación que emiten eventos de log, idealmente como registros de [Registro estructurado](../registro-estructurado/).
- **Colector o agente**: sigue la salida, guarda en búfer en disco si la red está caída, enriquece y reenvía. Fluent Bit, Vector y el OpenTelemetry Collector son opciones comunes.
- **Transporte y búfer**: a menudo una cola o un log durable como Kafka entre los colectores y el almacenamiento, que absorbe las ráfagas y desacopla la ingesta de la indexación.
- **Etapa de procesamiento**: analiza las líneas no estructuradas, normaliza los nombres de los campos, oculta los secretos y los datos personales, descarta el ruido y dirige según el tipo.
- **Almacenamiento e índice**: un índice de texto completo (Elasticsearch, OpenSearch), un almacén de objetos indexado por etiquetas (Grafana Loki) o una base de datos columnar, por lo general con niveles caliente, tibio y de archivo.
- **Consulta, visualización y alertas**: donde las personas y las reglas de alerta leen los datos.

El patrón no dicta un formato de log, pero su valor depende mucho de uno. Agregar líneas de texto libre te da un grep sobre toda la flota. Agregar eventos estructurados con nombres de campos consistentes te da una base de datos consultable de todo lo que hizo tu sistema.

## Estructura

```mermaid
flowchart LR
    subgraph NodeA[Node A]
        A1[invoice-api pod] -->|stdout| AG1[Agent]
        A2[email-worker pod] -->|stdout| AG1
    end
    subgraph NodeB[Node B]
        B1[scheduler pod] -->|stdout| AG2[Agent]
    end
    J[Batch job, no agent] -->|HTTPS, batched| IN
    AG1 -->|enrich, buffer| IN[Ingestion buffer]
    AG2 -->|enrich, buffer| IN
    IN --> PR[Processing:<br/>parse, redact, route]
    PR --> HOT[(Hot index:<br/>7 days)]
    PR --> ARC[(Archive:<br/>1 year)]
    HOT --> Q[Search, dashboards, alerts]
```

Las aplicaciones solo escriben líneas. Los agentes de cada nodo las recogen, añaden los metadatos de Kubernetes y las reenvían con un búfer local. Un búfer de ingesta durable suaviza las ráfagas. La etapa de procesamiento hace cumplir el esquema y las reglas de ocultamiento en un solo lugar, y después dirige los eventos a un nivel caliente consultable y a un archivo barato. Las cargas de trabajo sin un agente de nodo, como algunos trabajos por lotes o funciones serverless, envían directamente al endpoint de ingesta.

## Ejemplo

Para los servicios de larga duración en una plataforma con agentes de nodo, el lado de la aplicación de la agregación de registros es casi nada: escribe un objeto JSON por línea en stdout y deja que el agente haga el resto. El código de aplicación interesante aparece donde no hay agente, como un trabajo nocturno por lotes en un runner gestionado. Ahí, la aplicación debe enviar sus propios logs sin dejar que el camino de los logs ponga en peligro el trabajo. El enviador de abajo agrupa los registros en lotes, acota su memoria, reintenta con backoff, oculta los campos sensibles e informa de sus propias pérdidas en lugar de esconderlas.

```typescript
type Level = "debug" | "info" | "warn" | "error";

interface LogRecord {
  timestamp: string;
  level: Level;
  message: string;
  [field: string]: unknown;
}

interface ShipperOptions {
  endpoint: string;                      // central intake URL
  resource: Readonly<Record<string, string>>; // who is logging: service, environment, host
  maxBatchSize: number;
  maxBufferedRecords: number;
  flushIntervalMs: number;
}

const SENSITIVE_KEY = /^(password|authorization|api_key|card_number|cvv|token|secret)$/i;

function redact(fields: Record<string, unknown>): Record<string, unknown> {
  return Object.fromEntries(
    Object.entries(fields).map(([key, value]) => [key, SENSITIVE_KEY.test(key) ? "[REDACTED]" : value]),
  );
}

const sleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

export class LogShipper {
  private buffer: LogRecord[] = [];
  private dropped = 0;
  private inFlight: Promise<void> | undefined;
  private readonly timer: ReturnType<typeof setInterval>;

  constructor(private readonly options: ShipperOptions) {
    this.timer = setInterval(() => void this.flush(), options.flushIntervalMs);
  }

  log(level: Level, message: string, fields: Record<string, unknown> = {}): void {
    if (this.buffer.length >= this.options.maxBufferedRecords) {
      // Never block or grow without bound: sacrifice the least important record.
      const victim = this.buffer.findIndex((r) => r.level === "debug" || r.level === "info");
      if (victim === -1 && level !== "error") {
        this.dropped++;
        return;
      }
      this.buffer.splice(victim === -1 ? 0 : victim, 1);
      this.dropped++;
    }
    this.buffer.push({
      ...this.options.resource,
      ...redact(fields),
      timestamp: new Date().toISOString(),
      level,
      message,
    });
    if (this.buffer.length >= this.options.maxBatchSize) void this.flush();
  }

  flush(): Promise<void> {
    this.inFlight ??= this.drain().finally(() => {
      this.inFlight = undefined;
    });
    return this.inFlight;
  }

  async close(): Promise<void> {
    clearInterval(this.timer);
    await this.flush();
  }

  private async drain(): Promise<void> {
    while (this.buffer.length > 0 || this.dropped > 0) {
      const batch = this.buffer.splice(0, this.options.maxBatchSize);
      if (this.dropped > 0) {
        batch.push({
          ...this.options.resource,
          timestamp: new Date().toISOString(),
          level: "warn",
          message: "log records dropped by shipper",
          dropped_count: this.dropped,
        });
        this.dropped = 0;
      }
      if (!(await this.send(batch))) {
        this.dropped += batch.length; // reported in the next successful batch
        return;
      }
    }
  }

  private async send(batch: readonly LogRecord[]): Promise<boolean> {
    const body = batch.map((record) => JSON.stringify(record)).join("\n"); // NDJSON
    for (let attempt = 0; attempt < 4; attempt++) {
      try {
        const response = await fetch(this.options.endpoint, {
          method: "POST",
          headers: { "content-type": "application/x-ndjson" },
          body,
          signal: AbortSignal.timeout(5_000),
        });
        if (response.ok) return true;
        if (response.status < 500 && response.status !== 429) return false; // not retryable
      } catch {
        // Network error or timeout: retry below.
      }
      await sleep(250 * 2 ** attempt + Math.random() * 100);
    }
    return false;
  }
}
```

El trabajo nocturno de facturación lo usa como cualquier logger, y lo cierra antes de salir para que no se pierda el último lote:

```typescript
interface Customer { id: string; billingEmail: string }

declare function loadBillableCustomers(runDate: string): Promise<Customer[]>;
declare function generateInvoice(customer: Customer, runDate: string): Promise<{ invoiceId: string; totalCents: number }>;

const logs = new LogShipper({
  endpoint: "https://logs-intake.internal.example.com/v1/ingest",
  resource: { "service.name": "invoice-batch", "deployment.environment": "production", "host.name": "runner-7" },
  maxBatchSize: 500,
  maxBufferedRecords: 10_000,
  flushIntervalMs: 2_000,
});

export async function runNightlyInvoicing(runDate: string): Promise<void> {
  const runId = crypto.randomUUID();
  const customers = await loadBillableCustomers(runDate);
  logs.log("info", "invoicing run started", { run_id: runId, run_date: runDate, customer_count: customers.length });

  let failures = 0;
  for (const customer of customers) {
    try {
      const invoice = await generateInvoice(customer, runDate);
      logs.log("info", "invoice generated", { run_id: runId, customer_id: customer.id, invoice_id: invoice.invoiceId, total_cents: invoice.totalCents });
    } catch (error) {
      failures++;
      logs.log("error", "invoice generation failed", {
        run_id: runId,
        customer_id: customer.id,
        error_message: error instanceof Error ? error.message : String(error),
      });
    }
  }

  logs.log(failures > 0 ? "warn" : "info", "invoicing run finished", { run_id: runId, failures });
  await logs.close();
}
```

Una vez que estos eventos llegan al almacén central, la pregunta del correo duplicado del Problema pasa a ser una sola consulta: filtra por `customer_id` y una ventana de cinco minutos en todos los servicios, ordena por marca de tiempo y lee la historia. El campo `run_id` agrupa cada evento de una ejecución, y la advertencia `dropped_count` te dice con honestidad cuando la imagen está incompleta.

## Cuándo usarlo

- Operas más que unas cuantas instancias de cualquier cosa, sobre todo en contenedores, grupos de escalado automático o plataformas serverless donde los discos locales son efímeros.
- Las investigaciones requieren con regularidad leer juntos los logs de varios servicios.
- Necesitas una retención más allá de la vida de una instancia, para depurar, para investigaciones de seguridad o para cumplimiento.
- Quieres alertas sobre patrones de logs (un pico de fallos de autenticación, un mensaje de error específico) en toda la flota.
- Varios equipos necesitan acceso de autoservicio a los diagnósticos de producción sin acceso de shell a los hosts de producción.

## Cuándo no usarlo

- Para una sola aplicación pequeña en un servidor de larga vida, donde los archivos locales con rotación y `grep` te sirven bien y un pipeline es puro overhead.
- Como tu fuente principal de números. Contar peticiones o calcular percentiles de latencia a partir de los logs es lento y caro; emite [Métricas de aplicación](../métricas-de-aplicación/) en su lugar.
- Como sistema de registro para eventos críticos del negocio como los pagos o el acceso a datos regulados. Los pipelines descartan y muestrean; usa una [Pista de auditoría](../pista-de-auditoría/) con sus propias garantías de durabilidad.
- Para la salida de depuración de alto volumen que nunca vas a consultar. Agregarla cuesta dinero real; déjala apagada, o muestréala en el origen.
- Cuando las reglas de residencia de datos prohíben mover ciertos logs a una región central, a menos que diseñes almacenes regionales y consultas federadas.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Un solo lugar para buscar en todos los servicios, en instancias pasadas y presentes | La ingesta, la indexación y la retención son un coste continuo importante |
| Sobrevive a la rotación de instancias y admite una retención larga | Otro sistema crítico que operar, escalar y asegurar |
| Las líneas de tiempo entre servicios hacen rápida la investigación de incidentes | El almacén central concentra datos sensibles y se convierte en un blanco atractivo |
| Habilita las alertas y los paneles basados en logs | El retraso y las pérdidas del pipeline significan que los logs pueden llegar tarde o incompletos durante los incidentes |
| Acceso de autoservicio sin acceso de shell a producción | Sin un esquema compartido, las consultas sobre los formatos de distintos equipos siguen siendo dolorosas |

La tensión central está entre la completitud y el coste. Cada campo que conservas y cada día que lo retienes suma a una factura que crece con el tráfico, mientras que cada línea que descartas es una que podrías necesitar en el siguiente incidente. Gestiónalo de forma explícita: haz estructurados los logs para que se compriman y se consulten bien, fija los niveles de log con sensatez, muestrea en el origen los eventos repetitivos de alto volumen, organiza el almacenamiento en niveles por antigüedad y dale a cada categoría de log un periodo de retención elegido según su propósito y no por omisión.

## Notas de implementación

- **Escribe a stdout, no a la red, en los servicios de larga duración.** Deja que el agente de la plataforma se encargue del búfer, los reintentos y la contrapresión. Envía directamente solo donde no exista un agente, como en el ejemplo.
- **Nunca bloquees el camino de la petición por los logs.** Los búferes deben estar acotados, y la política cuando se llenan (descartar primero la depuración, contar las pérdidas) debe ser deliberada.
- **Incluye campos de correlación en todas partes.** Un ID de petición o, mejor, el trace ID del [Rastreo distribuido](../rastreo-distribuido/) te permite pasar de un trace a sus logs. Consulta también [Identificador de correlación](../identificador-de-correlación/).
- **Oculta de forma central y en el origen.** Oculta en la aplicación, donde conoces la semántica, y otra vez en la etapa de procesamiento como red de seguridad. El OWASP Logging Cheat Sheet lista lo que nunca se debe registrar.
- **Poneos de acuerdo en los nombres de los campos.** Adopta un esquema compartido, como las convenciones semánticas de OpenTelemetry o el Elastic Common Schema, para que `service.name` signifique lo mismo en todas partes.
- **Usa marcas de tiempo en UTC con precisión de fracciones de segundo**, generadas por el productor, y mantén sana la sincronización de relojes en los hosts.
- **Monitoriza el pipeline mismo.** Sigue como métricas el retraso de ingesta, los eventos descartados y los fallos de análisis; una caída silenciosa de los logs se descubre en el peor momento.
- **Controla el acceso.** Los logs a menudo contienen identificadores y a veces datos personales. Restringe quién puede consultar qué índices, y audita el acceso.

## Usos conocidos

- El Elastic Stack (Elasticsearch, Logstash, Kibana y Beats) y su fork OpenSearch se usan mucho para la agregación de logs de texto completo.
- Grafana Loki indexa solo las etiquetas y guarda fragmentos de logs comprimidos en almacenamiento de objetos, cambiando flexibilidad de consulta por un coste menor.
- Fluentd y Fluent Bit (proyectos de la CNCF), Vector y el OpenTelemetry Collector son agentes comunes de recolección y procesamiento.
- Kubernetes documenta los agentes de logs a nivel de nodo y los contenedores sidecar como arquitecturas estándar de logs del clúster.
- Los servicios gestionados incluyen Amazon CloudWatch Logs, Azure Monitor Logs, Google Cloud Logging, Splunk y Datadog Log Management.
- El protocolo syslog, estandarizado en el RFC 5424, es una forma más antigua y todavía común de reenviar los logs a un servidor central.

## Patrones relacionados

- [Registro estructurado](../registro-estructurado/): el formato que convierte los logs agregados de texto en eventos consultables; casi siempre se usan juntos.
- [Rastreo distribuido](../rastreo-distribuido/): da el trace ID que une las líneas de log de muchos servicios a una sola petición.
- [Identificador de correlación](../identificador-de-correlación/): el ID compartido mínimo que hace posibles las búsquedas de logs entre servicios.
- [Métricas de aplicación](../métricas-de-aplicación/): la señal más barata para contar y alertar; los logs explican lo que las métricas detectan.
- [Seguimiento de excepciones](../seguimiento-de-excepciones/): agrupa y deduplica los errores, algo que los logs agregados en bruto hacen mal.
- [Pista de auditoría](../pista-de-auditoría/): un registro durable y a prueba de manipulaciones de los eventos del negocio, distinto de los logs operativos.
- [Sidecar](../sidecar/): una opción de despliegue para el agente de recolección.
- [Chasis de microservicios](../chasis-de-microservicios/): integra la configuración y los campos de logs en cada servicio.

## Referencias y lecturas adicionales

- Chris Richardson, «Pattern: Log aggregation», microservices.io. <https://microservices.io/patterns/observability/application-logging.html>
- Chris Richardson, *Microservices Patterns*, Manning, 2018, capítulo 11, «Developing production-ready services». <https://www.manning.com/books/microservices-patterns>
- Adam Wiggins, «The Twelve-Factor App: XI. Logs». <https://12factor.net/logs>
- Documentación de Kubernetes, «Logging Architecture». <https://kubernetes.io/docs/concepts/cluster-administration/logging/>
- Microsoft, «Best practices for monitoring and diagnostics», Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/best-practices/monitoring>
- OWASP, «Logging Cheat Sheet». <https://cheatsheetseries.owasp.org/cheatsheets/Logging_Cheat_Sheet.html>
- R. Gerhards, «The Syslog Protocol», RFC 5424, IETF, 2009. <https://www.rfc-editor.org/rfc/rfc5424>
- Jay Kreps, *I Heart Logs: Event Data, Stream Processing, and Data Integration*, O'Reilly, 2014.
- Documentación de Grafana Loki. <https://grafana.com/docs/loki/latest/>
- Wikipedia, «Log management». <https://en.wikipedia.org/wiki/Log_management>
