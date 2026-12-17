---
title: Bloqueo optimista fuera de línea
slug: bloqueo-optimista-fuera-de-línea
category: enterprise-application
kind: pattern
summary: Detecta las ediciones en conflicto en una transacción de negocio de larga duración verificando, al confirmar, que los datos no hayan cambiado desde que los leíste, y revierte si cambiaron.
aliases:
  - Bloqueo optimista
  - Concurrencia optimista
  - Verificación de versión
  - Optimistic Offline Lock
  - Optimistic Locking
  - Optimistic Concurrency
  - Version Check
tags:
  - concurrency
  - transactions
  - persistence
  - locking
related:
  - bloqueo-pesimista-fuera-de-línea
  - bloqueo-de-grano-grueso
  - bloqueo-implícito
  - unidad-de-trabajo
  - solicitud-condicional
  - mapeador-de-datos
  - supertipo-de-capa
  - conjunto-de-registros
---
# Bloqueo optimista fuera de línea

## Resumen

Un bloqueo optimista fuera de línea permite que muchas personas usuarias lean y editen los mismos datos a la vez, y detecta los conflictos solo cuando alguien intenta guardar. Cada registro lleva un número de versión. Cuando una sesión confirma, actualiza el registro solo si la versión sigue siendo la que leyó originalmente; si otra sesión llegó primero, la actualización no coincide con nada y los cambios de la sesión se rechazan. Es la forma por defecto de detener las actualizaciones perdidas en las aplicaciones web, donde una transacción de negocio abarca varias solicitudes y ninguna transacción de base de datos puede quedarse abierta entre ellas.

## También conocido como

Bloqueo optimista (optimistic locking), concurrencia optimista (optimistic concurrency), verificación de versión (version check). A nivel de HTTP, la misma idea aparece como solicitudes condicionales con `ETag` e `If-Match`.

## Intención

Prevenir los conflictos entre transacciones de negocio concurrentes que abarcan varias transacciones del sistema, validando al confirmar que ninguna otra sesión haya cambiado los datos, mientras se permite que todos lean y editen libremente en el ínterin.

## Problema

Dos agentes de soporte abren el mismo registro de cliente en una herramienta de administración a las 10:00. Alice actualiza la dirección de envío porque el cliente se mudó. Bob, trabajando a partir de un ticket más antiguo, corrige una errata en el nombre del cliente. Alice guarda a las 10:03. Bob guarda a las 10:05 y, como su formulario todavía tiene la dirección antigua, su guardado vuelve a escribir la dirección antigua. El cambio de Alice desaparece, nadie recibe un error y el envío de la próxima semana va a la ciudad equivocada.

Este es el problema de la [actualización perdida](https://en.wikipedia.org/wiki/Write%E2%80%93write_conflict), y aquí las transacciones de base de datos no lo previenen. Cada guardado se ejecuta en su propia transacción corta, que es correcta y aislada en sus propios términos. El problema es la transacción de negocio: «cargar al cliente, dejar que una persona piense unos minutos, guardar». Abarca dos solicitudes HTTP y dos transacciones de base de datos separadas, sin nada que las una. Mantener abierta una transacción de base de datos (y sus bloqueos) mientras una persona edita un formulario agotaría las conexiones y bloquearía a otras personas usuarias, así que no es una opción.

Lo que necesitas es una forma de saber, en el momento en que Bob guarda, que el registro que está a punto de sobrescribir no es el registro que estaba viendo.

## Contexto y fuerzas

- **Las transacciones de negocio duran más que las del sistema.** La edición de una persona usuaria abarca solicitudes, minutos, a veces horas; las transacciones de base de datos deben ser cortas.
- **Los conflictos suelen ser raros.** La mayoría de los registros los edita una persona a la vez, así que pagar por bloqueos en cada edición es un desperdicio.
- **Las actualizaciones perdidas son inaceptables.** Descartar en silencio el cambio de un colega es peor que cualquier mensaje de error.
- **La disponibilidad importa.** A las personas usuarias no debería bloquearlas un bloqueo que otra persona olvidó liberar.
- **Fallar tarde es costoso.** Si un conflicto se detecta solo al guardar, la persona usuaria puede perder un trabajo en el que invirtió mucho tiempo.
- **Las lecturas consistentes también importan.** Una decisión basada en varios registros puede estar mal si uno de ellos cambió por debajo, aunque nunca lo escribas.

## Solución

Dale a cada registro que se pueda bloquear una versión (un contador entero es la opción más robusta; una marca de tiempo de la última modificación o un hash del contenido también funcionan). Cuando una sesión carga un registro, recuerda la versión que vio. Cuando guarda, ejecuta la actualización dentro de una transacción corta de base de datos con la versión en la cláusula `WHERE` y la incrementa en la cláusula `SET`:

```sql
UPDATE customers SET name = $1, address = $2, version = version + 1
 WHERE id = $3 AND version = $4
```

Si el recuento de filas es 1, nadie más cambió el registro y el guardado tiene éxito. Si es 0, otra sesión lo cambió o lo borró, y esta transacción de negocio debe fallar: revierte la transacción del sistema y avísale a la persona usuaria. Las eliminaciones usan la misma verificación.

La versión debe viajar con la sesión entre solicitudes. Ponla en un campo oculto del formulario, en un campo del recurso de la API o en un encabezado `ETag` (consulta [Solicitud condicional](../solicitud-condicional/)), o guárdala en el estado de sesión del lado del servidor.

Para las lecturas inconsistentes, verifica las versiones de los registros que leíste pero no cambiaste. PoEAA de Fowler sugiere incluirlos en el conjunto de actualización (incrementando su versión, lo cual es tosco) o volver a leer sus versiones en la transacción de confirmación con un nivel de aislamiento que garantice que no se muevan hasta confirmar.

Los participantes son:

- **Registro versionado**: una fila con una columna de versión.
- **Sesión**: la transacción de negocio que recuerda la versión que leyó.
- **Mapeador o repositorio**: emite actualizaciones y eliminaciones con verificación de versión e informa de los conflictos.
- **Gestor de conflictos**: el código de la aplicación que convierte una verificación fallida en una respuesta útil (recargar, fusionar, reintentar).

## Estructura

```mermaid
sequenceDiagram
    participant A as Alice
    participant B as Bob
    participant S as Customer service
    participant DB as Database
    A->>S: GET /customers/42
    S->>DB: SELECT ... (version 7)
    S-->>A: customer, ETag "7"
    B->>S: GET /customers/42
    S-->>B: customer, ETag "7"
    A->>S: PUT /customers/42, If-Match "7"
    S->>DB: UPDATE ... WHERE id=42 AND version=7
    DB-->>S: 1 row (now version 8)
    S-->>A: 200 OK, ETag "8"
    B->>S: PUT /customers/42, If-Match "7"
    S->>DB: UPDATE ... WHERE id=42 AND version=7
    DB-->>S: 0 rows
    S-->>B: 412 Precondition Failed
```

Ambas personas leen la versión 7. La actualización de Alice la sube a 8, así que la actualización de Bob no encuentra ninguna fila con la versión 7 y falla. El cliente de Bob recarga, le muestra los datos actuales y le permite volver a aplicar su corrección de la errata encima de la nueva dirección de Alice.

## Ejemplo

Una API de clientes que expone la versión como un `ETag`, exige `If-Match` en las actualizaciones y hace cumplir la verificación en el repositorio. Usa los tipos estándar `Request` y `Response` de la Fetch API, así que se ejecuta en Node.js 18+, Deno, Bun o cualquier runtime edge.

```typescript
// customer-repository.ts
export interface Db {
  query<R = unknown>(text: string, params?: unknown[]): Promise<{ rows: R[]; rowCount: number | null }>;
}

export interface Customer {
  id: string;
  name: string;
  email: string;
  shippingAddress: string;
  version: number;
}

export class ConcurrencyConflict extends Error {
  constructor(readonly entity: string, readonly id: string, readonly expectedVersion: number) {
    super(`${entity} ${id} was modified by another session (expected version ${expectedVersion})`);
  }
}

export class CustomerRepository {
  constructor(private readonly db: Db) {}

  async find(id: string): Promise<Customer | undefined> {
    const { rows } = await this.db.query<Customer>(
      `SELECT id, name, email, shipping_address AS "shippingAddress", version
         FROM customers WHERE id = $1`,
      [id],
    );
    return rows[0];
  }

  /** Saves the customer if, and only if, nobody changed it since `expectedVersion`. */
  async update(customer: Omit<Customer, "version">, expectedVersion: number): Promise<number> {
    const res = await this.db.query<{ version: number }>(
      `UPDATE customers
          SET name = $1, email = $2, shipping_address = $3, version = version + 1, updated_at = now()
        WHERE id = $4 AND version = $5
      RETURNING version`,
      [customer.name, customer.email, customer.shippingAddress, customer.id, expectedVersion],
    );
    if (res.rowCount !== 1) throw new ConcurrencyConflict("customer", customer.id, expectedVersion);
    return res.rows[0]!.version;
  }

  async remove(id: string, expectedVersion: number): Promise<void> {
    const res = await this.db.query("DELETE FROM customers WHERE id = $1 AND version = $2", [id, expectedVersion]);
    if (res.rowCount !== 1) throw new ConcurrencyConflict("customer", id, expectedVersion);
  }
}
```

La capa HTTP lleva la versión entre solicitudes:

```typescript
// customer-routes.ts
import { ConcurrencyConflict, CustomerRepository } from "./customer-repository.js";

const etag = (version: number) => `"${version}"`;
const parseEtag = (header: string | null): number | undefined => {
  const match = header?.match(/^"(\d+)"$/);
  return match ? Number(match[1]) : undefined;
};

export function customerRoutes(repo: CustomerRepository) {
  return {
    async get(id: string): Promise<Response> {
      const customer = await repo.find(id);
      if (!customer) return new Response(null, { status: 404 });
      const { version, ...body } = customer;
      return Response.json(body, { headers: { ETag: etag(version) } });
    },

    async put(id: string, req: Request): Promise<Response> {
      const expected = parseEtag(req.headers.get("If-Match"));
      if (expected === undefined) {
        // RFC 6585: require a precondition so clients cannot skip the check
        return new Response("If-Match header required", { status: 428 });
      }
      const input = (await req.json()) as { name: string; email: string; shippingAddress: string };
      try {
        const newVersion = await repo.update({ id, ...input }, expected);
        return new Response(null, { status: 204, headers: { ETag: etag(newVersion) } });
      } catch (err) {
        if (err instanceof ConcurrencyConflict) {
          const current = await repo.find(id);
          if (!current) return new Response(null, { status: 404 });
          const { version, ...body } = current;
          // Give the client the current state so it can show a merge view.
          return Response.json({ error: "conflict", current: body }, { status: 412, headers: { ETag: etag(version) } });
        }
        throw err;
      }
    },
  };
}
```

Un cliente que gestiona el conflicto volviendo a aplicar solo los campos que la persona usuaria realmente tocó:

```typescript
// admin-client.ts
type Editable = { name: string; email: string; shippingAddress: string };

export async function saveCustomerEdits(
  baseUrl: string,
  id: string,
  original: Editable,
  edited: Editable,
  etag: string,
): Promise<"saved" | "needs-review"> {
  const changed = (Object.keys(edited) as (keyof Editable)[]).filter((k) => edited[k] !== original[k]);

  const put = (body: Editable, tag: string) =>
    fetch(`${baseUrl}/customers/${id}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json", "If-Match": tag },
      body: JSON.stringify(body),
    });

  const first = await put(edited, etag);
  if (first.ok) return "saved";
  if (first.status !== 412) throw new Error(`save failed: ${first.status}`);

  const { current } = (await first.json()) as { current: Editable };
  const theirChanges = (Object.keys(current) as (keyof Editable)[]).filter((k) => current[k] !== original[k]);
  if (changed.some((k) => theirChanges.includes(k))) return "needs-review"; // same field edited twice

  const merged = { ...current };
  for (const k of changed) merged[k] = edited[k];
  const second = await put(merged, first.headers.get("ETag")!);
  return second.ok ? "saved" : "needs-review";
}
```

En la historia de los agentes de soporte, el guardado de Bob falla con 412, su cliente ve que Alice solo cambió `shippingAddress` mientras él solo cambió `name`, y vuelve a enviar su corrección del nombre encima de la dirección de ella. Si ambos hubieran editado la dirección, el cliente le pediría a Bob que la revisara.

## Cuándo usarlo

- Las transacciones de negocio abarcan varias solicitudes o el tiempo de reflexión de una persona usuaria, y los conflictos entre sesiones son poco comunes.
- Necesitas prevenir las actualizaciones perdidas sin mantener bloqueos entre solicitudes.
- Los datos se editan mediante APIs sin estado, donde un `ETag` o un campo de versión encajan de forma natural.
- Los conflictos pueden resolverse de forma barata: recargando, fusionando o reintentando automáticamente.
- Quieres un bloqueo que no pueda quedar colgando por un cliente que falló o una pestaña del navegador abandonada.

## Cuándo no usarlo

- Los conflictos son frecuentes y el trabajo perdido en una confirmación fallida es caro (un formulario largo de suscripción de seguros, un calendario complejo). Usa un [Bloqueo pesimista fuera de línea](../bloqueo-pesimista-fuera-de-línea/) para que las personas usuarias se enteren antes de empezar.
- Todo el cambio ocurre dentro de una sola transacción corta de base de datos. El aislamiento de la base de datos y los bloqueos de fila ya lo gestionan.
- La operación es una actualización conmutativa, como incrementar un contador o agregar a un log. Un `UPDATE ... SET stock = stock - 1` atómico evita los conflictos por completo.
- Varios registros deben verificarse juntos como una unidad; las versiones por registro se vuelven engorrosas. Agrega un [Bloqueo de grano grueso](../bloqueo-de-grano-grueso/) sobre el grupo.
- No puedes cambiar el esquema o la API para que lleven una versión, y ningún campo cambia de forma fiable con cada actualización.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| No se mantienen bloqueos entre solicitudes; todos pueden leer y editar. | Los conflictos se detectan tarde, posiblemente después de mucho trabajo de la persona usuaria. |
| No puede provocar interbloqueos ni dejar bloqueos antiguos. | Cada actualización y eliminación debe incluir la verificación de versión, o la protección tiene huecos. |
| Barato: una columna extra y una cláusula `WHERE`. | Las lecturas inconsistentes requieren un esfuerzo extra para detectarse. |
| Encaja bien con HTTP sin estado mediante `ETag` e `If-Match`. | Con mucha contención, las personas usuarias fallan y reintentan una y otra vez. |
| Escala con los lectores y con clústeres de servidores de aplicaciones. | Hay que diseñar la experiencia de resolución de conflictos (fusionar, recargar). |

La tensión central está entre la disponibilidad y el coste de fallar. El bloqueo optimista mantiene el sistema completamente disponible y nunca hace esperar a nadie, al precio de decirle a alguien, después del hecho, que su trabajo no puede guardarse tal cual. Cuando los conflictos son raros y baratos de resolver, ese trato es excelente, y por eso es el valor por defecto en la mayoría de los frameworks. Cuando son comunes o dolorosos, fallar tarde se convierte en un problema de usabilidad, y el «otra persona está editando esto» del bloqueo pesimista, más temprano y más tajante, se vuelve la respuesta más amable.

## Notas de implementación

- **Prefiere las versiones enteras.** Las marcas de tiempo pueden coincidir con una resolución de reloj gruesa y dependen de que los relojes estén de acuerdo entre servidores. Un contador es exacto.
- **Verifica también las eliminaciones.** Una eliminación sin verificación de versión puede borrar un registro que alguien acaba de actualizar.
- **Haz imposible olvidar la verificación.** Ponla en un [Supertipo de capa](../supertipo-de-capa/) para los mapeadores, o deja que el framework la haga como un [Bloqueo implícito](../bloqueo-implícito/). Las actualizaciones escritas a mano en lugares dispersos son por donde vuelven las actualizaciones perdidas.
- **Conserva la versión junto con los datos que vio la persona usuaria.** Nunca vuelvas a leer la versión al guardar; eso anula toda la verificación.
- **Registra quién lo cambió.** Guardar `modified_by` y `modified_at` permite que el mensaje de conflicto diga «Alice cambió esto a las 10:03», con lo que a las personas usuarias les resulta mucho más fácil actuar.
- **Lecturas inconsistentes.** Si una decisión depende de registros que solo lees (una lista de precios usada para cotizar un pedido), vuelve a verificar sus versiones en la transacción de confirmación, o dale al grupo una sola versión compartida con un [Bloqueo de grano grueso](../bloqueo-de-grano-grueso/).
- **Usa la unidad de trabajo.** Una [Unidad de trabajo](../unidad-de-trabajo/) puede ejecutar cada verificación de versión al confirmar y hacer fallar toda la transacción de negocio de forma atómica si alguna falla.
- **Pruebas.** Escribe una prueba que cargue el mismo registro dos veces, guarde la primera copia y verifique que guardar la segunda provoca un conflicto. Es la prueba más barata que escribirás jamás que detecta un bug real de pérdida de datos.

## Usos conocidos

- Jakarta Persistence (JPA) y Hibernate: un atributo `@Version` hace que cada actualización y eliminación verifique la versión y lanza `OptimisticLockException` ante un conflicto.
- Entity Framework Core: los tokens de concurrencia y las versiones de fila lanzan `DbUpdateConcurrencyException` cuando una actualización no afecta ninguna fila.
- Ruby on Rails: una columna `lock_version` activa el bloqueo optimista y lanza `ActiveRecord::StaleObjectError`.
- Kubernetes: cada objeto tiene un `resourceVersion`, y las actualizaciones con uno antiguo se rechazan con un conflicto.
- Azure Cosmos DB y muchas APIs HTTP: `ETag` con `If-Match` para las escrituras condicionales.
- Amazon DynamoDB: escrituras condicionales, y la anotación `@DynamoDBVersionAttribute` en el mapeador de Java.

## Patrones relacionados

- [Bloqueo pesimista fuera de línea](../bloqueo-pesimista-fuera-de-línea/): previene los conflictos de entrada en lugar de detectarlos al confirmar; úsalo donde los conflictos sean frecuentes o costosos.
- [Bloqueo de grano grueso](../bloqueo-de-grano-grueso/): una sola versión compartida para un grupo de objetos relacionados, para que verificar el grupo sea una sola verificación.
- [Bloqueo implícito](../bloqueo-implícito/): permite que el framework aplique las verificaciones de versión automáticamente para que nadie pueda olvidarlas.
- [Unidad de trabajo](../unidad-de-trabajo/): el lugar natural para ejecutar cada verificación de versión al confirmar.
- [Solicitud condicional](../solicitud-condicional/): la forma HTTP de la misma verificación, usando `ETag` e `If-Match`.
- [Mapeador de datos](../mapeador-de-datos/): donde normalmente vive el SQL con verificación de versión.
- [Supertipo de capa](../supertipo-de-capa/): una base común para el campo de versión y la verificación.
- [Conjunto de registros](../conjunto-de-registros/): conserva los valores originales, que pueden dirigir las verificaciones de versión al guardar.

## Referencias y lecturas adicionales

- Martin Fowler, *Patterns of Enterprise Application Architecture*, Addison-Wesley, 2002. El capítulo 5, «Concurrency», y el capítulo 16, «Offline Concurrency Patterns», donde David Rice y Fowler describen Optimistic Offline Lock. <https://martinfowler.com/books/eaa.html>
- Martin Fowler, «Optimistic Offline Lock», Catalog of Patterns of Enterprise Application Architecture. <https://martinfowler.com/eaaCatalog/optimisticOfflineLock.html>
- Martin Kleppmann, *Designing Data-Intensive Applications*, O'Reilly Media, 2017. El capítulo 7 analiza las actualizaciones perdidas y el compare-and-set.
- R. Fielding, M. Nottingham y J. Reschke (editores), RFC 9110, «HTTP Semantics», 2022, sección 13, «Conditional Requests». <https://www.rfc-editor.org/rfc/rfc9110#name-conditional-requests>
- M. Nottingham y R. Fielding, RFC 6585, «Additional HTTP Status Codes», 2012, que define 428 Precondition Required. <https://www.rfc-editor.org/rfc/rfc6585>
- Microsoft, «Handling Concurrency Conflicts», documentación de Entity Framework Core. <https://learn.microsoft.com/en-us/ef/core/saving/concurrency>
- API de Ruby on Rails, «ActiveRecord::Locking::Optimistic». <https://api.rubyonrails.org/classes/ActiveRecord/Locking/Optimistic.html>
- Documentación de Kubernetes, «Kubernetes API Concepts», sobre las versiones de recursos y los conflictos. <https://kubernetes.io/docs/reference/using-api/api-concepts/>
- H. T. Kung y John T. Robinson, «On Optimistic Methods for Concurrency Control», *ACM Transactions on Database Systems* 6(2), 1981. El origen del control de concurrencia optimista.
- Wikipedia, «Optimistic concurrency control». <https://en.wikipedia.org/wiki/Optimistic_concurrency_control>
