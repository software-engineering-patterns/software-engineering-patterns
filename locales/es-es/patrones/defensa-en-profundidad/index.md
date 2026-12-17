---
title: Defensa en profundidad
slug: defensa-en-profundidad
category: security
kind: pattern
summary: Protege un activo con varias capas independientes de controles para que el fallo de cualquiera de ellas no lo deje expuesto.
aliases:
  - Seguridad en capas
  - Defensa en capas
  - Defense in Depth
  - Layered Security
  - Layered Defense
tags:
  - security
  - architecture
  - risk-management
  - access-control
related:
  - principio-de-mínimo-privilegio
  - arquitectura-de-confianza-cero
  - mediación-completa
  - validación-de-entradas
  - caja-de-arena
  - pista-de-auditoría
  - mamparo
  - economía-de-mecanismos
---
# Defensa en profundidad

## Resumen

La defensa en profundidad pone varios controles de seguridad independientes entre una persona atacante y un activo, para que un solo error, una mala configuración o una credencial robada no lleven directo a una brecha. Cada capa supone que las que están delante de ella ya pudieron haber fallado. El objetivo es convertir «un error y ya nos vulneraron» en «varios errores sin relación, al mismo tiempo, antes de que alguien lo note».

## También conocido como

Seguridad en capas (Layered Security), defensa en capas (Layered Defense). La ingeniería de seguridad física describe la misma idea con el [modelo del queso suizo](https://en.wikipedia.org/wiki/Swiss_cheese_model): cada rebanada tiene agujeros, y un accidente ocurre solo cuando los agujeros se alinean.

## Intención

Hacer que la seguridad de un activo sea independiente de la corrección de cualquier control individual, y ganar tiempo para detectar y responder cuando un control falla.

## Problema

Imagina un servicio de documentos para un despacho de abogados. Las personas clientes inician sesión mediante un front end web, que llama a una API interna, que lee archivos de un almacenamiento de objetos y metadatos de una base de datos. El equipo puso todo su esfuerzo de seguridad en un solo lugar: el API gateway comprueba un token de sesión, y todo lo que está detrás del gateway confía en cada solicitud que recibe.

Después ocurren tres cosas ordinarias a lo largo de un año. Una persona desarrolladora añade una ruta de depuración que una regla de ingress mal configurada expone directamente, saltándose el gateway. Un error de [falsificación de solicitudes del lado del servidor](https://en.wikipedia.org/wiki/Server-side_request_forgery) en un generador de miniaturas permite que una persona atacante haga que la API interna se llame a sí misma. Y el usuario de base de datos de la API, creado hace años «temporalmente», puede leer las filas de todos los clientes.

Ninguna de estas es exótica. Lo que las hace catastróficas es que el gateway era el único control. Una vez que algo pasó más allá de él, nada más preguntaba si quien llamaba debía ver los documentos de este cliente. El diseño tenía un [punto único de fallo](https://en.wikipedia.org/wiki/Single_point_of_failure), y los puntos únicos de fallo de seguridad fallan en silencio: ninguna alarma suena cuando una persona atacante rodea el único muro que construiste.

## Contexto y fuerzas

- **Todo control tiene errores.** Las bibliotecas de autenticación tienen vulnerabilidades, las reglas de firewall se desvían y las revisiones de código pasan cosas por alto. No puedes hacer perfecta ninguna capa individual.
- **Las personas atacantes encadenan debilidades.** Las brechas reales rara vez explotan un solo fallo. Combinan un error pequeño con un rol permisivo y una alerta faltante.
- **Las capas cuestan dinero y latencia.** Cada comprobación añade código que mantener, un poco de latencia y una cosa más que puede rechazar a una persona usuaria legítima.
- **Las capas correlacionadas son profundidad falsa.** Tres comprobaciones que llaman a la misma función con errores, o que confían en el mismo encabezado, fallan juntas.
- **La detección importa tanto como la prevención.** Una brecha encontrada en una hora es mucho más barata que una encontrada en un año.
- **Las personas operan el sistema.** Las capas que son dolorosas de usar se desactivan, se rodean o reciben excepciones generales.

## Solución

Identifica el activo que vale la pena proteger, y después coloca controles de distintos tipos en distintos puntos de cada camino hacia él, para que una persona atacante tenga que vencer varios de ellos, y para que vencer uno probablemente se note.

Las capas caen en tres grandes familias:

- **Controles preventivos**, que detienen una acción: segmentación de red, autenticación, comprobaciones de autorización, validación de entradas (consulta [Validación de entradas](../validación-de-entradas/)), permisos de base de datos, cifrado en reposo.
- **Controles detectivos**, que notan una acción: una pista de auditoría (consulta [Pista de auditoría](../pista-de-auditoría/)), alertas de anomalías, monitorización de integridad.
- **Controles de respuesta**, que limitan el daño una vez que algo se detecta: revocación de credenciales, aislamiento automático, copias de seguridad, límites de tasa que frenan la exfiltración masiva.

Los participantes son:

- **Activo**: los datos o la capacidad que se protegen, como los documentos de las personas clientes.
- **Capas**: controles independientes en el camino hacia el activo, cada uno aplicado por un mecanismo distinto e idealmente propiedad de un componente distinto.
- **Fronteras de confianza**: puntos donde los datos o las solicitudes pasan de código menos fiable a código más fiable. Cada frontera es un lugar natural para una capa.
- **Monitorización**: la capa detectiva que convierte un control que falló en un incidente sobre el que alguien puede actuar.

La regla más importante es la independencia. Dos capas añaden profundidad real solo cuando es poco probable que el fallo que rompe una rompa la otra. Una comprobación de token en el gateway y una política a nivel de filas en la base de datos son independientes: una es middleware HTTP, la otra la hace cumplir el motor de base de datos. Dos funciones de middleware que leen `req.user` no lo son.

## Estructura

```mermaid
flowchart LR
    Client --> Edge["Edge: TLS, WAF, rate limit"]
    Edge --> Gateway["Gateway: authenticate token"]
    Gateway --> Service["Service: validate input, authorize per object"]
    Service --> DB[("Database: row-level security, least-privilege role")]
    Service --> Store[("Object store: scoped, short-lived URLs")]
    Service -.-> Audit["Audit log and alerts"]
    DB -.-> Audit
```

Una solicitud cruza varias fronteras de confianza en su camino hacia los datos. El borde filtra el tráfico malformado y abusivo. El gateway establece quién es quien llama. El servicio comprueba que quien llama pueda actuar sobre este objeto específico, usando entradas validadas. La base de datos hace cumplir su propia política basada en el inquilino, así que incluso un error del servicio que olvida una cláusula `WHERE` no devuelve nada que no deba. Cada capa escribe en el registro de auditoría, así que una solicitud que se escapa de una capa y es detenida por la siguiente deja rastro.

## Ejemplo

Este servicio en TypeScript devuelve un documento a una persona usuaria cliente. Mantiene cada capa separada y redundante a propósito: el servicio autoriza la solicitud, y la base de datos hace cumplir de forma independiente el aislamiento entre inquilinos mediante la seguridad a nivel de filas de PostgreSQL.

```typescript
import { createHash, timingSafeEqual } from "node:crypto";

interface Principal { userId: string; tenantId: string; roles: readonly string[] }
interface DocumentRow { id: string; tenantId: string; ownerId: string; title: string; storageKey: string }

class AccessDenied extends Error {
  constructor(public readonly layer: string, reason: string) {
    super(`${layer}: ${reason}`);
    this.name = "AccessDenied";
  }
}

interface Db {
  // Runs fn in a transaction with a session variable that RLS policies read.
  withTenant<T>(tenantId: string, fn: (q: Query) => Promise<T>): Promise<T>;
}
type Query = <R>(sql: string, params: unknown[]) => Promise<R[]>;

interface Audit { record(event: Record<string, unknown>): void }
interface SignedUrls { forObject(key: string, ttlSeconds: number): Promise<string> }
interface TokenVerifier { verify(token: string): Promise<Principal | null> }

const DOCUMENT_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

export class DocumentService {
  constructor(
    private readonly tokens: TokenVerifier,
    private readonly db: Db,
    private readonly urls: SignedUrls,
    private readonly audit: Audit,
  ) {}

  async download(bearer: string | undefined, documentId: string): Promise<string> {
    // Layer 1: authentication. Never trust identity headers set upstream.
    const principal = bearer ? await this.tokens.verify(bearer) : null;
    if (!principal) throw this.deny("authn", "missing or invalid token", { documentId });

    // Layer 2: input validation before the value reaches SQL or storage.
    if (!DOCUMENT_ID.test(documentId)) {
      throw this.deny("validation", "malformed document id", { documentId, userId: principal.userId });
    }

    // Layer 3: database-enforced tenant isolation (RLS) plus a parameterized query.
    const doc = await this.db.withTenant(principal.tenantId, async (query) => {
      const rows = await query<DocumentRow>(
        "SELECT id, tenant_id AS \"tenantId\", owner_id AS \"ownerId\", title, storage_key AS \"storageKey\" FROM documents WHERE id = $1",
        [documentId],
      );
      return rows[0];
    });
    if (!doc) throw this.deny("lookup", "not found or not visible", { documentId, userId: principal.userId });

    // Layer 4: application authorization, checked even though RLS already filtered.
    const sameTenant = constantTimeEqual(doc.tenantId, principal.tenantId);
    const allowed = sameTenant && (doc.ownerId === principal.userId || principal.roles.includes("case-admin"));
    if (!allowed) {
      // Reaching here means a lower layer let something through: alert, not just log.
      throw this.deny("authz", "object-level check failed", { documentId, userId: principal.userId, alert: true });
    }

    // Layer 5: hand out a short-lived, single-object URL instead of broad storage credentials.
    const url = await this.urls.forObject(doc.storageKey, 60);
    this.audit.record({ event: "document.download", documentId, userId: principal.userId, tenantId: principal.tenantId });
    return url;
  }

  private deny(layer: string, reason: string, context: Record<string, unknown>): AccessDenied {
    this.audit.record({ event: "access.denied", layer, reason, ...context });
    return new AccessDenied(layer, reason);
  }
}

function constantTimeEqual(a: string, b: string): boolean {
  const ha = createHash("sha256").update(a).digest();
  const hb = createHash("sha256").update(b).digest();
  return timingSafeEqual(ha, hb);
}
```

La capa de la base de datos vive en SQL, y es propiedad de una migración en lugar del código del servicio:

```typescript
export const enableDocumentRls = `
  ALTER TABLE documents ENABLE ROW LEVEL SECURITY;
  ALTER TABLE documents FORCE ROW LEVEL SECURITY;
  CREATE POLICY tenant_isolation ON documents
    USING (tenant_id = current_setting('app.tenant_id')::uuid);
  -- The service role can read documents but cannot change policies or see other tables.
  GRANT SELECT ON documents TO document_reader;
`;
```

Una prueba demuestra después que las capas son independientes, rompiendo una a propósito y comprobando que otra sigue funcionando:

```typescript
import { test } from "node:test";
import assert from "node:assert/strict";

test("a cross-tenant document is refused even if RLS is misconfigured", async () => {
  const leakyDb: Db = {
    // Simulates a broken RLS policy that returns another tenant's row.
    withTenant: async (_tenant, fn) =>
      fn(async () => [{ id: "6f1c2a8e-0000-4000-8000-000000000001", tenantId: "other-firm", ownerId: "u-9", title: "Merger memo", storageKey: "k" }] as never[]),
  };
  const events: Record<string, unknown>[] = [];
  const service = new DocumentService(
    { verify: async () => ({ userId: "u-1", tenantId: "smith-legal", roles: [] }) },
    leakyDb,
    { forObject: async () => "https://storage.example.com/signed" },
    { record: (e) => events.push(e) },
  );

  await assert.rejects(service.download("token", "6f1c2a8e-0000-4000-8000-000000000001"), /authz/);
  assert.ok(events.some((e) => e.layer === "authz" && e.alert === true));
});
```

Fíjate en que la comprobación de la aplicación en la capa 4 nunca debería dispararse en un sistema sano, porque la seguridad a nivel de filas ya filtró las filas. Esa redundancia es el punto. Cuando sí se dispara, te dice que una capa inferior está rota, así que la denegación se eleva como alerta.

## Cuándo usarlo

- El activo es lo bastante valioso para que un solo error no deba bastar para exponerlo: datos personales, movimientos de dinero, credenciales, expedientes de salud.
- El sistema es grande o de larga vida, así que son probables la desviación de configuración y los nuevos caminos de código que rodean tu control principal.
- Varios equipos son dueños de distintas partes del camino hacia los datos, y no puedes verificar cada cambio que hace cada uno.
- Debes cumplir un marco de cumplimiento (NIST SP 800-53, ISO/IEC 27001, PCI DSS) que espera controles en capas y detectivos.
- Ejecutas código o contenido que no es de confianza, como plugins, archivos subidos o plantillas proporcionadas por las personas usuarias.

## Cuándo no usarlo

- Como pretexto para no arreglar una capa débil conocida. Una cerradura rota detrás de una buena cerradura sigue siendo una cerradura rota, y las personas atacantes encuentran el camino que supusiste que nadie tomaría.
- Cuando las capas adicionales son copias de la misma comprobación con los mismos puntos ciegos. Eso añade coste sin añadir profundidad.
- Para herramientas internas de poco valor donde una brecha cuesta menos que la fricción de varios controles. Mantén una base sensata y detente ahí.
- Cuando las capas harían el sistema tan complejo que nadie entendería la política general. Prefiere pocos controles independientes y bien entendidos, siguiendo la [Economía de mecanismos](../economía-de-mecanismos/).
- Como sustituto de conocer tus amenazas. Poner capas sin un modelo de amenazas dispersa el esfuerzo; consulta [Modelado de amenazas](../modelado-de-amenazas/).

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Ningún error individual ni ninguna mala configuración expone el activo | Más controles que construir, configurar y mantener consistentes |
| Frena a las personas atacantes y crea oportunidades para detectarlas | Cada capa añade latencia y otra forma de rechazar a personas usuarias legítimas |
| Las comprobaciones redundantes revelan cuando una capa inferior está rota | Es fácil crear «capas» correlacionadas que fallan juntas |
| Encaja con la forma en que los reguladores y los auditores evalúan el riesgo | Puede fomentar la complacencia («otra capa lo detectará») |
| Limita el radio de impacto cuando un componente está comprometido | Depurar una denegación implica revisar varios lugares |

La tensión central está entre la independencia y la simplicidad. Las capas solo ayudan cuando fallan por razones distintas, lo que te empuja hacia mecanismos distintos que son propiedad de componentes distintos. Pero cada mecanismo nuevo es algo más que tienes que entender, y una política de acceso repartida entre un gateway, un servicio, una base de datos y un bucket de almacenamiento es más difícil de razonar que una en un solo lugar. Resuélvelo eligiendo un número pequeño de capas en fronteras de confianza reales, haciendo simple cada una y probándolas de forma independiente, como lo hace la prueba de la «base de datos con fugas» del ejemplo.

## Notas de implementación

- **Dibuja los caminos, no solo la puerta principal.** Enumera cada ruta hacia el activo: consolas de administración, trabajos por lotes, copias de seguridad, exportaciones de analítica, herramientas de soporte. La defensa en profundidad falla más a menudo en el camino que nadie dibujó.
- **Varía el mecanismo.** Combina comprobaciones en la aplicación con políticas en la base de datos, segmentación de red con autenticación mutua, y revisión de código con monitorización en tiempo de ejecución.
- **Trata como incidente que una capa inferior detecte algo.** Si la comprobación de la aplicación niega algo que la seguridad a nivel de filas ya debería haber ocultado, algo está roto. Alerta sobre ello.
- **Falla en modo cerrado en cada capa.** Una capa que da error debería denegar, como se describe en [Valores predeterminados a prueba de fallos](../valores-predeterminados-a-prueba-de-fallos/), o una persona atacante puede desactivarla haciéndola lanzar una excepción.
- **Combínala con el mínimo privilegio.** Cada componente debería tener solo las credenciales que su capa necesita, como en el [Principio de mínimo privilegio](../principio-de-mínimo-privilegio/), para que un componente comprometido no pueda quitar las capas que están detrás de él.
- **No la confundas con la confianza cero.** La [Arquitectura de confianza cero](../arquitectura-de-confianza-cero/) es una aplicación específica del pensamiento en capas a las redes: elimina la idea de una red interna de confianza y autentica cada solicitud. La defensa en profundidad es el principio más amplio y también cubre los controles detectivos y de respuesta.
- **Prueba quitando capas.** En las pruebas o en los game days, desactiva un control y comprueba que otro detecta el ataque.

## Usos conocidos

- La seguridad a nivel de filas de PostgreSQL suele combinarse con la autorización a nivel de aplicación para que el aislamiento entre inquilinos sobreviva a un filtro faltante en el código de la aplicación.
- Los navegadores web combinan el aislamiento de sitios, los sandboxes de procesos, la [Content Security Policy](https://en.wikipedia.org/wiki/Content_Security_Policy) y las comprobaciones de mismo origen, para que un solo error del renderizador no comprometa los demás sitios de la persona usuaria.
- Los proveedores de nube recomiendan combinar políticas de identidad, controles de red, cifrado con claves gestionadas por separado y registro, por ejemplo en las mejores prácticas de seguridad de AWS Identity and Access Management (IAM).
- NIST SP 800-160, la guía de Estados Unidos sobre ingeniería de seguridad de sistemas, nombra la defensa en profundidad como un principio de diseño para sistemas fiables.

## Patrones relacionados

- [Principio de mínimo privilegio](../principio-de-mínimo-privilegio/): limita lo que puede hacer cada capa y cada componente, para que un compromiso no desbloquee el resto.
- [Arquitectura de confianza cero](../arquitectura-de-confianza-cero/): la defensa en profundidad aplicada a la confianza en la red, con autenticación en cada salto.
- [Mediación completa](../mediación-completa/): hace que cada capa compruebe cada acceso, en lugar de solo el primero.
- [Validación de entradas](../validación-de-entradas/): una capa preventiva típica en cada frontera de confianza.
- [Caja de arena](../caja-de-arena/): una capa de contención que limita el daño cuando el código está comprometido.
- [Pista de auditoría](../pista-de-auditoría/): la capa detectiva que te dice que un control falló.
- [Mamparo](../mamparo/): el análogo en resiliencia, que aísla fallos en lugar de ataques.
- [Economía de mecanismos](../economía-de-mecanismos/): el contrapeso que mantiene cada capa lo bastante pequeña para hacerla bien.

## Referencias y lecturas adicionales

- Joint Task Force, *Security and Privacy Controls for Information Systems and Organizations*, NIST Special Publication 800-53, Revision 5, National Institute of Standards and Technology, 2020. <https://doi.org/10.6028/NIST.SP.800-53r5>
- Ron Ross, Mark Winstead y Michael McEvilley, *Engineering Trustworthy Secure Systems*, NIST Special Publication 800-160 Volume 1, Revision 1, National Institute of Standards and Technology, 2022. <https://doi.org/10.6028/NIST.SP.800-160v1r1>
- Jerome H. Saltzer y Michael D. Schroeder, «The Protection of Information in Computer Systems», *Proceedings of the IEEE*, 63(9), 1975. <https://doi.org/10.1109/PROC.1975.9939>
- Ross Anderson, *Security Engineering: A Guide to Building Dependable Distributed Systems*, 3.ª edición, Wiley, 2020. <https://www.cl.cam.ac.uk/~rja14/book.html>
- Heather Adkins, Betsy Beyer, Paul Blankinship, Piotr Lewandowski, Ana Oprea y Adam Stubblefield, *Building Secure and Reliable Systems*, O'Reilly, 2020. <https://google.github.io/building-secure-and-reliable-systems/>
- OWASP, «A01:2021 Broken Access Control», OWASP Top 10. <https://owasp.org/Top10/A01_2021-Broken_Access_Control/>
- PostgreSQL Global Development Group, «Row Security Policies», documentación de PostgreSQL. <https://www.postgresql.org/docs/current/ddl-rowsecurity.html>
- Amazon Web Services, «Security best practices in IAM», AWS Identity and Access Management User Guide. <https://docs.aws.amazon.com/IAM/latest/UserGuide/best-practices.html>
- Wikipedia, «Defense in depth (computing)». <https://en.wikipedia.org/wiki/Defense_in_depth_(computing)>
