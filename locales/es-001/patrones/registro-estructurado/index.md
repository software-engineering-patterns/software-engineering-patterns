---
title: Registro estructurado
slug: registro-estructurado
category: devops
kind: pattern
summary: Emite cada evento de log como un registro legible por máquinas con campos con nombre, nombres consistentes y contexto adjunto, en lugar de una oración en texto libre.
aliases:
  - Registro semántico
  - Eventos estructurados
  - Structured Logging
  - Semantic logging
  - Structured events
tags:
  - observability
  - logging
  - opentelemetry
  - operations
related:
  - agregación-de-registros
  - rastreo-distribuido
  - identificador-de-correlación
  - métricas-de-aplicación
  - seguimiento-de-excepciones
  - pista-de-auditoría
  - chasis-de-microservicios
---
# Registro estructurado

## Resumen

El registro estructurado escribe cada evento de log como un registro de campos de clave y valor, por lo general un objeto JSON por línea, en lugar de una oración formateada. El mensaje se queda corto y constante ("payment declined"), y los detalles variables se vuelven campos con nombre y con tipo (`order.id`, `amount_cents`, `decline_code`, `trace_id`). Así, las máquinas pueden filtrar, agrupar y agregar los logs de forma confiable, y las personas siguen teniendo un mensaje legible.

## También conocido como

Registro semántico (Semantic logging), eventos estructurados (Structured events), o "eventos anchos" (wide events) cuando cada registro lleva deliberadamente muchos campos. El registro con plantillas de mensaje (como en Serilog) es una variante que conserva una plantilla legible por personas y captura los marcadores de posición como campos.

## Intención

Hacer que cada evento de log se pueda consultar por sus propiedades, con nombres de campos consistentes entre servicios, para que los logs puedan responder preguntas precisas sin un análisis de texto frágil.

## Problema

Un servicio de pedidos registra así:

```text
2026-11-03 14:05:12 ERROR Order 81723 failed for customer c-4471 (3 lines): PaymentDeclined: insufficient funds
2026-11-03 14:05:13 INFO Placed order #81724 for c-9012 in 182ms
```

Una gerente de producto pregunta cuántos pedidos fallaron ayer por fondos insuficientes, desglosados por número de líneas. Escribes una expresión regular para sacar de la primera línea el ID del pedido, el cliente, el número de líneas y la razón. Funciona hasta que alguien cambia el mensaje a "Order 81725 could not be placed", o hasta que el equipo de pagos registra "declined (insufficient_funds)" en otro servicio. La segunda línea usa `#` antes del ID del pedido y pone la duración al final, así que la misma pregunta sobre la latencia necesita otra expresión regular. Las marcas de tiempo no tienen zona horaria.

Cada pregunta se vuelve un proyecto de análisis de texto, y cada cambio de redacción rompe en silencio los tableros y las alertas que dependen del texto. Mientras tanto, el sistema de [Agregación de registros](../agregación-de-registros/) por el que pagas solo puede ofrecer búsqueda de texto completo sobre oraciones.

## Contexto y fuerzas

- **Tanto las personas como las máquinas leen los logs.** Las personas quieren un mensaje legible durante un incidente; las herramientas quieren campos estables para filtrar y contar.
- **Las instrucciones de log cambian constantemente.** Quienes desarrollan reescriben los mensajes con libertad, lo que rompe cualquier cosa que los analice.
- **El contexto está disperso.** El manejador de la petición conoce el trace ID y al usuario; el repositorio tres llamadas más abajo conoce el tiempo del SQL. Cada línea de log debería llevar ambas cosas sin pasar parámetros por todos lados.
- **La consistencia abarca equipos.** `orderId`, `order_id` y `order.id` en tres servicios hacen miserables las consultas entre servicios.
- **El volumen y el costo importan.** Agregar campos aumenta los bytes; dejarlos fuera obliga después a adivinar de forma cara.
- **Los datos sensibles se esconden en el contexto.** Los enfoques genéricos de "registra todo sobre la petición" capturan contraseñas, tokens y [datos personales](https://en.wikipedia.org/wiki/Personal_data).

## Solución

Trata un evento de log como datos, no como prosa. Cada evento tiene:

- **Un mensaje constante** (el "cuerpo") que nombra lo que pasó, sin valores interpolados.
- **Una marca de tiempo** en UTC con precisión de fracciones de segundo, y **una severidad** con un nombre y un número.
- **Atributos**: campos con nombre y con tipo para todo lo variable del evento.
- **Contexto**: campos heredados del ámbito que lo rodea, como los IDs de trace y de span del [Rastreo distribuido](../rastreo-distribuido/), el ID de la petición, el tenant y la operación.
- **Recurso**: campos que describen al emisor, como el nombre del servicio, la versión, el ambiente y el host.

El Logs Data Model de OpenTelemetry formaliza esta forma con campos llamados Timestamp, SeverityText, SeverityNumber, Body, Attributes, Resource, TraceId y SpanId. Adoptarlo, o un esquema como el Elastic Common Schema, te da un vocabulario compartido entre lenguajes y equipos.

Los participantes son:

- **Logger**: la API a la que llama el código de la aplicación, que acepta un mensaje y un mapa de campos.
- **Contexto ligado**: campos adjuntos a una instancia de logger (un "logger hijo") o a la ejecución asíncrona actual, que se mezclan automáticamente en cada evento.
- **Serializador**: convierte los errores, las fechas y los objetos del dominio en formas de campo estables, y oculta las claves sensibles.
- **Destino**: escribe el registro codificado, por lo general una línea JSON en la salida estándar, para que un agente lo recolecte.
- **Esquema**: los nombres y los tipos de campos acordados, que se hacen cumplir por convención, revisión de código o reglas de lint.

El registro estructurado trata de la forma de cada evento en el origen. La [Agregación de registros](../agregación-de-registros/) trata de a dónde van los eventos y cómo se guardan. Son independientes, pero cada uno hace al otro mucho más valioso.

## Estructura

```mermaid
flowchart LR
    H[Request handler] -->|binds trace_id, order.id| CTX[Async context]
    H --> CL[Child logger<br/>component=checkout]
    R[Repository deeper in call stack] --> CL2[Child logger<br/>component=inventory-client]
    CL --> E[Event builder]
    CL2 --> E
    CTX --> E
    RES[Resource: service.name, version, env] --> E
    E --> SER[Serialize errors, redact keys]
    SER --> OUT[One JSON line on stdout]
    OUT --> AGG[Collector and log store]
```

El manejador de la petición liga una sola vez los campos del ámbito de la petición al contexto asíncrono. Cada componente crea un logger hijo con sus propios campos estáticos. Cuando cualquier código registra, el constructor de eventos mezcla los campos del recurso, los del contexto, los del logger y los atributos del sitio de llamada, serializa los errores en una forma estándar y escribe una línea JSON. Las herramientas de más adelante nunca analizan una oración; leen campos.

## Ejemplo

En producción normalmente usarías una biblioteca establecida como pino para Node.js; implementa este patrón con un rendimiento excelente. El logger compacto de abajo muestra la mecánica esencial en Node.js con TypeScript: niveles de severidad con los números de severidad de OpenTelemetry, loggers hijos, contexto de la petición llevado a través de `await` por `AsyncLocalStorage`, serialización de errores y ocultamiento por clave.

```typescript
import { AsyncLocalStorage } from "node:async_hooks";

type Level = "debug" | "info" | "warn" | "error";
type Fields = Readonly<Record<string, unknown>>;

// Severity numbers from the OpenTelemetry Logs Data Model.
const SEVERITY: Record<Level, number> = { debug: 5, info: 9, warn: 13, error: 17 };
const SENSITIVE_KEY = /(password|authorization|token|secret|card_number|cvv)/i;

const logContext = new AsyncLocalStorage<Fields>();

export function withLogContext<T>(fields: Fields, work: () => T): T {
  return logContext.run({ ...logContext.getStore(), ...fields }, work);
}

function serializeValue(key: string, value: unknown): Fields {
  if (SENSITIVE_KEY.test(key)) return { [key]: "[REDACTED]" };
  if (value instanceof Error) {
    return {
      "exception.type": value.name,
      "exception.message": value.message,
      "exception.stacktrace": value.stack,
    };
  }
  if (value instanceof Date) return { [key]: value.toISOString() };
  return value === undefined ? {} : { [key]: value };
}

export class Logger {
  constructor(
    private readonly bound: Fields,
    private readonly minLevel: Level = "info",
    private readonly sink: (line: string) => void = (line) => process.stdout.write(`${line}\n`),
  ) {}

  child(fields: Fields): Logger {
    return new Logger({ ...this.bound, ...fields }, this.minLevel, this.sink);
  }

  debug(message: string, fields?: Fields): void { this.emit("debug", message, fields); }
  info(message: string, fields?: Fields): void { this.emit("info", message, fields); }
  warn(message: string, fields?: Fields): void { this.emit("warn", message, fields); }
  error(message: string, fields?: Fields): void { this.emit("error", message, fields); }

  private emit(level: Level, message: string, fields: Fields = {}): void {
    if (SEVERITY[level] < SEVERITY[this.minLevel]) return;
    const attributes = Object.entries(fields).reduce<Record<string, unknown>>(
      (acc, [key, value]) => Object.assign(acc, serializeValue(key, value)),
      {},
    );
    const record = {
      ...this.bound,
      ...logContext.getStore(),
      ...attributes,
      // Reserved fields last so call sites cannot overwrite them.
      timestamp: new Date().toISOString(),
      level,
      severity_number: SEVERITY[level],
      message,
    };
    this.sink(JSON.stringify(record));
  }
}
```

El servicio de pedidos crea un logger raíz al arrancar, liga el contexto de la petición en el manejador y registra desde cualquier lugar debajo de él:

```typescript
interface OrderLine { sku: string; quantity: number }
interface PlaceOrderRequest { orderId: string; customerId: string; traceId: string; lines: OrderLine[] }

class PaymentDeclinedError extends Error {
  constructor(public readonly declineCode: string) {
    super(`payment declined: ${declineCode}`);
    this.name = "PaymentDeclinedError";
  }
}

declare function reserve(sku: string, quantity: number): Promise<void>;
declare function charge(orderId: string, customerId: string): Promise<void>;

const rootLogger = new Logger({
  "service.name": "order-service",
  "service.version": "3.12.0",
  "deployment.environment": "production",
});

async function reserveInventory(lines: readonly OrderLine[]): Promise<void> {
  const log = rootLogger.child({ component: "inventory-client" });
  for (const line of lines) {
    log.debug("reserving line", { sku: line.sku, quantity: line.quantity }); // dropped at info level
    await reserve(line.sku, line.quantity);
  }
  log.info("inventory reserved", { "order.line_count": lines.length }); // still carries trace_id and order.id
}

export async function placeOrder(request: PlaceOrderRequest): Promise<void> {
  await withLogContext({ trace_id: request.traceId, "order.id": request.orderId }, async () => {
    const log = rootLogger.child({ component: "checkout" });
    const startedAt = performance.now();
    log.info("order received", { "customer.id": request.customerId, "order.line_count": request.lines.length });

    try {
      await reserveInventory(request.lines);
      await charge(request.orderId, request.customerId);
      log.info("order placed", { duration_ms: Math.round(performance.now() - startedAt) });
    } catch (error) {
      log.error("order placement failed", {
        error,
        decline_code: error instanceof PaymentDeclinedError ? error.declineCode : undefined,
        "order.line_count": request.lines.length,
        duration_ms: Math.round(performance.now() - startedAt),
      });
      throw error;
    }
  });
}
```

Ahora un pago rechazado produce una línea como esta (partida aquí para leerla mejor):

```json
{"service.name":"order-service","service.version":"3.12.0","deployment.environment":"production",
 "component":"checkout","trace_id":"4bf92f3577b34da6a3ce929d0e0e4736","order.id":"81723",
 "exception.type":"PaymentDeclinedError","exception.message":"payment declined: insufficient_funds",
 "exception.stacktrace":"PaymentDeclinedError: payment declined: ...","decline_code":"insufficient_funds",
 "order.line_count":3,"duration_ms":412,"timestamp":"2026-11-03T14:05:12.381Z","level":"error","severity_number":17,
 "message":"order placement failed"}
```

La pregunta de la gerente de producto se vuelve una consulta: `message = "order placement failed" AND decline_code = "insufficient_funds"`, agrupada por `order.line_count`. Reescribir el mensaje en el código ahora es un cambio visible a una constante, y los campos de los que dependen las consultas se quedan en su lugar. Fíjate en cómo `reserveInventory` registró `trace_id` y `order.id` sin recibirlos como parámetros; el contexto asíncrono los llevó.

## Cuándo usarlo

- Los logs se envían a un almacén central y las herramientas los buscan, filtran o agregan, en lugar de solo leerse en una terminal.
- Registra más de un servicio o equipo, y quieres que funcionen las consultas entre servicios.
- Quieres pasar de un trace, una alerta o un reporte de error a los eventos de log exactos de esa petición.
- Derivas conteos, tableros o alertas de los eventos de log y necesitas que sobrevivan a los cambios de redacción de los mensajes.
- Necesitas un ocultamiento confiable, porque los campos sensibles son más fáciles de quitar por clave que buscando patrones en oraciones.

## Cuándo no usarlo

- Para una herramienta de línea de comandos de vida corta cuya única lectora es la persona que la corre; el texto simple y amigable es mejor, aunque una bandera `--json` es un buen extra.
- Cuando te serviría mejor una métrica. Si solo vas a contar un evento, un contador de las [Métricas de aplicación](../métricas-de-aplicación/) es más barato que millones de registros estructurados.
- Como sustituto de una [Pista de auditoría](../pista-de-auditoría/). Los logs estructurados son cómodos para preguntas parecidas a las de auditoría, pero les faltan las garantías de durabilidad, integridad y retención que necesita el cumplimiento.
- Para volcar cuerpos completos de peticiones o respuestas "por si acaso". La estructura no hace que registrar en masa sea barato ni seguro.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Filtrado, agrupación y agregación confiables por campo | La salida en bruto es menos agradable de leer sin un formateador |
| Cambiar la redacción de un mensaje ya no rompe los tableros | Requiere ponerse de acuerdo en los nombres de los campos entre equipos |
| El contexto (trace ID, tenant) se adjunta automáticamente | Los registros son más grandes que las líneas de texto escuetas |
| Saltos limpios entre logs, traces y errores | Es fácil registrar de más campos de alta cardinalidad o sensibles |
| El ocultamiento por clave es sencillo y confiable | La serialización agrega algo de costo de CPU en los caminos calientes |

La tensión central está entre la riqueza y la disciplina. El registro estructurado te tienta a adjuntarlo todo, y los eventos anchos con muchos campos a menudo son justo lo que necesitas para depurar una falla desconocida. Pero los campos sin disciplina producen nombres inconsistentes, almacenamiento que se infla y datos personales filtrados. La resolución es un esquema compartido pequeño para los campos comunes (servicio, trace, petición, usuario o tenant, error), el hábito de revisar los campos nuevos, el ocultamiento aplicado en el logger mismo y libertad para que los equipos agreguen campos de dominio bajo su propio espacio de nombres.

## Notas de implementación

- **Mantén constantes los mensajes.** Pon los datos variables en campos. Las reglas de lint pueden marcar las plantillas literales que se pasan como mensaje.
- **Usa una biblioteca establecida.** pino, Serilog, `log/slog` de Go, structlog de Python y Logback con un codificador JSON manejan bien el rendimiento, la serialización y los niveles.
- **Adopta una convención de nombres.** Las convenciones semánticas de OpenTelemetry usan nombres con puntos como `service.name` y `exception.message`; elige una convención y aplícala en todos lados.
- **Lleva el contexto de forma implícita.** Usa `AsyncLocalStorage` en Node.js, los scopes en Serilog y en Microsoft.Extensions.Logging, o loggers ligados al contexto en otros lados, para que el contexto no dependa de que cada función pase un logger.
- **Correlaciona con los traces.** Incluye `trace_id` y `span_id` en cada evento; los puentes de logs de OpenTelemetry pueden hacerlo automáticamente.
- **Serializa los errores de forma consistente.** El tipo, el mensaje y el stack en campos fijos permiten que el [Seguimiento de excepciones](../seguimiento-de-excepciones/) y las consultas agrupen correctamente las fallas.
- **Formatea bonito para las personas en local.** Emite siempre JSON, y pásalo por un formateador en desarrollo en lugar de cambiar de formato según el ambiente.
- **Prueba la forma.** Inyecta el destino, como lo hace el ejemplo, y haz aserciones sobre los registros analizados en pruebas unitarias para los eventos importantes.

## Usos conocidos

- pino, winston y Bunyan dan registro estructurado en JSON para Node.js.
- Serilog popularizó las plantillas de mensaje con propiedades capturadas en .NET, y Microsoft.Extensions.Logging soporta el registro estructurado mediante plantillas de mensaje y scopes.
- Go agregó el paquete `log/slog` para el registro estructurado a su biblioteca estándar en Go 1.21.
- structlog de Python y Logback de Java con codificadores JSON son comunes en sus ecosistemas.
- El Logs Data Model de OpenTelemetry y el Elastic Common Schema definen esquemas de campos compartidos que usan muchos proveedores.
- El protocolo syslog (RFC 5424) incluye un elemento STRUCTURED-DATA, una forma estandarizada temprana de campos de log estructurados.

## Patrones relacionados

- [Agregación de registros](../agregación-de-registros/): junta de forma central los eventos estructurados; el registro estructurado decide cómo se ve cada evento.
- [Rastreo distribuido](../rastreo-distribuido/): da los IDs de trace y de span que los eventos estructurados llevan para la correlación.
- [Identificador de correlación](../identificador-de-correlación/): uno de los campos más importantes que ligar al contexto de registro.
- [Métricas de aplicación](../métricas-de-aplicación/): la mejor herramienta cuando solo necesitas conteos y tasas.
- [Seguimiento de excepciones](../seguimiento-de-excepciones/): depende de campos de error serializados de forma consistente.
- [Pista de auditoría](../pista-de-auditoría/): una garantía más fuerte para los registros de eventos críticos del negocio.
- [Chasis de microservicios](../chasis-de-microservicios/): un buen lugar para estandarizar el logger, el esquema y la vinculación del contexto en cada servicio.

## Referencias y lecturas adicionales

- OpenTelemetry, especificación "Logs Data Model". <https://opentelemetry.io/docs/specs/otel/logs/data-model/>
- OpenTelemetry, conceptos de "Logs". <https://opentelemetry.io/docs/concepts/signals/logs/>
- OpenTelemetry, "Semantic Conventions". <https://opentelemetry.io/docs/specs/semconv/>
- Elastic, "Elastic Common Schema (ECS) Reference". <https://www.elastic.co/guide/en/ecs/current/index.html>
- Jonathan Amsterdam, "Structured Logging with slog", The Go Blog, 2023. <https://go.dev/blog/slog>
- Microsoft, "Logging in C#", documentación de .NET. <https://learn.microsoft.com/en-us/dotnet/core/extensions/logging/overview>
- Documentación de pino. <https://getpino.io/>
- Documentación de Node.js, "Asynchronous context tracking". <https://nodejs.org/api/async_context.html>
- OWASP, "Logging Cheat Sheet". <https://cheatsheetseries.owasp.org/cheatsheets/Logging_Cheat_Sheet.html>
- Charity Majors, Liz Fong-Jones y George Miranda, *Observability Engineering*, O'Reilly, 2022.
- Wikipedia, "Logging (computing)". <https://en.wikipedia.org/wiki/Logging_(computing)>
