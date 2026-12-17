---
title: Servicio de host abierto
slug: servicio-de-host-abierto
category: domain-driven-design
kind: pattern
summary: Dales a los muchos consumidores de un contexto delimitado un solo protocolo bien definido y documentado, en lugar de construir una integración a la medida para cada uno.
aliases:
  - OHS
  - Open Host Service
tags:
  - domain-driven-design
  - strategic-design
  - context-mapping
  - api-design
  - integration
related:
  - lenguaje-publicado
  - capa-anticorrupción
  - conformista
  - cliente-proveedor
  - mapa-de-contextos
  - versionado-de-api
  - lector-tolerante
  - pasarela-de-api
---
# Servicio de host abierto

## Resumen

Un servicio de host abierto es un protocolo que un contexto delimitado abre a todos los que necesitan integrarse con él: un conjunto documentado y estable de operaciones y formas de datos, diseñado para los consumidores y mantenido aparte del modelo interno. En lugar de escribir un traductor único para cada consumidor nuevo, el equipo de río arriba mantiene una sola interfaz pública y la amplía cuando una necesidad nueva es común a muchos. Es la respuesta de río arriba a «todos quieren nuestros datos», y combina de forma natural con un [Lenguaje publicado](../lenguaje-publicado/).

## También conocido como

OHS (Open Host Service), sobre todo en los diagramas del [Mapa de contextos](../mapa-de-contextos/), donde se escribe como etiqueta en el extremo de río arriba de una relación.

## Intención

Hacer que sea barato integrarse con un [Contexto delimitado](../contexto-delimitado/) definiendo un solo protocolo público que atienda a todos los consumidores, mientras el modelo interno queda libre de evolucionar detrás de él.

## Problema

Imagina un equipo de inventario en una empresa minorista en crecimiento. Al principio, la tienda en línea necesita los niveles de existencias, así que el equipo de inventario agrega un endpoint con la forma exacta de lo que pide la tienda. Luego el sistema del almacén quiere eventos de reservación, así que agregan un tópico de mensajes con campos nombrados como le gusta al equipo del almacén. Luego la integración con el marketplace quiere un archivo nocturno. Luego finanzas quiere datos de valuación mediante una vista de la base de datos.

Dos años después, el equipo de inventario mantiene siete integraciones, cada una con sus propias formas de datos, convenciones de nombres y rarezas. Cada refactorización interna rompe alguna. Cada consumidor nuevo significa otro traductor a la medida y otra reunión. Peor aún, varios consumidores leen directamente las tablas internas, así que el equipo no puede renombrar una columna sin un congelamiento de cambios entre departamentos.

Cada integración tenía sentido por sí sola. Juntas convirtieron el modelo de inventario en una carga compartida que nadie puede cambiar. Lo que el equipo necesita es una sola puerta de entrada: un protocolo diseñado una vez, para todos, que oculte el modelo interno y cambie con un calendario conocido.

## Contexto y fuerzas

- **Muchos consumidores, necesidades parecidas.** Cuando tres o más equipos necesitan aproximadamente las mismas capacidades, las integraciones a la medida multiplican el trabajo sin multiplicar el valor.
- **El modelo interno debe seguir evolucionando.** Si los consumidores se acoplan a las tablas o a las clases internas, el de río arriba pierde la capacidad de refactorizar su propio dominio.
- **Los consumidores quieren estabilidad.** Necesitan un contrato que cambie poco, de forma predecible y con aviso.
- **No toda solicitud merece un cambio de protocolo.** Una necesidad de verdad única de un consumidor puede manejarse mejor del lado de ese consumidor, por ejemplo, con su propia traducción.
- **Diseñar un protocolo público requiere cuidado.** Los nombres, la granularidad, el versionado y la documentación necesitan una atención deliberada que un endpoint rápido nunca recibe.
- **El acoplamiento a nivel de protocolo sigue siendo acoplamiento.** Un protocolo público es una promesa; romperla sale caro para todos.

## Solución

Define un protocolo que dé acceso a tu contexto delimitado como un conjunto de servicios. Ábrelo a todos los que necesiten integrarse. Cuando un consumidor nuevo tenga una necesidad, mejora y amplía el protocolo para que cubra el caso general, en lugar de agregar un camino privado. Cuando un consumidor tenga un requisito de verdad inusual, deja que ese consumidor use un traductor único de su lado en lugar de deformar el protocolo compartido.

El protocolo puede ser una API [REST](https://en.wikipedia.org/wiki/REST) o gRPC, un conjunto de flujos de eventos o ambos. La tecnología importa menos que tres propiedades: está diseñado para los consumidores, está separado del modelo interno y está documentado y versionado.

Los participantes son:

- **Contexto anfitrión**: el contexto delimitado de río arriba que es dueño de la lógica y los datos del dominio.
- **Protocolo público**: las operaciones y las formas de mensaje que usan los consumidores, a menudo expresadas en un [Lenguaje publicado](../lenguaje-publicado/) como un documento OpenAPI o AsyncAPI.
- **Mapeo del protocolo**: código dentro del anfitrión que traduce entre el modelo interno y las representaciones públicas. Es una capa anticorrupción orientada hacia fuera, que protege a los consumidores de tus detalles internos y a tus detalles internos de los consumidores.
- **Consumidores**: contextos de río abajo. Pueden conformarse al protocolo (consulta [Conformista](../conformista/)) o traducirlo mediante su propia [Capa anticorrupción](../capa-anticorrupción/).
- **Política de versionado**: las reglas sobre cómo cambia el protocolo, cuánto tiempo viven las versiones viejas y cómo se avisa a los consumidores.

Un servicio de host abierto es una idea estratégica a nivel de contexto. No es lo mismo que una [Pasarela de API](../pasarela-de-api/), que es un componente de infraestructura que enruta y asegura el tráfico hacia muchos servicios. Una pasarela puede estar al frente de un servicio de host abierto, pero la pasarela no hace que un protocolo esté bien diseñado.

## Estructura

```mermaid
flowchart LR
    subgraph Host["Inventory context (host)"]
        Domain["Internal model<br/>StockItem, Reservation, Bin"]
        Mapping["Protocol mapping"]
        Protocol["Public protocol v1<br/>REST + events"]
        Domain --> Mapping --> Protocol
    end
    Storefront["Storefront<br/>(conformist)"] --> Protocol
    Warehouse["Warehouse system<br/>(own ACL)"] --> Protocol
    Marketplace["Marketplace sync"] --> Protocol
    Finance["Finance reporting"] --> Protocol
```

Todos los consumidores llegan al contexto de inventario mediante el mismo protocolo público. Internamente el equipo puede dividir un `StockItem` en varios agregados, mover contenedores entre tablas o reescribir la lógica de reservaciones; mientras el mapeo del protocolo siga produciendo las mismas representaciones públicas, ningún consumidor lo nota. Cada consumidor decide luego de su lado si se conforma al protocolo o lo traduce.

## Ejemplo

El contexto de inventario tiene un modelo interno rico con contenedores de almacén y reservaciones. Su protocolo público expone una vista más simple y orientada a los consumidores: disponibilidad por SKU, con formas de recurso versionadas. El manejador usa los tipos estándar `Request` y `Response`, que funcionan en Node.js 18 y posteriores, Deno y Bun.

```typescript
// ----- Internal model: free to change -----
interface Bin {
  warehouseCode: string;
  binId: string;
  onHand: number;
  quarantined: boolean;
}

interface Reservation {
  orderId: string;
  quantity: number;
  expiresAt: Date;
}

class StockItem {
  constructor(
    readonly sku: string,
    private readonly bins: Bin[],
    private readonly reservations: Reservation[],
  ) {}

  sellableQuantity(at: Date): number {
    const onHand = this.bins.filter((b) => !b.quarantined).reduce((sum, b) => sum + b.onHand, 0);
    const reserved = this.reservations.filter((r) => r.expiresAt > at).reduce((sum, r) => sum + r.quantity, 0);
    return Math.max(0, onHand - reserved);
  }

  warehouses(): string[] {
    return [...new Set(this.bins.filter((b) => b.onHand > 0 && !b.quarantined).map((b) => b.warehouseCode))];
  }
}

interface StockRepository {
  findBySku(sku: string): Promise<StockItem | undefined>;
}

// ----- Public protocol v1: designed for consumers, documented, stable -----
export interface AvailabilityV1 {
  sku: string;
  available: number;
  status: "in_stock" | "low_stock" | "out_of_stock";
  shipsFrom: string[];
  asOf: string; // ISO 8601 timestamp
}

export interface ProblemV1 {
  type: string;
  title: string;
  status: number;
}

const LOW_STOCK_THRESHOLD = 5;

// ----- Protocol mapping: the only code that knows both shapes -----
function toAvailabilityV1(item: StockItem, at: Date): AvailabilityV1 {
  const available = item.sellableQuantity(at);
  return {
    sku: item.sku,
    available,
    status: available === 0 ? "out_of_stock" : available <= LOW_STOCK_THRESHOLD ? "low_stock" : "in_stock",
    shipsFrom: item.warehouses(),
    asOf: at.toISOString(),
  };
}

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": status < 400 ? "application/json" : "application/problem+json" },
  });
}

export function createInventoryHost(repository: StockRepository, clock: () => Date = () => new Date()) {
  return async function handle(request: Request): Promise<Response> {
    const url = new URL(request.url);
    const match = url.pathname.match(/^\/v1\/availability\/([A-Z0-9-]+)$/);
    if (request.method !== "GET" || !match) {
      return json({ type: "about:blank", title: "Not Found", status: 404 } satisfies ProblemV1, 404);
    }

    const item = await repository.findBySku(match[1]);
    if (!item) {
      return json({ type: "https://inventory.example.com/problems/unknown-sku", title: "Unknown SKU", status: 404 } satisfies ProblemV1, 404);
    }
    return json(toAvailabilityV1(item, clock()));
  };
}
```

Un consumidor usa el protocolo sin ver nunca los contenedores ni las reservaciones.

```typescript
const repository: StockRepository = {
  async findBySku(sku) {
    if (sku !== "TEE-BLK-M") return undefined;
    return new StockItem(
      sku,
      [
        { warehouseCode: "DAL1", binId: "A-14", onHand: 12, quarantined: false },
        { warehouseCode: "RNO2", binId: "C-02", onHand: 3, quarantined: true },
      ],
      [{ orderId: "ord_771", quantity: 9, expiresAt: new Date(Date.now() + 600_000) }],
    );
  },
};

const handle = createInventoryHost(repository);
const response = await handle(new Request("https://inventory.example.com/v1/availability/TEE-BLK-M"));
const availability = (await response.json()) as AvailabilityV1;
console.log(availability); // { sku: "TEE-BLK-M", available: 3, status: "low_stock", shipsFrom: ["DAL1"], ... }
```

Cuando el equipo de inventario introduce después la asignación por canal, cambia `StockItem` libremente. Si los marketplaces necesitan una disponibilidad que tome en cuenta la asignación, el equipo agrega un parámetro de consulta opcional `channel` a v1, porque es una necesidad general. Si solo un consumidor quiere un volcado crudo de los contenedores, el equipo dice que no y sugiere que ese consumidor se suscriba a los eventos y construya su propia vista.

## Cuándo usarlo

- Varios contextos de río abajo necesitan integrarse con el tuyo, y sus necesidades se traslapan de forma considerable.
- Tu modelo interno cambia rápido y necesitas una superficie estable para proteger a los consumidores de ese movimiento.
- Los consumidores han estado metiéndose en tu base de datos o en tus clases internas, y necesitas darles algo mejor.
- Eres un equipo de plataforma o de capacidad compartida cuyo trabajo es que otros se integren contigo.
- Quieres publicar tu interfaz para socios externos o para el público, donde no puedes coordinarte con cada consumidor.

## Cuándo no usarlo

- Tienes exactamente un consumidor y una relación de trabajo cercana con él. Un arreglo de [Asociación](../asociación/) o de [Cliente-proveedor](../cliente-proveedor/) con una interfaz a la medida es más barato.
- Los dos contextos están tan entrelazados que un pequeño modelo compartido funciona mejor; consulta [Núcleo compartido](../núcleo-compartido/).
- Tu modelo de dominio todavía se está descubriendo y cambia cada semana a nivel conceptual. Publicar un protocolo demasiado pronto congela los conceptos equivocados.
- Las necesidades de los consumidores están en profundo conflicto. Un protocolo que trata de servirles a todos se vuelve un compromiso inflado; considera interfaces separadas por audiencia, como en [Backends para frontends](../backends-para-frontends/).
- La integración en realidad no se necesita. [Caminos separados](../caminos-separados/) puede ser la respuesta honesta.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Una sola superficie de integración en lugar de una por consumidor | Diseñar un buen protocolo general requiere habilidad y tiempo |
| El modelo interno puede refactorizarse libremente detrás del protocolo | El mapeo del protocolo es código extra que mantener |
| Los consumidores obtienen estabilidad, documentación y versionado | Un protocolo general puede servir un poco peor a cada consumidor individual |
| Los consumidores nuevos se incorporan sin reuniones | Los cambios incompatibles se vuelven caros y requieren una política de versionado |
| Propiedad clara del contrato | La presión por agregar funcionalidades únicas puede inflar el protocolo con el tiempo |

La tensión central es la generalidad frente al ajuste. Entre más general el protocolo, a más consumidores sirve sin cambios, y con menos precisión sirve a cualquiera de ellos. Empuja demasiado hacia la generalidad y el protocolo se vuelve vago; cede ante cada consumidor y se vuelve un montón de casos especiales. La regla propia del patrón es una buena guía: amplía el protocolo para las necesidades comunes, y deja que un consumidor con una necesidad inusual traduzca de su propio lado.

## Notas de implementación

- **Separa los tipos públicos de los tipos internos.** Nunca serialices directamente las entidades del dominio. La capa de mapeo es lo que te permite cambiar uno sin el otro.
- **Versiona de forma explícita.** Pon la versión en la ruta, en un encabezado o en el tipo de medio, y publica una política de deprecación. Consulta [Versionado de API](../versionado-de-api/).
- **Haz que los cambios aditivos sean lo predeterminado.** Los campos opcionales nuevos y las operaciones nuevas no deberían romper a nadie, siempre que los consumidores sigan el enfoque del [Lector tolerante](../lector-tolerante/).
- **Documenta el protocolo como un lenguaje publicado.** Un documento OpenAPI o AsyncAPI, con ejemplos y formatos de error, convierte el protocolo de conocimiento tribal en un contrato. Los cuerpos de error estándar como los problem details de RFC 9457 ayudan.
- **Verifica con contratos dirigidos por el consumidor.** Los [Contratos dirigidos por el consumidor](../contratos-dirigidos-por-el-consumidor/) te dicen de qué partes del protocolo dependen de verdad los consumidores, lo que hace más seguras las decisiones de deprecación.
- **Ofrece eventos además de solicitudes.** Muchos consumidores quieren reaccionar a los cambios en lugar de consultar periódicamente. Publicar eventos de dominio (consulta [Evento de dominio](../evento-de-dominio/)) mediante el mismo protocolo documentado a menudo reduce la carga y el acoplamiento.
- **Cuidado con «un campo más».** Revisa los cambios al protocolo como revisarías la liberación de una biblioteca pública.

## Usos conocidos

- Las API web públicas de proveedores de pagos, mensajería y alojamiento de código (por ejemplo, las API REST de Stripe y GitHub) funcionan como servicios de host abierto: un solo protocolo documentado y versionado para cada cliente, mantenido aparte del almacenamiento interno.
- Los equipos de plataforma internos en organizaciones de microservicios suelen exponer una capacidad como identidad, inventario o precios mediante una sola API versionada y un flujo de eventos para todos los demás equipos.
- La guía de Microsoft sobre el análisis de dominio para microservicios usa el servicio de host abierto y el lenguaje publicado al describir cómo se integran los contextos delimitados.

## Patrones relacionados

- [Lenguaje publicado](../lenguaje-publicado/): el lenguaje documentado en el que suele hablar un servicio de host abierto; los dos se usan juntos a menudo.
- [Capa anticorrupción](../capa-anticorrupción/): la protección del de río abajo; un servicio de host abierto reduce cuánta traducción debe hacer una capa anticorrupción.
- [Conformista](../conformista/): un consumidor que adopta directamente el protocolo abierto; un buen protocolo hace que esa sea una elección segura.
- [Cliente-proveedor](../cliente-proveedor/): una relación donde las necesidades de un consumidor río abajo guían los planes de río arriba; un servicio de host abierto atiende por igual a muchos consumidores río abajo.
- [Mapa de contextos](../mapa-de-contextos/): donde la etiqueta OHS se pega al extremo de río arriba de las relaciones.
- [Pasarela de API](../pasarela-de-api/): infraestructura para enrutar y asegurar el tráfico; puede exponer un servicio de host abierto pero no reemplaza su diseño.
- [Versionado de API](../versionado-de-api/): la mecánica de hacer evolucionar el protocolo sin romper a los consumidores.
- [Lector tolerante](../lector-tolerante/): la disciplina del lado del consumidor que permite que el protocolo crezca de forma aditiva.

## Referencias y lecturas adicionales

- Eric Evans, *Domain-Driven Design: Tackling Complexity in the Heart of Software*, Addison-Wesley, 2003, capítulo 14, «Maintaining Model Integrity». <https://www.informit.com/store/domain-driven-design-tackling-complexity-in-the-heart-9780321125217>
- Eric Evans, *Domain-Driven Design Reference: Definitions and Pattern Summaries*, Domain Language, 2015. <https://www.domainlanguage.com/ddd/reference/>
- Vaughn Vernon, *Implementing Domain-Driven Design*, Addison-Wesley, 2013, capítulo 3, «Context Maps», y capítulo 13, «Integrating Bounded Contexts». <https://www.informit.com/store/implementing-domain-driven-design-9780321834577>
- Vlad Khononov, *Learning Domain-Driven Design*, O'Reilly Media, 2021, capítulo 4, «Integrating Bounded Contexts». <https://www.oreilly.com/library/view/learning-domain-driven-design/9781098100124/>
- Microsoft, «Using domain analysis to model microservices», Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/microservices/model/domain-analysis>
- DDD Crew, referencia y hoja de consulta de «Context Mapping». <https://github.com/ddd-crew/context-mapping>
- M. Nottingham, E. Wilde y S. Dalal, «Problem Details for HTTP APIs», RFC 9457, IETF, 2023. <https://www.rfc-editor.org/rfc/rfc9457>
- OpenAPI Initiative, «OpenAPI Specification». <https://spec.openapis.org/oas/latest.html>
- Martin Fowler, «TolerantReader», martinfowler.com, 2011. <https://martinfowler.com/bliki/TolerantReader.html>
