---
title: Multitenencia
slug: multitenencia
category: architecture
kind: pattern
summary: Atiende a muchas organizaciones cliente desde un solo despliegue de una aplicación, compartiendo la infraestructura y manteniendo aislados los datos, la configuración y el rendimiento de cada inquilino.
aliases:
  - Arquitectura multiinquilino
  - Multiinquilino
  - Multitenancy
  - Multi-tenant architecture
  - Multi-tenancy
tags:
  - saas
  - isolation
  - data
  - cloud
related:
  - sellos-de-despliegue
  - fragmentación
  - arquitectura-basada-en-celdas
  - vecino-ruidoso
  - estrangulamiento
  - mamparo
  - identidad-federada
  - fragmentación-aleatoria
---
# Multitenencia

## Resumen

Una aplicación multiinquilino atiende a muchos clientes, llamados inquilinos, desde código compartido e infraestructura compartida, mientras hace que cada inquilino sienta que tiene el sistema para él solo. La decisión de diseño central es *cuánto* compartir: desde una base de datos con una columna de inquilino en cada fila, pasando por una base de datos por inquilino, hasta una pila completa por inquilino. Cada paso hacia compartir más reduce el coste y el esfuerzo operativo; cada paso hacia separar más fortalece el aislamiento y la flexibilidad por inquilino.

## También conocido como

Arquitectura multiinquilino, multiinquilino (multi-tenancy). Lo opuesto, un despliegue por cliente, normalmente se llama de un solo inquilino.

## Intención

Operar un producto para muchas organizaciones de forma económica, con una base de código y un proceso operativo, sin dejar que un inquilino vea, ralentice o rompa los datos y la experiencia de otro.

## Problema

Una empresa pequeña vende software de facturación a despachos contables. Sus primeros diez clientes recibieron cada uno su propio servidor, su propia base de datos y una copia de la aplicación, configurada a mano. Funcionaba, y era fácil de razonar.

Con 400 clientes ya no funciona. Un parche de seguridad significa 400 despliegues, y algunos fallan de formas distintas en cada cliente porque las copias se han desalineado. La mayoría de los servidores están al 3 % de utilización, pero cada uno sigue costando dinero. Dar de alta un despacho nuevo le lleva medio día a alguien de soporte. Hacer informes entre clientes, para la facturación o la analítica del producto, significa consultar 400 bases de datos.

La solución obvia, un solo despliegue compartido, plantea preguntas nuevas que el equipo nunca había tenido que responder. ¿Cómo sabe cada consulta qué facturas de qué despacho puede devolver, y qué pasa la primera vez que alguien de desarrollo olvida el filtro? ¿Qué impide que la importación por lotes de fin de año de un despacho haga lenta la aplicación para todos los demás? ¿Cómo le ofreces a un cliente empresarial grande su propia base de datos, que exige su contrato, sin mantener dos productos? ¿Cómo restauras los datos de un despacho después de que borró algo por error, sin revertir a todos?

## Contexto y fuerzas

- **El coste y las operaciones favorecen compartir.** Un despliegue, una migración de esquema y capacidad compartida son mucho más baratos que cientos de copias.
- **La seguridad y el cumplimiento favorecen separar.** Una fuga de datos entre inquilinos está entre los peores fallos que puede tener un producto de [software como servicio](https://en.wikipedia.org/wiki/Software_as_a_service) (SaaS), y algunos clientes exigen por contrato recursos dedicados o residencia de los datos.
- **El aislamiento de rendimiento es difícil sobre recursos compartidos.** Un inquilino ocupado puede dejar sin recursos a los demás, el antipatrón del [Vecino ruidoso](../vecino-ruidoso/).
- **Los inquilinos son distintos.** Un despacho de cinco personas y una empresa de 5000 quieren límites, funcionalidades y a veces aislamiento distintos.
- **Las operaciones por inquilino siguen ocurriendo.** Las copias de seguridad, las restauraciones, las exportaciones, las migraciones entre niveles y las bajas tienen que funcionar para un inquilino a la vez.
- **Cada capa debe estar de acuerdo en quién es el inquilino.** La identidad, el enrutamiento, el acceso a datos, la caché, los logs y la facturación necesitan todos el mismo contexto de inquilino.

## Solución

Haz del inquilino un concepto de primera clase que fluya por todo el sistema, y elige de forma deliberada un modelo de inquilinato para cada capa.

Los modelos comunes para los datos son:

- **Compartido (esquema compartido).** Todos los inquilinos comparten tablas; cada fila lleva un `tenant_id`, y cada consulta filtra por él. Es lo más barato y simple de operar, con el aislamiento más débil.
- **Puente (esquema o base de datos por inquilino en servidores compartidos).** Cada inquilino recibe su propio esquema o su propia base de datos, alojados en servidores de base de datos compartidos. Un aislamiento más fuerte y una restauración por inquilino fácil, al coste de muchos más objetos que migrar.
- **Silo (pila dedicada).** Un inquilino recibe su propia base de datos o toda su pila. El aislamiento y la flexibilidad más fuertes, el coste más alto. A menudo se reserva para los niveles premium.

La mayoría de los productos maduros mezclan estos modelos: compartido para la larga cola, silo para los inquilinos más grandes o más regulados, todos ejecutando el mismo código.

Los participantes son:

- **Catálogo de inquilinos**: el registro autorizado de los inquilinos, su plan, su modelo de aislamiento, su región y dónde viven sus datos.
- **Resolución del inquilino**: establece el inquilino de cada solicitud a partir de una fuente fiable, normalmente un claim en un token de identidad verificado, a menudo emitido mediante [Identidad federada](../identidad-federada/).
- **Contexto del inquilino**: lleva el inquilino resuelto a lo largo de la solicitud para que cada capa use el mismo valor.
- **Capa de acceso a datos**: enruta a la base de datos del inquilino e impone el filtrado por inquilino, idealmente respaldada por la [seguridad a nivel de fila](https://en.wikipedia.org/wiki/Row-level_security) de la base de datos para que un filtro olvidado falle cerrado.
- **Límites por inquilino**: cuotas y [Estrangulamiento](../estrangulamiento/) que impiden que un inquilino consuma la capacidad compartida.

El multiinquilino es la meta arquitectónica; varios patrones del catálogo ayudan a implementarlo. La [Fragmentación](../fragmentación/) reparte los datos entre bases de datos, y el id del inquilino es una clave de fragmentación natural. Los [Sellos de despliegue](../sellos-de-despliegue/) ejecutan varias copias independientes de toda la pila, cada una alojando a un grupo de inquilinos, lo que limita el radio de impacto y escala hacia fuera. La [Arquitectura basada en celdas](../arquitectura-basada-en-celdas/) aplica la misma idea con un aislamiento y un enrutamiento más estrictos. El [Mamparo](../mamparo/) y la [Fragmentación aleatoria](../fragmentación-aleatoria/) contienen el impacto de un inquilino que se porta mal.

## Estructura

```mermaid
flowchart LR
    U[User of tenant Acme] -->|token with tenant claim| API[Application]
    API --> RES[Tenant resolution]
    RES --> CAT[(Tenant catalog)]
    RES --> CTX[Tenant context]
    CTX --> Q[Per-tenant quota]
    CTX --> ROUTER[Data router]
    ROUTER -->|pooled tenants| POOL[(Shared database, row-level security)]
    ROUTER -->|enterprise tenant| DED[(Dedicated database)]
```

Una solicitud llega con un token de identidad. La resolución del inquilino lee el claim del inquilino, busca al inquilino en el catálogo y construye un contexto que usa el resto de la solicitud. La verificación de cuotas aplica los límites del plan del inquilino. El enrutador de datos elige la base de datos del inquilino, compartida o dedicada, y fija el inquilino en la conexión para que la seguridad a nivel de fila filtre cada consulta. El código de la aplicación por encima del enrutador es idéntico para todos los inquilinos.

## Ejemplo

Un servicio de facturación resuelve el inquilino a partir de un token verificado, impone los límites del plan y ejecuta cada consulta en una transacción que le dice a PostgreSQL qué inquilino está activo. Una política de seguridad a nivel de fila en la base de datos (que se muestra después del código) hace del filtro por inquilino una garantía y no una convención.

```typescript
type IsolationModel = "pooled" | "dedicated";
type Plan = "starter" | "business" | "enterprise";

interface TenantRecord {
  id: string;
  name: string;
  isolation: IsolationModel;
  databaseKey: string; // for example "pool-eu-1" or "dedicated-acme"
  plan: Plan;
  status: "active" | "suspended";
}

interface VerifiedToken {
  subject: string;
  tenantId: string; // claim set by the identity provider, never by the client
}

interface SqlClient {
  query<T>(sql: string, params: unknown[]): Promise<T[]>;
  transaction<R>(fn: (tx: SqlClient) => Promise<R>): Promise<R>;
}

class TenantAccessError extends Error {}
class QuotaExceededError extends Error {}

interface TenantContext {
  readonly tenant: TenantRecord;
  readonly userId: string;
}

class TenantCatalog {
  constructor(private readonly records: ReadonlyMap<string, TenantRecord>) {}

  resolve(token: VerifiedToken): TenantContext {
    const tenant = this.records.get(token.tenantId);
    if (!tenant) throw new TenantAccessError(`Unknown tenant ${token.tenantId}`);
    if (tenant.status !== "active") throw new TenantAccessError(`Tenant ${tenant.id} is suspended`);
    return { tenant, userId: token.subject };
  }
}

class TenantQuota {
  private static readonly perMinute: Record<Plan, number> = { starter: 60, business: 600, enterprise: 6_000 };
  private readonly windows = new Map<string, { windowStart: number; count: number }>();

  constructor(private readonly now: () => number = Date.now) {}

  consume(ctx: TenantContext): void {
    const minute = Math.floor(this.now() / 60_000);
    const current = this.windows.get(ctx.tenant.id);
    const window = current && current.windowStart === minute ? current : { windowStart: minute, count: 0 };
    if (window.count >= TenantQuota.perMinute[ctx.tenant.plan]) {
      throw new QuotaExceededError(`Tenant ${ctx.tenant.id} exceeded its ${ctx.tenant.plan} plan limit`);
    }
    window.count++;
    this.windows.set(ctx.tenant.id, window);
  }
}

class TenantDataRouter {
  constructor(private readonly databases: ReadonlyMap<string, SqlClient>) {}

  // Every unit of work runs in a transaction scoped to exactly one tenant.
  withTenant<R>(ctx: TenantContext, work: (tx: SqlClient) => Promise<R>): Promise<R> {
    const db = this.databases.get(ctx.tenant.databaseKey);
    if (!db) throw new Error(`No database configured for key ${ctx.tenant.databaseKey}`);
    return db.transaction(async (tx) => {
      // "true" makes the setting local to this transaction, so pooled connections never leak it.
      await tx.query("select set_config('app.tenant_id', $1, true)", [ctx.tenant.id]);
      return work(tx);
    });
  }
}

interface OverdueInvoice {
  invoiceNumber: string;
  clientName: string;
  amountCents: number;
  dueDate: string;
}

class InvoiceRepository {
  constructor(private readonly router: TenantDataRouter) {}

  listOverdue(ctx: TenantContext, asOf: Date): Promise<OverdueInvoice[]> {
    return this.router.withTenant(ctx, (tx) =>
      tx.query<OverdueInvoice>(
        `select invoice_number as "invoiceNumber", client_name as "clientName",
                amount_cents as "amountCents", due_date as "dueDate"
           from invoices
          where tenant_id = $1 and paid_at is null and due_date < $2
          order by due_date`,
        [ctx.tenant.id, asOf.toISOString()],
      ),
    );
  }
}

// Usage inside a request handler
declare const catalog: TenantCatalog;
declare const router: TenantDataRouter;
const quota = new TenantQuota();
const invoices = new InvoiceRepository(router);

async function getOverdueInvoices(token: VerifiedToken): Promise<OverdueInvoice[]> {
  const ctx = catalog.resolve(token);
  quota.consume(ctx);
  return invoices.listOverdue(ctx, new Date());
}
```

La base de datos compartida lleva una política como esta, así que una consulta que olvide `where tenant_id = $1` no devuelve nada en lugar de las facturas de todos:

```sql
alter table invoices enable row level security;
alter table invoices force row level security;
create policy tenant_isolation on invoices
  using (tenant_id = current_setting('app.tenant_id', true));
```

Vale la pena conservar el filtro explícito por `tenant_id` en la consulta: permite que la base de datos use el índice compuesto que empieza con `tenant_id`, y documenta la intención. La política es la red de seguridad, y la aplicación debe conectarse con un rol sujeto a ella, no como dueña de la tabla ni como superusuario. Mover a un inquilino de compartido a dedicado es una migración de datos más una actualización del catálogo; ningún código de la aplicación cambia.

## Cuándo usarlo

- Vendes el mismo producto a muchas organizaciones y quieres una base de código, un proceso de publicación e infraestructura compartida.
- La mayoría de los inquilinos son pequeños y su carga individual es baja o en ráfagas, así que compartir capacidad ahorra mucho dinero.
- Necesitas un alta rápida y de autoservicio, donde crear un inquilino es una entrada en el catálogo y no un proyecto.
- Algunos clientes necesitan un aislamiento más fuerte que otros, y quieres niveles en lugar de productos separados.
- Necesitas operaciones entre inquilinos como la facturación, la analítica y las actualizaciones de toda la flota.

## Cuándo no usarlo

- Tienes un puñado de clientes muy grandes, cada uno con una personalización pesada y única. Los despliegues separados de un solo inquilino pueden ser más simples y son más fáciles de vender.
- La regulación o los contratos prohíben cualquier infraestructura compartida en todo tu mercado. Entonces necesitas silos en todas partes, y la maquinaria del modelo compartido es sobrecarga.
- En una aplicación interna con una sola organización como única usuaria. El multiinquilino resuelve un problema que no tienes.
- Cuando el «inquilino» en realidad es solo una persona usuaria o un equipo dentro de un cliente. La autorización ordinaria basta; el inquilinato trata del aislamiento entre clientes.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Un coste por inquilino mucho menor gracias a la capacidad compartida | Riesgo de fugas de datos entre inquilinos si el aislamiento se impone solo por convención |
| Un despliegue y un camino de migración para todos | Los vecinos ruidosos pueden degradar el rendimiento de todos los inquilinos en recursos compartidos |
| Alta rápida y automatizada | La copia de seguridad, la restauración y la exportación por inquilino son más difíciles en los modelos compartidos |
| La analítica y la facturación entre inquilinos son directas | Cada capa (claves de caché, logs, colas, búsqueda) debe llevar el contexto del inquilino |
| Los niveles pueden mezclar aislamiento compartido y dedicado sobre el mismo código | Mayor radio de impacto: una mala publicación o una caída golpea a todos los inquilinos |

La tensión central está entre las economías de compartir y la fuerza del aislamiento. Cada recurso compartido es a la vez un ahorro y un canal por el cual un inquilino puede afectar a otro. Decide por capa y por nivel en lugar de una sola vez para todo el sistema: cómputo compartido con cuotas por inquilino, datos compartidos con seguridad a nivel de fila para los inquilinos pequeños, bases de datos dedicadas para los regulados, y [Sellos de despliegue](../sellos-de-despliegue/) para limitar a cuántos inquilinos puede alcanzar un solo fallo.

## Notas de implementación

- **Deriva el inquilino de la identidad autenticada.** Nunca confíes solo en un id de inquilino que venga de un encabezado, una cadena de consulta o el cuerpo de la solicitud. Un subdominio puede elegir una página de inicio de sesión, pero el token decide el acceso.
- **Falla cerrado.** Usa seguridad a nivel de fila o bases de datos separadas para que la falta de contexto de inquilino no devuelva nada o devuelva un error, nunca todas las filas.
- **Pon `tenant_id` primero en las claves y los índices compuestos** de las tablas compartidas, e inclúyelo en cada restricción de unicidad.
- **Acota también todo lo demás.** Las claves de caché, los prefijos del almacenamiento de objetos, los índices de búsqueda, los metadatos de los mensajes, los campos de los logs y las etiquetas de las métricas necesitan todos el inquilino.
- **Prueba el aislamiento de forma explícita.** Escribe pruebas que creen dos inquilinos y verifiquen que ninguna API, informe ni exportación de uno devuelva nunca los datos del otro.
- **Planifica los movimientos de inquilinos.** Mantén en el catálogo el mapeo de inquilino a base de datos, para que puedas rebalancear los inquilinos entre fragmentos o promover a uno a una base de datos dedicada.
- **Aplica límites por inquilino** en el borde y en las operaciones caras como las importaciones y los informes, y mide el uso de recursos por inquilino para ponerles precio a los planes y detectar a los vecinos ruidosos.

## Usos conocidos

- Salesforce construyó su plataforma sobre una base de datos multiinquilino compartida y dirigida por metadatos, un diseño que ha descrito públicamente.
- La seguridad a nivel de fila de PostgreSQL y la extensión Citus se usan comúnmente para implementar el inquilinato compartido con el id del inquilino como clave de distribución.
- El Azure Architecture Center de Microsoft publica una extensa guía sobre multiinquilino, que incluye los modelos de inquilinato y los sellos de despliegue.
- AWS publica una guía de SaaS que describe los modelos de aislamiento silo, pool y bridge.

## Patrones relacionados

- [Sellos de despliegue](../sellos-de-despliegue/): copias de toda la pila, cada una atendiendo a un grupo de inquilinos, para escalar y limitar el radio de impacto.
- [Fragmentación](../fragmentación/): reparte los datos entre bases de datos; el id del inquilino es a menudo la clave de fragmentación.
- [Arquitectura basada en celdas](../arquitectura-basada-en-celdas/): celdas fuertemente aisladas con una capa de enrutamiento, una forma más estricta de los sellos.
- [Vecino ruidoso](../vecino-ruidoso/): el antipatrón donde un inquilino degrada a otros en recursos compartidos.
- [Estrangulamiento](../estrangulamiento/): impone límites por inquilino sobre la capacidad compartida.
- [Mamparo](../mamparo/): particiona los recursos para que el fallo o la carga de un inquilino no pueda agotarlos todos.
- [Identidad federada](../identidad-federada/): permite que los inquilinos traigan sus propios proveedores de identidad mientras la aplicación recibe un claim de inquilino fiable.
- [Fragmentación aleatoria](../fragmentación-aleatoria/): asigna a los inquilinos subconjuntos solapados de recursos para reducir el impacto de un inquilino malo.

## Referencias y lecturas adicionales

- Microsoft, «Architect multitenant solutions on Azure», Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/guide/multitenant/overview>
- Microsoft, «Tenancy models to consider for a multitenant solution», Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/guide/multitenant/considerations/tenancy-models>
- Microsoft, «Multitenant SaaS database tenancy patterns», documentación de Azure SQL. <https://learn.microsoft.com/en-us/azure/azure-sql/database/saas-tenancy-app-design-patterns>
- Amazon Web Services, «SaaS Tenant Isolation Strategies», whitepaper de AWS. <https://docs.aws.amazon.com/whitepapers/latest/saas-tenant-isolation-strategies/saas-tenant-isolation-strategies.html>
- Tod Golding, *Building Multi-Tenant SaaS Architectures*, O'Reilly, 2024.
- Frederick Chong, Gianpaolo Carraro y Roger Wolter, «Multi-Tenant Data Architecture», Microsoft, 2006.
- Documentación de PostgreSQL, «Row Security Policies». <https://www.postgresql.org/docs/current/ddl-rowsecurity.html>
- Wikipedia, «Multitenancy». <https://en.wikipedia.org/wiki/Multitenancy>
