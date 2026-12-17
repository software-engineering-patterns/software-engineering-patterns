---
title: Solicitud condicional
slug: solicitud-condicional
category: api-design
kind: pattern
summary: Adjunta a una petición HTTP una precondición sobre la versión actual del recurso para que el servidor se salte las transferencias sin cambios y rechace las escrituras basadas en datos obsoletos.
aliases:
  - Validación con ETag
  - GET condicional
  - Verificación de precondiciones
  - Conditional Request
  - ETag Validation
  - Conditional GET
  - Precondition Check
tags:
  - http
  - rest
  - caching
  - concurrency
related:
  - bloqueo-optimista-fuera-de-línea
  - control-de-concurrencia-optimista
  - clave-de-idempotencia
  - caché-lateral
  - valor-versionado
  - respuesta-parcial
  - detalles-del-problema
---
# Solicitud condicional

## Resumen

Una solicitud condicional lleva una precondición, como «solo si el recurso cambió desde la versión X» o «solo si sigue en la versión X», y el servidor la evalúa antes de hacer el trabajo. En las lecturas, esto permite que el servidor responda `304 Not Modified` sin cuerpo cuando la copia del cliente está al día. En las escrituras, permite que el servidor se niegue con `412 Precondition Failed` cuando alguien más cambió primero el recurso, lo que evita las actualizaciones perdidas.

## También conocido como

Validación con ETag (ETag Validation), GET condicional (Conditional GET, para el lado de lectura), verificación de precondiciones (Precondition Check). La AIP-154 de Google llama al uso del lado de escritura «validación de la frescura del recurso» (resource freshness validation). *Patterns for API Design* nombra al patrón del lado de lectura Conditional Request.

## Intención

Hacer que las peticiones HTTP dependan de la versión del recurso que el cliente vio por última vez, para que los datos sin cambios no se vuelvan a transferir y los cambios basados en datos obsoletos se rechacen en lugar de sobrescribir en silencio un trabajo más nuevo.

## Problema

Un equipo de merchandising edita los precios de los productos en una consola web. Ana abre el producto `P-1001` a 49,00 $ para aplicar un descuento del 10 %. Un minuto después Ben abre el mismo producto para corregir una errata en su descripción. Ana guarda primero, con un precio de 44,10 $. Ben guarda después. Su consola envía el producto completo tal como estaba cuando lo abrió, incluido el precio antiguo de 49,00 $. El descuento desaparece. Ningún error, ninguna entrada en el log, solo una [actualización perdida](https://en.wikipedia.org/wiki/Lost_update) que alguien notará días después cuando los informes de ventas no cuadren con la campaña.

Del lado de la lectura, la misma consola consulta la lista de productos cada 30 segundos para mostrar niveles de inventario frescos. La lista es de 400 KB de JSON y cambia unas cuantas veces por hora. Casi cada consulta descarga 400 KB de datos idénticos.

Ambos problemas tienen la misma raíz: el servidor no puede saber con qué versión del recurso está trabajando el cliente.

## Contexto y fuerzas

- **HTTP no tiene estado.** El servidor no recuerda qué leyó cada cliente por última vez, así que el cliente debe decirlo.
- **Las ediciones concurrentes son normales.** Varias personas usuarias, trabajos en segundo plano e integraciones actualizan los mismos recursos.
- **Los bloqueos no encajan con la web.** Mantener un bloqueo pesimista mientras una persona usuaria piensa diez minutos en un navegador no es práctico.
- **El ancho de banda y el trabajo del servidor cuestan dinero.** Volver a enviar representaciones sin cambios desperdicia ambos.
- **Las cachés necesitan una forma barata de revalidar.** Una [caché web](https://en.wikipedia.org/wiki/Web_cache) quiere preguntar «¿mi copia sigue siendo buena?» sin volver a descargarla.
- **Los clientes varían en sofisticación.** Algunos no van a enviar precondiciones a menos que se les obligue.

## Solución

Dale a cada representación un **validador** y deja que los clientes lo envíen de vuelta como precondición. El RFC 9110 define dos validadores y cuatro encabezados de precondición principales.

**Validadores**, que se envían en las respuestas:

- [`ETag`](https://en.wikipedia.org/wiki/HTTP_ETag) (etiqueta de entidad): una cadena opaca que identifica una versión específica de la representación, como `"v17"`. Un ETag **fuerte** cambia cada vez que cambian los bytes. Un ETag **débil**, con el prefijo `W/`, cambia solo cuando el significado cambia de forma importante.
- `Last-Modified`: una marca de tiempo con resolución de un segundo. Más simple, pero demasiado gruesa cuando dos escrituras caen en el mismo segundo.

**Precondiciones**, que se envían en las peticiones:

- `If-None-Match: "v17"` en `GET`: «envía el cuerpo solo si el ETag actual es distinto.» El servidor responde `304 Not Modified` cuando coincide. Esto usa la comparación débil.
- `If-Modified-Since`: la versión con marca de tiempo de la misma verificación.
- `If-Match: "v17"` en `PUT`, `PATCH` o `DELETE`: «aplica esto solo si el ETag actual sigue siendo `"v17"`.» En otro caso el servidor responde `412 Precondition Failed`. Esto usa la comparación fuerte.
- `If-Unmodified-Since`: la versión con marca de tiempo de `If-Match`.

Vale la pena conocer dos formas especiales. `If-None-Match: *` en un `PUT` significa «crea solo si todavía no existe nada», lo que evita que dos clientes creen el mismo recurso. `If-Range` hace condicional una petición de rango, para que una descarga reanudada no empalme bytes de dos versiones distintas de un archivo.

Para que los clientes usen precondiciones en las escrituras, un servidor puede responder `428 Precondition Required` (RFC 6585) a las actualizaciones incondicionales.

Los participantes son el **cliente**, que guarda el validador que recibió y lo devuelve; el **servidor**, que calcula los validadores y evalúa las precondiciones antes de actuar; la **fuente de la versión**, típicamente un número de versión de fila, un contador de revisiones o un hash del contenido; y, de forma opcional, las **cachés intermediarias**, que usan los mismos encabezados para revalidar las respuestas guardadas.

Este es el [Bloqueo optimista fuera de línea](../bloqueo-optimista-fuera-de-línea/) expresado en HTTP: el ETag es el número de versión, y `412` es el conflicto.

## Estructura

```mermaid
sequenceDiagram
    participant A as Ana's console
    participant B as Ben's console
    participant S as Product API
    A->>S: GET /products/P-1001
    S-->>A: 200, ETag: "7"
    B->>S: GET /products/P-1001
    S-->>B: 200, ETag: "7"
    A->>S: PATCH price, If-Match: "7"
    S-->>A: 200, ETag: "8"
    B->>S: PATCH description, If-Match: "7"
    S-->>B: 412 Precondition Failed
    B->>S: GET /products/P-1001, If-None-Match: "7"
    S-->>B: 200, ETag: "8" (fresh copy)
    B->>S: PATCH description, If-Match: "8"
    S-->>B: 200, ETag: "9"
```

Ambas consolas leen la versión 7. La escritura de Ana tiene éxito y sube la versión a 8. La escritura de Ben todavía dice ser la versión 7, así que el servidor la rechaza en lugar de sobrescribir el precio de Ana. La consola de Ben vuelve a obtener el recurso (un `GET` condicional que devuelve el cuerpo nuevo porque el ETag cambió), vuelve a aplicar su edición y tiene éxito. Una consulta posterior que envía `If-None-Match: "9"` recibe un `304` sin cuerpo hasta que algo cambie.

## Ejemplo

La API de productos deriva un ETag fuerte de una columna de versión de fila que la base de datos incrementa en cada actualización. La actualización es una sola sentencia de comparar e intercambiar, así que la verificación y la escritura no pueden competir.

```typescript
interface Product {
  id: string;
  name: string;
  description: string;
  priceCents: number;
  version: number;
}

interface ProductStore {
  find(id: string): Promise<Product | undefined>;
  // UPDATE products SET ..., version = version + 1 WHERE id = $1 AND version = $2 RETURNING *
  updateIfVersion(id: string, expectedVersion: number, changes: Partial<Product>): Promise<Product | undefined>;
}

const etagFor = (p: Product): string => `"${p.version}"`;

function parseEtagList(header: string | null): string[] | "*" | undefined {
  if (header === null) return undefined;
  if (header.trim() === "*") return "*";
  return header.split(",").map((tag) => tag.trim()).filter(Boolean);
}

const stripWeak = (tag: string): string => (tag.startsWith("W/") ? tag.slice(2) : tag);

function problem(status: number, title: string, detail: string): Response {
  return Response.json(
    { type: `https://api.example.com/problems/${status}`, title, status, detail },
    { status, headers: { "content-type": "application/problem+json" } },
  );
}

export async function getProduct(request: Request, store: ProductStore, id: string): Promise<Response> {
  const product = await store.find(id);
  if (!product) return problem(404, "Product not found", id);

  const etag = etagFor(product);
  const ifNoneMatch = parseEtagList(request.headers.get("if-none-match"));
  // Weak comparison for If-None-Match.
  if (ifNoneMatch === "*" || ifNoneMatch?.some((tag) => stripWeak(tag) === etag)) {
    return new Response(null, { status: 304, headers: { etag, "cache-control": "private, no-cache" } });
  }
  const { version: _version, ...body } = product;
  return Response.json(body, { headers: { etag, "cache-control": "private, no-cache" } });
}

export async function patchProduct(request: Request, store: ProductStore, id: string): Promise<Response> {
  const ifMatch = parseEtagList(request.headers.get("if-match"));
  if (ifMatch === undefined) {
    return problem(428, "Precondition required", "Send If-Match with the ETag you last read.");
  }

  const current = await store.find(id);
  if (!current) return problem(404, "Product not found", id);

  // Strong comparison for If-Match: weak tags never match.
  const matches = ifMatch === "*" || ifMatch.some((tag) => !tag.startsWith("W/") && tag === etagFor(current));
  if (!matches) {
    return problem(412, "Precondition failed", `Product changed; current ETag is ${etagFor(current)}.`);
  }

  const changes = (await request.json()) as Pick<Partial<Product>, "name" | "description" | "priceCents">;
  const updated = await store.updateIfVersion(id, current.version, changes);
  if (!updated) {
    // Someone wrote between our read and our update.
    return problem(412, "Precondition failed", "Product changed during the update.");
  }
  const { version: _version, ...body } = updated;
  return Response.json(body, { headers: { etag: etagFor(updated) } });
}
```

En el cliente, una edición es un ciclo de leer, modificar y escribir. Ante un `412`, la consola vuelve a obtener el recurso y vuelve a aplicar el cambio de la persona usuaria si no hay conflicto, o muestra ambas versiones si lo hay.

```typescript
interface ProductView { id: string; name: string; description: string; priceCents: number }

async function editProduct(
  id: string,
  change: (current: ProductView) => Partial<ProductView> | "conflict",
  maxAttempts = 3,
): Promise<ProductView> {
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    const read = await fetch(`https://api.example.com/v1/products/${id}`);
    const etag = read.headers.get("etag");
    if (!read.ok || etag === null) throw new Error(`Cannot read product ${id}: ${read.status}`);
    const current = (await read.json()) as ProductView;

    const patch = change(current);
    if (patch === "conflict") throw new Error("Change conflicts with a newer edit; ask the user.");

    const write = await fetch(`https://api.example.com/v1/products/${id}`, {
      method: "PATCH",
      headers: { "content-type": "application/json", "if-match": etag },
      body: JSON.stringify(patch),
    });
    if (write.status === 412) continue; // someone else won; try again on fresh data
    if (!write.ok) throw new Error(`Update failed: ${write.status}`);
    return (await write.json()) as ProductView;
  }
  throw new Error(`Product ${id} kept changing; gave up after ${maxAttempts} attempts`);
}

// Ben's typo fix: safe to reapply on any version.
await editProduct("P-1001", () => ({ description: "Organic cotton crew-neck tee" }));
```

El callback `change` es donde el negocio decide qué significa un conflicto. Corregir una descripción se puede volver a aplicar a cualquier versión más nueva. Un cambio de precio calculado a partir del precio antiguo («menos 10 %») debe recalcularse a partir del fresco, o devolverse a la persona usuaria.

## Cuándo usarlo

- Varias personas usuarias, trabajos o sistemas pueden actualizar el mismo recurso, y perder una actualización en silencio sería dañino.
- Los clientes consultan o refrescan recursos que cambian con mucha menos frecuencia de lo que se leen.
- Quieres que los navegadores, las CDNs (redes de distribución de contenido) o los proxies inversos revaliden de forma barata las respuestas en caché.
- Las personas usuarias editan datos en sesiones de larga vida donde los bloqueos pesimistas no son prácticos.
- Los clientes crean recursos con identificadores que eligen ellos y no deben sobrescribirse entre sí (`If-None-Match: *`).
- Las descargas grandes se pueden reanudar y no deben mezclar versiones (`If-Range`).

## Cuándo no usarlo

- Los recursos son de solo anexar o, en la práctica, inmutables. Una URL versionada con una vida larga en caché funciona mejor que la revalidación.
- Las escrituras son incrementos conmutativos, como «súmale 5 al contador». Una operación atómica del lado del servidor evita los conflictos por completo.
- La contención es constante y alta, así que la mayoría de las escrituras fallarían y reintentarían. Serializa las escrituras mediante una cola o rediseña el recurso.
- La representación es barata y diminuta y el camino de escritura ya usa verificaciones de conflicto a nivel de dominio. Los encabezados añaden ceremonia sin beneficio.
- Necesitas hacer seguros los reintentos de la misma petición. Ese es el trabajo de una [Clave de idempotencia](../clave-de-idempotencia/); una precondición detecta los cambios concurrentes de otros, no los duplicados de tu propia petición.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Evita las actualizaciones perdidas sin bloqueos del lado del servidor | Los clientes deben guardar y enviar validadores, y gestionar el `412` |
| Las respuestas `304` ahorran ancho de banda y trabajo de serialización | El servidor sigue haciendo una búsqueda para calcular el ETag actual |
| Funciona con las cachés HTTP estándar y con los navegadores | Los ETags calculados con un hash de las respuestas completas pueden ser caros |
| Usa encabezados estándar que las herramientas y las bibliotecas entienden | La semántica débil frente a la fuerte es fácil de hacer mal |
| Hace los conflictos explícitos y recuperables | Con mucha contención, los ciclos de reintento desperdician trabajo |

La tensión central está entre la concurrencia y el esfuerzo. Las precondiciones optimistas permiten que todos trabajen en paralelo y solo pagan cuando ocurre un conflicto, pero empujan la gestión de conflictos al cliente, que debe volver a obtener el recurso y decidir cómo fusionar. Exigir `If-Match` con `428` hace universal la protección, a costa de rechazar a los clientes ingenuos. Para la mayoría de las APIs de negocio ese intercambio vale la pena: un `412` claro es mucho mejor que una sobrescritura silenciosa.

## Notas de implementación

- **Deriva los ETags de las versiones, no de hashes, cuando puedas.** Una columna de versión o un contador de revisiones es gratis de leer y cambia exactamente cuando cambian los datos. Hacer hash del cuerpo serializado funciona para cualquier recurso pero cuesta CPU en cada petición.
- **Haz atómicas la verificación y la escritura.** Verificar el ETag y después actualizar en pasos separados deja una carrera. Usa un `UPDATE ... WHERE version = ?` condicional, un comparar e intercambiar o una transacción.
- **Los ETags pertenecen a las representaciones.** Distintas codificaciones, idiomas o selecciones de campos de [Respuesta parcial](../respuesta-parcial/) del mismo recurso necesitan ETags distintos. Los ETags débiles o un sufijo por variante resuelven esto.
- **Devuelve el nuevo ETag en cada escritura exitosa,** para que el cliente pueda encadenar la siguiente edición sin una lectura.
- **Usa Detalles del problema para el `412` y el `428`.** Incluye el ETag actual o un enlace al estado actual, para que el cliente pueda recuperarse. Consulta [Detalles del problema](../detalles-del-problema/).
- **Ten en cuenta a los intermediarios.** Algunos proxies y capas de compresión alteran o debilitan los ETags. Prueba a través de tu CDN y tu gateway reales.
- **Para gRPC y las APIs que no son HTTP,** pon un campo `etag` en el recurso y acéptalo en las peticiones de actualización y de borrado, como lo describe la AIP-154.
- **Prueba la carrera.** Dos escritores concurrentes con el mismo ETag: exactamente uno debe tener éxito.

## Usos conocidos

- Todos los navegadores web principales y las cachés HTTP usan `If-None-Match` e `If-Modified-Since` para revalidar las respuestas en caché.
- La API REST de GitHub devuelve ETags y no cuenta las respuestas `304` a las solicitudes condicionales contra el límite de tasa principal, como lo explica su guía de buenas prácticas.
- Kubernetes usa `resourceVersion` para la concurrencia optimista en las actualizaciones, y devuelve un conflicto cuando la versión está obsoleta.
- Las APIs de Google Cloud exponen campos `etag` en los recursos y los aceptan en las mutaciones, según la AIP-154.
- Los servidores WebDAV y los almacenes de objetos como Amazon S3 admiten lecturas y escrituras condicionales con ETags.

## Patrones relacionados

- [Bloqueo optimista fuera de línea](../bloqueo-optimista-fuera-de-línea/): el patrón de aplicaciones empresariales que esto implementa en términos de HTTP.
- [Control de concurrencia optimista](../control-de-concurrencia-optimista/): la técnica general de concurrencia que está debajo.
- [Valor versionado](../valor-versionado/): el historial de versiones por clave que un servidor puede guardar para producir validadores.
- [Clave de idempotencia](../clave-de-idempotencia/): hace seguro repetir tu propia petición; una precondición te protege de otros escritores.
- [Caché lateral](../caché-lateral/): una caché a nivel de aplicación; las solicitudes condicionales permiten que las cachés HTTP se mantengan correctas sin una.
- [Respuesta parcial](../respuesta-parcial/): cada selección de campos es una representación aparte con su propio ETag.
- [Detalles del problema](../detalles-del-problema/): un buen cuerpo para las respuestas `412` y `428`.

## Referencias y lecturas adicionales

- R. Fielding, M. Nottingham y J. Reschke (editores), RFC 9110, «HTTP Semantics», IETF, 2022. La sección 13 define las solicitudes condicionales; la sección 8.8 define los validadores. <https://www.rfc-editor.org/rfc/rfc9110>
- R. Fielding, M. Nottingham y J. Reschke (editores), RFC 9111, «HTTP Caching», IETF, 2022. <https://www.rfc-editor.org/rfc/rfc9111>
- M. Nottingham y R. Fielding, RFC 6585, «Additional HTTP Status Codes», IETF, 2012. Define `428 Precondition Required`. <https://www.rfc-editor.org/rfc/rfc6585>
- Google, «AIP-154: Resource freshness validation», API Improvement Proposals. <https://google.aip.dev/154>
- Martin Fowler, *Patterns of Enterprise Application Architecture*, Addison-Wesley, 2002. Describe Optimistic Offline Lock (contribución de David Rice).
- Olaf Zimmermann, Mirko Stocker, Daniel Lübke, Uwe Zdun y Cesare Pautasso, *Patterns for API Design*, Addison-Wesley, 2022. Describe el patrón Conditional Request. <https://www.informit.com/store/patterns-for-api-design-simplifying-integration-with-9780137670109>
- MDN Web Docs, «HTTP conditional requests». <https://developer.mozilla.org/en-US/docs/Web/HTTP/Guides/Conditional_requests>
- GitHub, «Best practices for using the REST API», GitHub Docs. <https://docs.github.com/en/rest/using-the-rest-api/best-practices-for-using-the-rest-api>
- Wikipedia, «HTTP ETag». <https://en.wikipedia.org/wiki/HTTP_ETag>
