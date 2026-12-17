---
title: Mediación completa
slug: mediación-completa
category: security
kind: pattern
summary: Comprobueba la autoridad en cada acceso a cada objeto, en lugar de confiar en una comprobación anterior, en una decisión en caché o en el camino que tomó la solicitud.
aliases:
  - Monitor de referencia
  - Comprobación de acceso siempre invocada
  - Complete Mediation
  - Reference Monitor
  - Always-Invoked Access Check
tags:
  - security
  - access-control
  - authorization
  - saltzer-schroeder
related:
  - punto-de-aplicación-de-políticas
  - valores-predeterminados-a-prueba-de-fallos
  - principio-de-mínimo-privilegio
  - defensa-en-profundidad
  - arquitectura-de-confianza-cero
  - guardián
  - interceptor
  - economía-de-mecanismos
---
# Mediación completa

## Resumen

La mediación completa exige que cada acceso a cada objeto protegido se comprobuebe en busca de autoridad en el momento en que ocurre. Una comprobación al iniciar sesión, en el borde de la red o al inicio de una sesión de larga vida no basta, porque los permisos cambian, los objetos cambian y las solicitudes encuentran puertas laterales. El principio es simple de enunciar y sorprendentemente difícil de mantener, porque cada caché, cada atajo y cada supuesto de «ya se comprobó aguas arriba» lo rompe en silencio.

## También conocido como

Monitor de referencia (Reference Monitor), el nombre del componente que lo implementa, tomado del informe de 1972 de James P. Anderson para la Fuerza Aérea de Estados Unidos. El concepto de [monitor de referencia](https://en.wikipedia.org/wiki/Reference_monitor) requiere que la comprobación siempre se invoque, sea a prueba de manipulaciones y sea lo bastante pequeña para verificarse. Algunos textos la llaman la comprobación de acceso siempre invocada.

## Intención

Asegurar que ningún camino hacia un objeto protegido se salte la comprobación de acceso, y que cada decisión refleje la autoridad actual de quien solicita y el estado actual del objeto.

## Problema

Un equipo construye un editor colaborativo para borradores de contratos. Las personas usuarias abren un documento, y el navegador mantiene una conexión WebSocket abierta durante horas, transmitiendo ediciones y comentarios. El servidor comprobueba el permiso una sola vez, cuando se conecta el socket: «¿Dana es editora del borrador 4812?». Si la respuesta es sí, la conexión se marca como de confianza y se aplica cada mensaje que llega por ella.

Con el tiempo aparecen tres huecos. Primero, el gerente de la cuenta quita a Dana del trato después de que ella se cambia a una firma competidora. Su pestaña abierta del navegador sigue editando, porque nada lo vuelve a comprobar. Segundo, el protocolo del socket permite que un cliente envíe `{ "documentId": 4977, "op": ... }`, y el servidor dirige la edición a cualquier ID de documento que nombre el mensaje, habiendo comprobado solo el documento de la URL de conexión. Eso es una [referencia directa insegura a objetos](https://en.wikipedia.org/wiki/Insecure_direct_object_reference). Tercero, un endpoint de exportación añadido después lee los borradores directamente de la base de datos, porque «el servicio del editor ya comprobueba los permisos».

Cada uno de estos es un fallo del mismo principio. Saltzer y Schroeder escribieron en 1975 que cada acceso a cada objeto debe comprobarse en busca de autoridad, y señalaron en particular el peligro de recordar una comprobación anterior: cuando la autoridad cambia, el resultado recordado queda obsoleto. El control de acceso roto ha estado en o cerca del primer lugar del OWASP Top 10 durante años, y la mayoría de esos errores no son comprobaciones equivocadas sino comprobaciones faltantes.

## Contexto y fuerzas

- **Las comprobaciones cuestan tiempo.** Reevaluar los permisos en cada mensaje o cada fila añade latencia y carga al almacén de políticas.
- **La autoridad cambia.** Las personas se van, los accesos compartidos se revocan, los documentos se reclasifican y los tokens se roban. Las decisiones tomadas antes quedan obsoletas.
- **Los sistemas tienen muchos caminos.** Las rutas web, los trabajos en segundo plano, las herramientas de administración, las exportaciones, los índices de búsqueda y las cachés pueden llegar todos al mismo objeto.
- **Las sesiones de larga vida son cómodas.** Los WebSockets, las API de streaming y los tokens de larga vida evitan saludos repetidos, y así alargan el tiempo entre comprobaciones.
- **Los identificadores vienen del cliente.** Cualquier ID de objeto en una solicitud puede nombrar un objeto que quien llama no debería ver.
- **Las comprobaciones aguas arriba tientan a confiar en ellas.** «El gateway ya autenticó esto» es cierto, y no es lo mismo que «quien llama puede tocar este objeto».

## Solución

Pon una comprobación única y siempre invocada delante de cada objeto protegido, y haz que evalúe la autoridad actual para el objeto y la operación específicos en cada acceso.

En la práctica:

- **Media en el objeto, no en el punto de entrada.** Autoriza «¿este sujeto puede realizar esta acción sobre este objeto ahora?» en el código que toca el objeto, usando el ID de objeto de la solicitud, no el de un paso anterior.
- **Haz difícil saltársela.** Haz pasar todo el acceso por una sola capa de acceso a datos o un [Punto de aplicación de políticas](../punto-de-aplicación-de-políticas/) que no se pueda omitir, por ejemplo dándole solo a esa capa las credenciales de la base de datos.
- **Vuelve a comprobar en los canales de larga vida.** Autoriza cada mensaje, o acota la vida de una decisión con una expiración corta y una señal explícita de revocación.
- **Usa la caché con cuidado, o no la uses.** Si guardas decisiones en caché por rendimiento, acótalas en el tiempo e invalídalas cuando cambien los permisos. Una caché es una excepción deliberada y medida a la mediación completa, nunca un accidente.
- **Cierra la brecha entre la comprobación y el uso.** Comprobueba la autoridad lo más cerca posible del uso, y prefiere las operaciones que comprobueban y actúan de forma atómica, evitando las condiciones de carrera de [tiempo de comprobación a tiempo de uso](https://en.wikipedia.org/wiki/Time-of-check_to_time-of-use).

Los participantes son:

- **Sujeto**: la persona usuaria o la carga de trabajo que hace la solicitud.
- **Objeto**: el recurso protegido, como un documento, un registro, un archivo o una cola.
- **Monitor de referencia**: la comprobación siempre invocada que media cada acceso.
- **Almacén de políticas**: la fuente de verdad actual de los permisos, con una forma de señalar las revocaciones.
- **Caché de decisiones** (opcional): una caché acotada e invalidable de decisiones recientes.

## Estructura

```mermaid
sequenceDiagram
    participant C as Client
    participant S as Edit service
    participant M as Reference monitor
    participant P as Policy store
    participant D as Documents
    C->>S: edit(doc 4812, op)
    S->>M: may user edit doc 4812?
    M->>P: current grants (or fresh cache entry)
    P-->>M: editor
    M-->>S: allow
    S->>D: apply op to doc 4812
    Note over P,M: owner revokes access
    P-->>M: revocation event: user, doc 4812
    C->>S: edit(doc 4812, op)
    S->>M: may user edit doc 4812?
    M-->>S: deny
    S-->>C: 403, close channel
```

Cada edición pasa por el monitor de referencia, que consulta los permisos actuales, ya sea directamente o mediante una caché de vida corta que el almacén de políticas invalida al revocar. La segunda edición después de la revocación se niega aunque llegue por la misma conexión abierta.

## Ejemplo

El TypeScript de abajo implementa un monitor de referencia con una caché de decisiones acotada, revocación por número de versión y comprobaciones por mensaje para una sesión de edición de larga vida. El ID de objeto viene de cada mensaje, nunca de la conexión.

```typescript
type Action = "view" | "comment" | "edit";

interface PolicyStore {
  roleFor(userId: string, documentId: string): Promise<"viewer" | "commenter" | "editor" | null>;
  // Incremented whenever any grant on the document changes.
  aclVersion(documentId: string): Promise<number>;
}

const ALLOWED: Record<"viewer" | "commenter" | "editor", readonly Action[]> = {
  viewer: ["view"],
  commenter: ["view", "comment"],
  editor: ["view", "comment", "edit"],
};

interface CachedDecision { allowed: boolean; aclVersion: number; expiresAt: number }

export class ReferenceMonitor {
  private readonly cache = new Map<string, CachedDecision>();

  constructor(
    private readonly policy: PolicyStore,
    private readonly maxAgeMs = 5_000,
    private readonly now: () => number = Date.now,
  ) {}

  async check(userId: string, documentId: string, action: Action): Promise<boolean> {
    const key = `${userId}|${documentId}|${action}`;
    try {
      const version = await this.policy.aclVersion(documentId); // cheap lookup, always fresh
      const cached = this.cache.get(key);
      if (cached && cached.aclVersion === version && cached.expiresAt > this.now()) return cached.allowed;

      const role = await this.policy.roleFor(userId, documentId);
      const allowed = role !== null && ALLOWED[role].includes(action);
      this.cache.set(key, { allowed, aclVersion: version, expiresAt: this.now() + this.maxAgeMs });
      return allowed;
    } catch {
      return false; // undecidable means deny
    }
  }

  revokeAllFor(userId: string): void {
    for (const key of this.cache.keys()) if (key.startsWith(`${userId}|`)) this.cache.delete(key);
  }
}
```

La sesión de edición comprobueba cada mensaje contra el documento que nombra el mensaje, y cierra el canal cuando desaparece la autoridad.

```typescript
interface EditMessage { type: "edit" | "comment"; documentId: string; payload: unknown }
interface Channel { send(msg: unknown): void; close(code: number, reason: string): void }
interface Documents {
  applyEdit(documentId: string, userId: string, payload: unknown): Promise<void>;
  addComment(documentId: string, userId: string, payload: unknown): Promise<void>;
}

export class EditingSession {
  constructor(
    private readonly userId: string,
    private readonly channel: Channel,
    private readonly monitor: ReferenceMonitor,
    private readonly documents: Documents,
  ) {}

  async onMessage(raw: string): Promise<void> {
    let msg: EditMessage;
    try {
      msg = JSON.parse(raw) as EditMessage;
    } catch {
      this.channel.send({ error: "malformed message" });
      return;
    }
    if ((msg.type !== "edit" && msg.type !== "comment") || typeof msg.documentId !== "string") {
      this.channel.send({ error: "unsupported message" });
      return;
    }

    const action = msg.type === "edit" ? "edit" : "comment";
    // Mediate this access: this user, this document, this action, now.
    if (!(await this.monitor.check(this.userId, msg.documentId, action))) {
      this.channel.send({ error: "forbidden", documentId: msg.documentId });
      this.channel.close(4403, "access revoked or not granted");
      return;
    }

    if (action === "edit") await this.documents.applyEdit(msg.documentId, this.userId, msg.payload);
    else await this.documents.addComment(msg.documentId, this.userId, msg.payload);
  }
}
```

El endpoint de exportación pasa por el mismo monitor en lugar de leer directamente la base de datos:

```typescript
declare const monitor: ReferenceMonitor;
declare function renderPdf(documentId: string): Promise<Uint8Array>;

export async function exportDraft(userId: string, documentId: string): Promise<Uint8Array> {
  if (!(await monitor.check(userId, documentId, "view"))) throw new Error("forbidden");
  return renderPdf(documentId);
}
```

Importan tres decisiones. La clave de la caché incluye la versión de la ACL, que se lee fresca en cada llamada, así que cualquier cambio en los permisos de un documento invalida de inmediato todas sus decisiones en caché; el límite de tiempo acota después lo obsoleto de cualquier cosa que la versión no capture. El ID de objeto viene de cada mensaje, lo que cierra la referencia directa insegura a objetos. Y las exportaciones comparten el mismo monitor, así que añadir un nuevo camino hacia los borradores no crea un nuevo lugar donde se puedan olvidar las comprobaciones. Para que esto último se pueda hacer cumplir, dale solo al módulo de documentos las credenciales de base de datos que pueden leer borradores.

## Cuándo usarlo

- En cualquier sistema donde los permisos puedan cambiar mientras una sesión, un token o una conexión siguen vivos.
- En las API que aceptan identificadores de objetos de los clientes, que son casi todas.
- En los canales de larga vida: WebSockets, streams de gRPC, server-sent events, consumidores de colas de mensajes.
- En los sistemas multiinquilino, donde una sola comprobación faltante expone los datos de otra persona cliente.
- En los sistemas con varios puntos de entrada a los mismos datos: web, móvil, lotes, administración, exportaciones, búsqueda.

## Cuándo no usarlo

- No apliques comprobaciones por acceso a datos que son públicos a propósito, como las páginas de productos publicadas; media en cambio el paso de publicación.
- No vuelvas a comprobar dentro de un bucle ajustado sobre objetos que una sola consulta atómica ya filtró por autoridad, por ejemplo una consulta de base de datos con una política de seguridad a nivel de filas. Aquí la base de datos es el mediador.
- No trates un gateway en el borde como mediación completa. Una [Pasarela de API](../pasarela-de-api/) o un [Guardián](../guardián/) que solo autentica a quienes llaman es útil, pero no puede decidir el acceso a nivel de objeto para los servicios que están detrás.
- Cuando el coste de una comprobación fresca sea inaceptable, no la omitas en silencio. Usa una caché acotada e invalidable y documenta lo máximo que puede estar obsoleta.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Las revocaciones surten efecto rápido | Más consultas de políticas, más latencia, más carga en el almacén de políticas |
| Cierra las referencias directas inseguras a objetos y los caminos por puertas laterales | Requiere disciplina en cada camino hacia los datos |
| Un solo mediador es más fácil de auditar que comprobaciones dispersas | El mediador pasa a ser infraestructura crítica para la disponibilidad |
| Reduce la dependencia de los supuestos aguas arriba | Las cachés reintroducen la obsolescencia y necesitan una invalidación cuidadosa |
| Permite registrar las decisiones de acceso en un solo lugar | Los canales de larga vida necesitan maquinaria adicional para reaccionar a la revocación |

La tensión central está entre la frescura y el coste. Una comprobación que consulta el almacén de políticas en cada acceso siempre tiene razón y a veces es demasiado lenta; una decisión en caché o recordada es rápida y a veces está equivocada. Resuélvelo haciendo fresca la parte barata y cacheable la parte cara, como lo hace el ejemplo con un número de versión, acotando la obsolescencia con un tiempo de vida corto y empujando las revocaciones a los mediadores que importan. Decide, de forma explícita y por recurso, cuántos segundos de autoridad obsoleta puedes tolerar.

## Notas de implementación

- **Comprobueba el objeto, no solo la ruta.** «¿Una persona editora puede llamar a este endpoint?» es media decisión. «¿Esta persona usuaria puede editar este documento?» es la decisión completa.
- **Centraliza, y después haz difícil saltárselo.** Pon el acceso en un repositorio o un servicio que sea dueño de las credenciales. La revisión de código no es una forma fiable de mantener honestos cien lugares de llamada.
- **Usa la base de datos como mediador cuando puedas.** Las políticas de seguridad a nivel de filas hacen que la base de datos comprobuebe cada consulta contra el inquilino actual, lo que es mediación completa para ese camino.
- **Cuida las condiciones de carrera del sistema de archivos y de los recursos.** Abre el archivo y después comprobueba el descriptor abierto, en lugar de comprobar una ruta y después abrirla.
- **Tokens cortos más revocación.** Los tokens de acceso con una vida de minutos acotan la obsolescencia, y la introspección de tokens o las listas de revocación cubren el hueco.
- **Distingue el principio de sus mecanismos.** Un [Punto de aplicación de políticas](../punto-de-aplicación-de-políticas/), un [Interceptor](../interceptor/) o un [Guardián](../guardián/) son donde implementas la mediación. La mediación completa es el requisito de que esa comprobación cubra cada acceso.
- **Registra las decisiones.** Un solo mediador es el lugar ideal para registrar quién accedió a qué, lo que alimenta una [Pista de auditoría](../pista-de-auditoría/).

## Usos conocidos

- Los kernels de los sistemas operativos median el acceso a archivos mediante comprobaciones de permisos al abrir, y muchos módulos de seguridad (Linux Security Modules como SELinux y AppArmor) se enganchan a cada operación relevante para la seguridad.
- La seguridad a nivel de filas de PostgreSQL aplica políticas a cada consulta sobre una tabla, incluidas las de código que olvidó una cláusula `WHERE`.
- BeyondCorp de Google y el modelo de confianza cero descrito en NIST SP 800-207 evalúan el acceso por solicitud en lugar de confiar en una ubicación de red.
- Los despliegues de OAuth 2.0 combinan tokens de acceso de vida corta con introspección de tokens para limitar cuánto tiempo sigue siendo utilizable un permiso revocado.

## Patrones relacionados

- [Punto de aplicación de políticas](../punto-de-aplicación-de-políticas/): el componente que realiza la comprobación; la mediación completa dice que debe estar en cada camino.
- [Valores predeterminados a prueba de fallos](../valores-predeterminados-a-prueba-de-fallos/): lo que hace el mediador cuando no puede decidir.
- [Principio de mínimo privilegio](../principio-de-mínimo-privilegio/): mantiene pequeños los permisos que evalúa el mediador.
- [Arquitectura de confianza cero](../arquitectura-de-confianza-cero/): aplica la mediación completa al acceso a la red, sin un interior de confianza.
- [Defensa en profundidad](../defensa-en-profundidad/): añade mediadores independientes en varias capas.
- [Guardián](../guardián/) e [Interceptor](../interceptor/): mecanismos comunes para poner la comprobación delante de un servicio.
- [Economía de mecanismos](../economía-de-mecanismos/): mantiene el mediador lo bastante pequeño para verificarlo, como lo exige el concepto de monitor de referencia.

## Referencias y lecturas adicionales

- Jerome H. Saltzer y Michael D. Schroeder, «The Protection of Information in Computer Systems», *Proceedings of the IEEE*, 63(9), 1975. <https://doi.org/10.1109/PROC.1975.9939>
- James P. Anderson, *Computer Security Technology Planning Study*, ESD-TR-73-51, U.S. Air Force Electronic Systems Division, 1972.
- Scott Rose, Oliver Borchert, Stu Mitchell y Sean Connelly, *Zero Trust Architecture*, NIST Special Publication 800-207, National Institute of Standards and Technology, 2020. <https://doi.org/10.6028/NIST.SP.800-207>
- OWASP, «A01:2021 Broken Access Control», OWASP Top 10. <https://owasp.org/Top10/A01_2021-Broken_Access_Control/>
- OWASP, «Authorization Cheat Sheet», OWASP Cheat Sheet Series. <https://cheatsheetseries.owasp.org/cheatsheets/Authorization_Cheat_Sheet.html>
- MITRE, «CWE-638: Not Using Complete Mediation». <https://cwe.mitre.org/data/definitions/638.html>
- MITRE, «CWE-367: Time-of-check Time-of-use (TOCTOU) Race Condition». <https://cwe.mitre.org/data/definitions/367.html>
- Ross Anderson, *Security Engineering: A Guide to Building Dependable Distributed Systems*, 3.ª edición, Wiley, 2020. <https://www.cl.cam.ac.uk/~rja14/book.html>
- Wikipedia, «Reference monitor». <https://en.wikipedia.org/wiki/Reference_monitor>
