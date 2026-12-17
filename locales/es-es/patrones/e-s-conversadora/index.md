---
title: E/S conversadora
slug: e-s-conversadora
category: anti-patterns
kind: anti-pattern
summary: Una operación hace muchas solicitudes de E/S pequeñas (llamadas de red, consultas a la base de datos o escrituras de archivos) donde bastarían unas cuantas más grandes, así que el coste fijo de cada solicitud domina el tiempo total.
aliases:
  - Interfaz conversadora
  - Charlatanería
  - Chatty I/O
  - Chatty interface
  - Chattiness
tags:
  - performance
  - distributed-systems
  - networking
  - api-design
  - cloud
related:
  - problema-de-consultas-n-1
  - obtención-innecesaria
  - fachada-remota
  - objeto-de-transferencia-de-datos
  - solicitud-por-lotes
  - agregación-en-la-pasarela
  - backends-para-frontends
  - e-s-síncrona
---
# E/S conversadora

## Resumen

La E/S conversadora es lo que pasa cuando el código trata un recurso remoto como si fuera memoria local: lee o escribe una pieza pequeña a la vez, y hace docenas o cientos de llamadas a un servicio, una base de datos o un sistema de archivos para completar una sola operación lógica. Cada llamada carga un coste fijo (un viaje de ida y vuelta por la red, gestión de conexiones, serialización, autenticación, análisis de la solicitud, búsquedas en disco) que a menudo es mayor que el trabajo útil. Agrupa el trabajo en menos solicitudes, más gruesas, y la misma operación pasa a ser varias veces más rápida y pone mucha menos carga en el otro extremo.

## También conocido como

El nombre viene de los antipatrones de rendimiento para aplicaciones en la nube de Microsoft en el Azure Architecture Center. La gente también habla de «interfaces conversadoras» o de la «charlatanería» entre servicios. *Patterns of Enterprise Application Architecture* de Martin Fowler dice lo mismo desde el lado del diseño: las interfaces de objetos de grano fino funcionan bien dentro del proceso y mal a través de una red. El [Problema de consultas N+1](../problema-de-consultas-n-1/) es el caso especial más conocido, limitado a una base de datos y a un bucle sobre filas relacionadas.

## Síntomas

- **Muchas solicitudes por cada acción de la persona usuaria.** Una carga de página o una llamada a la API produce decenas o cientos de solicitudes HTTP o consultas salientes. Las trazas distribuidas muestran una larga escalera de spans cortos.
- **Una latencia total mucho mayor que cualquier llamada individual.** Cada llamada tarda de 5 a 20 ms, ninguna parece lenta, y aun así la operación tarda segundos.
- **API de grano fino.** Los servicios exponen endpoints `getName`, `getPrice`, `getStock`, o métodos remotos al estilo de los getters, y los clientes montan un objeto a partir de varios de ellos.
- **Un rendimiento que varía con la distancia en la red.** La funcionalidad es rápida en un solo centro de datos y lenta cuando una dependencia se muda a otra región o cuando un cliente móvil está en una red móvil.
- **Tasas de solicitudes altas en los servicios aguas abajo con cargas útiles pequeñas.** Los límites de tasa y la limitación se disparan aunque el volumen de datos sea pequeño.
- **Muchas escrituras pequeñas.** Los logs, las exportaciones o las cargas se escriben una línea o un registro a la vez, cada uno con su propia llamada al sistema, su propio flush o su propia solicitud al almacenamiento.

## Causas

- **Interfaces orientadas a objetos expuestas a través de la red.** Un objeto remoto con métodos al estilo de las propiedades parece natural para quienes lo llaman y esconde que cada propiedad es un viaje de ida y vuelta. Las clásicas [falacias de la computación distribuida](https://en.wikipedia.org/wiki/Fallacies_of_distributed_computing) incluyen «la latencia es cero» con buena razón.
- **Recursos normalizados reflejados tal cual en la API.** Si los datos de un producto viven en cinco tablas, la API crece cinco endpoints y el cliente los une.
- **Descomposición en muchos servicios pequeños.** Dividir un sistema en microservicios de grano fino convierte las llamadas a métodos dentro del proceso en llamadas de red. Llevado lo bastante lejos, esto se convierte en [Nanoservicios](../nanoservicios/).
- **Código escrito para recursos locales y después trasladado.** Una caché basada en archivos pasa a ser un almacén de blobs en la nube, o una base de datos embebida pasa a ser una remota, y el patrón de acceso sigue igual.
- **Escrituras sin búfer.** El código añade a un archivo o a un blob en la nube un registro a la vez, o escribe cada evento por separado en un log remoto.
- **Clientes genéricos y bucles.** Un SDK compartido ofrece `get(id)` pero no `getMany(ids)`, así que cada llamador escribe un bucle.

## Consecuencias

- **La latencia se multiplica.** Las llamadas secuenciales se suman: 60 llamadas de 15 ms cada una son casi un segundo, antes de cualquier procesamiento real. Paralelizar ayuda con la latencia pero no con la carga.
- **Carga en los servidores y en las redes.** Cada solicitud cuesta gestión de conexiones, autenticación, logs y análisis en el receptor. La sobrecarga por cada byte útil es alta.
- **Limitación y coste.** Los servicios en la nube a menudo cobran o limitan por solicitud (por transacción de almacenamiento, por llamada a la API), así que el acceso conversador sube la factura y choca con los límites.
- **Fragilidad.** Cada llamada extra es otra oportunidad para un tiempo de espera agotado o un error transitorio. Una operación que necesita que 60 llamadas tengan éxito falla mucho con más frecuencia que una que necesita 2, lo que además genera más tráfico de [Reintento](../reintento/).
- **Mala experiencia en enlaces de alta latencia.** Los clientes móviles y los que cruzan regiones son los que más sufren, porque sus viajes de ida y vuelta son los más largos.

## Ejemplo

El servicio de la página de producto de una tienda en línea construye un panel de «frecuentemente comprados juntos». Llama al servicio de catálogo por cada SKU recomendado, y por cada SKU les pregunta por separado a los servicios de precios e inventario.

```typescript
interface ProductCard {
  sku: string;
  name: string;
  imageUrl: string;
  priceCents: number;
  inStock: boolean;
}

const CATALOG = "https://catalog.internal/api";
const PRICING = "https://pricing.internal/api";
const INVENTORY = "https://inventory.internal/api";

async function getJson<T>(url: string): Promise<T> {
  const res = await fetch(url, { signal: AbortSignal.timeout(2_000) });
  if (!res.ok) throw new Error(`${url} -> HTTP ${res.status}`);
  return (await res.json()) as T;
}

export async function boughtTogether(sku: string, region: string): Promise<ProductCard[]> {
  const related = await getJson<string[]>(`${CATALOG}/products/${sku}/related`);
  const cards: ProductCard[] = [];
  for (const relatedSku of related) {
    const name = await getJson<{ value: string }>(`${CATALOG}/products/${relatedSku}/name`);
    const image = await getJson<{ url: string }>(`${CATALOG}/products/${relatedSku}/primary-image`);
    const price = await getJson<{ cents: number }>(`${PRICING}/prices/${relatedSku}?region=${region}`);
    const stock = await getJson<{ available: number }>(`${INVENTORY}/stock/${relatedSku}?region=${region}`);
    cards.push({ sku: relatedSku, name: name.value, imageUrl: image.url, priceCents: price.cents, inStock: stock.available > 0 });
  }
  return cards;
}

// Usage: 12 related products means 1 + 12 * 4 = 49 sequential HTTP calls.
// const panel = await boughtTogether("MUG-01", "us-east");
```

A 10 ms por llamada dentro de un centro de datos, este panel cuesta como medio segundo. Traslada el servicio de precios a otra región y cuesta dos segundos. El servicio de catálogo gestiona 37 solicitudes para lo que lógicamente es una sola lectura, y basta con que se agote el tiempo de espera de cualquiera de las 49 llamadas para que falle todo el panel.

La misma forma aparece en la E/S de archivos y de almacenamiento. El código que recorre 50 000 registros de log y llama a `appendFile` para cada uno, o que escribe cada registro como una solicitud separada al almacenamiento en la nube, paga una llamada al sistema o un viaje de ida y vuelta HTTP por registro en lugar de por lote.

## Solución refactorizada

Haz que cada solicitud cargue más trabajo. Del lado del proveedor, diseña operaciones de grano grueso que devuelvan todo lo que necesita un llamador típico, al estilo de una [Fachada remota](../fachada-remota/) que devuelve un [Objeto de transferencia de datos](../objeto-de-transferencia-de-datos/). Del lado del consumidor, pide conjuntos de cosas en lugar de una a la vez, y ejecuta de forma concurrente las solicitudes independientes.

```typescript
interface CatalogSummary { sku: string; name: string; imageUrl: string }
interface PriceQuote { sku: string; cents: number }
interface StockLevel { sku: string; available: number }

async function postJson<T>(url: string, body: unknown): Promise<T> {
  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(2_000),
  });
  if (!res.ok) throw new Error(`${url} -> HTTP ${res.status}`);
  return (await res.json()) as T;
}

export async function boughtTogetherBatched(sku: string, region: string): Promise<ProductCard[]> {
  // The catalog returns related products with their display fields in one response.
  const related = await getJson<CatalogSummary[]>(
    `${CATALOG}/products/${sku}/related?fields=sku,name,imageUrl`,
  );
  if (related.length === 0) return [];
  const skus = related.map((p) => p.sku);

  // Two batch calls, issued in parallel because they are independent.
  const [prices, stock] = await Promise.all([
    postJson<PriceQuote[]>(`${PRICING}/prices:batchGet`, { region, skus }),
    postJson<StockLevel[]>(`${INVENTORY}/stock:batchGet`, { region, skus }),
  ]);
  const priceBySku = new Map(prices.map((p) => [p.sku, p.cents]));
  const stockBySku = new Map(stock.map((s) => [s.sku, s.available]));

  return related
    .filter((p) => priceBySku.has(p.sku)) // do not show products without a price in this region
    .map((p) => ({
      sku: p.sku,
      name: p.name,
      imageUrl: p.imageUrl,
      priceCents: priceBySku.get(p.sku)!,
      inStock: (stockBySku.get(p.sku) ?? 0) > 0,
    }));
}

// Usage: 3 HTTP calls, 2 of them concurrent, regardless of how many products are related.
// const panel = await boughtTogetherBatched("MUG-01", "us-east");
```

Cuarenta y nueve llamadas secuenciales se convierten en tres, con una ruta crítica de dos viajes de ida y vuelta. Los servicios aguas abajo analizan cada uno una solicitud en lugar de una docena. El nombre `:batchGet` sigue una convención que usan varias guías de estilo de API públicas; lo importante es que el endpoint acepta un conjunto de ID y tiene un máximo documentado (digamos, 100 por llamada), así que los llamadores parten en trozos los conjuntos más grandes. Consulta [Solicitud por lotes](../solicitud-por-lotes/) para diseñar esos endpoints.

Para la E/S de archivos y de almacenamiento, usa un búfer y escribe en bloques:

```typescript
import { createWriteStream } from "node:fs";
import { once } from "node:events";

export async function writeAuditLog(path: string, records: AsyncIterable<{ at: Date; event: string }>): Promise<void> {
  const out = createWriteStream(path, { flags: "a", highWaterMark: 1 << 20 }); // 1 MiB buffer
  for await (const r of records) {
    if (!out.write(`${r.at.toISOString()}\t${r.event}\n`)) await once(out, "drain");
  }
  out.end();
  await once(out, "finish");
}
```

Un stream con un búfer grande convierte 50 000 escrituras diminutas en unas cuantas docenas de escrituras grandes, y sigue respetando la contrapresión mediante el evento `drain`.

Cuando muchos clientes distintos necesitan combinaciones distintas de datos, añade una capa que haga la agrupación por ellos. La [Agregación en la pasarela](../agregación-en-la-pasarela/) se abre en abanico hacia los servicios de backend desde dentro del centro de datos, donde los viajes de ida y vuelta son baratos, y devuelve una sola respuesta a un cliente lejano. Un servicio de [Backends para frontends](../backends-para-frontends/) hace lo mismo por cada tipo de cliente. Las funciones del protocolo ayudan en el margen: el keep-alive de HTTP y la multiplexación de HTTP/2 (RFC 9113) reducen el coste de establecer conexiones y permiten que las solicitudes concurrentes compartan una conexión, pero no eliminan el procesamiento por solicitud en el servidor.

Cuidado con el error opuesto. Un endpoint grueso que siempre devuelve cada campo y cada colección relacionada arregla la charlatanería causando [Obtención innecesaria](../obtención-innecesaria/). Dales a las operaciones por lotes una opción de selección de campos o de [Respuesta parcial](../respuesta-parcial/), y dimensiona la respuesta predeterminada según lo que usa la mayoría de los llamadores.

## Cuándo usarlo

Las solicitudes frecuentes y de grano fino son una elección razonable cuando:

- **El recurso es local.** Las llamadas dentro de un proceso, o a una caché en memoria en el mismo host, cuestan de nanosegundos a microsegundos. La charlatanería solo perjudica a través de una frontera con una sobrecarga real.
- **Los datos se necesitan de forma incremental y la mayoría nunca se usa.** Una vista de árbol interactiva que carga los hijos cuando se expande un nodo evita obtener todo el árbol por adelantado.
- **Streaming y actualizaciones en tiempo real.** Enviar mensajes pequeños por una conexión persistente (WebSocket, stream de gRPC) es eficiente porque la sobrecarga por mensaje es diminuta comparada con una solicitud nueva.
- **La latencia del primer elemento importa más que el tiempo total.** El renderizado progresivo puede obtener de forma deliberada primero la pieza más importante y el resto después.
- **Las escrituras deben ser durables una por una.** Un libro mayor de pagos que debe confirmar cada entrada después de guardarla de forma segura no puede agrupar entre entradas sin cambiar sus garantías.

## Cuándo no usarlo

- **A través de redes con un tiempo de ida y vuelta significativo.** Las llamadas de servicio a servicio entre zonas o regiones, y cualquier cosa hacia un cliente móvil, deberían ser gruesas.
- **Cuando el proveedor cobra o limita por solicitud.** El almacenamiento en la nube, las bases de datos gestionadas y las API de terceros premian menos llamadas, más grandes.
- **Dentro de bucles sobre colecciones.** Cualquier bucle que emite E/S por elemento es candidato a una llamada por lotes.
- **Para las escrituras que se pueden agrupar.** Los logs, las métricas, los eventos de analítica y las exportaciones deberían pasar por un búfer y enviarse en lotes.
- **Al construir API públicas o para socios.** Las API públicas de grano fino obligan a cada cliente a la charlatanería; ofrece recursos y operaciones por lotes con una forma basada en casos de uso reales.

## Patrones relacionados

- [Problema de consultas N+1](../problema-de-consultas-n-1/): la forma específica de las bases de datos de la E/S conversadora, causada por cargar filas relacionadas en un bucle.
- [Obtención innecesaria](../obtención-innecesaria/): el fallo opuesto, obtener más de lo que necesitas; las buenas correcciones evitan las dos.
- [Fachada remota](../fachada-remota/) y [Objeto de transferencia de datos](../objeto-de-transferencia-de-datos/): los patrones de Fowler para interfaces remotas de grano grueso.
- [Solicitud por lotes](../solicitud-por-lotes/): diseño de API para preguntar por muchos elementos en una sola llamada.
- [Agregación en la pasarela](../agregación-en-la-pasarela/) y [Backends para frontends](../backends-para-frontends/): acercan la apertura en abanico a los servicios para que los clientes lejanos hagan una sola llamada.
- [E/S síncrona](../e-s-síncrona/): bloquearse en cada una de muchas llamadas agrava el coste de la charlatanería.
- [Nanoservicios](../nanoservicios/): fronteras de servicio demasiado finas que hacen inevitable la comunicación conversadora.

## Referencias y lecturas adicionales

- Microsoft, «Chatty I/O antipattern», Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/antipatterns/chatty-io/>
- Microsoft, «Performance antipatterns for cloud applications», Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/antipatterns/>
- Martin Fowler, *Patterns of Enterprise Application Architecture*, Addison-Wesley, 2002. El capítulo sobre las estrategias de distribución y los patrones Remote Facade y Data Transfer Object. <https://martinfowler.com/eaaCatalog/remoteFacade.html>
- Ilya Grigorik, *High Performance Browser Networking*, O'Reilly Media, 2013. Explica la latencia, los handshakes de TCP y TLS, y por qué dominan los viajes de ida y vuelta. <https://hpbn.co/>
- Microsoft, «Gateway Aggregation pattern», Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/patterns/gateway-aggregation>
- Sam Newman, *Building Microservices*, 2.ª edición, O'Reilly Media, 2021. Habla de la comunicación conversadora entre servicios y de cómo la afectan las fronteras de los servicios.
- M. Thomson y C. Benfield, editores, «HTTP/2», RFC 9113, IETF, 2022. <https://www.rfc-editor.org/rfc/rfc9113>
- Wikipedia, «Fallacies of distributed computing». <https://en.wikipedia.org/wiki/Fallacies_of_distributed_computing>
