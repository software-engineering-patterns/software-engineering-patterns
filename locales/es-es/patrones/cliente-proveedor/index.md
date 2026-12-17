---
title: Cliente-proveedor
slug: cliente-proveedor
category: domain-driven-design
kind: pattern
summary: Un equipo aguas arriba (el proveedor) y un equipo aguas abajo (el cliente) acuerdan que las necesidades del de aguas abajo se planifican dentro del trabajo del de aguas arriba, con pruebas de aceptación automatizadas escritas por el cliente y ejecutadas por el proveedor.
aliases:
  - Equipos de desarrollo cliente/proveedor
  - Cliente/proveedor
  - Customer-Supplier
  - Customer/Supplier Development Teams
  - Customer/Supplier
tags:
  - domain-driven-design
  - context-mapping
  - strategic-design
  - team-collaboration
related:
  - mapa-de-contextos
  - contexto-delimitado
  - conformista
  - asociación
  - servicio-de-host-abierto
  - capa-anticorrupción
  - contratos-dirigidos-por-el-consumidor
  - lenguaje-publicado
---
# Cliente-proveedor

## Resumen

Cliente-proveedor describe una relación entre dos contextos delimitados en la que uno depende del otro, y el equipo aguas arriba se compromete a atender las necesidades del equipo aguas abajo. El equipo aguas abajo actúa como cliente: declara requisitos, participa en la planificación y escribe pruebas de aceptación automatizadas que el equipo aguas arriba ejecuta como parte de su propia compilación. El resultado es un equipo [aguas arriba](https://en.wikipedia.org/wiki/Upstream_(software_development)) que puede cambiar libremente siempre que mantenga en verde las pruebas de su cliente.

## También conocido como

Equipos de desarrollo cliente/proveedor (Customer/Supplier Development Teams), el nombre que usa Eric Evans en *Domain-Driven Design*. Los mapas de contextos suelen marcar los dos extremos con «U» y «D», por upstream y downstream (aguas arriba y aguas abajo).

## Intención

Hacer explícita y sana una dependencia en un solo sentido entre dos equipos: darle al equipo aguas abajo una voz real en las prioridades del equipo aguas arriba, y darle al equipo aguas arriba una red de seguridad que le avise cuando un cambio rompería a su cliente.

## Problema

Una tienda en línea divide su plataforma en un contexto de pedidos y un contexto de envíos, cada uno con su propio equipo. Envíos lee los datos de los pedidos desde una API de la que es dueño el equipo de pedidos. El equipo de pedidos planifica su propio trabajo, publica versiones cada semana y trata la API como un detalle de implementación de su contexto. En un sprint, renombran `deliveryAddress` a `shippingAddress` y hacen opcionales los números de teléfono, ambos cambios razonables para pedidos. Envíos se entera el lunes por la mañana, cuando la impresora de etiquetas deja de producir etiquetas para las entregas por mensajería que necesitan un número de teléfono.

El equipo de envíos pide una bandera de «dirección validada» que necesita para una empresa de mensajería nueva. Cae en el backlog del equipo de pedidos detrás de veinte elementos que le importan más a la persona dueña del producto de pedidos, y ahí se queda un trimestre. Envíos empieza a extraer la bandera de una exportación nocturna de la base de datos en su lugar.

Ninguno de los equipos actúa de mala fe. El problema es que la dependencia es real y en un solo sentido, pero nada en la planificación, el proceso o las herramientas lo refleja. El equipo aguas abajo no tiene voz, y el equipo aguas arriba no recibe ningún aviso.

## Contexto y fuerzas

- **La dependencia va en un solo sentido.** Envíos necesita a pedidos; pedidos no necesita a envíos. El éxito del de aguas abajo depende de decisiones que se toman aguas arriba.
- **El equipo aguas arriba tiene sus propios objetivos.** Responde a su propia persona dueña del producto y a sus propias personas usuarias, y el de aguas abajo es una parte interesada entre muchas.
- **Ambos equipos dependen de una cadena de mando compartida**, o al menos pueden escalar a una. Eso hace posible la negociación, y eso importa: sin ella, la relación se degrada a [Conformista](../conformista/).
- **Los cambios aguas arriba son inevitables.** El modelo aguas arriba debe evolucionar, y congelar su interfaz lo estancaría.
- **La coordinación manual no escala.** Las reuniones y las páginas de wiki no detectan un campo renombrado a las 16:00 de un viernes.
- **Los equipos de aguas abajo conocen mejor sus necesidades.** Solo el cliente puede decir con precisión de qué depende.

## Solución

Establece formalmente la relación, con una parte social y una técnica.

En el lado social:

- **Nombra los roles.** Registra en el [Mapa de contextos](../mapa-de-contextos/) qué contexto está aguas arriba (proveedor) y cuál aguas abajo (cliente).
- **Planificad juntos.** El equipo aguas abajo participa en la planificación del equipo aguas arriba, como lo haría un cliente. Sus solicitudes se priorizan junto con el resto del trabajo, y el equipo aguas arriba se compromete con fechas que puede cumplir.
- **Escala mediante una autoridad compartida.** Cuando las prioridades chocan, decide una persona gerente o líder de producto responsable de ambos equipos, en lugar de dejar que el de aguas abajo ruegue.

En el lado técnico:

- **Pruebas de aceptación propiedad del cliente.** El equipo aguas abajo escribe pruebas automatizadas que describen exactamente de qué depende en la interfaz aguas arriba: campos, significados, códigos de estado, formas de los eventos. Evans pide que se desarrollen en conjunto y se ejecuten como parte de la compilación del equipo aguas arriba. Hoy esto suele hacerse con los [Contratos dirigidos por el consumidor](../contratos-dirigidos-por-el-consumidor/).
- **El proveedor las ejecuta en cada cambio.** Una prueba del cliente que falla bloquea la fusión aguas arriba igual que lo hacen las propias pruebas del equipo aguas arriba.
- **La traducción de aguas abajo se queda aguas abajo.** El cliente traduce el modelo del proveedor al suyo propio, a menudo en una delgada [Capa anticorrupción](../capa-anticorrupción/) o en un traductor, para que su modelo no se doble ante cada detalle de aguas arriba.

Los participantes son el **equipo y el contexto aguas arriba (proveedor)**, el **equipo y el contexto aguas abajo (cliente)**, la **interfaz** entre ellos (una API, eventos o una biblioteca), la **suite de pruebas de aceptación** propiedad del cliente y el **camino compartido de planificación y escalado**.

Cómo se distingue de sus vecinos: en una [Asociación](../asociación/), dos equipos dependen uno del otro y tienen éxito o fracasan juntos; en cliente-proveedor, la dependencia va en un solo sentido y el proveedor puede tener éxito sin el cliente. En [Conformista](../conformista/), el de aguas abajo depende de un sistema aguas arriba que no se va a adaptar a él, así que adopta el modelo aguas arriba tal como es. Un [Servicio de host abierto](../servicio-de-host-abierto/) es lo que construye un proveedor cuando tiene muchos clientes y no puede ajustar su interfaz a cada uno.

## Estructura

```mermaid
flowchart LR
    subgraph Upstream["Ordering context (supplier, U)"]
        API[Orders API]
        CI[Supplier build pipeline]
    end
    subgraph Downstream["Shipping context (customer, D)"]
        Tests[Customer acceptance tests]
        Translator[Order translator]
        Model[Shipping model]
    end
    API -->|order data| Translator --> Model
    Tests -->|published to| CI
    CI -->|verifies| API
    Downstream -.->|requirements in planning| Upstream
```

Los datos fluyen de aguas arriba a aguas abajo mediante la API de pedidos y un traductor de aguas abajo. Las pruebas fluyen en sentido contrario: el cliente publica sus pruebas de aceptación, y el pipeline del proveedor las ejecuta contra la API real en cada cambio. Los requisitos fluyen aguas arriba mediante la planificación conjunta.

## Ejemplo

El equipo de envíos escribe sus expectativas como datos más pequeñas comprobaciones, en un paquete del que es dueño y que publica. Cada caso nombra un estado del proveedor que el equipo de pedidos sabe preparar.

```typescript
// shipping-contracts/src/orders-api.contract.ts
// Owned by the Shipping team. Run by the Ordering team in CI.

export type ProviderState = "order ORD-1001 is paid and has a courier address" | "order ORD-404 does not exist";

export interface ContractCase {
  name: string;
  given: ProviderState;
  path: string;
  expectStatus: number;
  check?: (body: unknown) => string[]; // returns a list of problems, empty if fine
}

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null;

function requireStrings(obj: unknown, path: string, fields: string[]): string[] {
  if (!isRecord(obj)) return [`${path} must be an object`];
  return fields.filter((f) => typeof obj[f] !== "string" || obj[f] === "").map((f) => `${path}.${f} must be a non-empty string`);
}

export const ordersApiContract: ContractCase[] = [
  {
    name: "paid order exposes what we need to print a courier label",
    given: "order ORD-1001 is paid and has a courier address",
    path: "/orders/ORD-1001",
    expectStatus: 200,
    check: (body) => {
      if (!isRecord(body)) return ["body must be an object"];
      const problems = [
        ...requireStrings(body, "order", ["id", "status"]),
        ...requireStrings(body.shippingAddress, "order.shippingAddress", ["line1", "city", "postalCode", "country", "phone"]),
      ];
      if (body.status !== "paid") problems.push("order.status must be 'paid'");
      if (!Array.isArray(body.lines) || body.lines.length === 0) problems.push("order.lines must be a non-empty array");
      return problems;
    },
  },
  { name: "unknown order returns 404", given: "order ORD-404 does not exist", path: "/orders/ORD-404", expectStatus: 404 },
];
```

Fíjate en lo que el contrato no comprueba. Ignora cada campo que envíos no usa, así que el equipo de pedidos puede añadir, renombrar o quitar cualquier otra cosa sin preguntar. Ese es el punto: las pruebas codifican la dependencia real del cliente, no todo el modelo del proveedor.

El equipo de pedidos ejecuta los casos del cliente contra su API real en su propio pipeline. Un fallo aquí bloquea la fusión.

```typescript
// ordering-service/test/customer-contracts.test.ts
import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { ordersApiContract, type ProviderState } from "@shop/shipping-contracts";
import { startOrdersApi, type RunningApi } from "../src/server.js";
import { seed } from "./fixtures.js";

const states: Record<ProviderState, () => Promise<void>> = {
  "order ORD-1001 is paid and has a courier address": () => seed.paidOrder("ORD-1001", { phone: "+1 503 555 0100" }),
  "order ORD-404 does not exist": async () => {},
};

let api: RunningApi;
before(async () => { api = await startOrdersApi({ port: 0, database: "memory" }); });
after(async () => { await api.stop(); });

for (const contractCase of ordersApiContract) {
  test(`customer Shipping: ${contractCase.name}`, async () => {
    await api.reset();
    await states[contractCase.given]();
    const response = await fetch(new URL(contractCase.path, api.baseUrl));
    assert.equal(response.status, contractCase.expectStatus);
    if (contractCase.check) assert.deepEqual(contractCase.check(await response.json()), []);
  });
}
```

Del lado aguas abajo, un pequeño traductor convierte la representación del proveedor en el modelo propio de envíos, para que el modelo de envíos no dependa de los nombres de pedidos.

```typescript
// shipping-service/src/ordering-translator.ts
export interface ShipmentRequest {
  reference: string;
  recipient: { street: string; city: string; postcode: string; countryCode: string; phone: string };
  itemCount: number;
}

interface OrdersApiOrder {
  id: string;
  shippingAddress: { line1: string; city: string; postalCode: string; country: string; phone: string };
  lines: { quantity: number }[];
}

export async function fetchShipmentRequest(baseUrl: string, orderId: string): Promise<ShipmentRequest> {
  const response = await fetch(new URL(`/orders/${encodeURIComponent(orderId)}`, baseUrl));
  if (!response.ok) throw new Error(`Ordering returned ${response.status} for ${orderId}`);
  const order = (await response.json()) as OrdersApiOrder;
  const a = order.shippingAddress;
  return {
    reference: order.id,
    recipient: { street: a.line1, city: a.city, postcode: a.postalCode, countryCode: a.country, phone: a.phone },
    itemCount: order.lines.reduce((n, l) => n + l.quantity, 0),
  };
}
```

Con esto en su lugar, el campo de dirección renombrado del planteamiento del problema habría hecho fallar la compilación del equipo de pedidos con un mensaje que nombra al equipo de envíos y al campo. El equipo de pedidos podría entonces conservar el nombre antiguo, añadir el nuevo junto a él o hablar con envíos antes de fusionar.

## Cuándo usarlo

- Un contexto claramente depende de otro, y el de aguas arriba no depende del de aguas abajo.
- Ambos equipos están bajo una estructura de gestión compartida que puede arbitrar las prioridades, así que el de aguas arriba tiene un incentivo real para atender al de aguas abajo.
- La interfaz aguas arriba cambia lo bastante a menudo para que las roturas sin aviso sean un riesgo real.
- El de aguas abajo tiene necesidades específicas (campos nuevos, eventos nuevos) que deben entrar en los planes del de aguas arriba con un calendario predecible.
- El de aguas arriba tiene solo unos cuantos equipos aguas abajo, así que las pruebas por cliente y la participación en la planificación son asumibles.

## Cuándo no usarlo

- Cuando el de aguas arriba es un proveedor externo o un equipo sin incentivo para ayudarte. Prepárate para [Conformista](../conformista/) o protégete con una [Capa anticorrupción](../capa-anticorrupción/).
- Cuando ambos equipos dependen uno del otro. Eso es una [Asociación](../asociación/), con planificación conjunta e integración en ambos sentidos.
- Cuando el de aguas arriba atiende a muchos consumidores. Ajustarse a cada uno resulta imposible; publica un [Servicio de host abierto](../servicio-de-host-abierto/) con un [Lenguaje publicado](../lenguaje-publicado/) y usa los contratos de consumidores solo para saber qué está en uso.
- Cuando los dos contextos comparten un modelo pequeño e idéntico del que ambos equipos son dueños. Eso es un [Núcleo compartido](../núcleo-compartido/).
- Cuando las necesidades del de aguas abajo son triviales y estables, una interfaz versionada con buenas notas de versión puede ser todo lo que necesitas.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| El de aguas abajo obtiene una voz real en las prioridades de aguas arriba | El equipo aguas arriba asume planificación extra y mantenimiento de pruebas |
| Los cambios incompatibles se detectan en la compilación del proveedor, antes del lanzamiento | Las pruebas del cliente pueden especificar de más y frenar al proveedor |
| El proveedor puede refactorizar libremente dentro del contrato probado | Depende de la buena voluntad organizacional y de un camino de escalado compartido |
| Hace explícita en el mapa de contextos la dependencia y su dirección | No escala a muchos clientes por proveedor |
| Las pruebas compartidas documentan de qué depende realmente la integración | Los estados del proveedor y los fixtures de prueba deben mantenerse entre equipos |

La tensión central está entre la libertad del proveedor para evolucionar y la necesidad de estabilidad del cliente. Sin el patrón, el proveedor tiene libertad total y el cliente absorbe cada rotura. Con pruebas del cliente mal escritas que lo comprueban todo, el cliente obtiene estabilidad y el proveedor queda congelado. La solución es la precisión: las pruebas del cliente deberían comprobar solo lo que el cliente de verdad usa, y la planificación debería cubrir las necesidades nuevas en lugar de las antiguas. Hecho así, ambos lados obtienen la mayor parte de lo que quieren, y los conflictos restantes van a la autoridad compartida por encima de ellos, donde corresponde.

## Notas de implementación

- **Las pruebas son el contrato.** La formulación original de Evans se centra en pruebas de aceptación automatizadas que el cliente ayuda a escribir y el proveedor ejecuta. Los [Contratos dirigidos por el consumidor](../contratos-dirigidos-por-el-consumidor/) son la misma idea al nivel de las interfaces de servicio; herramientas como Pact automatizan el intercambio de contratos y de resultados de verificación entre pipelines.
- **Estados del proveedor.** Dale a cada caso una precondición con nombre que el proveedor sabe preparar. Esto mantiene legibles las pruebas del cliente y le permite al proveedor cambiar sus fixtures libremente.
- **Comprueba el uso, no la forma.** Comprueba solo los campos que lee el de aguas abajo. Un [Lector tolerante](../lector-tolerante/) del lado aguas abajo combina bien con los contratos estrechos.
- **Versiona y depreca.** Cuando el proveedor debe romper un contrato, usa el [Versionado de API](../versionado-de-api/) o una migración de expandir y contraer y acuerda una fecha límite con el cliente.
- **Cuidado con la deriva hacia conformista.** Si las solicitudes del cliente dejan de atenderse, la relación cambió. Actualiza el mapa de contextos, y considera añadir una capa anticorrupción antes de que el modelo aguas arriba se filtre en el tuyo.
- **Topología de equipos.** El patrón se corresponde bien con un equipo alineado al flujo que consume una plataforma u otro equipo alineado al flujo. En términos de *Team Topologies*, la relación a menudo empieza como colaboración y se asienta en «X como servicio».

## Patrones relacionados

- [Mapa de contextos](../mapa-de-contextos/): donde se registran los roles de aguas arriba y aguas abajo.
- [Contexto delimitado](../contexto-delimitado/): las unidades cuya relación describe este patrón.
- [Conformista](../conformista/): a lo que recurre el de aguas abajo cuando el de aguas arriba no se adapta a él.
- [Asociación](../asociación/): dependencia mutua entre dos equipos, en contraste con la dependencia en un solo sentido.
- [Servicio de host abierto](../servicio-de-host-abierto/): la opción del proveedor cuando tiene muchos clientes.
- [Capa anticorrupción](../capa-anticorrupción/): traducción aguas abajo que mantiene el modelo del proveedor fuera del modelo del cliente.
- [Contratos dirigidos por el consumidor](../contratos-dirigidos-por-el-consumidor/): el mecanismo moderno para las pruebas de aceptación propiedad del cliente.
- [Lenguaje publicado](../lenguaje-publicado/): un formato de intercambio bien documentado que un proveedor puede ofrecer a todos sus clientes.
- [Núcleo compartido](../núcleo-compartido/): propiedad conjunta de un modelo compartido pequeño, una alternativa cuando la dependencia es mutua y los conceptos idénticos.

## Referencias y lecturas adicionales

- Eric Evans, *Domain-Driven Design: Tackling Complexity in the Heart of Software*, Addison-Wesley, 2003, capítulo 14, «Maintaining Model Integrity», sección «Customer/Supplier Development Teams». <https://www.informit.com/store/domain-driven-design-tackling-complexity-in-the-heart-9780321125217>
- Eric Evans, *Domain-Driven Design Reference: Definitions and Pattern Summaries*, Dog Ear Publishing, 2015. <https://www.domainlanguage.com/ddd/reference/>
- Vaughn Vernon, *Implementing Domain-Driven Design*, Addison-Wesley, 2013, capítulo 3, «Context Maps». <https://www.informit.com/store/implementing-domain-driven-design-9780321834577>
- Vlad Khononov, *Learning Domain-Driven Design*, O'Reilly, 2021. Analiza cliente-proveedor junto con conformista, capa anticorrupción y servicio de host abierto.
- Ian Robinson, «Consumer-Driven Contracts: A Service Evolution Pattern», martinfowler.com, 2006. <https://martinfowler.com/articles/consumerDrivenContracts.html>
- Matthew Skelton y Manuel Pais, *Team Topologies: Organizing Business and Technology Teams for Fast Flow*, IT Revolution, 2019. <https://teamtopologies.com/book>
- DDD Crew, «Context Mapping», GitHub. <https://github.com/ddd-crew/context-mapping>
- Documentación de Pact. <https://docs.pact.io/>
