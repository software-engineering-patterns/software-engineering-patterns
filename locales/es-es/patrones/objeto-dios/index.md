---
title: Objeto dios
slug: objeto-dios
category: anti-patterns
kind: anti-pattern
summary: Una sola clase sabe demasiado y hace demasiado, así que cada cambio en el sistema tiene que pasar por ella.
aliases:
  - La mancha
  - Clase dios
  - Winnebago
  - God Object
  - The Blob
  - God Class
tags:
  - object-oriented-design
  - cohesion
  - coupling
  - maintainability
  - refactoring
related:
  - clase-grande
  - extraer-clase
  - principio-de-responsabilidad-única
  - alta-cohesión
  - bajo-acoplamiento
  - cambio-divergente
  - gran-bola-de-lodo
  - modelo-de-dominio-anémico
---
# Objeto dios

## Resumen

Un objeto dios es una sola clase que ha reunido la mayor parte de los datos y del comportamiento de un sistema, mientras que las clases a su alrededor se encogen hasta convertirse en contenedores pasivos de datos o auxiliares delgados. Conoce cada tabla, habla con cada servicio y guarda cada regla de negocio, así que casi cualquier solicitud de funcionalidad termina con «y después cambiamos OrderManager». El resultado es una clase que nadie entiende por completo, que todos los equipos editan a la vez y que es muy difícil de probar o de cambiar con seguridad.

## También conocido como

The Blob (la mancha), el nombre que usan Brown, Malveau, McCormick y Mowbray en *AntiPatterns* (1998). God Class (clase dios) es el nombre común en la literatura de métricas, donde Lanza y Marinescu definen reglas para detectarla. Brown y sus colegas también mencionan «Winnebago» como nombre alternativo. En el habla cotidiana vas a oír «la clase manager», «la clase util que se comió la base de código» o simplemente el nombre de la clase que todos temen abrir.

## Síntomas

Por lo general puedes detectar un objeto dios sin ninguna herramienta, pero vale la pena nombrar las señales para que un equipo se pueda poner de acuerdo sobre ellas:

- **Un tamaño muy desproporcionado respecto a sus vecinas.** Una clase con miles de líneas y docenas de métodos públicos junto a clases con un puñado. Esto se solapa con el olor de código [Clase grande](../clase-grande/), que a menudo es el primer síntoma visible.
- **Un nombre vago que lo abarca todo.** `Manager`, `Controller`, `System`, `Engine`, `Processor`, `Service` o el nombre de la propia aplicación. Si no puedes enunciar su responsabilidad en una frase sin «y», tiene varias.
- **Baja [cohesión](https://en.wikipedia.org/wiki/Cohesion_(computer_science)).** Grupos de campos los usan grupos de métodos que nunca tocan a los demás grupos. Los métodos de precios usan la tabla de impuestos; los métodos de envío usan el cliente de la empresa de mensajería; nada usa ambos.
- **Muchas dependencias entrantes y salientes.** Muchas clases dependen de ella, y ella depende de muchas clases: la base de datos, el servicio de correo, la pasarela de pagos, el logger, los indicadores de funcionalidad. En términos de métricas, su [acoplamiento](https://en.wikipedia.org/wiki/Coupling_(computer_programming)) con el resto del sistema es extremo.
- **Clases de datos orbitando a su alrededor.** Los demás «objetos» son bolsas de getters y setters. El objeto dios se mete en ellos, calcula cosas y escribe los resultados de vuelta, un patrón que Riel llama una forma conductual del problema de la clase dios.
- **Conflictos de fusión concentrados en un solo archivo.** El historial del control de versiones muestra el mismo archivo en casi cada pull request, de cada equipo. Este es el olor de [Cambio divergente](../cambio-divergente/) a escala completa.
- **Pruebas que necesitan el mundo entero.** Crear una instancia requiere una conexión a la base de datos, un cliente SMTP (Simple Mail Transfer Protocol), un reloj y un objeto de configuración, así que la clase se prueba casi siempre de punta a punta o no se prueba.

## Causas

Nadie se propone escribir un objeto dios. Crece, una decisión razonable a la vez:

- **Pensamiento procedural con ropa de objetos.** Brown y sus colegas rastrean el Blob hasta desarrolladores acostumbrados al diseño procedural que ponen el «programa principal» en una clase y los datos en otras. Las heurísticas de Riel nombran el mismo fallo: un diseño con una clase controladora y muchas clases de datos es diseño procedural disfrazado de orientado a objetos.
- **El camino de menor resistencia.** La clase que ya tiene la conexión a la base de datos, la persona usuaria con sesión iniciada y la configuración es el lugar más fácil para añadir el siguiente método. Cada adición es pequeña y sensata a nivel local.
- **Ningún tiempo presupuestado para el diseño.** Bajo la presión de las fechas límite, añadir un método a la clase existente lleva diez minutos; encontrar o crear el lugar correcto lleva una hora y una discusión. El atajo se acumula como [deuda técnica](https://en.wikipedia.org/wiki/Technical_debt).
- **Fronteras del dominio poco claras.** Cuando el equipo no ha nombrado los conceptos del dominio (precios, preparación de pedidos, notificación a clientes), no hay otro lugar a donde pueda ir el código.
- **Miedo a la clase misma.** Una vez que una clase es grande y está mal probada, la gente evita reestructurarla y solo le añade cosas, lo que la hace más grande y más temible.
- **Convenciones de frameworks mal interpretadas.** «Modelo gordo, controlador flaco» o un solo servicio de aplicación por funcionalidad pueden convertirse en un solo modelo o servicio que es dueño de todo.

## Consecuencias

- **Cada cambio es arriesgado.** Como la clase guarda estado mutable compartido que usan funcionalidades sin relación, una corrección en los reembolsos puede romper la facturación. El radio de impacto de cualquier edición es la clase completa.
- **El coste de comprensión es alto.** Para cambiar un comportamiento debes leer y entender el código de muchos comportamientos sin relación, porque comparten campos y auxiliares privados.
- **Las pruebas son lentas y superficiales.** Las pruebas unitarias requieren una preparación elaborada o se omiten por completo. La cobertura parece buena mientras los casos límite quedan sin ejercitar.
- **La reutilización es imposible.** No puedes llevarte el cálculo de impuestos a otro servicio sin cargar también con el cliente de correo y la sesión del ORM (mapeo objeto-relacional).
- **Disputas entre equipos.** Varios equipos editando el mismo archivo genera conflictos de fusión y serializa el trabajo. Según la [ley de Conway](https://en.wikipedia.org/wiki/Conway%27s_law), el objeto dios a menudo refleja una organización donde nadie es dueño con claridad del dominio central.
- **Problemas de rendimiento y de recursos.** Brown y sus colegas señalan que las clases Blob a menudo cargan muchos más datos de los que necesita una operación dada, porque el constructor o el inicializador de la clase prepara todo para todos.
- **Atrae más de sí mismo.** Cuanto más grande se hace, más se convierte en el lugar natural para la siguiente funcionalidad, así que el problema se acumula.

## Ejemplo

Aquí hay una clase de procesamiento de pedidos de una tienda en línea. Empezó como «lo que registra los pedidos» y ahora hace precios, impuestos, inventario, pagos, envíos, correo y informes.

```typescript
interface LineItem { sku: string; quantity: number; unitPriceCents: number }
interface Order {
  id: string;
  customerId: string;
  items: LineItem[];
  shippingAddress: { country: string; region: string; postalCode: string };
  status: "pending" | "paid" | "shipped" | "canceled";
  totalCents?: number;
}

export class OrderManager {
  private taxRates = new Map<string, number>([["US-CA", 0.0725], ["US-NY", 0.04]]);
  private stock = new Map<string, number>();
  private dailyRevenueCents = 0;

  constructor(
    private readonly db: Database,
    private readonly paymentGateway: PaymentGateway,
    private readonly mailer: Mailer,
    private readonly carrier: CarrierApi,
  ) {}

  async placeOrder(order: Order, cardToken: string): Promise<Order> {
    // Inventory
    for (const item of order.items) {
      const available = this.stock.get(item.sku) ?? (await this.db.stockFor(item.sku));
      if (available < item.quantity) throw new Error(`Out of stock: ${item.sku}`);
    }

    // Pricing and promotions
    let subtotal = order.items.reduce((sum, i) => sum + i.quantity * i.unitPriceCents, 0);
    const customer = await this.db.customer(order.customerId);
    if (customer.loyaltyTier === "gold") subtotal = Math.round(subtotal * 0.9);
    if (subtotal > 10_000) subtotal -= 500;

    // Tax
    const regionKey = `${order.shippingAddress.country}-${order.shippingAddress.region}`;
    const tax = Math.round(subtotal * (this.taxRates.get(regionKey) ?? 0));

    // Shipping
    const quote = await this.carrier.quote(order.shippingAddress, order.items.length);
    const total = subtotal + tax + quote.cents;

    // Payment
    const charge = await this.paymentGateway.charge(cardToken, total, order.id);
    if (!charge.ok) throw new Error(`Payment declined: ${charge.reason}`);

    // Persistence and inventory update
    for (const item of order.items) {
      const left = (this.stock.get(item.sku) ?? 0) - item.quantity;
      this.stock.set(item.sku, left);
      await this.db.setStock(item.sku, left);
    }
    const saved = { ...order, status: "paid" as const, totalCents: total };
    await this.db.saveOrder(saved);

    // Notification and reporting
    await this.mailer.send(customer.email, "Order confirmed", `Total: ${total / 100}`);
    this.dailyRevenueCents += total;
    return saved;
  }

  async cancelOrder(orderId: string): Promise<void> { /* refunds, restock, email, revenue... */ }
  async shipOrder(orderId: string): Promise<void> { /* carrier label, email, status... */ }
  dailyRevenueReport(): string { return `Revenue today: ${this.dailyRevenueCents / 100}`; }
  updateTaxRate(region: string, rate: number): void { this.taxRates.set(region, rate); }
  // ...plus 40 more methods for returns, gift cards, invoices, CSV exports
}

declare interface Database {
  stockFor(sku: string): Promise<number>;
  setStock(sku: string, qty: number): Promise<void>;
  customer(id: string): Promise<{ email: string; loyaltyTier: "standard" | "gold" }>;
  saveOrder(order: Order): Promise<void>;
}
declare interface PaymentGateway { charge(token: string, cents: number, ref: string): Promise<{ ok: boolean; reason?: string }> }
declare interface Mailer { send(to: string, subject: string, body: string): Promise<void> }
declare interface CarrierApi { quote(addr: Order["shippingAddress"], parcels: number): Promise<{ cents: number }> }
```

Mira lo que cuesta un cambio aquí. El equipo de finanzas quiere una regla de impuestos nueva para los bienes digitales: debe editar el mismo método que el equipo del almacén edita para las reservas de inventario y que el equipo de marketing edita para las promociones. Probar el descuento del nivel oro requiere una empresa de mensajería falsa, una pasarela de pagos falsa y un servicio de correo falso, y nada de eso tiene que ver con el descuento. Y `dailyRevenueCents` vive en la memoria de la instancia que atendió la solicitud, un bug que nadie nota porque los informes están enterrados dentro del checkout.

## Solución refactorizada

La cura es encontrar las responsabilidades separadas que se esconden dentro de la clase y darle a cada una un hogar, aplicando el [Principio de responsabilidad única](../principio-de-responsabilidad-única/) y [Extraer clase](../extraer-clase/) repetidamente. Cada clase extraída debería tener [Alta cohesión](../alta-cohesión/) por dentro y [Bajo acoplamiento](../bajo-acoplamiento/) con las demás. El comportamiento se mueve junto a los datos que usa, siguiendo al [Experto en información](../experto-en-información/).

```typescript
// Pricing: pure, no I/O, trivially testable.
export class PricingPolicy {
  subtotalFor(items: LineItem[], tier: "standard" | "gold"): number {
    let subtotal = items.reduce((sum, i) => sum + i.quantity * i.unitPriceCents, 0);
    if (tier === "gold") subtotal = Math.round(subtotal * 0.9);
    if (subtotal > 10_000) subtotal -= 500;
    return subtotal;
  }
}

export class TaxCalculator {
  constructor(private readonly rates: ReadonlyMap<string, number>) {}
  taxFor(subtotalCents: number, address: Order["shippingAddress"]): number {
    const rate = this.rates.get(`${address.country}-${address.region}`) ?? 0;
    return Math.round(subtotalCents * rate);
  }
}

export class Inventory {
  constructor(private readonly db: Pick<Database, "stockFor" | "setStock">) {}
  async ensureAvailable(items: LineItem[]): Promise<void> {
    for (const item of items) {
      if ((await this.db.stockFor(item.sku)) < item.quantity) {
        throw new Error(`Out of stock: ${item.sku}`);
      }
    }
  }
  async reserve(items: LineItem[]): Promise<void> {
    for (const item of items) {
      await this.db.setStock(item.sku, (await this.db.stockFor(item.sku)) - item.quantity);
    }
  }
}

export type OrderEvent = { type: "order-paid"; order: Order; email: string };

// Checkout only coordinates. It owns no business rules of its own.
export class CheckoutService {
  constructor(
    private readonly inventory: Inventory,
    private readonly pricing: PricingPolicy,
    private readonly tax: TaxCalculator,
    private readonly carrier: CarrierApi,
    private readonly payments: PaymentGateway,
    private readonly orders: Pick<Database, "customer" | "saveOrder">,
    private readonly publish: (event: OrderEvent) => Promise<void>,
  ) {}

  async placeOrder(order: Order, cardToken: string): Promise<Order> {
    await this.inventory.ensureAvailable(order.items);
    const customer = await this.orders.customer(order.customerId);
    const subtotal = this.pricing.subtotalFor(order.items, customer.loyaltyTier);
    const tax = this.tax.taxFor(subtotal, order.shippingAddress);
    const shipping = await this.carrier.quote(order.shippingAddress, order.items.length);
    const total = subtotal + tax + shipping.cents;

    const charge = await this.payments.charge(cardToken, total, order.id);
    if (!charge.ok) throw new Error(`Payment declined: ${charge.reason}`);

    await this.inventory.reserve(order.items);
    const paid: Order = { ...order, status: "paid", totalCents: total };
    await this.orders.saveOrder(paid);
    await this.publish({ type: "order-paid", order: paid, email: customer.email });
    return paid;
  }
}

// Usage: confirmation email and revenue reporting subscribe to events instead
// of living inside checkout.
const pricing = new PricingPolicy();
console.assert(pricing.subtotalFor([{ sku: "MUG-01", quantity: 2, unitPriceCents: 1_500 }], "gold") === 2_700);
```

Ahora cada política tiene una sola razón para cambiar y un solo dueño. Las reglas de precios se prueban con valores simples en microsegundos. La notificación y los informes de ingresos reaccionan a un evento `order-paid` (ver [Observador](../observador/)), así que un suscriptor nuevo nunca toca el checkout. `CheckoutService` sigue siendo la clase más ocupada, pero coordina en lugar de decidir, que es el trabajo que debe hacer una [Capa de servicio](../capa-de-servicio/).

En una base de código real rara vez haces esto en un solo commit. Una secuencia segura, siguiendo a Feathers y a Fowler:

1. **Fija el comportamiento actual** con pruebas de caracterización alrededor de los métodos públicos del objeto dios, aunque sean burdas.
2. **Mapea los grupos.** Lista cada campo y los métodos que lo usan. Los grupos de métodos que comparten campos entre sí pero no con otros son tus clases candidatas.
3. **Extrae primero el grupo más puro**, por lo general cálculos como precios o impuestos, usando [Extraer función](../extraer-función/), [Mover función](../mover-función/) y [Mover campo](../mover-campo/).
4. **Deja un método delegador** en el objeto dios para que los llamadores sigan funcionando, después migra a los llamadores y borra el delegado.
5. **Repite** con los grupos con mucha E/S, inyectando interfaces estrechas (`Pick<Database, ...>`) en lugar de la dependencia completa.
6. **Detente cuando esté lo bastante bien.** El objetivo son clases que una persona pueda tener en la cabeza, no el máximo número de clases.

Ten cuidado de no irte al fallo opuesto. Extraer cada método a su propia clase, o dejar todos los datos en registros mientras la lógica vive en clases «servicio», produce un [Modelo de dominio anémico](../modelo-de-dominio-anémico/) o un enjambre de clases [Poltergeist](../poltergeist/). El objetivo son objetos que sean dueños tanto de sus datos como del comportamiento sobre ellos.

## Cuándo usarlo

Un objeto dios nunca es un objetivo, pero unas cuantas situaciones hacen que una clase amplia y central sea una decisión razonable y deliberada:

- **Scripts pequeños y prototipos.** Una herramienta de línea de comandos de 300 líneas con una sola clase está bien. El antipatrón trata del crecimiento y del cambio compartido, no de que exista una sola clase.
- **Una fachada genuina.** Una [Fachada](../fachada/) presenta una interfaz amplia sobre un subsistema, pero delega en lugar de implementar. Muchos métodos son aceptables si cada uno es un reenvío de una línea.
- **Raíces de composición y configuración.** El lugar donde la aplicación conecta sus dependencias sabe legítimamente de todo. Solo debería construir objetos, no ejecutar lógica de negocio.
- **Código generado.** Los stubs de protocolos o los clientes ORM generados a partir de un esquema pueden ser enormes sin el coste de mantenimiento, porque nadie los edita a mano.
- **Código heredado que estás a punto de retirar.** Si un módulo se está reemplazando mediante una [Aplicación higuera estranguladora](../aplicación-higuera-estranguladora/), refactorizar su clase dios puede ser esfuerzo desperdiciado. Contenlo, prueba sus bordes y sigue adelante.

## Cuándo no usarlo

- **Cuando más de un equipo o persona cambia la clase con regularidad.** Los conflictos de fusión y los costes de coordinación crecen con cada colaborador, y la clase se convierte en un cuello de botella para la entrega.
- **Cuando la clase mezcla reglas del dominio con infraestructura.** La lógica de precios junto a SQL y llamadas HTTP no se puede probar ni cambiar de forma aislada.
- **Cuando se espera que el código viva y crezca.** Cada funcionalidad nueva hace que la clase sea más difícil de dividir después, así que empieza a separar responsabilidades mientras el coste es bajo.
- **Cuando las pruebas unitarias necesitan una preparación elaborada.** Si probar un comportamiento significa construir el mundo entero, la clase es dueña de demasiado.
- **Cuando un cambio en una funcionalidad sigue rompiendo otra.** Eso es [Cambio divergente](../cambio-divergente/) dentro de una sola clase, y la señal más clara para dividirla.

## Patrones relacionados

- [Clase grande](../clase-grande/): el olor de código que por lo general señala un objeto dios; un objeto dios es una clase grande que además centralizó el control.
- [Extraer clase](../extraer-clase/): la refactorización principal para desarmarlo.
- [Principio de responsabilidad única](../principio-de-responsabilidad-única/): el principio que un objeto dios viola de forma más directa.
- [Alta cohesión](../alta-cohesión/) y [Bajo acoplamiento](../bajo-acoplamiento/): los objetivos de GRASP (General Responsibility Assignment Software Patterns) que persigue el diseño refactorizado.
- [Cambio divergente](../cambio-divergente/): el olor que sientes cuando cambios sin relación caen todos en la misma clase.
- [Gran bola de lodo](../gran-bola-de-lodo/): el pariente a nivel de sistema; un objeto dios a menudo es el centro denso del lodo.
- [Modelo de dominio anémico](../modelo-de-dominio-anémico/): el lado de las clases de datos del mismo desequilibrio, y la trampa que hay que evitar al refactorizar.
- [Envidia de funcionalidad](../envidia-de-funcionalidad/): métodos del objeto dios que usan los datos de otra clase más que los propios, y que deberían moverse ahí.

## Referencias y lecturas adicionales

- William J. Brown, Raphael C. Malveau, Hays W. «Skip» McCormick III y Thomas J. Mowbray, *AntiPatterns: Refactoring Software, Architectures, and Projects in Crisis*, Wiley, 1998. El capítulo sobre «The Blob» es la descripción canónica de este antipatrón.
- Arthur J. Riel, *Object-Oriented Design Heuristics*, Addison-Wesley, 1996. Heurísticas para distribuir de forma uniforme la inteligencia del sistema y evitar las clases dios.
- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, 2.ª edición, Addison-Wesley, 2018. Cubre los olores Large Class y Divergent Change y la refactorización Extract Class. <https://refactoring.com/>
- Michele Lanza y Radu Marinescu, *Object-Oriented Metrics in Practice*, Springer, 2006. Define una estrategia de detección basada en métricas para God Class.
- Michael C. Feathers, *Working Effectively with Legacy Code*, Prentice Hall, 2004. Técnicas para poner bajo prueba las clases sobredimensionadas antes de dividirlas.
- Robert C. Martin, *Agile Software Development, Principles, Patterns, and Practices*, Prentice Hall, 2002. El tratamiento original, del largo de un libro, del Principio de responsabilidad única.
- Eric Evans, *Domain-Driven Design: Tackling Complexity in the Heart of Software*, Addison-Wesley, 2003. Cómo nombrar los conceptos del dominio le da al comportamiento un lugar donde vivir.
- Wikipedia, «God object». <https://en.wikipedia.org/wiki/God_object>
- Wikipedia, «Anti-pattern». <https://en.wikipedia.org/wiki/Anti-pattern>
