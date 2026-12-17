---
title: Transferencia de estado transportada por eventos
slug: transferencia-de-estado-transportada-por-eventos
category: distributed-systems
kind: pattern
summary: Publica eventos que llevan el estado relevante completo de una entidad que cambió, para que los consumidores mantengan su propia copia local y nunca necesiten llamar de vuelta al servicio de origen.
aliases:
  - ECST
  - Eventos gordos
  - Eventos de transferencia de estado
  - Event-Carried State Transfer
  - Fat events
  - State transfer events
tags:
  - distributed-systems
  - microservices
  - event-driven
  - data-replication
  - availability
related:
  - bandeja-de-salida-transaccional
  - evento-de-dominio
  - fuente-de-eventos
  - segregación-de-responsabilidades-de-comandos-y-consultas
  - vista-materializada
  - captura-de-datos-de-cambios
  - base-de-datos-por-servicio
  - desnormalización
---
# Transferencia de estado transportada por eventos

## Resumen

En la transferencia de estado transportada por eventos (ECST), un servicio que es dueño de ciertos datos publica un evento cada vez que esos datos cambian, y el evento lleva el nuevo estado en sí en lugar de solo un apuntador a él. Los consumidores guardan las partes que les interesan en una réplica local y leen directamente de ella. Ya no llaman al dueño en el momento de la solicitud, así que siguen funcionando cuando el dueño está lento o caído, a cambio de leer datos que pueden estar un poco desactualizados.

## También conocido como

ECST, eventos gordos (fat events), eventos de transferencia de estado (state transfer events). Martin Fowler nombró el patrón en su artículo de 2017 «What do you mean by 'Event-Driven'?», donde lo contrasta con Event Notification, Event Sourcing y CQRS.

## Intención

Permitir que los servicios usen datos de los que es dueño otro servicio sin consultas síncronas, replicando esos datos mediante eventos lo bastante autocontenidos para actualizar una copia local.

## Problema

Un servicio de pedidos necesita el nombre, la dirección de envío y el nivel de fidelización del cliente cada vez que crea un pedido, imprime una hoja de embalaje o calcula un descuento. El servicio de clientes es dueño de esos datos. El diseño directo es una llamada HTTP síncrona: en cada pedido, pregúntale al servicio de clientes por el cliente `cus-311`.

Esto funciona hasta que deja de funcionar. La disponibilidad del servicio de pedidos ahora está limitada por la disponibilidad del servicio de clientes: si clientes está caído por un despliegue, nadie puede hacer checkout. La latencia se acumula, porque cada pedido paga un viaje de ida y vuelta extra por la red. La carga también se acopla: un pico de ventas en pedidos se vuelve un pico de búsquedas de clientes, y el equipo de clientes tiene que escalar para un tráfico que no genera. Añade una docena más de consumidores (envíos, facturación, marketing, soporte) y el servicio de clientes se vuelve un punto caliente del que todos los demás equipos dependen en tiempo de ejecución.

Un primer paso hacia el desacoplamiento es publicar un evento delgado, `CustomerAddressChanged { customerId }`, cada vez que cambian los datos. Esto es Event Notification: el evento dice que algo pasó, y los consumidores interesados llaman de vuelta para obtener los detalles. Elimina el sondeo, pero la llamada de vuelta reintroduce exactamente la dependencia en tiempo de ejecución de la que intentabas escapar, y una ráfaga de eventos produce una ráfaga de llamadas de vuelta.

## Contexto y fuerzas

- **Cada servicio es dueño de sus datos.** Otros servicios no pueden leer su base de datos directamente (consulta [Base de datos por servicio](../base-de-datos-por-servicio/)).
- **El acoplamiento en tiempo de ejecución daña la disponibilidad.** Cada dependencia síncrona multiplica las probabilidades de fallo y añade latencia.
- **Muchos consumidores necesitan los mismos datos de referencia.** Los clientes, los productos y los precios se leen mucho con más frecuencia de lo que cambian.
- **La desactualización a menudo es tolerable.** Una dirección de envío con dos segundos de antigüedad está bien para una hoja de embalaje; un saldo de cuenta con dos segundos de antigüedad quizá no esté bien para un retiro.
- **Los esquemas de los eventos son contratos.** Poner más datos en un evento lo hace más útil y también más caro de cambiar.
- **Los consumidores se unen tarde.** Un servicio nuevo necesita el estado actual de todos los clientes existentes, no solo los cambios de ahora en adelante.

## Solución

Haz que el servicio de origen publique eventos que lleven el estado que necesitan los consumidores. Cuando un cliente cambia, publica un evento `CustomerUpdated` que incluya el ID del cliente, una versión que crece de forma monotónica y la instantánea actual completa de los campos que usan otros servicios: nombre, direcciones, nivel, y así sucesivamente. Usa la [Bandeja de salida transaccional](../bandeja-de-salida-transaccional/) o la [Captura de datos de cambios](../captura-de-datos-de-cambios/) para que cada cambio confirmado produzca un evento.

Cada consumidor se suscribe, mantiene una tabla local con la forma que necesita (una [Vista materializada](../vista-materializada/) de los datos de otro servicio) y actualiza esa tabla a partir de cada evento. Como el evento lleva una instantánea completa en lugar de un delta, un consumidor puede aplicarlo con un upsert simple y puede saltarse cualquier evento más antiguo que la versión que ya tiene. Las lecturas van a la tabla local, nunca en el origen.

Para quienes se unen tarde, dales a los consumidores una forma de obtener el estado actual completo: un tópico con compactación de registro que retenga el evento más reciente por clave (Apache Kafka lo admite), un extremo de exportación masiva o una reproducción del almacén de eventos.

Los participantes son:

- **Servicio de origen**: es dueño de los datos y publica un evento que lleva el estado en cada cambio.
- **Evento de estado**: el ID de la entidad, la versión y una instantánea de los campos compartidos.
- **Canal de eventos**: un tópico de [publicación-suscripción](https://en.wikipedia.org/wiki/Publish%E2%80%93subscribe_pattern), idealmente indexado y compactado por ID de entidad.
- **Réplica del consumidor**: un almacén local, propiedad del consumidor, que contiene solo los campos que ese consumidor necesita.
- **Lógica del consumidor**: lee la réplica durante el procesamiento normal de las solicitudes.

## Estructura

```mermaid
flowchart LR
    CS[Customer service] -->|commit + outbox| CDB[(Customer DB)]
    CS -->|CustomerUpdated, full snapshot, v7| T[[customers topic, compacted by ID]]
    T --> OS[Order service]
    T --> SS[Shipping service]
    OS -->|upsert if newer| OR[(Order DB: customer replica)]
    SS -->|upsert if newer| SR[(Shipping DB: address replica)]
    U[Checkout request] --> OS
    OS -->|local read| OR
```

El servicio de clientes confirma un cambio y publica un evento con la instantánea. Cada consumidor aplica la instantánea a su propia réplica, ignorando cualquier cosa más antigua que lo que ya tiene. Una solicitud de checkout se atiende por completo con el servicio de pedidos y su base de datos, sin tocar el servicio de clientes.

## Ejemplo

El servicio de clientes publica instantáneas autocontenidas, y el servicio de pedidos mantiene una réplica con solo los campos que necesita, protegida por una revisión de versión para que los eventos reentregados o fuera de orden no puedan hacerla retroceder.

```typescript
// Published contract, versioned independently of the customer service's tables.
interface CustomerUpdatedV1 {
  type: "CustomerUpdated";
  schemaVersion: 1;
  customerId: string;
  version: number; // increments on every change to this customer
  occurredAt: string;
  snapshot: {
    displayName: string;
    email: string;
    loyaltyTier: "standard" | "silver" | "gold";
    defaultShippingAddress: {
      line1: string;
      line2?: string;
      city: string;
      postalCode: string;
      country: string;
    } | null;
  };
}

interface QueryResult<R> { rows: R[]; rowCount: number | null }
interface SqlClient {
  query<R = unknown>(text: string, params?: unknown[]): Promise<QueryResult<R>>;
}

// Order service: a narrow local replica of customer data.
export class CustomerReplica {
  constructor(private readonly db: SqlClient) {}

  async apply(event: CustomerUpdatedV1): Promise<"applied" | "stale"> {
    const { customerId, version, snapshot } = event;
    const result = await this.db.query(
      `INSERT INTO customer_replica (customer_id, version, display_name, loyalty_tier, shipping_address)
       VALUES ($1, $2, $3, $4, $5)
       ON CONFLICT (customer_id) DO UPDATE
         SET version = EXCLUDED.version,
             display_name = EXCLUDED.display_name,
             loyalty_tier = EXCLUDED.loyalty_tier,
             shipping_address = EXCLUDED.shipping_address
       WHERE customer_replica.version < EXCLUDED.version`,
      [customerId, version, snapshot.displayName, snapshot.loyaltyTier, JSON.stringify(snapshot.defaultShippingAddress)],
    );
    return result.rowCount === 0 ? "stale" : "applied";
  }

  async find(customerId: string): Promise<OrderCustomerView | undefined> {
    const { rows } = await this.db.query<{
      display_name: string;
      loyalty_tier: OrderCustomerView["loyaltyTier"];
      shipping_address: OrderCustomerView["shippingAddress"];
    }>(
      `SELECT display_name, loyalty_tier, shipping_address FROM customer_replica WHERE customer_id = $1`,
      [customerId],
    );
    const row = rows[0];
    return row && { customerId, displayName: row.display_name, loyaltyTier: row.loyalty_tier, shippingAddress: row.shipping_address };
  }
}

interface OrderCustomerView {
  customerId: string;
  displayName: string;
  loyaltyTier: CustomerUpdatedV1["snapshot"]["loyaltyTier"];
  shippingAddress: CustomerUpdatedV1["snapshot"]["defaultShippingAddress"];
}
```

El servicio de pedidos se suscribe al tópico y usa la réplica en el checkout. Fíjate en que ningún camino del código llama al servicio de clientes.

```typescript
declare const orderDb: SqlClient;
declare function subscribe<T>(topic: string, handler: (event: T) => Promise<void>): void;

const customers = new CustomerReplica(orderDb);

subscribe<CustomerUpdatedV1>("customers", async (event) => {
  if (event.schemaVersion !== 1) return; // unknown future versions are handled by a newer deployment
  const outcome = await customers.apply(event);
  if (outcome === "stale") console.debug(`Ignored stale v${event.version} for ${event.customerId}`);
});

const discountByTier = { standard: 0, silver: 0.05, gold: 0.1 } as const;

export async function priceCheckout(customerId: string, subtotalCents: number) {
  const customer = await customers.find(customerId);
  if (!customer) {
    // The replica has not seen this customer yet (brand-new sign-up). Fail softly.
    return { subtotalCents, discountCents: 0, shipTo: null, note: "customer details pending" };
  }
  const discountCents = Math.round(subtotalCents * discountByTier[customer.loyaltyTier]);
  return { subtotalCents, discountCents, shipTo: customer.shippingAddress, note: null };
}
```

La protección por versión hace dos trabajos a la vez. Hace idempotente la actualización, así que un evento reentregado es inofensivo, y hace segura la entrega fuera de orden, porque una instantánea más antigua nunca puede sobrescribir una más nueva. Eso solo funciona porque cada evento lleva la instantánea completa; con deltas como «el nivel cambió a oro», un evento perdido o reordenado corrompería la réplica.

## Cuándo usarlo

- Varios servicios leen los mismos datos de referencia (clientes, productos, precios, configuración) mucho con más frecuencia de lo que cambian.
- Quieres que los consumidores sigan disponibles y rápidos cuando el servicio dueño está lento, desplegando o caído.
- Los consumidores pueden tolerar leer datos con segundos o minutos de desactualización.
- Los consumidores necesitan los datos con una forma distinta, o unidos con sus propios datos, algo que una réplica local hace fácil.
- Ya publicas eventos de forma fiable, por ejemplo, mediante una [Bandeja de salida transaccional](../bandeja-de-salida-transaccional/), y quieres sacarles más valor.

## Cuándo no usarlo

- Los consumidores deben leer el valor más reciente en el momento de decidir, como revisar un saldo de cuenta antes de un retiro o el inventario antes de sobrevender un artículo escaso. Pregúntale al dueño, o deja que el dueño tome la decisión.
- Los datos son grandes, cambian constantemente o los consumidores rara vez los leen. Replicarlos en todas partes cuesta más que la llamada ocasional.
- Los datos son sensibles (datos de pago, expedientes de salud). Copiarlos en muchas bases de datos amplía tu superficie de cumplimiento y de filtraciones; envía solo referencias y obtén los datos bajo demanda con autorización.
- Solo un consumidor lee los datos, de vez en cuando. Una llamada síncrona con una caché de [Caché lateral](../caché-lateral/) es más simple.
- No puedes invertir en gobernanza de esquemas. Los eventos gordos se vuelven un contrato muy compartido, y los cambios sin control rompen a muchos consumidores a la vez.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Elimina las llamadas en tiempo de ejecución al dueño, lo que mejora la disponibilidad y la latencia | Los consumidores leen datos eventualmente consistentes, posiblemente desactualizados |
| Protege al dueño de la carga de lectura que generan otros servicios | Los datos se duplican en muchos lugares, lo que consume almacenamiento y complica el borrado |
| Los consumidores dan a los datos la forma que necesitan y los unen de forma local | Los eventos se vuelven un contrato amplio que es más difícil de evolucionar que una API |
| Los eventos de instantánea con versiones son upserts simples e idempotentes | Quienes se unen tarde necesitan un camino de arranque (compactación, exportación o reproducción) |
| Funciona de forma natural con registros que pueden reproducirse | Los campos sensibles se filtran a sistemas que no los necesitan |

La tensión central está entre la autonomía y la frescura. Cada réplica permite que un consumidor actúe sin preguntarle a nadie, y cada réplica es una copia que va detrás de la verdad. Decide campo por campo: los datos que informan una decisión («envía a esta dirección», «muestra este nombre») se replican bien; los datos que son la decisión («hay suficiente dinero», «este asiento está libre») pertenecen a su dueño. Limita los eventos a los campos que los consumidores de verdad necesitan, para que el contrato siga siendo lo bastante pequeño para evolucionar.

## Notas de implementación

- **Prefiere instantáneas completas en lugar de deltas.** Las instantáneas hacen idempotentes y tolerantes al orden las actualizaciones, y permiten que un consumidor se recupere de un evento perdido con el siguiente.
- **Lleva una versión por entidad.** Un contador por entidad o la secuencia de confirmación del origen permite que los consumidores descarten los eventos desactualizados. Las marcas de tiempo de distintas máquinas no son fiables para esto.
- **Particiona por ID de entidad.** Las particiones indexadas mantienen en orden los eventos de una entidad, lo que reduce las actualizaciones desactualizadas a casos raros.
- **Planifica el arranque y la reconstrucción.** Un tópico con compactación de registro indexado por ID de entidad retiene el estado más reciente de cada entidad, así que un consumidor nuevo puede leerlo desde el principio. De otro modo, proporciona una exportación masiva.
- **Publica los borrados.** Envía un evento lápida cuando se borra una entidad, para que las réplicas la olviden. Esto importa para las regulaciones de privacidad que exigen el borrado.
- **Versiona el esquema.** Añade campos de forma compatible, nunca les cambies el propósito, y usa un registro de esquemas o pruebas de contrato entre productores y consumidores.
- **Expón la desactualización.** Registra cuándo se actualizó por última vez cada fila de la réplica y alerta cuando un consumidor se quede atrás del tópico.
- **Distínguela de sus vecinos.** Event Notification lleva solo un ID y espera llamadas de vuelta; ECST lleva el estado y no espera ninguna. La [Fuente de eventos](../fuente-de-eventos/) guarda los eventos como la fuente de verdad del dueño, mientras que los eventos de ECST son un flujo de replicación desde una base de datos convencional. La [Segregación de responsabilidades de comandos y consultas](../segregación-de-responsabilidades-de-comandos-y-consultas/) separa los modelos de lectura y escritura, a menudo dentro de un servicio; ECST distribuye los modelos de lectura entre servicios. Un [Evento de dominio](../evento-de-dominio/) describe algo que ocurrió en el negocio y puede ser delgado; un evento de ECST está diseñado para replicar estado y es gordo a propósito.

## Usos conocidos

- La compactación de registros de Apache Kafka está diseñada para este estilo: retiene el registro más reciente por clave para que los consumidores puedan restaurar el estado completo desde un tópico.
- Debezium y herramientas similares de captura de datos de cambios publican eventos de cambio a nivel de fila que incluyen la imagen posterior completa de la fila, que los servicios posteriores usan como eventos de transferencia de estado.
- Muchas organizaciones replican catálogos de productos, perfiles de clientes y precios hacia servicios posteriores mediante eventos que llevan el estado en Kafka o en servicios pub/sub en la nube, una práctica que se discute en el artículo de Fowler y en el trabajo de Kleppmann sobre el procesamiento de flujos.

## Patrones relacionados

- [Bandeja de salida transaccional](../bandeja-de-salida-transaccional/): publica los eventos de estado de forma atómica con el cambio que los causó.
- [Captura de datos de cambios](../captura-de-datos-de-cambios/): una forma alternativa de emitir el estado desde la base de datos del dueño.
- [Evento de dominio](../evento-de-dominio/): eventos de negocio que pueden ser delgados; los eventos de ECST son gordos por diseño.
- [Fuente de eventos](../fuente-de-eventos/): los eventos como sistema de registro, no como flujo de replicación.
- [Segregación de responsabilidades de comandos y consultas](../segregación-de-responsabilidades-de-comandos-y-consultas/): modelos de lectura separados; ECST los construye en otros servicios.
- [Vista materializada](../vista-materializada/): lo que en la práctica es la réplica de cada consumidor.
- [Base de datos por servicio](../base-de-datos-por-servicio/): la regla de propiedad de los datos que hace necesaria la replicación.
- [Desnormalización](../desnormalización/): el mismo intercambio de duplicación por velocidad de lectura, dentro de una base de datos.

## Referencias y lecturas adicionales

- Martin Fowler, «What do you mean by 'Event-Driven'?», martinfowler.com, 2017. El artículo que nombró el patrón. <https://martinfowler.com/articles/201701-event-driven.html>
- Martin Fowler, «Event Sourcing», martinfowler.com, 2005. <https://martinfowler.com/eaaDev/EventSourcing.html>
- Martin Fowler, «CQRS», martinfowler.com, 2011. <https://martinfowler.com/bliki/CQRS.html>
- Martin Kleppmann, *Designing Data-Intensive Applications*, O'Reilly, 2017, capítulo 11, «Stream Processing».
- Chris Richardson, *Microservices Patterns*, Manning, 2018. <https://www.manning.com/books/microservices-patterns>
- Documentación de Apache Kafka, «Log Compaction». <https://kafka.apache.org/documentation/#compaction>
- Documentación de Debezium, «Outbox Event Router». <https://debezium.io/documentation/reference/stable/transformations/outbox-event-router.html>
- Vaughn Vernon, *Implementing Domain-Driven Design*, Addison-Wesley, 2013, capítulo 8, «Domain Events». <https://www.informit.com/store/implementing-domain-driven-design-9780321834577>
- Wikipedia, «Event-driven architecture». <https://en.wikipedia.org/wiki/Event-driven_architecture>
