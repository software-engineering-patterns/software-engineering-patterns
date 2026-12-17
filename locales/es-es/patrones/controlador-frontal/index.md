---
title: Controlador frontal
slug: controlador-frontal
category: enterprise-application
kind: pattern
summary: Encauza cada solicitud web a través de un solo objeto manejador que realiza una vez el trabajo compartido y luego despacha al comando que gestiona esa solicitud específica.
aliases:
  - Despachador
  - Despachador frontal
  - Front Controller
  - Dispatcher
  - Front Dispatcher
tags:
  - web
  - presentation
  - routing
  - poeaa
  - core-j2ee
related:
  - controlador-de-página
  - controlador-de-aplicación
  - comando
  - interceptor
  - modelo-vista-controlador
  - cadena-de-responsabilidad
  - pasarela-de-api
  - vista-de-plantilla
---
# Controlador frontal

## Resumen

Un controlador frontal es un objeto que recibe cada solicitud HTTP de una aplicación web. Hace el trabajo que necesita cada solicitud (decodificación, autenticación, registro, idioma, gestión de errores), decide qué manejador corresponde y le entrega la solicitud a ese manejador. El comportamiento que antes se copiaba en docenas de scripts de página vive en un solo lugar, y agregar una página nueva significa registrar un manejador nuevo, no repetir el código repetitivo.

## También conocido como

Despachador (Dispatcher), despachador frontal (Front Dispatcher). En la mayoría de los frameworks modernos lo encuentras con un nombre de producto: el dispatcher servlet, el router, el pipeline de solicitudes o el kernel.

## Intención

Proporcionar un punto de entrada único y centralizado para la gestión de solicitudes, para que el procesamiento transversal de las solicitudes se escriba una sola vez y la elección de qué código gestiona una solicitud se haga en un solo lugar configurable.

## Problema

Imagina una aplicación web de gestión de pedidos que creció una página a la vez. Cada URL corresponde a su propio script: `/orders/list`, `/orders/view`, `/orders/cancel`, `/invoices/download`. Cada script empieza con las mismas veinte líneas: analizar la cookie de sesión, cargar a la persona usuaria, verificar que pertenezca al inquilino correcto, fijar el idioma, abrir una transacción de base de datos, escribir una línea en el log de acceso y envolver todo en un try/catch que muestra la página de error.

Luego el equipo de seguridad pide una regla nueva: cada solicitud que cambia el estado debe llevar un token válido contra la [falsificación de solicitudes entre sitios](https://en.wikipedia.org/wiki/Cross-site_request_forgery). Buscas `POST` y encuentras 43 scripts. Parcheas 41. Los dos que se te pasaron los encuentra después una persona que hace pruebas de penetración. Al siguiente trimestre, alguien agrega encabezados de rastreo, y empieza la misma caza.

La duplicación es solo la mitad del problema. Como cada script es su propio punto de entrada, no hay un solo lugar para ver qué URLs existen, ni un solo lugar para decidir qué pasa con una ruta desconocida, ni forma de probar el comportamiento compartido sin levantar cada página. La disposición de archivos del servidor web se ha convertido silenciosamente en tu tabla de enrutamiento.

## Contexto y fuerzas

- **El comportamiento compartido es real y crece.** La autenticación, la autorización, la auditoría, la localización, la compresión y la gestión de errores se aplican a casi cada solicitud.
- **La duplicación se desvía.** El código repetitivo copiado empieza idéntico y diverge a medida que se corrigen bugs en algunas copias y no en otras.
- **El enrutamiento merece ser explícito.** Quieres un solo lugar que responda «¿qué gestiona esta URL?» y que pueda cambiar sin mover archivos.
- **Los manejadores deberían seguir siendo pequeños.** El código que cancela un pedido debería tratar sobre cancelar pedidos, no sobre cookies.
- **Flexibilidad frente a indirección.** Un despachador central agrega una capa entre la URL y el código. Demasiado ingenio en esa capa hace que la aplicación sea difícil de seguir.
- **El rendimiento importa en el punto de entrada.** Todo lo que está en el controlador frontal se ejecuta en cada solicitud, así que debe ser barato.

## Solución

Encauza todas las solicitudes a un solo objeto manejador, el controlador frontal, normalmente configurando el servidor web o el framework para que envíe cada ruta hacia él. El controlador frontal tiene dos trabajos. Primero, ejecuta el procesamiento compartido, idealmente como una cadena de pasos pequeños y componibles. Segundo, resuelve la solicitud a un objeto comando y lo ejecuta.

Los participantes son:

- **Controlador frontal (manejador)**: recibe cada solicitud, ejecuta el pipeline compartido y despacha.
- **Filtros o interceptores**: pasos pequeños que envuelven la gestión de la solicitud (autenticación, registro, transacciones). A menudo se construyen como una [Cadena de responsabilidad](../cadena-de-responsabilidad/) o con [Interceptor](../interceptor/).
- **Despachador o enrutador**: asocia una solicitud (método, ruta y a veces encabezados) con un comando. La asociación puede ser una tabla estática, una convención de nombres o configuración.
- **Comandos**: un objeto por acción, en el sentido del patrón [Comando](../comando/). Cada uno recibe un contexto de solicitud y produce un resultado.
- **Vista**: genera la salida a partir del resultado, normalmente mediante [Vista de plantilla](../vista-de-plantilla/) o [Vista de transformación](../vista-de-transformación/).

La versión de Fowler en *Patterns of Enterprise Application Architecture* (PoEAA) divide el controlador en un manejador web y una jerarquía de comandos, y señala que el manejador puede elegir los comandos de forma estática (una tabla de búsqueda) o dinámica (derivando un nombre de clase a partir de la URL). El catálogo Core J2EE Patterns de Alur, Crupi y Malks describe la misma idea para los servlets, junto con Intercepting Filter para el preprocesamiento y el posprocesamiento.

## Estructura

```mermaid
flowchart LR
    Client -->|HTTP request| FC[Front controller]
    FC --> F1[Auth filter]
    F1 --> F2[Logging filter]
    F2 --> R[Router]
    R -->|GET /orders/:id| C1[ShowOrder command]
    R -->|POST /orders/:id/cancel| C2[CancelOrder command]
    R -->|no match| C3[NotFound command]
    C1 --> V[View]
    C2 --> V
    C3 --> V
    V -->|HTTP response| Client
```

Cada solicitud entra por el controlador frontal. Pasa por la cadena de filtros, donde cada filtro puede enriquecer el contexto, cortar el camino con una respuesta (un 401, por ejemplo) o dejar que la solicitud continúe. Luego el enrutador elige exactamente un comando. El comando habla con el dominio o con la [Capa de servicio](../capa-de-servicio/), devuelve un resultado, y la vista convierte ese resultado en una respuesta. Nada en el comando sabe cómo se autenticó o se registró la solicitud.

## Ejemplo

Este ejemplo usa el módulo integrado `http` de Node para que el patrón se vea sin un framework. Los comandos son funciones simples, los filtros se componen a su alrededor y el enrutador es una tabla pequeña.

```typescript
import { createServer, type IncomingMessage, type ServerResponse } from "node:http";

interface User { id: string; tenantId: string; roles: string[] }

interface RequestContext {
  method: string;
  path: string;
  params: Record<string, string>;
  query: URLSearchParams;
  headers: IncomingMessage["headers"];
  body: unknown;
  user?: User;
  isPublic: boolean;
  requestId: string;
}

type Result =
  | { kind: "json"; status: number; data: unknown }
  | { kind: "redirect"; location: string }
  | { kind: "error"; status: number; message: string };

type Command = (ctx: RequestContext) => Promise<Result>;
type Filter = (ctx: RequestContext, next: Command) => Promise<Result>;

interface Route { method: string; pattern: RegExp; keys: string[]; command: Command; public?: boolean }

class Router {
  private readonly routes: Route[] = [];

  add(method: string, path: string, command: Command, options: { public?: boolean } = {}): this {
    const keys: string[] = [];
    const source = path.replace(/:(\w+)/g, (_, key: string) => {
      keys.push(key);
      return "([^/]+)";
    });
    this.routes.push({ method, pattern: new RegExp(`^${source}$`), keys, command, public: options.public });
    return this;
  }

  resolve(method: string, path: string): { route: Route; params: Record<string, string> } | undefined {
    for (const route of this.routes) {
      if (route.method !== method) continue;
      const match = route.pattern.exec(path);
      if (!match) continue;
      const params = Object.fromEntries(route.keys.map((k, i) => [k, decodeURIComponent(match[i + 1])]));
      return { route, params };
    }
    return undefined;
  }
}

class FrontController {
  constructor(private readonly router: Router, private readonly filters: Filter[]) {}

  async handle(req: IncomingMessage, res: ServerResponse): Promise<void> {
    const url = new URL(req.url ?? "/", "http://localhost");
    const ctx: RequestContext = {
      method: req.method ?? "GET",
      path: url.pathname,
      params: {},
      query: url.searchParams,
      headers: req.headers,
      body: await readJson(req),
      isPublic: false,
      requestId: crypto.randomUUID(),
    };

    const resolved = this.router.resolve(ctx.method, ctx.path);
    ctx.isPublic = resolved?.route.public ?? false;
    const command: Command = resolved
      ? async (c) => resolved.route.command({ ...c, params: resolved.params })
      : async () => ({ kind: "error", status: 404, message: "Not found" });

    // Compose filters so the first one in the list runs outermost.
    const pipeline = this.filters.reduceRight<Command>((next, filter) => (c) => filter(c, next), command);
    write(res, await pipeline(ctx));
  }
}

const errorFilter: Filter = async (ctx, next) => {
  try {
    return await next(ctx);
  } catch (error) {
    console.error(`[${ctx.requestId}] unhandled error`, error);
    return { kind: "error", status: 500, message: "Something went wrong" };
  }
};

const loggingFilter: Filter = async (ctx, next) => {
  const started = performance.now();
  const result = await next(ctx);
  const status = result.kind === "redirect" ? 303 : result.status;
  console.info(`${ctx.method} ${ctx.path} ${status} ${Math.round(performance.now() - started)}ms`);
  return result;
};

const authFilter = (sessions: Map<string, User>): Filter => async (ctx, next) => {
  if (ctx.isPublic) return next(ctx);
  const token = ctx.headers.authorization?.replace(/^Bearer /, "");
  const user = token ? sessions.get(token) : undefined;
  if (!user) return { kind: "error", status: 401, message: "Sign in required" };
  return next({ ...ctx, user });
};

// Commands: each one is about its action and nothing else.
const showOrder: Command = async (ctx) => {
  const order = await orders.find(ctx.user!.tenantId, ctx.params.orderId);
  return order
    ? { kind: "json", status: 200, data: order }
    : { kind: "error", status: 404, message: "Order not found" };
};

const cancelOrder: Command = async (ctx) => {
  await orders.cancel(ctx.user!.tenantId, ctx.params.orderId, ctx.user!.id);
  return { kind: "redirect", location: `/orders/${ctx.params.orderId}` };
};

function write(res: ServerResponse, result: Result): void {
  if (result.kind === "redirect") {
    res.writeHead(303, { location: result.location }).end();
    return;
  }
  const payload = result.kind === "json" ? result.data : { error: result.message };
  res.writeHead(result.status, { "content-type": "application/json" }).end(JSON.stringify(payload));
}

async function readJson(req: IncomingMessage): Promise<unknown> {
  const chunks: Buffer[] = [];
  for await (const chunk of req) chunks.push(chunk as Buffer);
  if (chunks.length === 0) return undefined;
  try {
    return JSON.parse(Buffer.concat(chunks).toString("utf8"));
  } catch {
    return undefined;
  }
}

declare const orders: {
  find(tenantId: string, orderId: string): Promise<unknown | undefined>;
  cancel(tenantId: string, orderId: string, actorId: string): Promise<void>;
};
declare const sessions: Map<string, User>;
```

Conectarlo todo es donde se ve la recompensa. La tabla de enrutamiento es una lista legible, y el comportamiento compartido es una lista ordenada de filtros.

```typescript
const router = new Router()
  .add("GET", "/health", async () => ({ kind: "json", status: 200, data: { ok: true } }), { public: true })
  .add("GET", "/orders/:orderId", showOrder)
  .add("POST", "/orders/:orderId/cancel", cancelOrder);

const controller = new FrontController(router, [errorFilter, loggingFilter, authFilter(sessions)]);

createServer((req, res) => {
  void controller.handle(req, res);
}).listen(8080);
```

Cuando el equipo de seguridad pide verificaciones contra la falsificación de solicitudes en cada POST, agregas un filtro a esa lista. Cuando necesitas un endpoint que se salte la autenticación, como una verificación de salud, tomas esa decisión de forma visible con la bandera `public` de la ruta, en lugar de olvidar pegar un bloque de código.

## Cuándo usarlo

- Muchas solicitudes comparten pasos de procesamiento como la autenticación, la auditoría, las transacciones o la localización, y quieres escribirlos una sola vez.
- Quieres una sola tabla de enrutamiento que se pueda inspeccionar en lugar de un espacio de URLs que refleja el sistema de archivos.
- Necesitas una gestión consistente de rutas desconocidas, errores y negociación de contenido en toda la aplicación.
- Distintos equipos agregan páginas, y quieres un contrato pequeño y uniforme (un comando) que implementen.
- Tienes previsto agregar comportamiento en tiempo de ejecución, como banderas de funcionalidad o filtros por inquilino, sin tocar cada manejador.

## Cuándo no usarlo

- Un sitio diminuto con un puñado de páginas y sin lógica compartida, donde un [Controlador de página](../controlador-de-página/) por página es más simple e igual de claro.
- Cuando el framework que ya usas ofrece un controlador frontal (casi todos los frameworks web modernos lo hacen). Usa su enrutador y su middleware en lugar de construir otro despachador encima.
- Como lugar para poner la navegación de varios pasos o la lógica del flujo de pantallas. Eso pertenece a un [Controlador de aplicación](../controlador-de-aplicación/), en el que delega el controlador frontal.
- Como hogar de las reglas de negocio. Si los filtros empiezan a verificar límites de crédito o niveles de inventario, la lógica se escapó de su capa.
- Cuando necesitas preocupaciones entre servicios en el borde de la red (límites de tasa, terminación TLS, distribución de solicitudes entre servicios). Eso es una [Pasarela de API](../pasarela-de-api/), que cumple un papel parecido entre servicios en lugar de dentro de una aplicación.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| La lógica transversal de las solicitudes vive en un solo lugar | Cada solicitud paga por el pipeline compartido, así que debe mantenerse ligero |
| Una sola tabla de enrutamiento documenta el espacio de URLs | Un nivel más de indirección entre una URL y el código que se ejecuta |
| Los comandos son pequeños, uniformes y fáciles de probar unitariamente | El despacho dinámico por convención de nombres puede hacer difícil responder «¿qué se ejecuta aquí?» |
| Los filtros pueden agregarse, quitarse o reordenarse mediante configuración | El orden de los filtros importa, y los bugs por un mal orden son sutiles |
| Errores, páginas de no encontrado y registros consistentes | Un bug en el controlador frontal rompe todas las páginas a la vez |

La tensión central está entre la centralización y la transparencia. Llevar todo a un solo punto de entrada elimina la duplicación y hace que las políticas puedan hacerse cumplir, pero también oculta el camino de la URL al código detrás de un enrutador y una cadena de filtros. Mantén la tabla de enrutamiento explícita y cerca del código, mantén los filtros pocos y bien nombrados, y prefiere el registro estático de rutas sobre la reflexión ingeniosa a menos que tengas una razón de peso.

## Notas de implementación

- **Mantén delgado el controlador.** Debería construir el contexto, ejecutar los filtros, despachar y generar la salida. Las decisiones de dominio pertenecen a los comandos y a los servicios que llaman.
- **Haz explícito el orden de los filtros.** La gestión de errores normalmente va en la capa más externa, luego el registro y el rastreo, luego la autenticación, luego la autorización y luego las transacciones. Escribe ese orden en una sola lista.
- **Corta el camino con limpieza.** Un filtro que rechaza una solicitud devuelve un resultado en lugar de lanzar una excepción, para que los filtros externos todavía puedan registrar y decorar la respuesta.
- **Prefiere las rutas estáticas.** Las tablas de búsqueda son rápidas, fáciles de buscar con grep y seguras. Construir nombres de clase a partir de segmentos de la URL invita a bugs de manipulación de rutas y a sorpresas.
- **Prueba en dos capas.** Haz pruebas unitarias de cada comando con un contexto construido a mano. Luego ejecuta unas cuantas pruebas de extremo a extremo a través del controlador frontal para verificar el enrutamiento y el orden de los filtros.
- **Cuidado con las asignaciones por solicitud.** Componer el pipeline de filtros una vez al arrancar, en lugar de en cada solicitud, es una mejora fácil en las rutas críticas.

## Usos conocidos

- El `DispatcherServlet` de Spring MVC es un controlador frontal de libro de texto: un servlet recibe las solicitudes y delega en handler mappings, handler adapters y view resolvers.
- ASP.NET Core envía cada solicitud a través de un pipeline de middleware y del enrutamiento de endpoints antes de invocar una acción de controlador o un manejador de minimal API.
- Express, Koa y Fastify en Node.js encauzan todas las solicitudes a través de un objeto de aplicación con una pila ordenada de middleware.
- Ruby on Rails encauza las solicitudes a través del middleware de Rack hacia su enrutador, que despacha a acciones de controlador.
- Los frameworks de PHP como Symfony y Laravel canalizan las solicitudes por un solo punto de entrada `index.php` y un kernel HTTP; PSR-15 estandariza el contrato del middleware.

## Patrones relacionados

- [Controlador de página](../controlador-de-página/): la alternativa, un controlador por página o acción; más simple, pero la lógica compartida debe heredarse o repetirse.
- [Controlador de aplicación](../controlador-de-aplicación/): decide el flujo de pantallas y qué vista sigue; un controlador frontal a menudo delega en uno.
- [Comando](../comando/): la forma habitual de los manejadores a los que despacha el controlador frontal.
- [Interceptor](../interceptor/): el mecanismo para conectar el preprocesamiento y el posprocesamiento al pipeline.
- [Cadena de responsabilidad](../cadena-de-responsabilidad/): la estructura detrás de la mayoría de las cadenas de filtros y de middleware.
- [Modelo-vista-controlador](../modelo-vista-controlador/): el controlador frontal es el lado de entrada, el «controlador», de los frameworks MVC web.
- [Vista de plantilla](../vista-de-plantilla/): una forma común de generar la salida de lo que devuelve el comando despachado.
- [Pasarela de API](../pasarela-de-api/): un solo punto de entrada frente a muchos servicios, que opera a nivel de red en lugar de dentro de una aplicación.

## Referencias y lecturas adicionales

- Martin Fowler, *Patterns of Enterprise Application Architecture*, Addison-Wesley, 2002, capítulo 14, «Web Presentation Patterns». <https://martinfowler.com/books/eaa.html>
- Martin Fowler, «Front Controller», catálogo de PoEAA. <https://martinfowler.com/eaaCatalog/frontController.html>
- Deepak Alur, John Crupi y Dan Malks, *Core J2EE Patterns: Best Practices and Design Strategies*, 2.ª edición, Prentice Hall, 2003.
- Oracle, «Core J2EE Patterns: Front Controller». <https://www.oracle.com/java/technologies/front-controller.html>
- Oracle, «Core J2EE Patterns: Intercepting Filter». <https://www.oracle.com/java/technologies/intercepting-filter.html>
- Referencia de Spring Framework, «DispatcherServlet». <https://docs.spring.io/spring-framework/reference/web/webmvc/mvc-servlet.html>
- Microsoft, «ASP.NET Core Middleware». <https://learn.microsoft.com/en-us/aspnet/core/fundamentals/middleware/>
- PHP-FIG, «PSR-15: HTTP Server Request Handlers». <https://www.php-fig.org/psr/psr-15/>
- Wikipedia, «Front controller». <https://en.wikipedia.org/wiki/Front_controller>
