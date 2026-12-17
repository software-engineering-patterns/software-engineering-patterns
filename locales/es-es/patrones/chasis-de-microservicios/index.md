---
title: Chasis de microservicios
slug: chasis-de-microservicios
category: microservices
kind: pattern
summary: Pon la fontanería transversal que necesita cada servicio (configuración, registro, revisiones de salud, métricas, trazado, apagado) en un framework compartido para que el código del servicio pueda enfocarse en la lógica de negocio.
aliases:
  - Chasis de servicio
  - Valores por defecto del servicio
  - Microservice Chassis
  - Service Chassis
  - Service Defaults
tags:
  - microservices
  - cross-cutting-concerns
  - observability
  - platform-engineering
related:
  - plantilla-de-servicio
  - configuración-externalizada
  - monitorización-de-extremos-de-salud
  - trazado-distribuido
  - agregación-de-registros
  - métricas-de-aplicación
  - sidecar
  - malla-de-servicios
---
# Chasis de microservicios

## Resumen

Un chasis de microservicios es una biblioteca o un framework sobre el que se construye cada servicio, y que gestiona los [asuntos transversales](https://en.wikipedia.org/wiki/Cross-cutting_concern) que comparten todos los servicios: cargar la configuración, el registro estructurado, las revisiones de salud, las métricas, la propagación de trazas y el apagado ordenado. Los equipos escriben la lógica de negocio; el chasis aporta la fontanería, de forma consistente y actualizable, como una dependencia ordinaria.

## También conocido como

Chasis de servicio (Service Chassis). Algunas plataformas llaman a la misma idea «valores por defecto del servicio» (service defaults; por ejemplo, el proyecto ServiceDefaults de .NET Aspire).

## Intención

Hacer que arrancar y operar un servicio nuevo sea barato y uniforme empaquetando una sola vez el código de infraestructura repetitivo, para que cada servicio obtenga el mismo comportamiento operativo y las mejoras les lleguen a todos mediante un cambio de versión.

## Problema

Tu empresa tiene 40 servicios y añade unos cuantos al mes. Cada uno necesita el mismo puñado de cosas antes de poder ir a producción: leer la configuración de variables de entorno y de un almacén de secretos, registrar JSON con un ID de solicitud, exponer `/health/live` y `/health/ready`, publicar recuentos y latencias de solicitudes, pasar los encabezados de trazado a las llamadas posteriores y drenar las solicitudes en vuelo al apagarse.

Sin código compartido, cada equipo escribe esto por su cuenta. Terminas con 40 formatos de registro ligeramente distintos, así que las consultas en tu plataforma de registros necesitan casos especiales. La mitad de los servicios olvidan propagar los encabezados de trazado, así que las trazas se rompen a la mitad. Tres servicios se caen ante `SIGTERM` sin terminar las solicitudes, y cada despliegue produce una ráfaga de errores. Cuando el equipo de seguridad te pide dejar de registrar los encabezados de autorización, abres 40 pull requests.

El coste no es solo el esfuerzo duplicado. Es que el comportamiento operativo de tu flota es tan bueno como su servicio menos cuidadoso, y mejorarlo es un proyecto en lugar de una actualización de dependencias.

## Contexto y fuerzas

- **Cada servicio necesita la misma fontanería.** La lista de asuntos es larga, y hacer bien cada uno requiere conocimiento real (gestión de señales, formatos de contexto de trazado, nombres de métricas).
- **La consistencia tiene valor en toda la flota.** Los registros, las métricas y los extremos de salud uniformes hacen mucho más fáciles los paneles, las alertas y el trabajo de guardia.
- **Los equipos quieren autonomía.** Un framework pesado y con opiniones fuertes puede sentirse como una jaula y frenar a los equipos.
- **El código compartido acopla a los servicios.** Una publicación del chasis que rompe compatibilidad puede forzar actualizaciones coordinadas, que es justo lo que los microservicios buscan evitar.
- **Las flotas políglotas multiplican el trabajo.** Un chasis es por lenguaje; tres lenguajes significan tres chasis que construir y mantener.
- **Algunos asuntos pueden salir del proceso.** Un [Sidecar](../sidecar/) o una [Malla de servicios](../malla-de-servicios/) pueden gestionar los asuntos a nivel de tráfico sin ninguna biblioteca.

## Solución

Construye (o adopta) un framework por lenguaje que cada servicio use como su base. El chasis es dueño del arranque y el apagado, y expone ganchos pequeños y bien nombrados para las partes que varían: las rutas, las dependencias que revisar para la disponibilidad y la configuración específica del servicio.

Participantes típicos:

- **Biblioteca del chasis**: versionada y publicada en tu registro de paquetes. Proporciona la carga de la configuración, un logger, un registro de métricas, el trazado, los extremos de salud, la gestión de errores y la gestión del ciclo de vida.
- **Código del servicio**: registra las rutas y las revisiones de disponibilidad, y lee configuración tipada. Nunca analiza variables de entorno ni instala manejadores de señales por sí mismo.
- **Convenciones de la plataforma**: el chasis codifica acuerdos con la plataforma, como en qué puerto escuchar, las rutas de los extremos de salud, los nombres de los campos de registro y el periodo de gracia del apagado.

Chris Richardson lista los asuntos típicos como la [Configuración externalizada](../configuración-externalizada/), el registro, las revisiones de salud, las métricas, el [Trazado distribuido](../trazado-distribuido/) y el descubrimiento de servicios. En la práctica, un chasis a menudo es un framework existente (Spring Boot, Micronaut, Quarkus, Go kit) más una capa delgada de la empresa que fija tus valores por defecto.

## Estructura

```mermaid
flowchart TB
    subgraph svc["Inventory service process"]
        code["Business logic: routes, domain code"]
        subgraph chassis["Chassis library (versioned dependency)"]
            cfg["Typed configuration"]
            log["Structured logger + request context"]
            met["Metrics registry"]
            hc["Health endpoints"]
            life["Startup and graceful shutdown"]
        end
        code --> chassis
    end
    chassis --> logs[(Log platform)]
    chassis --> mon[(Metrics backend)]
    lb[Load balancer / orchestrator] --> hc
```

El código del servicio está encima del chasis y lo llama. El chasis le habla al mundo exterior en nombre del servicio: envía los registros y las métricas, responde las sondas de salud del orquestador y gestiona las señales de terminación. Actualizar la versión del chasis cambia todo este comportamiento sin tocar el código de negocio.

## Ejemplo

Aquí hay un chasis compacto para servicios de Node.js, escrito solo con la biblioteca estándar. Carga y valida la configuración, crea un logger JSON que incluye automáticamente el ID de la solicitud mediante `AsyncLocalStorage`, cuenta las solicitudes, sirve los extremos de salud y drena las conexiones ante `SIGTERM`.

```typescript
import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import { AsyncLocalStorage } from "node:async_hooks";
import { randomUUID } from "node:crypto";

type Level = "debug" | "info" | "warn" | "error";
const requestContext = new AsyncLocalStorage<{ requestId: string }>();

export interface Logger {
  log(level: Level, message: string, fields?: Record<string, unknown>): void;
}

function createLogger(service: string, version: string): Logger {
  return {
    log(level, message, fields = {}) {
      const ctx = requestContext.getStore();
      process.stdout.write(
        JSON.stringify({ ts: new Date().toISOString(), level, service, version, requestId: ctx?.requestId, message, ...fields }) + "\n",
      );
    },
  };
}

export type ConfigSpec<T> = { [K in keyof T]: (raw: string | undefined) => T[K] };

export const env = {
  string: (fallback?: string) => (raw: string | undefined): string => {
    const value = raw ?? fallback;
    if (value === undefined) throw new Error("missing required setting");
    return value;
  },
  int: (fallback?: number) => (raw: string | undefined): number => {
    const value = raw === undefined ? fallback : Number.parseInt(raw, 10);
    if (value === undefined || Number.isNaN(value)) throw new Error("expected an integer");
    return value;
  },
};

function loadConfig<T>(spec: ConfigSpec<T>): T {
  const result = {} as T;
  const errors: string[] = [];
  for (const key of Object.keys(spec) as (keyof T & string)[]) {
    const envName = key.replace(/([a-z])([A-Z])/g, "$1_$2").toUpperCase();
    try {
      result[key] = spec[key](process.env[envName]);
    } catch (error) {
      errors.push(`${envName}: ${(error as Error).message}`);
    }
  }
  if (errors.length > 0) throw new Error(`Invalid configuration: ${errors.join("; ")}`);
  return result;
}

export type Handler<C> = (req: IncomingMessage, ctx: { config: C; logger: Logger }) => Promise<{ status: number; body: unknown }>;

export interface ServiceDefinition<C> {
  name: string;
  version: string;
  config: ConfigSpec<C>;
  routes: Record<string, Handler<C>>; // key: "GET /path"
  readinessChecks?: Record<string, () => Promise<void>>;
  shutdownGraceMs?: number;
}

export async function startService<C extends { port: number }>(def: ServiceDefinition<C>): Promise<void> {
  const logger = createLogger(def.name, def.version);
  const config = loadConfig(def.config);
  const counts = new Map<string, number>();
  let draining = false;

  const send = (res: ServerResponse, status: number, body: unknown) => {
    res.writeHead(status, { "content-type": "application/json" }).end(JSON.stringify(body));
  };

  const server = createServer((req, res) => {
    const requestId = req.headers["x-request-id"]?.toString() ?? randomUUID();
    res.setHeader("x-request-id", requestId);
    requestContext.run({ requestId }, async () => {
      const path = (req.url ?? "/").split("?")[0];
      if (path === "/health/live") return send(res, 200, { status: "up" });
      if (path === "/health/ready") {
        if (draining) return send(res, 503, { status: "draining" });
        const results = await Promise.allSettled(
          Object.entries(def.readinessChecks ?? {}).map(async ([n, check]) => { await check(); return n; }),
        );
        const failed = results.filter((r) => r.status === "rejected").length;
        return send(res, failed ? 503 : 200, { status: failed ? "down" : "up" });
      }
      if (path === "/metrics") return send(res, 200, Object.fromEntries(counts));

      const key = `${req.method} ${path}`;
      const handler = def.routes[key];
      const started = performance.now();
      try {
        const result = handler ? await handler(req, { config, logger }) : { status: 404, body: { error: "not found" } };
        send(res, result.status, result.body);
        counts.set(`${key} ${result.status}`, (counts.get(`${key} ${result.status}`) ?? 0) + 1);
      } catch (error) {
        logger.log("error", "unhandled error", { route: key, error: (error as Error).message });
        send(res, 500, { error: "internal error", requestId });
      } finally {
        logger.log("info", "request", { route: key, ms: Math.round(performance.now() - started) });
      }
    });
  });

  const shutdown = (signal: string) => {
    if (draining) return;
    draining = true;
    logger.log("info", "shutting down", { signal });
    server.close(() => process.exit(0));
    server.closeIdleConnections();
    setTimeout(() => process.exit(1), def.shutdownGraceMs ?? 20_000).unref();
  };
  process.on("SIGTERM", () => shutdown("SIGTERM"));
  process.on("SIGINT", () => shutdown("SIGINT"));

  await new Promise<void>((resolve) => server.listen(config.port, resolve));
  logger.log("info", "started", { port: config.port });
}
```

Un servicio construido sobre el chasis no contiene casi nada más que su propia lógica:

```typescript
import { startService, env } from "@acme/service-chassis";
import { Pool } from "./db.js"; // the service's own data access

interface InventoryConfig { port: number; databaseUrl: string; lowStockThreshold: number }

// Created before startService runs; the chassis still validates DATABASE_URL at startup.
const pool = new Pool(process.env.DATABASE_URL ?? "");

await startService<InventoryConfig>({
  name: "inventory",
  version: process.env.APP_VERSION ?? "dev",
  config: { port: env.int(8080), databaseUrl: env.string(), lowStockThreshold: env.int(5) },
  readinessChecks: { database: () => pool.ping() },
  routes: {
    "GET /stock/low": async (_req, { config, logger }) => {
      const rows = await pool.query<{ sku: string; onHand: number }>(
        "select sku, on_hand as \"onHand\" from stock where on_hand < $1",
        [config.lowStockThreshold],
      );
      logger.log("debug", "low stock query", { count: rows.length });
      return { status: 200, body: rows };
    },
  },
});
```

Cuando el equipo de plataforma después cambia las métricas a OpenTelemetry o añade el ocultamiento de campos sensibles en los registros, el equipo de inventario sube la versión de `@acme/service-chassis` y vuelve a desplegar. Sin cambios en las rutas.

## Cuándo usarlo

- Operas, o planificas operar, más de un puñado de servicios en el mismo lenguaje.
- Tu equipo de operaciones depende de registros, métricas y extremos de salud uniformes en toda la flota.
- Los servicios nuevos se crean con la frecuencia suficiente como para que el tiempo de configuración importe.
- Tienes, o puedes financiar, un equipo de plataforma que sea dueño del chasis como un producto, con notas de publicación y soporte.
- Asuntos como la validación de la configuración, el contexto de la solicitud y el apagado ordenado viven dentro del proceso y no pueden delegarse a la infraestructura.

## Cuándo no usarlo

- Tienes dos o tres servicios. Copiar unas cuantas docenas de líneas es más barato que mantener un framework.
- Tus servicios están escritos en muchos lenguajes y nadie puede mantener un chasis para cada uno. Saca los asuntos del proceso con un [Sidecar](../sidecar/) o una [Malla de servicios](../malla-de-servicios/) en su lugar, y mantén mínima la parte dentro del proceso.
- El chasis empezaría a cargar lógica de dominio, modelos de datos compartidos o bibliotecas cliente para los servicios de otros equipos. Eso lo convierte en el núcleo compartido de un monolito distribuido.
- Un framework establecido ya cubre tus necesidades con valores por defecto sensatos. Envuélvelo de forma ligera en lugar de construir uno paralelo.
- No puedes comprometerte con la compatibilidad hacia atrás. Un chasis con cambios frecuentes que rompen compatibilidad fuerza actualizaciones al mismo paso entre equipos.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Los servicios nuevos arrancan rápido con fontanería lista para producción | Un chasis por lenguaje; las flotas políglotas pagan varias veces |
| Registros, métricas, salud y apagado uniformes en toda la flota | Una dependencia compartida acopla los calendarios de actualización de los servicios |
| Las correcciones y mejoras se despliegan mediante un cambio de versión | Riesgo de crecer hasta un framework inflado y con opiniones fuertes |
| Codifica una sola vez el conocimiento operativo que tanto costó ganar | Los equipos pueden no entender lo que el chasis hace por ellos |
| Reduce la carga de revisión del código rutinario | Las actualizaciones todavía necesitan que cada servicio se reconstruya y se vuelva a desplegar |

La tensión central es el apalancamiento contra el acoplamiento. Un chasis le da a un equipo de plataforma un apalancamiento enorme: un cambio, cada servicio mejorado. El mismo mecanismo acopla a cada servicio con las decisiones de publicación de ese equipo. Mantén el chasis enfocado en la infraestructura, sigue el [versionado semántico](https://en.wikipedia.org/wiki/Semantic_versioning) de forma estricta, da soporte a por lo menos dos versiones mayores a la vez y nunca pongas conceptos de negocio en él.

## Notas de implementación

- **Chasis contra plantilla.** Un chasis es una dependencia que actualizas; una [Plantilla de servicio](../plantilla-de-servicio/) es código fuente que copias una vez. Usa ambos: la plantilla crea un servicio nuevo que ya depende del chasis.
- **Haz que los valores por defecto se puedan sobrescribir.** Cada opinión (puerto, periodo de gracia, nivel de registro) debería tener un valor por defecto sensato y una salida de escape.
- **Mantenlo pequeño.** Mide el chasis por lo poco que el código del servicio debe saber de él. Evita extraer dependencias transitivas grandes.
- **Automatiza las actualizaciones.** Los bots de actualización de dependencias y un panel de la flota que muestre qué servicios ejecutan qué versión del chasis convierten las actualizaciones en trabajo rutinario.
- **Prueba el contrato, no los detalles internos.** Una suite de pruebas que arranca un servicio de muestra y revisa las rutas de salud, los campos de registro y el comportamiento del apagado atrapa las regresiones antes de que lleguen a 40 servicios.
- **Decide qué sale del proceso.** Los reintentos, el TLS mutuo y las métricas de tráfico a menudo encajan mejor en una malla; la tipificación de la configuración, el contexto de la solicitud y las métricas del dominio necesitan quedarse en el chasis.

## Usos conocidos

- Spring Boot y Spring Cloud son el chasis canónico de Java, y proporcionan configuración externalizada, salud y métricas mediante Actuator, e integraciones de descubrimiento de servicios.
- Go kit se describe a sí mismo como un kit de herramientas para microservicios en Go, que cubre el registro, las métricas, el trazado y los asuntos de transporte.
- Micronaut, Quarkus y Dropwizard cumplen el mismo papel en el ecosistema de Java.
- .NET Aspire genera un proyecto ServiceDefaults que aplica valores por defecto compartidos de telemetría, revisiones de salud y resiliencia a cada servicio.

## Patrones relacionados

- [Plantilla de servicio](../plantilla-de-servicio/): se copia una vez para arrancar un servicio; el chasis es la dependencia que extrae esa plantilla.
- [Configuración externalizada](../configuración-externalizada/): una de las funcionalidades centrales que proporciona un chasis.
- [Monitorización de extremos de salud](../monitorización-de-extremos-de-salud/): el chasis expone los extremos de salud en un formato común a toda la flota.
- [Trazado distribuido](../trazado-distribuido/), [Agregación de registros](../agregación-de-registros/) y [Métricas de aplicación](../métricas-de-aplicación/): asuntos de observabilidad que el chasis implementa de forma consistente.
- [Sidecar](../sidecar/): mueve algunos asuntos del chasis a un proceso separado, lo que funciona entre lenguajes.
- [Malla de servicios](../malla-de-servicios/): una flota de sidecars que se hace cargo de los asuntos a nivel de red, reduciendo lo que debe hacer el chasis.

## Referencias y lecturas adicionales

- Chris Richardson, *Microservices Patterns: With examples in Java*, Manning, 2018, capítulo 11, «Developing production-ready services». <https://www.manning.com/books/microservices-patterns>
- Chris Richardson, «Pattern: Microservice chassis», microservices.io. <https://microservices.io/patterns/microservice-chassis.html>
- Chris Richardson, «Pattern: Externalized configuration», microservices.io. <https://microservices.io/patterns/externalized-configuration.html>
- Sam Newman, *Building Microservices: Designing Fine-Grained Systems*, 2.ª edición, O'Reilly, 2021.
- Adam Wiggins, «The Twelve-Factor App». <https://12factor.net/>
- Spring, página del proyecto «Spring Boot». <https://spring.io/projects/spring-boot>
- Documentación de Go kit. <https://gokit.io/>
- Microsoft, «.NET Aspire service defaults». <https://aspire.dev/fundamentals/service-defaults/>
- Documentación de Node.js, «Asynchronous context tracking». <https://nodejs.org/api/async_context.html>
