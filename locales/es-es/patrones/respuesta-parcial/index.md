---
title: Respuesta parcial
slug: respuesta-parcial
category: api-design
kind: pattern
summary: Deja que el cliente diga qué campos de un recurso necesita, y devuelve solo esos.
aliases:
  - Selección de campos
  - Conjuntos de campos dispersos
  - Máscara de campos
  - Lista de deseos
  - Partial Response
  - Field Selection
  - Sparse Fieldsets
  - Field Mask
  - Wish List
tags:
  - http
  - rest
  - performance
  - payload-size
related:
  - obtención-innecesaria
  - paginación
  - backends-para-frontends
  - filtro-de-contenido
  - solicitud-condicional
  - composición-de-api
  - diseño-orientado-a-recursos
---
# Respuesta parcial

## Resumen

Una respuesta parcial permite que el cliente nombre los campos que quiere, por ejemplo `?fields=id,status,total`, y el servidor devuelve una representación que contiene solo esos campos. Reduce las cargas, evita el trabajo caro para los datos que nadie lee y permite que un solo endpoint de propósito general sirva a clientes muy distintos. El coste es un contrato más complejo, más variantes en la caché y una capa de análisis y proyección en el servidor.

## También conocido como

Selección de campos (Field Selection), conjuntos de campos dispersos (Sparse Fieldsets, en JSON:API), máscara de campos o máscara de lectura (Field Mask o Read Mask, en las APIs de Google), `$select` (OData y Microsoft Graph) y lista de deseos (Wish List, en *Patterns for API Design* de Zimmermann y sus colegas). Una variante cercana ofrece un conjunto pequeño de **vistas** con nombre, como `BASIC` y `FULL`, en lugar de listas de campos arbitrarias.

## Intención

Permitir que cada cliente reciba exactamente el subconjunto de la representación de un recurso que necesita, para que el servidor haga menos trabajo, la red cargue menos bytes y a la API no le crezca un endpoint aparte por cada pantalla.

## Problema

Una API de gestión de pedidos devuelve un pedido completo desde `GET /v1/orders/{id}`: los campos del encabezado, el perfil del cliente, las direcciones de envío y de facturación, 40 líneas con detalles de producto, las autorizaciones de pago, el seguimiento del envío obtenido en vivo de una empresa de mensajería y un historial de auditoría. El documento completo pesa unos 60 KB y tarda 180 ms en construirse, la mayor parte en la consulta a la empresa de mensajería.

Tres clientes lo usan. La aplicación de preparación de pedidos del almacén solo necesita los SKUs y las cantidades de las líneas. La aplicación móvil del cliente muestra una lista de pedidos con estado y total. Una herramienta de back office necesita todo. La lista móvil hace 20 llamadas por pantalla y desecha más del 95 % de cada respuesta. Las personas usuarias con redes lentas esperan datos que nunca ven, y la consulta a la empresa de mensajería se ejecuta miles de veces por hora para nadie.

Esto es [Obtención innecesaria](../obtención-innecesaria/) diseñada dentro de la interfaz. El equipo podría añadir `/v1/orders/{id}/summary` y `/v1/orders/{id}/picking`, pero entonces cada pantalla nueva necesitaría un endpoint nuevo, y los endpoints se irían separando.

## Contexto y fuerzas

- **Los clientes son distintos.** Una lista móvil, una exportación por lotes y una consola de administración necesitan rebanadas muy distintas del mismo recurso.
- **Tanto los bytes como el trabajo cuestan.** El tamaño de la carga perjudica a las redes lentas; calcular campos que no se usan (joins, consultas remotas) perjudica al servidor.
- **La proliferación de endpoints perjudica la mantenibilidad.** Un endpoint por caso de uso multiplica la documentación, las pruebas y las inconsistencias.
- **A las cachés les gustan pocas variantes.** Cada lista de campos distinta es una clave de caché distinta.
- **Los contratos deben mantenerse estables.** Los clientes que dependen de que un campo esté presente necesitan una regla predecible sobre qué significa un campo omitido o desconocido.
- **La autorización se aplica por campo.** Algunos campos (el precio de coste, los datos personales) pueden ser visibles solo para algunos llamadores, sin importar lo que pidan.

## Solución

Acepta un parámetro de selección de campos y proyecta la representación sobre él antes de serializar.

1. **Define la sintaxis.** Una lista de rutas de campos separadas por comas, con puntos o paréntesis para el anidamiento, es la opción común: `fields=id,status,total,customer.name`. Las APIs de Google aceptan una [FieldMask](https://protobuf.dev/reference/protobuf/google.protobuf/) mediante un parámetro de sistema o un encabezado; JSON:API usa `fields[orders]=status,total`; OData usa `$select`.
2. **Define el predeterminado.** Cuando el cliente no envía una selección, devuelve el recurso completo o una vista predeterminada documentada. Cambiar ese predeterminado después es un cambio incompatible.
3. **Valida la selección.** Rechaza las rutas desconocidas con un `400 Bad Request` en lugar de ignorarlas en silencio, para que los errores tipográficos salgan a la luz durante el desarrollo. Algunas APIs ignoran los campos desconocidos por [compatibilidad hacia adelante](https://en.wikipedia.org/wiki/Forward_compatibility); de cualquier forma, documéntalo.
4. **Incluye siempre la identidad.** Devuelve el identificador del recurso (y por lo general su tipo y su versión) aunque no se pida, para que los clientes puedan correlacionar y actualizar las cachés.
5. **Empuja la selección hacia abajo.** Usa la selección para saltarte el trabajo caro: no hagas joins de tablas, no llames a servicios remotos y no descifres campos que no se pidieron.
6. **Aplica la autorización después de la selección.** Un campo pedido que el llamador no puede ver se omite o se rechaza; nunca se devuelve solo porque alguien lo pidió.

Los participantes son el **cliente**, que declara su lista de deseos; el **analizador de la selección**, que convierte el parámetro en un árbol de rutas; el **ensamblador del recurso**, que construye solo las partes que pide el árbol; y el **proyector**, que recorta el resultado al árbol antes de serializar.

La variante de **vistas** reemplaza las rutas arbitrarias con un puñado de proyecciones con nombre (`view=BASIC`, `view=FULL`). Las vistas son más fáciles de documentar, de guardar en caché y de optimizar, y la AIP-157 de Google ahora recomienda las enumeraciones de vistas como el mecanismo principal, con las máscaras de campos como la alternativa de grano fino. Elige vistas cuando puedas predecir los casos de uso, y listas de campos cuando no puedas.

## Estructura

```mermaid
sequenceDiagram
    participant C as Client
    participant H as Handler
    participant SP as Selection parser
    participant A as Resource assembler
    participant X as Carrier service
    C->>H: GET /orders/42?fields=id,status,lines.sku
    H->>SP: parse("id,status,lines.sku")
    SP-->>H: selection tree (validated)
    H->>A: build(order 42, tree)
    Note over A,X: tracking not requested, so no carrier call
    A-->>H: partial order
    H->>H: project onto tree, add id
    H-->>C: 200 {"id":42,"status":"packed","lines":[{"sku":"A-1"}]}
```

El gestor analiza y valida primero la selección, así que una ruta mala falla rápido y barato. El ensamblador consulta el árbol de selección antes de cada paso caro. Después el proyector quita cualquier cosa que el ensamblador haya producido como efecto secundario, garantizando que la respuesta coincida exactamente con la selección. Como la lista de campos está en la URL, las cachés compartidas la usan como clave de forma automática.

## Ejemplo

El servicio de pedidos acepta `fields` con rutas separadas por puntos. Las selecciones se aplican a través de los arrays, así que `lines.sku` significa «el `sku` de cada línea».

```typescript
type Selection = Map<string, Selection>; // empty map = take the whole subtree

class InvalidSelectionError extends Error {}

const ORDER_SCHEMA = {
  id: true,
  status: true,
  placedAt: true,
  total: { amountCents: true, currency: true },
  customer: { id: true, name: true, email: true },
  lines: { sku: true, quantity: true, unitPriceCents: true, description: true },
  tracking: { carrier: true, trackingNumber: true, lastEvent: true },
} as const;

type Schema = { readonly [key: string]: true | Schema };

export function parseFields(raw: string | null, schema: Schema = ORDER_SCHEMA): Selection | undefined {
  if (raw === null || raw.trim() === "") return undefined; // no selection: default view
  const root: Selection = new Map();
  for (const path of raw.split(",").map((p) => p.trim()).filter(Boolean)) {
    let node = root;
    let shape: Schema | true = schema;
    for (const segment of path.split(".")) {
      if (shape === true || !(segment in shape)) {
        throw new InvalidSelectionError(`Unknown field "${path}"`);
      }
      shape = shape[segment];
      if (!node.has(segment)) node.set(segment, new Map());
      node = node.get(segment)!;
    }
  }
  return root;
}

export function project(value: unknown, selection: Selection | undefined): unknown {
  if (selection === undefined || selection.size === 0) return value;
  if (Array.isArray(value)) return value.map((item) => project(item, selection));
  if (value === null || typeof value !== "object") return value;
  const source = value as Record<string, unknown>;
  const out: Record<string, unknown> = {};
  for (const [key, child] of selection) {
    if (key in source) out[key] = project(source[key], child);
  }
  return out;
}

const wants = (selection: Selection | undefined, field: string): boolean =>
  selection === undefined || selection.has(field);
```

El gestor usa `wants` para saltarse las partes costosas y `project` para recortar el resultado. Siempre añade `id`.

```typescript
interface OrderRow { id: string; status: string; placedAt: string; totalCents: number; currency: string; customerId: string }

interface OrderStore {
  findOrder(id: string): Promise<OrderRow | undefined>;
  findLines(orderId: string): Promise<unknown[]>;
  findCustomer(customerId: string): Promise<unknown>;
}
interface CarrierClient { trackingFor(orderId: string): Promise<unknown> }

export async function getOrder(request: Request, store: OrderStore, carrier: CarrierClient): Promise<Response> {
  const url = new URL(request.url);
  const orderId = url.pathname.split("/").pop()!;

  let selection: Selection | undefined;
  try {
    selection = parseFields(url.searchParams.get("fields"));
  } catch (error) {
    if (!(error instanceof InvalidSelectionError)) throw error;
    return Response.json(
      { type: "https://api.example.com/problems/invalid-fields", title: "Invalid field selection", status: 400, detail: error.message },
      { status: 400, headers: { "content-type": "application/problem+json" } },
    );
  }

  const order = await store.findOrder(orderId);
  if (!order) return new Response(null, { status: 404 });

  // Only pay for what was asked for.
  const [lines, customer, tracking] = await Promise.all([
    wants(selection, "lines") ? store.findLines(order.id) : undefined,
    wants(selection, "customer") ? store.findCustomer(order.customerId) : undefined,
    wants(selection, "tracking") ? carrier.trackingFor(order.id) : undefined,
  ]);

  const full = {
    id: order.id,
    status: order.status,
    placedAt: order.placedAt,
    total: { amountCents: order.totalCents, currency: order.currency },
    customer,
    lines,
    tracking,
  };
  const body = { id: order.id, ...(project(full, selection) as object) };
  return Response.json(body, { headers: { "cache-control": "private, max-age=30" } });
}
```

La lista de pedidos móvil ahora pide solo lo que muestra:

```typescript
const response = await fetch("https://api.example.com/v1/orders/ord_8812?fields=status,total,placedAt");
const summary = (await response.json()) as {
  id: string;
  status: string;
  placedAt: string;
  total: { amountCents: number; currency: string };
};
```

La respuesta pesa unos cuantos cientos de bytes en lugar de 60 KB, y nunca se llama al servicio de la empresa de mensajería. La herramienta de back office no envía `fields` y recibe el pedido completo como antes, así que los clientes existentes no se ven afectados.

## Cuándo usarlo

- Los recursos son grandes o contienen partes caras de calcular, y muchos clientes usan solo una rebanada pequeña.
- Los clientes son diversos (móviles, web, integraciones de socios) y no puedes predecir de antemano cada rebanada.
- El ancho de banda o las restricciones de los dispositivos importan, como en las redes móviles o en los despliegues de IoT (Internet de las cosas).
- Tienes la tentación de añadir endpoints casi duplicados como `/summary` y `/details` para el mismo recurso.
- Una API pública sirve a terceros cuyas necesidades no controlas.

## Cuándo no usarlo

- Los recursos son pequeños. Proyectar un documento de 1 KB no ahorra nada y añade un analizador, pruebas y fragmentación de la caché.
- Controlas todos los clientes y puedes diseñar respuestas hechas a medida, por ejemplo mediante una capa de [Backends para frontends](../backends-para-frontends/).
- La tasa de aciertos de la caché importa más que el tamaño de la carga. Las listas de campos arbitrarias producen muchas claves de caché; las vistas con nombre, o no tener selección, se guardan mejor en caché.
- El problema son demasiadas filas y no demasiados campos. Eso pide [Paginación](../paginación/) y filtrado.
- Los clientes necesitan datos de varios recursos en una sola llamada. La selección de campos sobre un recurso no va a ayudar; considera la [Composición de API](../composición-de-api/) o un lenguaje de consulta como GraphQL.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Cargas más pequeñas y clientes más rápidos en redes lentas | Contrato más complejo: sintaxis, predeterminados, reglas de campos desconocidos |
| El servidor se salta el trabajo caro de los campos que no se pidieron | Cada selección distinta es una entrada aparte en la caché |
| Un endpoint sirve a muchos casos de uso | Es más difícil probar cada combinación; los bugs se esconden en las selecciones raras |
| Los clientes nuevos no necesitan endpoints nuevos | El servidor debe empujar la selección hasta el acceso a datos para lograr ahorros reales |
| Los clientes declaran sus dependencias de forma explícita, lo que ayuda a la evolución | La autorización y la documentación a nivel de campo se complican |

La tensión central es la flexibilidad frente a la previsibilidad. La selección arbitraria de campos le da a cada cliente un ajuste perfecto, pero el servidor debe gestionar combinaciones que nadie probó, las cachés se llenan de variantes y los ahorros aparecen solo si la selección llega a la capa de datos. Las vistas con nombre ceden algo de precisión a cambio de una caché, una documentación y una optimización mucho más simples. Un punto medio pragmático es un conjunto pequeño de vistas para los casos comunes, con una lista de campos para la cola larga.

## Notas de implementación

- **La proyección por sí sola solo ahorra bytes.** Si construyes el objeto completo y después lo recortas, la base de datos y las llamadas remotas siguen ejecutándose. Empuja la selección hasta las consultas y las llamadas a servicios, donde está el coste.
- **Calcula los ETags sobre la representación proyectada.** Una [Solicitud condicional](../solicitud-condicional/) debe validar los bytes que el cliente de verdad recibió; dos selecciones del mismo pedido necesitan etiquetas de entidad distintas.
- **Normaliza la selección para la caché.** Ordena y quita duplicados de las rutas antes de construir las claves de caché para que `status,id` e `id,status` compartan una entrada.
- **Acota la selección.** Limita la profundidad del anidamiento y el número de rutas para que las selecciones no se conviertan en un vector de denegación de servicio.
- **Usa también la selección de campos en las escrituras.** Las APIs de Google usan una máscara de actualización en `PATCH` para que un cliente cambie solo los campos que nombra; ese es el primo del lado de escritura de este patrón.
- **Registra las selecciones.** Saber qué campos piden de verdad los clientes te dice qué es seguro deprecar y qué vistas añadir.
- **No lo confundas con el filtrado de mensajes.** El patrón [Filtro de contenido](../filtro-de-contenido/) de la integración empresarial quita datos de los mensajes que fluyen por un pipeline; la respuesta parcial pone la decisión en manos del cliente en el momento de la petición.

## Usos conocidos

- Las APIs de Google admiten respuestas parciales mediante máscaras de campos (por ejemplo el parámetro de sistema `fields`) y enumeraciones de vistas, como lo describe la AIP-157.
- JSON:API define conjuntos de campos dispersos con el parámetro de consulta `fields[TYPE]`.
- OData y Microsoft Graph usan la opción de consulta `$select`.
- Stripe devuelve objetos compactos por omisión y permite que los clientes incluyan objetos relacionados con el parámetro `expand[]`, un enfoque complementario que hace crecer la respuesta a petición en lugar de encogerla.
- GraphQL hace de la selección de campos el núcleo de cada consulta.

## Patrones relacionados

- [Obtención innecesaria](../obtención-innecesaria/): el antipatrón que atienden las respuestas parciales.
- [Paginación](../paginación/): limita el número de elementos; la respuesta parcial limita los campos por elemento. Se combinan bien.
- [Backends para frontends](../backends-para-frontends/): ajusta las respuestas en el servidor por tipo de cliente en lugar de dejar que el cliente elija.
- [Filtro de contenido](../filtro-de-contenido/): quita los datos innecesarios de los mensajes dentro de un pipeline de integración.
- [Solicitud condicional](../solicitud-condicional/): necesita ETags calculados por proyección.
- [Composición de API](../composición-de-api/): ensambla datos de varios servicios; la selección de campos le puede decir al compositor a qué servicios llamar.
- [Diseño orientado a recursos](../diseño-orientado-a-recursos/): define los recursos cuyos campos se seleccionan.

## Referencias y lecturas adicionales

- Google, «AIP-157: Partial responses», API Improvement Proposals. <https://google.aip.dev/157>
- Google, «AIP-161: Field masks», API Improvement Proposals. <https://google.aip.dev/161>
- JSON:API, «JSON:API Specification», sección sobre conjuntos de campos dispersos. <https://jsonapi.org/format/>
- Microsoft, «Use query parameters to customize responses», documentación de Microsoft Graph. <https://learn.microsoft.com/en-us/graph/query-parameters>
- Olaf Zimmermann, Mirko Stocker, Daniel Lübke, Uwe Zdun y Cesare Pautasso, *Patterns for API Design: Simplifying Integration with Loosely Coupled Message Exchanges*, Addison-Wesley, 2022. Describe los patrones Wish List y Wish Template. <https://www.informit.com/store/patterns-for-api-design-simplifying-integration-with-9780137670109>
- JJ Geewax, *API Design Patterns*, Manning, 2021. Cubre las lecturas y actualizaciones parciales con máscaras de campos. <https://www.manning.com/books/api-design-patterns>
- Stripe, «Expanding responses», referencia de la API de Stripe. <https://docs.stripe.com/api/expanding_objects>
- Microsoft, «Extraneous Fetching antipattern», Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/antipatterns/extraneous-fetching/>
- Zalando, «RESTful API and Event Guidelines». <https://opensource.zalando.com/restful-api-guidelines/>
