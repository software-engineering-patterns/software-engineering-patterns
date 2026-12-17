---
title: Clave de idempotencia
slug: clave-de-idempotencia
category: resilience
kind: pattern
summary: El cliente adjunta una clave única a cada solicitud lógica para que el servidor pueda reconocer un reintento y devolver el resultado original en lugar de realizar la operación dos veces.
aliases:
  - Solicitud idempotente
  - Clave de deduplicación de solicitudes
  - Idempotency Key
  - Idempotent Request
  - Request Deduplication Key
tags:
  - idempotence
  - retries
  - http-api
  - distributed-systems
  - payments
related:
  - reintento
  - receptor-idempotente
  - retroceso-exponencial-con-fluctuación
  - tiempo-de-espera
  - identificador-de-correlación
  - bandeja-de-salida-transaccional
  - interruptor-automático
  - tormenta-de-reintentos
---
# Clave de idempotencia

## Resumen

Una clave de idempotencia es un valor único que el cliente genera una vez por operación lógica y envía con cada intento de esa operación, normalmente en un encabezado HTTP `Idempotency-Key`. El servidor recuerda cada clave junto con el resultado del primer intento, y cuando la misma clave llega de nuevo, repite ese resultado en lugar de cobrar a la tarjeta, crear el pedido o enviar el correo una segunda vez. El patrón convierte una operación insegura y no idempotente en una que los clientes pueden reintentar con libertad.

## También conocido como

Solicitud idempotente (idempotent request), clave de deduplicación de solicitudes (request deduplication key). Algunas APIs llaman al valor "request ID" o "client token" (por ejemplo, el parámetro `ClientToken` en varias APIs de AWS), aunque "request ID" también se usa mucho para el trazado, que es un trabajo distinto.

## Intención

Hacer que sea seguro para un cliente reintentar una solicitud que cambia el estado después de una falla ambigua, permitiendo que el servidor detecte los duplicados de una operación lógica y los responda con el resultado de la operación que ya ocurrió.

## Problema

Tu app móvil envía `POST /payments` para cobrarle a un cliente $42.00. La solicitud llega al servidor, el servidor cobra a la tarjeta mediante el proveedor de pagos, escribe la fila del pago y empieza a enviar la respuesta `201 Created`. En ese momento el teléfono entra a un túnel. La conexión se cae y la app ve un error de red.

¿Qué debería hacer la app? No puede saber cuál de tres cosas pasó:

1. La solicitud nunca llegó al servidor. Reintentar es lo correcto.
2. El servidor falló a la mitad. Reintentar puede o no ser lo correcto.
3. El servidor tuvo éxito y solo se perdió la respuesta. Reintentar le cobra al cliente dos veces.

Esta es la ambigüedad central de cualquier llamada remota, que se hizo famosa con el [problema de los dos generales](https://en.wikipedia.org/wiki/Two_Generals%27_Problem): un emisor que no ve una confirmación no puede saber si la acción surtió efecto. Un `GET` o un `PUT` que fija un valor es [idempotente](https://en.wikipedia.org/wiki/Idempotence), así que repetirlo es inofensivo. Un `POST` que crea un pago no lo es. Sin ayuda del servidor, el cliente queda atorado eligiendo entre "tal vez al cliente nunca se le cobra" y "tal vez al cliente se le cobra dos veces", y de cualquier forma llegan los tickets de soporte.

El mismo problema aparece sin que intervenga ninguna persona: un balanceador de carga reintenta una solicitud hacia arriba después de un tiempo de espera, un ejecutor de procesos vuelve a ejecutar una tarea después de la caída de un worker, o una política de [Reintento](../reintento/) en una malla de servicios dispara un segundo intento que se traslapa con un primero lento.

## Contexto y fuerzas

- **Las redes pierden respuestas, no solo solicitudes.** Los tiempos de espera y las conexiones caídas dejan al cliente sin saber el resultado.
- **Los reintentos son esenciales para la confiabilidad.** Las fallas transitorias son comunes, y negarse a reintentar hace frágil al sistema.
- **Algunas operaciones deben ocurrir a lo más una vez.** Cobrar dinero, enviar mercancía, emitir reembolsos y enviar notificaciones están visiblemente mal cuando se duplican.
- **Las claves naturales de deduplicación son raras.** Dos pagos idénticos de $42.00 del mismo cliente con un minuto de diferencia pueden ser ambos legítimos, así que el servidor no puede deduplicar solo por la carga útil.
- **El servidor debe guardar algo.** Recordar los resultados cuesta almacenamiento y agrega una escritura en el camino crítico.
- **La concurrencia es real.** Un reintento puede llegar mientras el primer intento todavía se está ejecutando, así que una simple revisión de "¿ya vi esto?" no basta.
- **Los efectos secundarios no siempre son locales.** Si la operación llama a un tercero, la propia transacción de la base de datos del servidor no puede cubrirlo.

## Solución

Mueve el conocimiento de "¿es esta la misma operación?" a la única parte que lo tiene: el cliente. El cliente genera una clave, típicamente un [UUID](https://en.wikipedia.org/wiki/Universally_unique_identifier) aleatorio, cuando la persona usuaria decide pagar, y reutiliza esa misma clave para cada reintento de ese pago. El servidor mantiene una tabla de claves. En cada solicitud hace lo siguiente:

1. **Busca la clave** dentro del alcance de quien llama (por ejemplo, por cuenta o por credencial de API, para que dos inquilinos no puedan chocar).
2. **Si la clave es nueva**, regístrala como "en curso" junto con una huella de la solicitud (método, ruta y un hash del cuerpo), realiza la operación, luego guarda la respuesta y marca la clave como "completada".
3. **Si la clave existe y está completada**, revisa que la huella coincida y devuelve la respuesta guardada sin volver a ejecutar la operación.
4. **Si la clave existe y todavía está en curso**, rechaza el duplicado con un error de conflicto para que el cliente retroceda y lo intente después.
5. **Si la clave existe con una huella distinta**, rechaza la solicitud: el cliente reutilizó una clave para una operación distinta, lo que es un error.
6. **Haz que las claves expiren** después de una ventana de retención lo bastante larga para cubrir cada reintento realista (a menudo 24 horas).

Los participantes son:

- **Cliente**: genera la clave una vez por operación lógica y la vuelve a enviar en los reintentos.
- **Almacén de idempotencia**: una tabla durable de claves, huellas, estados y respuestas registradas, con una restricción de unicidad sobre la clave con alcance.
- **Manejador idempotente**: envuelve la operación de negocio, consulta el almacén y ejecuta o repite.
- **Operación de negocio**: el trabajo no idempotente en sí, como cobrar a una tarjeta.
- **Servicios posteriores**: idealmente también aceptan una clave de idempotencia, para que el servidor pueda pasarles su propia clave cuando los reintenta.

El Internet-Draft del grupo de trabajo HTTPAPI del IETF, "The Idempotency-Key HTTP Header Field", estandariza el nombre del encabezado y sugiere códigos de estatus: `400 Bad Request` cuando falta una clave requerida, `409 Conflict` cuando una solicitud con la misma clave todavía se está procesando y `422 Unprocessable Content` cuando una clave se reutiliza con una carga útil distinta.

## Estructura

```mermaid
sequenceDiagram
    participant C as Client
    participant H as Idempotent handler
    participant S as Idempotency store
    participant P as Payment provider
    C->>H: POST /payments (Idempotency-Key: k1)
    H->>S: insert k1 as in-progress (unique)
    S-->>H: inserted
    H->>P: charge (idempotency key k1)
    P-->>H: charge ch_123
    H->>S: save response for k1, mark completed
    H--xC: 201 Created (response lost)
    C->>H: retry POST /payments (Idempotency-Key: k1)
    H->>S: insert k1 as in-progress
    S-->>H: already exists, completed
    H-->>C: 201 Created (replayed, same body)
```

El primer intento reclama la clave de forma atómica, hace el trabajo y registra el resultado. La respuesta se pierde en el camino de regreso. El reintento lleva la misma clave, encuentra el registro completado y recibe la respuesta idéntica, así que el cliente no puede saber (ni necesita saber) si vio la primera respuesta o una repetición. El manejador también reenvía la clave al proveedor de pagos, para que si el propio manejador reintenta la llamada al proveedor, el proveedor también deduplique.

## Ejemplo

El lado del servidor de abajo es independiente del framework: una interfaz `IdempotencyStore`, un bosquejo de implementación al estilo de PostgreSQL y un envoltorio `withIdempotency` alrededor de la operación de negocio.

```typescript
import { createHash } from "node:crypto";

type RecordState = "in_progress" | "completed";

interface StoredResponse {
  status: number;
  body: unknown;
}

interface IdempotencyRecord {
  scope: string;          // for example the API account id
  key: string;
  fingerprint: string;
  state: RecordState;
  response?: StoredResponse;
  lockedUntil: number;    // epoch ms; lets a crashed attempt be taken over
}

interface IdempotencyStore {
  /** Inserts a new in-progress record, or returns the existing one. Must be atomic. */
  claim(record: IdempotencyRecord): Promise<{ claimed: true } | { claimed: false; existing: IdempotencyRecord }>;
  /** Takes over an in-progress record whose lock has expired. Returns false if someone else won. */
  reclaim(scope: string, key: string, expectedLockedUntil: number, newLockedUntil: number): Promise<boolean>;
  complete(scope: string, key: string, response: StoredResponse): Promise<void>;
  release(scope: string, key: string): Promise<void>;
}

export class IdempotencyError extends Error {
  constructor(public readonly status: 400 | 409 | 422, message: string) {
    super(message);
    this.name = "IdempotencyError";
  }
}

export interface IncomingRequest {
  method: string;
  path: string;
  scope: string;
  idempotencyKey: string | undefined;
  body: unknown;
}

const LOCK_MS = 30_000;

function fingerprint(req: IncomingRequest): string {
  return createHash("sha256")
    .update(`${req.method} ${req.path}\n${JSON.stringify(req.body)}`)
    .digest("hex");
}

export async function withIdempotency(
  store: IdempotencyStore,
  req: IncomingRequest,
  operation: (key: string) => Promise<StoredResponse>,
  now: () => number = Date.now,
): Promise<StoredResponse & { replayed: boolean }> {
  const key = req.idempotencyKey?.trim();
  if (!key || key.length > 255) {
    throw new IdempotencyError(400, "A valid Idempotency-Key header is required");
  }

  const fp = fingerprint(req);
  const lockedUntil = now() + LOCK_MS;
  const result = await store.claim({ scope: req.scope, key, fingerprint: fp, state: "in_progress", lockedUntil });

  if (!result.claimed) {
    const existing = result.existing;
    if (existing.fingerprint !== fp) {
      throw new IdempotencyError(422, "Idempotency-Key was already used with a different request");
    }
    if (existing.state === "completed" && existing.response) {
      return { ...existing.response, replayed: true };
    }
    const stale = existing.lockedUntil < now();
    if (!stale || !(await store.reclaim(req.scope, key, existing.lockedUntil, lockedUntil))) {
      throw new IdempotencyError(409, "A request with this Idempotency-Key is still in progress");
    }
  }

  try {
    const response = await operation(key);
    // Record 2xx and deterministic 4xx outcomes; retrying those would give the same answer.
    if (response.status < 500) {
      await store.complete(req.scope, key, response);
    } else {
      await store.release(req.scope, key);
    }
    return { ...response, replayed: false };
  } catch (error) {
    await store.release(req.scope, key); // unexpected failure: let the client retry
    throw error;
  }
}
```

El `claim` del almacén depende de una restricción de unicidad, así que dos intentos concurrentes no pueden ganar ambos. Con PostgreSQL puede ser una sola sentencia:

```typescript
interface Db {
  query<T>(sql: string, params: unknown[]): Promise<{ rows: T[] }>;
}

export class PostgresIdempotencyStore implements IdempotencyStore {
  constructor(private readonly db: Db) {}

  async claim(r: IdempotencyRecord) {
    const inserted = await this.db.query<{ key: string }>(
      `INSERT INTO idempotency_keys (scope, key, fingerprint, state, locked_until, created_at)
       VALUES ($1, $2, $3, 'in_progress', to_timestamp($4 / 1000.0), now())
       ON CONFLICT (scope, key) DO NOTHING
       RETURNING key`,
      [r.scope, r.key, r.fingerprint, r.lockedUntil],
    );
    if (inserted.rows.length === 1) return { claimed: true as const };

    const { rows } = await this.db.query<IdempotencyRecord>(
      `SELECT scope, key, fingerprint, state, response,
              (extract(epoch FROM locked_until) * 1000)::bigint AS "lockedUntil"
       FROM idempotency_keys WHERE scope = $1 AND key = $2`,
      [r.scope, r.key],
    );
    return { claimed: false as const, existing: rows[0]! };
  }

  async reclaim(scope: string, key: string, expected: number, next: number) {
    const { rows } = await this.db.query(
      `UPDATE idempotency_keys SET locked_until = to_timestamp($4 / 1000.0)
       WHERE scope = $1 AND key = $2 AND state = 'in_progress'
         AND (extract(epoch FROM locked_until) * 1000)::bigint = $3
       RETURNING key`,
      [scope, key, expected, next],
    );
    return rows.length === 1;
  }

  async complete(scope: string, key: string, response: StoredResponse) {
    await this.db.query(
      `UPDATE idempotency_keys SET state = 'completed', response = $3 WHERE scope = $1 AND key = $2`,
      [scope, key, JSON.stringify(response)],
    );
  }

  async release(scope: string, key: string) {
    await this.db.query(
      `DELETE FROM idempotency_keys WHERE scope = $1 AND key = $2 AND state = 'in_progress'`,
      [scope, key],
    );
  }
}
```

Este es el extremo de pagos usando el envoltorio. Fíjate en que le pasa su propia clave al proveedor, para que el cobro externo también se deduplique.

```typescript
interface PaymentRequest { orderId: string; amountCents: number; currency: string }

declare const store: IdempotencyStore;
declare const provider: {
  charge(p: PaymentRequest, opts: { idempotencyKey: string }): Promise<{ id: string }>;
};
declare const payments: { insert(orderId: string, chargeId: string): Promise<{ paymentId: string }> };

export async function handleCreatePayment(req: IncomingRequest): Promise<StoredResponse> {
  try {
    const result = await withIdempotency(store, req, async (key) => {
      const body = req.body as PaymentRequest;
      if (!Number.isInteger(body.amountCents) || body.amountCents <= 0) {
        return { status: 422, body: { error: "amountCents must be a positive integer" } };
      }
      const charge = await provider.charge(body, { idempotencyKey: `${req.scope}:${key}` });
      const { paymentId } = await payments.insert(body.orderId, charge.id);
      return { status: 201, body: { paymentId, chargeId: charge.id } };
    });
    return { status: result.status, body: result.body };
  } catch (error) {
    if (error instanceof IdempotencyError) return { status: error.status, body: { error: error.message } };
    throw error;
  }
}
```

Y el lado del cliente, que es donde empieza el patrón. La clave se crea una vez, fuera del ciclo de reintentos:

```typescript
export async function payForOrder(orderId: string, amountCents: number): Promise<{ paymentId: string }> {
  const idempotencyKey = crypto.randomUUID(); // one key per logical payment
  const body = JSON.stringify({ orderId, amountCents, currency: "USD" });

  for (let attempt = 1; ; attempt++) {
    try {
      const res = await fetch("https://api.example.com/payments", {
        method: "POST",
        headers: { "content-type": "application/json", "idempotency-key": idempotencyKey },
        body,
        signal: AbortSignal.timeout(5_000),
      });
      if (res.status === 201) return (await res.json()) as { paymentId: string };
      if (res.status !== 409 && res.status < 500) throw new Error(`Payment rejected: ${res.status}`);
    } catch (error) {
      if (error instanceof Error && error.message.startsWith("Payment rejected")) throw error;
      // network error or timeout: outcome unknown, so retrying with the same key is safe
    }
    if (attempt === 5) throw new Error("Payment outcome unknown after 5 attempts");
    const delay = Math.random() * Math.min(8_000, 250 * 2 ** attempt);
    await new Promise((resolve) => setTimeout(resolve, delay));
  }
}
```

Unos cuantos detalles importan. La clave se genera antes del ciclo, nunca dentro; generar una clave nueva por intento anula en silencio todo el patrón. La respuesta 409 se trata como "inténtalo después", porque el primer intento todavía se está ejecutando. El retraso usa el [Retroceso exponencial con fluctuación](../retroceso-exponencial-con-fluctuación/) para que muchos clientes que se recuperan juntos no se sincronicen. Y los resultados 5xx del lado del servidor liberan la clave, para que el siguiente intento de verdad vuelva a ejecutar la operación.

## Cuándo usarlo

- Una API pública o interna expone operaciones no idempotentes (`POST` que crea, transfiere, cobra, envía) y los clientes reintentan ante los tiempos de espera.
- Los duplicados tienen un costo real: dinero movido dos veces, dos envíos, dos correos de bienvenida, inventario reservado dos veces.
- Los clientes están en redes poco confiables, como apps móviles, navegadores o dispositivos IoT.
- Los intermediarios (pasarelas, mallas de servicios, planificadores de procesos) pueden reintentar en tu nombre sin conocer la semántica.
- Llamas a un tercero que admite claves de idempotencia y quieres que tus propios reintentos sean seguros de punta a punta.

## Cuándo no usarlo

- La operación ya es idempotente por naturaleza, como `PUT /users/42/email` con un valor completo, o `DELETE /carts/17`. Haz la operación idempotente por diseño en lugar de agregar una tabla de claves.
- Una clave de negocio natural ya identifica la operación de forma única, como "una factura por pedido y mes de facturación". Una restricción de unicidad sobre esa clave es más simple y más fuerte.
- Estás consumiendo mensajes de una cola. Usa el [Receptor idempotente](../receptor-idempotente/), con la clave en el ID del mensaje, que es la forma del lado de la mensajería de la misma idea.
- Los duplicados son baratos e inofensivos, como un evento de analítica que de todos modos se cuenta de forma aproximada.
- Lecturas. Las solicitudes `GET` ya deberían ser seguras; guardarlas en caché es un asunto distinto.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Los clientes pueden reintentar solicitudes que cambian el estado sin miedo a los duplicados | Agrega una escritura durable, y a menudo un candado, en cada solicitud protegida |
| Los reintentos devuelven el resultado original, así que los clientes ven un solo resultado consistente | El almacenamiento crece con el tráfico y necesita una política de retención y limpieza |
| Funciona para operaciones sin una clave natural de deduplicación | La corrección depende de que los clientes reutilicen bien las claves, lo que no puedes hacer cumplir |
| Se compone de punta a punta cuando los servicios posteriores también aceptan claves | La atomicidad entre el registro de la clave y los efectos secundarios externos es difícil |
| Están surgiendo un encabezado y códigos de estatus estándar, así que los clientes saben qué esperar | Las respuestas repetidas pueden estar desactualizadas si el recurso cambió después de la primera llamada |

La tensión central está entre lo que el servidor puede hacer atómico y lo que de verdad toca la operación. Cuando el cambio de negocio y el registro de la clave viven en la misma base de datos, puedes confirmarlos en una sola transacción y el patrón es hermético. Cuando la operación llama a un proveedor de pagos, envía un correo o publica un evento, hay una ventana en la que el efecto secundario ocurrió pero la clave todavía no se marcó como completada. Cierras esa ventana empujando la idempotencia hacia fuera (pasándole una clave derivada al proveedor), registrando el progreso por pasos para que un intento reclamado reanude en lugar de reiniciar, o difiriendo los efectos secundarios mediante una [Bandeja de salida transaccional](../bandeja-de-salida-transaccional/). La clave por sí sola no garantiza nada; es el gancho del que cuelga el resto del diseño.

## Notas de implementación

- **Delimita las claves a quien llama.** La unicidad de las claves debería ser por cuenta o por credencial. Un espacio de nombres global permite que el error de un inquilino choque con la solicitud de otro.
- **Toma la huella de la solicitud.** Guardar un hash del método, la ruta y el cuerpo detecta a los clientes que reutilizan una clave para una operación distinta. Devuelve 422 en lugar de repetir una respuesta que pertenece a una solicitud distinta.
- **Decide qué resultados registrar.** Los éxitos y los errores deterministas del cliente (fallas de validación) son seguros de repetir. Los errores transitorios del servidor normalmente no: libera la clave para que un reintento se ejecute de nuevo.
- **Maneja las caídas a la mitad de la operación.** Un candado con expiración (`lockedUntil` en el ejemplo) permite que un reintento posterior tome el control de un intento cuyo proceso murió. El texto de Brandur Leach sobre las claves al estilo de Stripe va más allá con "fases atómicas" y puntos de recuperación, para que un intento reanudado se salte los pasos que ya se confirmaron.
- **Elige una ventana de retención.** Stripe documenta que las claves pueden podarse después de al menos 24 horas. Tu ventana debe exceder el horizonte de reintentos más largo de tus clientes, incluidas las colas móviles fuera de línea.
- **Señala las repeticiones.** Algunas APIs agregan un encabezado de respuesta que indica un resultado repetido. Ayuda a depurar sin cambiar la lógica del cliente.
- **No la confundas con el trazado.** Un [Identificador de correlación](../identificador-de-correlación/) une mensajes o líneas de registro relacionados y se espera que se repita a lo largo de muchos saltos; una clave de idempotencia identifica una operación lógica y cambia cada vez que la persona usuaria pretende una nueva.
- **Prueba los caminos feos.** Simula una respuesta perdida después de la confirmación, dos solicitudes concurrentes con la misma clave, una clave reutilizada con un cuerpo distinto y una caída del proceso entre la llamada al proveedor y `complete`. Un reloj inyectable hace que la expiración del candado sea probable sin dormir.

## Usos conocidos

- La API de Stripe acepta un encabezado `Idempotency-Key` en las solicitudes `POST` y repite el resultado guardado, incluidos los errores, para los reintentos con la misma clave.
- Muchas APIs de pagos, incluidas las de Adyen, PayPal y Square, ofrecen mecanismos de claves de idempotencia comparables en las llamadas que crean pagos.
- Varias APIs de AWS, como `RunInstances` de Amazon EC2, aceptan un parámetro `ClientToken` para hacer idempotentes las solicitudes de creación, como se describe en la Amazon Builders' Library.
- El grupo de trabajo HTTPAPI del IETF está estandarizando el encabezado de solicitud `Idempotency-Key` en un Internet-Draft.

## Patrones relacionados

- [Reintento](../reintento/): la razón por la que existe este patrón; una clave de idempotencia es lo que hace seguro reintentar una solicitud no idempotente.
- [Receptor idempotente](../receptor-idempotente/): la contraparte en la mensajería, donde el consumidor deduplica por el ID del mensaje; la clave de idempotencia es la forma de solicitud/respuesta impulsada por una clave elegida por el cliente.
- [Retroceso exponencial con fluctuación](../retroceso-exponencial-con-fluctuación/): espacia los reintentos que la clave hace seguros.
- [Tiempo de espera](../tiempo-de-espera/): crea las fallas ambiguas de "¿sí pasó?" que resuelven las claves de idempotencia.
- [Identificador de correlación](../identificador-de-correlación/): se ve parecido (un ID en un encabezado) pero une mensajes relacionados en lugar de deduplicar operaciones.
- [Bandeja de salida transaccional](../bandeja-de-salida-transaccional/): hace que los efectos secundarios como la publicación de eventos se confirmen de forma atómica con el registro de la clave.
- [Interruptor automático](../interruptor-automático/): detiene los reintentos durante las interrupciones sostenidas; las claves mantienen inofensivos los reintentos que sí ocurren.
- [Tormenta de reintentos](../tormenta-de-reintentos/): el antipatrón de los reintentos sin control; las claves evitan los efectos duplicados pero no reducen la carga.

## Referencias y lecturas adicionales

- Jayadeba Jena y Sanjay Dalal, "The Idempotency-Key HTTP Header Field", Internet-Draft del IETF, grupo de trabajo HTTPAPI. <https://datatracker.ietf.org/doc/draft-ietf-httpapi-idempotency-key-header/>
- Stripe, "Idempotent requests", referencia de la API de Stripe. <https://docs.stripe.com/api/idempotent_requests>
- Brandur Leach, "Designing robust and predictable APIs with idempotency", blog de Stripe, 2017. <https://stripe.com/blog/idempotency>
- Brandur Leach, "Implementing Stripe-like Idempotency Keys in Postgres", brandur.org, 2017. <https://brandur.org/idempotency-keys>
- Malcolm Featonby, "Making retries safe with idempotent APIs", Amazon Builders' Library. <https://aws.amazon.com/builders-library/making-retries-safe-with-idempotent-APIs/>
- R. Fielding, M. Nottingham y J. Reschke (editores), RFC 9110, "HTTP Semantics", IETF, 2022, sección 9.2.2, "Idempotent Methods". <https://www.rfc-editor.org/rfc/rfc9110#section-9.2.2>
- Chris Richardson, "Pattern: Idempotent Consumer", microservices.io. <https://microservices.io/patterns/communication-style/idempotent-consumer.html>
- Martin Kleppmann, *Designing Data-Intensive Applications*, O'Reilly, 2017, capítulo 12, que trata los identificadores de solicitud de punta a punta para efectos exactamente una vez.
- Wikipedia, "Idempotence". <https://en.wikipedia.org/wiki/Idempotence>
