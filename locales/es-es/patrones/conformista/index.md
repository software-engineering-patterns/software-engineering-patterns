---
title: Conformista
slug: conformista
category: domain-driven-design
kind: pattern
summary: Cuando un equipo aguas arriba no se va a adaptar a ti y la traducción cuesta más de lo que ahorra, adopta a propósito el modelo aguas arriba como propio y dedica tu esfuerzo a otra cosa.
aliases:
  - Conformist
tags:
  - domain-driven-design
  - strategic-design
  - context-mapping
  - integration
related:
  - capa-anticorrupción
  - cliente-proveedor
  - servicio-de-host-abierto
  - lenguaje-publicado
  - mapa-de-contextos
  - contexto-delimitado
  - caminos-separados
  - núcleo-compartido
---
# Conformista

## Resumen

Un conformista es un equipo aguas abajo que adopta deliberadamente el modelo de un sistema aguas arriba como propio, sin una capa de traducción. El equipo aguas arriba no tiene razones ni capacidad para atender las necesidades del equipo aguas abajo, así que el equipo aguas abajo deja de pelear contra el modelo aguas arriba y construye directamente sobre él. Cambia libertad de diseño por simplicidad y velocidad, y es una elección que registras en el [Mapa de contextos](../mapa-de-contextos/) en lugar de algo que simplemente te pasa.

## Intención

Eliminar el coste de traducir entre dos modelos cuando el modelo aguas arriba es lo bastante bueno para tus propósitos y no puedes influir en él, aceptando los conceptos, los nombres y la estructura de aguas arriba como el lenguaje de tu propio [Contexto delimitado](../contexto-delimitado/).

## Problema

Supón que diriges un equipo pequeño que construye un portal de devoluciones para una tienda en línea. Los pedidos, las líneas de artículo, los envíos y los reembolsos viven todos en una gran plataforma de comercio que pertenece a otro departamento, o que se le compró a un proveedor. Esa plataforma expone una API con su propio vocabulario: un `Order` tiene `fulfillments`, cada fulfillment tiene `fulfillment_line_items`, y un reembolso es una `transaction` de tipo `refund` adjunta al pedido.

Tu equipo bosqueja un modelo más limpio: un agregado `Return` con `ReturnLines`, un `Parcel` y un `Reimbursement`. Para usarlo, tendrías que traducir cada pedido entrante y cada reembolso saliente entre los dos modelos. Estimas semanas de código de mapeo, más pruebas, más mantenimiento continuo cada vez que la plataforma añada un campo.

Le pides al equipo de la plataforma que añada un concepto de «devolución» a su API. Se niegan con cortesía: atienden a docenas de consumidores, tu portal es uno menor y su hoja de ruta está llena para el próximo año. Si es un producto de un proveedor, ni siquiera consigues una reunión.

Ahora enfrentas una decisión real. Puedes construir una [Capa anticorrupción](../capa-anticorrupción/) y ser dueño de tu modelo, o puedes aceptar que, para un portal de devoluciones, la visión de la plataforma sobre los pedidos y los reembolsos es perfectamente adecuada y simplemente usarla. La segunda opción es el patrón conformista.

## Contexto y fuerzas

- **La relación va en un solo sentido.** El equipo aguas arriba no depende de ti y no tiene incentivo para cambiar por ti. Una relación [Cliente-proveedor](../cliente-proveedor/), donde tus necesidades dan forma a su hoja de ruta, no está disponible.
- **La traducción es cara.** Una capa de traducción es código que debes escribir, probar y mantener al paso de cada cambio aguas arriba. Solo vale la pena cuando tu propio modelo te da algo.
- **El modelo aguas arriba puede ser bueno.** Las plataformas maduras a menudo codifican años de conocimiento del dominio. Su modelo puede ser mejor que lo que tu equipo inventaría en un trimestre.
- **Tu contexto puede no ser estratégico.** Si el sistema aguas abajo es una capacidad de apoyo o genérica, un modelo hecho a la medida rara vez es donde está tu ventaja competitiva.
- **La conformidad se extiende.** Una vez que adoptas los conceptos de aguas arriba, aparecen en tu esquema de base de datos, en las etiquetas de la interfaz y en las conversaciones. Cambiar de opinión después es costoso.
- **Los cambios de aguas arriba pasan a ser tus cambios.** Sin una capa de traducción, cada cambio incompatible aguas arriba se propaga directo a tu código.

## Solución

Elige, de forma explícita, adoptar el modelo aguas arriba en tu contexto delimitado. Usa los nombres de entidades, los identificadores y las relaciones de aguas arriba como tu propio [Lenguaje ubicuo](../lenguaje-ubicuo/) para las partes del dominio que comparten. Escribe tu propia lógica encima de ese modelo en lugar de inventar uno paralelo.

La conformidad puede ser total o parcial. En la conformidad total, tus tipos de dominio son los tipos de aguas arriba (a menudo generados a partir del esquema aguas arriba). En la conformidad parcial, adoptas el modelo aguas arriba para los conceptos compartidos y conservas tu propio modelo solo para los conceptos que el de aguas arriba no tiene en absoluto, como el motivo de una devolución o el resultado de una inspección.

Los participantes son:

- **Contexto de aguas arriba**: es dueño del modelo y lo publica, a menudo mediante un [Servicio de host abierto](../servicio-de-host-abierto/) y a veces con un [Lenguaje publicado](../lenguaje-publicado/).
- **Contexto conformista de aguas abajo**: consume directamente el modelo aguas arriba y lo extiende solo con los conceptos que le faltan al de aguas arriba.
- **Cliente delgado**: un módulo pequeño que se encarga de las preocupaciones de transporte (autenticación, paginación, reintentos) sin renombrar ni reformar los datos.
- **Entrada en el mapa de contextos**: un registro escrito de que esta relación es conformista, por qué y qué motivaría reconsiderarla.

Evans plantea la elección como una válvula de alivio: cuando el de aguas arriba no te va a encontrar a medio camino y una capa anticorrupción no se justifica, conformarse elimina la complejidad de la traducción al precio de dejar que el de aguas arriba dé forma a tu diseño. La palabra clave es deliberado. Los equipos se deslizan hacia la conformidad todo el tiempo; el patrón trata de elegirla con los ojos abiertos.

## Estructura

```mermaid
flowchart LR
    subgraph Upstream["Commerce platform (upstream)"]
        API["Orders API<br/>Order, Fulfillment, Transaction"]
    end
    subgraph Downstream["Returns portal (conformist)"]
        Client["Thin client<br/>auth, paging, retries"]
        Logic["Return logic<br/>uses Order, Fulfillment as-is"]
        Own["Own concepts<br/>ReturnReason, Inspection"]
    end
    API -- "upstream model, unchanged" --> Client
    Client --> Logic
    Own --> Logic
```

Los datos fluyen desde la API de aguas arriba a través de un cliente delgado que se encarga solo del transporte. La lógica de devoluciones trabaja directamente sobre los tipos de aguas arriba. Los únicos tipos que diseña el propio equipo aguas abajo son los de los conceptos que el de aguas arriba no modela en absoluto. Contrasta esto con una capa anticorrupción, donde un traductor se ubicaría entre el cliente y la lógica y reformaría cada tipo.

## Ejemplo

El portal de devoluciones se conforma con el modelo de pedidos de la plataforma de comercio. Reutiliza los tipos de la plataforma (aquí declarados a mano; en la práctica los generarías a partir del documento OpenAPI de la plataforma) y añade solo lo que le falta a la plataforma.

```typescript
// Upstream types, mirrored exactly. Field names stay in the platform's snake_case on purpose.
export interface PlatformLineItem {
  id: number;
  sku: string;
  title: string;
  quantity: number;
  price: string; // decimal string, as the platform sends it
}

export interface PlatformFulfillment {
  id: number;
  status: "pending" | "success" | "cancelled" | "failure";
  line_items: PlatformLineItem[];
  created_at: string;
}

export interface PlatformOrder {
  id: number;
  name: string; // human order number, for example "#1042"
  currency: string;
  fulfillments: PlatformFulfillment[];
}

export interface PlatformRefundRequest {
  order_id: number;
  note: string;
  refund_line_items: { line_item_id: number; quantity: number; restock_type: "return" | "no_restock" }[];
}

// Thin client: transport only, no renaming or reshaping.
export class CommercePlatformClient {
  constructor(private readonly baseUrl: string, private readonly token: string) {}

  async getOrder(orderId: number): Promise<PlatformOrder> {
    return this.request<PlatformOrder>(`/orders/${orderId}`);
  }

  async createRefund(refund: PlatformRefundRequest): Promise<{ id: number }> {
    return this.request<{ id: number }>(`/orders/${refund.order_id}/refunds`, {
      method: "POST",
      body: JSON.stringify({ refund }),
    });
  }

  private async request<T>(path: string, init: RequestInit = {}): Promise<T> {
    const response = await fetch(`${this.baseUrl}${path}`, {
      ...init,
      headers: { "content-type": "application/json", authorization: `Bearer ${this.token}` },
      signal: AbortSignal.timeout(5_000),
    });
    if (!response.ok) throw new Error(`Commerce platform responded ${response.status} for ${path}`);
    return (await response.json()) as T;
  }
}
```

La lógica de aguas abajo habla el lenguaje de la plataforma. Solo los conceptos que la plataforma no tiene, el motivo de la devolución y el resultado de la inspección, los diseña el equipo de devoluciones.

```typescript
// Concepts the upstream does not model: these are ours.
export type ReturnReason = "damaged" | "wrong_item" | "no_longer_needed" | "size_issue";
export type InspectionOutcome = "resellable" | "damaged_in_transit" | "customer_damage";

export interface ReturnRequest {
  orderId: number;
  lineItemId: number; // the platform's identifier, used as-is
  quantity: number;
  reason: ReturnReason;
}

export class ReturnWindowClosedError extends Error {}

const RETURN_WINDOW_DAYS = 30;

export class ReturnsService {
  constructor(private readonly platform: CommercePlatformClient, private readonly now: () => Date = () => new Date()) {}

  async approveReturn(request: ReturnRequest, inspection: InspectionOutcome): Promise<{ refundId: number }> {
    const order = await this.platform.getOrder(request.orderId);

    // Work directly with the upstream structure: fulfillments contain line items.
    const fulfillment = order.fulfillments.find(
      (f) => f.status === "success" && f.line_items.some((li) => li.id === request.lineItemId),
    );
    if (!fulfillment) throw new Error(`Line item ${request.lineItemId} was never shipped on order ${order.name}`);

    const ageDays = (this.now().getTime() - Date.parse(fulfillment.created_at)) / 86_400_000;
    if (ageDays > RETURN_WINDOW_DAYS) throw new ReturnWindowClosedError(`Order ${order.name} is outside the return window`);

    const refund = await this.platform.createRefund({
      order_id: order.id,
      note: `Return: ${request.reason}, inspection: ${inspection}`,
      refund_line_items: [
        {
          line_item_id: request.lineItemId,
          quantity: request.quantity,
          restock_type: inspection === "resellable" ? "return" : "no_restock",
        },
      ],
    });
    return { refundId: refund.id };
  }
}

// Usage
const service = new ReturnsService(new CommercePlatformClient("https://commerce.example.com/api/2024-10", "secret-token"));
await service.approveReturn({ orderId: 5012, lineItemId: 88123, quantity: 1, reason: "size_issue" }, "resellable");
```

Fíjate en lo que no está: ninguna función de mapeo `toDomain` ni `fromDomain`, ningún agregado `Return` paralelo que haga sombra al pedido de la plataforma. El coste también es visible: si la plataforma renombra `line_items` o cambia `price` de una cadena a un objeto, este código cambia. Fijar la versión de la API en la URL base compra tiempo, pero no inmunidad.

## Cuándo usarlo

- El equipo aguas arriba no puede o no quiere adaptarse a tus necesidades, por ejemplo, un producto de proveedor, una gran plataforma compartida o una interfaz definida por un regulador.
- El modelo aguas arriba es razonablemente limpio y se ajusta lo bastante bien a tus casos de uso.
- Tu contexto delimitado es una capacidad de apoyo o genérica, no tu [Dominio central](../dominio-central/).
- El coste de una capa anticorrupción (construir, probar y mantener las traducciones) supera con claridad el beneficio de un modelo independiente.
- Necesitas entregar rápido y la API de aguas arriba es estable y versionada.
- El de aguas arriba ofrece un [Lenguaje publicado](../lenguaje-publicado/) bien documentado, así que conformarse significa adoptar un estándar y no una rareza.

## Cuándo no usarlo

- El contexto aguas abajo es tu dominio central. Dejar que el modelo de alguien más dé forma a tu lógica más valiosa regala justo aquello en lo que se supone que eres el mejor.
- El modelo aguas arriba es confuso, tiene forma de sistema heredado o está lleno de campos sobrecargados. Conformarse a un desorden extiende el desorden; usa una [Capa anticorrupción](../capa-anticorrupción/).
- Puedes obtener una influencia real sobre el de aguas arriba. Negocia una relación [Cliente-proveedor](../cliente-proveedor/) en su lugar.
- El de aguas arriba cambia a menudo y sin aviso, así que el acoplamiento directo causaría roturas constantes.
- Dependes de varios sistemas aguas arriba con modelos en conflicto. No puedes conformarte con todos a la vez.
- La integración aporta poco valor. Considera [Caminos separados](../caminos-separados/) y abandónala.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| No hay capa de traducción que escribir, probar ni mantener | Tu diseño queda limitado por decisiones que no controlas |
| Entrega más rápida, sobre todo al principio | Los cambios incompatibles de aguas arriba golpean directamente tu código |
| Vocabulario compartido con el equipo aguas arriba y su documentación | Los conceptos que te importan pueden ser incómodos o faltar en el modelo aguas arriba |
| Aprovecha el conocimiento del dominio ya codificado aguas arriba | Difícil de revertir una vez que el modelo aguas arriba se extiende por tu esquema y tu interfaz |
| Menos errores por fallos de mapeo | Puede convertirse en silencio en dependencia de un proveedor ([vendor lock-in](https://en.wikipedia.org/wiki/Vendor_lock-in)) |

La tensión central es la autonomía frente al esfuerzo. Un modelo independiente te da libertad para expresar tu dominio con precisión, pero cuesta una capa de traducción que nunca deja de necesitar cuidado. Conformarte te devuelve ese esfuerzo pero le entrega la autoridad de diseño a alguien que no conoce ni le importan tus necesidades. La pregunta decisiva es dónde vive tu valor diferenciador. Si el contexto aguas abajo es un commodity, confórmate y sigue adelante. Si es donde compites, paga por la traducción.

## Notas de implementación

- **Ponlo por escrito.** Registra la relación conformista en el mapa de contextos con la razón y las condiciones que la cambiarían («si empezamos a ofrecer cambios de producto, revisarlo de nuevo»).
- **Genera los tipos.** Cuando el de aguas arriba publica un esquema (OpenAPI, JSON Schema, Protocol Buffers), genera tus tipos a partir de él en lugar de copiarlos a mano. Los tipos copiados a mano se desvían.
- **Conserva de todos modos una costura delgada.** Un pequeño módulo cliente para las preocupaciones de transporte cuesta poco y te da un solo lugar para introducir traducción después si la relación cambia.
- **Fija las versiones y vigila los registros de cambios.** Conformarse a una API versionada es mucho más seguro que conformarse a una sin versión. Suscríbete a los avisos de deprecación.
- **Lee con tolerancia.** Ignora los campos que no usas para que los cambios aditivos de aguas arriba no te rompan (consulta [Lector tolerante](../lector-tolerante/)).
- **Prueba contra el contrato real.** Las pruebas de contrato o las respuestas grabadas detectan los cambios de aguas arriba antes que producción.
- **La conformidad parcial es normal.** Confórmate en los conceptos compartidos, sé dueño de los conceptos que el de aguas arriba no tiene. Mantén esos conceptos propios claramente separados para que nadie los confunda con campos de aguas arriba.

## Usos conocidos

- Las aplicaciones construidas sobre grandes plataformas de comercio, CRM o ERP suelen adoptar directamente el modelo de objetos de la plataforma (pedidos, cuentas, oportunidades, materiales), porque esos proveedores no ajustan sus modelos a cada cliente.
- Los equipos que se integran con redes de pago o autoridades fiscales suelen conformarse a los formatos de mensaje definidos externamente, ya que no hay forma de negociar con el estándar.
- Evans describe la conformidad como una respuesta común, y a veces sabia, cuando un equipo depende de un gran componente comercial con un modelo sólido.

## Patrones relacionados

- [Capa anticorrupción](../capa-anticorrupción/): la alternativa cuando el modelo aguas arriba dañaría el tuyo; traduces en lugar de conformarte.
- [Cliente-proveedor](../cliente-proveedor/): la relación que preferirías, donde el de aguas arriba planifica según tus necesidades; conformista es lo que queda cuando eso no está disponible.
- [Servicio de host abierto](../servicio-de-host-abierto/): un sistema aguas arriba que ofrece un protocolo limpio y estable hace mucho más seguro conformarse.
- [Lenguaje publicado](../lenguaje-publicado/): conformarse a un lenguaje compartido y documentado es de menor riesgo que conformarse a un modelo improvisado.
- [Núcleo compartido](../núcleo-compartido/): dos equipos comparten parte de un modelo y lo cambian juntos; un conformista comparte el modelo pero no tiene voz en él.
- [Caminos separados](../caminos-separados/): la opción de no integrarse en absoluto, cuando el valor de la integración es bajo.
- [Mapa de contextos](../mapa-de-contextos/): donde se registra la relación conformista.
- [Contexto delimitado](../contexto-delimitado/): la frontera cuyo lenguaje eliges tomar prestado.

## Referencias y lecturas adicionales

- Eric Evans, *Domain-Driven Design: Tackling Complexity in the Heart of Software*, Addison-Wesley, 2003, capítulo 14, «Maintaining Model Integrity». <https://www.informit.com/store/domain-driven-design-tackling-complexity-in-the-heart-9780321125217>
- Eric Evans, *Domain-Driven Design Reference: Definitions and Pattern Summaries*, Domain Language, 2015. <https://www.domainlanguage.com/ddd/reference/>
- Vaughn Vernon, *Implementing Domain-Driven Design*, Addison-Wesley, 2013, capítulo 3, «Context Maps». <https://www.informit.com/store/implementing-domain-driven-design-9780321834577>
- Vaughn Vernon, *Domain-Driven Design Distilled*, Addison-Wesley, 2016.
- Vlad Khononov, *Learning Domain-Driven Design*, O'Reilly Media, 2021, capítulo 4, «Integrating Bounded Contexts». <https://www.oreilly.com/library/view/learning-domain-driven-design/9781098100124/>
- DDD Crew, referencia y hoja de consulta de «Context Mapping». <https://github.com/ddd-crew/context-mapping>
- Microsoft, «Using domain analysis to model microservices», Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/microservices/model/domain-analysis>
- Martin Fowler, «BoundedContext», martinfowler.com, 2014. <https://martinfowler.com/bliki/BoundedContext.html>
- Wikipedia, «Domain-driven design». <https://en.wikipedia.org/wiki/Domain-driven_design>
