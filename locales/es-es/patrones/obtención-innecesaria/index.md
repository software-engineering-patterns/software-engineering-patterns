---
title: Obtención innecesaria
slug: obtención-innecesaria
category: anti-patterns
kind: anti-pattern
summary: Una operación obtiene más datos de los que necesita, como cada columna, cada fila o todo un grafo de objetos, y después descarta la mayor parte en el código de la aplicación.
aliases:
  - Sobreobtención
  - SELECT asterisco
  - Extraneous Fetching
  - Overfetching
  - SELECT star
tags:
  - performance
  - databases
  - api-design
  - cloud
related:
  - problema-de-consultas-n-1
  - e-s-conversadora
  - base-de-datos-ocupada
  - paginación
  - respuesta-parcial
  - carga-diferida
  - objeto-de-transferencia-de-datos
  - vista-materializada
---
# Obtención innecesaria

## Resumen

La obtención innecesaria es obtener datos que una operación no usa. El código selecciona cada columna cuando necesita dos, carga cada fila y filtra en memoria, trae una tabla entera para calcular un total, o llama a una API que devuelve objetos completos cuando la pantalla muestra un nombre y un precio. Cada byte que no se usa igual se tiene que leer del disco, retener en memoria, serializar, enviar por la red y analizar. A escala pequeña esto es invisible; conforme crecen los datos se convierte en una de las razones más comunes por las que un sistema se vuelve lento y cuesta más.

## También conocido como

El nombre viene de los antipatrones de rendimiento para aplicaciones en la nube de Microsoft en el Azure Architecture Center. En las discusiones sobre API, sobre todo alrededor de [GraphQL](https://en.wikipedia.org/wiki/GraphQL), el mismo problema se llama overfetching (sobreobtención). En los círculos de SQL la gente señala a `SELECT *` como el culpable habitual. Es la imagen en espejo de la [E/S conversadora](../e-s-conversadora/): el código conversador hace demasiadas solicitudes pequeñas, la obtención innecesaria hace solicitudes demasiado grandes.

## Síntomas

- **Respuestas grandes para pantallas pequeñas.** Una página de lista que muestra 20 nombres de productos transfiere megabytes de JSON.
- **`SELECT *` y cargas de entidades completas por todas partes.** Las consultas devuelven todas las columnas, incluidas las columnas grandes de texto, JSON o binarias que el llamador nunca lee.
- **Filtrado, ordenación o agregación en el código de la aplicación.** La aplicación obtiene filas y después llama a `.filter`, `.sort`, `.slice` o `.reduce` sobre ellas, trabajo que la base de datos podría haber hecho con un índice.
- **Picos de memoria en la capa de aplicación.** Los procesos retienen decenas de miles de objetos para una solicitud que devuelve un puñado, y las pausas de la recolección de basura crecen.
- **E/S de la base de datos alta en relación con los resultados útiles.** Las estadísticas de las consultas muestran muchas más filas leídas y devueltas de las que emite el endpoint. Los índices de cobertura no se pueden usar porque se piden todas las columnas.
- **Costes de salida de red.** Las facturas de la nube muestran grandes transferencias de datos entre las capas de base de datos y de aplicación, o hacia los clientes.
- **Endpoints sin límites.** Las API de listas devuelven cada registro, y el tiempo de respuesta crece con el tamaño de la tabla.

## Causas

- **La comodidad de los objetos completos.** Los ORM y los repositorios hacen fácil cargar entidades completas, y `findAll()` devuelve todo por defecto.
- **Reutilizar un endpoint de propósito general.** Un solo `GET /products` sirve a la pantalla de administración, a la tienda y a la app móvil, así que devuelve la unión de lo que todas necesitan.
- **Lógica en la capa equivocada por costumbre.** Los desarrolladores que se sienten cómodos en el lenguaje de la aplicación filtran y agregan ahí en lugar de escribir el SQL.
- **Miedo a la [Base de datos ocupada](../base-de-datos-ocupada/).** Los equipos a los que se les dijo que «saquen la lógica de la base de datos» mueven a la aplicación el trabajo de conjuntos como `WHERE`, `GROUP BY` y `SUM`, lo que es una mala lectura de ese consejo.
- **La carga anticipada como corrección general para el N+1.** Activar la carga anticipada para cada asociación arregla el [Problema de consultas N+1](../problema-de-consultas-n-1/) cargando grafos de objetos que la página no muestra.
- **Necesidades futuras desconocidas.** «Devuelve todo; el cliente podría necesitarlo después» parece flexible pero hace que cada solicitud pague por un uso hipotético.
- **Datos de desarrollo pequeños.** Con 100 filas, `findAll().filter(...)` es instantáneo.

## Consecuencias

- **Respuestas más lentas conforme crecen los datos.** El tiempo se va en leer, transferir, deserializar y descartar datos. El tiempo de respuesta sigue al tamaño de la tabla en lugar de al tamaño del resultado.
- **Recursos desperdiciados en cada capa.** La E/S y la caché de búfer de la base de datos, el ancho de banda de la red, la memoria de la aplicación y la CPU de la serialización escalan con lo que se obtiene, no con lo que se usa.
- **Optimizaciones de la base de datos perdidas.** Filtrar en la aplicación impide usar los índices, y seleccionar todas las columnas impide los escaneos solo de índice.
- **Mayor coste.** Las bases de datos en la nube, las redes y las funciones serverless se cobran por E/S, datos transferidos, memoria o duración.
- **Riesgo de exposición de datos.** Devolverles objetos completos a los clientes puede filtrar campos que el cliente no debería ver, como notas internas, precios de coste o datos personales, aunque la interfaz de usuario los esconda.
- **Contratos frágiles.** Los clientes empiezan a depender de campos que se devolvieron por accidente, lo que hace difícil cambiar el esquema después.

## Ejemplo

Un panel de merchandising muestra los productos más vendidos de una categoría en los últimos 30 días, y el ingreso total de esa categoría. El servicio usa un repositorio que devuelve entidades completas.

```typescript
interface Product {
  id: string;
  name: string;
  category: string;
  description: string;      // long marketing text
  specificationsJson: string; // often tens of kilobytes
  costCents: number;        // confidential
  priceCents: number;
}

interface Sale { id: string; productId: string; quantity: number; amountCents: number; soldAt: Date }

interface Repository<T> { findAll(): Promise<T[]> }

export interface TopSeller { productId: string; name: string; revenueCents: number }

export class MerchandisingService {
  constructor(private readonly products: Repository<Product>, private readonly sales: Repository<Sale>) {}

  async categoryReport(category: string, now = new Date()): Promise<{ total: number; top: TopSeller[] }> {
    const since = new Date(now.getTime() - 30 * 86_400_000);

    const allProducts = await this.products.findAll(); // every column of every product
    const inCategory = allProducts.filter((p) => p.category === category);
    const ids = new Set(inCategory.map((p) => p.id));

    const allSales = await this.sales.findAll(); // every sale ever recorded
    const recent = allSales.filter((s) => ids.has(s.productId) && s.soldAt >= since);

    const revenue = new Map<string, number>();
    for (const s of recent) revenue.set(s.productId, (revenue.get(s.productId) ?? 0) + s.amountCents);

    const top = inCategory
      .map((p) => ({ productId: p.id, name: p.name, revenueCents: revenue.get(p.id) ?? 0 }))
      .sort((a, b) => b.revenueCents - a.revenueCents)
      .slice(0, 10);
    const total = [...revenue.values()].reduce((a, b) => a + b, 0);
    return { total, top };
  }
}
```

Para mostrar diez nombres y un número, este código lee cada producto con sus descripciones y sus blobs de especificaciones, y cada venta desde que abrió la tienda. Con 50 000 productos y 20 millones de ventas, la solicitud mueve gigabytes entre la base de datos y la aplicación, los retiene en memoria y después tira casi todo. El índice de `soldAt` y el índice de `category` nunca se usan.

## Solución refactorizada

Pídele a la base de datos exactamente el resultado que necesitas. Usa una proyección para seleccionar solo las columnas necesarias, empuja los filtros a las cláusulas `WHERE` para que los índices hagan el trabajo, agrega y ordena con `GROUP BY`, `ORDER BY` y `LIMIT`, y devuelve un [Objeto de transferencia de datos](../objeto-de-transferencia-de-datos/) con la forma que necesita el llamador.

```typescript
interface Db {
  query<T>(sql: string, params?: unknown[]): Promise<T[]>;
}

export class MerchandisingQueries {
  constructor(private readonly db: Db) {}

  async categoryReport(category: string, now = new Date()): Promise<{ total: number; top: TopSeller[] }> {
    const since = new Date(now.getTime() - 30 * 86_400_000);

    const [top, [totals]] = await Promise.all([
      this.db.query<{ product_id: string; name: string; revenue_cents: number }>(
        `SELECT p.id AS product_id, p.name, sum(s.amount_cents)::bigint AS revenue_cents
           FROM sales s
           JOIN products p ON p.id = s.product_id
          WHERE p.category = $1 AND s.sold_at >= $2
          GROUP BY p.id, p.name
          ORDER BY revenue_cents DESC
          LIMIT 10`,
        [category, since],
      ),
      this.db.query<{ total_cents: number | null }>(
        `SELECT sum(s.amount_cents)::bigint AS total_cents
           FROM sales s
           JOIN products p ON p.id = s.product_id
          WHERE p.category = $1 AND s.sold_at >= $2`,
        [category, since],
      ),
    ]);

    return {
      total: Number(totals?.total_cents ?? 0),
      top: top.map((r) => ({ productId: r.product_id, name: r.name, revenueCents: Number(r.revenue_cents) })),
    };
  }
}

// Usage:
// const report = await new MerchandisingQueries(db).categoryReport("kitchen");
// report.top.length <= 10; only id, name, and a sum crossed the network.
```

(Los drivers de PostgreSQL a menudo devuelven `bigint` como cadena para evitar la pérdida de precisión, de ahí las conversiones con `Number(...)`; aquí los importes caben de forma segura en un número de JavaScript).

Dos consultas ahora devuelven como máximo once filas de tres columnas. Un índice sobre `sales (sold_at, product_id)` o un índice compuesto que incluya `amount_cents` le permite a la base de datos leer solo el rango relevante. Una diferencia de comportamiento: el original listaba productos con cero ventas cuando una categoría tenía menos de diez vendidos; la versión con `JOIN` los omite. Decide cuál quieres y pruébalo, porque las refactorizaciones como esta a menudo cambian los casos límite.

Si el informe se pide a menudo y tolera unos cuantos minutos de desactualización, precalcúlalo con una [Vista materializada](../vista-materializada/) o con una tabla de resumen programada, para que ni siquiera la agregación se repita en cada solicitud.

Aplica el mismo razonamiento en la frontera de la API:

- **Devuelve solo lo que el cliente necesita.** Ofrece selección de campos, como en la [Respuesta parcial](../respuesta-parcial/), los sparse fieldsets de JSON:API o las consultas de GraphQL, y fija un valor predeterminado estrecho.
- **Acota siempre las colecciones.** Usa [Paginación](../paginación/) con un tamaño máximo de página; nunca devuelvas una lista sin límite.
- **Usa endpoints hechos a medida cuando una sola talla no le queda a todos.** Un servicio de [Backends para frontends](../backends-para-frontends/) le permite a la app móvil obtener una forma compacta sin obligar a la pantalla de administración a perder campos.
- **Carga los campos grandes de forma diferida.** Deja las columnas grandes de texto y binarias fuera de las proyecciones predeterminadas, y obtenlas solo en las vistas de detalle; la [Carga diferida](../carga-diferida/) es adecuada aquí siempre que no se use dentro de un bucle.

Ten cuidado de no corregir de más. Empujar el filtrado y la agregación a la base de datos está bien; empujar ahí el formato y el procesamiento de negocio pesado convierte esto en una [Base de datos ocupada](../base-de-datos-ocupada/). Y dividir una consulta ancha en muchas estrechas puede crear [E/S conversadora](../e-s-conversadora/). El objetivo es una solicitud del tamaño adecuado, no las más pequeñas posibles.

Para encontrar la obtención innecesaria, compara los bytes o las filas leídas con los bytes o las filas devueltas. Las estadísticas de la base de datos (filas examinadas frente a filas enviadas), los tamaños de las cargas útiles en la monitorización del rendimiento de aplicaciones y los perfiles de asignación de memoria por endpoint son buenos puntos de partida. Las reglas de revisión de código que señalan `SELECT *` y `findAll()` en las rutas de las solicitudes detectan muchos casos pronto.

## Cuándo usarlo

Obtener más de lo que una operación necesita en este momento es aceptable cuando:

- **Los datos extra se van a usar pronto y obtenerlos después cuesta más.** Cargar el detalle completo de un producto junto con el elemento de la lista puede ser más barato que un segundo viaje de ida y vuelta cuando las personas usuarias suelen abrir el detalle, sobre todo en enlaces móviles de alta latencia.
- **Los datos son pequeños y están acotados.** Una tabla de configuración de 40 filas se puede cargar completa y guardar en caché en memoria; filtrarla en el código es más simple y más rápido que las consultas repetidas.
- **Estás rellenando una caché.** Una [Caché lateral](../caché-lateral/) o una [Caché de lectura directa](../caché-de-lectura-directa/) puede guardar de forma deliberada entidades completas para que muchos llamadores distintos se sirvan de una sola copia.
- **Clientes offline-first.** Una app de campo que debe funcionar sin conexión sincroniza un conjunto de trabajo completo mientras puede.
- **Análisis exploratorio.** En un notebook o en un script de un solo uso, traer una muestra de filas completas para verlas es una forma razonable de conocer los datos.

## Cuándo no usarlo

- **Rutas de solicitudes que atienden a personas usuarias.** Cada endpoint interactivo debería obtener solo lo que devuelve.
- **Tablas grandes o que crecen.** Cualquier cosa que pueda llegar a miles de filas se debe filtrar, paginar y agregar en la base de datos.
- **Filas anchas con columnas grandes.** Las columnas de texto, JSON y binarias nunca deberían ir incluidas por defecto.
- **API públicas y clientes no fiables.** Devolver objetos completos arriesga exponer campos sensibles y congelar contratos accidentales.
- **Entornos medidos.** Las funciones serverless, las bases de datos en la nube y los enlaces entre regiones cobran exactamente por el desperdicio que crea este antipatrón.

## Patrones relacionados

- [E/S conversadora](../e-s-conversadora/): el problema opuesto de demasiadas solicitudes pequeñas; los buenos diseños evitan los dos.
- [Problema de consultas N+1](../problema-de-consultas-n-1/): la carga anticipada generalizada para arreglar el N+1 es una vía común hacia la obtención innecesaria.
- [Base de datos ocupada](../base-de-datos-ocupada/): el contrapeso; empuja a la base de datos el filtrado y la agregación de conjuntos, pero no la presentación ni el procesamiento pesado.
- [Paginación](../paginación/): acota el número de elementos devueltos por solicitud.
- [Respuesta parcial](../respuesta-parcial/): permite que los clientes elijan los campos que reciben.
- [Objeto de transferencia de datos](../objeto-de-transferencia-de-datos/): da a los resultados la forma que necesita un llamador específico en lugar de exponer entidades completas.
- [Carga diferida](../carga-diferida/): pospone los campos caros hasta que se necesitan.
- [Vista materializada](../vista-materializada/): precalcula los resultados agregados para que cada solicitud lea solo la respuesta.

## Referencias y lecturas adicionales

- Microsoft, «Extraneous Fetching antipattern», Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/antipatterns/extraneous-fetching/>
- Microsoft, «Performance antipatterns for cloud applications», Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/antipatterns/>
- Markus Winand, *SQL Performance Explained*, autopublicado, 2012. Cubre la indexación, los escaneos solo de índice y por qué importa seleccionar menos columnas y filas. <https://sql-performance-explained.com/>
- Bill Karwin, *SQL Antipatterns, Volume 1: Avoiding the Pitfalls of Database Programming*, Pragmatic Bookshelf, 2022. Incluye una discusión sobre las columnas implícitas y los problemas de `SELECT *`. <https://pragprog.com/titles/bksap1/sql-antipatterns-volume-1/>
- Martin Fowler, *Patterns of Enterprise Application Architecture*, Addison-Wesley, 2002. Data Transfer Object y Lazy Load. <https://martinfowler.com/eaaCatalog/dataTransferObject.html>
- Especificación de JSON:API, «Sparse Fieldsets». <https://jsonapi.org/format/#fetching-sparse-fieldsets>
- GraphQL Foundation, «Learn GraphQL». <https://graphql.org/learn/>
- Microsoft, «Web API design best practices», Azure Architecture Center, sobre el filtrado, la paginación y las respuestas parciales. <https://learn.microsoft.com/en-us/azure/architecture/best-practices/api-design>
