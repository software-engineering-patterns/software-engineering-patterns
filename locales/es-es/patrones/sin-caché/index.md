---
title: Sin caché
slug: sin-caché
category: anti-patterns
kind: anti-pattern
summary: Obtener de su fuente en cada solicitud los mismos datos que rara vez cambian, en lugar de mantener una copia cerca de donde se usan.
aliases:
  - Caché faltante
  - Ir siempre a la fuente
  - No Caching
  - Missing Cache
  - Always Go to the Source
tags:
  - performance
  - caching
  - cloud
  - scalability
related:
  - caché-lateral
  - caché-de-lectura-directa
  - caché-de-escritura-directa
  - memoización
  - fusión-de-solicitudes
  - base-de-datos-ocupada
  - solicitud-condicional
  - alojamiento-de-contenido-estático
---
# Sin caché

## Resumen

Sin caché es lo que pasa cuando una aplicación obtiene los mismos datos de una base de datos, de un servicio remoto o de un disco una y otra vez, aunque los datos cambian rara vez y la aplicación podría haberse quedado con una copia. Cada solicitud paga el coste completo del viaje de ida y vuelta, y el almacén de datos absorbe una carga que no aporta nada nuevo. La corrección suele ser una [caché](https://en.wikipedia.org/wiki/Cache_(computing)) con una expiración sensata, pero el antipatrón merece su propio nombre porque es muy común y muy fácil de pasar por alto: el código es correcto, las consultas son rápidas por separado y el problema solo aparece en conjunto.

## También conocido como

El catálogo de antipatrones de rendimiento de Azure de Microsoft lo llama No Caching. En las revisiones de código vas a oír «le pegamos a la base de datos en cada carga de página» o «llamamos al servicio de precios por cada línea de artículo».

## Síntomas

- **La misma consulta domina las estadísticas de la base de datos.** Una o dos consultas parametrizadas acumulan una gran parte de las ejecuciones, y casi siempre devuelven resultados idénticos.
- **El tráfico de lectura hacia una dependencia sigue uno a uno al tráfico de solicitudes.** Duplica las vistas de página y la carga del servicio de productos se duplica, aunque el catálogo cambie una vez al día.
- **Suelos de latencia que nunca mejoran.** Cada solicitud carga el coste de al menos un viaje de ida y vuelta por la red para obtener datos que el servicio vio hace un segundo.
- **Errores de limitación o de cuota de un tercero.** Las llamadas a una API con límite de tasa (tipos de cambio, geocodificación, indicadores de funcionalidades) llegan a sus límites bajo carga.
- **Los costes escalan con el tráfico en lugares sorprendentes.** Las bases de datos y las API que cobran por solicitud te facturan por leer el mismo registro miles de veces.
- **Las dependencias con picos te tumban.** Cuando la fuente está lenta, cada solicitud está lenta, porque no hay ninguna copia local a la cual recurrir.

## Causas

- **Primero la corrección, y después nada.** La primera versión obtiene datos frescos porque eso es obviamente correcto. La caché se planifica para después y nunca ocurre.
- **Miedo a los datos obsoletos.** Los equipos evitan la caché porque la invalidación es difícil, la broma atribuida a Phil Karlton que registra Martin Fowler: «There are only two hard things in Computer Science: cache invalidation and naming things» («Solo hay dos cosas difíciles en las ciencias de la computación: la invalidación de cachés y ponerle nombre a las cosas»). El resultado es no tener ninguna caché, incluso para datos que sin problema podrían tener minutos de antigüedad.
- **Repetición escondida.** Una función auxiliar en lo profundo del grafo de llamadas carga las reglas de impuestos; se llama una vez por línea de artículo, así que un pedido de 40 líneas las carga 40 veces.
- **Servicios sin estado tomados al pie de la letra.** «Nuestros servicios no tienen estado» se lee como «nuestros servicios no pueden retener ningún dato», cuando solo significa que no deben retener datos que no se puedan reconstruir.
- **Faltan los encabezados de caché de HTTP.** Las respuestas no tienen `Cache-Control` ni validadores como `ETag`, así que los navegadores, los proxies y las redes de entrega de contenido no pueden ayudar.

## Consecuencias

- **Capacidad desperdiciada en el almacén de datos.** La base de datos o el servicio aguas arriba gasta la mayor parte de su esfuerzo en contestar preguntas que ya contestó. Esta es una causa frecuente de una [Base de datos ocupada](../base-de-datos-ocupada/).
- **Mayor latencia para las personas usuarias.** Cada solicitud espera al salto más lento por datos que se podrían leer de memoria en microsegundos.
- **Poca escalabilidad.** Añadir instancias de aplicación mueve el cuello de botella al almacén compartido, que a menudo es el componente más difícil de escalar.
- **Menor resiliencia.** Sin una copia local, una caída corta de la fuente se convierte en una caída de cada funcionalidad que lee de ella.
- **Mayores costes.** Más capacidad de base de datos, más cuota de API y más ancho de banda de salida de los que necesita la carga de trabajo.

## Ejemplo

Una tienda en línea renderiza páginas de producto. Cada página muestra el producto, su precio en la moneda del cliente y una lista de opciones de envío. El código es limpio y correcto, y obtiene todo de la fuente cada vez.

```typescript
interface Product {
  sku: string;
  name: string;
  description: string;
  basePriceCents: number;
}

interface ProductPage {
  product: Product;
  displayPrice: string;
  shippingOptions: string[];
}

declare const catalogDb: { findProduct(sku: string): Promise<Product | undefined> };
declare const fxService: { rate(from: string, to: string): Promise<number> };
declare const shippingDb: { optionsForCountry(country: string): Promise<string[]> };

export async function renderProductPage(sku: string, currency: string, country: string): Promise<ProductPage> {
  const product = await catalogDb.findProduct(sku);          // changes a few times a day
  if (!product) throw new Error(`Unknown SKU ${sku}`);
  const rate = await fxService.rate("USD", currency);         // third-party API, changes hourly, rate-limited
  const shippingOptions = await shippingDb.optionsForCountry(country); // changes a few times a year
  const displayPrice = new Intl.NumberFormat("en-US", { style: "currency", currency })
    .format((product.basePriceCents * rate) / 100);
  return { product, displayPrice, shippingOptions };
}
```

Durante una promoción, 5000 vistas de página por segundo se convierten en 15 000 lecturas al almacén de datos por segundo. El proveedor de tipos de cambio permite 100 llamadas por minuto; el servicio las excede en el primer segundo y empieza a fallar en cada página. La tabla de envíos, que cambió por última vez en marzo, se lee 5000 veces por segundo.

## Solución refactorizada

Guarda en caché cada dato según con qué frecuencia cambia y lo antiguo que puede ser. El patrón común es la [Caché lateral](../caché-lateral/): busca en la caché y, si no está, carga desde la fuente y guarda el resultado con un tiempo de vida (TTL). La caché de abajo además fusiona los fallos de caché concurrentes de la misma clave, para que una entrada popular que expira no envíe una ráfaga de solicitudes idénticas a la fuente, y le añade un poco de variación aleatoria a los TTL para que las entradas que se cargaron juntas no expiren juntas.

```typescript
interface Entry<V> {
  value: V;
  expiresAt: number;
}

export class TtlCache<V> {
  private readonly entries = new Map<string, Entry<V>>();
  private readonly inFlight = new Map<string, Promise<V>>();

  constructor(
    private readonly maxEntries: number,
    private readonly now: () => number = Date.now,
  ) {}

  async getOrLoad(key: string, ttlMs: number, load: () => Promise<V>): Promise<V> {
    const hit = this.entries.get(key);
    if (hit && hit.expiresAt > this.now()) {
      // Refresh recency for least-recently-used eviction.
      this.entries.delete(key);
      this.entries.set(key, hit);
      return hit.value;
    }
    const pending = this.inFlight.get(key);
    if (pending) return pending; // coalesce concurrent misses

    const promise = load()
      .then((value) => {
        const jitter = ttlMs * 0.1 * Math.random();
        this.entries.set(key, { value, expiresAt: this.now() + ttlMs - jitter });
        this.evictIfNeeded();
        return value;
      })
      .finally(() => this.inFlight.delete(key));
    this.inFlight.set(key, promise);
    return promise;
  }

  invalidate(key: string): void {
    this.entries.delete(key);
  }

  private evictIfNeeded(): void {
    while (this.entries.size > this.maxEntries) {
      const oldest = this.entries.keys().next().value;
      if (oldest === undefined) break;
      this.entries.delete(oldest);
    }
  }
}
```

El renderizador de páginas ahora elige un TTL por tipo de dato, y guarda en caché por poco tiempo los resultados de «no encontrado» para que las solicitudes de SKU inexistentes no puedan saltarse la caché.

```typescript
const products = new TtlCache<Product | null>(50_000);
const fxRates = new TtlCache<number>(500);
const shipping = new TtlCache<string[]>(300);

export async function renderProductPage(sku: string, currency: string, country: string): Promise<ProductPage> {
  const [product, rate, shippingOptions] = await Promise.all([
    products.getOrLoad(`product:${sku}`, 5 * 60_000, async () => (await catalogDb.findProduct(sku)) ?? null),
    fxRates.getOrLoad(`fx:USD:${currency}`, 15 * 60_000, () => fxService.rate("USD", currency)),
    shipping.getOrLoad(`shipping:${country}`, 60 * 60_000, () => shippingDb.optionsForCountry(country)),
  ]);
  if (!product) throw new Error(`Unknown SKU ${sku}`);
  const displayPrice = new Intl.NumberFormat("en-US", { style: "currency", currency })
    .format((product.basePriceCents * rate) / 100);
  return { product, displayPrice, shippingOptions };
}

// When the catalog team edits a product, the admin service publishes an event.
export function onProductUpdated(sku: string): void {
  products.invalidate(`product:${sku}`);
}
```

Con un TTL de cinco minutos para los productos, la base de datos del catálogo ve como máximo una lectura por SKU por instancia cada cinco minutos, en lugar de una por vista de página. Los tipos de cambio se obtienen unas cuatro veces por hora por moneda por instancia, muy por debajo del límite del proveedor. La corrección además se compone: las mismas respuestas pueden llevar `Cache-Control: public, max-age=60` para que una red de entrega de contenido absorba gran parte del tráfico antes de que llegue a tu servicio.

Cómo elegir qué guardar en caché y cómo:

- **Parte de la tasa de cambio de los datos y de su tolerancia a estar desactualizados.** Los datos de referencia (países, tablas de impuestos, indicadores de funcionalidades) toleran minutos u horas. Los precios pueden tolerar segundos. Las existencias de inventario en una ruta de checkout pueden no tolerar nada.
- **Elige la capa correcta.** Una caché en proceso es la más rápida pero se duplica por instancia y se pierde al reiniciar. Una caché distribuida compartida sirve a todas las instancias de forma consistente pero añade un salto de red. Muchos sistemas usan ambas, con un TTL local corto delante de uno compartido más largo.
- **Acota la caché.** Un `Map` sin límite es una fuga de memoria con buenas intenciones. Fija un tamaño máximo y una política de desalojo.
- **Planifica para cuando la caché esté caída.** Trátala como una optimización: ante errores de la caché, recurre a la fuente, protegida por un tiempo de espera y una concurrencia limitada.
- **Cuidado con las estampidas.** Fusionar las cargas concurrentes (ver [Fusión de solicitudes](../fusión-de-solicitudes/)) y la expiración con variación evitan que la expiración de una clave popular inunde la fuente.
- **Mide la tasa de aciertos.** Una caché con una tasa de aciertos del 20 % cuesta memoria y complejidad para poco beneficio; ajusta las claves o el TTL, o quítala.
- **Usa la semántica de HTTP en el borde.** `Cache-Control`, `ETag` y la gestión de la [Solicitud condicional](../solicitud-condicional/) permiten que los navegadores y los proxies guarden en caché por ti, como describe el RFC 9111.

## Cuándo usarlo

Prescindir de una caché es la elección correcta en varias situaciones:

- **Los datos se deben leer frescos para ser correctos.** Los saldos de las cuentas durante una transferencia, el inventario en el momento de la reserva o las decisiones de autorización después de revocar un permiso.
- **Cada elemento se lee una sola vez.** Los trabajos por lotes que recorren un conjunto de datos como stream, o las consultas únicas por persona usuaria sin repetición, no ganan nada con una caché.
- **La fuente ya es rápida y está cerca.** Leer de una estructura de datos en proceso o de una base de datos embebida local deja poco que ahorrar.
- **Poco tráfico.** Si una consulta se ejecuta unas cuantas veces por minuto, el coste operativo de una caché puede superar el beneficio.
- **Los datos son muy sensibles.** Copiar secretos o datos personales a más lugares amplía la superficie de ataque; a veces leer cada vez de la fuente protegida es el diseño más seguro.

## Cuándo no usarlo

- **Cuando los mismos datos se leen mucho con más frecuencia de lo que cambian.** Los catálogos, la configuración, los datos de referencia y los fragmentos renderizados son candidatos de primera.
- **Cuando una dependencia tiene límites de tasa o costes por llamada.** Guarda en caché las respuestas de terceros dentro de los términos del proveedor.
- **Cuando la fuente es el cuello de botella del escalado.** La caché a menudo es la forma más barata de recortar la carga de la base de datos.
- **Cuando necesitas resiliencia ante caídas cortas de la fuente.** Una caché puede servir datos un poco desactualizados mientras la fuente se recupera, una forma de [Degradación elegante](../degradación-elegante/).

## Patrones relacionados

- [Caché lateral](../caché-lateral/): la corrección más común; la aplicación gestiona la carga y la expiración.
- [Caché de lectura directa](../caché-de-lectura-directa/) y [Caché de escritura directa](../caché-de-escritura-directa/): variantes donde la propia capa de caché carga desde la fuente o escribe en ella.
- [Memoización](../memoización/): guardar en caché en proceso los resultados de funciones puras, la forma de menor escala de la corrección.
- [Fusión de solicitudes](../fusión-de-solicitudes/): une las solicitudes concurrentes idénticas, lo que evita las estampidas cuando falla la caché.
- [Base de datos ocupada](../base-de-datos-ocupada/): una consecuencia frecuente de no tener una caché delante de la base de datos.
- [Solicitud condicional](../solicitud-condicional/): validadores de HTTP que permiten que los clientes reutilicen de forma segura las respuestas guardadas en caché.
- [Alojamiento de contenido estático](../alojamiento-de-contenido-estático/): servir los recursos que no cambian desde un almacenamiento y una red de entrega de contenido en lugar de desde la aplicación.
- [Caché semántica](../caché-semántica/): una caché especializada para las respuestas de los modelos de lenguaje grandes, con claves por significado en lugar de por texto exacto.

## Referencias y lecturas adicionales

- Microsoft, «No Caching antipattern», Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/antipatterns/no-caching/>
- Microsoft, «Cache-Aside pattern», Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/patterns/cache-aside>
- Microsoft, «Caching guidance», Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/best-practices/caching>
- Amazon Builders' Library, «Caching challenges and strategies». <https://aws.amazon.com/builders-library/caching-challenges-and-strategies/>
- R. Fielding, M. Nottingham y J. Reschke (editores), «HTTP Caching», RFC 9111, IETF, 2022. <https://www.rfc-editor.org/rfc/rfc9111>
- Martin Fowler, «TwoHardThings», martinfowler.com. <https://martinfowler.com/bliki/TwoHardThings.html>
- Martin Kleppmann, *Designing Data-Intensive Applications*, O'Reilly, 2017. Habla de los datos derivados, las cachés y sus concesiones de consistencia.
- Wikipedia, «Cache (computing)». <https://en.wikipedia.org/wiki/Cache_(computing)>
- Wikipedia, «Cache stampede». <https://en.wikipedia.org/wiki/Cache_stampede>
