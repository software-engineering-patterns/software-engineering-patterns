---
title: Diseño de tabla única
slug: diseño-de-tabla-única
category: data
kind: pattern
summary: Guarda varios tipos de entidad en una sola tabla NoSQL, con claves genéricas y sobrecargadas con la forma necesaria para que cada patrón de acceso sea una sola consulta.
aliases:
  - Modelado de tabla única
  - Tabla sobrecargada
  - Single-Table Design
  - Single-Table Modeling
  - Overloaded Table
tags:
  - nosql
  - dynamodb
  - key-value-store
  - schema-design
related:
  - desnormalización
  - herencia-de-tabla-única
  - lista-de-adyacencia
  - tabla-de-índices
  - particiones-por-rango-de-claves
  - vista-materializada
  - persistencia-políglota
  - base-de-datos-por-servicio
---
# Diseño de tabla única

## Resumen

El diseño de tabla única pone cada tipo de entidad de un servicio (clientes, pedidos, líneas de pedido) en una sola tabla de columnas anchas o de clave-valor, y les da a las filas atributos de clave genéricos como `PK` y `SK` cuyos valores codifican el tipo de entidad y sus relaciones. Los elementos que se leen juntos comparten una clave de partición, así que una sola consulta devuelve un cliente y sus pedidos más recientes, ya «unidos». Diseñas las claves a partir de los patrones de acceso, no de las entidades, que es lo contrario del modelado relacional.

## También conocido como

Modelado de tabla única (single-table modeling), tabla sobrecargada (overloaded table), claves sobrecargadas. No lo confundas con la [Herencia de tabla única](../herencia-de-tabla-única/), el patrón de mapeo objeto-relacional que guarda una jerarquía de clases en una tabla relacional. Los nombres se parecen; los problemas no tienen relación.

## Intención

Atender cada camino de lectura conocido de un servicio con una sola solicitud a un almacén particionado horizontalmente que no tiene uniones, colocando juntos los elementos relacionados bajo claves de partición compartidas y codificando el orden en claves de ordenación compuestas.

## Problema

Estás moviendo el servicio de pedidos de una tienda en línea de PostgreSQL a Amazon DynamoDB, una base de datos [NoSQL](https://en.wikipedia.org/wiki/NoSQL) que escala aplicando un hash a la clave de partición de cada elemento para repartirlo entre nodos de almacenamiento. El esquema relacional tenía tres tablas (customers, orders, order_items) y la página del cliente ejecutaba una consulta con dos uniones.

La primera migración refleja ese esquema: tres tablas de DynamoDB. Ahora la página del cliente necesita un `GetItem` sobre Customers, un `Query` sobre Orders por cliente y luego un `BatchGetItem` sobre OrderItems para cada pedido mostrado. Son tres viajes de ida y vuelta secuenciales, cada uno cobrado por separado, cada uno con su propia cola de latencia. La latencia p99 de la página se duplica. Peor aún, no hay forma sin transacciones de mantener consistentes las tres tablas, y «el pedido sin sus artículos» se convierte en un estado que la persona usuaria de verdad puede ver.

DynamoDB no tiene operador de unión por diseño: las uniones no escalan de forma predecible entre particiones, y la latencia predecible a cualquier escala es toda la promesa del producto. Si quieres un solo viaje de ida y vuelta, los datos tienen que guardarse de la forma en que se leen.

## Contexto y fuerzas

- **Sin uniones, por diseño.** El almacén ofrece búsquedas por clave, consultas por rango dentro de una partición e índices secundarios. Todo lo demás es un recorrido completo.
- **Los viajes de ida y vuelta cuestan latencia y dinero.** Cada solicitud tiene sobrecarga de red y se cobra por unidad de capacidad de lectura o escritura.
- **Los patrones de acceso son conocidos en su mayoría.** Un servicio transaccional suele tener una lista corta y estable de consultas: obtener al cliente, listar los pedidos de un cliente del más reciente al más antiguo, obtener un pedido con sus artículos, encontrar pedidos por estado.
- **Las particiones tienen límites de rendimiento.** Las claves deben repartir la carga; una clave en la que todos escriben se convierte en una partición caliente.
- **Las colecciones de elementos son la unidad de localidad.** Los elementos que comparten una clave de partición se guardan juntos, ordenados por la clave de ordenación, y pueden leerse en un solo `Query`.
- **La flexibilidad sale cara después.** Un patrón de acceso nuevo que las claves no admiten puede requerir un relleno de datos o un índice nuevo.

## Solución

Empieza por listar cada patrón de acceso, con sus entradas y el tamaño esperado de su resultado. Luego diseña una tabla cuyas claves respondan a todos.

- **Nombres de clave genéricos.** Las claves de la tabla se llaman `PK` y `SK` (y `GSI1PK`, `GSI1SK` para el primer índice secundario global), porque cada tipo de entidad pone cosas distintas en ellas.
- **Valores de clave con prefijo.** Los valores llevan el tipo de entidad: `CUSTOMER#c-42`, `ORDER#o-981`. Esto evita que los distintos tipos choquen y hace que los elementos se describan solos.
- **Colecciones de elementos para uno a muchos.** Un cliente y sus pedidos comparten `PK = CUSTOMER#c-42`. Un `Query` sobre esa clave devuelve ambos en una sola solicitud.
- **Claves de ordenación para ordenar y filtrar.** Los pedidos usan `SK = #ORDER#2026-12-01T10:15:00Z#o-981`, así que la colección queda ordenada por tiempo y una condición `begins_with` o de rango selecciona una ventana.
- **Índices secundarios invertidos o sobrecargados.** Un índice secundario global (GSI) vuelve a particionar los mismos elementos por atributos distintos, dando un segundo camino de acceso, por ejemplo, «el pedido con sus artículos por id de pedido».
- **Atributos duplicados.** Donde una lectura necesita un valor de una entidad relacionada, cópialo, como en cualquier [Desnormalización](../desnormalización/) deliberada.
- **Transacciones en los bordes.** Las escrituras de varios elementos que deben tener éxito juntas, como un pedido y sus líneas, usan la API de escritura transaccional del almacén.

Los participantes son la **tabla** con sus claves genéricas, los **mapeadores de entidades** que traducen los objetos de dominio a elementos y de vuelta, las **funciones de patrón de acceso** (una por cada consulta conocida) y los **índices secundarios** que atienden los patrones que la clave primaria no puede.

## Estructura

```mermaid
flowchart LR
    subgraph P1["Partition CUSTOMER#c-42"]
        C["SK CUSTOMER#c-42<br/>Customer profile"]
        O1["SK #ORDER#2026-12-01...#o-981<br/>Order"]
        O2["SK #ORDER#2026-11-14...#o-950<br/>Order"]
    end
    subgraph P2["Partition ORDER#o-981"]
        I1["SK ITEM#SKU-1<br/>Order line"]
        I2["SK ITEM#SKU-7<br/>Order line"]
    end
    O1 -. "GSI1PK ORDER#o-981" .-> P2
```

La partición del cliente guarda el perfil y sus pedidos. Como `#` se ordena antes que las letras, una consulta descendente devuelve primero el perfil y luego los pedidos del más reciente al más antiguo, así que «la página del cliente» es un solo `Query` con un límite. Las líneas de pedido viven en su propia partición con clave por id de pedido. El elemento del pedido también lleva `GSI1PK = ORDER#o-981`, igual que sus líneas, así que una consulta sobre el GSI devuelve un pedido junto con todas sus líneas.

## Ejemplo

Este repositorio usa el document client del AWS SDK para JavaScript v3. Cada patrón de acceso es un método, y cada método es una solicitud.

```typescript
import { DynamoDBClient } from "@aws-sdk/client-dynamodb";
import {
  DynamoDBDocumentClient,
  QueryCommand,
  TransactWriteCommand,
} from "@aws-sdk/lib-dynamodb";

export interface Customer { customerId: string; name: string; email: string }
export interface OrderLine { sku: string; quantity: number; unitPriceCents: number }
export interface Order {
  orderId: string;
  customerId: string;
  createdAt: string; // ISO 8601, sorts chronologically as a string
  status: "placed" | "shipped" | "delivered";
  totalCents: number;
}

const TABLE = process.env.ORDERS_TABLE ?? "orders";

const keys = {
  customer: (id: string) => ({ PK: `CUSTOMER#${id}`, SK: `CUSTOMER#${id}` }),
  email: (email: string) => ({ PK: `EMAIL#${email.toLowerCase()}`, SK: "EMAIL" }),
  order: (o: Pick<Order, "customerId" | "createdAt" | "orderId">) => ({
    PK: `CUSTOMER#${o.customerId}`,
    SK: `#ORDER#${o.createdAt}#${o.orderId}`,
    GSI1PK: `ORDER#${o.orderId}`,
    GSI1SK: `ORDER#${o.orderId}`,
  }),
  line: (orderId: string, sku: string) => ({
    PK: `ORDER#${orderId}`,
    SK: `ITEM#${sku}`,
    GSI1PK: `ORDER#${orderId}`,
    GSI1SK: `ITEM#${sku}`,
  }),
};

export class OrderStore {
  private readonly db: DynamoDBDocumentClient;

  constructor(client = new DynamoDBClient({})) {
    this.db = DynamoDBDocumentClient.from(client);
  }

  // Access pattern 1: register a customer with a unique email.
  async createCustomer(c: Customer): Promise<void> {
    await this.db.send(new TransactWriteCommand({
      TransactItems: [
        { Put: { TableName: TABLE, Item: { ...keys.customer(c.customerId), Type: "Customer", ...c },
                 ConditionExpression: "attribute_not_exists(PK)" } },
        { Put: { TableName: TABLE, Item: { ...keys.email(c.email), Type: "EmailClaim", customerId: c.customerId },
                 ConditionExpression: "attribute_not_exists(PK)" } },
      ],
    }));
  }

  // Access pattern 2: place an order and its lines atomically.
  async placeOrder(order: Order, lines: OrderLine[]): Promise<void> {
    if (lines.length > 98) throw new Error("Order too large for a single transaction");
    await this.db.send(new TransactWriteCommand({
      TransactItems: [
        { ConditionCheck: { TableName: TABLE, Key: keys.customer(order.customerId),
                            ConditionExpression: "attribute_exists(PK)" } },
        { Put: { TableName: TABLE, Item: { ...keys.order(order), Type: "Order", ...order } } },
        ...lines.map((l) => ({
          Put: { TableName: TABLE, Item: { ...keys.line(order.orderId, l.sku), Type: "OrderLine", ...l } },
        })),
      ],
    }));
  }

  // Access pattern 3: customer page, profile plus the latest orders, one request.
  async customerWithRecentOrders(customerId: string, limit = 10): Promise<{ customer?: Customer; orders: Order[] }> {
    const { Items = [] } = await this.db.send(new QueryCommand({
      TableName: TABLE,
      KeyConditionExpression: "PK = :pk",
      ExpressionAttributeValues: { ":pk": `CUSTOMER#${customerId}` },
      ScanIndexForward: false, // CUSTOMER# sorts after #ORDER#, so the profile comes first
      Limit: limit + 1,
    }));
    const customer = Items.find((i) => i.Type === "Customer") as Customer | undefined;
    const orders = Items.filter((i) => i.Type === "Order") as Order[];
    return { customer, orders };
  }

  // Access pattern 4: an order with all its lines, via the inverted index.
  async orderWithLines(orderId: string): Promise<{ order?: Order; lines: OrderLine[] }> {
    const { Items = [] } = await this.db.send(new QueryCommand({
      TableName: TABLE,
      IndexName: "GSI1",
      KeyConditionExpression: "GSI1PK = :pk",
      ExpressionAttributeValues: { ":pk": `ORDER#${orderId}` },
    }));
    return {
      order: Items.find((i) => i.Type === "Order") as Order | undefined,
      lines: Items.filter((i) => i.Type === "OrderLine") as OrderLine[],
    };
  }
}
```

Y en uso, desde un gestor de pago y una página del cliente:

```typescript
const store = new OrderStore();

await store.createCustomer({ customerId: "c-42", name: "Ada Park", email: "ada@example.com" });

await store.placeOrder(
  { orderId: "o-981", customerId: "c-42", createdAt: new Date().toISOString(), status: "placed", totalCents: 5_998 },
  [{ sku: "SKU-1", quantity: 2, unitPriceCents: 2_999 }],
);

const page = await store.customerWithRecentOrders("c-42");
console.log(page.customer?.name, page.orders.map((o) => o.orderId));

const detail = await store.orderWithLines("o-981");
console.log(detail.order?.status, detail.lines.length);
```

Fíjate en que es el atributo `Type`, no la disposición de las claves, lo que le dice al mapeador qué es cada elemento, así que quien lee nunca tiene que analizar las claves. El elemento que reclama el correo es un truco común para hacer cumplir la unicidad en un atributo que no es clave. La protección de tamaño existe porque las transacciones de DynamoDB tienen un límite de cuántos elementos pueden tocar (100 en el momento de escribir esto); los pedidos más grandes necesitarían una estrategia de escritura distinta.

## Cuándo usarlo

- Elegiste un almacén particionado de clave-valor o de columnas anchas (DynamoDB, almacenes al estilo Cassandra, Azure Cosmos DB con un contenedor compartido) por su latencia predecible a escala.
- Los patrones de acceso del servicio son conocidos, pocos y estables, como en la mayoría de los microservicios transaccionales.
- Las páginas o las llamadas a la API necesitan varios tipos de entidad relacionados a la vez y la latencia importa.
- Quieres transacciones entre varias entidades, que en algunos almacenes solo están disponibles dentro de una tabla.
- La simplicidad operativa importa: una tabla significa un solo conjunto de ajustes de capacidad, copias de seguridad, alarmas y flujos.

## Cuándo no usarlo

- Los patrones de acceso todavía se están descubriendo, como en un producto temprano o una carga de trabajo analítica. Una base de datos relacional o un almacén con consultas ad hoc te ahorrará rellenos de datos dolorosos.
- Quienes analizan necesitan explorar los datos. Las claves sobrecargadas y los tipos de elemento mezclados son hostiles para las herramientas de SQL sobre exportaciones; alimenta un almacén de datos mediante [Captura de datos de cambios](../captura-de-datos-de-cambios/) en su lugar.
- Los distintos tipos de entidad tienen necesidades de rendimiento, retención o copia de seguridad muy diferentes. Las tablas separadas te permiten ajustar cada una.
- Tu equipo es nuevo en el almacén. Varias tablas simples con unos cuantos viajes de ida y vuelta extra son más fáciles de aprender, y a muchos equipos les resultan adecuadas, sobre todo con resolvers de GraphQL que de todos modos consultan por tipo.
- De verdad necesitas uniones y agregaciones sobre dimensiones arbitrarias. Usa la herramienta correcta, según la [Persistencia políglota](../persistencia-políglota/).

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Cada patrón de acceso es una sola solicitud, con latencia predecible | El esquema es opaco: los valores de las claves codifican un significado que vive en el código |
| Sin uniones del lado de la aplicación; menos viajes de ida y vuelta y menor coste | Los patrones de acceso nuevos pueden necesitar índices nuevos o un relleno completo de datos |
| Los elementos relacionados pueden escribirse en una sola transacción | Requiere un análisis previo y disciplinado de los patrones de acceso |
| Una sola tabla que aprovisionar, monitorizar, respaldar y transmitir | Los tipos de elemento mezclados complican las exportaciones, la analítica y la depuración ad hoc |
| Escala horizontalmente sin sorpresas del planificador de consultas | Las malas elecciones de clave crean particiones calientes que ningún ajuste de capacidad arregla |

La tensión central está entre un rendimiento ajustado a las consultas de hoy y la flexibilidad para las de mañana. Un esquema relacional modela el dominio y deja que el planificador de consultas se adapte a preguntas nuevas; un diseño de tabla única modela las preguntas y abarata las respuestas, pero cada pregunta nueva es un cambio de diseño. El enfoque rinde frutos cuando la lista de preguntas es corta y estable, y se convierte en un impuesto cuando no lo es. Alex DeBrie, quien hizo mucho por popularizar el enfoque, dice explícitamente que varias tablas siguen siendo una opción razonable para muchos equipos.

## Notas de implementación

- **Escribe primero la tabla de patrones de acceso.** Para cada patrón, lista la entidad, las entradas, la condición de clave, el índice y cualquier filtro. Revísala antes de escribir código.
- **Mantén las claves genéricas y los datos explícitos.** Guarda también `customerId`, `createdAt` y `Type` como atributos ordinarios, para poder reconstruir las claves durante una migración.
- **Usa valores ordenables en las claves de ordenación.** Las marcas de tiempo ISO 8601 y los [ULID](https://github.com/ulid/spec) se ordenan lexicográficamente en orden temporal; los enteros simples no, a menos que se rellenen.
- **Cuidado con las particiones calientes.** Una clave de partición como `STATUS#placed` concentra cada pedido nuevo en una sola clave. Divídela en fragmentos (`STATUS#placed#3`) o elige otro diseño de índice; consulta [Particiones por rango de claves](../particiones-por-rango-de-claves/) para las ventajas y desventajas de fondo.
- **Los índices dispersos son una característica.** Solo los elementos que tienen los atributos de clave del GSI aparecen en el índice, así que asignar `GSI2PK` solo a los pedidos abiertos da un índice barato de «pedidos abiertos».
- **Planifica las migraciones como rellenos de datos.** Añadir un patrón suele significar escribir un script que recorre la tabla y añade atributos de clave nuevos, y luego cambiar las lecturas, al estilo de [Expandir y contraer](../expandir-y-contraer/).
- **Prueba contra el motor real.** DynamoDB Local o un emulador en contenedor detectan errores en las condiciones de clave y en los límites que los mocks ocultan.
- **Las listas de adyacencia encajan de forma natural.** Las relaciones de muchos a muchos se modelan como elementos de arista en ambas direcciones, un pariente NoSQL de la [Lista de adyacencia](../lista-de-adyacencia/) relacional.

## Usos conocidos

- La guía para desarrolladores de Amazon DynamoDB documenta índices secundarios globales sobrecargados y diseños de lista de adyacencia construidos con este enfoque.
- *The DynamoDB Book* de Alex DeBrie está construido alrededor del diseño de tabla única y recorre varios modelos de datos completos.
- Las charlas de Rick Houlihan en AWS re:Invent sobre patrones de diseño avanzados de DynamoDB presentaron el modelado de tabla única a un público amplio.
- Bibliotecas como ElectroDB y DynamoDB Toolbox existen en gran parte para gestionar el mapeo de entidades y las claves compuestas en los diseños de tabla única.

## Patrones relacionados

- [Desnormalización](../desnormalización/): el movimiento general de guardar los datos de la forma en que se leen; el diseño de tabla única lo aplica a la disposición de las claves.
- [Herencia de tabla única](../herencia-de-tabla-única/): un patrón ORM de nombre parecido pero sin relación, para jerarquías de clases en tablas relacionales.
- [Tabla de índices](../tabla-de-índices/): el índice secundario hecho a mano que los GSI automatizan.
- [Particiones por rango de claves](../particiones-por-rango-de-claves/): cómo los almacenes dividen los datos por clave, lo que rige el riesgo de particiones calientes.
- [Vista materializada](../vista-materializada/): una forma alternativa de precalcular datos con la forma de las lecturas, a menudo alimentada por flujos desde la tabla.
- [Lista de adyacencia](../lista-de-adyacencia/): el ancestro relacional del modelado de grafos con listas de adyacencia en DynamoDB.
- [Persistencia políglota](../persistencia-políglota/): combina un almacén operativo de tabla única con un almacén de datos o un motor de búsqueda para consultas flexibles.
- [Base de datos por servicio](../base-de-datos-por-servicio/): una tabla por servicio es una forma común de trazar esa frontera.

## Referencias y lecturas adicionales

- Alex DeBrie, *The DynamoDB Book*, publicación independiente, 2020. <https://www.dynamodbbook.com/>
- Alex DeBrie, «The What, Why, and When of Single-Table Design with DynamoDB». <https://www.alexdebrie.com/posts/dynamodb-single-table/>
- Amazon Web Services, «Best practices for designing and architecting with DynamoDB», Amazon DynamoDB Developer Guide. <https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/best-practices.html>
- Amazon Web Services, «Best practices for managing many-to-many relationships in DynamoDB tables» (patrón de diseño de lista de adyacencia), Amazon DynamoDB Developer Guide. <https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/bp-adjacency-graphs.html>
- Rick Houlihan, «Amazon DynamoDB Deep Dive: Advanced Design Patterns for DynamoDB» (DAT401), AWS re:Invent 2018.
- Mostafa Elhemali et al., «Amazon DynamoDB: A Scalable, Predictably Performant, and Fully Managed NoSQL Database Service», USENIX Annual Technical Conference, 2022. <https://www.usenix.org/conference/atc22/presentation/elhemali>
- Martin Kleppmann, *Designing Data-Intensive Applications*, O'Reilly, 2017, capítulos 2 y 6 sobre los modelos de datos y el particionado.
- Wikipedia, «Amazon DynamoDB». <https://en.wikipedia.org/wiki/Amazon_DynamoDB>
