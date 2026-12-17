---
title: Deprecación de API
slug: deprecación-de-api
category: api-design
kind: pattern
summary: Retira una API, una versión, un endpoint o un campo mediante un proceso anunciado, legible por máquinas y medido, en lugar de simplemente apagarlo.
aliases:
  - Deprecación y retiro
  - Retiro de API
  - Puesta en ocaso
  - API Deprecation
  - Deprecation and Sunset
  - API Retirement
  - Sunsetting
tags:
  - http
  - api-lifecycle
  - backward-compatibility
  - evolution
related:
  - versionado-de-api
  - expandir-y-contraer
  - aplicación-higuera-estranguladora
  - contratos-dirigidos-por-el-consumidor
  - lector-tolerante
  - detalles-del-problema
  - pasarela-de-api
---
# Deprecación de API

## Resumen

La deprecación de API es el retiro gestionado de una parte de una API: un endpoint, un campo, un parámetro o una versión completa. Anuncias que está deprecada, lo señalas en cada respuesta con los encabezados HTTP `Deprecation` y `Sunset` y en la descripción de tu API, mides quién la sigue usando, ayudas a esos clientes a migrar y solo entonces la quitas en una fecha publicada. El objetivo es que quitarla sea aburrido.

## También conocido como

Deprecación y retiro (Deprecation and Sunset), retiro de API (API Retirement), puesta en ocaso (Sunsetting). *Patterns for API Design* cubre patrones de ciclo de vida relacionados como Aggressive Obsolescence, Limited Lifetime Guarantee y Two in Production.

## Intención

Quitar las partes obsoletas de una API sin sorprender a los clientes que dependen de ellas, dándoles a esos clientes un aviso anticipado y legible por máquinas, un camino de migración y una fecha firme, y basando el retiro final en el uso observado y no en la esperanza.

## Problema

La API de envíos de una empresa de logística tiene un endpoint, `GET /v1/shipments/{id}/track`, que extrae datos de una página web antigua de una empresa de mensajería. La empresa de mensajería va a apagar esa página en seis meses, y ya existe un endpoint mejor, `GET /v2/shipments/{id}/events`. El equipo publica una nota en el blog para desarrolladores y planifica borrar el endpoint antiguo en tres meses.

El día del retiro llueven los tickets de soporte. El sistema de almacén de un minorista grande, construido por un contratista que se fue hace dos años, todavía llama al endpoint antiguo cada pocos minutos. Nadie en el minorista lee el blog para desarrolladores. Tres versiones de la aplicación móvil que siguen en las tiendas de aplicaciones también lo llaman. El equipo restaura el endpoint en pánico y ahora no tiene idea de cuánto tiempo debe quedarse.

El fallo no fue la decisión de quitarlo. Fue que el retiro dependía de que las personas leyeran un anuncio, nadie midió quién seguía llamando al endpoint y los clientes no tenían forma de notar la deprecación en sus propios logs o herramientas. La [ley de Hyrum](https://en.wikipedia.org/wiki/Hyrum%27s_law) se aplica con toda su fuerza: con suficientes personas usuarias, alguien depende de cada comportamiento observable, incluidos los que creías oscuros.

## Contexto y fuerzas

- **Las APIs deben evolucionar.** Las correcciones de seguridad, las fuentes de datos nuevas y los mejores diseños dejan obsoletas algunas partes.
- **Cada endpoint tiene un coste de mantenimiento.** Los caminos de código antiguos necesitan pruebas, parches de seguridad, monitorización y atención de guardia.
- **No controlas los ciclos de entrega de los clientes.** Los socios despliegan cada trimestre; las aplicaciones móviles se quedan en los dispositivos durante años.
- **Los anuncios no le llegan a todos.** Las personas desarrolladoras cambian de trabajo, las integraciones las construyen contratistas y los correos van a direcciones que nadie revisa.
- **Quitar algo es un cambio incompatible.** Para la [compatibilidad hacia atrás](https://en.wikipedia.org/wiki/Backward_compatibility), el cambio más seguro es no hacer ninguno, lo que no es una opción para siempre.
- **La confianza es un activo.** Los proveedores que quitan cosas de golpe pierden integradores; los proveedores que nunca quitan nada acumulan basura.

## Solución

Trata la deprecación como un ciclo de vida con etapas explícitas, y haz que cada etapa sea visible tanto para las personas como para las máquinas.

1. **Decide y publica una política.** Comprométete por adelantado con periodos mínimos de aviso por nivel de estabilidad (por ejemplo, 12 meses para las APIs de disponibilidad general, 90 días para las beta). Los clientes pueden planificar solo si conocen las reglas antes de la primera deprecación.
2. **Entrega primero el reemplazo.** Deprecar algo sin una alternativa solo genera ansiedad. Entrega el sucesor, a menudo como una nueva versión de la API (consulta [Versionado de API](../versionado-de-api/)), y documenta la migración.
3. **Márcalo como deprecado en todas partes.**
   - En la descripción de la API: el `deprecated: true` de OpenAPI en las operaciones, los parámetros y las propiedades del esquema, para que los SDKs (kits de desarrollo de software) generados y la documentación lo señalen.
   - En las respuestas: el encabezado `Deprecation` (RFC 9745) dice que el recurso está o estará deprecado, como una fecha estructurada, por ejemplo `Deprecation: @1767225599`. El encabezado `Sunset` (RFC 8594) da la fecha HTTP después de la cual se espera que el recurso deje de responder. Un encabezado `Link` con `rel="deprecation"` o `rel="sunset"` apunta a los detalles legibles por personas.
4. **Mide el uso.** Registra cada llamada a las funcionalidades deprecadas con la identidad del cliente (clave de API, ID de cliente de OAuth o user agent). Esto te dice a quién contactar y cuándo es de verdad seguro quitarla.
5. **Contacta directamente a quienes la siguen usando.** Usa los datos de uso para escribirles a los dueños de las claves activas, abrir tickets de soporte y escalar a los responsables de cuenta en el caso de los clientes grandes.
6. **Escala antes del retiro.** De forma opcional, haz **apagones parciales** (brownouts) programados: ventanas cortas y anunciadas durante las cuales la funcionalidad deprecada devuelve errores, para que las integraciones desatendidas fallen de forma ruidosa mientras todavía hay tiempo de corregirlas.
7. **Quítala en la fecha de retiro.** Devuelve `410 Gone` con un cuerpo de [Detalles del problema](../detalles-del-problema/) que enlace a la guía de migración, en lugar de un `404` o un `500` confusos. Deja esa respuesta en su lugar un tiempo antes de borrar la ruta.

Los participantes son el **proveedor de la API**, dueño de la política y del calendario; el **registro de deprecaciones**, una sola configuración que lista las funcionalidades deprecadas, las fechas y los enlaces; el **middleware de señalización**, a menudo en una [Pasarela de API](../pasarela-de-api/), que añade los encabezados y registra el uso; la **analítica de uso** que identifica a los clientes restantes; y los **clientes**, cuyas herramientas deberían mostrar las señales.

## Estructura

```mermaid
stateDiagram-v2
    [*] --> Active
    Active --> Deprecated: replacement shipped, policy notice starts
    Deprecated --> Deprecated: Deprecation + Sunset headers, usage tracked, owners contacted
    Deprecated --> Brownout: sunset approaching, usage still above zero
    Brownout --> Deprecated: brownout window ends
    Deprecated --> Retired: sunset date reached
    Retired --> Retired: 410 Gone with migration link
    Retired --> [*]: route deleted after grace period
```

Una funcionalidad está **activa** hasta que existe su reemplazo. Al deprecarse, sigue funcionando exactamente igual que antes, pero cada respuesta lleva los encabezados `Deprecation`, `Sunset` y `Link`, y cada llamada se cuenta por cliente. Conforme se acerca la fecha de retiro, el equipo contacta a quienes la siguen usando y puede hacer apagones parciales. En la fecha de retiro la funcionalidad queda **retirada**: las peticiones reciben un `410 Gone` que explica a dónde ir. Solo después de que esa respuesta ha estado en su lugar el tiempo suficiente se borra el código.

## Ejemplo

La API de envíos declara sus deprecaciones en un solo registro. Una función de middleware añade los encabezados, registra el uso y hace cumplir los apagones parciales y el retiro.

```typescript
interface DeprecationPolicy {
  route: RegExp;
  deprecatedAt: Date;
  sunsetAt: Date;
  migrationGuide: string;
  replacement: string;
  brownouts: { start: Date; end: Date }[];
}

const DEPRECATIONS: DeprecationPolicy[] = [
  {
    route: /^\/v1\/shipments\/[^/]+\/track$/,
    deprecatedAt: new Date("2026-01-15T00:00:00Z"),
    sunsetAt: new Date("2027-01-15T00:00:00Z"),
    migrationGuide: "https://developer.example.com/migrations/tracking-v2",
    replacement: "/v2/shipments/{id}/events",
    brownouts: [
      { start: new Date("2026-11-10T15:00:00Z"), end: new Date("2026-11-10T15:30:00Z") },
      { start: new Date("2026-12-08T15:00:00Z"), end: new Date("2026-12-08T17:00:00Z") },
    ],
  },
];

interface UsageRecorder {
  record(event: { route: string; clientId: string; at: Date; phase: "deprecated" | "brownout" | "retired" }): void;
}

type Handler = (request: Request) => Promise<Response>;

const goneProblem = (policy: DeprecationPolicy, title: string, status: number): Response =>
  Response.json(
    {
      type: "https://api.example.com/problems/endpoint-retired",
      title,
      status,
      detail: `Use ${policy.replacement} instead.`,
      migrationGuide: policy.migrationGuide,
    },
    {
      status,
      headers: {
        "content-type": "application/problem+json",
        link: `<${policy.migrationGuide}>; rel="sunset"; type="text/html"`,
      },
    },
  );

export function withDeprecation(next: Handler, usage: UsageRecorder, now: () => Date = () => new Date()): Handler {
  return async (request) => {
    const path = new URL(request.url).pathname;
    const policy = DEPRECATIONS.find((p) => p.route.test(path));
    if (!policy) return next(request);

    const at = now();
    const clientId = request.headers.get("x-client-id") ?? "unknown";

    if (at >= policy.sunsetAt) {
      usage.record({ route: path, clientId, at, phase: "retired" });
      return goneProblem(policy, "This endpoint has been retired", 410);
    }
    if (policy.brownouts.some((b) => at >= b.start && at < b.end)) {
      usage.record({ route: path, clientId, at, phase: "brownout" });
      return goneProblem(policy, "Scheduled brownout of a deprecated endpoint", 410);
    }

    usage.record({ route: path, clientId, at, phase: "deprecated" });
    const response = await next(request);
    const headers = new Headers(response.headers);
    headers.set("deprecation", `@${Math.floor(policy.deprecatedAt.getTime() / 1000)}`); // RFC 9745
    headers.set("sunset", policy.sunsetAt.toUTCString()); // RFC 8594, HTTP-date
    headers.append("link", `<${policy.migrationGuide}>; rel="deprecation"; type="text/html"`);
    return new Response(response.body, { status: response.status, statusText: response.statusText, headers });
  };
}
```

Del lado del cliente, un envoltorio delgado alrededor de `fetch` convierte los encabezados en advertencias que aparecen en los logs y en los paneles del propio integrador, que es donde un equipo ocupado de verdad las va a notar.

```typescript
interface DeprecationNotice {
  url: string;
  deprecatedSince?: Date;
  sunset?: Date;
  info?: string;
}

function parseDeprecation(value: string | null): Date | undefined {
  const match = value?.match(/^@(-?\d+)$/); // RFC 9745 structured date
  return match ? new Date(Number(match[1]) * 1000) : undefined;
}

function parseLink(header: string | null, rel: string): string | undefined {
  const pattern = new RegExp(`<([^>]+)>[^,]*rel="?${rel}"?`);
  return header?.match(pattern)?.[1];
}

export function createApiClient(report: (notice: DeprecationNotice) => void) {
  const alreadyReported = new Set<string>();
  return async (input: string, init?: RequestInit): Promise<Response> => {
    const response = await fetch(input, init);
    const deprecation = response.headers.get("deprecation");
    const sunset = response.headers.get("sunset");
    if ((deprecation || sunset) && !alreadyReported.has(new URL(input).pathname)) {
      alreadyReported.add(new URL(input).pathname);
      report({
        url: input,
        deprecatedSince: parseDeprecation(deprecation),
        sunset: sunset ? new Date(sunset) : undefined,
        info: parseLink(response.headers.get("link"), "deprecation"),
      });
    }
    return response;
  };
}

const api = createApiClient((notice) =>
  console.warn(`Deprecated API in use: ${notice.url}; sunset ${notice.sunset?.toISOString() ?? "unannounced"}; see ${notice.info ?? "provider docs"}`),
);
const tracking = await api("https://api.example.com/v1/shipments/SHP-2231/track");
```

Con esto en su lugar, el minorista del problema habría visto una advertencia en sus logs durante un año, el proveedor habría sabido que su clave de API era la última con uso intenso, y un apagón parcial de 30 minutos en noviembre habría hecho imposible no ver la dependencia antes de enero.

## Cuándo usarlo

- Necesitas quitar o reemplazar un endpoint, un campo, un parámetro o una versión que pueden usar clientes externos o de otros equipos.
- La API es pública o de cara a socios, y no puedes coordinar un despliegue simultáneo con cada cliente.
- Una funcionalidad tiene un coste de mantenimiento real: exposición de seguridad, una dependencia de origen que desaparece o un mantenimiento importante.
- Mantienes varias versiones de la API y necesitas retirar la más antigua según un calendario.
- Quieres construir una reputación de cambios predecibles que haga que los integradores se sientan cómodos adoptando funcionalidades nuevas.

## Cuándo no usarlo

- Todos los clientes están en una sola base de código o se despliegan juntos. Cambia el código y a quienes lo llaman en un solo commit; [Expandir y contraer](../expandir-y-contraer/) cubre la secuencia segura.
- La funcionalidad está en una etapa explícitamente experimental o alfa cuya política permite quitarla sin aviso. Anúncialo de todos modos, pero no se debe un periodo de retiro largo.
- Un problema de seguridad urgente exige quitarla de inmediato. Actúa primero, comunica con claridad y acepta la rotura; el proceso de deprecación es para el cambio planificado.
- Solo quieres cambiar el comportamiento de forma compatible, como añadir un campo opcional. Eso no es una deprecación; los clientes bien hechos con [Lector tolerante](../lector-tolerante/) lo van a absorber.
- Estás reemplazando de forma incremental todo un sistema heredado. Esa es la [Aplicación higuera estranguladora](../aplicación-higuera-estranguladora/) a nivel de sistema; la deprecación es una de las herramientas que usa para las interfaces individuales.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Los clientes reciben un aviso anticipado y legible por máquinas | Los caminos antiguo y nuevo deben ejecutarse lado a lado durante meses |
| Las decisiones de retiro se basan en el uso medido | Requiere identificar a los clientes y analítica de uso |
| Una política predecible genera confianza con los integradores | Los periodos de aviso largos frenan la limpieza y el rediseño |
| Los apagones parciales sacan a la luz las integraciones olvidadas antes de que sea demasiado tarde | Los apagones parciales causan errores a propósito y necesitan una comunicación cuidadosa |
| `410 Gone` con un enlace de migración convierte la rotura en orientación | Algunos clientes ignoran todas las señales hasta el día en que se rompe |

La tensión central está entre la necesidad del proveedor de seguir adelante y la necesidad de estabilidad de los clientes. Los calendarios cortos mantienen limpia la base de código pero rompen a los integradores y erosionan la confianza; los calendarios largos protegen a los clientes pero hacen permanente cada error. Una política publicada resuelve de antemano la mayor parte de la discusión: una vez que todos conocen las reglas, cada deprecación pasa a ser un problema de ejecución y no una negociación. Los datos de uso resuelven el resto, porque el momento correcto para quitar algo es cuando quienes todavía lo llaman son conocidos, ya fueron contactados y son pocos.

## Notas de implementación

- **Mantén consistentes las fechas.** La fecha de retiro debe venir después de la fecha de deprecación, y ambas deben coincidir con tu documentación y con la política que publicaste.
- **Los formatos de los encabezados difieren.** `Deprecation` (RFC 9745) usa una fecha estructurada como `@1767225599`; `Sunset` (RFC 8594) usa una fecha HTTP. Algunos proveedores adoptaron `Deprecation` de borradores anteriores con una fecha HTTP o un booleano, así que los clientes tolerantes deberían gestionar más de una forma.
- **Identifica a los clientes.** El rastreo de uso es tan bueno como la identificación de los clientes. Exige claves de API o IDs de cliente de OAuth, y fomenta un `User-Agent` con sentido.
- **Depreca campos, no solo endpoints.** Marca las propiedades con `deprecated: true` en el esquema, registra su uso y deja de rellenarlas solo después de la fecha de retiro. Los [Contratos dirigidos por el consumidor](../contratos-dirigidos-por-el-consumidor/) te dicen exactamente qué consumidores siguen leyendo un campo.
- **Anuncia por varios canales.** Registros de cambios, correo a los dueños de las claves, avisos en el panel, notas de versión de los SDKs y los propios encabezados. Ningún canal por sí solo le llega a todos.
- **Planifica con cuidado los apagones parciales.** Anúncialos, empieza con ventanas cortas, prográmalos en horario laboral cuando los dueños puedan reaccionar y haz que el mensaje de error apunte directo a la guía de migración.
- **Conserva la lápida.** Después del retiro, sirve `410 Gone` con un enlace durante meses antes de borrar la ruta, para que quienes llamen tarde reciban orientación y no un misterio.
- **Haz que el gateway haga el trabajo.** Centralizar los encabezados, las métricas y las respuestas `410` en una [Pasarela de API](../pasarela-de-api/) mantiene a los servicios libres de lógica de ciclo de vida.

## Usos conocidos

- Kubernetes publica una política de deprecación formal con periodos mínimos de soporte por nivel de estabilidad y, desde la versión 1.19, devuelve un encabezado de advertencia cuando los clientes llaman a APIs deprecadas, que `kubectl` muestra.
- La API REST de GitHub mantiene cada versión de la API basada en fechas durante al menos 24 meses después de que sale una más nueva, envía los encabezados `Deprecation` y `Sunset` mientras una versión se acerca a su fin y después devuelve `410 Gone`.
- Las APIs de Google definen los niveles de estabilidad y las expectativas de deprecación en la AIP-181 y la AIP-185.
- Stripe fija cada cuenta a una versión de la API con fecha y documenta las actualizaciones entre versiones, así que el comportamiento antiguo sigue disponible hasta que el integrador decide migrar.
- El indicador `deprecated` de OpenAPI la muestran las herramientas de documentación y la respetan muchos generadores de código, que marcan como deprecados los métodos generados.

## Patrones relacionados

- [Versionado de API](../versionado-de-api/): crea el sucesor al que migran los clientes; la deprecación retira al predecesor.
- [Expandir y contraer](../expandir-y-contraer/): el mismo ritmo de expandir, migrar y quitar para los esquemas y las interfaces internas donde controlas a todos los que llaman.
- [Aplicación higuera estranguladora](../aplicación-higuera-estranguladora/): reemplaza un sistema completo de forma incremental, deprecando sus interfaces pieza por pieza.
- [Contratos dirigidos por el consumidor](../contratos-dirigidos-por-el-consumidor/): revelan qué consumidores dependen de qué, lo que hace seguras las decisiones de retiro.
- [Lector tolerante](../lector-tolerante/): los clientes que ignoran los campos desconocidos hacen indoloro el cambio aditivo y reducen la necesidad de deprecaciones.
- [Detalles del problema](../detalles-del-problema/): el formato del cuerpo para las respuestas `410 Gone` y de los apagones parciales.
- [Pasarela de API](../pasarela-de-api/): un lugar natural para añadir los encabezados de deprecación y recopilar el uso.

## Referencias y lecturas adicionales

- S. Dalal y E. Wilde, RFC 9745, «The Deprecation HTTP Response Header Field», IETF, 2025. <https://www.rfc-editor.org/rfc/rfc9745>
- E. Wilde, RFC 8594, «The Sunset HTTP Header Field», IETF, 2019. <https://www.rfc-editor.org/rfc/rfc8594>
- Google, «AIP-185: API Versioning», API Improvement Proposals. <https://google.aip.dev/185>
- Google, «AIP-180: Backwards compatibility», API Improvement Proposals. <https://google.aip.dev/180>
- Kubernetes, «Kubernetes Deprecation Policy», documentación de Kubernetes. <https://kubernetes.io/docs/reference/deprecation-policy/>
- Kubernetes, «Warning: Helpful Warnings Ahead», blog de Kubernetes, 2020. <https://kubernetes.io/blog/2020/09/03/warnings/>
- GitHub, «API Versions», GitHub Docs. <https://docs.github.com/en/rest/about-the-rest-api/api-versions>
- Olaf Zimmermann, Mirko Stocker, Daniel Lübke, Uwe Zdun y Cesare Pautasso, *Patterns for API Design*, Addison-Wesley, 2022. Cubre patrones de evolución que incluyen Aggressive Obsolescence, Limited Lifetime Guarantee y Two in Production. <https://www.informit.com/store/patterns-for-api-design-simplifying-integration-with-9780137670109>
- Titus Winters, Tom Manshreck y Hyrum Wright (editores), *Software Engineering at Google*, O'Reilly Media, 2020. Incluye un capítulo sobre la deprecación.
- Hyrum Wright, «Hyrum's Law». <https://www.hyrumslaw.com/>
