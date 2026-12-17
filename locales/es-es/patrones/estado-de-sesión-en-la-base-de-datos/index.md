---
title: Estado de sesión en la base de datos
slug: estado-de-sesión-en-la-base-de-datos
category: enterprise-application
kind: pattern
summary: Guarda el estado de sesión de una persona usuaria como registros ordinarios en la base de datos de la aplicación, marcados como pendientes hasta que se confirma la transacción de negocio.
aliases:
  - Database Session State
tags:
  - poeaa
  - session-state
  - persistence
  - scalability
related:
  - estado-de-sesión-en-el-servidor
  - estado-de-sesión-en-el-cliente
  - unidad-de-trabajo
  - bloqueo-optimista-fuera-de-línea
  - bloqueo-pesimista-fuera-de-línea
  - mapeador-de-datos
  - repositorio
  - arquitectura-sin-nada-compartido
---
# Estado de sesión en la base de datos

## Resumen

El estado de sesión en la base de datos guarda los datos de una conversación en curso en la propia base de datos de la aplicación, como filas ordinarias en tablas ordinarias, y deja en el cliente solo un identificador de sesión o de borrador. El servidor lee de la base de datos lo que necesita en cada solicitud y escribe los cambios antes de responder, así que no guarda nada en memoria entre solicitudes. Como la sesión vive junto a los datos confirmados, debes evitar que los datos pendientes se confundan con registros de negocio reales, y limpiar los borradores que las personas usuarias abandonan.

## Intención

Hacer que los niveles web y de aplicación no tengan estado y que el trabajo en curso sea durable y consultable, guardando los datos de sesión en la misma base de datos que los datos de negocio en los que eventualmente se convertirán.

## Problema

Un proveedor mayorista permite que sus clientes empresariales preparen órdenes de compra en un portal web. Una persona compradora empieza una orden el lunes, agrega cuarenta líneas del catálogo, se va a una reunión, continúa el martes desde otro portátil y le pide a una colega que la revise antes de enviarla el miércoles. Mientras tanto, el equipo de ventas del proveedor quiere ver las órdenes grandes que todavía se están preparando, para llamar al cliente sobre descuentos por volumen.

El [Estado de sesión en el cliente](../estado-de-sesión-en-el-cliente/) no puede contener cuarenta líneas, no sigue a la persona compradora a otro portátil y es invisible para el equipo de ventas. El [Estado de sesión en el servidor](../estado-de-sesión-en-el-servidor/) puede contener las líneas, pero vive en una caché con un tiempo de inactividad de 30 minutos y guarda el borrador como un blob opaco. La colega no puede abrirlo, el equipo de ventas no puede consultarlo y un desalojo de la caché el lunes por la noche pierde el trabajo de la persona compradora.

La orden en borrador se parece mucho a una orden real. Tiene líneas, productos, cantidades y un cliente. Su hogar natural son las tablas de órdenes. El problema es que un borrador no es una orden: no debe servirse, facturarse, contarse en los informes de ingresos ni apartar inventario para siempre.

## Contexto y fuerzas

- **Los servidores sin estado son fáciles de escalar.** Si cada solicitud lee su estado de la base de datos, cualquier instancia puede atender cualquier solicitud.
- **Algunas sesiones son largas y valiosas.** Perder horas de trabajo por un desalojo de la caché o un despliegue es inaceptable.
- **Otras personas necesitan ver el trabajo en curso.** Colegas, personas que aprueban, personal de soporte y analítica pueden consultar los borradores.
- **Los datos pendientes deben aislarse.** Los registros de negocio confirmados tienen reglas, informes y consumidores posteriores que los borradores no deben disparar.
- **La base de datos ya es el cuello de botella.** Leer y escribir datos de sesión en cada solicitud agrega carga al nivel más caro.
- **Las sesiones abandonadas se acumulan.** Sin limpieza, las filas de borradores crecen sin límite y hacen lentas las consultas sobre las tablas reales.

## Solución

Trata los datos de sesión como datos. En cada solicitud, el servidor toma el identificador de sesión del cliente (a menudo un ID de borrador en la URL o en una cookie), carga los registros relevantes de la base de datos, aplica el cambio y vuelve a escribir los registros. Ningún objeto sobrevive en memoria entre solicitudes.

La parte difícil es la frontera entre los datos pendientes y los confirmados. Fowler describe dos enfoques principales:

- **Una marca de pendiente en las tablas reales.** Agrega una columna de estado o `is_pending`, y un identificador de sesión, a las tablas que usa el borrador. Confirmar la [transacción de base de datos](https://en.wikipedia.org/wiki/Database_transaction) que termina la transacción de negocio cambia la marca. Cada consulta que debería ver solo datos confirmados debe filtrar por ella, lo cual es fácil de olvidar; las vistas o las políticas a nivel de fila ayudan.
- **Tablas de pendientes separadas.** Guarda los borradores en `draft_orders` y `draft_order_lines`, con el mismo esquema o uno más flexible, y cópialos a las tablas reales al confirmar. Las consultas de datos confirmados son seguras por defecto, al coste de un esquema duplicado y un paso de copia.

Los participantes son:

- **Identificador de sesión o de borrador**: la clave que el cliente devuelve; puede ser una clave primaria de la base de datos.
- **Registros de sesión**: filas que contienen el estado en curso, vinculadas al identificador.
- **Mapeador o repositorio**: carga y guarda los registros en cada solicitud, a menudo un [Mapeador de datos](../mapeador-de-datos/) o un [Repositorio](../repositorio/).
- **Paso de confirmación**: valida el borrador y lo convierte en datos de negocio confirmados en una sola transacción de base de datos.
- **Recolector**: una tarea programada que borra o archiva los borradores que expiraron.

## Estructura

```mermaid
flowchart LR
    B[Browser] -- "draftId" --> W1[Web server A]
    B -- "draftId" --> W2[Web server B]
    W1 -- "load / save draft rows" --> DB[(Database)]
    W2 -- "load / save draft rows" --> DB
    DB --- D["purchase_orders (status = draft)"]
    DB --- C["purchase_orders (status = submitted)"]
    R[Reaper job] -- "delete expired drafts" --> DB
    Rep[Reports and fulfillment] -- "status = submitted only" --> DB
```

Cada solicitud pasa por la base de datos, así que cualquier servidor web puede atenderla. Las órdenes en borrador y las enviadas comparten tablas pero se separan por estado, y cada consumidor de datos confirmados filtra por él. El recolector elimina los borradores que nadie ha tocado durante un periodo establecido.

## Ejemplo

Este ejemplo usa el enfoque de la marca de pendiente: los borradores viven en `purchase_orders` con `status = 'draft'`. Una pequeña interfaz `Db` hace las veces de un cliente de PostgreSQL.

```typescript
export interface Db {
  query<Row>(sql: string, params?: unknown[]): Promise<Row[]>;
  transaction<T>(work: (tx: Db) => Promise<T>): Promise<T>;
}

export interface DraftLine { sku: string; quantity: number; unitPriceCents: number }
export interface DraftOrder {
  id: string;
  customerId: string;
  version: number;
  lines: DraftLine[];
  updatedAt: Date;
}

export class ConcurrentEditError extends Error {}

export class DraftOrderStore {
  constructor(private readonly db: Db, private readonly draftLifetimeDays = 14) {}

  async start(customerId: string, createdBy: string): Promise<string> {
    const [row] = await this.db.query<{ id: string }>(
      `INSERT INTO purchase_orders (customer_id, created_by, status, version, updated_at)
       VALUES ($1, $2, 'draft', 1, now()) RETURNING id`,
      [customerId, createdBy],
    );
    return row.id;
  }

  async load(draftId: string, customerId: string): Promise<DraftOrder | undefined> {
    const [order] = await this.db.query<{ id: string; customer_id: string; version: number; updated_at: Date }>(
      `SELECT id, customer_id, version, updated_at FROM purchase_orders
       WHERE id = $1 AND customer_id = $2 AND status = 'draft'`,
      [draftId, customerId],
    );
    if (!order) return undefined;
    const lines = await this.db.query<{ sku: string; quantity: number; unit_price_cents: number }>(
      `SELECT sku, quantity, unit_price_cents FROM purchase_order_lines WHERE order_id = $1 ORDER BY sku`,
      [draftId],
    );
    return {
      id: order.id,
      customerId: order.customer_id,
      version: order.version,
      updatedAt: order.updated_at,
      lines: lines.map((l) => ({ sku: l.sku, quantity: l.quantity, unitPriceCents: l.unit_price_cents })),
    };
  }

  async setLine(draft: DraftOrder, line: DraftLine): Promise<number> {
    return this.db.transaction(async (tx) => {
      const bumped = await tx.query<{ version: number }>(
        `UPDATE purchase_orders SET version = version + 1, updated_at = now()
         WHERE id = $1 AND status = 'draft' AND version = $2 RETURNING version`,
        [draft.id, draft.version],
      );
      if (bumped.length === 0) throw new ConcurrentEditError(`Draft ${draft.id} changed or was submitted`);
      if (line.quantity === 0) {
        await tx.query(`DELETE FROM purchase_order_lines WHERE order_id = $1 AND sku = $2`, [draft.id, line.sku]);
      } else {
        await tx.query(
          `INSERT INTO purchase_order_lines (order_id, sku, quantity, unit_price_cents)
           VALUES ($1, $2, $3, $4)
           ON CONFLICT (order_id, sku) DO UPDATE SET quantity = EXCLUDED.quantity,
             unit_price_cents = EXCLUDED.unit_price_cents`,
          [draft.id, line.sku, line.quantity, line.unitPriceCents],
        );
      }
      return bumped[0].version;
    });
  }

  async submit(draft: DraftOrder): Promise<void> {
    if (draft.lines.length === 0) throw new Error("Cannot submit an empty order");
    await this.db.transaction(async (tx) => {
      const updated = await tx.query<{ id: string }>(
        `UPDATE purchase_orders SET status = 'submitted', submitted_at = now(), version = version + 1
         WHERE id = $1 AND status = 'draft' AND version = $2 RETURNING id`,
        [draft.id, draft.version],
      );
      if (updated.length === 0) throw new ConcurrentEditError(`Draft ${draft.id} changed or was submitted`);
      await tx.query(`INSERT INTO outbox (topic, payload) VALUES ('order-submitted', $1)`, [
        JSON.stringify({ orderId: draft.id }),
      ]);
    });
  }

  async reapExpired(): Promise<number> {
    const removed = await this.db.query<{ id: string }>(
      `DELETE FROM purchase_orders
       WHERE status = 'draft' AND updated_at < now() - make_interval(days => $1)
       RETURNING id`,
      [this.draftLifetimeDays],
    );
    return removed.length; // lines go too, via ON DELETE CASCADE
  }
}
```

Un manejador de solicitudes carga el borrador, aplica un cambio y devuelve. No se guarda nada en memoria, así que la siguiente solicitud puede ir a cualquier parte, y la colega que revisa la orden ve exactamente lo que guardó la persona compradora.

```typescript
declare const drafts: DraftOrderStore;
declare function currentCustomerId(request: Request): Promise<string>;
declare function priceFor(customerId: string, sku: string): Promise<number>;

export async function handleSetLine(request: Request, draftId: string): Promise<Response> {
  const customerId = await currentCustomerId(request);
  const draft = await drafts.load(draftId, customerId);
  if (!draft) return new Response("Draft not found", { status: 404 });

  const { sku, quantity, expectedVersion } = (await request.json()) as {
    sku: string; quantity: number; expectedVersion: number;
  };
  if (expectedVersion !== draft.version) return new Response("Draft changed; reload", { status: 409 });

  try {
    const version = await drafts.setLine(draft, { sku, quantity, unitPriceCents: await priceFor(customerId, sku) });
    return Response.json({ draftId, version });
  } catch (error) {
    if (error instanceof ConcurrentEditError) return new Response(error.message, { status: 409 });
    throw error;
  }
}

// Run hourly from a scheduler
export async function reapDrafts(): Promise<void> {
  const count = await drafts.reapExpired();
  console.info(`Removed ${count} expired draft orders`);
}
```

Tres detalles sostienen el diseño. La columna `version` es un [Bloqueo optimista fuera de línea](../bloqueo-optimista-fuera-de-línea/), así que la persona compradora y la revisora no pueden sobrescribirse en silencio. El envío es una sola transacción de base de datos que cambia el estado y escribe un mensaje en el outbox, así que los sistemas posteriores solo se enteran de las órdenes confirmadas. Y el recolector evita que los borradores abandonados se acumulen en las tablas reales.

## Cuándo usarlo

- El trabajo en curso es de larga duración y lo bastante valioso como para que perderlo enoje a las personas usuarias.
- Varias personas, dispositivos o procesos de back office necesitan ver o continuar el mismo trabajo en curso.
- Quieres servidores de aplicaciones sin estado y no tienes una caché compartida, o no quieres depender de una.
- Los datos de sesión se parecen mucho a los datos de negocio confirmados en los que se convertirán.
- Necesitas generar informes sobre la actividad en curso, como carritos abandonados u órdenes que se están preparando.

## Cuándo no usarlo

- La sesión es corta, pequeña y privada; el [Estado de sesión en el cliente](../estado-de-sesión-en-el-cliente/) o el [Estado de sesión en el servidor](../estado-de-sesión-en-el-servidor/) cuestan mucho menos.
- Cada solicitud golpearía fuertemente la base de datos solo para reconstruir el contexto de la sesión, y la base de datos ya es tu cuello de botella.
- La mayoría de las sesiones son anónimas y se abandonan en minutos, así que la base de datos se llena de basura más rápido de lo que un recolector puede limpiarla.
- Tus consultas de datos confirmados son numerosas y están repartidas entre equipos, y no puedes lograr de forma fiable que todas filtren las filas pendientes. Usa tablas de pendientes separadas, u otro patrón.
- El estado de la sesión es puramente de presentación, como la pestaña seleccionada o el orden de clasificación.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Los servidores de aplicaciones no guardan estado y escalan libremente | Cada solicitud paga lecturas y escrituras en la base de datos |
| Los borradores sobreviven a los reinicios, los despliegues y las ausencias largas | Los datos pendientes deben aislarse de los confirmados en todas partes |
| El trabajo en curso es visible para colegas, soporte y informes | Las sesiones abandonadas necesitan un recolector y engordan las tablas |
| Reutiliza el esquema, los mapeadores y los respaldos existentes | La concurrencia entre editores necesita bloqueo explícito |
| Durable y transaccional, como cualquier otro dato de negocio | Los cambios de esquema deben considerar los borradores con formas viejas |

La tensión central está entre la durabilidad y el coste. Poner el estado de sesión en la base de datos lo hace tan seguro y visible como tus datos de negocio, que es exactamente lo que necesita el trabajo largo, compartido y valioso. También hace que la base de datos pague por cada tecla de cada visitante, y difumina la línea entre «alguien está pensando en esto» y «esto pasó». El patrón rinde frutos cuando las sesiones son pocas, largas y valiosas; se vuelve una carga cuando son muchas, cortas y desechables.

## Notas de implementación

- **Haz que el aislamiento de los pendientes sea difícil de olvidar.** Pon las consultas de solo confirmados detrás de vistas o políticas de seguridad a nivel de fila, o usa tablas de pendientes separadas. Un `WHERE status = 'submitted'` olvidado terminará facturando un borrador.
- **Relaja las restricciones para los borradores con cuidado.** Los borradores a menudo están incompletos. Permite nulos donde un borrador los necesite e impón la completitud en el paso de confirmación y con restricciones check que dependan del estado.
- **Acota el acceso.** Carga los borradores por identificador y por dueño, como hace `load` con `customerId`, para que un ID adivinado no pueda abrir el borrador de otra persona.
- **Usa bloqueo optimista.** Una columna de versión detecta las ediciones concurrentes desde dos pestañas o de dos personas. Usa un [Bloqueo pesimista fuera de línea](../bloqueo-pesimista-fuera-de-línea/) solo cuando los conflictos sean frecuentes y caros.
- **Indexa para el recolector.** Un índice sobre `(status, updated_at)` mantiene barata la limpieza.
- **No apartes recursos escasos de forma indefinida.** Si un borrador aparta inventario o un horario, dale a ese apartado su propia expiración corta.
- **Combina patrones donde ayude.** Es común guardar el estado de presentación diminuto en el cliente o en la memoria del servidor, y solo el borrador valioso en la base de datos.

## Usos conocidos

- Los clientes de correo y los servicios de correo web que guardan los borradores de mensajes del lado del servidor para que aparezcan en cada dispositivo.
- Los sistemas de gestión de contenido como WordPress, que guardan las entradas sin publicar y las revisiones como filas en la misma tabla que las entradas publicadas, distinguidas por una columna de estado.
- Los portales de pedidos y compras entre empresas con carritos guardados y requisiciones en espera de aprobación.
- El backend de sesiones en base de datos de Django guarda los datos de sesión en una tabla, aunque como un blob serializado; está entre este patrón y el [Estado de sesión en el servidor](../estado-de-sesión-en-el-servidor/).

## Patrones relacionados

- [Estado de sesión en el servidor](../estado-de-sesión-en-el-servidor/): guarda la sesión como un objeto opaco en el servidor; elígelo cuando nadie más necesite consultar los datos.
- [Estado de sesión en el cliente](../estado-de-sesión-en-el-cliente/): guarda la sesión en el cliente; la opción más barata para un estado pequeño y privado.
- [Bloqueo optimista fuera de línea](../bloqueo-optimista-fuera-de-línea/): detecta ediciones en conflicto al mismo borrador entre solicitudes.
- [Bloqueo pesimista fuera de línea](../bloqueo-pesimista-fuera-de-línea/): previene los conflictos dejando que una sola persona editora reclame el borrador.
- [Unidad de trabajo](../unidad-de-trabajo/): el paso de confirmación a menudo se ejecuta dentro de una, convirtiendo un borrador en registros confirmados de forma atómica.
- [Mapeador de datos](../mapeador-de-datos/): carga y guarda los registros de sesión como cualquier otro objeto de dominio.
- [Repositorio](../repositorio/): un hogar natural para las consultas que deben distinguir los datos pendientes de los confirmados.
- [Arquitectura sin nada compartido](../arquitectura-sin-nada-compartido/): el nivel de aplicación sin estado que este patrón hace posible, con la base de datos como componente compartido.

## Referencias y lecturas adicionales

- Martin Fowler, *Patterns of Enterprise Application Architecture*, Addison-Wesley, 2002, capítulo 6, «Session State», y capítulo 17, «Session State Patterns». <https://martinfowler.com/books/eaa.html>
- Martin Fowler, «Database Session State», catálogo de *Patterns of Enterprise Application Architecture*. <https://martinfowler.com/eaaCatalog/databaseSessionState.html>
- Martin Fowler, «Server Session State», catálogo de *Patterns of Enterprise Application Architecture*. <https://martinfowler.com/eaaCatalog/serverSessionState.html>
- Martin Fowler, «Client Session State», catálogo de *Patterns of Enterprise Application Architecture*. <https://martinfowler.com/eaaCatalog/clientSessionState.html>
- OWASP, «Session Management Cheat Sheet». <https://cheatsheetseries.owasp.org/cheatsheets/Session_Management_Cheat_Sheet.html>
- Documentación de Django, «How to use sessions». <https://docs.djangoproject.com/en/stable/topics/http/sessions/>
- Wikipedia, «Session (computer science)». <https://en.wikipedia.org/wiki/Session_(computer_science)>
