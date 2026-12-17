---
title: Paginación
slug: paginación
category: api-design
kind: pattern
summary: Devuelve una colección grande en páginas acotadas, con un token o un enlace que el cliente envía de vuelta para obtener la siguiente página, para que ninguna de las dos partes tenga que guardar todo el resultado a la vez.
aliases:
  - Paginado
  - Paginación basada en cursores
  - Paginación por conjunto de claves
  - Pagination
  - Paging
  - Cursor-based pagination
  - Keyset pagination
tags:
  - api
  - http
  - performance
  - collections
related:
  - diseño-orientado-a-recursos
  - hateoas
  - respuesta-parcial
  - solicitud-por-lotes
  - limitación-de-tasa
  - iterador
  - solicitud-condicional
---
# Paginación

## Resumen

La paginación divide el resultado de una llamada de listado o de búsqueda en páginas de tamaño acotado. Cada respuesta lleva los elementos de una página y un marcador de continuación, por lo general un token de página opaco o un enlace `next`, que el cliente envía de vuelta para obtener la página siguiente. Bien hecha, mantiene constantes el tamaño de las respuestas y el trabajo de la base de datos sin importar cuánto crezca la colección.

## También conocido como

Paginado (paging). Las variantes principales tienen sus propios nombres: paginación por desplazamiento (`?offset=200&limit=50`), paginación por número de página (`?page=5`), paginación por conjunto de claves o por búsqueda (keyset o seek, que continúa después de la última clave vista) y paginación por cursor (un token opaco, que por lo general envuelve una posición de conjunto de claves).

## Intención

Acotar el costo de cada respuesta de listado tanto para el servidor como para el cliente, permitiendo a la vez que el cliente recorra la colección completa de forma confiable, aunque cambie por debajo.

## Problema

Un sistema de almacenes expone `GET /v1/warehouses/fra-1/stockMovements`. En el primer mes hay 4,000 movimientos y el endpoint los devuelve todos en 80 milisegundos. Un año después hay 9 millones. El endpoint ahora construye un arreglo JSON de 2 gigabytes, el servidor se queda sin memoria con tres llamadas concurrentes, la base de datos pasa segundos ordenando filas que nadie va a leer, y la aplicación móvil que solo quería «los últimos 20» se queda esperando hasta el timeout.

El equipo agrega `?offset=&limit=`. La memoria vuelve a estar bien, pero aparecen dos problemas nuevos. Las páginas profundas son lentas, porque `OFFSET 8000000` hace que la base de datos lea y descarte ocho millones de filas. Y un trabajo de exportación nocturno que recorre todas las páginas reporta duplicados y huecos: cada vez que se inserta un movimiento nuevo al principio de la lista mientras el trabajo va en la página 300, todos los elementos posteriores se recorren una posición, así que una fila se ve dos veces; un borrado hace que una fila desaparezca por completo del recorrido.

La colección es demasiado grande para devolverla completa, y rebanar por posición una colección viva es lento e incorrecto a la vez.

## Contexto y fuerzas

- **Las colecciones crecen sin límite.** Un método de listado sin límite de tamaño es una bomba de tiempo, aunque los datos de hoy sean pocos.
- **El tamaño de la respuesta debe ser predecible.** Los servidores, los proxies y los clientes móviles tienen todos límites de memoria y de tiempo.
- **Las páginas profundas deben seguir siendo baratas.** Las consultas basadas en desplazamiento se vuelven más lentas de forma lineal conforme crece el desplazamiento.
- **Los datos cambian durante un recorrido.** Las inserciones y los borrados entre peticiones de página recorren las posiciones.
- **Los clientes quieren cosas distintas.** Una interfaz quiere rápido la primera página; un trabajo de sincronización quiere cada elemento exactamente una vez; un informe quiere un conteo total.
- **Cambiar la paginación después rompe la compatibilidad.** Agregar paginación a un método de listado que antes devolvía todo trunca en silencio los resultados de los clientes existentes.

## Solución

Cada método de listado acepta un tamaño de página solicitado y un token de continuación opcional, y devuelve una página de resultados más el token para la página siguiente. Un token siguiente vacío o ausente significa que el recorrido terminó.

Los participantes son:

- **Tamaño de página**: el máximo que pide el cliente, limitado por un máximo del servidor. El servidor puede devolver menos elementos, incluso cero, sin que eso signifique «el final».
- **Token de página**: una cadena opaca que produce el servidor y que el cliente devuelve sin cambios. Por dentro, por lo general codifica una posición de conjunto de claves (la clave de ordenamiento y el ID único del último elemento devuelto) más el contexto suficiente para rechazar un mal uso.
- **Token de la página siguiente**: se devuelve con cada página; está vacío cuando ya no hay más resultados.
- **Orden de clasificación estable**: un orden total sobre los elementos, como `(createTime, id)`, que no cambia durante un recorrido. Sin un desempate único, los elementos con claves de ordenamiento iguales se pueden saltar o repetir.
- **Cliente que pagina**: código que itera hasta que el token está vacío, a menudo envuelto como un [Iterador](../iterador/) o un generador asíncrono.

Los tokens opacos son la decisión de diseño importante. Como los clientes no pueden construirlos ni interpretarlos, el servidor puede cambiar de desplazamientos a conjuntos de claves, agregar un identificador de shard o cambiar la codificación sin un cambio incompatible. La AIP-158 de Google exige tokens de página opacos, y las guías de APIs RESTful de Zalando te dicen que prefieras la paginación basada en cursores sobre la basada en desplazamientos.

La paginación por conjunto de claves corrige los dos problemas del desplazamiento a la vez. La consulta para la página siguiente es «los elementos que se ordenan después del último que devolví», que un índice responde directamente sin importar qué tan profundo vaya el recorrido, y que no se ve afectada por las inserciones ni los borrados anteriores en el orden.

## Estructura

```mermaid
sequenceDiagram
    participant C as Client
    participant A as List API
    participant D as Database
    C->>A: GET /stockMovements?pageSize=100
    A->>D: ORDER BY create_time DESC, id DESC LIMIT 101
    D-->>A: 101 rows
    A-->>C: 100 items, nextPageToken = token(last key)
    C->>A: GET /stockMovements?pageSize=100&pageToken=...
    A->>A: decode token, check filter matches
    A->>D: WHERE (create_time, id) < (last key) ... LIMIT 101
    D-->>A: 37 rows
    A-->>C: 37 items, nextPageToken = ""
```

El servidor obtiene una fila más que el tamaño de página para saber si existe otra página sin una consulta de conteo aparte. El token envuelve la clave de la última fila devuelta. En la siguiente llamada el servidor lo decodifica, verifica que el cliente no haya cambiado el filtro desde que empezó el recorrido y continúa con una búsqueda en el índice. Un token vacío termina el recorrido.

## Ejemplo

El servidor codifica la posición del conjunto de claves y una huella de los parámetros de la consulta en un token base64url. Si un cliente intenta reutilizar un token con un filtro distinto, recibe un `400` claro en lugar de resultados incorrectos en silencio.

```typescript
import { createHash } from "node:crypto";

interface StockMovement {
  id: string;
  sku: string;
  quantityDelta: number;
  reason: "RECEIPT" | "PICK" | "ADJUSTMENT" | "RETURN";
  createTime: string; // ISO 8601
}

interface ListRequest {
  warehouse: string;
  sku?: string;
  pageSize?: number;
  pageToken?: string;
}

interface ListResponse {
  stockMovements: StockMovement[];
  nextPageToken: string;
}

interface PageCursor {
  v: 1;
  createTime: string;
  id: string;
  query: string; // fingerprint of filter parameters
}

interface Db {
  query<T>(sql: string, params: unknown[]): Promise<T[]>;
}

export class InvalidPageTokenError extends Error {
  readonly status = 400;
}

const DEFAULT_PAGE_SIZE = 50;
const MAX_PAGE_SIZE = 500;

function fingerprint(request: ListRequest): string {
  return createHash("sha256")
    .update(JSON.stringify([request.warehouse, request.sku ?? null]))
    .digest("base64url")
    .slice(0, 16);
}

function encodeCursor(cursor: PageCursor): string {
  return Buffer.from(JSON.stringify(cursor), "utf8").toString("base64url");
}

function decodeCursor(token: string, expectedQuery: string): PageCursor {
  let cursor: PageCursor;
  try {
    cursor = JSON.parse(Buffer.from(token, "base64url").toString("utf8")) as PageCursor;
  } catch {
    throw new InvalidPageTokenError("Malformed page token");
  }
  if (cursor.v !== 1 || typeof cursor.id !== "string" || typeof cursor.createTime !== "string") {
    throw new InvalidPageTokenError("Unsupported page token");
  }
  if (cursor.query !== expectedQuery) {
    throw new InvalidPageTokenError("Page token does not match the request parameters");
  }
  return cursor;
}

export async function listStockMovements(db: Db, request: ListRequest): Promise<ListResponse> {
  const pageSize = Math.min(Math.max(request.pageSize ?? DEFAULT_PAGE_SIZE, 1), MAX_PAGE_SIZE);
  const query = fingerprint(request);
  const after = request.pageToken ? decodeCursor(request.pageToken, query) : undefined;

  const params: unknown[] = [request.warehouse];
  let where = "warehouse = $1";
  if (request.sku) {
    params.push(request.sku);
    where += ` AND sku = $${params.length}`;
  }
  if (after) {
    params.push(after.createTime, after.id);
    where += ` AND (create_time, id) < ($${params.length - 1}, $${params.length})`;
  }
  params.push(pageSize + 1);

  const rows = await db.query<StockMovement>(
    `SELECT id, sku, quantity_delta AS "quantityDelta", reason, create_time AS "createTime"
       FROM stock_movements
      WHERE ${where}
      ORDER BY create_time DESC, id DESC
      LIMIT $${params.length}`,
    params,
  );

  const hasMore = rows.length > pageSize;
  const page = hasMore ? rows.slice(0, pageSize) : rows;
  const last = page.at(-1);

  return {
    stockMovements: page,
    nextPageToken: hasMore && last ? encodeCursor({ v: 1, createTime: last.createTime, id: last.id, query }) : "",
  };
}
```

El índice compuesto `(warehouse, create_time DESC, id DESC)` hace que cada página, la primera o la diezmilésima, sea una sola búsqueda en el índice.

En el cliente, un generador asíncrono esconde el ciclo para que quienes lo llaman solo iteren:

```typescript
async function* allStockMovements(
  baseUrl: string,
  warehouse: string,
  filter: { sku?: string } = {},
  signal?: AbortSignal,
): AsyncGenerator<StockMovement> {
  let pageToken = "";
  do {
    const url = new URL(`${baseUrl}/v1/warehouses/${warehouse}/stockMovements`);
    url.searchParams.set("pageSize", "500");
    if (filter.sku) url.searchParams.set("sku", filter.sku);
    if (pageToken) url.searchParams.set("pageToken", pageToken);

    const response = await fetch(url, { signal });
    if (!response.ok) throw new Error(`List failed: ${response.status}`);
    const page = (await response.json()) as ListResponse;

    yield* page.stockMovements;
    pageToken = page.nextPageToken;
  } while (pageToken);
}

// Usage: a nightly reconciliation that walks everything exactly once.
let netChange = 0;
for await (const movement of allStockMovements("https://inventory.example.com", "fra-1", { sku: "PALLET-EU" })) {
  netChange += movement.quantityDelta;
}
console.log(`Net change for PALLET-EU: ${netChange}`);
```

Fíjate en la condición del ciclo: el cliente se detiene con un token vacío, nunca con una página corta o vacía. Un servidor puede, de forma legítima, devolver menos elementos de los solicitados, por ejemplo cuando un filtro quita la mayoría de las filas de un rango recorrido.

## Cuándo usarlo

- Cualquier método de listado o de búsqueda sobre una colección que puede crecer, que son casi todos. Agrega paginación en la primera versión, aunque las primeras colecciones sean diminutas.
- Los clientes necesitan recorrer una colección completa de forma confiable, como en las exportaciones, la sincronización y los trabajos de conciliación.
- La interfaz muestra «cargar más» o un desplazamiento infinito y necesita rápido la primera página.
- Necesitas una latencia y una memoria predecibles por petición para fijar timeouts razonables y presupuestos de [Limitación de tasa](../limitación-de-tasa/).

## Cuándo no usarlo

- La colección es pequeña y acotada por diseño, como la lista de monedas soportadas o los días de la semana. Paginar agrega fricción sin ganancia.
- Las personas usuarias de verdad necesitan saltar a «la página 47 de 120» en un conjunto de datos estable y que cambia poco; ahí la paginación por desplazamiento o por número de página es aceptable, con un tope de profundidad.
- El cliente necesita una instantánea consistente de un conjunto de datos enorme para analítica. Un trabajo de exportación que escribe un archivo, o una instantánea de la base de datos, es más rápido y más consistente que millones de llamadas de página.
- El cliente quiere elementos específicos que ya conoce por ID. Usa un Get por [Solicitud por lotes](../solicitud-por-lotes/) en lugar de paginar a través de un filtro.
- El cliente necesita un flujo continuo de cambios. Paginar vuelve a leer; un flujo de cambios o un webhook empuja solo lo que cambió.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Costo constante por página sin importar el tamaño de la colección | Los clientes deben iterar, lo que es más código que una sola llamada |
| Los tokens de conjunto de claves dan recorridos estables con inserciones y borrados | Sin acceso aleatorio a páginas arbitrarias con cursores |
| Los tokens opacos dejan que el servidor cambie de estrategia con libertad | Los conteos totales son caros y a menudo se omiten |
| Memoria y tamaño de respuesta acotados en todas partes | Los órdenes de clasificación se limitan a los que respaldan los índices |
| Encaje natural con las interfaces de flujo y la sincronización incremental | Un recorrido no es una instantánea; las actualizaciones concurrentes todavía pueden mover elementos |

La tensión central está entre la flexibilidad para quien lee y la consistencia para el servidor. Los desplazamientos les dan a los clientes acceso aleatorio y números de página fáciles, pero cuestan más entre más profundo van y se portan mal cuando los datos se mueven. Los cursores son baratos y estables, pero solo avanzan (o retroceden) una página a la vez y restringen el ordenamiento. Para las APIs públicas, usa por omisión tokens de cursor opacos: son la única opción que deja espacio para cambiar de opinión, porque un token opaco puede envolver un desplazamiento hoy y un conjunto de claves mañana.

## Notas de implementación

- **Entrega la paginación en la versión uno.** Agregarla después trunca los resultados de los clientes que no saben que deben iterar, lo que es un cambio incompatible. La AIP-158 de Google lo dice de forma explícita.
- **Trata el tamaño de página como un máximo.** Documenta que las páginas pueden venir cortas y que solo un token vacío significa el final.
- **Ata los tokens a su consulta.** Rechaza un token usado con otros parámetros de filtro o de ordenamiento; la huella del ejemplo es una forma de hacerlo. Considera firmar o cifrar los tokens para que los clientes no puedan falsificar posiciones ni leer claves internas.
- **Ponles caducidad a los tokens cuando hacen referencia a estado del servidor.** Los tokens que envuelven un ID de instantánea o una sesión de búsqueda deben caducar, y el error debe decirles a los clientes que reinicien el recorrido.
- **Agrega siempre un desempate único al ordenamiento.** Ordenar solo por `createTime` salta o repite los elementos con marcas de tiempo iguales.
- **Haz opcionales los conteos totales.** Contar nueve millones de filas cuesta más que devolver una página. Ofrece una estimación o un método de conteo aparte si los clientes lo necesitan.
- **Expón también enlaces.** Los encabezados HTTP `Link` con `rel="next"` ([RFC 8288](https://www.rfc-editor.org/rfc/rfc8288)) permiten que los clientes genéricos paginen sin conocer los nombres de tus parámetros; consulta [HATEOAS](../hateoas/).
- **Combínala con la selección de campos.** Las páginas grandes de elementos grandes siguen siendo grandes; la [Respuesta parcial](../respuesta-parcial/) permite que los clientes pidan menos campos por elemento.
- **Prueba con escrituras concurrentes.** Inserta y borra filas entre las obtenciones de página en una prueba de integración y verifica que cada elemento que sobrevive se vea exactamente una vez.

## Usos conocidos

- Las APIs de Google Cloud usan `page_size`, `page_token` y `next_page_token` de manera uniforme, como lo especifica la AIP-158.
- La API de Stripe usa `limit` con IDs de objeto `starting_after` y `ending_before`, un estilo de conjunto de claves, y devuelve `has_more`.
- La API REST de GitHub devuelve encabezados `Link` con las relaciones `next`, `prev`, `first` y `last`, y usa cursores en algunos endpoints.
- La GraphQL Cursor Connections Specification, del proyecto Relay, define `first`, `after`, `edges` y `pageInfo` para la paginación por cursores en los esquemas de GraphQL.
- La API de Kubernetes soporta llamadas de listado por partes mediante `limit` y un token `continue` opaco.

## Patrones relacionados

- [Diseño orientado a recursos](../diseño-orientado-a-recursos/): define el método estándar List que la paginación completa.
- [HATEOAS](../hateoas/): los enlaces `next` son la forma de hipermedia de un token de página.
- [Respuesta parcial](../respuesta-parcial/): reduce el tamaño de cada elemento, mientras que la paginación reduce el número de elementos.
- [Solicitud por lotes](../solicitud-por-lotes/): obtiene en una sola llamada elementos conocidos por ID; la paginación recorre por filtro los desconocidos.
- [Limitación de tasa](../limitación-de-tasa/): las páginas acotadas hacen el costo por petición lo bastante predecible como para presupuestarlo.
- [Iterador](../iterador/): la abstracción del lado del cliente que esconde el ciclo de páginas.
- [Solicitud condicional](../solicitud-condicional/): permite que los clientes vuelvan a revisar una primera página de forma barata con `If-None-Match`.

## Referencias y lecturas adicionales

- Google, «AIP-158: Pagination», API Improvement Proposals. <https://google.aip.dev/158>
- Zalando, «RESTful API and Event Guidelines», sección sobre paginación. <https://opensource.zalando.com/restful-api-guidelines/>
- Olaf Zimmermann, Mirko Stocker, Daniel Lübke, Uwe Zdun y Cesare Pautasso, *Patterns for API Design: Simplifying Integration with Loosely Coupled Message Exchanges*, Addison-Wesley, 2022. Incluye un patrón Pagination con sus variantes. <https://api-patterns.org/>
- JJ Geewax, *API Design Patterns*, Manning, 2021. <https://www.manning.com/books/api-design-patterns>
- Markus Winand, «We need tool support for keyset pagination», Use The Index, Luke. <https://use-the-index-luke.com/no-offset>
- Mark Nottingham, «Web Linking», RFC 8288, IETF, 2017. <https://www.rfc-editor.org/rfc/rfc8288>
- GitHub Docs, «Using pagination in the REST API». <https://docs.github.com/en/rest/using-the-rest-api/using-pagination-in-the-rest-api>
- Stripe API Reference, «Pagination». <https://docs.stripe.com/api/pagination>
- Relay, «GraphQL Cursor Connections Specification». <https://relay.dev/graphql/connections.htm>
- Wikipedia, «Pagination». <https://en.wikipedia.org/wiki/Pagination>
