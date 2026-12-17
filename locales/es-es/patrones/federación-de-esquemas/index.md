---
title: Federación de esquemas
slug: federación-de-esquemas
category: api-design
kind: pattern
summary: Permite que varios equipos sean dueños cada uno de una rebanada de un solo esquema GraphQL, y compone esas rebanadas en un solo grafo que un enrutador les sirve a los clientes como si fuera una sola API.
aliases:
  - Federación de GraphQL
  - Grafo federado
  - Supergrafo
  - Schema Federation
  - GraphQL Federation
  - Federated Graph
  - Supergraph
tags:
  - graphql
  - microservices
  - api-composition
  - team-autonomy
related:
  - composición-de-api
  - pasarela-de-api
  - agregación-en-la-pasarela
  - backends-para-frontends
  - diseño-api-primero
  - contexto-delimitado
  - modelo-de-datos-canónico
  - contratos-dirigidos-por-el-consumidor
---
# Federación de esquemas

## Resumen

La federación de esquemas divide un solo esquema de [GraphQL](https://en.wikipedia.org/wiki/GraphQL) de cara a los clientes en subgrafos, cada uno propiedad del equipo dueño de los datos, que también lo despliega. Un paso de composición fusiona los esquemas de los subgrafos en un solo supergrafo, y un enrutador planifica cada consulta de los clientes entre los subgrafos que pueden responderla. Los clientes ven un grafo coherente; los equipos conservan sus propios servicios, sus ciclos de entrega y sus definiciones de tipos.

## También conocido como

Federación de GraphQL (GraphQL Federation), grafo federado (Federated Graph), supergrafo (Supergraph). «Apollo Federation» es la especificación y la implementación más conocida, y el grupo de trabajo Composite Schemas de la GraphQL Foundation está estandarizando una versión neutral respecto a los proveedores.

## Intención

Darles a los clientes una sola API unificada sobre muchos servicios con dueños independientes, permitiendo a la vez que cada equipo de servicio defina y evolucione la parte del esquema que mejor conoce, incluidos los campos de tipos a los que otros equipos también contribuyen.

## Problema

Imagina una tienda en línea que se mudó a microservicios. El equipo de catálogo es dueño de los productos, el equipo de inventario es dueño de los niveles de inventario y de los almacenes, el equipo de reseñas es dueño de las valoraciones, y el equipo de pedidos es dueño de los carritos y los pedidos. La página de producto de la aplicación móvil necesita todo a la vez: nombre, precio, inventario en el almacén más cercano, valoración media y las tres reseñas más recientes.

La primera respuesta fue un servidor GraphQL delante de todo, propiedad de un equipo de «plataforma». Cada campo de ese servidor está cableado a mano a una llamada REST de un servicio de abajo. En un año se ha convertido en un cuello de botella. El equipo de reseñas quiere añadir un campo `helpfulVotes`; abre un ticket con el equipo de plataforma y espera dos sprints. El equipo de inventario renombra un concepto y los resolvers del gateway devuelven nulos en silencio. El archivo único del esquema tiene 4000 líneas, seis equipos lo editan y sus pull requests acumulan conflictos de fusión como polvo. Nadie puede decir quién es dueño de `Product.shippingEstimate`, porque su resolver llama a tres servicios.

La alternativa obvia, dejar que cada equipo exponga su propio endpoint de GraphQL, empuja el problema a los clientes. La aplicación ahora hace cuatro peticiones, une los resultados por identificador de producto y se rompe cada vez que un equipo cambia un tipo al que hacen referencia los demás.

Lo que quieres es un solo grafo para los clientes y muchos dueños detrás de él, con las fronteras de propiedad visibles en el esquema mismo.

## Contexto y fuerzas

- **Los clientes quieren un solo endpoint y un solo sistema de tipos.** Para la aplicación, un producto es una sola cosa, aunque cuatro servicios guarden partes de él.
- **Los equipos quieren autonomía.** Cada equipo debería añadir campos, entregar y revertir sin pedirle permiso a un equipo central.
- **La propiedad debe ser explícita.** Cuando un campo se comporta mal a las 2:00, la persona de guardia necesita saber qué servicio lo resuelve.
- **Los tipos cruzan las fronteras entre servicios.** Las reseñas hacen referencia a los productos; los pedidos hacen referencia a los productos y a los clientes. Una división ingenua o duplica esos tipos o acopla fuertemente a los servicios.
- **La composición puede fallar.** Dos equipos pueden definir el mismo campo de forma distinta. Quieres descubrir eso en la integración continua, no en producción.
- **Planificar las consultas cuesta algo.** Cada salto entre el enrutador y un subgrafo añade latencia, y un esquema descuidado produce planes conversadores.
- **La madurez operativa varía.** La federación añade un enrutador, un registro de esquemas y verificaciones de composición. Las organizaciones pequeñas quizá no tengan a la gente para operarlos.

## Solución

Trata el esquema como una composición de partes y no como un solo archivo. Cada equipo publica un **subgrafo**: un servicio GraphQL normal cuyo esquema está anotado con directivas de federación. La idea clave es la **entidad**, un tipo al que varios subgrafos pueden aportar campos, identificado por una clave.

En Apollo Federation 2, un subgrafo marca una entidad con `@key(fields: "sku")`. El subgrafo de catálogo define `Product` con su nombre y su precio. El subgrafo de inventario también declara `Product @key(fields: "sku")` y añade `inStock` y `shippingEstimate`. Ningún subgrafo importa el código del otro. Cada subgrafo implementa un **resolver de referencia** que, dada una clave como `{ sku: "SKU-123" }`, devuelve su propia representación de esa entidad.

Los participantes son:

- **Subgrafo**: un servicio GraphQL propiedad de un equipo, que expone sus tipos y sus aportes a las entidades compartidas. Responde la consulta especial `_entities`, que recibe una lista de representaciones de claves y devuelve los objetos que coinciden.
- **Entidad**: un tipo con una clave que los subgrafos usan para referirse a la misma cosa del mundo real y extenderla.
- **Composición**: un paso en tiempo de build que fusiona los esquemas de los subgrafos en un **esquema de supergrafo**, verificando que estén de acuerdo (sin tipos de campo en conflicto, cada clave resoluble, los tipos de valor compartidos idénticos). Los fallos de composición bloquean la entrega, como un error de compilación.
- **Registro de esquemas**: guarda cada esquema de subgrafo publicado y el supergrafo actual, ejecuta la composición y las verificaciones de cambios incompatibles contra el tráfico real de los clientes, y le entrega al enrutador el supergrafo más reciente.
- **Enrutador**: el único endpoint al que llaman los clientes. Analiza una consulta, construye un **plan de consulta** que dice qué subgrafo resuelve qué campos y en qué orden, ejecuta el plan con obtenciones en paralelo y en secuencia, y fusiona los resultados.

La composición es lo que distingue a la federación de simplemente hacer de proxy de las peticiones. Como el enrutador sabe, por el supergrafo, exactamente qué subgrafo es dueño de cada campo, puede planificar las consultas sin ningún código de pegamento escrito a mano. Añadir un campo es un cambio en un solo subgrafo, publicado a través del registro; el enrutador lo toma sin necesitar un despliegue propio.

## Estructura

```mermaid
flowchart LR
    Client[Mobile or web client] -->|one GraphQL query| Router
    Registry[(Schema registry)] -->|supergraph schema| Router
    Router -->|fetch 1: product| Catalog[Catalog subgraph]
    Router -->|fetch 2: _entities by sku| Inventory[Inventory subgraph]
    Router -->|fetch 2: _entities by sku| Reviews[Reviews subgraph]
    Catalog -.->|publish subgraph schema| Registry
    Inventory -.->|publish subgraph schema| Registry
    Reviews -.->|publish subgraph schema| Registry
```

Cada subgrafo publica su esquema en el registro cuando se despliega (flechas punteadas). El registro compone el supergrafo y, si la composición tiene éxito, lo pone a disposición del enrutador. En tiempo de ejecución un cliente envía una sola consulta al enrutador. El enrutador obtiene el producto del subgrafo de catálogo, después, en paralelo, envía las claves de los productos a los subgrafos de inventario y de reseñas a través de su campo `_entities`, y construye una sola respuesta. El cliente nunca se entera de que participaron tres servicios.

## Ejemplo

Dos subgrafos comparten la entidad `Product`. El subgrafo de catálogo es dueño de los datos centrales del producto, incluido el peso. El subgrafo de inventario añade la información de inventario y una estimación de envío, y declara que necesita el peso para calcularla.

```typescript
// catalog-subgraph.ts
import { ApolloServer } from "@apollo/server";
import { startStandaloneServer } from "@apollo/server/standalone";
import { buildSubgraphSchema } from "@apollo/subgraph";
import gql from "graphql-tag";

interface ProductRecord {
  sku: string;
  name: string;
  priceCents: number;
  weightGrams: number;
}

const products = new Map<string, ProductRecord>([
  ["SKU-100", { sku: "SKU-100", name: "Trail Running Shoe", priceCents: 12_900, weightGrams: 640 }],
  ["SKU-200", { sku: "SKU-200", name: "Insulated Bottle", priceCents: 3_400, weightGrams: 410 }],
]);

const typeDefs = gql`
  extend schema
    @link(url: "https://specs.apollo.dev/federation/v2.3", import: ["@key"])

  type Product @key(fields: "sku") {
    sku: ID!
    name: String!
    priceCents: Int!
    weightGrams: Int!
  }

  type Query {
    product(sku: ID!): Product
    featuredProducts: [Product!]!
  }
`;

const resolvers = {
  Query: {
    product: (_: unknown, args: { sku: string }) => products.get(args.sku) ?? null,
    featuredProducts: () => [...products.values()],
  },
  Product: {
    // Called by the router when another subgraph hands us a Product key.
    __resolveReference: (ref: { sku: string }) => products.get(ref.sku) ?? null,
  },
};

const server = new ApolloServer({ schema: buildSubgraphSchema({ typeDefs, resolvers }) });
const { url } = await startStandaloneServer(server, { listen: { port: 4001 } });
console.log(`catalog subgraph ready at ${url}`);
```

El subgrafo de inventario nunca importa código del catálogo. Declara la misma entidad por clave, marca `weightGrams` como `@external` (con dueño en otro sitio) y usa `@requires` para que el enrutador obtenga el peso del catálogo antes de pedirle a inventario la estimación. Un [DataLoader](https://github.com/graphql/dataloader) agrupa las búsquedas, así que una lista de 50 productos se convierte en una sola consulta al almacén, no 50.

```typescript
// inventory-subgraph.ts
import { ApolloServer } from "@apollo/server";
import { startStandaloneServer } from "@apollo/server/standalone";
import { buildSubgraphSchema } from "@apollo/subgraph";
import DataLoader from "dataloader";
import gql from "graphql-tag";

interface StockLevel {
  sku: string;
  available: number;
  warehouse: string;
}

interface InventoryContext {
  stock: DataLoader<string, StockLevel | null>;
}

// Stand-in for a real warehouse database call that accepts many SKUs at once.
async function loadStockLevels(skus: readonly string[]): Promise<(StockLevel | null)[]> {
  const rows: StockLevel[] = [
    { sku: "SKU-100", available: 12, warehouse: "RNO-1" },
    { sku: "SKU-200", available: 0, warehouse: "CMH-2" },
  ];
  return skus.map((sku) => rows.find((row) => row.sku === sku) ?? null);
}

const typeDefs = gql`
  extend schema
    @link(url: "https://specs.apollo.dev/federation/v2.3", import: ["@key", "@external", "@requires"])

  type Product @key(fields: "sku") {
    sku: ID!
    weightGrams: Int! @external
    inStock: Boolean!
    shippingEstimate: ShippingEstimate! @requires(fields: "weightGrams")
  }

  type ShippingEstimate {
    costCents: Int!
    shipsFrom: String
  }
`;

type ProductRef = { sku: string; weightGrams?: number };

const resolvers = {
  Product: {
    __resolveReference: (ref: ProductRef) => ref,
    inStock: async (product: ProductRef, _: unknown, ctx: InventoryContext) =>
      ((await ctx.stock.load(product.sku))?.available ?? 0) > 0,
    shippingEstimate: async (product: ProductRef, _: unknown, ctx: InventoryContext) => {
      if (product.weightGrams === undefined) {
        throw new Error(`weightGrams missing for ${product.sku}; check @requires`);
      }
      const level = await ctx.stock.load(product.sku);
      const costCents = 499 + Math.ceil(product.weightGrams / 500) * 150;
      return { costCents, shipsFrom: level?.warehouse ?? null };
    },
  },
};

const server = new ApolloServer<InventoryContext>({ schema: buildSubgraphSchema({ typeDefs, resolvers }) });
const { url } = await startStandaloneServer(server, {
  listen: { port: 4002 },
  context: async () => ({ stock: new DataLoader(loadStockLevels) }), // one loader per request
});
console.log(`inventory subgraph ready at ${url}`);
```

En la CI, una herramienta como la CLI Rover de Apollo compone los dos esquemas en `supergraph.graphql` y hace fallar el build si no están de acuerdo. En producción normalmente ejecutarías un binario de enrutador dedicado configurado con ese archivo. Para un despliegue pequeño en Node.js, la biblioteca del gateway hace el mismo trabajo:

```typescript
// router.ts
import { readFileSync } from "node:fs";
import { ApolloServer } from "@apollo/server";
import { startStandaloneServer } from "@apollo/server/standalone";
import { ApolloGateway } from "@apollo/gateway";

const gateway = new ApolloGateway({
  supergraphSdl: readFileSync(new URL("./supergraph.graphql", import.meta.url), "utf-8"),
});

const server = new ApolloServer({ gateway });
const { url } = await startStandaloneServer(server, { listen: { port: 4000 } });
console.log(`supergraph router ready at ${url}`);
```

Un cliente ahora hace una sola pregunta:

```graphql
query ProductPage {
  featuredProducts {
    name
    priceCents
    inStock
    shippingEstimate { costCents shipsFrom }
  }
}
```

El plan del enrutador tiene dos pasos. Primero le pide al subgrafo de catálogo `featuredProducts { sku name priceCents weightGrams }`, obteniendo `weightGrams` aunque el cliente no lo pidió, porque `@requires` dice que inventario lo necesita. Después envía una sola petición `_entities` a inventario con representaciones como `{ __typename: "Product", sku: "SKU-100", weightGrams: 640 }`, y fusiona las respuestas por posición. Ninguno de los equipos escribió nada de esa orquestación.

## Cuándo usarlo

- Varios equipos son dueños de distintas partes de los datos detrás de una sola experiencia de cliente, y un equipo central de GraphQL se ha convertido en una cola de espera.
- Tu dominio tiene entidades, como productos, clientes o pedidos, cuyos campos viven de forma natural en servicios distintos.
- Los clientes se benefician de un solo grafo tipado: muchos front ends, integraciones de socios o páginas de producto que cambian rápido.
- Ya usas GraphQL y necesitas escalar su propiedad, no su rendimiento.
- Estás preparado para operar un registro de esquemas y condicionar cada despliegue de subgrafo a las verificaciones de composición y de cambios incompatibles.

## Cuándo no usarlo

- Un solo equipo es dueño de toda la API. Un solo servidor GraphQL (o una API REST simple) es más simple, más rápido y más fácil de depurar.
- Tus clientes son un puñado de servicios internos que se llaman entre sí directamente; la federación optimiza la agregación para los front ends, no las llamadas de servicio a servicio.
- Cada cliente necesita una forma muy distinta y su propio ritmo de entregas. [Backends para frontends](../backends-para-frontends/) le da a cada cliente una API a medida en lugar de un grafo compartido.
- Los servicios detrás del grafo no tienen entidades compartidas. Si nada cruza las fronteras, basta con una [Pasarela de API](../pasarela-de-api/) que enrute rutas hacia APIs separadas.
- No puedes invertir en la gobernanza del esquema. Sin convenciones de nombres, revisión y verificaciones en el registro, un grafo federado deriva en un desorden inconsistente más rápido que un solo esquema.
- Los presupuestos de latencia son ajustados y las consultas encadenan de forma rutinaria varios subgrafos. Cada salto dependiente añade un viaje de ida y vuelta por la red.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Un solo endpoint y un solo sistema de tipos para cada cliente | Añade un enrutador, un registro y herramientas de composición que operar |
| Los equipos entregan cambios de esquema de forma independiente | El diseño de tipos entre equipos todavía necesita coordinación y gobernanza |
| La propiedad de cada campo es explícita en el supergrafo | Los planes de consulta pueden encadenar obtenciones, añadiendo latencia por salto |
| La composición detecta los conflictos en tiempo de build | La depuración abarca varios servicios; el trazado distribuido pasa a ser obligatorio |
| Sin código de orquestación escrito a mano en el gateway | Los resolvers de entidades invitan a búsquedas N+1 a menos que cada subgrafo agrupe |
| Los clientes quedan aislados de cómo se dividen los servicios | La autorización y los límites de tasa deben funcionar de forma consistente entre subgrafos |

La tensión central está entre la autonomía de los equipos y la coherencia del grafo. La federación le da a cada equipo libertad para extender los tipos compartidos, pero un grafo que seis equipos extienden con libertad puede acabar con tres nociones ligeramente distintas de «precio» y con nombres que cambian de un campo a otro. La federación resuelve el problema mecánico de combinar esquemas; no resuelve el problema de diseño de ponerse de acuerdo en qué significa el grafo. Trata el supergrafo como un producto con su propia revisión de diseño, sus guías de nombres y sus dueños, y usa el registro para hacer visibles los cambios incompatibles antes de que salgan. La autonomía es real, pero vive dentro de un contrato compartido.

## Notas de implementación

- **Diseña las entidades alrededor de claves estables.** Usa identificadores que cada servicio dueño ya tenga, como un SKU o un número de pedido. Las claves compuestas funcionan, pero cada subgrafo debe poder resolverlas de forma barata.
- **Agrupa cada resolver de referencia.** El enrutador envía muchas representaciones en una sola llamada `_entities`. Resuélvelas con una sola consulta al almacén de datos, como hace el DataLoader del ejemplo.
- **Usa `@requires` poco.** Cada uso crea una dependencia entre subgrafos y un paso secuencial en el plan. Si un campo calculado necesita muchos datos de otro equipo, quizá el campo pertenezca al subgrafo de ese equipo.
- **Verifica contra el tráfico real.** Un buen registro compara un esquema de subgrafo propuesto con las operaciones ejecutadas recientemente, así que quitar un campo que nadie consulta pasa y quitar uno que usa la aplicación de iOS falla. Este es el equivalente en GraphQL de los [Contratos dirigidos por el consumidor](../contratos-dirigidos-por-el-consumidor/).
- **Evoluciona sin versiones.** Las APIs de GraphQL por lo general evitan el [Versionado de API](../versionado-de-api/) a nivel de URL. Añade campos, marca los antiguos con `@deprecated`, observa cómo baja el uso y después quítalos. El `@override` de Federation 2 te permite mover un campo de un subgrafo a otro sin un cambio visible para los clientes.
- **Esconde los detalles internos.** Usa `@inaccessible` para los campos que los subgrafos necesitan para planificar pero que los clientes no deberían ver.
- **Propaga los encabezados y las trazas.** Reenvía el contexto de autenticación y los identificadores de traza del enrutador a cada subgrafo, y revisa los planes de consulta cuando la latencia se dispara.
- **Conoce la variante más antigua.** La unión de esquemas (schema stitching) fusiona esquemas remotos en un gateway que es dueño del código de pegamento. Funciona, pero el equipo del gateway se convierte en el cuello de botella que la federación buscaba eliminar.

## Usos conocidos

- Apollo Federation, con Apollo GraphOS como registro y Apollo Router como el enrutador escrito en Rust, es la implementación de referencia y el origen de las directivas que se usan aquí.
- Netflix mudó sus APIs de estudio y de consumidores a una arquitectura de GraphQL federada y ha descrito públicamente la migración en su blog de tecnología.
- Hay alternativas de código abierto que implementan la especificación de subgrafos de Apollo Federation, incluidas Hive Gateway de The Guild y WunderGraph Cosmo.
- Existen bibliotecas de subgrafos para la mayoría de las pilas de servidor, incluidas Netflix DGS para Java y Kotlin, Hot Chocolate para .NET y Strawberry para Python.

## Patrones relacionados

- [Composición de API](../composición-de-api/): la versión escrita a mano, donde un servicio compositor llama a varios servicios y une los resultados; la federación deriva la composición de los esquemas en lugar del código.
- [Pasarela de API](../pasarela-de-api/): un solo punto de entrada que enruta, autentica y limita; un enrutador de federación es un gateway especializado que además planifica las consultas.
- [Agregación en la pasarela](../agregación-en-la-pasarela/): combina varias llamadas a backends en una sola en el gateway, por lo general por endpoint y no por campo.
- [Backends para frontends](../backends-para-frontends/): una API a medida por tipo de cliente; a menudo encaja mejor cuando los clientes difieren más de lo que comparten.
- [Diseño API primero](../diseño-api-primero/): la federación funciona mejor cuando los esquemas de los subgrafos se diseñan y se revisan antes de escribir los resolvers.
- [Contexto delimitado](../contexto-delimitado/): las fronteras de los subgrafos deberían seguir a los contextos delimitados, para que cada equipo aporte los campos de los que es dueño su contexto.
- [Modelo de datos canónico](../modelo-de-datos-canónico/): un solo modelo para toda la empresa con un dueño central; la federación comparte la identidad de las entidades pero deja que cada contexto sea dueño de sus propios campos.
- [Contratos dirigidos por el consumidor](../contratos-dirigidos-por-el-consumidor/): las verificaciones del registro contra las operaciones de los clientes cumplen el mismo papel para un grafo federado.

## Referencias y lecturas adicionales

- Apollo Graph Inc., «Introduction to Apollo Federation», documentación de Apollo. <https://www.apollographql.com/docs/graphos/schema-design/federated-schemas/federation>
- Apollo Graph Inc., «Apollo Federation subgraph specification», documentación de Apollo. <https://www.apollographql.com/docs/graphos/schema-design/federated-schemas/reference/subgraph-spec>
- GraphQL Foundation, *GraphQL Specification*, edición de octubre de 2021. <https://spec.graphql.org/October2021/>
- GraphQL Foundation, grupo de trabajo Composite Schemas, repositorio de la especificación en GitHub. <https://github.com/graphql/composite-schemas-spec>
- Apollo Graph Inc., *Principled GraphQL*. <https://principledgraphql.com/>
- Marc-André Giroux, *Production Ready GraphQL*, autopublicado, 2020.
- Netflix Technology Blog, «How Netflix Scales its API with GraphQL Federation (Part 1)», 2020.
- Chris Richardson, «Pattern: API Composition», microservices.io. <https://microservices.io/patterns/data/api-composition.html>
- Sam Newman, *Building Microservices*, 2.ª edición, O'Reilly Media, 2021.
- Wikipedia, «GraphQL». <https://en.wikipedia.org/wiki/GraphQL>
