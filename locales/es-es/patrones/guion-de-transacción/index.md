---
title: Guion de transacción
slug: guion-de-transacción
category: enterprise-application
kind: pattern
summary: Organiza la lógica de negocio como un procedimiento por cada solicitud de la persona usuaria, donde cada procedimiento lee datos, aplica las reglas y escribe los resultados dentro de una sola transacción.
aliases:
  - Script
  - Lógica de negocio procedimental
  - Transaction Script
  - Procedural business logic
tags:
  - poeaa
  - domain-logic
  - procedural
  - persistence
related:
  - modelo-de-dominio
  - módulo-de-tabla
  - capa-de-servicio
  - pasarela-de-datos-de-tabla
  - pasarela-de-datos-de-fila
  - modelo-de-dominio-anémico
  - código-duplicado
  - unidad-de-trabajo
---
# Guion de transacción

## Resumen

Un guion de transacción es un solo procedimiento que maneja una solicitud de principio a fin: valida la entrada, lee de la base de datos lo que necesita, aplica las reglas de negocio y escribe el resultado, normalmente dentro de una sola [transacción de base de datos](https://en.wikipedia.org/wiki/Database_transaction). La aplicación es una colección de esos guiones, uno por cada acción que la persona usuaria puede realizar. Es la forma más simple de organizar la lógica de dominio y, para una cantidad sorprendente de sistemas, también es la correcta.

## También conocido como

Script, o simplemente lógica de negocio procedimental. Martin Fowler lo nombró en *Patterns of Enterprise Application Architecture* (PoEAA) como la primera de tres formas de organizar la lógica de dominio, junto con [Modelo de dominio](../modelo-de-dominio/) y [Módulo de tabla](../módulo-de-tabla/).

## Intención

Mantener cada operación de negocio en un solo lugar legible, escrita como una secuencia directa de pasos, para que cualquiera pueda seguir lo que pasa cuando una persona usuaria hace clic en «Hacer pedido» sin perseguir el comportamiento por una red de objetos que colaboran.

## Problema

Estás construyendo el back office de una pequeña tienda en línea. El negocio necesita un puñado de operaciones: hacer un pedido, cancelar un pedido, emitir un reembolso, ajustar el inventario después de una entrega y ejecutar un informe nocturno. Cada operación consiste en unas cuantas validaciones, unas cuantas consultas, uno o dos cálculos y unas cuantas inserciones o actualizaciones.

Podrías diseñar un modelo de objetos rico con las clases `Order`, `OrderLine`, `Product`, `StockLevel` y `Customer`, mapearlas a tablas con un mapeador objeto-relacional y repartir las reglas entre los métodos de esas clases. Pero las reglas son delgadas. Hacer un pedido significa «verificar el inventario, aplicar el código de descuento si es válido, insertar el pedido y sus líneas, descontar el inventario». Hay poco comportamiento compartido que poner en objetos, y la capa de mapeo costaría más construirla y aprenderla que la lógica que sostiene.

Lo que necesitas es una forma de escribir cada operación para que sea evidentemente correcta, se ejecute de forma atómica y la siguiente persona que desarrolle pueda leerla de arriba abajo.

## Contexto y fuerzas

- **La lógica es sobre todo secuenciación.** Cada operación es una receta de pasos, con pocas reglas que interactúan entre sí.
- **La atomicidad importa.** El inventario y los pedidos deben cambiar juntos o no cambiar, así que cada operación corresponde de forma natural a una transacción.
- **Al principio, la legibilidad gana a la abstracción.** Un procedimiento que puedes leer en una pantalla es más fácil de revisar y depurar que un comportamiento repartido en diez clases.
- **La duplicación se cuela.** Varias operaciones necesitan la misma regla (¿es válido este código de descuento?), y el camino más barato es copiarla.
- **La complejidad tiende a crecer.** El conjunto simple de reglas de hoy se convierte en la maraña de casos especiales del próximo año, y los procedimientos no escalan con gracia ante ese crecimiento.
- **Familiaridad del equipo.** El código procedimental contra SQL es algo con lo que casi cualquier persona desarrolladora puede trabajar desde el primer día.

## Solución

Escribe un procedimiento (una función, o un método en una clase sin estado) por cada transacción de negocio. El procedimiento recibe la entrada de la solicitud, abre una transacción, realiza cada paso en orden y confirma. Los pasos compartidos se vuelven funciones auxiliares ordinarias. El acceso a datos se escribe directamente como SQL o se delega a una pasarela delgada, como una [Pasarela de datos de tabla](../pasarela-de-datos-de-tabla/) o una [Pasarela de datos de fila](../pasarela-de-datos-de-fila/).

Los participantes son:

- **Guion de transacción**: el procedimiento de una operación, como `placeOrder` o `cancelOrder`. Los guiones pueden vivir como funciones separadas, o agruparse por área temática en una clase con varios métodos.
- **Auxiliares**: funciones pequeñas para las reglas que necesita más de un guion, como calcular un descuento.
- **Acceso a datos**: SQL o una pasarela que devuelve registros simples. El guion no es dueño de los datos; lee filas, decide y escribe filas.
- **Quien llama**: un controlador, un manejador de mensajes o una herramienta de línea de comandos que convierte la entrada externa en una llamada a un guion.

Fowler describe dos formas de empaquetar los guiones: una clase por guion (más cercana al patrón [Comando](../comando/), conveniente cuando los guiones necesitan encolarse o registrarse) o varios guiones como métodos de una clase agrupada por tema. Ambas están bien. Lo que importa es que la unidad de organización sea la operación, no el concepto.

## Estructura

```mermaid
flowchart LR
    C[Controller or handler] --> S1[placeOrder script]
    C --> S2[cancelOrder script]
    C --> S3[recordDelivery script]
    S1 --> H[discount helper]
    S2 --> H
    S1 --> G[(Gateways or SQL)]
    S2 --> G
    S3 --> G
    G --> DB[(Database)]
```

Cada acción del controlador llama exactamente a un guion. El guion es dueño de la frontera de la transacción y llama a auxiliares para las reglas compartidas y a pasarelas (o SQL directo) para los datos. Nada persiste entre llamadas: la base de datos es el único estado. Cuando lees la caja de `placeOrder`, estás leyendo la historia completa de cómo se hace un pedido.

## Ejemplo

Los guiones de abajo usan una interfaz mínima de cliente de base de datos para que el ejemplo no dependa de ningún framework. En la práctica sería `pg`, `mysql2`, Knex o Kysely.

```typescript
// Minimal database client, as provided by any SQL driver wrapper.
interface Tx {
  query<T>(sql: string, params?: unknown[]): Promise<T[]>;
  execute(sql: string, params?: unknown[]): Promise<{ rowCount: number }>;
}
interface Database {
  transaction<T>(work: (tx: Tx) => Promise<T>): Promise<T>;
}

export class BusinessRuleError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "BusinessRuleError";
  }
}

export interface PlaceOrderInput {
  customerId: string;
  lines: { sku: string; quantity: number }[];
  discountCode?: string;
}

interface ProductRow { sku: string; price_cents: number; stock: number }
interface DiscountRow { code: string; percent_off: number; expires_at: Date; min_subtotal_cents: number }

// Shared helper: used by placeOrder and by the quote endpoint.
async function discountFor(tx: Tx, code: string | undefined, subtotalCents: number): Promise<number> {
  if (!code) return 0;
  const [discount] = await tx.query<DiscountRow>(
    "SELECT code, percent_off, expires_at, min_subtotal_cents FROM discount_codes WHERE code = $1",
    [code],
  );
  if (!discount || discount.expires_at < new Date()) throw new BusinessRuleError("Discount code is not valid");
  if (subtotalCents < discount.min_subtotal_cents) throw new BusinessRuleError("Order is below the discount minimum");
  return Math.round((subtotalCents * discount.percent_off) / 100);
}

export async function placeOrder(db: Database, input: PlaceOrderInput): Promise<{ orderId: string; totalCents: number }> {
  if (input.lines.length === 0) throw new BusinessRuleError("An order needs at least one line");

  return db.transaction(async (tx) => {
    // 1. Load and lock the products so concurrent orders cannot oversell.
    const skus = input.lines.map((l) => l.sku);
    const products = await tx.query<ProductRow>(
      "SELECT sku, price_cents, stock FROM products WHERE sku = ANY($1) FOR UPDATE",
      [skus],
    );
    const bySku = new Map(products.map((p) => [p.sku, p]));

    // 2. Check stock and price each line.
    let subtotalCents = 0;
    for (const line of input.lines) {
      const product = bySku.get(line.sku);
      if (!product) throw new BusinessRuleError(`Unknown product ${line.sku}`);
      if (line.quantity <= 0) throw new BusinessRuleError(`Invalid quantity for ${line.sku}`);
      if (product.stock < line.quantity) throw new BusinessRuleError(`Only ${product.stock} of ${line.sku} left`);
      subtotalCents += product.price_cents * line.quantity;
    }

    // 3. Apply discount and compute the total.
    const discountCents = await discountFor(tx, input.discountCode, subtotalCents);
    const totalCents = subtotalCents - discountCents;

    // 4. Write the order, its lines, and the stock changes.
    const orderId = crypto.randomUUID();
    await tx.execute(
      "INSERT INTO orders (id, customer_id, subtotal_cents, discount_cents, total_cents, status) VALUES ($1, $2, $3, $4, $5, 'placed')",
      [orderId, input.customerId, subtotalCents, discountCents, totalCents],
    );
    for (const line of input.lines) {
      const product = bySku.get(line.sku)!;
      await tx.execute(
        "INSERT INTO order_lines (order_id, sku, quantity, unit_price_cents) VALUES ($1, $2, $3, $4)",
        [orderId, line.sku, line.quantity, product.price_cents],
      );
      await tx.execute("UPDATE products SET stock = stock - $1 WHERE sku = $2", [line.quantity, line.sku]);
    }

    return { orderId, totalCents };
  });
}

export async function cancelOrder(db: Database, orderId: string): Promise<void> {
  await db.transaction(async (tx) => {
    const [order] = await tx.query<{ status: string }>("SELECT status FROM orders WHERE id = $1 FOR UPDATE", [orderId]);
    if (!order) throw new BusinessRuleError("Order not found");
    if (order.status !== "placed") throw new BusinessRuleError(`Cannot cancel an order that is ${order.status}`);

    const lines = await tx.query<{ sku: string; quantity: number }>(
      "SELECT sku, quantity FROM order_lines WHERE order_id = $1",
      [orderId],
    );
    for (const line of lines) {
      await tx.execute("UPDATE products SET stock = stock + $1 WHERE sku = $2", [line.quantity, line.sku]);
    }
    await tx.execute("UPDATE orders SET status = 'canceled', canceled_at = now() WHERE id = $1", [orderId]);
  });
}
```

Y quien llama, un manejador HTTP delgado que convierte los errores en códigos de estado:

```typescript
declare const db: Database;

export async function handlePlaceOrder(request: Request): Promise<Response> {
  const input = (await request.json()) as PlaceOrderInput;
  try {
    const result = await placeOrder(db, input);
    return Response.json(result, { status: 201 });
  } catch (error) {
    if (error instanceof BusinessRuleError) return Response.json({ error: error.message }, { status: 422 });
    throw error;
  }
}
```

Lee `placeOrder` una vez y sabrás todo lo que pasa cuando se hace un pedido, en orden. El bloqueo `FOR UPDATE`, la transacción y la actualización del inventario están a la vista. Esa visibilidad es el principal atractivo del patrón. Observa también dónde va a doler: cuando llegue un segundo tipo de descuento (compra dos y llévate uno gratis), `discountFor` crecerá con otra rama, y cuando el endpoint de cotización y el de pago no coincidan en el redondeo, descubrirás por las malas que la misma regla se copió en dos guiones.

## Cuándo usarlo

- Las reglas de negocio son simples: validación, búsquedas, aritmética y unas cuantas ramas condicionales.
- Cada operación es mayormente independiente, con poco comportamiento compartido entre ellas.
- Estás construyendo una aplicación pequeña, una herramienta interna, un prototipo o un trabajo por lotes donde la rapidez de entrega importa más que la flexibilidad a largo plazo.
- El equipo se siente cómodo con SQL y código procedimental, y una capa de mapeo objeto-relacional agregaría más fricción que valor.
- Las operaciones sensibles al rendimiento necesitan un control preciso del SQL que se ejecuta.
- Estás agregando unas cuantas operaciones a un sistema cuyos datos viven sobre todo en tablas de informes o de integración, con poco comportamiento propio.

## Cuándo no usarlo

- El dominio tiene muchas reglas que interactúan (niveles de precios, elegibilidad, transiciones de estado, políticas) que varias operaciones deben aplicar de forma consistente. Un [Modelo de dominio](../modelo-de-dominio/) maneja ese crecimiento mucho mejor.
- Notas que la misma lógica condicional aparece en muchos guiones. Ese es el olor [Código duplicado](../código-duplicado/), que indica que el comportamiento quiere un hogar en un objeto.
- Los guiones se están convirtiendo en procedimientos de cien líneas con ramas anidadas: el olor [Función larga](../función-larga/) a escala arquitectónica.
- Tu plataforma ofrece herramientas sólidas para conjuntos de registros (por ejemplo, `DataSet` de .NET) y quieres apoyarte en ellas; [Módulo de tabla](../módulo-de-tabla/) encaja mejor en ese entorno.
- Ya usas un modelo de dominio rico y te tienta agregar «solo un» guion que lo evite. Eso divide las reglas en dos lugares.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Muy fácil de leer: una operación, un procedimiento, de arriba abajo | Las reglas compartidas tienden a duplicarse entre guiones |
| La frontera de la transacción es explícita y evidente | Escala mal a medida que las reglas se multiplican e interactúan |
| Funciona con SQL simple e infraestructura mínima | Poca reutilización más allá de las funciones auxiliares |
| Rápido de escribir y de aprender para quienes llegan al equipo | Con el tiempo tiende a procedimientos largos y llenos de ramas |
| Control preciso de las consultas y del rendimiento | Es difícil probar las reglas sin una base de datos, porque la lógica y el acceso a datos están entrelazados |
| Fácil de refactorizar después hacia un modelo de dominio, guion por guion | Los conceptos de negocio nunca tienen un solo hogar en el código |

La tensión central está entre la simplicidad inmediata y el crecimiento a largo plazo. El guion de transacción es el patrón más barato para empezar y el más caro de estirar. El propio consejo de Fowler es que el costo de un modelo de dominio solo vale la pena cuando la lógica es lo bastante compleja, y que el punto de cruce es difícil de ver de antemano. Empieza con guiones cuando las reglas sean de verdad simples, vigila la duplicación y la proliferación de condicionales, y refactoriza hacia un [Modelo de dominio](../modelo-de-dominio/) cuando un concepto siga apareciendo en varios guiones con las mismas reglas.

## Notas de implementación

- **Mantén la transacción dentro del guion.** El guion debe abrir y confirmar su propia transacción, o recibirla de una [Capa de servicio](../capa-de-servicio/) que lo haga. Evita auxiliares que abran sus propias transacciones.
- **Extrae reglas, no pasos.** Cuando aparezca la duplicación, saca la regla compartida a una función pura que reciba datos y devuelva una decisión. Las funciones puras son fáciles de probar unitariamente sin una base de datos.
- **Bloquea a propósito.** Los guiones que leen y luego escriben, como las verificaciones de inventario, necesitan un bloqueo de fila (`SELECT ... FOR UPDATE`) o una verificación optimista de versión; para lo segundo, consulta [Bloqueo optimista fuera de línea](../bloqueo-optimista-fuera-de-línea/).
- **Separa el SQL cuando se vuelva ruidoso.** Una [Pasarela de datos de tabla](../pasarela-de-datos-de-tabla/) saca las cadenas SQL del guion y lo deja procedimental.
- **Prueba a nivel de guion.** Las pruebas de integración que llaman a `placeOrder` contra una base de datos real y desechable (por ejemplo, en un contenedor) dan la mayor confianza con este patrón.
- **Cuidado con la trampa anémica.** Si construyes clases de entidad con solo getters y setters y dejas toda la lógica en guiones, tienes un guion de transacción con ceremonia extra. Ese es el antipatrón [Modelo de dominio anémico](../modelo-de-dominio-anémico/) cuando se confunde con un modelo de dominio.

## Usos conocidos

- Las aplicaciones web clásicas del lado del servidor escritas en PHP, Perl CGI o Active Server Pages, donde cada página manejaba una solicitud con SQL incrustado.
- Los [procedimientos almacenados](https://en.wikipedia.org/wiki/Stored_procedure) de muchas bases de datos empresariales son guiones de transacción que resulta que se ejecutan dentro del motor de base de datos.
- Las funciones serverless y los manejadores HTTP pequeños suelen seguir este patrón por defecto: una función, una operación, una transacción.
- PoEAA de Fowler usa un ejemplo de reconocimiento de ingresos para mostrar el guion de transacción lado a lado con el modelo de dominio y el módulo de tabla.

## Patrones relacionados

- [Modelo de dominio](../modelo-de-dominio/): la alternativa orientada a objetos, mejor para la lógica compleja y más cara de montar.
- [Módulo de tabla](../módulo-de-tabla/): el punto intermedio, una clase por tabla que opera sobre conjuntos de registros.
- [Capa de servicio](../capa-de-servicio/): a menudo se implementa como un conjunto de guiones de transacción, o como una capa delgada que coordina un modelo de dominio.
- [Pasarela de datos de tabla](../pasarela-de-datos-de-tabla/): un acompañante natural de acceso a datos que saca el SQL de los guiones.
- [Pasarela de datos de fila](../pasarela-de-datos-de-fila/): un estilo alternativo de acceso a datos que devuelve un objeto por fila.
- [Comando](../comando/): una clase por guion convierte cada operación en un objeto comando.
- [Modelo de dominio anémico](../modelo-de-dominio-anémico/): lo que obtienes cuando los guiones de transacción se apoyan en clases de entidad de solo datos mientras dicen ser un modelo de dominio.
- [Unidad de trabajo](../unidad-de-trabajo/): normalmente innecesaria aquí, porque cada guion escribe sus cambios directamente.

## Referencias y lecturas adicionales

- Martin Fowler, *Patterns of Enterprise Application Architecture*, Addison-Wesley, 2002, capítulo 9, «Domain Logic Patterns». <https://martinfowler.com/books/eaa.html>
- Martin Fowler, «Transaction Script», catálogo de PoEAA. <https://martinfowler.com/eaaCatalog/transactionScript.html>
- Martin Fowler, «AnemicDomainModel», martinfowler.com, 2003. <https://martinfowler.com/bliki/AnemicDomainModel.html>
- Dino Esposito y Andrea Saltarello, *Microsoft .NET: Architecting Applications for the Enterprise*, 2.ª edición, Microsoft Press, 2014. Compara Transaction Script, Table Module y Domain Model en un entorno .NET.
- Microsoft, «Design a DDD-oriented microservice», .NET Microservices: Architecture for Containerized .NET Applications. Explica cuándo son preferibles los enfoques más simples y centrados en datos frente a un modelo de dominio. <https://learn.microsoft.com/en-us/dotnet/architecture/microservices/microservice-ddd-cqrs-patterns/ddd-oriented-microservice>
- Eric Evans, *Domain-Driven Design: Tackling Complexity in the Heart of Software*, Addison-Wesley, 2003. El contrapunto: cuándo y por qué ir más allá de la lógica procedimental. <https://www.domainlanguage.com/ddd/>
- Wikipedia, «Stored procedure». <https://en.wikipedia.org/wiki/Stored_procedure>
