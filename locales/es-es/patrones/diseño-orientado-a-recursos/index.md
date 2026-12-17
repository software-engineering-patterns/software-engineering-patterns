---
title: Diseño orientado a recursos
slug: diseño-orientado-a-recursos
category: api-design
kind: pattern
summary: Modela una API como una jerarquía de recursos con nombre que se manipulan mediante un conjunto pequeño y uniforme de métodos estándar, en lugar de como una lista creciente de procedimientos hechos a medida.
aliases:
  - Arquitectura orientada a recursos
  - Diseño de API basado en recursos
  - Resource-Oriented Design
  - Resource-Oriented Architecture
  - ROA
  - Resource-based API design
tags:
  - rest
  - http
  - api
  - naming
related:
  - hateoas
  - paginación
  - operación-de-larga-duración
  - versionado-de-api
  - solicitud-condicional
  - respuesta-parcial
  - invocación-de-procedimiento-remoto
  - diseño-api-primero
---
# Diseño orientado a recursos

## Resumen

El diseño orientado a recursos modela una API como un conjunto de sustantivos (recursos) organizados en una jerarquía, cada uno con un nombre estable, y opera sobre ellos mediante un conjunto pequeño y uniforme de métodos estándar: obtener, listar, crear, actualizar y borrar. El comportamiento que no encaja en esos métodos se convierte en un método personalizado, con un nombre cuidadoso, sobre un recurso. El resultado es una API que los clientes pueden aprender una vez y después predecir, porque cada recurso se comporta de la misma manera.

## También conocido como

Arquitectura orientada a recursos (Resource-Oriented Architecture, ROA), el nombre que le dieron Leonard Richardson y Sam Ruby en *RESTful Web Services*. Muchos equipos simplemente dicen diseño «basado en recursos» o «RESTful», aunque la orientación a recursos no requiere todas las restricciones de REST.

## Intención

Darle a cada concepto importante del dominio un nombre estable y direccionable, y hacer uniformes las operaciones sobre él, para que la superficie de la API crezca con el número de conceptos y no con el número de casos de uso.

## Problema

Imagina una API de gestión de pedidos que creció un endpoint a la vez. La primera versión tenía `POST /createOrder` y `POST /getOrderById`. El equipo móvil necesitó `POST /getOrdersForCustomer`, y después `POST /getRecentOrdersForCustomerWithItems`. Preparación de pedidos pidió `POST /markOrderShipped` y `POST /updateOrderAddress`. Soporte necesitó `POST /cancelOrderAndRefund`, que nadie podía llamar dos veces de forma segura. Después de dos años la API tiene 140 operaciones, y cada una tiene su propia forma de petición, sus propias convenciones de error y su propia idea del aspecto de un identificador de pedido.

Cada cliente nuevo tiene que leer la lista completa. Las cachés no pueden ayudar porque cada llamada es un `POST`. Los gateways no pueden aplicar políticas como «las lecturas se reintentan, las escrituras no» porque el método HTTP no dice nada. Las reglas de autorización se escriben por endpoint, así que `getRecentOrdersForCustomerWithItems` se salta en silencio una verificación de tenant que `getOrderById` sí tiene. Nadie puede responder «¿cuáles son todas las cosas que puedes hacerle a un pedido?» sin hacer grep en el código.

Este es el estilo de [llamada a procedimiento remoto](https://en.wikipedia.org/wiki/Remote_procedure_call) llevado a su fin natural. Cada operación tenía sentido de forma aislada; la suma es una API sin forma.

## Contexto y fuerzas

- **Los clientes superan en número a los servidores.** Cada irregularidad de la API la paga cada equipo cliente, en cada lenguaje, para siempre.
- **Los casos de uso siguen llegando.** Si cada caso de uso nuevo significa una operación nueva, la superficie crece sin límite.
- **El dominio tiene una estructura natural.** Las tiendas tienen pedidos, los pedidos tienen líneas. Las personas usuarias ya piensan en esos sustantivos.
- **La infraestructura entiende la semántica de HTTP.** Las cachés, los proxies, los gateways y las bibliotecas de reintentos tratan `GET`, `PUT` y `DELETE` de forma distinta a `POST`, pero solo si los usas como se pretende.
- **Algunas operaciones no son actualizaciones de datos.** «Cancela este pedido» o «envía esta factura» llevan un significado de negocio que una simple actualización de campo esconde.
- **Los nombres sobreviven a las implementaciones.** Los identificadores que filtran claves de la base de datos o fronteras entre servicios se rompen cuando estas cambian.

## Solución

Diseña primero los sustantivos, y después deja que un vocabulario fijo de verbos opere sobre ellos.

1. **Identifica los recursos.** Un recurso es cualquier cosa lo bastante importante como para tener su propio nombre: una tienda, un pedido, una línea, un envío. Agrúpalos en colecciones y organízalos en una jerarquía que refleje la propiedad, por ejemplo `stores/{store}/orders/{order}`.
2. **Dale a cada recurso un nombre estable.** Las API Improvement Proposals de Google lo llaman el nombre del recurso: una ruta relativa de [identificador uniforme de recursos](https://en.wikipedia.org/wiki/Uniform_Resource_Identifier) hecha de identificadores de colección y de IDs de recurso alternados. El nombre es la identidad del recurso en cada petición, respuesta, línea de log y verificación de permisos.
3. **Aplica los métodos estándar.** Get, List, Create, Update y Delete corresponden a `GET` de HTTP, `GET` sobre una colección, `POST`, `PATCH` y `DELETE`. Tienen formas de petición y respuesta uniformes en todos los recursos, y ese es justamente el punto: una vez que un cliente puede listar pedidos, puede listar envíos.
4. **Usa los métodos personalizados con moderación.** Cuando una operación tiene un significado más allá de actualizar un campo (cancelar, archivar, mover), exponla como un método personalizado sobre el recurso, por convención `POST /v1/stores/berlin/orders/o-123:cancel`. Los métodos personalizados son la salida de emergencia, no lo predeterminado.
5. **Mantén consistentes las representaciones.** El mismo recurso devuelve la misma forma desde Get, List, Create y Update, incluidos los campos de solo salida como `createTime` y `etag`.

Los participantes son:

- **Recurso**: un concepto del dominio con un nombre, un esquema y un ciclo de vida.
- **Colección**: un conjunto con nombre de recursos de un tipo, el destino de List y Create.
- **Nombre del recurso**: el identificador estable y jerárquico.
- **Métodos estándar**: las operaciones uniformes que cada recurso admite donde tienen sentido.
- **Métodos personalizados**: operaciones con nombre, en el ámbito de un recurso, para el comportamiento que los métodos estándar no pueden expresar.

Esto se parece mucho al estilo arquitectónico [REST](https://en.wikipedia.org/wiki/REST) que describió Roy Fielding, pero es más estrecho. El diseño orientado a recursos trata del modelado y de los nombres. La navegación guiada por hipermedia, la restricción que REST añade encima, es una decisión aparte que se cubre en [HATEOAS](../hateoas/).

## Estructura

```mermaid
flowchart TD
    Client["API client"] -->|"GET, POST, PATCH, DELETE"| API["Resource API"]
    API --> Stores["stores (collection)"]
    Stores --> Store["stores/berlin"]
    Store --> Orders["stores/berlin/orders (collection)"]
    Orders --> Order["stores/berlin/orders/o-123"]
    Order --> Items[".../orders/o-123/lineItems (collection)"]
    Order -.->|"POST ...:cancel"| Cancel["custom method: cancel"]
```

El cliente nunca llama a «una operación»; se dirige a un recurso por su nombre y le aplica un método. Hay colecciones en cada nivel de la jerarquía, así que List y Create siempre apuntan a una colección y Get, Update y Delete siempre apuntan a un solo recurso. La arista punteada es un método personalizado: se sigue dirigiendo mediante el nombre del recurso, sigue siendo un `POST`, pero con un verbo que lleva un significado de negocio. Como la forma es regular, un gateway puede derivar los alcances de autorización, los límites de tasa y las entradas de auditoría solo a partir de la ruta y el método.

## Ejemplo

El dominio es un minorista con varias tiendas. Los pedidos pertenecen a las tiendas, y la API expone los cinco métodos estándar más un método personalizado `cancel`. El gestor usa los tipos estándar de la web `Request` y `Response`, así que se ejecuta en cualquier entorno de ejecución moderno de JavaScript.

```typescript
type OrderState = "DRAFT" | "SUBMITTED" | "SHIPPED" | "CANCELED";

interface LineItem {
  sku: string;
  quantity: number;
  unitPriceCents: number;
}

interface Order {
  name: string; // "stores/{store}/orders/{order}", output only
  customer: string; // "customers/{customer}"
  lineItems: LineItem[];
  state: OrderState; // changed only through methods, never patched directly
  createTime: string; // output only
  updateTime: string; // output only
  etag: string; // output only
}

interface OrderStore {
  get(name: string): Promise<Order | undefined>;
  list(parent: string, pageSize: number, pageToken?: string): Promise<{ orders: Order[]; nextPageToken: string }>;
  insert(order: Order): Promise<Order>;
  replace(order: Order, expectedEtag: string): Promise<Order>;
  remove(name: string): Promise<boolean>;
}

const ORDER_NAME = /^stores\/([a-z0-9-]{1,63})\/orders\/([a-z0-9-]{1,63})$/;
const STORE_NAME = /^stores\/([a-z0-9-]{1,63})$/;
const MUTABLE_FIELDS = new Set(["customer", "lineItems"]);

function json(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json" },
  });
}

function notFound(name: string): Response {
  return json(404, { error: { code: 404, status: "NOT_FOUND", message: `${name} not found` } });
}

export function createOrdersApi(store: OrderStore, newId: () => string, now: () => Date = () => new Date()) {
  return async function handle(request: Request): Promise<Response> {
    const url = new URL(request.url);
    const path = url.pathname.replace(/^\/v1\//, "");
    const [resourcePath, customMethod] = path.split(":");

    // Custom method: POST /v1/stores/{store}/orders/{order}:cancel
    if (customMethod === "cancel" && request.method === "POST" && ORDER_NAME.test(resourcePath)) {
      const order = await store.get(resourcePath);
      if (!order) return notFound(resourcePath);
      if (order.state === "SHIPPED") {
        return json(409, { error: { code: 409, status: "FAILED_PRECONDITION", message: "Shipped orders cannot be canceled" } });
      }
      if (order.state === "CANCELED") return json(200, order); // safe to call twice
      const canceled = { ...order, state: "CANCELED" as const, updateTime: now().toISOString() };
      return json(200, await store.replace(canceled, order.etag));
    }
    if (customMethod !== undefined) return json(404, { error: { code: 404, status: "NOT_FOUND", message: "Unknown method" } });

    // Collection: stores/{store}/orders
    if (resourcePath.endsWith("/orders") && STORE_NAME.test(resourcePath.slice(0, -"/orders".length))) {
      const parent = resourcePath.slice(0, -"/orders".length);
      if (request.method === "GET") {
        const pageSize = Math.min(Number(url.searchParams.get("pageSize") ?? 50) || 50, 200);
        const pageToken = url.searchParams.get("pageToken") ?? undefined;
        return json(200, await store.list(parent, pageSize, pageToken));
      }
      if (request.method === "POST") {
        const input = (await request.json()) as Pick<Order, "customer" | "lineItems">;
        const timestamp = now().toISOString();
        const created = await store.insert({
          name: `${parent}/orders/${newId()}`,
          customer: input.customer,
          lineItems: input.lineItems,
          state: "DRAFT",
          createTime: timestamp,
          updateTime: timestamp,
          etag: "",
        });
        return json(201, created);
      }
      return json(405, { error: { code: 405, status: "METHOD_NOT_ALLOWED", message: request.method } });
    }

    // Single resource: stores/{store}/orders/{order}
    if (!ORDER_NAME.test(resourcePath)) return notFound(resourcePath);
    const existing = await store.get(resourcePath);

    switch (request.method) {
      case "GET":
        return existing ? json(200, existing) : notFound(resourcePath);
      case "PATCH": {
        if (!existing) return notFound(resourcePath);
        const patch = (await request.json()) as Partial<Order>;
        const mask = (url.searchParams.get("updateMask") ?? "").split(",").filter(Boolean);
        const rejected = mask.filter((field) => !MUTABLE_FIELDS.has(field));
        if (mask.length === 0 || rejected.length > 0) {
          return json(400, { error: { code: 400, status: "INVALID_ARGUMENT", message: `Cannot update: ${rejected.join(", ") || "empty mask"}` } });
        }
        const updated: Order = { ...existing, updateTime: now().toISOString() };
        if (mask.includes("customer") && patch.customer) updated.customer = patch.customer;
        if (mask.includes("lineItems") && patch.lineItems) updated.lineItems = patch.lineItems;
        return json(200, await store.replace(updated, request.headers.get("if-match") ?? existing.etag));
      }
      case "DELETE":
        return (await store.remove(resourcePath)) ? new Response(null, { status: 204 }) : notFound(resourcePath);
      default:
        return json(405, { error: { code: 405, status: "METHOD_NOT_ALLOWED", message: request.method } });
    }
  };
}
```

Un cliente ve una superficie regular y puede escribir una sola función auxiliar genérica para cada tipo de recurso:

```typescript
const api = "https://retail.example.com/v1";

async function getResource<T>(name: string): Promise<T> {
  const response = await fetch(`${api}/${name}`);
  if (!response.ok) throw new Error(`GET ${name} failed with ${response.status}`);
  return (await response.json()) as T;
}

const order = await getResource<Order>("stores/berlin/orders/o-123");

await fetch(`${api}/${order.name}?updateMask=lineItems`, {
  method: "PATCH",
  headers: { "content-type": "application/json", "if-match": order.etag },
  body: JSON.stringify({ lineItems: [...order.lineItems, { sku: "MUG-01", quantity: 2, unitPriceCents: 1200 }] }),
});

await fetch(`${api}/${order.name}:cancel`, { method: "POST" });
```

Vale la pena notar tres decisiones. El campo `state` no está en la lista de campos permitidos de la máscara de actualización, así que la única forma de cancelar es el método `cancel`, que hace cumplir la regla de negocio sobre los pedidos ya enviados. El campo `name` es el identificador en todas partes, así que el cliente nunca construye URLs a partir de campos de ID separados. Y el método de listado ya acepta `pageSize` y `pageToken`, porque toda colección termina creciendo; consulta [Paginación](../paginación/).

## Cuándo usarlo

- Estás diseñando una API pública o entre equipos que muchos clientes consumirán durante años.
- El dominio tiene sustantivos claros con ciclos de vida: cuentas, pedidos, documentos, dispositivos, trabajos.
- Quieres que las herramientas genéricas (generadores de clientes, gateways, motores de políticas, logs de auditoría) funcionen en toda la API solo a partir de la ruta y el método.
- Quieres que las cachés HTTP, las solicitudes condicionales y los reintentos seguros de los métodos idempotentes funcionen sin casos especiales.
- Varios equipos aportan endpoints y necesitas un vocabulario de diseño compartido que los mantenga consistentes.

## Cuándo no usarlo

- La interacción es en el fondo un cálculo sin estado duradero, como «traduce este texto» o «califica esta imagen». Un solo método al estilo RPC es más honesto que inventar un recurso falso.
- Necesitas un protocolo bidireccional de flujo, como un servidor de juegos o un editor colaborativo; los diseños orientados a mensajes encajan mejor.
- La API es un enlace privado y conversador entre dos servicios de un mismo equipo, que se despliegan juntos. Un framework RPC con stubs generados puede ser más simple, y la [Invocación de procedimiento remoto](../invocación-de-procedimiento-remoto/) describe ese estilo.
- Los clientes necesitan obtener grafos de datos muy anidados en un solo viaje de ida y vuelta y tú controlas ambos extremos; un lenguaje de consulta puede servirles mejor que muchas lecturas de recursos.
- Los «recursos» solo reflejarían las tablas de la base de datos. El diseño de recursos debe seguir al dominio, no al esquema, y si todavía no puedes nombrar los conceptos del dominio, espera.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Superficie pequeña y predecible: aprende un recurso y conoces todos | Algunas operaciones se sienten forzadas cuando se meten a presión en CRUD (crear, leer, actualizar, borrar) |
| La infraestructura HTTP (cachés, proxies, reintentos) funciona como fue diseñada | Obtener datos relacionados puede requerir muchos viajes de ida y vuelta sin funcionalidades extra |
| Los nombres estables hacen uniformes los permisos, los logs y la auditoría | Elegir la jerarquía es una puerta de un solo sentido; mover un recurso después rompe los nombres |
| Escala con los conceptos del dominio, no con los casos de uso | Requiere un esfuerzo de modelado por adelantado y revisión del diseño |
| Se hacen posibles las bibliotecas cliente y las herramientas genéricas | Los métodos personalizados pueden volver a colarse y reintroducir la dispersión de RPC |

La tensión central está entre la uniformidad y la expresividad. Los métodos estándar hacen predecible la API, pero un dominio está lleno de verbos, y forzar «aprueba el préstamo» en `PATCH {status: APPROVED}` esconde reglas e invita a transiciones inválidas. La solución fiable es poner las transiciones de estado con reglas de negocio detrás de métodos personalizados (o modelar la acción misma como un recurso, como una colección `approvals`), y usar los métodos estándar para todo lo demás. Si más o menos más de uno de cada cinco métodos es personalizado, replantea el modelo de recursos en lugar de añadir más verbos.

## Notas de implementación

- **Nombra los recursos con IDs de colección en plural y campos en lowerCamelCase.** Elige una convención y hazla cumplir con un linter; el linter de las AIP de Google es un ejemplo de cómo hacerlo de forma automática.
- **Mantén poco profunda la jerarquía.** Dos o tres niveles es lo típico. Anidar mucho hace largos los nombres y dolorosas las mudanzas. Un recurso con varios dueños posibles por lo general pertenece al nivel superior, con un campo de referencia.
- **Haz que los nombres sean opacos para los clientes más allá de su patrón documentado.** Los clientes deben guardar y pasar `name`, no extraer de él claves de la base de datos.
- **Separa los campos de solo salida.** Ignora o rechaza las escrituras a `createTime`, `etag` y `state`, y documenta cuál es cuál.
- **Usa máscaras de campos o JSON Merge Patch para las actualizaciones.** Un `PUT` que reemplaza todo el recurso borra los campos que los clientes más antiguos no conocen.
- **Admite la concurrencia optimista.** Devuelve un `etag` y respeta `If-Match` en las escrituras; consulta [Solicitud condicional](../solicitud-condicional/).
- **Devuelve también el trabajo largo como un recurso.** Cuando Create o un método personalizado tarda minutos, devuelve un recurso de operación; consulta [Operación de larga duración](../operación-de-larga-duración/).
- **Prueba la forma, no solo el comportamiento.** Las pruebas de contrato que verifican que cada colección admite List con paginación y que cada recurso devuelve la misma representación desde Get y Update detectan la deriva pronto.

## Usos conocidos

- Las APIs de Google Cloud siguen el diseño orientado a recursos de principio a fin, documentado en la Google API Design Guide y en las API Improvement Proposals (AIP-121 y AIP-122).
- La API de Kubernetes está organizada como recursos con nombre y versionados en namespaces, que se manipulan con verbos uniformes (get, list, watch, create, update, patch, delete).
- La API REST de GitHub expone los repositorios, los issues y los pull requests como recursos anidados.
- Azure Resource Manager de Microsoft se dirige a todo mediante IDs de recurso jerárquicos bajo suscripciones y grupos de recursos.

## Patrones relacionados

- [HATEOAS](../hateoas/): añade enlaces de hipermedia encima de los recursos para que los clientes descubran las transiciones en lugar de codificarlas a mano.
- [Paginación](../paginación/): todo método List sobre una colección que crece la necesita.
- [Operación de larga duración](../operación-de-larga-duración/): modela el trabajo lento como un recurso de operación que los clientes consultan periódicamente.
- [Versionado de API](../versionado-de-api/): los nombres de los recursos por lo general llevan la versión mayor en el prefijo de la ruta.
- [Solicitud condicional](../solicitud-condicional/): los etags y las precondiciones hacen seguras las actualizaciones de recursos con nombre bajo concurrencia.
- [Respuesta parcial](../respuesta-parcial/): permite que los clientes pidan solo algunos campos de un recurso.
- [Invocación de procedimiento remoto](../invocación-de-procedimiento-remoto/): la alternativa centrada en procedimientos que este patrón evita a propósito en las APIs públicas.
- [Diseño API primero](../diseño-api-primero/): el proceso en el que por lo general ocurre el modelado de recursos.

## Referencias y lecturas adicionales

- Roy Thomas Fielding, *Architectural Styles and the Design of Network-based Software Architectures*, tesis doctoral, University of California, Irvine, 2000. <https://ics.uci.edu/~fielding/pubs/dissertation/top.htm>
- Leonard Richardson y Sam Ruby, *RESTful Web Services*, O'Reilly Media, 2007. El libro que le dio nombre a la arquitectura orientada a recursos.
- Google, «AIP-121: Resource-oriented design», API Improvement Proposals. <https://google.aip.dev/121>
- Google, «AIP-122: Resource names», API Improvement Proposals. <https://google.aip.dev/122>
- Google Cloud, «Resource-oriented design», API Design Guide. <https://cloud.google.com/apis/design/resources>
- JJ Geewax, *API Design Patterns*, Manning, 2021. <https://www.manning.com/books/api-design-patterns>
- Arnaud Lauret, *The Design of Web APIs*, Manning, 2019. <https://www.manning.com/books/the-design-of-web-apis>
- Microsoft, «Web API design best practices», Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/best-practices/api-design>
- Documentación de Kubernetes, «Kubernetes API Concepts». <https://kubernetes.io/docs/reference/using-api/api-concepts/>
- Wikipedia, «Resource-oriented architecture». <https://en.wikipedia.org/wiki/Resource-oriented_architecture>
