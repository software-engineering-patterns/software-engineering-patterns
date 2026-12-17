---
title: Estado de sesión en el cliente
slug: estado-de-sesión-en-el-cliente
category: enterprise-application
kind: pattern
summary: Guarda el estado de sesión de una persona usuaria en el cliente, en cookies, URLs, campos ocultos o tokens, y envíalo de vuelta con cada solicitud para que el servidor se mantenga sin estado.
aliases:
  - Sesión en cookie
  - Sesión sin estado
  - Client Session State
  - Cookie Session
  - Stateless Session
tags:
  - poeaa
  - session-state
  - web
  - scalability
  - security
related:
  - estado-de-sesión-en-el-servidor
  - estado-de-sesión-en-la-base-de-datos
  - token-de-acceso
  - objeto-de-transferencia-de-datos
  - arquitectura-sin-nada-compartido
  - memento
  - bloqueo-optimista-fuera-de-línea
---
# Estado de sesión en el cliente

## Resumen

El estado de sesión en el cliente guarda los datos de la interacción en curso de una persona usuaria en el cliente y hace que el cliente los envíe de vuelta con cada solicitud. El servidor lee el estado, hace su trabajo y devuelve una copia actualizada, sin guardar nada entre una solicitud y otra. Como ninguna instancia del servidor recuerda nada, cualquier instancia puede atender cualquier solicitud, lo que simplifica el escalamiento y la conmutación por error. El precio es que debes proteger datos que ya no controlas, mantenerlos pequeños y pagar por moverlos en cada solicitud.

## También conocido como

Sesión en cookie (cookie session), sesión sin estado (stateless session). Los frameworks a menudo nombran la implementación y no el patrón: Rails llama `CookieStore` a su almacén por defecto, y Express tiene un middleware `cookie-session`.

## Intención

Liberar al servidor del estado conversacional de cada persona usuaria moviendo ese estado al cliente, para que cualquier servidor pueda manejar las solicitudes y no se pierda nada cuando un servidor se reinicia.

## Problema

HTTP es un [protocolo sin estado](https://en.wikipedia.org/wiki/Stateless_protocol): cada solicitud está sola. Sin embargo, la mayoría de las aplicaciones tienen una [sesión](https://en.wikipedia.org/wiki/Session_(computer_science)), una conversación de varios pasos donde los pasos posteriores dependen de los anteriores.

Piensa en un asistente de cotización de seguros de coche. El paso uno recoge la edad y el código postal de quien conduce, el paso dos el vehículo, el paso tres las opciones de cobertura y el paso cuatro muestra el precio. Cada paso necesita las respuestas de los anteriores. Ejecutas el sitio en doce contenedores detrás de un balanceador de carga que rota el tráfico libremente, y el equipo de plataforma reemplaza contenedores varias veces al día durante los despliegues.

Si guardas las respuestas del asistente en la memoria del contenedor que atendió el paso uno, la solicitud del paso dos puede llegar a otro contenedor que nunca ha oído de ellas. Podrías fijar a cada persona usuaria a un contenedor, pero entonces cada despliegue tira las cotizaciones en curso, y el balanceador de carga ya no puede repartir el tráfico de forma pareja. Podrías escribir las respuestas en una base de datos, pero entonces un visitante anónimo que abandona el formulario después del paso uno deja una fila atrás, y necesitas una tarea de limpieza para millones de cotizaciones a medias. Los datos son pequeños y pertenecen a esta única persona usuaria. ¿Por qué no dejar que ella los cargue?

## Contexto y fuerzas

- **No tener estado escala.** Un servidor que no guarda datos de sesión puede agregarse, quitarse o reiniciarse sin que nadie lo note.
- **No se puede confiar en el cliente.** Cualquier cosa que envíes a un navegador puede leerse, copiarse, reenviarse y editarse.
- **El ancho de banda no es gratis.** Los datos de sesión viajan en cada solicitud, a menudo en solicitudes de imágenes y scripts que no los necesitan.
- **El almacenamiento en el cliente es limitado.** Los navegadores solo están obligados a admitir unos 4 KB por cookie, y las URLs tienen límites prácticos de longitud.
- **Las sesiones abandonadas no deberían costar nada.** Las personas usuarias cierran pestañas todo el tiempo; el almacenamiento del lado del servidor para lo que dejan atrás debe limpiarse.
- **La revocación importa.** A veces necesitas terminar una sesión de inmediato, por ejemplo después de un cambio de contraseña.

## Solución

Serializa el estado de la sesión, protégelo y dáselo al cliente. En cada solicitud, el cliente lo devuelve, el servidor lo verifica y lo decodifica, trabaja con él y devuelve una copia nueva si cambió.

Fowler enumera tres medios para los datos: parámetros de URL, campos ocultos de formulario y [cookies HTTP](https://en.wikipedia.org/wiki/HTTP_cookie). Las aplicaciones modernas agregan los tokens bearer en encabezados y el almacenamiento del navegador que lee el código del lado del cliente. Las cookies son la opción más común para las sesiones del navegador porque el navegador las devuelve automáticamente.

Los participantes son:

- **Estado de sesión**: el registro pequeño y serializable de la conversación, a menudo un [Objeto de transferencia de datos](../objeto-de-transferencia-de-datos/) con la forma adecuada para este propósito.
- **Códec**: serializa el estado, agrega protección de integridad (un [código de autenticación de mensajes basado en hash (HMAC)](https://en.wikipedia.org/wiki/HMAC) o un cifrado autenticado), opcionalmente lo cifra y agrega una expiración y una versión de formato.
- **Medio de transporte**: la cookie, el encabezado, el parámetro de URL o el campo de formulario que lo mueve.
- **Manejador del servidor**: decodifica y verifica a la entrada, vuelve a codificar a la salida y trata un estado faltante o inválido como «iniciar una sesión nueva».

La protección de integridad no es opcional. Sin ella, una persona usuaria puede editar el precio en su propia cookie. Si el estado incluye algo que la persona usuaria no debería leer, cífralo también.

## Estructura

```mermaid
sequenceDiagram
    participant B as Browser
    participant LB as Load balancer
    participant S1 as Server A
    participant S2 as Server B
    B->>LB: POST /quote/step-1 (no state)
    LB->>S1: forward
    S1-->>B: 200, Set-Cookie: quote=sealed(state v1)
    B->>LB: POST /quote/step-2, Cookie: quote=sealed(v1)
    LB->>S2: forward (any server works)
    S2->>S2: verify, decrypt, update
    S2-->>B: 200, Set-Cookie: quote=sealed(state v2)
```

El servidor A crea el estado y lo sella en una cookie. La siguiente solicitud llega al servidor B, que nunca ha visto a esta persona usuaria. No importa: el estado llega con la solicitud, el servidor B lo verifica con la clave compartida, lo actualiza y sella una versión nueva. Ningún servidor guarda nada entre solicitudes.

## Ejemplo

Este códec sella el estado de la sesión con AES-256-GCM, un cifrado autenticado que ofrece tanto confidencialidad como detección de alteraciones. Agrega una expiración y un campo de versión para que las cookies viejas puedan rechazarse después de un cambio de formato.

```typescript
import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";

interface Envelope<T> {
  v: number;   // format version
  exp: number; // expiry, epoch milliseconds
  data: T;
}

export class SessionCodec<T> {
  private static readonly MAX_COOKIE_BYTES = 4_000;

  constructor(
    private readonly key: Buffer, // 32 bytes, shared by every server instance
    private readonly version: number,
    private readonly ttlMs: number,
    private readonly now: () => number = Date.now,
  ) {
    if (key.length !== 32) throw new Error("AES-256-GCM needs a 32-byte key");
  }

  seal(data: T): string {
    const envelope: Envelope<T> = { v: this.version, exp: this.now() + this.ttlMs, data };
    const iv = randomBytes(12);
    const cipher = createCipheriv("aes-256-gcm", this.key, iv);
    const body = Buffer.concat([cipher.update(JSON.stringify(envelope), "utf8"), cipher.final()]);
    const token = Buffer.concat([iv, cipher.getAuthTag(), body]).toString("base64url");
    if (token.length > SessionCodec.MAX_COOKIE_BYTES) {
      throw new Error(`Session state too large: ${token.length} bytes`);
    }
    return token;
  }

  open(token: string | undefined): T | undefined {
    if (!token) return undefined;
    try {
      const raw = Buffer.from(token, "base64url");
      const iv = raw.subarray(0, 12);
      const tag = raw.subarray(12, 28);
      const decipher = createDecipheriv("aes-256-gcm", this.key, iv);
      decipher.setAuthTag(tag);
      const json = Buffer.concat([decipher.update(raw.subarray(28)), decipher.final()]).toString("utf8");
      const envelope = JSON.parse(json) as Envelope<T>;
      if (envelope.v !== this.version || envelope.exp < this.now()) return undefined;
      return envelope.data;
    } catch {
      return undefined; // tampered, truncated, or sealed with another key
    }
  }
}
```

El asistente de cotización guarda sus respuestas en la cookie sellada. El manejador nunca confía en un precio que venga del cliente; solo guarda las entradas y recalcula el precio en el servidor.

```typescript
interface QuoteState {
  driverAge?: number;
  postalCode?: string;
  vehicle?: { make: string; model: string; year: number };
  coverage?: "liability" | "comprehensive";
}

const codec = new SessionCodec<QuoteState>(
  Buffer.from(process.env.QUOTE_SESSION_KEY ?? "", "base64"),
  2,              // bump when QuoteState changes shape
  30 * 60 * 1000, // 30 minutes
);

function readCookie(request: Request, name: string): string | undefined {
  const header = request.headers.get("cookie") ?? "";
  for (const part of header.split(";")) {
    const [key, ...rest] = part.trim().split("=");
    if (key === name) return rest.join("=");
  }
  return undefined;
}

function redirectWithState(location: URL, state: QuoteState): Response {
  const headers = new Headers({ location: location.toString() });
  headers.append(
    "set-cookie",
    `quote=${codec.seal(state)}; Path=/quote; HttpOnly; Secure; SameSite=Lax; Max-Age=1800`,
  );
  return new Response(null, { status: 303, headers });
}

export async function handleVehicleStep(request: Request): Promise<Response> {
  const state = codec.open(readCookie(request, "quote"));
  if (!state?.driverAge || !state.postalCode) {
    return Response.redirect(new URL("/quote/driver", request.url), 303); // start over
  }

  const form = await request.formData();
  const year = Number(form.get("year"));
  if (!Number.isInteger(year) || year < 1980) {
    return new Response("Invalid vehicle year", { status: 400 });
  }

  const next: QuoteState = {
    ...state,
    vehicle: { make: String(form.get("make")), model: String(form.get("model")), year },
  };
  return redirectWithState(new URL("/quote/coverage", request.url), next);
}
```

`HttpOnly` impide que los scripts del lado del cliente lean la cookie, `Secure` la mantiene fuera del HTTP simple y `SameSite=Lax` reduce la exposición a la [falsificación de solicitudes entre sitios](https://en.wikipedia.org/wiki/Cross-site_request_forgery). El `Path` limita la cookie a las URLs del asistente, para que no viaje en cada solicitud de imagen.

## Cuándo usarlo

- Los datos de sesión son pequeños: unos cuantos identificadores, respuestas de formulario, preferencias o un carrito corto.
- Ejecutas muchas instancias intercambiables del servidor y quieres evitar las sesiones pegajosas o un almacén de sesiones compartido.
- Muchas sesiones son anónimas y de corta duración, y las abandonadas no deberían costarte nada.
- Los datos solo conciernen a esta persona usuaria y no necesitan verlos otras personas usuarias ni procesos de back office.
- Quieres que los despliegues y las caídas del servidor dejen intactas las sesiones en curso.

## Cuándo no usarlo

- El estado es grande (un carrito grande con los detalles completos de los productos, un borrador de documento). Superará los límites de las cookies o hará lenta cada solicitud.
- Debes poder revocar una sesión al instante. Una cookie sellada sigue siendo válida hasta que expira, a menos que agregues una lista de denegación del lado del servidor, lo que trae de vuelta el estado en el servidor.
- Los datos son tan sensibles que no los quieres en el dispositivo en absoluto, ni siquiera cifrados, por razones regulatorias o de políticas.
- Varios dispositivos o pestañas del navegador deben compartir y actualizar la misma sesión. Cada cliente tiene su propia copia, y gana quien escribe al último.
- Otras partes del sistema necesitan leer la sesión, por ejemplo, una persona de soporte que ve el carrito de un cliente; usa el [Estado de sesión en la base de datos](../estado-de-sesión-en-la-base-de-datos/).

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Los servidores no guardan nada, así que cualquier instancia puede atender cualquier solicitud | Los datos deben firmarse (y normalmente cifrarse) porque el cliente no es confiable |
| Sobrevive a los reinicios y los despliegues del servidor | El tamaño es limitado y la carga viaja en cada solicitud |
| Las sesiones abandonadas no cuestan nada y no necesitan limpieza | Revocar antes de la expiración necesita estado extra del lado del servidor |
| No hay almacén de sesiones que operar, escalar o respaldar | La rotación de claves y el versionado del formato deben planearse |
| Funciona de forma natural entre regiones y clústeres | Las pestañas concurrentes pueden sobrescribir los cambios unas de otras |

La tensión central está entre la simplicidad del servidor y la confianza. Mover el estado al cliente elimina un nivel completo de infraestructura y hace trivial el escalamiento horizontal, pero le entrega tus datos a un adversario por defecto. Cada beneficio se sostiene solo mientras se sostengan tu criptografía y tu disciplina con el tamaño. Si te encuentras agregando una lista de denegación, una caché del lado del servidor con los valores «reales» o trucos de compresión para caber en 4 KB, el patrón te está diciendo que el estado pertenece al servidor.

## Notas de implementación

- **Sella, no solo codifiques.** Base64 no es protección. Usa un cifrado autenticado o al menos un HMAC, y compara las firmas en tiempo constante si las verificas tú.
- **Guarda las entradas, recalcula las salidas.** Conserva en el estado las respuestas y los identificadores de la persona usuaria; recalcula en el servidor los precios, los permisos y los totales.
- **Planea la rotación de claves.** Acepta una lista de claves para abrir y usa solo la más nueva para sellar, para que puedas rotar sin cerrar la sesión de todo el mundo.
- **Versiona el formato.** Un campo de versión te permite rechazar o migrar el estado escrito por versiones anteriores.
- **Expira en ambos lados.** El `Max-Age` de la cookie controla el navegador; el `exp` incrustado controla el servidor, que no debe confiar en que el navegador borre nada.
- **Cuida la repetición.** Una cookie sellada puede copiarse y reenviarse. Si reenviar un estado viejo hace daño (por ejemplo, un descuento de un solo uso), guarda un pequeño registro del lado del servidor de los valores consumidos.
- **Acota la cookie.** Usa `Path` y `Domain` para mantenerla fuera de las solicitudes que no la necesitan.
- **No la confundas con un token de acceso.** Un [Token de acceso](../token-de-acceso/) prueba quién llama y qué puede hacer. El estado de sesión en el cliente transporta la conversación. Pueden viajar en la misma cookie o en el mismo token, pero trátalos como preocupaciones separadas con duraciones separadas.

## Usos conocidos

- Ruby on Rails usa `ActionDispatch::Session::CookieStore` como su almacén de sesiones por defecto; cifra y firma la sesión dentro de una cookie.
- El middleware `cookie-session` de Express guarda toda la sesión en una cookie firmada.
- ASP.NET Web Forms usaba ViewState, un campo oculto de formulario que transportaba el estado de la página entre postbacks.
- Las aplicaciones de una sola página suelen guardar el estado de los asistentes y los filtros en la cadena de consulta de la URL, lo que además permite guardarlo como marcador.

## Patrones relacionados

- [Estado de sesión en el servidor](../estado-de-sesión-en-el-servidor/): guarda el estado en la memoria del servidor o en un almacén de sesiones y le da al cliente solo un identificador.
- [Estado de sesión en la base de datos](../estado-de-sesión-en-la-base-de-datos/): guarda el estado como filas en la base de datos de la aplicación, visible para el resto del sistema.
- [Token de acceso](../token-de-acceso/): una credencial que guarda el cliente para la identidad y la autorización, a menudo implementada con las mismas técnicas de firma.
- [Objeto de transferencia de datos](../objeto-de-transferencia-de-datos/): una forma conveniente y serializable para el estado que transporta el cliente.
- [Arquitectura sin nada compartido](../arquitectura-sin-nada-compartido/): la arquitectura que el estado de sesión en el cliente facilita en el nivel web.
- [Memento](../memento/): una idea parecida a escala de objetos, que entrega un estado capturado para restaurarlo después sin exponer los detalles internos.
- [Bloqueo optimista fuera de línea](../bloqueo-optimista-fuera-de-línea/): lleva un número de versión en el estado del cliente para detectar transacciones de negocio en conflicto.

## Referencias y lecturas adicionales

- Martin Fowler, *Patterns of Enterprise Application Architecture*, Addison-Wesley, 2002, capítulo 6, «Session State», y capítulo 17, «Session State Patterns». <https://martinfowler.com/books/eaa.html>
- Martin Fowler, «Client Session State», catálogo de *Patterns of Enterprise Application Architecture*. <https://martinfowler.com/eaaCatalog/clientSessionState.html>
- Adam Barth, «HTTP State Management Mechanism», RFC 6265, IETF, 2011. <https://www.rfc-editor.org/rfc/rfc6265>
- OWASP, «Session Management Cheat Sheet». <https://cheatsheetseries.owasp.org/cheatsheets/Session_Management_Cheat_Sheet.html>
- Documentación de la API de Ruby on Rails, «ActionDispatch::Session::CookieStore». <https://api.rubyonrails.org/classes/ActionDispatch/Session/CookieStore.html>
- Documentación de Express, «cookie-session middleware». <https://expressjs.com/en/resources/middleware/cookie-session.html>
- MDN Web Docs, «Using HTTP cookies». <https://developer.mozilla.org/en-US/docs/Web/HTTP/Guides/Cookies>
- Wikipedia, «Session (computer science)». <https://en.wikipedia.org/wiki/Session_(computer_science)>
