---
title: Arquitectura en capas
slug: arquitectura-en-capas
category: architecture
kind: pattern
summary: Organiza un sistema en capas horizontales, cada una de las cuales ofrece servicios a la capa de arriba y depende solo de la capa de abajo.
aliases:
  - Capas
  - Arquitectura de N capas
  - Arquitectura multicapa
  - Layered Architecture
  - Layers
  - N-layer architecture
  - Multilayered architecture
tags:
  - architecture-style
  - modularity
  - separation-of-concerns
  - monolith
related:
  - separación-de-responsabilidades
  - arquitectura-hexagonal
  - arquitectura-limpia
  - arquitectura-de-cebolla
  - capa-de-servicio
  - principio-de-inversión-de-dependencias
  - arquitectura-cliente-servidor
  - monolito-modular
---
# Arquitectura en capas

## Resumen

Una arquitectura en capas divide un sistema en rebanadas horizontales, cada una en un nivel de abstracción distinto: por ejemplo presentación, aplicación, dominio y acceso a datos. Cada capa ofrece servicios a la capa de arriba y usa solo la capa que está directamente debajo. El resultado es un sistema que puedes entender una capa a la vez, donde un cambio en cómo guardas los datos o cómo renderizas las páginas se queda dentro de una sola capa.

## También conocido como

Capas (el nombre que se usa en *Pattern-Oriented Software Architecture*), arquitectura de n capas, arquitectura multicapa. Cuando las capas se ejecutan en máquinas separadas, la gente normalmente la llama arquitectura de n niveles o [arquitectura multinivel](https://en.wikipedia.org/wiki/Multitier_architecture).

## Intención

Estructurar un sistema que mezcla responsabilidades de bajo y de alto nivel para que cada responsabilidad viva en un solo nivel de abstracción, las dependencias apunten en una sola dirección y cada capa se pueda entender, probar y reemplazar sin tocar las capas que no dependen de ella.

## Problema

Imagina una aplicación de gestión de pedidos que empezó como un puñado de manejadores HTTP. Cada manejador analiza la solicitud, verifica el límite de crédito del cliente, calcula los impuestos, escribe SQL y da formato a una respuesta JSON, todo en una sola función. Funcionó para los primeros diez endpoints. Ahora hay ochenta.

La regla de impuestos cambió el trimestre pasado, y alguien tuvo que encontrarla y editarla en once manejadores; se le pasaron dos. El equipo quiere agregar un trabajo nocturno por lotes que haga pedidos de reabastecimiento, pero la lógica de pedidos está soldada a los objetos de solicitud HTTP, así que el trabajo por lotes no puede reutilizarla. Una migración de base de datos de un dialecto de SQL a otro toca cada archivo del repositorio. Las pruebas unitarias necesitan una base de datos en ejecución y un servidor HTTP falso, así que nadie las escribe.

El problema de fondo es que responsabilidades en niveles de abstracción muy distintos (formatos de transmisión, reglas de negocio, detalles de almacenamiento) están enredadas. Cada cambio toca todo, y nada se puede reutilizar en un contexto nuevo.

## Contexto y fuerzas

- **Distintas partes cambian por distintas razones.** Las modas de las interfaces de usuario cambian cada mes, las reglas de negocio cada trimestre, y la tecnología de almacenamiento cambia rara vez pero con dolor.
- **La gente se especializa.** Quienes hacen front-end, quienes son expertos en el dominio y quienes se especializan en bases de datos quieren trabajar sin pisarse.
- **La reutilización requiere aislamiento.** La lógica de negocio que quieres llamar desde un manejador web, un trabajo por lotes y un consumidor de mensajes no puede depender de ninguno de ellos.
- **La indirección cuesta.** Cada frontera agrega una llamada, un mapeo y un tipo, y demasiadas fronteras hacen lentas de construir las funcionalidades simples.
- **Rigor contra comodidad.** Saltarse una capa es tentador cuando la capa intermedia solo pasa los datos, pero cada salto erosiona la estructura.
- **El rendimiento.** Los datos que cruzan varias capas pueden copiarse y transformarse varias veces.

## Solución

Divide el sistema en capas ordenadas de la más abstracta y cercana a las personas usuarias a la más concreta y de infraestructura. Cada capa tiene una interfaz bien definida y una sola dirección de dependencia: hacia abajo. Una capa puede llamar a la capa de abajo, y no sabe nada de las capas de arriba. Esta es la [separación de responsabilidades](https://en.wikipedia.org/wiki/Separation_of_concerns) aplicada a la escala del sistema completo.

Una división común para las aplicaciones de negocio parte de las tres capas principales que describe Martin Fowler (presentación, dominio y fuente de datos) y agrega una capa de aplicación entre la presentación y el dominio:

- **Capa de presentación**: acepta la entrada y renderiza la salida. Controladores HTTP, analizadores de línea de comandos, vistas de interfaz. Traduce el formato del mundo exterior a llamadas sobre la capa de abajo.
- **Capa de aplicación (servicio)**: coordina los casos de uso. Abre transacciones, carga objetos de dominio, invoca el comportamiento del dominio y guarda los resultados. No contiene reglas de negocio propias.
- **Capa de dominio (negocio)**: contiene las reglas de negocio y el modelo: pedidos, límites de crédito, políticas de impuestos.
- **Capa de acceso a datos (persistencia)**: habla con las bases de datos, los archivos y los sistemas externos, y oculta sus detalles detrás de repositorios o gateways.

Dos variantes importan en la práctica:

- **Capas estrictas (cerradas)**: una capa solo puede llamar a la capa inmediatamente inferior. Esto maximiza el aislamiento.
- **Capas relajadas (abiertas)**: una capa puede llamar a cualquier capa inferior. Esto reduce el código que solo pasa datos, pero acopla las capas superiores a más partes del sistema. Richards y Ford sugieren marcar a propósito capas específicas como «abiertas», por ejemplo una capa de utilidades compartidas, en lugar de dejar que cada capa se abra por accidente.

La idea es anterior al software de negocio. Edsger Dijkstra estructuró el sistema de multiprogramación THE como una jerarquía de capas en 1968, y las pilas de protocolos de red como el [modelo OSI](https://en.wikipedia.org/wiki/OSI_model) son los diseños en capas más famosos de todos.

## Estructura

```mermaid
flowchart TD
    Client([HTTP client / batch job]) --> P
    P[Presentation layer<br/>controllers, views] --> A
    A[Application layer<br/>use cases, transactions] --> D
    D[Domain layer<br/>entities, business rules] --> DA
    DA[Data access layer<br/>repositories, gateways] --> DB[(Database)]
```

Una solicitud entra por arriba. La capa de presentación la valida y la traduce a una llamada de caso de uso. La capa de aplicación orquesta el caso de uso: carga los objetos de dominio mediante la capa de acceso a datos, les pide que apliquen las reglas de negocio y persiste el resultado. Las respuestas vuelven hacia arriba por el mismo camino. Ninguna flecha apunta hacia arriba: una capa inferior nunca importa de una superior, y si necesita notificar a una, lo hace mediante un callback o una interfaz de eventos de la que es dueña.

## Ejemplo

Este sistema de pedidos usa cuatro capas. Cada una vive en su propio módulo, y cada una importa solo de la capa de abajo. Fíjate en que la capa de dominio es TypeScript puro sin E/S, lo que la hace trivial de probar.

```typescript
// ---- domain layer (no I/O, no framework) ----
export class CreditLimitExceededError extends Error {
  constructor(public readonly customerId: string) {
    super(`Customer ${customerId} has exceeded their credit limit`);
    this.name = "CreditLimitExceededError";
  }
}

export interface OrderLine { sku: string; quantity: number; unitPriceCents: number }

export class Order {
  constructor(
    public readonly id: string,
    public readonly customerId: string,
    public readonly lines: readonly OrderLine[],
  ) {
    if (lines.length === 0) throw new Error("An order needs at least one line");
  }

  get subtotalCents(): number {
    return this.lines.reduce((sum, l) => sum + l.quantity * l.unitPriceCents, 0);
  }

  totalWithTaxCents(taxRate: number): number {
    return Math.round(this.subtotalCents * (1 + taxRate));
  }
}

export interface Customer { id: string; creditLimitCents: number; openBalanceCents: number; region: string }

export function assertWithinCredit(customer: Customer, orderTotalCents: number): void {
  if (customer.openBalanceCents + orderTotalCents > customer.creditLimitCents) {
    throw new CreditLimitExceededError(customer.id);
  }
}

// ---- data access layer ----
export interface Db {
  query<T>(sql: string, params: unknown[]): Promise<T[]>;
  transaction<T>(work: (tx: Db) => Promise<T>): Promise<T>;
}

export class CustomerRepository {
  constructor(private readonly db: Db) {}
  async findById(id: string): Promise<Customer | undefined> {
    const rows = await this.db.query<Customer>(
      "SELECT id, credit_limit_cents AS \"creditLimitCents\", open_balance_cents AS \"openBalanceCents\", region FROM customers WHERE id = $1",
      [id],
    );
    return rows[0];
  }
  async addToBalance(id: string, cents: number): Promise<void> {
    await this.db.query("UPDATE customers SET open_balance_cents = open_balance_cents + $1 WHERE id = $2", [cents, id]);
  }
}

export class OrderRepository {
  constructor(private readonly db: Db) {}
  async save(order: Order, totalCents: number): Promise<void> {
    await this.db.query("INSERT INTO orders (id, customer_id, total_cents) VALUES ($1, $2, $3)", [order.id, order.customerId, totalCents]);
    for (const line of order.lines) {
      await this.db.query(
        "INSERT INTO order_lines (order_id, sku, quantity, unit_price_cents) VALUES ($1, $2, $3, $4)",
        [order.id, line.sku, line.quantity, line.unitPriceCents],
      );
    }
  }
}

// ---- application layer ----
const TAX_RATES: Record<string, number> = { "US-CA": 0.0725, "US-OR": 0, "US-NY": 0.04 };

export interface PlaceOrderCommand { customerId: string; lines: OrderLine[] }
export interface PlaceOrderResult { orderId: string; totalCents: number }

export class OrderService {
  constructor(private readonly db: Db) {}

  async placeOrder(command: PlaceOrderCommand): Promise<PlaceOrderResult> {
    return this.db.transaction(async (tx) => {
      const customers = new CustomerRepository(tx);
      const orders = new OrderRepository(tx);

      const customer = await customers.findById(command.customerId);
      if (!customer) throw new Error(`Unknown customer ${command.customerId}`);

      const order = new Order(crypto.randomUUID(), customer.id, command.lines);
      const total = order.totalWithTaxCents(TAX_RATES[customer.region] ?? 0);
      assertWithinCredit(customer, total);

      await orders.save(order, total);
      await customers.addToBalance(customer.id, total);
      return { orderId: order.id, totalCents: total };
    });
  }
}

// ---- presentation layer ----
interface HttpRequest { body: unknown }
interface HttpResponse { status: number; body: unknown }

export class OrderController {
  constructor(private readonly orders: OrderService) {}

  async post(request: HttpRequest): Promise<HttpResponse> {
    const command = parsePlaceOrder(request.body);
    if (!command) return { status: 400, body: { error: "Invalid order payload" } };
    try {
      const result = await this.orders.placeOrder(command);
      return { status: 201, body: result };
    } catch (error) {
      if (error instanceof CreditLimitExceededError) return { status: 422, body: { error: error.message } };
      throw error;
    }
  }
}

function parsePlaceOrder(body: unknown): PlaceOrderCommand | undefined {
  if (typeof body !== "object" || body === null) return undefined;
  const { customerId, lines } = body as Record<string, unknown>;
  if (typeof customerId !== "string" || !Array.isArray(lines)) return undefined;
  return { customerId, lines: lines as OrderLine[] };
}
```

El cableado ocurre una sola vez al arrancar, y la misma capa de aplicación atiende tanto al controlador HTTP como a un trabajo por lotes:

```typescript
declare const db: Db; // a pooled PostgreSQL client adapted to the Db interface

const orderService = new OrderService(db);
const controller = new OrderController(orderService);

// HTTP entry point
const response = await controller.post({
  body: { customerId: "c-1042", lines: [{ sku: "WIDGET-9", quantity: 3, unitPriceCents: 1_250 }] },
});
console.log(response.status, response.body);

// Nightly reorder job: a second presentation-layer client, same use case
async function runNightlyReorders(reorders: PlaceOrderCommand[]): Promise<void> {
  for (const command of reorders) {
    const { orderId } = await orderService.placeOrder(command);
    console.log(`reorder placed: ${orderId}`);
  }
}
```

El trabajo por lotes reutiliza las reglas de negocio sin ningún tipo HTTP, y las reglas de impuestos y de crédito viven en exactamente un lugar. Para probar la verificación de crédito llamas directamente a `assertWithinCredit`; para probar el caso de uso pasas un `Db` falso.

## Cuándo usarlo

- Estás construyendo una aplicación de negocio típica con una interfaz de usuario, reglas de negocio y una base de datos, y quieres una estructura que cada persona nueva del equipo ya reconozca.
- La misma lógica de negocio debe ser alcanzable desde varios puntos de entrada: web, API, lotes, consumidores de mensajes.
- Los equipos están organizados por especialidad técnica y quieres entregas limpias entre ellos.
- Estás empezando un proyecto y todavía no sabes dónde están las fronteras del dominio; las capas te dan orden sin forzar una descomposición temprana.
- Estás construyendo infraestructura con niveles naturales de abstracción, como pilas de protocolos, sistemas operativos o drivers.

## Cuándo no usarlo

- La aplicación es una envoltura delgada de CRUD (crear, leer, actualizar, borrar) sobre una base de datos. Cuatro capas de código que solo pasa datos agregan ceremonia y ningún valor.
- La mayoría de los cambios tienen forma de funcionalidad y atraviesan todas las capas. Si cada ticket toca el controlador, el servicio, el dominio y el repositorio, considera la [Arquitectura de cortes verticales](../arquitectura-de-cortes-verticales/) o un [Monolito modular](../monolito-modular/) organizado por capacidad de negocio.
- El dominio debe mantenerse independiente de la base de datos. Las capas clásicas hacen que el dominio dependa del acceso a datos; la [Arquitectura hexagonal](../arquitectura-hexagonal/) o la [Arquitectura limpia](../arquitectura-limpia/) invierten esa dependencia.
- Los presupuestos de rendimiento o de latencia son estrechos y los datos se copiarían a través de varias representaciones en cada solicitud.
- El sistema es un flujo de transformaciones sobre datos y no una pila de abstracciones; [Tuberías y filtros](../tuberías-y-filtros/) encaja mejor con esa forma.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Fácil de entender; la mayoría de quienes desarrollan ya conocen la forma | Los cambios de funcionalidades a menudo se propagan por todas las capas |
| Las responsabilidades en distintos niveles de abstracción quedan aisladas | Las capas que solo pasan datos (llamadas «sumidero») agregan código repetitivo sin lógica |
| Las capas inferiores pueden reutilizarse desde varias capas superiores | La forma clásica hace que las reglas de negocio dependan de la persistencia |
| Cada capa se puede probar por sí sola con falsos debajo | El mapeo y las llamadas extra pueden costar rendimiento |
| Las capas inferiores se pueden reemplazar detrás de una interfaz estable | Fomenta organizar el código por rol técnico en lugar de por capacidad de negocio |
| Permite equipos especializados por capa | El rigor se erosiona rápido sin verificaciones automatizadas de dependencias |

La tensión central está entre la partición técnica y la partición por dominio. Las capas agrupan el código según el tipo de trabajo que hace (renderizar, coordinar, almacenar), lo que hace baratos y locales los cambios técnicos. Sin embargo, la mayoría de los cambios de negocio tratan de una sola capacidad (devoluciones, descuentos, envíos) y atraviesan todas las capas. Si tu historia de cambios muestra que los reemplazos técnicos son raros y que domina el trabajo de funcionalidades, conserva las capas pero anídalas dentro de módulos de negocio, o muévete a un estilo particionado por dominio. Richards y Ford llaman al modo de fallo el antipatrón del «sumidero de arquitectura»: cuando la mayoría de las solicitudes pasa por capas que no hacen nada, las capas están pagando alquiler sin ganársela.

## Notas de implementación

- **Impón la dirección automáticamente.** Usa una regla de dependencias en tu linter o en tu compilación (por ejemplo restricciones de importación de ESLint o una herramienta como dependency-cruiser) para que un módulo de dominio que importa un controlador haga fallar la compilación. Sin imposición, las capas se degradan en meses.
- **Mantén el dominio libre de E/S.** Incluso con las capas clásicas, mantén SQL y HTTP fuera de la capa de dominio. Pasa los datos hacia dentro y saca decisiones.
- **Invierte la única dependencia que duele.** Si quieres que el dominio sea dueño de sus interfaces de repositorio, aplica el [Principio de inversión de dependencias](../principio-de-inversión-de-dependencias/): el dominio declara la interfaz y el acceso a datos la implementa. En ese punto te has movido hacia una [Arquitectura de cebolla](../arquitectura-de-cebolla/).
- **Vigila la capa de aplicación.** Una [Capa de servicio](../capa-de-servicio/) debería coordinar, no decidir. Cuando las reglas de negocio se cuelan en los servicios, la capa de dominio se vuelve anémica.
- **Usa objetos de transferencia de datos solo en la frontera superior.** Mapear en cada frontera entre capas duplica el código. Mapea donde de verdad cambia la representación, típicamente en el borde de la presentación.
- **Las capas no son niveles.** Una capa lógica es una frontera de código; un nivel es una frontera de despliegue. Puedes ejecutar las cuatro capas en un solo proceso, o separar la presentación en otro servidor en una [Arquitectura cliente-servidor](../arquitectura-cliente-servidor/). Trata las dos decisiones por separado.
- **Prueba en cada costura.** Haz pruebas unitarias del dominio sin falsos, prueba la capa de aplicación con una capa de datos en memoria y conserva unas cuantas pruebas de punta a punta a través de todas las capas.

## Usos conocidos

- El modelo de referencia OSI y la pila TCP/IP están en capas: cada capa de protocolo usa los servicios de la de abajo.
- El sistema de multiprogramación THE de Dijkstra (1968) organizó un sistema operativo como una jerarquía estricta de capas.
- Muchos frameworks empresariales guían a las aplicaciones hacia capas de controlador, servicio y repositorio, por ejemplo las aplicaciones de Spring construidas con los estereotipos `@Controller`, `@Service` y `@Repository`.
- La guía de Microsoft para las aplicaciones ASP.NET Core describe la arquitectura tradicional de n capas antes de presentar la Arquitectura limpia como alternativa.

## Patrones relacionados

- [Separación de responsabilidades](../separación-de-responsabilidades/): el principio que las capas aplican a escala de sistema.
- [Arquitectura hexagonal](../arquitectura-hexagonal/): reemplaza la pila vertical con un núcleo rodeado de puertos y adaptadores, para que el dominio no dependa de nada.
- [Arquitectura de cebolla](../arquitectura-de-cebolla/) y [Arquitectura limpia](../arquitectura-limpia/): capas concéntricas con dependencias que apuntan hacia dentro, una respuesta directa a la dependencia del dominio sobre la base de datos de las capas clásicas.
- [Capa de servicio](../capa-de-servicio/): la capa de aplicación de este patrón, descrita en detalle.
- [Principio de inversión de dependencias](../principio-de-inversión-de-dependencias/): la herramienta para invertir una sola dependencia entre capas sin abandonar la estructura.
- [Arquitectura cliente-servidor](../arquitectura-cliente-servidor/): a menudo el despliegue físico de la capa superior en una máquina distinta del resto.
- [Monolito modular](../monolito-modular/): particiona primero por capacidad de negocio, a menudo con capas dentro de cada módulo.
- [Tuberías y filtros](../tuberías-y-filtros/): otro patrón estructural de POSA1, organizado alrededor del flujo de datos en lugar de los niveles de abstracción.

## Referencias y lecturas adicionales

- Frank Buschmann, Regine Meunier, Hans Rohnert, Peter Sommerlad y Michael Stal, *Pattern-Oriented Software Architecture, Volume 1: A System of Patterns*, Wiley, 1996. El patrón «Layers». <https://www.wiley.com/en-us/Pattern-Oriented+Software+Architecture%2C+Volume+1%2C+A+System+of+Patterns-p-9780471958697>
- Mark Richards y Neal Ford, *Fundamentals of Software Architecture: An Engineering Approach*, O'Reilly Media, 2020. Capítulo sobre el estilo de arquitectura en capas, incluidas las capas abiertas y cerradas y el antipatrón del sumidero.
- Martin Fowler, *Patterns of Enterprise Application Architecture*, Addison-Wesley, 2002. Capítulo 1, «Layering». <https://martinfowler.com/books/eaa.html>
- Martin Fowler, «PresentationDomainDataLayering», martinfowler.com, 2015. <https://martinfowler.com/bliki/PresentationDomainDataLayering.html>
- Edsger W. Dijkstra, «The structure of the 'THE'-multiprogramming system», *Communications of the ACM* 11(5), 1968. <https://doi.org/10.1145/363095.363143>
- David Garlan y Mary Shaw, «An Introduction to Software Architecture», informe técnico de Carnegie Mellon University CMU-CS-94-166, 1994. Trata los sistemas en capas como un estilo arquitectónico. <https://www.cs.cmu.edu/afs/cs/project/able/www/paper_abstracts/intro_softarch.html>
- Microsoft, «N-tier architecture style», Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/guide/architecture-styles/n-tier>
- Microsoft, «Common web application architectures», guías de arquitectura de .NET. <https://learn.microsoft.com/en-us/dotnet/architecture/modern-web-apps-azure/common-web-application-architectures>
- Wikipedia, «Multitier architecture». <https://en.wikipedia.org/wiki/Multitier_architecture>
