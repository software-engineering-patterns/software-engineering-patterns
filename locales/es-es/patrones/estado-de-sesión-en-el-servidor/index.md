---
title: Estado de sesión en el servidor
slug: estado-de-sesión-en-el-servidor
category: enterprise-application
kind: pattern
summary: Guarda el estado de sesión de una persona usuaria en el servidor, como un objeto serializado que se encuentra mediante un identificador de sesión que el cliente envía con cada solicitud.
aliases:
  - Sesión del lado del servidor
  - Sesión HTTP
  - Server Session State
  - Server-Side Session
  - HTTP Session
tags:
  - poeaa
  - session-state
  - web
  - security
related:
  - estado-de-sesión-en-el-cliente
  - estado-de-sesión-en-la-base-de-datos
  - lob-serializado
  - token-de-acceso
  - caché-lateral
  - arquitectura-sin-nada-compartido
  - unidad-de-trabajo
---
# Estado de sesión en el servidor

## Resumen

El estado de sesión en el servidor guarda los datos de la conversación de una persona usuaria en el servidor y le da al cliente solo un identificador de sesión opaco, normalmente en una cookie. En cada solicitud, el servidor busca el identificador, carga el objeto de sesión, deja que la aplicación lo use y lo vuelve a guardar. El cliente no carga casi nada y no puede alterar lo que no puede ver, pero ahora el servidor es dueño del almacenamiento, de la expiración y de la pregunta de cuántas máquinas pueden llegar a ese almacenamiento.

## También conocido como

Sesión del lado del servidor (server-side session), sesión HTTP (HTTP session). La mayoría de los frameworks web la ofrecen de fábrica con el nombre «session» (`HttpSession` en los servlets de Java, `$_SESSION` en PHP, `request.session` en Django).

## Intención

Guardar el estado de la sesión en un almacén del lado del servidor indexado por un identificador, para que el estado pueda ser grande, confidencial y sencillo de programar, mientras el cliente solo guarda una referencia.

## Problema

Una tienda de abarrotes en línea permite que quienes compran llenen una canasta durante una visita larga. La canasta contiene docenas de artículos con sustituciones elegidas, un horario de entrega seleccionado que se aparta por 20 minutos, códigos de cupón aplicados y un total acumulado que depende de los precios de lealtad. Quienes compran esperan que la canasta sobreviva a una recarga de la página y aparezca en la siguiente solicitud sin importar qué servidor la maneje.

Poner todo esto en una cookie, como con el [Estado de sesión en el cliente](../estado-de-sesión-en-el-cliente/), superaría rápidamente los cerca de 4 KB que los navegadores garantizan por cookie, enviaría la canasta completa con cada solicitud de imagen y expondría los detalles de los precios de lealtad y los IDs de reservación del horario a cualquiera que inspeccione sus propias cookies. Firmarla ayuda contra las alteraciones pero no hace nada por el tamaño, y cifrarla no hace que una cookie de 30 KB quepa.

Sin embargo, la canasta tampoco es exactamente un dato de negocio. Hasta el pago, nada más en la empresa necesita verla, y la mayoría de las canastas se abandonan. Escribir cada una en las tablas de pedidos, con sus restricciones y informes, es excesivo. Lo que quieres es un espacio de trabajo privado por cada persona que compra, en el servidor, que desaparezca solo.

## Contexto y fuerzas

- **Los datos de sesión pueden ser grandes y ricos.** Los grafos de objetos, las listas y las búsquedas en caché son naturales de conservar mientras una persona usuaria trabaja.
- **La confidencialidad favorece al servidor.** Los datos que nunca salen del servidor no pueden ser leídos ni editados por el cliente.
- **La simplicidad de programación importa.** Quienes desarrollan quieren `session.cart.add(item)`, no un códec y un presupuesto de tamaño.
- **Los servidores van y vienen.** Las instancias se reinician, escalan y se reemplazan durante los despliegues.
- **La memoria es finita.** Cada sesión viva y cada sesión abandonada consume espacio hasta que expira.
- **Los balanceadores de carga prefieren la libertad.** Repartir el tráfico de forma pareja es más fácil cuando cualquier instancia puede atender cualquier solicitud.

## Solución

Dale a cada sesión un identificador aleatorio e imposible de adivinar y envía al cliente solo ese identificador. Guarda los datos de la sesión en un almacén en el servidor, indexado por el identificador. Al inicio de una solicitud, carga la sesión; al final, guárdala si cambió. Haz que las sesiones expiren después de un periodo de inactividad.

Los datos se guardan como un todo, normalmente serializados en un blob binario o JSON. El resto de la aplicación no hace consultas dentro de él; solo la maquinaria de sesiones lo lee y lo escribe. Esa opacidad es el rasgo que lo define y la principal diferencia con el [Estado de sesión en la base de datos](../estado-de-sesión-en-la-base-de-datos/), que reparte la sesión en registros ordinarios de la base de datos.

Dónde vive el almacén es la decisión de diseño clave:

- **En la memoria del proceso.** Lo más rápido y simple, pero la sesión se pierde cuando el proceso muere, y cada solicitud posterior debe llegar al mismo proceso. Eso requiere [afinidad de sesión](https://en.wikipedia.org/wiki/Load_balancing_(computing)), también llamada sesiones pegajosas, en el balanceador de carga.
- **En un almacén compartido.** Una caché como [Redis](https://en.wikipedia.org/wiki/Redis), o una tabla que contiene un [LOB serializado](../lob-serializado/). Cualquier instancia puede cargar cualquier sesión, así que el nivel web se mantiene intercambiable.
- **Replicado entre servidores.** Algunos servidores de aplicaciones copian las sesiones entre los miembros del clúster. Esto evita un almacén aparte pero agrega tráfico de red y complejidad.

Los participantes son:

- **Identificador de sesión**: un valor aleatorio largo en una cookie. Es una credencial y debe tratarse como tal.
- **Almacén de sesiones**: asocia identificadores con datos de sesión serializados, con un tiempo de vida.
- **Gestor de sesiones**: carga, guarda, crea, regenera y destruye sesiones alrededor de cada solicitud.
- **Objeto de sesión**: el estado en sí, tal como lo ve la aplicación.

## Estructura

```mermaid
sequenceDiagram
    participant B as Browser
    participant W as Web server (any instance)
    participant S as Session store
    B->>W: GET /basket, Cookie: sid=7f3a...
    W->>S: get(sid)
    S-->>W: serialized session
    W->>W: deserialize, handle request
    W->>S: set(sid, serialized session, TTL)
    W-->>B: 200 (cookie unchanged)
```

El navegador solo guarda `sid`. El servidor web lo usa para traer la sesión del almacén, trabaja con el objeto deserializado y lo vuelve a escribir con un tiempo de vida renovado. Como el almacén es compartido, la siguiente solicitud puede ir a otra instancia y ver la misma canasta.

## Ejemplo

El gestor de sesiones de abajo trabaja contra una pequeña interfaz clave-valor, así que el mismo código se ejecuta sobre un mapa en memoria en las pruebas y sobre una caché compartida en producción. Genera identificadores imposibles de adivinar, aplica expiración deslizante, guarda solo cuando algo cambió y regenera el identificador al iniciar sesión para prevenir la [fijación de sesión](https://en.wikipedia.org/wiki/Session_fixation).

```typescript
import { randomBytes } from "node:crypto";

export interface KeyValueStore {
  get(key: string): Promise<string | undefined>;
  set(key: string, value: string, ttlSeconds: number): Promise<void>;
  delete(key: string): Promise<void>;
}

export interface BasketItem { sku: string; quantity: number; allowSubstitute: boolean }

export interface ShopperSession {
  userId?: string;
  basket: BasketItem[];
  deliverySlot?: { slotId: string; reservedUntil: string };
  coupons: string[];
}

const emptySession = (): ShopperSession => ({ basket: [], coupons: [] });

export class SessionHandle {
  private dirty = false;
  constructor(public id: string, private data: ShopperSession, readonly isNew: boolean) {}

  read(): Readonly<ShopperSession> {
    return this.data;
  }
  update(change: (draft: ShopperSession) => void): void {
    const draft = structuredClone(this.data);
    change(draft);
    this.data = draft;
    this.dirty = true;
  }
  get changed(): boolean { return this.dirty; }
  markChanged(): void { this.dirty = true; }
}

export class SessionManager {
  constructor(
    private readonly store: KeyValueStore,
    private readonly idleTimeoutSeconds = 30 * 60,
  ) {}

  private static newId(): string {
    return randomBytes(32).toString("base64url"); // 256 bits of randomness
  }
  private static key(id: string): string {
    return `session:${id}`;
  }

  async load(id: string | undefined): Promise<SessionHandle> {
    if (id) {
      const raw = await this.store.get(SessionManager.key(id));
      if (raw) return new SessionHandle(id, JSON.parse(raw) as ShopperSession, false);
    }
    return new SessionHandle(SessionManager.newId(), emptySession(), true);
  }

  async save(session: SessionHandle): Promise<void> {
    // Always refresh the TTL so active shoppers are not logged out (sliding expiration).
    await this.store.set(SessionManager.key(session.id), JSON.stringify(session.read()), this.idleTimeoutSeconds);
  }

  async regenerate(session: SessionHandle): Promise<void> {
    const oldId = session.id;
    session.id = SessionManager.newId();
    session.markChanged();
    await this.save(session);
    await this.store.delete(SessionManager.key(oldId));
  }

  async destroy(session: SessionHandle): Promise<void> {
    await this.store.delete(SessionManager.key(session.id));
  }

  cookieFor(session: SessionHandle): string {
    return `sid=${session.id}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${this.idleTimeoutSeconds}`;
  }
}
```

Los manejadores de solicitudes se mantienen simples: leen y actualizan la sesión como si fuera local, y un pequeño envoltorio se encarga de cargarla y guardarla.

```typescript
type Handler = (request: Request, session: SessionHandle) => Promise<Response>;

function readSid(request: Request): string | undefined {
  const match = /(?:^|;\s*)sid=([^;]+)/.exec(request.headers.get("cookie") ?? "");
  return match?.[1];
}

export function withSession(sessions: SessionManager, handler: Handler) {
  return async (request: Request): Promise<Response> => {
    const session = await sessions.load(readSid(request));
    const response = await handler(request, session);
    await sessions.save(session);
    if (session.isNew || session.changed) {
      const headers = new Headers(response.headers);
      headers.append("set-cookie", sessions.cookieFor(session));
      return new Response(response.body, { status: response.status, headers });
    }
    return response;
  };
}

declare const sessions: SessionManager;
declare function verifyPassword(email: string, password: string): Promise<string | undefined>;

export const addToBasket = withSession(sessions, async (request, session) => {
  const { sku, quantity } = (await request.json()) as { sku: string; quantity: number };
  session.update((s) => {
    const line = s.basket.find((item) => item.sku === sku);
    if (line) line.quantity += quantity;
    else s.basket.push({ sku, quantity, allowSubstitute: true });
  });
  return Response.json({ items: session.read().basket.length });
});

export const logIn = withSession(sessions, async (request, session) => {
  const form = await request.formData();
  const userId = await verifyPassword(String(form.get("email")), String(form.get("password")));
  if (!userId) return new Response("Invalid credentials", { status: 401 });
  await sessions.regenerate(session); // new identifier, same basket
  session.update((s) => { s.userId = userId; });
  return Response.json({ ok: true });
});
```

La canasta sobrevive al inicio de sesión porque la regeneración conserva los datos y solo reemplaza el identificador. Un atacante que plantó un `sid` conocido antes del inicio de sesión no gana nada.

## Cuándo usarlo

- Los datos de sesión son demasiado grandes, demasiado sensibles o demasiado incómodos para enviarlos al cliente en cada solicitud.
- Quieres el modelo de programación más simple: la sesión es un objeto que lees y modificas.
- Puedes operar un almacén de sesiones compartido, o aceptas las sesiones pegajosas y la pérdida de sesiones cuando una instancia muere.
- Los datos de sesión son privados de una persona usuaria y nada más en el sistema necesita consultarlos.
- Necesitas terminar sesiones de inmediato, por ejemplo al cerrar sesión o después de restablecer una contraseña, borrándolas del almacén.

## Cuándo no usarlo

- Quieres un nivel web completamente sin estado, sin infraestructura de sesiones, y el estado es pequeño; usa el [Estado de sesión en el cliente](../estado-de-sesión-en-el-cliente/).
- Otras personas usuarias o procesos de back office deben ver los datos en curso (una persona de soporte que ve una canasta, un informe de carritos abandonados); usa el [Estado de sesión en la base de datos](../estado-de-sesión-en-la-base-de-datos/).
- Los datos deben sobrevivir a una ausencia larga o a un cambio de dispositivo. Un almacén de sesiones con un tiempo de inactividad de 30 minutos es el lugar equivocado para una canasta guardada.
- Con sesiones en memoria en un entorno que reemplaza instancias seguido (autoescalado, despliegues frecuentes), a menos que perder sesiones sea aceptable.
- Para clientes de API que autentican cada solicitud con un token y no tienen una conversación; una sesión agrega una búsqueda y una cookie para nada.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| El cliente no puede leer ni alterar el estado | Necesita almacenamiento, expiración y planeación de capacidad en el servidor |
| El estado puede ser grande y rico sin hacer lentas las solicitudes | Las sesiones en memoria necesitan enrutamiento pegajoso y desaparecen al reiniciar |
| Fácil de programar: la sesión es solo un objeto | Un almacén compartido agrega un salto de red y una dependencia crítica |
| Las sesiones pueden revocarse al instante borrándolas | Los blobs serializados son opacos para las consultas y los informes |
| Solo un identificador pequeño cruza la red | Las solicitudes concurrentes de una misma sesión pueden sobrescribirse entre sí |

La tensión central está entre la comodidad y el estado. El estado de sesión en el servidor es el patrón más cómodo para programar, y por eso todo framework lo incluye, pero reintroduce silenciosamente el estado en un nivel que probablemente quieres tratar como desechable. Pon el almacén en la memoria del proceso y cambias escalabilidad y resiliencia por velocidad. Ponlo en una caché compartida y cambias una dependencia y un salto de red por servidores intercambiables. La mayoría de los sistemas en producción eligen el almacén compartido y luego se aseguran de que, si el almacén se cae, el sitio se degrade en lugar de caerse por completo.

## Notas de implementación

- **Trata el identificador como una credencial.** Genéralo a partir de una fuente criptográficamente segura con al menos 128 bits de entropía, envíalo solo por HTTPS con `HttpOnly` y `Secure`, y regenéralo al iniciar sesión y en los cambios de privilegios.
- **Expira dos veces.** Usa un tiempo de inactividad (deslizante) y una duración absoluta, para que una sesión robada no pueda mantenerse viva para siempre.
- **Mantén ligeras las sesiones.** Guarda identificadores y elecciones de la persona usuaria, no copias en caché de productos o precios que pueden quedar desactualizadas.
- **Maneja la concurrencia.** Dos solicitudes paralelas pueden cargar la misma sesión, y gana el segundo guardado. Mantén las actualizaciones pequeñas e idempotentes, bloquea por sesión o guarda las partes que cambian seguido en claves separadas.
- **Versiona la forma serializada.** Después de un despliegue, las sesiones viejas del almacén todavía deben poder deserializarse. Agrega un campo de versión o tolera las propiedades faltantes.
- **Planea las caídas del almacén.** Decide si un almacén no disponible significa «sesión anónima y vacía» o una página de error, y pruébalo.
- **Separa la sesión de la identidad cuando puedas.** Para las APIs, un [Token de acceso](../token-de-acceso/) a menudo reemplaza por completo la búsqueda de la sesión.

## Usos conocidos

- `HttpSession` de la Java Servlet API, con servidores de aplicaciones que ofrecen gestores de sesiones en memoria, replicados y persistentes.
- Spring Session, que mueve los datos de `HttpSession` a Redis, JDBC o Hazelcast para que se compartan entre instancias.
- El manejo de sesiones integrado de PHP, que guarda por defecto los datos de sesión serializados en archivos y admite manejadores personalizados.
- El framework de sesiones de Django, con backends de base de datos, caché y archivos.
- El estado de sesión de ASP.NET Core, respaldado por cualquier implementación de `IDistributedCache`.
- El middleware `express-session` de Express, con almacenes intercambiables.

## Patrones relacionados

- [Estado de sesión en el cliente](../estado-de-sesión-en-el-cliente/): la ubicación opuesta, con todo el estado en el cliente y nada en el servidor.
- [Estado de sesión en la base de datos](../estado-de-sesión-en-la-base-de-datos/): guarda los datos de sesión como registros consultables en la base de datos de la aplicación en lugar de como un blob opaco.
- [LOB serializado](../lob-serializado/): una forma común de persistir una sesión del servidor en una tabla relacional.
- [Token de acceso](../token-de-acceso/): una credencial que guarda el cliente y que elimina la necesidad de una sesión del lado del servidor para la autenticación.
- [Caché lateral](../caché-lateral/): una disciplina parecida de cargar y guardar alrededor de una caché; los almacenes de sesiones suelen ser el mismo clúster de caché.
- [Arquitectura sin nada compartido](../arquitectura-sin-nada-compartido/): exige que las sesiones vivan en un almacén compartido o en el cliente, nunca en la memoria de un solo nodo.
- [Unidad de trabajo](../unidad-de-trabajo/): el ritmo de cargar, cambiar y guardar si hay cambios de un gestor de sesiones la refleja a menor escala.

## Referencias y lecturas adicionales

- Martin Fowler, *Patterns of Enterprise Application Architecture*, Addison-Wesley, 2002, capítulo 6, «Session State», y capítulo 17, «Session State Patterns». <https://martinfowler.com/books/eaa.html>
- Martin Fowler, «Server Session State», catálogo de *Patterns of Enterprise Application Architecture*. <https://martinfowler.com/eaaCatalog/serverSessionState.html>
- OWASP, «Session Management Cheat Sheet». <https://cheatsheetseries.owasp.org/cheatsheets/Session_Management_Cheat_Sheet.html>
- Microsoft, «Session in ASP.NET Core», documentación de ASP.NET Core. <https://learn.microsoft.com/en-us/aspnet/core/fundamentals/app-state>
- Spring, documentación del proyecto «Spring Session». <https://spring.io/projects/spring-session>
- Documentación de Django, «How to use sessions». <https://docs.djangoproject.com/en/stable/topics/http/sessions/>
- Manual de PHP, «Session Handling». <https://www.php.net/manual/en/book.session.php>
- Documentación de Express, «express-session middleware». <https://expressjs.com/en/resources/middleware/session.html>
