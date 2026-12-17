---
title: Sistema chimenea
slug: sistema-chimenea
category: anti-patterns
kind: anti-pattern
summary: Subsistemas construidos e integrados uno a la vez con conexiones improvisadas de punto a punto, de modo que el conjunto es frágil, difícil de extender e imposible de razonar.
aliases:
  - Integración improvisada
  - Espagueti de punto a punto
  - Espagueti de integración
  - Stovepipe System
  - Ad hoc integration
  - Point-to-point spaghetti
  - Integration spaghetti
tags:
  - architecture
  - integration
  - interoperability
  - coupling
related:
  - modelo-de-datos-canónico
  - capa-anticorrupción
  - intermediario-de-mensajes
  - lenguaje-publicado
  - servicio-de-host-abierto
  - gran-bola-de-lodo
  - dependencia-del-proveedor
  - monolito-distribuido
---
# Sistema chimenea

## Resumen

Un sistema chimenea es un conjunto de subsistemas que se construyeron cada uno para un propósito y después se conectaron una conexión a la vez, sin interfaces compartidas, sin un vocabulario compartido y sin una arquitectura para cómo se comunican. Cada integración nueva es trabajo a medida: una exportación de archivo hecha a mano aquí, una lectura directa de la base de datos allá, un mapeo escrito a mano en medio. El resultado funciona, casi siempre, pero es frágil y caro de cambiar, y añadir el siguiente subsistema cuesta más que añadir el anterior.

El término viene de la imagen de un tubo vertical: cada subsistema es una columna alta y estrecha que hace su propio trabajo y no tiene conexiones horizontales con sus vecinos, excepto las que alguien abrió a mano. Brown, Malveau, McCormick y Mowbray lo convirtieron en un antipatrón con nombre en *AntiPatterns* (1998), y el [artículo de Wikipedia sobre los sistemas chimenea](https://en.wikipedia.org/wiki/Stovepipe_system) rastrea el mismo uso en las adquisiciones gubernamentales y militares.

## También conocido como

La gente describe esto como «integración improvisada», «espagueti de punto a punto» o «espagueti de integración». Brown y sus colegas también describen un pariente más grande, la Stovepipe Enterprise (empresa chimenea), donde departamentos enteros construyen sistemas incompatibles porque nadie coordina las elecciones de tecnología en toda la organización; esa versión a menudo se llama «islas de automatización», y su causa organizacional es un [silo de información](https://en.wikipedia.org/wiki/Information_silo). Esta página cubre el nivel de sistema: un producto o una plataforma cuyas partes internas se integran a mano.

Mantenlo separado de dos vecinos. Una [Gran bola de lodo](../gran-bola-de-lodo/) no tiene ninguna estructura discernible *dentro* de una base de código; un sistema chimenea puede tener subsistemas perfectamente limpios con conexiones enredadas *entre* ellos. Un [Monolito distribuido](../monolito-distribuido/) es un conjunto de servicios tan acoplados que deben desplegarse juntos; las partes de un sistema chimenea a menudo se despliegan de forma independiente, pero cada integración es única y se rompe cuando cambia cualquiera de los dos extremos.

## Síntomas

- **El diagrama de integración es una malla.** Con *n* subsistemas conectados de punto a punto, puedes necesitar hasta *n(n-1)/2* conexiones. Cinco sistemas, diez integraciones; diez sistemas, cuarenta y cinco. Cada línea del diagrama es su propio código, su propio formato y su propio modo de fallo.
- **El mismo concepto tiene muchas formas.** «Cliente» es `cust_no` en facturación, `customerId` en pedidos y `ACCOUNT_REF` en el almacén. Cada integración mapea a mano entre dos de ellas, y los mapeos no se ponen de acuerdo sobre los casos límite.
- **Las integraciones usan lo que estuviera a la mano.** Un archivo CSV (valores separados por comas) nocturno, una consulta directa a la base de datos de otro equipo, una llamada SOAP, una carpeta compartida. No hay un estilo de la casa porque nadie decidió uno.
- **Los cambios pequeños causan roturas lejanas.** Renombrar una columna en la base de datos del almacén rompe un informe de finanzas que nadie sabía que la leía.
- **El conocimiento vive en las personas.** Solo un ingeniero entiende cómo llegan los pedidos a facturación, y la documentación es una foto de una pizarra de hace tres años.
- **Las estimaciones para «solo conectar X con Y» son grandes e impredecibles.** Cada integración nueva redescubre las peculiaridades de ambos extremos.
- **Lógica duplicada en las uniones.** La validación, la conversión de moneda y la búsqueda de identificadores están implementadas en varios scripts de integración, cada vez de forma un poco distinta.

## Causas

- **Entrega incremental sin arquitectura de integración.** Cada subsistema se entregó con su propio calendario, y la integración se trató como una tarea al final de cada proyecto en lugar de como una preocupación de diseño para el conjunto.
- **Ningún modelo de datos compartido ni estándar de interfaces.** Sin un [modelo canónico](https://en.wikipedia.org/wiki/Canonical_model) o un protocolo acordados, cada par de sistemas negocia el suyo.
- **Equipos separados, presupuestos separados.** Según la [ley de Conway](https://en.wikipedia.org/wiki/Conway%27s_law), los sistemas que son de grupos que no se coordinan terminan con interfaces que tampoco se coordinan.
- **Adquisiciones y software empaquetado.** Un producto comprado y la plataforma de una empresa adquirida llegan con sus propios modelos, y la forma más rápida de conectarlos es un puente directo hecho a medida.
- **Incentivos de corto plazo.** Una lectura directa de la base de datos lleva una tarde. Una interfaz adecuada requiere una revisión de diseño. Bajo la presión de las fechas límite, gana la tarde, y la deuda se acumula.
- **Falta de abstracción.** Brown y sus colegas identifican la pieza faltante como una arquitectura que define interfaces comunes y abstractas entre los subsistemas, para que cada subsistema exponga el mismo tipo de servicio en lugar de sus detalles internos.

## Consecuencias

- **El cambio es lento y arriesgado.** Cada punto de integración es un contrato que nadie escribió. Cambiar un subsistema significa encontrar primero a todos sus consumidores ocultos.
- **El coste de integración crece más rápido que el sistema.** Cada subsistema nuevo se debe conectar con varios existentes, y cada conexión es trabajo a medida.
- **La calidad de los datos sufre.** Los mapeos inconsistentes significan que el mismo cliente tiene direcciones distintas en lugares distintos, y la conciliación se convierte en un trabajo recurrente.
- **Las operaciones son frágiles.** Los archivos por lotes llegan tarde o escritos a medias, las consultas directas bloquean tablas y los fallos salen a la luz horas después en un sistema lejos de la causa.
- **El reemplazo es muy difícil.** Retirar un subsistema significa reconstruir cada integración hecha a medida que tenía. Así es como un sistema chimenea se convierte en [Dependencia del proveedor](../dependencia-del-proveedor/) incluso sin ningún proveedor de por medio.
- **La [interoperabilidad](https://en.wikipedia.org/wiki/Interoperability) con socios externos es pobre.** Si no puedes integrar tus propios sistemas de forma consistente, exponer una interfaz limpia a clientes o socios significa construir otro adaptador más a medida.

## Ejemplo

Un minorista en línea tiene tres subsistemas: un servicio de pedidos, un sistema de facturación comprado a un proveedor y un sistema de almacén construido internamente hace años. Cada integración se escribió cuando se necesitó.

```typescript
// Order service: its own model.
interface Order {
  orderId: string;
  customerId: string;
  lines: { sku: string; qty: number; priceCents: number }[];
  placedAt: Date;
}

// Integration 1: orders -> billing, hand-written CSV export dropped on a share.
export function exportOrdersForBilling(orders: Order[]): string {
  const rows = orders.flatMap((o) =>
    o.lines.map((l) =>
      // Billing wants dollars with two decimals and a "CUST-" prefix.
      [`CUST-${o.customerId}`, o.orderId, l.sku, l.qty, (l.priceCents / 100).toFixed(2)].join(","),
    ),
  );
  return ["cust_no,order_ref,item,quantity,amount", ...rows].join("\n");
}

// Integration 2: orders -> warehouse, direct insert into the warehouse database.
export async function pushOrderToWarehouse(db: SqlClient, order: Order): Promise<void> {
  for (const line of order.lines) {
    await db.query(
      "INSERT INTO PICK_REQ (ACCOUNT_REF, ORD, ITEM_CODE, QTY, REQ_DATE) VALUES (?, ?, ?, ?, ?)",
      // Warehouse item codes are upper case and padded to 12 characters.
      [order.customerId.padStart(10, "0"), order.orderId, line.sku.toUpperCase().padEnd(12), line.qty, order.placedAt],
    );
  }
}

// Integration 3: warehouse -> billing, a script that reads warehouse tables
// to bill for shipping, with its own copy of the identifier rules.
export async function billShipping(warehouseDb: SqlClient, billingApi: BillingApi): Promise<void> {
  const shipped = await warehouseDb.query<{ ACCOUNT_REF: string; ORD: string; WEIGHT_KG: number }>(
    "SELECT ACCOUNT_REF, ORD, WEIGHT_KG FROM SHIPMENTS WHERE BILLED = 'N'",
  );
  for (const s of shipped) {
    const custNo = `CUST-${s.ACCOUNT_REF.replace(/^0+/, "")}`;
    await billingApi.addCharge(custNo, s.ORD, "SHIPPING", s.WEIGHT_KG * 1.25);
    await warehouseDb.query("UPDATE SHIPMENTS SET BILLED = 'Y' WHERE ORD = ?", [s.ORD]);
  }
}

interface SqlClient {
  query<T = unknown>(sql: string, params?: unknown[]): Promise<T[]>;
}
interface BillingApi {
  addCharge(custNo: string, orderRef: string, kind: string, amountDollars: number): Promise<void>;
}
```

Cada función es pequeña y era razonable el día en que se escribió. Juntas forman una chimenea:

- Tres codificaciones distintas de la identidad del cliente, con reglas de conversión duplicadas en dos lugares. Un ID de cliente que legítimamente empieza con cero se corrompe en silencio por el `replace(/^0+/, "")` de la integración 3.
- La estructura de las tablas del almacén ahora es una interfaz pública que usan otros dos sistemas, así que el equipo del almacén no puede renombrar una columna.
- El dinero se mueve como céntimos, como dólares en cadena y como dólares en flotante, según el camino.
- Añadir un cuarto subsistema, digamos un servicio de devoluciones, significa escribir integraciones con los tres, cada una con su propia copia de estas reglas.

## Solución refactorizada

La cura es introducir la arquitectura que faltaba: un número pequeño de interfaces compartidas y bien definidas que hable cada subsistema, más una traducción en el borde de cada subsistema. Brown y sus colegas lo plantean como definir interfaces abstractas comunes entre los subsistemas; la literatura de integración te da las herramientas concretas. *Enterprise Integration Patterns* de Hohpe y Woolf recomienda un [Modelo de datos canónico](../modelo-de-datos-canónico/) para que cada sistema traduzca una sola vez a un formato compartido en lugar de a todos los demás formatos, y un [Intermediario de mensajes](../intermediario-de-mensajes/) para que los sistemas publiquen y se suscriban en lugar de llamarse entre sí de punto a punto. En términos del diseño guiado por el dominio, cada subsistema ofrece un [Servicio de host abierto](../servicio-de-host-abierto/) con un [Lenguaje publicado](../lenguaje-publicado/), y los sistemas heredados o de proveedores se ponen detrás de una [Capa anticorrupción](../capa-anticorrupción/).

```typescript
// The published language: one shape for each shared concept.
export interface CustomerRef { readonly id: string } // opaque, never reformatted
export interface Money { readonly amountMinor: number; readonly currency: "USD" | "EUR" }

export type IntegrationEvent =
  | { type: "order.placed"; orderId: string; customer: CustomerRef; lines: { sku: string; qty: number; price: Money }[]; at: string }
  | { type: "shipment.dispatched"; orderId: string; customer: CustomerRef; weightKg: number; at: string };

export interface EventBus {
  publish(event: IntegrationEvent): Promise<void>;
  subscribe<T extends IntegrationEvent["type"]>(
    type: T,
    handler: (event: Extract<IntegrationEvent, { type: T }>) => Promise<void>,
  ): void;
}

// Each legacy or vendor system gets exactly one translator at its edge.
export class WarehouseAdapter {
  constructor(private readonly db: SqlClient, private readonly bus: EventBus) {
    bus.subscribe("order.placed", (e) => this.createPickRequest(e));
  }

  private async createPickRequest(e: Extract<IntegrationEvent, { type: "order.placed" }>): Promise<void> {
    for (const line of e.lines) {
      await this.db.query(
        "INSERT INTO PICK_REQ (ACCOUNT_REF, ORD, ITEM_CODE, QTY, REQ_DATE) VALUES (?, ?, ?, ?, ?)",
        [toWarehouseAccount(e.customer), e.orderId, line.sku.toUpperCase().padEnd(12), line.qty, new Date(e.at)],
      );
    }
  }

  // Called by the warehouse's own dispatch job, which owns its tables.
  async onDispatched(row: { ORD: string; ACCOUNT_REF: string; WEIGHT_KG: number }): Promise<void> {
    await this.bus.publish({
      type: "shipment.dispatched",
      orderId: row.ORD,
      customer: fromWarehouseAccount(row.ACCOUNT_REF),
      weightKg: row.WEIGHT_KG,
      at: new Date().toISOString(),
    });
  }
}

// Identifier translation lives in one place per system, and is reversible.
const accountMap = new Map<string, string>(); // warehouse ref -> canonical id
function toWarehouseAccount(c: CustomerRef): string {
  const ref = c.id.padStart(10, "0");
  accountMap.set(ref, c.id);
  return ref;
}
function fromWarehouseAccount(ref: string): CustomerRef {
  const id = accountMap.get(ref);
  if (!id) throw new Error(`Unknown warehouse account ${ref}`);
  return { id };
}

export class BillingAdapter {
  constructor(private readonly api: BillingApi, bus: EventBus) {
    bus.subscribe("shipment.dispatched", async (e) => {
      const cents = Math.round(e.weightKg * 125);
      await this.api.addCharge(`CUST-${e.customer.id}`, e.orderId, "SHIPPING", cents / 100);
    });
  }
}

interface SqlClient { query<T = unknown>(sql: string, params?: unknown[]): Promise<T[]> }
interface BillingApi { addCharge(custNo: string, orderRef: string, kind: string, amountDollars: number): Promise<void> }
```

El servicio de pedidos ahora publica `order.placed` y no sabe nada del almacén ni de facturación. Cada peculiaridad de un proveedor o de un sistema heredado (el relleno con ceros, el prefijo `CUST-`, los dólares como decimales) aparece exactamente una vez, dentro del adaptador de ese sistema. Un servicio de devoluciones se une suscribiéndose a los eventos que necesita y publicando los suyos; escribe un adaptador en lugar de tres integraciones. En producción, el mapa de identificadores sería una tabla de consulta persistente en lugar de un `Map` en memoria.

No necesitas hacer esto en un solo paso. Una migración factible:

1. **Haz un inventario de las integraciones.** Dibuja la malla real, incluidas las lecturas directas de bases de datos que nadie admite.
2. **Define el lenguaje publicado** para los dos o tres conceptos que cruzan más fronteras, por lo general cliente, pedido y dinero.
3. **Envuelve un subsistema** detrás de un adaptador que hable el lenguaje nuevo, y ejecuta los caminos antiguo y nuevo lado a lado usando una [Ejecución en paralelo](../ejecución-en-paralelo/) hasta que coincidan.
4. **Mueve a los consumidores uno a la vez** fuera del acceso directo y hacia la interfaz publicada, usando el enfoque de [Aplicación higuera estranguladora](../aplicación-higuera-estranguladora/).
5. **Cierra las puertas traseras.** Revoca las credenciales de bases de datos entre sistemas una vez que nada las use.

Ten cuidado de no reemplazar una chimenea con un «modelo empresarial» tan grande y abstracto que todos los equipos se peleen por él. Un modelo canónico debería cubrir lo que cruza fronteras, no todo lo que cada sistema guarda internamente.

## Cuándo usarlo

Una conexión improvisada de punto a punto a veces es la decisión correcta:

- **Dos sistemas, una integración, sin planes de más.** Una arquitectura de integración es sobrecarga cuando hay una sola línea en el diagrama.
- **Un puente de vida corta durante una migración.** Una sincronización directa entre un sistema antiguo y su reemplazo, programada para borrarse, no necesita un modelo canónico.
- **Prototipos y pruebas de concepto.** Estás probando si la integración vale la pena, no construyéndola para que dure.
- **Un sistema que está a punto de retirarse.** Invertir en interfaces limpias para un sistema al que le quedan seis meses de vida es un desperdicio; mejor contenlo.

## Cuándo no usarlo

- **Cuando tres o más sistemas comparten los mismos conceptos.** La malla crece de forma cuadrática, y la lógica de traducción empieza a duplicarse.
- **Cuando los subsistemas son de equipos distintos.** Los contratos improvisados y sin documentar a través de las fronteras entre equipos se rompen en silencio, y la coordinación se convierte en el cuello de botella.
- **Cuando esperas añadir, reemplazar o subcontratar subsistemas.** Las interfaces limpias son lo que hace posible el reemplazo.
- **Cuando la integración lee directamente la base de datos de otro sistema.** Esto convierte los esquemas privados en contratos públicos. Prefiere la [Base de datos por servicio](../base-de-datos-por-servicio/) con una interfaz explícita.
- **Cuando la consistencia de los datos les importa a los clientes o a los auditores.** Los mapeos inconsistentes a través de muchas integraciones son una fuente segura de errores de facturación y de informes.

## Patrones relacionados

- [Modelo de datos canónico](../modelo-de-datos-canónico/): el formato compartido que reduce muchos mapeos por pares a uno por sistema.
- [Intermediario de mensajes](../intermediario-de-mensajes/): reemplaza las llamadas de punto a punto con publicación y suscripción a través de un concentrador central.
- [Capa anticorrupción](../capa-anticorrupción/): aísla el modelo de un subsistema heredado o de un proveedor del resto.
- [Lenguaje publicado](../lenguaje-publicado/) y [Servicio de host abierto](../servicio-de-host-abierto/): los nombres del diseño guiado por el dominio para una interfaz de integración compartida y documentada.
- [Gran bola de lodo](../gran-bola-de-lodo/): la misma falta de estructura, dentro de una base de código en lugar de entre sistemas.
- [Monolito distribuido](../monolito-distribuido/): servicios que parecen separados pero no pueden cambiar de forma independiente, una forma moderna del mismo acoplamiento.
- [Dependencia del proveedor](../dependencia-del-proveedor/): las integraciones chimenea contra las interfaces propietarias de un proveedor son una de las principales formas en que ocurre la dependencia.
- [Aplicación higuera estranguladora](../aplicación-higuera-estranguladora/): la salida incremental.

## Referencias y lecturas adicionales

- William J. Brown, Raphael C. Malveau, Hays W. «Skip» McCormick III y Thomas J. Mowbray, *AntiPatterns: Refactoring Software, Architectures, and Projects in Crisis*, Wiley, 1998. Las entradas originales de Stovepipe System y Stovepipe Enterprise.
- Gregor Hohpe y Bobby Woolf, *Enterprise Integration Patterns: Designing, Building, and Deploying Messaging Solutions*, Addison-Wesley, 2003. <https://www.enterpriseintegrationpatterns.com/>
- Gregor Hohpe y Bobby Woolf, «Canonical Data Model». <https://www.enterpriseintegrationpatterns.com/patterns/messaging/CanonicalDataModel.html>
- Eric Evans, *Domain-Driven Design: Tackling Complexity in the Heart of Software*, Addison-Wesley, 2003. Mapas de contexto, Open Host Service, Published Language y Anti-Corruption Layer.
- Microsoft, «Anti-corruption Layer pattern», Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/patterns/anti-corruption-layer>
- Martin Fowler, «StranglerFigApplication», martinfowler.com. <https://martinfowler.com/bliki/StranglerFigApplication.html>
- Martin Fowler, «ConwaysLaw», martinfowler.com. <https://martinfowler.com/bliki/ConwaysLaw.html>
- Wikipedia, «Stovepipe system». <https://en.wikipedia.org/wiki/Stovepipe_system>
- Wikipedia, «Enterprise application integration». <https://en.wikipedia.org/wiki/Enterprise_application_integration>
