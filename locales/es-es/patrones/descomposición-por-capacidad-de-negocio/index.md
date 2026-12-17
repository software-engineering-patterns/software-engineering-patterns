---
title: Descomposición por capacidad de negocio
slug: descomposición-por-capacidad-de-negocio
category: microservices
kind: pattern
summary: Traza las fronteras de los servicios alrededor de las capacidades de negocio de la organización, para que cada servicio sea dueño de una cosa estable que hace el negocio.
aliases:
  - Descomposición basada en capacidades
  - Alineación con capacidades de negocio
  - Decompose by Business Capability
  - Capability-Based Decomposition
  - Business Capability Alignment
tags:
  - microservices
  - decomposition
  - architecture
  - business-architecture
related:
  - descomposición-por-subdominio
  - servicio-por-equipo
  - arquitectura-de-microservicios
  - base-de-datos-por-servicio
  - ley-de-conway
  - monolito-modular
  - aplicación-higuera-estranguladora
  - monolito-distribuido
---
# Descomposición por capacidad de negocio

## Resumen

Descomponer por capacidad de negocio significa que encuentras los servicios preguntando «¿qué hace este negocio?» en lugar de «¿qué hace este código?». Cada servicio implementa una capacidad de negocio, como la gestión de pedidos, el inventario o los pagos, y es dueño de sus datos y su comportamiento. Como las capacidades cambian mucho menos que los procesos, los organigramas o la tecnología, las fronteras resultantes tienden a quedarse donde están.

## También conocido como

Descomposición basada en capacidades (Capability-Based Decomposition), alineación con capacidades de negocio (Business Capability Alignment). Lewis y Fowler describen la misma idea como «organizados alrededor de capacidades de negocio» en su descripción de los microservicios de 2014.

## Intención

Darle a una [Arquitectura de microservicios](../arquitectura-de-microservicios/) fronteras de servicios estables, cohesivas y poco acopladas derivándolas del modelo de capacidades de negocio, para que la mayoría de los cambios de negocio caigan dentro de un solo servicio a cargo de un solo equipo.

## Problema

Una tienda en línea tiene un monolito de 600,000 líneas y quiere dividirlo en microservicios. La primera propuesta sale del código: un «servicio de base de datos», un «servicio de notificaciones», un «servicio de validación» y un «servicio de UI». Cada uno es una capa técnica. Entregar una funcionalidad tan simple como «permitir que la clientela elija un horario de entrega» ahora requiere cambios en el servicio de UI, el servicio de validación, el servicio de base de datos y probablemente el servicio de notificaciones, coordinados entre cuatro equipos y publicados juntos. La arquitectura se volvió distribuida, pero cada cambio todavía toca todo. Eso es un [Monolito distribuido](../monolito-distribuido/).

La segunda propuesta sale del proceso actual: un servicio por paso en el flujo de pago. Eso parece orientado al negocio, pero los procesos cambian constantemente. Cuando la tienda agrega la opción de comprar en línea y recoger en tienda, el «servicio del paso de entrega» deja de tener sentido, y las responsabilidades se reacomodan entre servicios que nunca se diseñaron para compartirlas.

Necesitas fronteras que sigan algo del negocio que rara vez cambie, para que cada servicio trate de una sola cosa, cambie por un solo conjunto de razones y pueda estar a cargo de un solo equipo.

## Contexto y fuerzas

- **Cohesión.** Las cosas que cambian juntas deberían vivir juntas, que es el [Principio de cierre común](../principio-de-cierre-común/) aplicado a los servicios.
- **Bajo acoplamiento.** Cada servicio debería poder cambiar y desplegarse sin coordinarse con otros.
- **Estabilidad.** Las fronteras son caras de mover una vez que tienen sus propias bases de datos, APIs y equipos.
- **Propiedad por equipos.** Los servicios deberían ser lo bastante pequeños para que un equipo los entienda por completo, y la estructura de los equipos tiende a reflejar la estructura del sistema (la [Ley de Conway](../ley-de-conway/)).
- **Alineación con el negocio.** Las personas gerentes de producto y las ingenieras deberían poder hablar de las mismas unidades.
- **Propiedad de los datos.** Cada servicio necesita una respuesta clara a «¿quién es la fuente de verdad de estos datos?».

## Solución

Modela las [capacidades de negocio](https://en.wikipedia.org/wiki/Capability_management_in_business) de la organización y crea un servicio por capacidad. Una capacidad de negocio es algo que hace un negocio para generar valor: qué hace, no cómo lo hace ni quién lo hace. Las capacidades normalmente se nombran como sustantivos o frases sustantivas: «Gestión del catálogo de productos», «Gestión de inventario», «Gestión de pedidos», «Procesamiento de pagos», «Entrega de envíos», «Atención a clientes».

Las capacidades forman una jerarquía. «Gestión de proveedores» se descompone en «Incorporación de proveedores», «Órdenes de compra» y «Facturación de proveedores». Eliges el nivel de la jerarquía que da servicios de un tamaño sensato, a menudo el segundo o el tercer nivel, y eres libre de dividir una capacidad después si crece demasiado para un equipo.

Los participantes son:

- **Mapa de capacidades**: un modelo jerárquico de lo que hace el negocio, construido con las partes interesadas del negocio. Es un artefacto de [arquitectura de negocio](https://en.wikipedia.org/wiki/Business_architecture), independiente del software.
- **Servicio**: implementa una capacidad (o una subcapacidad). Es dueño de los datos de la capacidad en su propio almacén, según la [Base de datos por servicio](../base-de-datos-por-servicio/), y expone una API con la forma de la capacidad.
- **Equipo**: es dueño de punta a punta de uno o más servicios alineados con capacidades.
- **Colaboraciones**: los procesos de negocio que abarcan varias capacidades, implementados como llamadas a APIs, eventos o sagas entre servicios.

El cambio crucial es que un proceso de negocio como «hacer un pedido» deja de ser un servicio. Se vuelve una colaboración entre los servicios de Pedidos, Inventario, Pagos y Envíos, cada uno haciendo su propia parte.

## Estructura

```mermaid
flowchart TB
    subgraph Map[Business capability map]
        C1[Product Catalog Management]
        C2[Inventory Management]
        C3[Order Management]
        C4[Payment Processing]
        C5[Shipment Delivery]
    end
    C1 --> S1[Catalog service]
    C2 --> S2[Inventory service]
    C3 --> S3[Order service]
    C4 --> S4[Payment service]
    C5 --> S5[Shipping service]
    S3 -- reserve stock --> S2
    S3 -- authorize payment --> S4
    S3 -- OrderPlaced event --> S5
```

El mapa de capacidades va primero y existe de forma independiente del software. Cada capacidad, en el nivel elegido, se mapea a un servicio que es dueño de sus datos. Los procesos que cruzan capacidades, como hacer un pedido, aparecen como flechas entre servicios: el servicio de Pedidos coordina, mientras que Inventario, Pagos y Envíos toman cada uno sus propias decisiones sobre sus propios datos.

## Ejemplo

La descomposición es una actividad de diseño, pero puedes codificar su resultado y mantenerlo honesto. El TypeScript de abajo describe el mapa de capacidades, declara qué servicio implementa qué capacidad y revisa dos reglas en la integración continua: cada capacidad tiene exactamente un servicio dueño, y ningún servicio se mete en los datos de otra capacidad. Luego muestra los contratos de servicio que resultan de la descomposición.

```typescript
type CapabilityId =
  | "catalog" | "inventory" | "orders" | "payments" | "shipping";

interface Capability {
  id: CapabilityId;
  name: string;
  owns: readonly string[]; // business entities this capability is the source of truth for
}

interface ServiceDeclaration {
  name: string;
  implements: readonly CapabilityId[];
  readsTablesOf: readonly CapabilityId[]; // detected by a schema-access scan
}

const capabilities: readonly Capability[] = [
  { id: "catalog", name: "Product Catalog Management", owns: ["Product", "Category"] },
  { id: "inventory", name: "Inventory Management", owns: ["StockLevel", "Reservation"] },
  { id: "orders", name: "Order Management", owns: ["Order", "OrderLine"] },
  { id: "payments", name: "Payment Processing", owns: ["Payment", "Refund"] },
  { id: "shipping", name: "Shipment Delivery", owns: ["Shipment", "Parcel"] },
];

export function checkDecomposition(
  caps: readonly Capability[],
  services: readonly ServiceDeclaration[],
): string[] {
  const problems: string[] = [];
  for (const cap of caps) {
    const owners = services.filter((s) => s.implements.includes(cap.id));
    if (owners.length !== 1) {
      problems.push(`${cap.name} is implemented by ${owners.length} services`);
    }
  }
  for (const service of services) {
    if (service.implements.length > 1) {
      problems.push(`${service.name} spans ${service.implements.join(", ")}; consider splitting`);
    }
    for (const foreign of service.readsTablesOf) {
      if (!service.implements.includes(foreign)) {
        problems.push(`${service.name} reads ${foreign} data directly; call its API instead`);
      }
    }
  }
  return problems;
}

// Contracts that follow from the decomposition: each speaks its own capability's language.
export interface InventoryApi {
  reserve(orderId: string, lines: { sku: string; quantity: number }[]): Promise<
    { status: "reserved"; reservationId: string } | { status: "insufficient"; skus: string[] }
  >;
  release(reservationId: string): Promise<void>;
}

export interface PaymentApi {
  authorize(orderId: string, amountCents: number, currency: string): Promise<
    { status: "authorized"; paymentId: string } | { status: "declined"; reason: string }
  >;
}

export class PlaceOrderHandler {
  constructor(
    private readonly inventory: InventoryApi,
    private readonly payments: PaymentApi,
    private readonly orders: { save(order: { id: string; status: string }): Promise<void> },
  ) {}

  async handle(orderId: string, lines: { sku: string; quantity: number }[], totalCents: number) {
    const stock = await this.inventory.reserve(orderId, lines);
    if (stock.status === "insufficient") return { ok: false, reason: `out of stock: ${stock.skus}` };

    const payment = await this.payments.authorize(orderId, totalCents, "USD");
    if (payment.status === "declined") {
      await this.inventory.release(stock.reservationId); // compensate
      return { ok: false, reason: payment.reason };
    }
    await this.orders.save({ id: orderId, status: "placed" });
    return { ok: true };
  }
}

// In CI:
const problems = checkDecomposition(capabilities, [
  { name: "catalog-service", implements: ["catalog"], readsTablesOf: ["catalog"] },
  { name: "inventory-service", implements: ["inventory"], readsTablesOf: ["inventory"] },
  { name: "order-service", implements: ["orders"], readsTablesOf: ["orders", "inventory"] },
  { name: "payment-service", implements: ["payments"], readsTablesOf: ["payments"] },
  { name: "shipping-service", implements: ["shipping"], readsTablesOf: ["shipping"] },
]);
if (problems.length > 0) throw new Error(problems.join("\n"));
// Fails: "order-service reads inventory data directly; call its API instead"
```

El servicio de pedidos es dueño de los pedidos y de nada más. Para revisar las existencias llama a la capacidad de inventario mediante su API, y la revisión atrapa el atajo de leer directamente las tablas de inventario, que es como las fronteras entre capacidades se erosionan en silencio. La lógica de hacer un pedido es una colaboración, con una acción compensatoria cuando falla el pago. Para procesos más largos esa colaboración crece hasta volverse una [Saga](../saga/).

## Cuándo usarlo

- Estás diseñando una arquitectura de microservicios nueva, o dividiendo un monolito, y necesitas un primer corte defendible de las fronteras de los servicios.
- La organización ya tiene, o puede producir rápido, un mapa de capacidades de negocio (común en empresas con una práctica de arquitectura de negocio).
- Quieres servicios y equipos alineados con la forma en que piensan las partes interesadas del negocio, para que las conversaciones de producto se mapeen a los servicios.
- Los procesos de negocio cambian seguido, y quieres fronteras que sobrevivan a los rediseños de procesos.
- Varios equipos necesitan trabajar en paralelo con una coordinación mínima.

## Cuándo no usarlo

- El negocio es joven y todavía está descubriendo qué hace. Las capacidades todavía no son estables; empieza con un [Monolito modular](../monolito-modular/) y extrae servicios después.
- El sistema es lo bastante pequeño para un equipo. Dividir cinco capacidades en cinco servicios para seis ingenieros compra sobre todo carga operativa.
- La parte difícil del dominio es un modelo complejo que cruza los nombres de las capacidades, como reglas de precios usadas en todas partes. La [Descomposición por subdominio](../descomposición-por-subdominio/), con su enfoque en los modelos y el lenguaje, encaja mejor.
- El mapa de capacidades lo produjo un consultor y nadie en el negocio lo reconoce. Un mapa que no refleja la realidad te da fronteras arbitrarias con etiquetas de apariencia oficial.
- Necesitas fronteras por razones técnicas (una integración con hardware, una zona de seguridad aislada). Esas son legítimas, pero no son capacidades.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Las fronteras son estables porque las capacidades cambian despacio | Construir un buen mapa de capacidades lleva tiempo y participación del negocio |
| Los servicios son cohesivos: la mayoría de los cambios caen en un servicio | Los nombres de las capacidades pueden esconder modelos internos muy distintos; una capacidad todavía puede necesitar dividirse |
| Se mapea de forma natural a la propiedad por equipos y a las conversaciones de negocio | Los procesos de negocio abarcan varios servicios, así que necesitas sagas, eventos y un diseño cuidadoso de las APIs |
| Anima a que cada servicio sea dueño de sus datos | Algunos datos (cliente, producto) los referencian casi todas las capacidades, lo que tienta a los equipos a compartirlos |
| Sobrevive a las reorganizaciones y los rediseños de procesos mejor que las divisiones basadas en procesos | Elegir el nivel correcto de la jerarquía de capacidades es una decisión de criterio sin fórmula |

La tensión central está entre la estabilidad y la fidelidad. Las capacidades son estables porque son abstractas: «Gestión de pedidos» existirá mientras el negocio venda cosas. La misma abstracción puede esconder la parte interesante. Dos capacidades pueden compartir un modelo tan intrincado que dividirlas vuelve distribuido cada cambio, y una capacidad puede esconder dos modelos muy distintos. Usa el mapa de capacidades para el primer corte, luego pon a prueba cada frontera contra el historial real de cambios y los modelos del dominio, y ajusta.

## Notas de implementación

- **Construye el mapa con el negocio.** Los talleres de capacidades con dueños de producto y personal de operaciones le ganan a un mapa dibujado solo por arquitectos.
- **Nombra las capacidades por el qué, no por el cómo.** «Procesamiento de pagos», no «Integración con Stripe». «Entrega de envíos», no «Proceso por lotes del almacén».
- **Empieza grueso.** Elige primero el nivel más alto de la jerarquía. Dividir un servicio después es más fácil que fusionar dos servicios cuyos datos ya divergieron.
- **Asígnale a cada entidad un dueño.** Cuando dos capacidades reclaman la misma entidad, normalmente quieren decir cosas distintas con ella (un producto en el catálogo frente a una unidad de existencias en el inventario). Dale a cada una su propio modelo y comparte solo los identificadores.
- **Explota tu historial de cambios.** Los archivos y las tablas que cambian juntos en los mismos commits pertenecen al mismo servicio. Usa los datos del control de versiones para validar la división propuesta.
- **Extrae de forma incremental.** Usa el enfoque de la [Aplicación higuera estranguladora](../aplicación-higuera-estranguladora/) para sacar una capacidad a la vez de un monolito.
- **Cuidado con las fronteras conversadoras.** Si dos servicios se llaman entre sí en casi cada solicitud, la frontera probablemente está en el lugar equivocado.

## Usos conocidos

- La bien documentada transición de Amazon de una aplicación de comercio monolítica a servicios a cargo de equipos pequeños se cita ampliamente como el ejemplo canónico de servicios alineados con capacidades.
- El artículo de Lewis y Fowler de 2014 sobre los microservicios lista «organizados alrededor de capacidades de negocio» como una característica que los define y lo usa para explicar la estructura de los equipos.
- La aplicación de referencia FTGO (Food to Go) de Chris Richardson en *Microservices Patterns* deriva sus servicios de Pedidos, Cocina, Entregas y Contabilidad de un análisis de capacidades de negocio.
- Los marcos de arquitectura de negocio como la BIZBOK Guide de la Business Architecture Guild y TOGAF de The Open Group tratan los mapas de capacidades como un artefacto central, lo que los hace un insumo disponible para el diseño de servicios en muchas empresas.

## Patrones relacionados

- [Descomposición por subdominio](../descomposición-por-subdominio/): la alternativa del diseño guiado por el dominio. Empieza por los modelos y el lenguaje del dominio en lugar de un mapa de capacidades; las dos a menudo producen fronteras parecidas y funcionan mejor juntas.
- [Servicio por equipo](../servicio-por-equipo/): asigna cada servicio alineado con una capacidad a un equipo.
- [Base de datos por servicio](../base-de-datos-por-servicio/): le da a cada capacidad sus propios datos, que es lo que hace real la frontera.
- [Ley de Conway](../ley-de-conway/): explica por qué la estructura de los equipos y las fronteras de los servicios deben coincidir.
- [Monolito modular](../monolito-modular/): las mismas fronteras de capacidades, impuestas como módulos dentro de un solo desplegable.
- [Aplicación higuera estranguladora](../aplicación-higuera-estranguladora/): la forma habitual de extraer capacidades de un sistema existente.
- [Monolito distribuido](../monolito-distribuido/): el antipatrón que obtienes cuando las fronteras siguen capas técnicas en su lugar.
- [Saga](../saga/): implementa los procesos de negocio que abarcan servicios de varias capacidades.

## Referencias y lecturas adicionales

- Chris Richardson, *Microservices Patterns*, Manning, 2018, capítulo 2, «Decomposition strategies». <https://www.manning.com/books/microservices-patterns>
- Chris Richardson, «Pattern: Decompose by business capability», microservices.io. <https://microservices.io/patterns/decomposition/decompose-by-business-capability.html>
- James Lewis y Martin Fowler, «Microservices», martinfowler.com, 2014. <https://martinfowler.com/articles/microservices.html>
- Zhamak Dehghani, «How to break a Monolith into Microservices», martinfowler.com, 2018. <https://martinfowler.com/articles/break-monolith-into-microservices.html>
- Sam Newman, *Building Microservices*, 2.ª edición, O'Reilly, 2021.
- Ulrich Homann, «A Business-Oriented Foundation for Service Orientation», Microsoft, 2006.
- Microsoft, «Using domain analysis to model microservices», Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/microservices/model/domain-analysis>
- Wikipedia, «Capability management in business». <https://en.wikipedia.org/wiki/Capability_management_in_business>
- Wikipedia, «Business architecture». <https://en.wikipedia.org/wiki/Business_architecture>
