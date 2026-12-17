---
title: Monolito distribuido
slug: monolito-distribuido
category: anti-patterns
kind: anti-pattern
summary: Un sistema dividido en servicios que se despliegan por separado pero que siguen tan acoplados que se deben cambiar, probar y publicar juntos.
aliases:
  - Micrólito
  - Distributed Monolith
  - Microlith
tags:
  - microservices
  - distributed-systems
  - coupling
  - architecture
  - deployment
related:
  - arquitectura-de-microservicios
  - monolito-modular
  - base-de-datos-compartida
  - base-de-datos-por-servicio
  - nanoservicios
  - contexto-delimitado
  - contratos-dirigidos-por-el-consumidor
  - aplicación-higuera-estranguladora
---
# Monolito distribuido

## Resumen

Un monolito distribuido es un sistema que tiene la topología de despliegue de los microservicios y el acoplamiento de un monolito. Hay muchos servicios, cada uno en su propio repositorio y contenedor, pero una funcionalidad típica todavía toca cinco de ellos, comparten una base de datos o una biblioteca del modelo de dominio, se llaman entre sí de forma síncrona en cadenas largas y se tienen que desplegar en un orden coordinado. Pagas todos los costes de un sistema distribuido (fallos de red, latencia, caídas parciales, carga operativa) y no obtienes el beneficio principal, que es cambiar y publicar una parte de forma independiente.

## También conocido como

Micrólito (informal). Sam Newman habla del monolito distribuido con amplitud en *Monolith to Microservices* y en *Building Microservices*, y lo describe como un sistema de varios servicios en el que todo el sistema se debe desplegar junto. El lenguaje de patrones de Chris Richardson en microservices.io aborda el mismo problema mediante patrones como Database per Service y Saga. Es distinto de los [Nanoservicios](../nanoservicios/), que tratan de servicios demasiado pequeños; un monolito distribuido puede tener servicios de cualquier tamaño, y se define por el acoplamiento, no por la granularidad.

## Síntomas

- **Publicaciones al unísono.** Un «tren de publicaciones» despliega muchos servicios juntos, a menudo en un orden específico escrito en un runbook. Desplegar un servicio solo se considera arriesgado o está prohibido.
- **Las funcionalidades cruzan muchos servicios.** Añadir un campo a la página de checkout requiere pull requests a la app web, al servicio de pedidos, al servicio de precios y a la biblioteca de modelos compartidos.
- **Una base de datos compartida.** Varios servicios leen y escriben las mismas tablas. Una migración de esquema necesita que todos los dueños estén de acuerdo. Este es el estilo de integración de [Base de datos compartida](../base-de-datos-compartida/), usado donde se pretendía una [Base de datos por servicio](../base-de-datos-por-servicio/).
- **Una biblioteca de dominio compartida.** Un paquete `@company/models` con clases `Order`, `Customer` y `Product` que importa cada servicio. Subir su versión obliga a cada servicio a recompilarse y volver a desplegarse.
- **Cadenas largas de llamadas síncronas.** Una sola solicitud de una persona usuaria se abre en abanico a través de seis servicios en secuencia. Si cualquiera está lento o caído, la solicitud falla. La disponibilidad se multiplica: seis servicios al 99,9 % cada uno dan como mucho alrededor del 99,4 % para la cadena.
- **Entornos de prueba de extremo a extremo como filtro.** Nada se entrega hasta que el entorno de integración completo, con cada servicio en la versión correcta, pasa una larga suite de pruebas.
- **Interfaces conversadoras.** Los servicios se piden campos individuales una llamada a la vez, una señal de que un solo concepto cohesivo se dividió a través de una frontera de servicio. Ver [E/S conversadora](../e-s-conversadora/).
- **Las caídas se propagan en cascada.** El fallo de un servicio tumba la mayor parte del sistema, porque todo depende de él de forma síncrona.

## Causas

- **Dividir por capa técnica.** Los servicios llamados «servicio de datos», «servicio de lógica de negocio» y «servicio de API» cortan cada funcionalidad en porciones horizontales, así que cada funcionalidad los toca a todos.
- **Dividir por entidad en lugar de por capacidad.** Un `customer-service`, un `product-service` y un `order-service` que son dueños de una tabla cada uno y exponen endpoints CRUD (crear, leer, actualizar, borrar). Cada proceso de negocio los necesita a todos. Las fronteras deberían seguir cada [Contexto delimitado](../contexto-delimitado/) y las capacidades de negocio.
- **Descomponer demasiado pronto.** Los equipos empiezan con microservicios antes de entender el dominio, y después descubren que las fronteras están mal cuando el coste de moverlas es más alto. El artículo «MonolithFirst» de Fowler defiende empezar con un monolito por esta razón.
- **Conservar la base de datos.** El código se divide pero los datos no, porque desenredar el esquema es la parte más difícil. Los servicios siguen acoplados a través de las tablas.
- **Compartir código para evitar la duplicación.** Una biblioteca compartida de tipos de dominio parece buena ingeniería, pero acopla cada servicio a un solo ritmo de publicaciones. Entre servicios, algo de duplicación es más barato que el acoplamiento compartido.
- **Integración síncrona por defecto.** Llamadas remotas escritas como si fueran llamadas a funciones locales, que ignoran las [falacias de la computación distribuida](https://en.wikipedia.org/wiki/Fallacies_of_distributed_computing).
- **Estructura organizacional.** Por la [ley de Conway](https://en.wikipedia.org/wiki/Conway%27s_law), si un solo equipo es dueño de todos los servicios, o los equipos están organizados por capa, los servicios lo van a reflejar y van a seguir enredados.

## Consecuencias

- **Peor que el monolito que reemplazó.** Un monolito llama funciones en memoria y puede usar una sola transacción. Un monolito distribuido hace las mismas llamadas por la red, con serialización, tiempos de espera, reintentos y sin transacción compartida, y aun así publica todo junto.
- **Entrega más lenta.** Las publicaciones coordinadas, los pull requests entre equipos y los entornos de integración añaden tiempo de entrega a cada cambio. La capacidad de desplegar cambios pequeños de forma independiente, uno de los factores que Forsgren, Humble y Kim asocian con un alto desempeño en la entrega, desaparece.
- **Menor disponibilidad.** Cada salto síncrono añade un punto de fallo. Sin un uso cuidadoso de [Tiempo de espera](../tiempo-de-espera/), [Reintento](../reintento/) e [Interruptor automático](../interruptor-automático/), una dependencia lenta lo detiene todo.
- **Problemas de consistencia de datos.** Las transacciones de negocio que abarcan varios servicios necesitan una [Saga](../saga/) o lógica de compensación, pero los equipos en un monolito distribuido a menudo recurren a transacciones distribuidas o ignoran el fallo parcial.
- **Alto coste operativo.** Muchos desplegables, pipelines, paneles y rotaciones de guardia, para un sistema que se comporta como una sola unidad.
- **Difícil de revertir.** Volver a unir los servicios es difícil en lo político y en lo técnico, así que la arquitectura tiende a persistir.

## Ejemplo

Un supermercado en línea dividió su monolito en servicios por entidad. Aquí está el gestor de checkout del servicio de pedidos. Todos los servicios importan tipos de un paquete compartido y se llaman entre sí de forma síncrona.

```typescript
// Shared across every service, versioned together: "@grocer/models"
export interface Product { id: string; name: string; priceCents: number; taxCategory: "food" | "alcohol" | "general" }
export interface Customer { id: string; tier: "standard" | "plus"; region: string; creditHold: boolean }

// order-service/src/checkout.ts
interface CartLine { productId: string; qty: number }

async function getJson<T>(url: string): Promise<T> {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`${url} failed with ${res.status}`);
  return (await res.json()) as T;
}

export async function checkout(customerId: string, lines: CartLine[]): Promise<{ orderId: string; totalCents: number }> {
  const customer = await getJson<Customer>(`http://customer-service/customers/${customerId}`);
  if (customer.creditHold) throw new Error("Customer on credit hold");

  let total = 0;
  for (const line of lines) {
    // One call per line, then another per line for tax.
    const product = await getJson<Product>(`http://product-service/products/${line.productId}`);
    const stock = await getJson<{ available: number }>(`http://inventory-service/stock/${line.productId}`);
    if (stock.available < line.qty) throw new Error(`Out of stock: ${product.name}`);
    const tax = await getJson<{ cents: number }>(
      `http://tax-service/tax?category=${product.taxCategory}&region=${customer.region}&amount=${product.priceCents * line.qty}`,
    );
    total += product.priceCents * line.qty + tax.cents;
  }

  // Inventory reservation, payment, and order creation: three services, no shared transaction.
  const res = await fetch("http://inventory-service/reservations", { method: "POST", body: JSON.stringify(lines) });
  if (!res.ok) throw new Error("Reservation failed");
  const payment = await fetch("http://payment-service/charges", { method: "POST", body: JSON.stringify({ customerId, total }) });
  if (!payment.ok) throw new Error("Payment failed"); // reservation is now orphaned
  const order = await getJson<{ orderId: string }>(`http://order-db-service/orders?customer=${customerId}&total=${total}`);
  return { orderId: order.orderId, totalCents: total };
}
```

Cuenta el acoplamiento. Un carrito de diez líneas hace más de treinta llamadas de red secuenciales. Si el servicio de impuestos está lento, el checkout está lento; si está caído, el checkout está caído. Añadir un valor de `taxCategory` como `"tobacco"` significa cambiar `@grocer/models`, después recompilar y volver a desplegar cada servicio que lo importa, en el orden correcto, porque los servicios más antiguos van a rechazar el valor nuevo. Un fallo en el pago deja el inventario reservado sin nadie que lo libere. Y el servicio de pedidos no se puede probar sin ejecutar otros cinco servicios. Cada servicio tiene su propio repositorio y su propio pipeline, y aun así el sistema solo se puede cambiar como un todo.

## Solución refactorizada

El objetivo es la capacidad de despliegue independiente: cualquier servicio se puede cambiar y publicar sin coordinarse con los demás. Llegar ahí por lo general significa volver a trazar algunas fronteras y cambiar cómo se integran los servicios, no añadir infraestructura.

1. **Traza las fronteras alrededor de las capacidades de negocio**, no de las entidades ni de las capas. El checkout (ponerle precio a un carrito, cobrar el pago, crear un pedido) es una sola capacidad. Las reglas de impuestos y los precios de los productos son datos que el checkout necesita; no necesitan ser llamadas en vivo.
2. **Dale a cada servicio sus propios datos**, siguiendo [Base de datos por servicio](../base-de-datos-por-servicio/). Los demás servicios obtienen los datos mediante API o eventos, nunca mediante tablas compartidas.
3. **Replica los datos de referencia con eventos.** En lugar de pedirle cada precio al servicio de productos, el servicio de pedidos mantiene una copia local de solo lectura actualizada a partir de eventos `ProductPriceChanged` ([Transferencia de estado transportada por eventos](../transferencia-de-estado-transportada-por-eventos/)).
4. **Prefiere la integración asíncrona para todo lo que no necesite una respuesta inmediata**, y coordina las transacciones de negocio de varios pasos con una [Saga](../saga/), publicando los eventos de forma fiable mediante una [Bandeja de salida transaccional](../bandeja-de-salida-transaccional/).
5. **Reemplaza la biblioteca de modelos compartida con contratos versionados.** Cada servicio es dueño de la forma de su API y de sus eventos. Los consumidores analizan solo lo que necesitan, como un [Lector tolerante](../lector-tolerante/), y los [Contratos dirigidos por el consumidor](../contratos-dirigidos-por-el-consumidor/) prueban la compatibilidad sin un entorno de extremo a extremo.

```typescript
// order-service/src/catalog-projection.ts
// Local copy of the product data checkout needs, kept fresh from events.
interface PriceEntry { priceCents: number; taxRateBasisPoints: number; version: number }

// The order service's own reading of the event; unknown fields are ignored.
type ProductPriceChanged = {
  type: "ProductPriceChanged";
  productId: string;
  priceCents: number;
  taxRateBasisPoints: number;
  version: number;
};

export class CatalogProjection {
  private readonly prices = new Map<string, PriceEntry>();

  apply(event: ProductPriceChanged): void {
    const current = this.prices.get(event.productId);
    if (current && current.version >= event.version) return; // idempotent and order-tolerant
    this.prices.set(event.productId, { priceCents: event.priceCents, taxRateBasisPoints: event.taxRateBasisPoints, version: event.version });
  }

  priceOf(productId: string): PriceEntry | undefined {
    return this.prices.get(productId);
  }
}

// order-service/src/checkout.ts
interface CartLine { productId: string; qty: number }
interface OrderPlaced { type: "OrderPlaced"; orderId: string; customerId: string; lines: CartLine[]; totalCents: number }
interface OrderStore {
  // Saves the order and the outgoing event in one local transaction (transactional outbox).
  saveWithEvent(order: { id: string; customerId: string; lines: CartLine[]; totalCents: number; status: "pending" }, event: OrderPlaced): Promise<void>;
}

export class Checkout {
  constructor(private readonly catalog: CatalogProjection, private readonly store: OrderStore) {}

  async place(customerId: string, lines: CartLine[]): Promise<{ orderId: string; totalCents: number }> {
    let total = 0;
    for (const line of lines) {
      const price = this.catalog.priceOf(line.productId);
      if (!price) throw new Error(`Unknown product ${line.productId}`);
      const net = price.priceCents * line.qty;
      total += net + Math.round((net * price.taxRateBasisPoints) / 10_000);
    }
    const orderId = crypto.randomUUID();
    await this.store.saveWithEvent(
      { id: orderId, customerId, lines, totalCents: total, status: "pending" },
      { type: "OrderPlaced", orderId, customerId, lines, totalCents: total },
    );
    // Inventory and payment react to OrderPlaced; a saga marks the order confirmed or canceled.
    return { orderId, totalCents: total };
  }
}

// Usage
const catalog = new CatalogProjection();
catalog.apply({ type: "ProductPriceChanged", productId: "oat-milk-1l", priceCents: 289, taxRateBasisPoints: 0, version: 7 });
catalog.apply({ type: "ProductPriceChanged", productId: "wine-750ml", priceCents: 1_499, taxRateBasisPoints: 1_000, version: 3 });
declare const store: OrderStore;
const result = await new Checkout(catalog, store).place("c-204", [
  { productId: "oat-milk-1l", qty: 2 },
  { productId: "wine-750ml", qty: 1 },
]);
console.log(result.totalCents); // 578 + 1499 + 150 = 2227
```

El checkout ya no hace llamadas síncronas a otros servicios. Funciona mientras los servicios de productos, inventario y pagos están caídos, y ellos se ponen al día a partir de los eventos cuando se recuperan. La tasa de impuestos llega como dato junto con el precio, así que el equipo de impuestos puede cambiar las reglas en su servicio y publicar valores nuevos sin una publicación coordinada. Cada servicio define sus propios tipos para los eventos que lee, así que añadir un campo a `ProductPriceChanged` no rompe a nadie. Aceptar el pedido como `pending` y confirmarlo después es una decisión de producto real con consecuencias visibles para las personas usuarias; tómala con el negocio, no solo en el código.

A veces la corrección honesta va en la dirección opuesta: volver a unir en uno los servicios que siempre cambian juntos, o retroceder a un [Monolito modular](../monolito-modular/) con fronteras internas fuertes, y extraer servicios después a lo largo de costuras probadas con el enfoque de la [Aplicación higuera estranguladora](../aplicación-higuera-estranguladora/). Pocos servicios bien delimitados son mejores que muchos enredados.

## Cuándo usarlo

Un sistema de varios servicios acoplados es de vez en cuando un estado razonable y temporal:

- **A mitad de una migración desde un monolito.** Mientras se estrangula un monolito, los primeros servicios extraídos quizá todavía compartan una base de datos o necesiten publicaciones coordinadas. Eso es aceptable como un paso, siempre que cada paso reduzca el acoplamiento y el estado final esté planificado.
- **Escalar o aislar una ruta crítica.** Desplegar la misma base de código como procesos escalados por separado (por ejemplo, una capa web y una capa de workers) es un patrón legítimo de despliegue de un monolito, no un diseño fallido de microservicios, siempre que nadie finja que las partes son independientes.
- **Aislamiento regulatorio o de seguridad** que requiere procesos separados, donde la capacidad de despliegue independiente nunca fue un objetivo y el equipo es dueño de todas las partes.

## Cuándo no usarlo

- **Cuando la razón de los microservicios era la entrega independiente.** Si los servicios se deben entregar juntos, la arquitectura falló en su propósito principal; desacopla o consolida.
- **Cuando un equipo pequeño es dueño de todos los servicios.** El coste de coordinación de muchos desplegables supera cualquier beneficio; un [Monolito modular](../monolito-modular/) es más simple.
- **Cuando los servicios comparten tablas.** El esquema compartido es el acoplamiento más fuerte que existe entre servicios; dale a los datos un solo dueño.
- **Cuando las rutas de las solicitudes encadenan llamadas síncronas a través de muchos servicios.** La disponibilidad y la latencia se degradan de forma multiplicativa.
- **Cuando una biblioteca compartida del modelo de dominio es obligatoria para cada servicio.** Reemplázala con contratos por servicio y lectores tolerantes.

## Patrones relacionados

- [Arquitectura de microservicios](../arquitectura-de-microservicios/): el diseño que se pretendía; un monolito distribuido es microservicios sin la independencia.
- [Monolito modular](../monolito-modular/): la alternativa sana que conserva las fronteras modulares sin los costes de la red, y un buen punto de partida.
- [Base de datos compartida](../base-de-datos-compartida/): el estilo de integración que con más frecuencia mantiene unido a un monolito distribuido.
- [Base de datos por servicio](../base-de-datos-por-servicio/): la regla de propiedad de los datos que quita el acoplamiento más fuerte.
- [Nanoservicios](../nanoservicios/): el fallo relacionado de dividir de forma demasiado fina; a menudo una causa de servicios conversadores y acoplados, pero definida por el tamaño y no por el acoplamiento.
- [Contexto delimitado](../contexto-delimitado/): la herramienta del diseño guiado por el dominio para trazar fronteras de servicio que coincidan con las capacidades de negocio.
- [Contratos dirigidos por el consumidor](../contratos-dirigidos-por-el-consumidor/): verifica la compatibilidad entre servicios publicados de forma independiente sin pruebas de extremo a extremo al unísono.
- [Aplicación higuera estranguladora](../aplicación-higuera-estranguladora/): el enfoque de migración incremental que evita construir un monolito distribuido en un solo gran paso.

## Referencias y lecturas adicionales

- Sam Newman, *Monolith to Microservices: Evolutionary Patterns to Transform Your Monolith*, O'Reilly Media, 2019. Habla del monolito distribuido y de cómo descomponer sin crear uno. <https://samnewman.io/books/monolith-to-microservices/>
- Sam Newman, *Building Microservices: Designing Fine-Grained Systems*, 2.ª edición, O'Reilly Media, 2021. Los tipos de acoplamiento, la capacidad de despliegue independiente y el ocultamiento de información entre servicios. <https://samnewman.io/books/building_microservices_2nd_edition/>
- Chris Richardson, *Microservices Patterns: With Examples in Java*, Manning, 2018. La base de datos por servicio, las sagas, la bandeja de salida transaccional y la descomposición por capacidad de negocio. <https://www.manning.com/books/microservices-patterns>
- Chris Richardson, «Pattern: Shared database», microservices.io. <https://microservices.io/patterns/data/shared-database.html>
- James Lewis y Martin Fowler, «Microservices», martinfowler.com, 2014. <https://martinfowler.com/articles/microservices.html>
- Martin Fowler, «MonolithFirst», martinfowler.com, 2015. <https://martinfowler.com/bliki/MonolithFirst.html>
- Nicole Forsgren, Jez Humble y Gene Kim, *Accelerate: The Science of Lean Software and DevOps*, IT Revolution Press, 2018. Relaciona la arquitectura poco acoplada y el despliegue independiente con el desempeño en la entrega.
- Matthew Skelton y Manuel Pais, *Team Topologies*, IT Revolution Press, 2019. Alinear las fronteras de los equipos con las fronteras de los servicios.
- Wikipedia, «Fallacies of distributed computing». <https://en.wikipedia.org/wiki/Fallacies_of_distributed_computing>
