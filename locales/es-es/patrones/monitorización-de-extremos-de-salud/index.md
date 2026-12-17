---
title: Monitorización de extremos de salud
slug: monitorización-de-extremos-de-salud
category: resilience
kind: pattern
summary: Expón extremos dedicados que indiquen si una instancia de servicio está viva y lista, para que los balanceadores de carga, los orquestadores y la supervisión puedan actuar según su salud.
aliases:
  - API de revisión de salud
  - Revisión de salud
  - Health Endpoint Monitoring
  - Health Check API
  - Health Check
tags:
  - observability
  - operations
  - microservices
  - cloud
related:
  - latido
  - monitorización-sintética
  - interruptor-automático
  - degradación-elegante
  - descarte-de-carga
  - conmutación-por-error
  - temporizador-de-vigilancia
  - señales-doradas
---
# Monitorización de extremos de salud

## Resumen

Un extremo de salud es una URL pequeña, como `/health/ready`, que un servicio expone para que algo fuera de él pueda preguntar «¿estás bien?». Los balanceadores de carga usan la respuesta para enrutar el tráfico, los orquestadores la usan para reiniciar o reemplazar instancias, y los sistemas de supervisión la usan para levantar alertas. El patrón es simple de empezar y sorprendentemente fácil de hacer mal, porque una revisión mal diseñada puede convertir un problema pequeño en una interrupción de toda la flota.

## También conocido como

API de revisión de salud (Health Check API, el nombre que usa Chris Richardson en microservices.io), revisión de salud (health check), sondas de vida y de preparación (liveness y readiness probes).

## Intención

Permitir que la infraestructura y las personas operadoras detecten rápido y de forma automática las instancias de servicio no sanas, haciendo que cada instancia informe su propia salud de una forma barata, bien definida y legible por máquinas.

## Problema

Un servicio de inventario se ejecuta como doce instancias detrás de un balanceador de carga. Una instancia pierde su pool de conexiones a la base de datos después de un tropiezo de la red: ahora cada solicitud falla después de una espera de 5 segundos, pero el proceso sigue en ejecución y el puerto sigue abierto. La revisión predeterminada del balanceador de carga es una conexión TCP, que tiene éxito, así que la instancia sigue recibiendo una duodécima parte del tráfico. Alrededor del 8 por ciento de las solicitudes de inventario fallan durante dos horas hasta que alguien nota el patrón en los registros.

El equipo añade un extremo `/health` que consulta la base de datos, la caché, el servicio de precios y el broker de mensajes, y devuelve `500` si cualquiera de ellos falla. Una semana después, el servicio de precios tiene una interrupción breve. Cada instancia de inventario ahora falla su revisión de salud en el mismo momento. El balanceador de carga quita las doce, y el orquestador empieza a reiniciarlas en bucle. Inventario está totalmente caído porque una dependencia sin la que podría haber vivido estuvo brevemente no disponible.

Ambos fallos vienen de la misma carencia: no hay una definición clara de lo que significa «sano» para esta instancia, ni de quién debería actuar según la respuesta.

## Contexto y fuerzas

- **Estar en ejecución no es lo mismo que funcionar.** Un proceso puede estar vivo, escuchando e inútil.
- **Distintos consumidores hacen distintas preguntas.** Un orquestador quiere saber si reiniciar el proceso. Un balanceador de carga quiere saber si enviarle tráfico. Una persona quiere detalle.
- **Las dependencias compartidas fallan para todos a la vez.** Una revisión que incluye una dependencia compartida puede sacar de rotación a toda la flota de manera simultánea.
- **Las revisiones se ejecutan constantemente.** Las sondas de varios balanceadores de carga cada pocos segundos añaden carga real, sobre todo si cada sonda consulta una base de datos.
- **Las revisiones de salud pueden mentir en ambas direcciones.** Demasiado superficiales y no detectan fallos reales; demasiado profundas e informan como rotas a instancias sanas.
- **Los datos de salud pueden filtrar información.** Los números de versión, los nombres de host y los detalles de las dependencias les son útiles a los atacantes.

## Solución

Expón extremos separados que respondan preguntas separadas, y haz que cada uno sea barato y específico.

- **Vida** (`/health/live`): «¿Este proceso puede avanzar?». Revisa solo condiciones dentro del proceso: el bucle de eventos responde, no se ha registrado ningún error interno fatal. Nunca revisa dependencias. Si falla, el orquestador reinicia el proceso.
- **Preparación** (`/health/ready`): «¿Esta instancia debería recibir tráfico en este momento?». Revisa lo que esta instancia necesita para atender solicitudes: el arranque terminó, la configuración se cargó, sus propios pools de conexiones se pueden usar, no se está apagando. Revisa las dependencias duras y locales de la instancia y evita las compartidas y suaves. Si falla, el balanceador de carga deja de enrutar a la instancia, pero nada la reinicia.
- **Arranque** (opcional): «¿Terminó la inicialización?». Les da tiempo a los servicios que arrancan despacio antes de que empiecen las revisiones de vida.
- **Salud detallada** (`/health`, protegido): un informe completo de cada componente y dependencia, para paneles y personas, que nunca se usa para decisiones de enrutamiento.

Los participantes son:

- **Instancia de servicio**: aloja los extremos y las revisiones.
- **Revisiones de salud**: pequeñas funciones que prueban un componente cada una, con un tiempo de espera y un resultado de pass, warn o fail.
- **Agregador de salud**: ejecuta las revisiones, guarda brevemente los resultados en caché y los combina en un estado general.
- **Sondeadores**: los balanceadores de carga, los orquestadores como Kubernetes y la supervisión externa.
- **Respondedores**: los sistemas que actúan según el resultado enrutando, reiniciando o alertando.

Este patrón trata de una instancia que informa de su propio estado cuando se le pregunta. Un [Latido](../latido/) es el pariente basado en envío, donde un nodo anuncia periódicamente que está vivo. El [Monitorización sintética](../monitorización-sintética/) ejecuta recorridos realistas de personas usuarias desde fuera, probando todo el sistema en lugar de una instancia. Un [Temporizador de vigilancia](../temporizador-de-vigilancia/) reinicia un componente que deja de señalar su avance, que es lo que logra una sonda de vida más un orquestador.

## Estructura

```mermaid
flowchart LR
    LB[Load balancer] -->|GET /health/ready every 5s| S[Service instance]
    O[Orchestrator] -->|GET /health/live every 10s| S
    M[Monitoring] -->|GET /health with token| S
    S --> A[Health aggregator]
    A --> C1[Event loop check]
    A --> C2[DB pool check]
    A --> C3[Cache check]
    A --> C4[Pricing service check]
```

Cada sondeador hace su propia pregunta. El agregador ejecuta las revisiones en segundo plano o bajo demanda con una caché corta, así que las sondas son baratas. La vida mira solo el estado dentro del proceso. La preparación añade el propio pool de la base de datos de la instancia. El extremo detallado incluye todo, incluido el servicio de precios, y lo notifica como una advertencia, no como un fallo, porque inventario puede atender solicitudes sin precios frescos.

## Ejemplo

El agregador de abajo ejecuta en paralelo las revisiones registradas con tiempos de espera, guarda los resultados en caché para que las sondas frecuentes sigan siendo baratas y expone tres extremos con semánticas distintas. El formato de la respuesta sigue la estructura `application/health+json` del Internet-Draft del IETF «Health Check Response Format for HTTP APIs».

```typescript
import { createServer, type ServerResponse } from "node:http";
import { monitorEventLoopDelay } from "node:perf_hooks";

type Status = "pass" | "warn" | "fail";
type Scope = "liveness" | "readiness" | "detail";

interface CheckResult {
  status: Status;
  observedValue?: number;
  observedUnit?: string;
  output?: string;
  time: string;
}

interface HealthCheck {
  name: string;
  scope: Scope; // the narrowest endpoint this check belongs to
  critical: boolean; // fail versus warn when the check does not pass
  timeoutMs: number;
  run: () => Promise<Omit<CheckResult, "time">>;
}

const SCOPE_ORDER: Record<Scope, number> = { liveness: 0, readiness: 1, detail: 2 };

export class HealthAggregator {
  private readonly checks: HealthCheck[] = [];
  private cache = new Map<string, { result: CheckResult; at: number }>();
  private shuttingDown = false;

  constructor(private readonly cacheTtlMs = 2_000) {}

  register(check: HealthCheck): this {
    this.checks.push(check);
    return this;
  }

  beginShutdown(): void {
    this.shuttingDown = true; // readiness fails first, so traffic drains before exit
  }

  async evaluate(scope: Scope): Promise<{ status: Status; checks: Record<string, CheckResult[]> }> {
    const selected = this.checks.filter((c) => SCOPE_ORDER[c.scope] <= SCOPE_ORDER[scope]);
    const results = await Promise.all(selected.map(async (c) => [c, await this.runCached(c)] as const));

    let status: Status = "pass";
    if (scope !== "liveness" && this.shuttingDown) status = "fail";
    for (const [check, result] of results) {
      if (result.status === "fail" && check.critical) status = "fail";
      else if (result.status !== "pass" && status === "pass") status = "warn";
    }
    const checks = Object.fromEntries(results.map(([c, r]) => [c.name, [r]]));
    return { status, checks };
  }

  private async runCached(check: HealthCheck): Promise<CheckResult> {
    const hit = this.cache.get(check.name);
    if (hit && Date.now() - hit.at < this.cacheTtlMs) return hit.result;

    let result: CheckResult;
    try {
      const outcome = await Promise.race([
        check.run(),
        new Promise<never>((_, reject) =>
          setTimeout(() => reject(new Error(`timed out after ${check.timeoutMs} ms`)), check.timeoutMs),
        ),
      ]);
      result = { ...outcome, status: outcome.status === "fail" && !check.critical ? "warn" : outcome.status, time: new Date().toISOString() };
    } catch (error) {
      result = { status: check.critical ? "fail" : "warn", output: String(error), time: new Date().toISOString() };
    }
    this.cache.set(check.name, { result, at: Date.now() });
    return result;
  }
}
```

Ahora el servicio de inventario lo conecta. La revisión del bucle de eventos es la única revisión de vida. El pool de la base de datos es una revisión de preparación crítica. El servicio de precios aparece solo en el informe detallado, como una advertencia no crítica.

```typescript
const loopDelay = monitorEventLoopDelay({ resolution: 20 });
loopDelay.enable();

const health = new HealthAggregator()
  .register({
    name: "eventloop:delay",
    scope: "liveness",
    critical: true,
    timeoutMs: 100,
    run: async () => {
      const p99Ms = loopDelay.percentile(99) / 1e6;
      loopDelay.reset();
      return { status: p99Ms < 2_000 ? "pass" : "fail", observedValue: p99Ms, observedUnit: "ms" };
    },
  })
  .register({
    name: "postgres:connections",
    scope: "readiness",
    critical: true,
    timeoutMs: 500,
    run: async () => {
      await db.query("SELECT 1");
      return { status: "pass", observedValue: db.idleCount, observedUnit: "idle connections" };
    },
  })
  .register({
    name: "pricing:responseTime",
    scope: "detail",
    critical: false,
    timeoutMs: 1_000,
    run: async () => {
      const started = performance.now();
      const response = await fetch("https://pricing.internal/health/ready");
      return { status: response.ok ? "pass" : "fail", observedValue: performance.now() - started, observedUnit: "ms" };
    },
  });

function send(res: ServerResponse, body: { status: Status } & Record<string, unknown>): void {
  res.writeHead(body.status === "fail" ? 503 : 200, {
    "content-type": "application/health+json",
    "cache-control": "no-store",
  });
  res.end(JSON.stringify(body));
}

createServer(async (req, res) => {
  switch (req.url) {
    case "/health/live":
      return send(res, { status: (await health.evaluate("liveness")).status });
    case "/health/ready":
      return send(res, { status: (await health.evaluate("readiness")).status });
    case "/health":
      if (req.headers.authorization !== `Bearer ${process.env.HEALTH_TOKEN}`) {
        res.writeHead(401).end();
        return;
      }
      return send(res, { ...(await health.evaluate("detail")), version: "1", releaseId: process.env.RELEASE_ID });
    default:
      res.writeHead(404).end();
  }
}).listen(8081);

process.on("SIGTERM", () => {
  health.beginShutdown();
  setTimeout(() => process.exit(0), 15_000); // let the load balancer notice and drain
});

declare const db: { query(sql: string): Promise<unknown>; idleCount: number };
```

Unos cuantos detalles sostienen el diseño. Una interrupción de precios cambia el informe detallado a `warn` pero nunca toca la preparación, así que la flota se mantiene en rotación. Los extremos públicos de las sondas devuelven solo un estado, mientras que el informe completo requiere un token. Y al apagarse, la preparación falla primero mientras la vida sigue en verde, así que el balanceador de carga drena las conexiones antes de que el proceso termine.

En Kubernetes, apuntas un `livenessProbe` a `/health/live` con un umbral de fallos generoso y un `readinessProbe` a `/health/ready` con uno más estrecho. Los balanceadores de carga en la nube toman la ruta de preparación como su revisión de salud objetivo.

## Cuándo usarlo

- Las instancias se ejecutan detrás de un balanceador de carga o una malla de servicios que puede enrutar alrededor de las no sanas.
- Un orquestador gestiona tus procesos y puede reiniciarlos o reemplazarlos.
- Un proceso puede estar vivo pero incapaz de atender, por ejemplo, después de perder un pool de conexiones o de entrar en un interbloqueo.
- Necesitas una vista consistente y legible por máquinas de la salud de las instancias y las dependencias para paneles y alertas.
- Despliegas con estrategias graduales o azul-verde que esperan a que las instancias nuevas estén listas.

## Cuándo no usarlo

- Como tu única supervisión. Los extremos de salud ven una instancia desde dentro; el [Monitorización sintética](../monitorización-sintética/) y las [Señales doradas](../señales-doradas/) muestran lo que experimentan las personas usuarias.
- Para revisar dependencias compartidas y suaves desde las sondas de preparación o de vida. Eso convierte un tropiezo de una dependencia en una interrupción de toda la flota.
- Para procesos por lotes de vida corta o funciones serverless donde la plataforma ya registra el éxito de las invocaciones y no hay tráfico que enrutar.
- Con revisiones caras en cada sonda, como ejecutar una consulta real contra una tabla grande. Guarda los resultados en caché o revisa sustitutos más baratos.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Las instancias no sanas se quitan o se reinician de forma automática | Las revisiones mal delimitadas pueden quitar instancias sanas, o todas a la vez |
| Permite despliegues graduales seguros y un apagado elegante | Las sondas añaden carga y pueden ser en sí mismas una fuente de fallos |
| Da una vista estándar y legible por máquinas de la salud | Las revisiones superficiales pueden indicar salud mientras las personas usuarias ven errores |
| Separa «reiníciame» de «no me envíes tráfico» | Los extremos detallados pueden filtrar información interna si se exponen públicamente |
| Barato de añadir con soporte del framework | Ajustar los intervalos y los umbrales requiere cuidado e incidentes reales |

La tensión central está entre la profundidad y el radio de impacto. Una revisión profunda detecta más problemas reales, y cada dependencia que incluye es una razón más para que toda la flota falle sus revisiones a la vez. La guía de Amazon es fallar abierto: cuando cada instancia de un grupo parece no sana, el balanceador de carga debería seguir enrutando a todas en lugar de a ninguna, porque un fallo universal es más probablemente una mala revisión que una interrupción universal. Mantén las decisiones de enrutamiento sobre señales locales y específicas de la instancia, y lleva la salud de las dependencias a los paneles y las alertas, donde una persona o un [Interruptor automático](../interruptor-automático/) puede actuar con más contexto.

## Notas de implementación

- **Nunca reinicies por un fallo de una dependencia.** Reiniciar un proceso porque su base de datos está caída solo añade carga de arranque a la base de datos.
- **Usa umbrales de vida generosos.** Un proceso ocupado bajo carga no está muerto. Reiniciarlo durante un pico reduce la capacidad cuando más la necesitas, y puede propagarse en cascada.
- **Mantén las sondas fuera del descarte de carga.** Trata las solicitudes de las sondas como críticas en el [Descarte de carga](../descarte-de-carga/), o atiéndelas en un puerto separado, para que una instancia ocupada no parezca muerta.
- **Notifica la degradación por separado.** Un servicio en un modo de [Degradación elegante](../degradación-elegante/) sigue atendiendo; notifica `warn`, no `fail`.
- **Guarda en caché y acota las revisiones.** Dale a cada revisión un tiempo de espera y guarda los resultados en caché durante uno o dos segundos.
- **Protege el extremo detallado.** Exige autenticación o vincúlalo a una red interna.
- **Prueba los escenarios de fallo.** Rompe una dependencia en staging y confirma qué extremos cambian y qué hace la infraestructura después.

## Usos conocidos

- Las sondas de vida, de preparación y de arranque de Kubernetes.
- El extremo `health` de Spring Boot Actuator, con grupos de vida y de preparación.
- El middleware de revisiones de salud de ASP.NET Core, con filtrado basado en etiquetas para extremos separados.
- El protocolo de revisión de salud de gRPC, `grpc.health.v1.Health`.
- Los balanceadores de carga en la nube como AWS Elastic Load Balancing y Azure Load Balancer, que enrutan solo a los destinos que pasan las revisiones de salud configuradas.

## Patrones relacionados

- [Latido](../latido/): señales de vida basadas en envío, a menudo usadas dentro de los clústeres en lugar de sondear.
- [Monitorización sintética](../monitorización-sintética/): prueba recorridos de personas usuarias desde fuera, complementando las revisiones a nivel de instancia.
- [Interruptor automático](../interruptor-automático/): reacciona al fallo de una dependencia en el momento de la llamada; publica su estado en el informe detallado.
- [Degradación elegante](../degradación-elegante/): las instancias degradadas deberían notificar `warn` y mantenerse en rotación.
- [Descarte de carga](../descarte-de-carga/): no debe descartar las sondas que mantienen la instancia en rotación.
- [Conmutación por error](../conmutación-por-error/): las revisiones de salud normalmente son lo que la dispara.
- [Temporizador de vigilancia](../temporizador-de-vigilancia/): reinicia un componente que deja de avanzar, el papel que juega una sonda de vida.
- [Señales doradas](../señales-doradas/): las métricas de cara a las personas usuarias que las revisiones de salud no pueden reemplazar.

## Referencias y lecturas adicionales

- Microsoft, «Health Endpoint Monitoring pattern», Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/patterns/health-endpoint-monitoring>
- Chris Richardson, «Pattern: Health Check API», microservices.io. <https://microservices.io/patterns/observability/health-check-api.html>
- Chris Richardson, *Microservices Patterns*, Manning, 2018. <https://www.manning.com/books/microservices-patterns>
- David Yanacek, «Implementing health checks», Amazon Builders' Library. <https://aws.amazon.com/builders-library/implementing-health-checks/>
- Documentación de Kubernetes, «Configure Liveness, Readiness and Startup Probes». <https://kubernetes.io/docs/tasks/configure-pod-container/configure-liveness-readiness-startup-probes/>
- Irakli Nadareishvili, «Health Check Response Format for HTTP APIs», Internet-Draft del IETF (expirado, no es un RFC). <https://datatracker.ietf.org/doc/draft-inadarei-api-health-check/>
- Documentación de gRPC, «Health Checking». <https://grpc.io/docs/guides/health-checking/>
- Microsoft, «Health checks in ASP.NET Core». <https://learn.microsoft.com/en-us/aspnet/core/host-and-deploy/health-checks>
- Documentación de referencia de Spring Boot, «Endpoints» (Actuator). <https://docs.spring.io/spring-boot/reference/actuator/endpoints.html>
