---
title: Negociación de contenido
slug: negociación-de-contenido
category: api-design
kind: pattern
summary: Sirve distintas representaciones del mismo recurso, como JSON o CSV, inglés o alemán, desde una sola URI, eligiéndolas según lo que el cliente dice que acepta.
aliases:
  - Conneg
  - Negociación dirigida por el servidor
  - Negociación proactiva
  - Content Negotiation
  - Server-Driven Negotiation
  - Proactive Negotiation
tags:
  - http
  - rest
  - media-types
  - interoperability
related:
  - versionado-de-api
  - indicador-de-formato
  - traductor-de-mensajes
  - detalles-del-problema
  - lector-tolerante
  - respuesta-parcial
  - backends-para-frontends
---
# Negociación de contenido

## Resumen

La negociación de contenido permite que una URI identifique un recurso mientras el servidor elige una representación que le conviene a cada cliente: un formato (JSON, CSV, XML), un idioma o un esquema de compresión. El cliente declara sus preferencias en encabezados de la petición como `Accept` y `Accept-Language`, y el servidor elige la mejor coincidencia disponible, la etiqueta con `Content-Type` y `Content-Language`, y les dice a las cachés qué encabezados influyeron en la elección con `Vary`.

## También conocido como

Conneg, negociación dirigida por el servidor (Server-Driven Negotiation) o negociación proactiva (Proactive Negotiation, el término que usa el RFC 9110). La alternativa menos común, donde el servidor lista las opciones y el cliente elige, es la negociación reactiva o dirigida por el agente (Reactive o Agent-Driven Negotiation).

## Intención

Separar la identidad de un recurso del formato de sus representaciones, para que distintos clientes puedan obtener desde la misma dirección la forma que mejor entienden, y para que se puedan agregar formatos nuevos sin URIs nuevas.

## Problema

Un servicio de facturación expone las facturas en `/v1/invoices`. La aplicación web quiere JSON. El equipo de finanzas quiere abrir la misma lista en una hoja de cálculo, así que alguien agrega `/v1/invoices.csv`. Luego una subsidiaria europea quiere las descripciones de las líneas de factura en alemán, y aparece `/v1/de/invoices`. Una integración de un socio todavía necesita XML, y le sigue `/v1/invoices.xml`. Cada variante tuvo su propio manejador, su propia verificación de autorización y sus propios bugs: la exportación CSV ignora el filtro de fechas, y la ruta en alemán olvidó la verificación de tenant.

Los enlaces también se rompen. Una factura JSON que enlaza a `/v1/customers/42` manda a JSON a un cliente que prefiere CSV. Y como cada variante tiene su propia URI, la misma factura se guarda en caché cuatro veces bajo cuatro claves, sin forma de saber que son el mismo recurso.

La confusión de fondo es entre *qué* quiere el cliente (las facturas de marzo) y *cómo* las quiere representadas. El sistema de [tipos de medio](https://en.wikipedia.org/wiki/Media_type) y los encabezados de negociación de HTTP existen para mantener esas dos cosas separadas.

## Contexto y fuerzas

- **Los clientes difieren en lo que pueden consumir.** Los navegadores, las hojas de cálculo, los sistemas de los socios y las aplicaciones móviles necesitan formatos distintos.
- **Un recurso debería tener una sola identidad.** Los enlaces, los marcadores, los permisos y las cachés funcionan mejor cuando una URI significa una sola cosa.
- **No todos los clientes pueden fijar encabezados.** Un enlace en un correo o la función «importar desde URL» de una hoja de cálculo quizá solo controlan la URL.
- **Las cachés no deben mezclar variantes.** Una caché compartida que le sirve un cuerpo CSV a un cliente JSON rompe las cosas de formas confusas.
- **Los predeterminados importan.** Muchos clientes envían `Accept: */*` o nada en absoluto.
- **Los errores también necesitan un formato.** Un cliente que pidió CSV todavía necesita un error legible por máquinas cuando algo falla.

## Solución

Trata la URI como el recurso y deja que los encabezados de la petición elijan la representación, siguiendo la sección 12 del RFC 9110:

1. **Los clientes envían sus preferencias.** `Accept: text/csv, application/json;q=0.5` dice «se prefiere CSV, JSON es aceptable». El parámetro `q` es un valor de calidad entre 0 y 1; `q=0` significa «no aceptable». Se permiten comodines como `text/*` y `*/*`, y un rango más específico tiene prioridad sobre uno menos específico. `Accept-Language` y `Accept-Encoding` funcionan igual para los idiomas y la [compresión](https://en.wikipedia.org/wiki/HTTP_compression).
2. **El servidor elige.** Compara lo que puede producir con lo que el cliente acepta, elige la coincidencia de mayor calidad y desempata con su propio orden de preferencia.
3. **El servidor etiqueta el resultado.** `Content-Type`, `Content-Language` y `Content-Encoding` describen lo que de verdad se envió.
4. **El servidor les avisa a las cachés.** `Vary: Accept, Accept-Language` hace que las cachés compartidas guarden una entrada aparte por cada combinación de los valores de esos encabezados.
5. **El servidor maneja el «sin coincidencia».** Cuando no existe nada aceptable, responde `406 Not Acceptable`, o ignora el encabezado y envía la representación predeterminada, lo que el RFC 9110 también permite. Para los cuerpos de las peticiones, el caso espejo es `415 Unsupported Media Type` cuando el `Content-Type` que envió el cliente no está soportado.

Los participantes son el **cliente**, que declara sus preferencias; el **negociador**, que analiza los encabezados y elige una variante; los **escritores de representaciones** (serializadores), uno por formato soportado; y las **cachés**, que respetan `Vary`.

La [negociación de contenido](https://en.wikipedia.org/wiki/Content_negotiation) se usa a menudo para el [Versionado de API](../versionado-de-api/) mediante tipos de medio de proveedor como `application/vnd.example.invoice.v2+json`. Es una decisión legítima, pero es versionado entregado mediante negociación, y hereda los costos de la negociación: las versiones son invisibles en las URLs y en los logs, y cada caché debe variar según `Accept`.

## Estructura

```mermaid
flowchart TD
    R[GET /v1/invoices<br/>Accept: text/csv, application/json;q=0.5] --> N{Negotiator}
    N -->|parse q-values and wildcards| S[Score each supported type]
    S --> B{Best score above 0?}
    B -->|yes, text/csv| W1[CSV writer]
    B -->|yes, application/json| W2[JSON writer]
    B -->|no| E[406 Not Acceptable<br/>problem+json listing supported types]
    W1 --> H[Set Content-Type and Vary: Accept]
    W2 --> H
    H --> C[(Shared cache keys on URI + Accept)]
```

El manejador obtiene el recurso una sola vez, sin importar el formato. El negociador califica cada formato que soporta el servidor contra el encabezado `Accept` del cliente, usando para cada uno el rango coincidente más específico. La mejor calificación positiva elige un escritor. La respuesta siempre lleva `Vary: Accept`, para que las cachés mantengan separadas las variantes CSV y JSON.

## Ejemplo

Un negociador pequeño y sin dependencias que implementa los valores `q`, los comodines y la especificidad, usado por el listado de facturas.

```typescript
interface MediaRange {
  type: string;
  subtype: string;
  q: number;
}

function parseAccept(header: string | null): MediaRange[] {
  if (header === null || header.trim() === "") return [{ type: "*", subtype: "*", q: 1 }];
  return header.split(",").flatMap((part) => {
    const [mediaRange, ...params] = part.trim().split(";").map((s) => s.trim());
    const [type, subtype] = (mediaRange ?? "").toLowerCase().split("/");
    if (!type || !subtype) return [];
    const qParam = params.find((p) => p.toLowerCase().startsWith("q="));
    const q = qParam ? Number.parseFloat(qParam.slice(2)) : 1;
    return Number.isNaN(q) ? [] : [{ type, subtype, q: Math.min(Math.max(q, 0), 1) }];
  });
}

function specificity(range: MediaRange, type: string, subtype: string): number {
  if (range.type === type && range.subtype === subtype) return 3;
  if (range.type === type && range.subtype === "*") return 2;
  if (range.type === "*" && range.subtype === "*") return 1;
  return 0; // does not match
}

/** Returns the best supported media type, or undefined when none is acceptable. */
export function negotiate(acceptHeader: string | null, supported: readonly string[]): string | undefined {
  const ranges = parseAccept(acceptHeader);
  let best: { mediaType: string; q: number } | undefined;

  for (const mediaType of supported) {
    // Server preference breaks ties, so list `supported` in preferred order.
    const [type, subtype] = mediaType.split("/") as [string, string];
    let matched: { q: number; spec: number } | undefined;
    for (const range of ranges) {
      const spec = specificity(range, type, subtype);
      if (spec > 0 && (matched === undefined || spec > matched.spec)) matched = { q: range.q, spec };
    }
    if (matched && matched.q > 0 && (best === undefined || matched.q > best.q)) {
      best = { mediaType, q: matched.q };
    }
  }
  return best?.mediaType;
}
```

El manejador carga las facturas una sola vez y se las pasa a un escritor que elige el negociador. Los errores también se negocian: un cliente que no puede aceptar JSON igual recibe un cuerpo de [Detalles del problema](../detalles-del-problema/), porque el RFC 9110 permite que un servidor envíe un error en una forma que el cliente no pidió.

```typescript
interface Invoice {
  number: string;
  customer: string;
  issuedOn: string; // ISO date
  totalCents: number;
  currency: string;
}

type Writer = (invoices: Invoice[]) => string;

const csvCell = (value: string): string => (/[",\n]/.test(value) ? `"${value.replaceAll('"', '""')}"` : value);

const WRITERS: Record<string, Writer> = {
  "application/json": (invoices) => JSON.stringify({ invoices }),
  "text/csv": (invoices) =>
    [
      "number,customer,issued_on,total,currency",
      ...invoices.map((i) =>
        [i.number, i.customer, i.issuedOn, (i.totalCents / 100).toFixed(2), i.currency].map(csvCell).join(","),
      ),
    ].join("\r\n"),
};
const SUPPORTED = Object.keys(WRITERS); // JSON first: preferred on ties and for */*

export async function listInvoices(
  request: Request,
  load: (month: string) => Promise<Invoice[]>,
): Promise<Response> {
  const mediaType = negotiate(request.headers.get("accept"), SUPPORTED);
  if (mediaType === undefined) {
    return Response.json(
      {
        type: "https://api.example.com/problems/not-acceptable",
        title: "No acceptable representation",
        status: 406,
        detail: `Supported media types: ${SUPPORTED.join(", ")}`,
      },
      { status: 406, headers: { "content-type": "application/problem+json", vary: "Accept" } },
    );
  }

  const month = new URL(request.url).searchParams.get("month") ?? new Date().toISOString().slice(0, 7);
  const invoices = await load(month); // one query, whatever the format
  return new Response(WRITERS[mediaType]!(invoices), {
    headers: {
      "content-type": mediaType === "text/csv" ? "text/csv; charset=utf-8" : mediaType,
      vary: "Accept",
      "cache-control": "private, max-age=60",
    },
  });
}
```

Los clientes piden lo que necesitan desde la misma URI:

```typescript
// The web app
const json = await fetch("https://billing.example.com/v1/invoices?month=2026-03", {
  headers: { accept: "application/json" },
});

// The finance export: CSV preferred, JSON as a fallback
const csv = await fetch("https://billing.example.com/v1/invoices?month=2026-03", {
  headers: { accept: "text/csv, application/json;q=0.5" },
});
console.log(csv.headers.get("content-type")); // "text/csv; charset=utf-8"
```

Agregar XML después significa agregar un escritor. La lógica de filtrado, autorización y consulta se queda en un solo lugar, así que la exportación CSV ya no puede ignorar el filtro de fechas.

## Cuándo usarlo

- El mismo recurso de verdad tiene varias representaciones útiles: JSON para los programas, CSV para las hojas de cálculo, PDF para imprimir, imágenes en varios formatos.
- Atiendes a personas usuarias en varios idiomas y quieres una URI por recurso en lugar de una por idioma.
- Quieres que los servidores y los proxies manejen de forma transparente la compresión (`Accept-Encoding`).
- Los clientes son programas que pueden fijar encabezados de forma confiable, como los clientes de API y los SDKs (kits de desarrollo de software).
- Estás adoptando un formato estándar junto a uno heredado, por ejemplo `application/problem+json` junto a un formato de error existente.

## Cuándo no usarlo

- Los clientes no pueden fijar encabezados: enlaces en correos, barras de direcciones de los navegadores o herramientas que solo reciben una URL. Ofrece además, o en su lugar, un parámetro de consulta o una extensión de archivo.
- Las «representaciones» en realidad son recursos distintos, como un resumen y un informe completo con datos distintos. Dales URIs distintas, o usa la [Respuesta parcial](../respuesta-parcial/) para la selección de campos.
- Caché a través de una infraestructura que ignora o maneja mal `Vary`, de modo que las variantes se filtrarían entre clientes.
- La facilidad de depuración y de descubrimiento importa más que la pureza de las URIs. El formato en la URL es visible en los logs, fácil de compartir y fácil de probar en un navegador.
- Necesitas formas de respuesta distintas por tipo de cliente. Ese es trabajo de [Backends para frontends](../backends-para-frontends/), no de la negociación de formato.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Una URI por recurso, sin importar el formato o el idioma | La elección de la representación es invisible en la URL, en los logs y en los marcadores |
| Lógica compartida: consulta, filtrado y autorización escritos una sola vez | Las cachés deben variar según los encabezados, lo que reduce la tasa de aciertos |
| Los formatos nuevos se agregan sin endpoints nuevos | Analizar `Accept` correctamente (comodines, `q`, especificidad) es quisquilloso |
| Mecanismo HTTP estándar que entienden los navegadores, los proxies y las CDNs | Algunos clientes envían encabezados vagos como `*/*`, lo que hace decisivo al predeterminado |
| Forma limpia de desplegar tipos de medio nuevos junto a los viejos | Los errores y los casos límite (`406`, `415`) necesitan un diseño deliberado |

La tensión central está entre un modelo de recursos limpio y la visibilidad práctica. La negociación de contenido mantiene las URIs con sentido y la lógica en un solo lugar, pero esconde la representación elegida en encabezados que la gente no ve cuando pega un enlace o lee un log de acceso. Muchas APIs se quedan con la negociación como mecanismo y con un parámetro de consulta (como `?format=csv`) como una sobrescritura explícita que tiene prioridad, lo que deja contentos tanto a los programas como a las personas.

## Notas de implementación

- **Envía siempre `Vary`.** Toda respuesta cuyo contenido depende de `Accept`, `Accept-Language` o `Accept-Encoding` debe listar esos encabezados en `Vary`, incluidas las respuestas de error y las respuestas `304`.
- **Decide qué significan `*/*` y un encabezado ausente.** Ordena tus tipos soportados para que el predeterminado sea deliberado, por lo general JSON para una API.
- **Devuelve `406` o un predeterminado, de forma consistente.** Devolver `406` es estricto y claro; caer al predeterminado es más amigable con los clientes descuidados. Elige uno por API y documéntalo.
- **Rechaza con `415` los cuerpos de petición desconocidos.** La negociación cubre lo que envías; las verificaciones de `Content-Type` cubren lo que recibes. Para `PATCH`, el encabezado `Accept-Patch` (RFC 5789) anuncia los tipos de cuerpo soportados; si no, lístalos en un detalle del problema.
- **Dale a cada variante su propio ETag.** Una [Solicitud condicional](../solicitud-condicional/) no debe tratar los cuerpos CSV y JSON como los mismos bytes.
- **Usa una biblioteca en producción** cuando tu framework la ofrezca. La mayoría de los frameworks web incluyen negociadores probados; el ejemplo muestra las reglas, no una razón para reimplementarlas.
- **Distínguela de los formatos de mensaje en la integración.** En la mensajería, un [Indicador de formato](../indicador-de-formato/) en cada mensaje le dice al receptor cómo analizarlo, y un [Traductor de mensajes](../traductor-de-mensajes/) convierte entre formatos. La negociación de contenido ocurre antes de producir la respuesta, entre el cliente y el servidor.
- **Lee con indulgencia.** Los clientes que reciben JSON todavía deberían seguir el enfoque del [Lector tolerante](../lector-tolerante/), porque la negociación elige un formato, no un esquema exacto.

## Usos conocidos

- Los navegadores web envían `Accept`, `Accept-Language` y `Accept-Encoding` en cada petición, y los servidores web y las CDNs los usan para elegir formatos comprimidos, localizados o de imagen modernos.
- La API REST de GitHub recomienda `Accept: application/vnd.github+json` y soporta tipos de medio personalizados en algunos endpoints, como las versiones crudas o en HTML del contenido de los archivos.
- ASP.NET Core y Spring MVC eligen formateadores de salida o convertidores de mensajes según el encabezado `Accept`.
- Los servidores de RDF (Resource Description Framework) y de Linked Data comúnmente sirven Turtle, JSON-LD o HTML desde la misma URI mediante negociación.

## Patrones relacionados

- [Versionado de API](../versionado-de-api/): el versionado por tipo de medio es una estrategia de versionado construida sobre la negociación de contenido.
- [Indicador de formato](../indicador-de-formato/): la contraparte en la mensajería, un campo que le dice al receptor qué formato usa un mensaje.
- [Traductor de mensajes](../traductor-de-mensajes/): convierte entre formatos dentro de un pipeline de integración en lugar de al momento de la petición.
- [Detalles del problema](../detalles-del-problema/): el formato a usar para las respuestas `406` y `415`.
- [Lector tolerante](../lector-tolerante/): mantiene robustos a los clientes conforme evolucionan las representaciones negociadas.
- [Respuesta parcial](../respuesta-parcial/): elige campos en lugar de formatos; ambos crean variantes en la caché.
- [Backends para frontends](../backends-para-frontends/): ajusta las formas de los datos por tipo de cliente, algo que la negociación no debería intentar hacer.

## Referencias y lecturas adicionales

- R. Fielding, M. Nottingham y J. Reschke (editores), RFC 9110, «HTTP Semantics», IETF, 2022. La sección 12 define la negociación de contenido; la sección 12.5 define la familia de encabezados `Accept`. <https://www.rfc-editor.org/rfc/rfc9110>
- N. Freed, J. Klensin y T. Hansen, RFC 6838, «Media Type Specifications and Registration Procedures», IETF, 2013. Define los árboles de proveedor como `vnd.` y los sufijos estructurados. <https://www.rfc-editor.org/rfc/rfc6838>
- Roy Thomas Fielding, «Architectural Styles and the Design of Network-based Software Architectures», tesis doctoral, University of California, Irvine, 2000. El capítulo 5 separa los recursos de sus representaciones. <https://ics.uci.edu/~fielding/pubs/dissertation/top.htm>
- MDN Web Docs, «Content negotiation». <https://developer.mozilla.org/en-US/docs/Web/HTTP/Guides/Content_negotiation>
- MDN Web Docs, «Vary». <https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Vary>
- Leonard Richardson y Mike Amundsen, *RESTful Web APIs*, O'Reilly Media, 2013.
- Microsoft, «Web API design best practices», Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/best-practices/api-design>
- GitHub, «Getting started with the REST API», GitHub Docs. <https://docs.github.com/en/rest/using-the-rest-api/getting-started-with-the-rest-api>
- Wikipedia, «Content negotiation». <https://en.wikipedia.org/wiki/Content_negotiation>
