---
title: Arquitectura de microservicios
slug: arquitectura-de-microservicios
category: architecture
kind: pattern
summary: Construye una aplicación como un conjunto de servicios pequeños, cada uno dueño de una capacidad de negocio y de sus propios datos, que los equipos pueden desplegar de forma independiente.
aliases:
  - Microservicios
  - Microservice Architecture
  - Microservices
tags:
  - architecture-style
  - distributed-systems
  - independent-deployment
  - team-topology
related:
  - monolito-modular
  - arquitectura-monolítica
  - arquitectura-orientada-a-servicios
  - base-de-datos-por-servicio
  - pasarela-de-api
  - descomposición-por-capacidad-de-negocio
  - monolito-distribuido
  - aplicación-higuera-estranguladora
---
# Arquitectura de microservicios

## Resumen

Una arquitectura de microservicios divide una aplicación en un conjunto de servicios pequeños, cada uno construido alrededor de una capacidad de negocio, dueño de sus propios datos y desplegable por su cuenta. Los servicios se comunican por la red mediante APIs o eventos bien definidos, y normalmente un solo equipo es dueño de cada uno. Ganas entrega y escalamiento independientes por capacidad; lo pagas con el costo completo de un sistema distribuido.

## También conocido como

Microservicios. El artículo de 2014 de James Lewis y Martin Fowler popularizó el término y sus características habituales.

## Intención

Dejar que varios equipos desarrollen, desplieguen y escalen partes de un producto de forma independiente, trazando fronteras firmes alrededor de las capacidades de negocio y haciendo de la red la única forma de cruzarlas.

## Problema

Un minorista en línea empezó con una aplicación y una base de datos. Cinco años y ochenta ingenieros después, la aplicación creció hasta contener el código de doce equipos. Sale una publicación cada dos semanas porque eso es lo que tarda coordinar los cambios de doce equipos, correr una suite de pruebas de 90 minutos y obtener la aprobación. Una vez, un error en el código de recomendaciones tumbó el proceso de pago. El equipo de búsqueda quiere escalar su indexación, que consume mucho CPU, por separado del flujo de pedidos, pero no puede, porque se publican como un solo proceso. El equipo de pagos debe pasar una auditoría de cumplimiento más estricta que todos los demás, y toda la base de código cae dentro de su alcance.

A los equipos no les falta habilidad. Les falta independencia. La publicación de cada equipo depende de la de todos los demás, cada componente comparte el mismo dominio de fallas y cada decisión de escalamiento se toma para toda la aplicación a la vez. Dividir el código en módulos ayudó con la legibilidad (ver [Monolito modular](../monolito-modular/)), pero no con las publicaciones, el escalamiento ni el radio de impacto.

## Contexto y fuerzas

- **Autonomía de los equipos.** Muchos equipos quieren publicar según su propio calendario sin un tren de publicaciones. La [ley de Conway](https://en.wikipedia.org/wiki/Conway%27s_law) dice que tu arquitectura reflejará tu estructura de comunicación de todos modos.
- **Distintas necesidades de escalamiento y confiabilidad.** La búsqueda, el pago y los informes tienen perfiles de carga y de disponibilidad muy distintos.
- **Aislamiento de fallas.** Una fuga de memoria en una capacidad no debería tumbar a otra.
- **Ajuste de la tecnología.** A veces una capacidad se beneficia de un lenguaje, un runtime o un almacén de datos distinto.
- **La distribución es cara.** Las llamadas de red fallan, agregan latencia y no pueden compartir una transacción de base de datos. Aplican todas las [falacias de la computación distribuida](https://en.wikipedia.org/wiki/Fallacies_of_distributed_computing).
- **Madurez operativa.** Decenas de desplegables necesitan despliegue automatizado, monitoreo, rastreo y responsables de guardia.

## Solución

Descompón la aplicación por capacidad de negocio o por subdominio del diseño guiado por el dominio (ver [Descomposición por capacidad de negocio](../descomposición-por-capacidad-de-negocio/) y [Descomposición por subdominio](../descomposición-por-subdominio/)), y haz de cada pieza un servicio que se despliega por separado. Lewis y Fowler enumeran las características comunes:

- **Componentización mediante servicios.** Los servicios, no las bibliotecas, son la unidad de composición, así que se pueden reemplazar y desplegar de forma independiente.
- **Organizados alrededor de capacidades de negocio.** Cada servicio cubre de punta a punta su capacidad, desde la API hasta el almacenamiento, y su dueño es un equipo multifuncional.
- **Productos, no proyectos.** El equipo que construye un servicio lo opera.
- **Extremos inteligentes y tuberías tontas.** La lógica de negocio vive en los servicios; la comunicación usa HTTP simple o un intermediario de mensajes ligero, no un bus inteligente.
- **Gobernanza y gestión de datos descentralizadas.** Cada servicio elige lo que le conviene y es dueño de sus datos ([Base de datos por servicio](../base-de-datos-por-servicio/)).
- **Automatización de la infraestructura.** La entrega continua es un requisito previo, no una ocurrencia tardía.
- **Diseño para la falla.** Cualquier llamada remota puede fallar, así que los tiempos de espera, los reintentos y los [Interruptores automáticos](../interruptor-automático/) son equipo estándar.
- **Diseño evolutivo.** Se espera que los servicios se dividan, se fusionen y se reemplacen.

Los participantes son:

- **Servicios**: cada uno es un proceso desplegable con su propia API y su almacén de datos privado.
- **Pasarela de API** o [Backends para frontends](../backends-para-frontends/): un solo punto de entrada para los clientes que enruta y agrega (ver [Pasarela de API](../pasarela-de-api/)).
- **Canales de comunicación**: HTTP o gRPC síncronos para las consultas, y eventos asíncronos para propagar los cambios (ver [Arquitectura dirigida por eventos](../arquitectura-dirigida-por-eventos/)).
- **Plataforma**: descubrimiento de servicios, configuración, pipelines de despliegue, observabilidad y a menudo una [Malla de servicios](../malla-de-servicios/).

La diferencia crucial con la [Arquitectura orientada a servicios](../arquitectura-orientada-a-servicios/) es el alcance y la intención. SOA integra los sistemas de una empresa para reutilizarlos, a menudo mediante infraestructura central y modelos compartidos. Los microservicios descomponen un producto para poder desplegar de forma independiente, empujan la lógica a los extremos y rechazan las bases de datos compartidas. La diferencia crucial con un [Monolito modular](../monolito-modular/) es que las fronteras de los módulos se imponen con fronteras de proceso y de red, lo que compra despliegue independiente y aislamiento, y cuesta todo lo que viene con la distribución.

## Estructura

```mermaid
flowchart LR
    Client[Web and mobile clients] --> GW[API gateway]
    GW --> Cat[Catalog service]
    GW --> Ord[Order service]
    GW --> Pay[Payment service]
    Cat --> CatDB[(Catalog DB)]
    Ord --> OrdDB[(Order DB)]
    Pay --> PayDB[(Payment DB)]
    Ord -- HTTP: reserve stock --> Inv[Inventory service]
    Inv --> InvDB[(Inventory DB)]
    Ord -- OrderPlaced event --> Bus[(Event broker)]
    Bus --> Pay
    Bus --> Ship[Shipping service]
    Ship --> ShipDB[(Shipping DB)]
```

Los clientes hablan con la pasarela, que enruta hacia los servicios. Cada servicio es dueño de su base de datos, y ningún servicio lee las tablas de otro. El servicio de pedidos hace una llamada síncrona cuando necesita una respuesta ahora (¿puedo reservar estas existencias?) y publica un evento cuando anuncia un hecho (se realizó un pedido). Pagos y envíos reaccionan al evento según su propio calendario. Cada caja es un artefacto que se construye y despliega por separado, y que normalmente corre como varias instancias detrás de un balanceador de carga.

## Ejemplo

Este TypeScript muestra el lado del servicio de pedidos: sus propios datos, un cliente tipado para el servicio de inventario con un tiempo de espera y una clave de idempotencia, y un evento publicado mediante una bandeja de salida. Usa solo módulos integrados de Node.js para mantenerse neutral respecto de los frameworks.

```typescript
import { randomUUID } from "node:crypto";

// --- Inventory service client: the only way into another service's data ---
export class InventoryUnavailableError extends Error {}
export class OutOfStockError extends Error {
  constructor(public readonly sku: string) { super(`Out of stock: ${sku}`); }
}

interface ReserveRequest { reservationId: string; lines: { sku: string; quantity: number }[] }

class InventoryClient {
  constructor(private readonly baseUrl: string) {}

  async reserve(request: ReserveRequest, deadline: AbortSignal): Promise<void> {
    let response: Response;
    try {
      response = await fetch(new URL("/v1/reservations", this.baseUrl), {
        method: "POST",
        headers: { "content-type": "application/json", "idempotency-key": request.reservationId },
        body: JSON.stringify(request),
        signal: AbortSignal.any([deadline, AbortSignal.timeout(800)]),
      });
    } catch (cause) {
      throw new InventoryUnavailableError("inventory did not respond", { cause });
    }
    if (response.status === 409) {
      const body = (await response.json()) as { sku: string };
      throw new OutOfStockError(body.sku);
    }
    if (!response.ok) throw new InventoryUnavailableError(`inventory returned ${response.status}`);
  }
}

// --- The order service's own persistence ---
interface Order {
  id: string;
  customerId: string;
  lines: { sku: string; quantity: number; unitPriceCents: number }[];
  status: "pending" | "confirmed" | "rejected";
}

interface OrderStore {
  // Saves the order and an outbox row atomically in the order service's database.
  saveWithEvent(order: Order, event: { type: string; payload: unknown }): Promise<void>;
}

// --- Application service ---
export class PlaceOrder {
  constructor(private readonly store: OrderStore, private readonly inventory: InventoryClient) {}

  async execute(customerId: string, lines: Order["lines"], deadline: AbortSignal): Promise<Order> {
    const order: Order = { id: randomUUID(), customerId, lines, status: "pending" };

    await this.inventory.reserve(
      { reservationId: order.id, lines: lines.map(({ sku, quantity }) => ({ sku, quantity })) },
      deadline,
    );

    const confirmed: Order = { ...order, status: "confirmed" };
    await this.store.saveWithEvent(confirmed, {
      type: "OrderPlaced",
      payload: {
        orderId: confirmed.id,
        customerId,
        totalCents: lines.reduce((s, l) => s + l.quantity * l.unitPriceCents, 0),
      },
    });
    return confirmed;
  }
}
```

El borde HTTP del servicio mapea los errores de dominio a códigos de estado e impone una fecha límite a la solicitud:

```typescript
import { createServer } from "node:http";

declare const store: OrderStore;
const placeOrder = new PlaceOrder(store, new InventoryClient(process.env.INVENTORY_URL ?? "http://inventory:8080"));

createServer(async (req, res) => {
  if (req.method !== "POST" || req.url !== "/v1/orders") {
    res.writeHead(404).end();
    return;
  }
  const chunks: Buffer[] = [];
  for await (const chunk of req) chunks.push(chunk as Buffer);
  const { customerId, lines } = JSON.parse(Buffer.concat(chunks).toString("utf8")) as {
    customerId: string;
    lines: Order["lines"];
  };

  try {
    const order = await placeOrder.execute(customerId, lines, AbortSignal.timeout(2_000));
    res.writeHead(201, { "content-type": "application/json" }).end(JSON.stringify(order));
  } catch (error) {
    if (error instanceof OutOfStockError) {
      res.writeHead(409, { "content-type": "application/json" }).end(JSON.stringify({ sku: error.sku }));
    } else if (error instanceof InventoryUnavailableError) {
      res.writeHead(503, { "retry-after": "5" }).end();
    } else {
      res.writeHead(500).end();
    }
  }
}).listen(8080);
```

Fíjate en lo que el código no hace. No hace joins contra las tablas de inventario, porque no puede: viven en otra base de datos de la que es dueño otro equipo. No llama a pagos ni a envíos, que reaccionan a `OrderPlaced`. Y no supone que la llamada a inventario tiene éxito. Si la escritura del pedido falla después de reservar las existencias, la reservación tiene que expirar o liberarse con una acción compensatoria, y por eso los flujos de trabajo que abarcan varios servicios normalmente se vuelven una [Saga](../saga/).

## Cuándo usarlo

- Varios equipos (como guía aproximada, más de dos o tres) trabajan en un solo producto y las publicaciones compartidas los frenan.
- Partes del sistema tienen necesidades claramente distintas de escalamiento, disponibilidad, seguridad o cumplimiento.
- Las fronteras del dominio se entienden bien, idealmente ya probadas como módulos en un monolito.
- Tienes, o vas a construir, la plataforma: despliegue automatizado, logs y métricas centralizados, [Rastreo distribuido](../rastreo-distribuido/) y responsables de guardia por servicio.
- Estás reemplazando de forma incremental un sistema heredado y puedes ir separando capacidades una por una con una [Aplicación higuera estranguladora](../aplicación-higuera-estranguladora/).

## Cuándo no usarlo

- Con un equipo pequeño, un producto nuevo o un dominio sin probar. Aplican los argumentos de Fowler de «Monolith First» y «Microservice Premium»: la sobrecarga domina hasta que el sistema es lo bastante complejo para necesitarla.
- Cuando las fronteras no están claras. Las fronteras equivocadas son mucho más caras de mover a través de una red que entre módulos, y producen un [Monolito distribuido](../monolito-distribuido/).
- Cuando la mayoría de las operaciones necesitan consistencia fuerte entre lo que serían varios servicios. Dividirlas impone sagas y consistencia eventual a problemas que resuelve una sola transacción.
- Cuando te falta madurez operativa. Sin despliegue automatizado ni observabilidad, veinte servicios significan veinte veces el trabajo pesado.
- Cuando la meta es solo organizar el código. Un [Monolito modular](../monolito-modular/) te da fronteras sin la red.
- Cuando te tienta hacer los servicios diminutos solo por hacerlo; eso lleva a los [Nanoservicios](../nanoservicios/).

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Los equipos despliegan de forma independiente y con frecuencia | Latencia de red, fallas parciales y reintentos por todas partes |
| Cada servicio escala y se dimensiona de forma independiente | No hay transacciones entre servicios; consistencia eventual y sagas |
| Las fallas quedan aisladas en un servicio, con patrones de resiliencia | Una inversión significativa en plataforma y operaciones |
| Propiedad clara; las bases de código pequeñas son más fáciles de entender | Los cambios transversales abarcan repositorios, equipos y publicaciones |
| Libertad para elegir la tecnología por servicio | Las pruebas y la depuración de punta a punta son mucho más difíciles |
| Los servicios se pueden reescribir o reemplazar de forma individual | Duplicación de datos, versionado de contratos y descubrimiento de servicios que gestionar |

La tensión central está entre la autonomía y el costo de la distribución. Cada beneficio viene de la frontera de proceso: despliegues independientes, escalamiento independiente, aislamiento de fallas. Cada costo también viene de ella: la red es lenta, poco confiable y sin transacciones. Los microservicios valen la pena cuando la escala de la organización hace de la coordinación el cuello de botella, que es un problema de personas tanto como técnico. Antes de ese punto, la «prima de microservicios» es pura sobrecarga. Empieza con módulos bien separados, extrae un servicio cuando una frontera específica tenga una razón específica para ser independiente, y mide si el tiempo de entrega mejora de verdad.

## Notas de implementación

- **Acierta primero con las fronteras.** Usa [Contextos delimitados](../contexto-delimitado/) y capacidades de negocio, no capas técnicas. Un «servicio de base de datos» o un «servicio de validación» es señal de un corte equivocado.
- **Sé dueño de tus datos.** Nada de tablas compartidas. Comparte los datos mediante APIs y eventos; acepta la duplicación donde haga falta, y usa la [Transferencia de estado transportada por eventos](../transferencia-de-estado-transportada-por-eventos/) para mantener frescas las copias.
- **Prefiere la colaboración asíncrona.** Las cadenas largas de llamadas síncronas multiplican la latencia y acoplan la disponibilidad. Donde tengas que llamar de forma síncrona, usa [Tiempo de espera](../tiempo-de-espera/), [Reintento](../reintento/) e [Interruptor automático](../interruptor-automático/), y propaga las fechas límite.
- **Publica de forma confiable.** Usa la [Bandeja de salida transaccional](../bandeja-de-salida-transaccional/) para que una escritura en la base de datos y su evento no puedan divergir.
- **Versiona los contratos y pruébalos.** Los [Contratos dirigidos por el consumidor](../contratos-dirigidos-por-el-consumidor/) detectan los cambios incompatibles antes del despliegue; el [Lector tolerante](../lector-tolerante/) evita que los consumidores se rompan con las adiciones.
- **Estandariza las partes aburridas.** Un [Chasis de microservicios](../chasis-de-microservicios/) o una [Plantilla de servicio](../plantilla-de-servicio/) le dan a cada servicio logs, métricas, verificaciones de salud y configuración de la misma forma.
- **Cuídate del monolito distribuido.** Si los servicios deben publicarse juntos, comparten una base de datos o se llaman entre sí de forma síncrona en cada solicitud, tienes los costos de ambos estilos y los beneficios de ninguno.

## Usos conocidos

- Amazon, Netflix y Uber han descrito arquitecturas orientadas a servicios o de microservicios a gran escala en charlas públicas y blogs de ingeniería.
- Netflix liberó como código abierto buena parte de sus primeras herramientas de microservicios, incluidos Eureka para el descubrimiento de servicios y Zuul para el enrutamiento en la pasarela.
- Una publicación de ingeniería de Amazon Prime Vídeo de 2023 describió cómo pasaron un servicio de monitoreo de componentes serverless distribuidos de vuelta a un solo proceso, reduciendo el costo, un recordatorio útil de que el estilo es una elección para cada sistema.
- Kubernetes, las mallas de servicios como Istio y Linkerd, y las herramientas de rastreo como OpenTelemetry forman buena parte de la plataforma común de microservicios de hoy.

## Patrones relacionados

- [Arquitectura monolítica](../arquitectura-monolítica/): la alternativa de un solo desplegable y el punto de partida habitual.
- [Monolito modular](../monolito-modular/): fronteras de módulo sin fronteras de red; un paso intermedio común.
- [Arquitectura orientada a servicios](../arquitectura-orientada-a-servicios/): el ancestro de integración empresarial, con infraestructura central y modelos compartidos.
- [Base de datos por servicio](../base-de-datos-por-servicio/): la regla de propiedad de los datos en el corazón del estilo.
- [Pasarela de API](../pasarela-de-api/): el punto de entrada único que esconde la topología de los servicios a los clientes.
- [Descomposición por capacidad de negocio](../descomposición-por-capacidad-de-negocio/): una técnica principal para encontrar las fronteras de los servicios.
- [Monolito distribuido](../monolito-distribuido/): el antipatrón de servicios que no pueden cambiar de forma independiente.
- [Aplicación higuera estranguladora](../aplicación-higuera-estranguladora/): cómo migra la mayoría de los equipos hacia los microservicios.

## Referencias y lecturas adicionales

- James Lewis y Martin Fowler, «Microservices: a definition of this new architectural term», martinfowler.com, 2014. <https://martinfowler.com/articles/microservices.html>
- Sam Newman, *Building Microservices: Designing Fine-Grained Systems*, 2.ª edición, O'Reilly Media, 2021. <https://www.oreilly.com/library/view/building-microservices-2nd/9781492034018/>
- Chris Richardson, *Microservices Patterns: With Examples in Java*, Manning, 2018. <https://www.manning.com/books/microservices-patterns>
- Chris Richardson, «Pattern: Microservice Architecture», microservices.io. <https://microservices.io/patterns/microservices.html>
- Martin Fowler, «MicroservicePremium», martinfowler.com, 2015. <https://martinfowler.com/bliki/MicroservicePremium.html>
- Martin Fowler, «Microservice Trade-Offs», martinfowler.com, 2015. <https://martinfowler.com/articles/microservice-trade-offs.html>
- Martin Fowler, «MonolithFirst», martinfowler.com, 2015. <https://martinfowler.com/bliki/MonolithFirst.html>
- Microsoft, «Microservices architecture style», Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/guide/architecture-styles/microservices>
- Wikipedia, «Microservices». <https://en.wikipedia.org/wiki/Microservices>
