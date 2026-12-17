---
title: Gran bola de lodo
slug: gran-bola-de-lodo
category: anti-patterns
kind: anti-pattern
summary: Un sistema sin arquitectura reconocible, donde cada parte se mete en todas las demás y la estructura existe solo por accidente.
aliases:
  - Barrio de chabolas
  - Arquitectura espagueti
  - Big Ball of Mud
  - Shantytown
  - Spaghetti architecture
tags:
  - architecture
  - modularity
  - coupling
  - technical-debt
  - legacy-code
related:
  - código-espagueti
  - objeto-dios
  - flujo-de-lava
  - monolito-modular
  - arquitectura-en-capas
  - aplicación-higuera-estranguladora
  - contexto-delimitado
  - monolito-distribuido
---
# Gran bola de lodo

## Resumen

Una gran bola de lodo es un sistema cuya arquitectura no puedes dibujar, porque no la hay. Los módulos comparten tablas, variables globales y funciones auxiliares privadas sin restricciones; las dependencias van en todas direcciones; y el único mapa fiable del sistema vive en la cabeza de las personas que llevan más tiempo ahí. Brian Foote y Joseph Yoder le pusieron nombre en 1997 y observaron, de forma incómoda, que probablemente es la arquitectura más común en el software que funciona.

## También conocido como

Foote y Yoder usan «shantytown» (barrio de chabolas) para la misma idea: viviendas construidas rápido, con lo que hubiera a la mano, por personas sin más plan que el refugio de esa noche. También vas a oír «arquitectura espagueti», «el monolito» (dicho con un suspiro, y que no hay que confundir con un [Monolito modular](../monolito-modular/) diseñado a propósito) o simplemente el nombre del producto.

## Síntomas

Una bola de lodo es una propiedad de todo el sistema, así que los síntomas aparecen en cómo se cambia el sistema y cómo se habla de él, no en un archivo en particular:

- **Nadie puede dibujar la arquitectura.** Pídeles a tres ingenieros sénior un diagrama de cajas y flechas y obtienes tres dibujos distintos, cada uno con una caja llamada «core» a la que todo apunta.
- **Las dependencias van en todas direcciones.** Facturación importa pedidos, pedidos importa inventario, inventario importa facturación. Los ciclos son normales. Quitar cualquier módulo rompe la compilación en una docena de lugares sin relación.
- **Datos compartidos sin dueño.** Cada módulo lee y escribe las mismas tablas de la base de datos. Una columna añadida para informes cambia el comportamiento del checkout porque ambos usan casualmente la misma fila.
- **El estado global como mecanismo de integración.** Los módulos se comunican mediante singletons mutables, indicadores de entorno y cachés compartidas en lugar de interfaces explícitas.
- **Los cambios se propagan de forma impredecible.** Una funcionalidad pequeña requiere ediciones en muchos lugares, el olor de la [Cirugía de escopeta](../cirugía-de-escopeta/) a escala de sistema, y solo encuentras el último lugar cuando se rompe producción.
- **Conceptos duplicados con reglas ligeramente distintas.** Hay cuatro funciones que calculan el total de un pedido, y no se ponen de acuerdo sobre los descuentos.
- **Incorporación por aprendizaje de oficio.** Las personas recién contratadas no pueden aprender el sistema a partir del código o la documentación; lo aprenden acompañando a alguien durante meses.
- **Desarrollo guiado por el miedo.** Los ingenieros prefieren añadir una rama nueva junto al código antiguo antes que cambiar el código antiguo, porque nadie sabe qué más depende de él.

## Causas

Foote y Yoder se cuidaron de decir que el lodo no es simplemente producto de malos ingenieros. Es el resultado natural de fuerzas que siente cada proyecto: tiempo, coste, experiencia, habilidad, visibilidad, complejidad, cambio y escala. Unas cuantas de esas fuerzas hacen la mayor parte del daño:

- **Código desechable que no se desechó.** Un prototipo o un script rápido demuestra su valor, consigue usuarios y se convierte en la base. Nada en él se diseñó para soportar peso.
- **Crecimiento gradual sin gestión.** Los sistemas crecen una funcionalidad a la vez. Cada funcionalidad cae donde ya vivía el código que necesitaba. Sin alguien que de vez en cuando le vuelva a dar forma al conjunto, la forma se convierte en un accidente de la historia. Las [leyes de Lehman de la evolución del software](https://en.wikipedia.org/wiki/Lehman%27s_laws_of_software_evolution) predicen exactamente esto: la complejidad de un programa que evoluciona aumenta a menos que se haga trabajo para reducirla.
- **La arquitectura es invisible para quienes la pagan.** Un cliente ve funcionalidades, no fronteras entre módulos. Bajo la presión de las fechas límite, el trabajo que nadie puede ver es el primero en irse, y la [deuda técnica](https://en.wikipedia.org/wiki/Technical_debt) se acumula.
- **La rotación de personal.** Las personas que sabían por qué existía una frontera se van, y la siguiente persona la cruza porque nada se lo impide.
- **Un lenguaje del dominio poco claro.** Cuando el equipo nunca se ha puesto de acuerdo sobre qué es una «cuenta» o un «pedido», no hay un lugar con fundamento para trazar una línea, así que no se traza ninguna.
- **La estructura organizacional.** Según la [ley de Conway](https://en.wikipedia.org/wiki/Conway%27s_law), un sistema tiende a reflejar la estructura de comunicación de la organización que lo construye. Si todos trabajan en todo, el código lo va a reflejar.

## Consecuencias

- **El cambio se hace más lento cada trimestre.** La hipótesis de la resistencia del diseño (Design Stamina Hypothesis) de Fowler recoge la curva: un sistema sin un buen diseño interno puede ser más rápido de construir al principio, pero el coste de cada funcionalidad nueva sigue subiendo hasta que el equipo pasa la mayor parte de su tiempo rodeando el código.
- **El riesgo es difícil de estimar.** Como nada está aislado, no puedes razonar sobre el radio de impacto de un cambio. Cada publicación es una apuesta, así que los equipos publican con menos frecuencia, lo que hace cada publicación más grande y más arriesgada.
- **Las pruebas son caras.** Sin costuras entre los módulos, las únicas pruebas fiables son las de punta a punta, y son lentas y frágiles.
- **El conocimiento se concentra en unas cuantas personas.** Esas personas se convierten en cuellos de botella y puntos únicos de fallo.
- **Hacer crecer el equipo no hace crecer la producción.** Añadir desarrolladores añade conflictos de fusión y coordinación, porque todos están editando la misma maraña.
- **Las reescrituras parecen tentadoras y por lo general fracasan.** El lodo contiene años de reglas de negocio sin documentar. Una [Reescritura total](../reescritura-total/) tiene que redescubrir todas mientras el sistema antiguo sigue cambiando por debajo.

Vale la pena precisar en qué se diferencia una gran bola de lodo de sus vecinos en este catálogo. El [Código espagueti](../código-espagueti/) es un flujo de control enredado dentro de una función o un módulo; una bola de lodo son dependencias enredadas entre módulos, y por lo general contiene bastante espagueti. Un [Objeto dios](../objeto-dios/) es una clase que acapara responsabilidades; a menudo es el núcleo denso del lodo. Un [Monolito distribuido](../monolito-distribuido/) es lo que obtienes si divides una bola de lodo en servicios sin arreglar el acoplamiento: la misma maraña, ahora con llamadas de red.

## Ejemplo

Aquí hay una porción del backend de una tienda en línea. Existen tres carpetas (`orders`, `inventory`, `billing`), lo que parece estructura, pero las carpetas son decorativas: cada una se mete en los datos y en los detalles internos de las demás.

```typescript
// shared/db.ts: imported by every module
export declare const db: {
  query<T>(sql: string, params?: unknown[]): Promise<T[]>;
};
export const globals = { currentUserId: "", freeShippingPromo: false, lastOrderId: "" };

// inventory/stock.ts
import { db, globals } from "../shared/db";
import { recalculateOrderTotal } from "../orders/checkout"; // cycle

export const stockCache = new Map<string, number>();

export async function reserveStock(sku: string, qty: number): Promise<void> {
  await db.query("UPDATE products SET stock = stock - $1 WHERE sku = $2", [qty, sku]);
  stockCache.set(sku, (stockCache.get(sku) ?? 0) - qty);
  // A backorder changes the price, so inventory "helps" by fixing the order.
  if ((stockCache.get(sku) ?? 0) < 0) await recalculateOrderTotal(globals.lastOrderId);
}

// orders/checkout.ts
import { db, globals } from "../shared/db";
import { reserveStock, stockCache } from "../inventory/stock";
import { issueInvoice } from "../billing/invoices";

export async function checkout(cartId: string): Promise<string> {
  const [cart] = await db.query<{ id: string; items_json: string }>(
    "SELECT id, items_json FROM carts WHERE id = $1", [cartId]);
  const items: { sku: string; qty: number }[] = JSON.parse(cart.items_json);

  const orderId = crypto.randomUUID();
  globals.lastOrderId = orderId; // read later by inventory and billing
  await db.query("INSERT INTO orders (id, user_id, status) VALUES ($1, $2, 'new')",
    [orderId, globals.currentUserId]);

  for (const item of items) {
    if (!stockCache.has(item.sku)) {
      // Reads inventory's table directly because the cache was cold once in 2021.
      const [row] = await db.query<{ stock: number }>("SELECT stock FROM products WHERE sku = $1", [item.sku]);
      stockCache.set(item.sku, row.stock);
    }
    await reserveStock(item.sku, item.qty);
  }
  await recalculateOrderTotal(orderId);
  await issueInvoice(); // which order? the one in globals, hopefully
  return orderId;
}

export async function recalculateOrderTotal(orderId: string): Promise<void> {
  const shipping = globals.freeShippingPromo ? 0 : 499;
  await db.query(
    "UPDATE orders SET total_cents = (SELECT SUM(price_cents * qty) FROM order_lines WHERE order_id = $1) + $2 WHERE id = $1",
    [orderId, shipping]);
}

// billing/invoices.ts
import { db, globals } from "../shared/db";

export async function issueInvoice(): Promise<void> {
  const [order] = await db.query<{ id: string; total_cents: number }>(
    "SELECT id, total_cents FROM orders WHERE id = $1", [globals.lastOrderId]);
  // Billing also flips order status, because that was the quickest place to add it.
  await db.query("UPDATE orders SET status = 'invoiced' WHERE id = $1", [order.id]);
  await db.query("INSERT INTO invoices (order_id, amount_cents) VALUES ($1, $2)", [order.id, order.total_cents]);
}
```

Ninguna de estas líneas es escandalosa por sí sola. Cada una fue una corrección local sensata. Juntas producen un sistema donde dos checkouts concurrentes pueden facturar el pedido equivocado mediante `globals.lastOrderId`, donde el inventario y los pedidos no se pueden cargar ni probar el uno sin el otro, y donde tres módulos son dueños de la columna `orders.status`. Pregunta «¿quién tiene permitido cambiar el total de un pedido?» y la respuesta honesta es «cualquiera».

## Solución refactorizada

Una bola de lodo no se arregla con una reescritura. Se arregla como sugieren Foote y Yoder: mantenla funcionando, barre los peores desórdenes detrás de una interfaz y haz crecer la estructura pieza por pieza. El destino suele ser un [Monolito modular](../monolito-modular/): un solo desplegable, con módulos que son dueños de sus datos y se comunican solo mediante interfaces publicadas.

```typescript
// inventory/index.ts: the only file other modules may import
export interface Inventory {
  reserve(orderId: string, lines: ReadonlyArray<{ sku: string; qty: number }>): Promise<"reserved" | "backordered">;
}

// billing/index.ts
export interface OrderPlaced { orderId: string; customerId: string; totalCents: number }
export interface Billing {
  onOrderPlaced(event: OrderPlaced): Promise<void>;
}

// orders/checkout.ts: orders owns the orders tables and nothing else
import type { Inventory } from "../inventory";
import type { OrderPlaced } from "../billing";

export interface OrderStore {
  loadCart(cartId: string): Promise<{ customerId: string; lines: { sku: string; qty: number; priceCents: number }[] }>;
  saveOrder(order: { id: string; customerId: string; totalCents: number; status: "placed" | "backordered" }): Promise<void>;
}

export class CheckoutService {
  constructor(
    private readonly store: OrderStore,
    private readonly inventory: Inventory,
    private readonly publish: (event: OrderPlaced) => Promise<void>,
  ) {}

  async checkout(cartId: string, freeShipping: boolean): Promise<string> {
    const cart = await this.store.loadCart(cartId);
    const orderId = crypto.randomUUID();
    const subtotal = cart.lines.reduce((sum, l) => sum + l.priceCents * l.qty, 0);
    const totalCents = subtotal + (freeShipping ? 0 : 499);

    const reservation = await this.inventory.reserve(orderId, cart.lines);
    const status = reservation === "reserved" ? "placed" : "backordered";
    await this.store.saveOrder({ id: orderId, customerId: cart.customerId, totalCents, status });
    await this.publish({ orderId, customerId: cart.customerId, totalCents });
    return orderId;
  }
}

// architecture/boundaries.ts: run in CI so the structure stays real
const allowed: Record<string, readonly string[]> = {
  orders: ["inventory", "billing", "shared"],
  inventory: ["shared"],
  billing: ["shared"],
  shared: [],
};

export function boundaryViolations(imports: ReadonlyArray<{ from: string; to: string; path: string }>): string[] {
  return imports
    .filter(({ from, to, path }) =>
      from !== to && (!allowed[from]?.includes(to) || !/^\.\.\/[a-z]+(\/index)?$/.test(path)))
    .map(({ from, to, path }) => `${from} -> ${to} via "${path}"`);
}

// Usage in a test, fed by whatever import graph tool you already run:
console.assert(boundaryViolations([{ from: "inventory", to: "orders", path: "../orders/checkout" }]).length === 1);
```

Lo que cambió no es la cantidad de código sino la dirección del conocimiento. Pedidos le hace una pregunta a inventario mediante una interfaz y recibe una respuesta; ya no escribe en la tabla de productos. Facturación reacciona a un evento `OrderPlaced` y es dueña de su propio estado, así que pedidos ya no necesita saber que facturación existe. Los datos de cada solicitud viajan como parámetros en lugar de a través de `globals`. Y la verificación de fronteras convierte la arquitectura de un diagrama en algo que la compilación hace cumplir, que es el único tipo de arquitectura que sobrevive a la rotación de personal.

Una secuencia práctica para sistemas reales:

1. **Estabiliza primero.** Envuelve los flujos más arriesgados en suites de [Prueba de caracterización](../prueba-de-caracterización/) para que puedas cambiar la estructura sin cambiar el comportamiento.
2. **Nombra los dominios.** Haz una sesión de [Event Storming](../event-storming/) o algo parecido, y poneos de acuerdo sobre las fronteras de cada [Contexto delimitado](../contexto-delimitado/) y su vocabulario.
3. **Elige una frontera y hazla real.** Dale al módulo un archivo índice, pon sus tablas bajo su propiedad y enruta a los demás módulos a través de la interfaz. Añade la verificación de importaciones para que no pueda haber regresiones.
4. **Barre el resto bajo la alfombra, de forma deliberada.** El «Sweeping It Under the Rug» de Foote y Yoder significa poner una fachada delante de la peor zona para que el desorden deje de extenderse, incluso antes de limpiarlo.
5. **Haz crecer las funcionalidades nuevas fuera del lodo.** Usa el enfoque de [Aplicación higuera estranguladora](../aplicación-higuera-estranguladora/) o la [Rama por abstracción](../rama-por-abstracción/) para que el código nuevo caiga en módulos estructurados y el código antiguo se retire conforme se mueven los llamadores.
6. **Mantén a un responsable.** Alguien debe ser dueño de la forma del sistema a lo largo del tiempo, o el crecimiento gradual va a volver a producir lodo.

Resiste la tentación de saltar directo a los microservicios. Dividir una bola de lodo en servicios sin separar primero la propiedad de los datos te da un [Monolito distribuido](../monolito-distribuido/), con todo el acoplamiento y nada de la depuración dentro del proceso.

## Cuándo usarlo

Una bola de lodo nunca es algo a lo que aspirar, pero tolerar algo de lodo a menudo es la decisión correcta:

- **Prototipos desechables y spikes.** Si el código existe para responder una pregunta y se va a borrar, la estructura es esfuerzo desperdiciado. El «Throwaway Code» (código desechable) de Foote y Yoder es un patrón legítimo, siempre y cuando de verdad lo deseches.
- **El descubrimiento inicial del producto.** Cuando todavía no sabes cuál es el dominio, las fronteras prematuras a menudo son fronteras equivocadas. Una base de código pequeña y lodosa que una o dos personas entienden por completo puede ser más barata que una mal modularizada.
- **Sistemas cerca del final de su vida útil.** Si un sistema se va a retirar en unos meses, invierte en contención y monitorización, no en reestructuración.
- **Herramientas internas diminutas.** Unos cuantos cientos de líneas que usa un solo equipo rara vez necesitan fronteras explícitas entre módulos.

## Cuándo no usarlo

- **Cuando más de un equipo trabaja en la base de código.** Sin fronteras, los equipos se pisan constantemente y nadie puede ser dueño de nada.
- **Cuando se espera que el sistema viva por años.** El coste de cada cambio sigue subiendo, y también el coste de introducir estructura más adelante.
- **Cuando la corrección importa más que la velocidad.** Los pagos, los datos médicos y cualquier cosa regulada necesitan la capacidad de razonar sobre quién puede cambiar qué.
- **Cuando planificas extraer servicios.** Las fronteras claras dentro del proceso son un requisito previo, no un subproducto, de una división sana en servicios.
- **Cuando el prototipo tiene clientes.** Ese es el momento en que el código desechable deja de ser desechable, y el momento de empezar a darle otra forma.

## Patrones relacionados

- [Código espagueti](../código-espagueti/): flujo de control enredado dentro de las unidades de código; una bola de lodo es el mismo desorden a nivel de módulos y datos.
- [Objeto dios](../objeto-dios/): una clase que centraliza todo, que se encuentra con frecuencia en el corazón del lodo.
- [Flujo de lava](../flujo-de-lava/): código endurecido e inexplicado que nadie se atreve a quitar, uno de los sedimentos de los que está hecha una bola de lodo.
- [Monolito modular](../monolito-modular/): el destino sano más común cuando sales del lodo.
- [Arquitectura en capas](../arquitectura-en-capas/): una estructura simple y ampliamente entendida que se puede imponer cuando no hay ninguna.
- [Aplicación higuera estranguladora](../aplicación-higuera-estranguladora/): la estrategia de reemplazo incremental que evita una reescritura arriesgada.
- [Contexto delimitado](../contexto-delimitado/): la forma del diseño guiado por el dominio de decidir dónde van las fronteras entre módulos.
- [Monolito distribuido](../monolito-distribuido/): el resultado de dividir el lodo en servicios sin desenredarlo primero.

## Referencias y lecturas adicionales

- Brian Foote y Joseph Yoder, «Big Ball of Mud», Fourth Conference on Pattern Languages of Programs (PLoP '97), 1997; publicado después en *Pattern Languages of Program Design 4*, Addison-Wesley, 2000. El artículo original, que incluye Throwaway Code, Piecemeal Growth, Keep It Working, Shearing Layers, Sweeping It Under the Rug y Reconstruction. <https://www.laputan.org/mud/>
- William J. Brown, Raphael C. Malveau, Hays W. McCormick III y Thomas J. Mowbray, *AntiPatterns: Refactoring Software, Architectures, and Projects in Crisis*, Wiley, 1998. Antipatrones a nivel de arquitectura que a menudo acompañan al lodo. <https://www.wiley.com/en-us/shop/general-introductory-computer-science/antipatterns-refactoring-software-architectures-and-projects-in-crisis-p-9780471197133>
- Martin Fowler, «Design Stamina Hypothesis», martinfowler.com, 2007. <https://martinfowler.com/bliki/DesignStaminaHypothesis.html>
- Martin Fowler, «Strangler Fig Application», martinfowler.com. <https://martinfowler.com/bliki/StranglerFigApplication.html>
- Michael C. Feathers, *Working Effectively with Legacy Code*, Prentice Hall, 2004. Técnicas para añadir costuras y pruebas a código que no tiene ninguna de las dos.
- Eric Evans, *Domain-Driven Design: Tackling Complexity in the Heart of Software*, Addison-Wesley, 2003. Contextos delimitados y mapas de contexto para trazar fronteras en un sistema existente.
- John Ousterhout, *A Philosophy of Software Design*, Yaknyam Press, 2018. Sobre la complejidad como acumulación de dependencias y oscuridad.
- Meir M. Lehman, «Programs, Life Cycles, and Laws of Software Evolution», *Proceedings of the IEEE*, 1980. La base empírica de «la complejidad aumenta a menos que se haga trabajo para reducirla».
- Wikipedia, «Anti-pattern». <https://en.wikipedia.org/wiki/Anti-pattern>
