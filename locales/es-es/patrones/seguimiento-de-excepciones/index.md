---
title: Seguimiento de excepciones
slug: seguimiento-de-excepciones
category: devops
kind: pattern
summary: Informa de cada excepción no gestionada o inesperada a un servicio central que agrupa los duplicados, conserva el contexto necesario para depurarlas y le avisa al equipo dueño cuando algo nuevo se rompe.
aliases:
  - Seguimiento de errores
  - Informe de fallos
  - Exception Tracking
  - Error Tracking
  - Crash Reporting
tags:
  - observability
  - microservices
  - debugging
  - production
related:
  - agregación-de-registros
  - registro-estructurado
  - métricas-de-aplicación
  - trazado-distribuido
  - objetivo-de-nivel-de-servicio
  - lanzamiento-canario
  - postmortem-sin-culpa
  - monitorización-de-extremos-de-salud
---
# Seguimiento de excepciones

## Resumen

El seguimiento de excepciones envía cada excepción inesperada, con su stack trace y el contexto de la petición, a un servicio dedicado en lugar de dejarla enterrada en un archivo de log. El servicio agrupa las excepciones idénticas en un solo issue, cuenta con qué frecuencia ocurre cada una, registra qué entrega la introdujo y le avisa al equipo dueño del código. Dejas de preguntar «¿se rompió algo?» y empiezas a trabajar sobre una lista corta y ordenada de problemas reales.

## También conocido como

Seguimiento de errores (Error Tracking), y informe de fallos (Crash Reporting) cuando el código se ejecuta en un cliente como una app móvil, una app de escritorio o un navegador.

## Intención

Hacer que cada fallo inesperado en producción sea visible, esté deduplicado, se pueda atribuir a una entrega y a un responsable, y se pueda depurar sin reproducirla, para que los equipos corrijan errores de los que de otra forma nunca se enterarían.

## Problema

Un supermercado en línea opera una docena de servicios detrás de su checkout. Cada servicio registra los errores con una línea como `ERROR failed to apply promotion` seguida de un stack trace, y esos logs van a un sistema de [Agregación de registros](../agregación-de-registros/). Un sábado de mucho movimiento, una entrega nueva del servicio de promociones lanza un `TypeError` cada vez que un carrito contiene un descuento por paquete y una tarjeta de regalo al mismo tiempo. Los clientes ven una página genérica de «algo salió mal» y algunos se van.

Nadie lo nota durante dos días. El error es real, pero es una línea entre millones. La búsqueda en los logs que lo encontraría tiene que escribirla alguien que ya lo sospeche. La tasa general de errores casi no se mueve, porque la combinación es rara, así que los paneles construidos sobre las [Métricas de aplicación](../métricas-de-aplicación/) siguen en verde. Cuando por fin le llega un ticket de soporte al equipo, la persona ingeniera de guardia tiene la descripción de un cliente y una marca de tiempo, y pasa una hora correlacionando logs entre servicios para encontrar el stack trace, la entrega y el contenido del carrito que lo dispararon.

La misma semana, otro servicio lleva un año lanzando la misma advertencia inofensiva `ECONNRESET` cuarenta mil veces al día. Todos aprendieron a ignorarla, y eso es parte de por qué el error nuevo pasó desapercibido. El problema tiene dos mitades: las excepciones importantes son invisibles, y las que no importan hacen tanto ruido que la gente deja de mirar.

## Contexto y fuerzas

- **Las excepciones son señales de alto valor.** Una excepción no capturada casi siempre significa que el código hizo algo que su autor no esperaba. Cada una distinta merece una decisión: corregirla, gestionarla o ignorarla de forma explícita.
- **El volumen esconde la novedad.** Un solo bug puede lanzar la misma excepción un millón de veces, y un millón de líneas de log no te dicen si detrás hay un bug o cincuenta.
- **El contexto se degrada rápido.** La petición, la persona usuaria, la entrega y las acciones recientes que explican un error son fáciles de capturar en el momento en que ocurre y caras de reconstruir después.
- **La propiedad está distribuida.** En un sistema de muchos servicios y equipos, un error necesita llegar a las personas que lo pueden corregir, no a un canal compartido que todos silencian.
- **El código de producción a menudo está transformado.** El JavaScript minificado, el TypeScript transpilado y los binarios nativos sin símbolos producen stack traces ilegibles sin [source maps](https://en.wikipedia.org/wiki/Source_map) o símbolos de depuración.
- **Los datos del error pueden filtrar información.** Los cuerpos de las peticiones, los encabezados y las variables locales pueden contener contraseñas, tokens o [datos personales](https://en.wikipedia.org/wiki/Personal_data).
- **Informar nunca debe empeorar las cosas.** El rastreador no debe bloquear peticiones, tumbar el proceso ni inundar la red durante un incidente.

## Solución

Cada servicio informa de las excepciones a un servicio central de seguimiento de excepciones. Chris Richardson lo describe en su catálogo de patrones de microservicios: los servicios informan de las excepciones a un servicio central que las deduplica, las registra y les avisa a quienes desarrollan. La idea clave es que la unidad de trabajo es el **issue** (un grupo de excepciones idénticas), no el evento individual.

Los participantes son:

- **Cliente de seguimiento (SDK)**: una biblioteca dentro de cada servicio o app cliente. Se engancha a la [gestión de excepciones](https://en.wikipedia.org/wiki/Exception_handling) global del runtime (excepciones no capturadas, rechazos de promesas no gestionados, middleware de errores del framework), permite que el código informe de forma explícita de los errores gestionados pero inesperados y adjunta contexto: entrega, entorno, petición, identificador de la persona usuaria, identificador del trace y migajas recientes (breadcrumbs).
- **Depurador de datos**: quita los secretos y los datos personales antes de que un evento salga del proceso.
- **Endpoint de ingesta**: acepta los eventos, aplica límites de tasa y muestreo, y los encola para procesarlos.
- **Motor de agrupación**: calcula una huella para cada evento, por lo general a partir del tipo de excepción y del [stack trace](https://en.wikipedia.org/wiki/Stack_trace) normalizado, y adjunta el evento a un issue existente o abre uno nuevo.
- **Simbolización**: hace corresponder los frames minificados o compilados con los archivos y las líneas del código fuente usando los source maps o los símbolos de depuración subidos.
- **Almacén de issues y flujo de trabajo**: registra la primera y la última ocurrencia de cada issue, su recuento, las personas usuarias afectadas, las entregas, la persona asignada y el estado (sin resolver, resuelto, ignorado).
- **Notificador**: alerta al equipo dueño sobre los issues nuevos, las regresiones (un issue resuelto que vuelve a aparecer) y los picos.

## Estructura

```mermaid
flowchart LR
    subgraph Service["Order service"]
        Code[Application code] -->|throws| Hook[Global handlers]
        Code -->|captureException| Client[Tracking client]
        Hook --> Client
        Client --> Scrub[Scrubber]
    end
    Scrub -->|batched events| Ingest[Ingestion and rate limits]
    Ingest --> Group[Grouping by fingerprint]
    Symbols[(Source maps and symbols)] --> Group
    Group --> Issues[(Issues: count, releases, users)]
    Issues --> Notify[Notifier]
    Notify --> Team[Owning team]
```

El código de la aplicación lanza una excepción (y un gestor global la captura) o informa de ella de forma explícita. El cliente añade el contexto, depura los campos sensibles y envía los eventos en segundo plano. El servicio de seguimiento calcula la huella de cada evento, lo integra a un issue y le avisa al equipo solo cuando algo cambia: un issue nuevo, una regresión o un pico inusual. Las personas ingenieras empiezan desde el issue, que enlaza al stack trace, a la entrega, a peticiones de ejemplo y al trace en el [Trazado distribuido](../trazado-distribuido/).

## Ejemplo

La mayoría de los equipos usan un rastreador alojado o de código abierto con su propio SDK. El boceto de abajo muestra lo que hace un cliente así, en TypeScript simple para Node.js, para que las piezas en movimiento sean visibles: la huella, el depurado de datos, la limitación por issue, el envío por lotes y los ganchos globales.

```typescript
import { createHash } from "node:crypto";

interface TrackedEvent {
  fingerprint: string;
  type: string;
  message: string;
  stack: string[];
  release: string;
  environment: string;
  timestamp: string;
  tags: Record<string, string>;
  context: Record<string, unknown>;
}

interface TrackerOptions {
  endpoint: string;
  release: string;
  environment: string;
  maxEventsPerIssuePerMinute: number;
  flushIntervalMs: number;
}

const SECRET_KEYS = /pass(word)?|secret|token|authorization|cookie|card|cvv|ssn/i;

function scrub(value: unknown, depth = 0): unknown {
  if (depth > 5 || value === null || typeof value !== "object") return value;
  if (Array.isArray(value)) return value.map((v) => scrub(v, depth + 1));
  return Object.fromEntries(
    Object.entries(value).map(([k, v]) => [k, SECRET_KEYS.test(k) ? "[scrubbed]" : scrub(v, depth + 1)]),
  );
}

function parseFrames(error: Error): string[] {
  return (error.stack ?? "")
    .split("\n")
    .slice(1)
    .map((line) => line.trim())
    .filter((line) => line.startsWith("at "));
}

// Group by exception type plus the top in-app frames, ignoring line and column
// numbers so that unrelated edits elsewhere in a file do not split the issue.
function fingerprint(type: string, frames: string[]): string {
  const inApp = frames.filter((f) => !f.includes("node_modules") && !f.includes("node:")).slice(0, 5);
  const normalized = inApp.map((f) => f.replace(/:\d+:\d+\)?$/, ""));
  return createHash("sha256").update([type, ...normalized].join("|")).digest("hex").slice(0, 16);
}

export class ExceptionTracker {
  private queue: TrackedEvent[] = [];
  private perIssue = new Map<string, { windowStart: number; count: number }>();
  private timer: NodeJS.Timeout;

  constructor(private readonly options: TrackerOptions) {
    this.timer = setInterval(() => void this.flush(), options.flushIntervalMs);
    this.timer.unref(); // never keep the process alive just to report
  }

  captureException(error: unknown, context: Record<string, unknown> = {}, tags: Record<string, string> = {}): void {
    try {
      const err = error instanceof Error ? error : new Error(String(error));
      const frames = parseFrames(err);
      const fp = fingerprint(err.name, frames);
      if (!this.allow(fp)) return;
      this.queue.push({
        fingerprint: fp,
        type: err.name,
        message: err.message,
        stack: frames,
        release: this.options.release,
        environment: this.options.environment,
        timestamp: new Date().toISOString(),
        tags,
        context: scrub(context) as Record<string, unknown>,
      });
    } catch {
      // Reporting must never throw into application code.
    }
  }

  installGlobalHandlers(): void {
    process.on("unhandledRejection", (reason) => this.captureException(reason, {}, { handled: "no" }));
    process.on("uncaughtException", async (error) => {
      this.captureException(error, {}, { handled: "no", fatal: "yes" });
      await this.flush();
      process.exit(1); // state is unknown after an uncaught exception
    });
  }

  async flush(): Promise<void> {
    if (this.queue.length === 0) return;
    const batch = this.queue.splice(0, this.queue.length);
    try {
      await fetch(this.options.endpoint, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(batch),
        signal: AbortSignal.timeout(2_000),
      });
    } catch {
      // Drop the batch: an unreachable tracker must not become an outage.
    }
  }

  private allow(fp: string): boolean {
    const now = Date.now();
    const entry = this.perIssue.get(fp);
    if (!entry || now - entry.windowStart > 60_000) {
      this.perIssue.set(fp, { windowStart: now, count: 1 });
      return true;
    }
    entry.count++;
    return entry.count <= this.options.maxEventsPerIssuePerMinute;
  }
}
```

El servicio conecta el rastreador una sola vez al arrancar, y los gestores informan de los errores que no esperaban mientras siguen devolviéndole una respuesta sensata a quien llama. Los resultados esperados, como una tarjeta rechazada, no son excepciones que rastrear.

```typescript
class PaymentDeclinedError extends Error {
  override name = "PaymentDeclinedError";
}

interface CheckoutRequest { cartId: string; customerId: string; traceId: string; paymentToken: string }
interface CheckoutResponse { status: number; body: { message: string; orderId?: string } }

const tracker = new ExceptionTracker({
  endpoint: "https://errors.internal.example/api/events",
  release: process.env.RELEASE_SHA ?? "unknown",
  environment: process.env.DEPLOY_ENV ?? "development",
  maxEventsPerIssuePerMinute: 20,
  flushIntervalMs: 5_000,
});
tracker.installGlobalHandlers();

async function handleCheckout(request: CheckoutRequest): Promise<CheckoutResponse> {
  try {
    const orderId = await placeOrder(request.cartId, request.paymentToken);
    return { status: 201, body: { message: "Order placed", orderId } };
  } catch (error) {
    if (error instanceof PaymentDeclinedError) {
      return { status: 402, body: { message: "Your card was declined" } }; // business outcome, not a bug
    }
    tracker.captureException(
      error,
      { cartId: request.cartId, customerId: request.customerId, paymentToken: request.paymentToken },
      { service: "checkout", route: "POST /checkout", traceId: request.traceId },
    );
    return { status: 500, body: { message: "Something went wrong. Please try again." } };
  }
}

declare function placeOrder(cartId: string, paymentToken: string): Promise<string>;
```

La clave `paymentToken` coincide con el patrón del depurador, así que nunca sale del proceso. La etiqueta `traceId` permite a una persona ingeniera saltar del issue al trace completo de la petición. El campo `release` permite al rastreador decir «visto por primera vez en `a41f9c2`», que suele ser la ruta más rápida hacia el cambio culpable.

## Cuándo usarlo

- Ejecutas código en producción al que no puedes conectarle un depurador: servidores, funciones serverless, navegadores, apps móviles.
- Varios servicios o equipos comparten una plataforma, y los errores necesitan llegar automáticamente al responsable correcto.
- Despliegas a menudo y quieres saber en minutos si una entrega introdujo una excepción nueva, por ejemplo durante un [Lanzamiento canario](../lanzamiento-canario/).
- Los fallos raros importan: un bug que afecta un checkout de cada diez mil es invisible en las métricas agregadas pero cuesta dinero real.
- Entregas código del lado del cliente (apps de una sola página, apps móviles) donde la única evidencia de un fallo es lo que comunica el cliente.

## Cuándo no usarlo

- Como reemplazo de las métricas y las alertas sobre la salud de cara a las personas usuarias. Un rastreador te dice qué se rompió; un [Objetivo de nivel de servicio](../objetivo-de-nivel-de-servicio/) te dice si las personas usuarias están sufriendo lo suficiente para actuar ya.
- Para los resultados esperados: fallos de validación, pagos rechazados, `404 Not Found` para recursos desconocidos. Informar de ellos entierra los bugs reales y entrena a la gente a ignorar el rastreador.
- Como tu sistema de logs. Los eventos de excepción son muestras de fallos, no un registro completo de lo que hizo el sistema; conserva el [Registro estructurado](../registro-estructurado/) para eso.
- En entornos regulados donde no puedes garantizar el depurado y el rastreador guardaría datos sensibles fuera de los límites aprobados. Alójalo tú mismo, o restringe lo que envías, antes de activarlo.
- Para scripts internos diminutos donde la persona que ejecuta el script lee de todos modos el stack trace en la terminal.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Convierte millones de líneas de error en una lista corta de issues distintos | Las heurísticas de agrupación a veces mezclan bugs distintos o parten un bug en muchos issues |
| Captura el contexto de depuración en el momento del fallo | Otro sistema que operar o pagar, con costes por evento a escala |
| Ata cada issue a la entrega que lo introdujo | Riesgo de filtrar secretos o datos personales si el depurado está incompleto |
| Detecta automáticamente las regresiones y los issues nuevos después de los despliegues | Los servicios ruidosos pueden agotar las cuotas y ahogar los issues reales |
| Dirige los errores a los equipos dueños en lugar de a un canal compartido | Necesita disciplina de triaje; un rastreador sin triaje se convierte en otra bandeja ignorada |

La tensión central está entre la completitud y la atención. Quieres capturar cada excepción inesperada, porque la rara a menudo es la cara. Pero cada issue en el rastreador compite por la atención de una persona, y una bandeja con tres mil issues sin resolver no es mejor que un archivo de log. Resuélvelo siendo estricto sobre lo que cuenta como excepción (los resultados esperados del negocio no cuentan), haciendo triaje de los issues nuevos como haces con los bugs e ignorando de forma explícita, con una razón, los que decidas tolerar.

## Notas de implementación

- **Sube los source maps y los símbolos en el build.** Haz que el [Pipeline de despliegue](../pipeline-de-despliegue/) suba los source maps o los símbolos de depuración etiquetados con el identificador de la entrega. Los stack traces ilegibles son la razón más común por la que los equipos abandonan un rastreador.
- **Etiqueta cada evento con la entrega.** Usa el SHA del commit o el número de build, el mismo identificador que usa tu sistema de despliegue. Esto habilita «nuevo en esta entrega» y la detección de regresiones.
- **Personaliza la agrupación cuando se porte mal.** Las excepciones lanzadas desde una función auxiliar compartida (un cliente HTTP genérico, por ejemplo) a menudo se agrupan juntas aunque sus causas difieran. La mayoría de los rastreadores te permiten añadir partes personalizadas a la huella, como el nombre del servicio de arriba.
- **Enlaza a los traces y a los logs.** Pon el identificador del trace en cada evento, y el identificador del issue en la línea de log, para que las personas ingenieras puedan moverse entre herramientas.
- **Sal después de las excepciones no capturadas.** En Node.js, la documentación de `process.on("uncaughtException")` advierte que después el proceso queda en un estado indefinido. Informa, vacía el búfer y sal; deja que tu gestor de procesos lo reinicie.
- **Limita la tasa en el cliente y en el servidor.** Un bucle cerrado que lanza excepciones no debe saturar la red ni tu cuota. El ejemplo pone un tope de eventos por issue por minuto; el servidor también debería hacer cumplir sus propios límites.
- **Depura por omisión.** Usa una lista de exclusión para las claves obvias, y prefiere una lista de permitidos para los cuerpos de las peticiones. Comprueba lo que de verdad llega al rastreador, porque aparecen campos nuevos sin que nadie decida enviarlos.
- **Dirige por propiedad.** Asocia servicios, rutas de código o prefijos de URL con equipos para que los issues se asignen automáticamente.
- **Prueba la integración.** Añade un endpoint oculto o un comando que lance una excepción conocida en cada entorno, y comprueba que llegue agrupada, simbolizada y depurada.
- **Alimenta el bucle de aprendizaje.** Los incidentes grandes a menudo empiezan como un issue del rastreador; enlaza el issue en el [Postmortem sin culpa](../postmortem-sin-culpa/).

## Usos conocidos

- Sentry, un rastreador de errores de código abierto y alojado con SDKs para la mayoría de los lenguajes, agrupa los eventos en issues por huella y admite la subida de source maps.
- Rollbar, Bugsnag, Honeybadger y Airbrake ofrecen seguimiento de excepciones alojado para aplicaciones web, de servidor y móviles.
- Firebase Crashlytics ofrece informe de fallos para apps de Android e iOS.
- Microsoft Application Insights (parte de Azure Monitor) recopila y agrupa las excepciones de las aplicaciones instrumentadas.
- OpenTelemetry define convenciones semánticas para registrar las excepciones en spans y logs, para que el seguimiento pueda construirse sobre instrumentación neutral respecto al proveedor.
- Los sistemas operativos de escritorio incluyen [informadores de fallos](https://en.wikipedia.org/wiki/Crash_reporter), como Windows Error Reporting, que recopilan y clasifican los fallos de millones de máquinas.

## Patrones relacionados

- [Agregación de registros](../agregación-de-registros/): guarda todo lo que dice el sistema; el seguimiento de excepciones extrae y agrupa los fallos que necesitan a una persona.
- [Registro estructurado](../registro-estructurado/): hace consultables las líneas de log; un evento del rastreador es un registro más rico y deduplicado de una clase de línea de log.
- [Métricas de aplicación](../métricas-de-aplicación/): cuentan los errores en conjunto; el rastreador explica qué errores y por qué.
- [Trazado distribuido](../trazado-distribuido/): muestra el camino de la petición que falló; enlaza los issues y los traces en ambas direcciones.
- [Objetivo de nivel de servicio](../objetivo-de-nivel-de-servicio/): decide si los errores están afectando a las personas usuarias lo suficiente para llamar a alguien; el rastreador ayuda a encontrar la causa.
- [Lanzamiento canario](../lanzamiento-canario/): los issues nuevos en el grupo canario son una señal fuerte para detener un despliegue.
- [Monitorización de extremos de salud](../monitorización-de-extremos-de-salud/): informa de si una instancia está viva; el rastreador informa de qué salió mal dentro de ella.
- [Postmortem sin culpa](../postmortem-sin-culpa/): usa los datos del rastreador para reconstruir qué pasó y cuándo.

## Referencias y lecturas adicionales

- Chris Richardson, «Pattern: Exception tracking», microservices.io. <https://microservices.io/patterns/observability/exception-tracking.html>
- Chris Richardson, *Microservices Patterns*, Manning, 2018. El capítulo 11, «Developing production-ready services», cubre los patrones de observabilidad, entre ellos el seguimiento de excepciones. <https://www.manning.com/books/microservices-patterns>
- Michael T. Nygard, *Release It! Design and Deploy Production-Ready Software*, 2.ª edición, Pragmatic Bookshelf, 2018. <https://pragprog.com/titles/mnee2/release-it-second-edition/>
- Documentación de Sentry, «Issue Grouping». <https://docs.sentry.io/concepts/data-management/event-grouping/>
- Documentación de Sentry, «Source Maps» para JavaScript. <https://docs.sentry.io/platforms/javascript/sourcemaps/>
- OpenTelemetry, «Semantic conventions for exceptions». <https://opentelemetry.io/docs/specs/semconv/exceptions/>
- Documentación de Node.js, «Event: 'uncaughtException'». <https://nodejs.org/api/process.html#event-uncaughtexception>
- Betsy Beyer, Chris Jones, Jennifer Petoff y Niall Richard Murphy (editores), *Site Reliability Engineering*, O'Reilly, 2016, capítulo 6, «Monitoring Distributed Systems». <https://sre.google/sre-book/monitoring-distributed-systems/>
- Wikipedia, «Crash reporter». <https://en.wikipedia.org/wiki/Crash_reporter>
