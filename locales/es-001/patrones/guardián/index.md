---
title: Guardián
slug: guardián
category: cloud
kind: pattern
summary: Pon un host dedicado y con privilegios mínimos frente a tus servicios de confianza que valide y sanee cada solicitud antes de pasarla, para que un borde comprometido no pueda alcanzar directamente tus llaves ni tus datos.
aliases:
  - Host guardián
  - Broker de validación
  - Gatekeeper
  - Gatekeeper host
  - Validating broker
tags:
  - security
  - cloud
  - defense-in-depth
  - distributed-systems
related:
  - llave-de-valet
  - pasarela-de-api
  - descarga-en-la-pasarela
  - defensa-en-profundidad
  - principio-de-mínimo-privilegio
  - arquitectura-de-confianza-cero
  - validación-de-entradas
  - identidad-federada
---
# Guardián

## Resumen

Un guardián es un host pequeño, desplegado por separado, que está entre los clientes y los servicios que guardan tus datos sensibles o tus credenciales. Acepta cada solicitud, la revisa y la sanea, y reenvía solo las solicitudes bien formadas y autorizadas al host de confianza por un canal privado. El guardián en sí no guarda llaves de almacenamiento ni lógica de negocio, así que un atacante que entra en él gana muy poco.

## También conocido como

Host guardián (gatekeeper host), broker de validación (validating broker). La guía original *Cloud Design Patterns* de Microsoft describía el lado de confianza como el "host de confianza" (trusted host) y al guardián como un "broker" entre los clientes y ese host.

## Intención

Reducir la [superficie de ataque](https://en.wikipedia.org/wiki/Attack_surface) de los servicios que más importan obligando a que todo el tráfico público pase por un intermediario endurecido y con privilegios mínimos que rechaza todo lo mal formado o no autorizado antes de que se acerque a los secretos o los datos.

## Problema

Imagina una API de gestión de pedidos para un minorista. Se ejecuta como una aplicación web expuesta a internet, y el mismo proceso guarda la cadena de conexión de la base de datos de pedidos, la llave de firma de los tokens de reembolso y una llave de la cuenta de almacenamiento para los PDF de las facturas. Cada solicitud llega directamente a ese proceso.

Ahora aparece una vulnerabilidad: un error de deserialización en la biblioteca de JSON, un recorrido de rutas en el extremo de descarga de archivos o una falla de inyección de encabezados en un ayudante de registro. Como el código de cara al público y el código privilegiado son el mismo proceso, un solo exploit le entrega al atacante las credenciales de la base de datos y la llave de almacenamiento en un paso. No hay una segunda línea que cruzar. Lo mismo pasa con problemas menos dramáticos: un cliente envía un cuerpo de 200 MB o un JSON profundamente anidado, y el proceso que debería estar atendiendo pedidos gasta su memoria analizando basura.

Podrías seguir parchando cada extremo, pero el problema estructural se mantiene. El componente que habla con desconocidos es el mismo componente que guarda las llaves.

## Contexto y fuerzas

- **Los extremos públicos se atacan constantemente.** Cualquier proceso expuesto a internet verá entradas mal formadas, escaneos e intentos de exploits todos los días.
- **Los secretos quieren vivir lejos del borde.** Las credenciales de las bases de datos, las llaves de firma y las llaves de almacenamiento deberían estar en un proceso al que la entrada no confiable nunca llegue sin filtrar.
- **La validación es repetitiva y fácil de olvidar.** Los límites de tamaño, las revisiones del tipo de contenido, las revisiones del esquema y la higiene de los encabezados son iguales para muchos extremos y se omiten cuando cada equipo los escribe a mano.
- **Cada salto cuesta latencia y dinero.** Un host separado agrega un viaje de ida y vuelta por la red, otro despliegue y otra cosa que escalar.
- **El guardián ahora es un punto de estrangulamiento.** Si falla o no se da abasto, toda la aplicación deja de estar disponible.
- **La validación en dos lugares se desvía.** El guardián y el host de confianza deben coincidir en cómo se ve una solicitud válida, o uno rechazará lo que el otro acepta.

## Solución

Divide la aplicación en dos roles que se ejecutan en hosts distintos con privilegios distintos.

- **Guardián**: el único componente con un extremo público. Termina la conexión del cliente, autentica a quien llama (o verifica un token emitido por un proveedor de identidad), valida la forma de la solicitud, impone límites de tamaño y de tasa, quita o reescribe los encabezados que el cliente no debería controlar y reenvía la solicitud limpia. No tiene acceso al almacenamiento, ningún secreto más allá de lo que necesita para autenticarse ante el host de confianza, ni lógica de negocio.
- **Host de confianza**: el servicio que guarda el acceso a los datos y los secretos. Acepta conexiones solo del guardián, por una red interna o con [TLS mutuo](https://en.wikipedia.org/wiki/Mutual_authentication), y nunca directamente de los clientes.
- **Canal privado**: el camino de red entre los dos, cerrado con reglas de red para que nada más pueda alcanzar el host de confianza.
- **Cliente**: cualquier cosa del exterior, de confianza o no.

El punto es el aislamiento. Si el guardián se ve comprometido, el atacante tiene una caja que solo puede enviarle al host de confianza el mismo conjunto estrecho de solicitudes que el guardián ya tenía permitido enviar. El host de confianza todavía valida sus propias entradas (esto es [Defensa en profundidad](../defensa-en-profundidad/), no un reemplazo de ella), pero ya no da la cara a internet abierta.

## Estructura

```mermaid
flowchart LR
    C[Client] -->|HTTPS, untrusted| G[Gatekeeper<br/>validate, sanitize,<br/>authenticate]
    G -->|rejected| C
    G -->|private network, mTLS| T[Trusted host<br/>business logic]
    T --> DB[(Orders database)]
    T --> S[(Invoice storage)]
    KV[Secrets] -.-> T
```

El cliente solo ve al guardián. El guardián rechaza una solicitud con un error genérico o reenvía una versión normalizada de ella a través del canal privado. Solo el host de confianza puede leer secretos y alcanzar los almacenes de datos. Las reglas de red, no solo el código, hacen cumplir que el host de confianza no acepte tráfico de ningún lado más que del guardián.

## Ejemplo

El guardián de abajo usa los tipos web estándar `Request` y `Response` (disponibles en Node.js 18 y posteriores, Deno y Bun). Maneja un extremo de reembolsos: revisa el método y la ruta contra una lista de permitidos, limita el tamaño del cuerpo, valida la forma del JSON, verifica el token de quien llama mediante un verificador inyectado y reenvía una solicitud reconstruida con su propia credencial de servicio. Nunca reenvía a ciegas los encabezados del cliente.

```typescript
type Route = {
  method: "GET" | "POST";
  pattern: RegExp;
  maxBodyBytes: number;
  validate?: (body: unknown) => string | null; // returns an error message or null
  requiredScope: string;
};

interface Caller { subject: string; scopes: readonly string[] }

interface GatekeeperConfig {
  trustedBaseUrl: string;                 // internal address, unreachable from the internet
  serviceToken: () => Promise<string>;    // short-lived credential for gatekeeper -> trusted host
  verifyCaller: (bearer: string) => Promise<Caller | null>;
  routes: readonly Route[];
  log: (event: Record<string, unknown>) => void;
}

const validateRefund = (body: unknown): string | null => {
  if (typeof body !== "object" || body === null) return "body must be an object";
  const { orderId, amountCents, reason } = body as Record<string, unknown>;
  if (typeof orderId !== "string" || !/^ord_[a-z0-9]{12}$/.test(orderId)) return "invalid orderId";
  if (!Number.isInteger(amountCents) || (amountCents as number) <= 0 || (amountCents as number) > 500_000) {
    return "amountCents out of range";
  }
  if (typeof reason !== "string" || reason.length > 500) return "invalid reason";
  return null;
};

export function createGatekeeper(config: GatekeeperConfig) {
  const reject = (status: number, requestId: string) =>
    new Response(JSON.stringify({ error: status === 401 ? "unauthorized" : "bad request", requestId }), {
      status,
      headers: { "content-type": "application/json" },
    });

  return async function handle(request: Request): Promise<Response> {
    const requestId = crypto.randomUUID();
    const url = new URL(request.url);
    const route = config.routes.find((r) => r.method === request.method && r.pattern.test(url.pathname));
    if (!route) return reject(404, requestId);

    const auth = request.headers.get("authorization") ?? "";
    const caller = auth.startsWith("Bearer ") ? await config.verifyCaller(auth.slice(7)) : null;
    if (!caller) return reject(401, requestId);
    if (!caller.scopes.includes(route.requiredScope)) return reject(403, requestId);

    let body: string | undefined;
    if (request.method === "POST") {
      if (request.headers.get("content-type")?.split(";")[0] !== "application/json") return reject(415, requestId);
      const raw = await request.arrayBuffer();
      if (raw.byteLength > route.maxBodyBytes) return reject(413, requestId);
      let parsed: unknown;
      try {
        parsed = JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(raw));
      } catch {
        return reject(400, requestId);
      }
      const problem = route.validate?.(parsed);
      if (problem) {
        config.log({ requestId, subject: caller.subject, rejected: problem });
        return reject(400, requestId);
      }
      body = JSON.stringify(parsed); // re-serialize: forward only what we parsed
    }

    // Build a fresh request. Client headers such as X-Forwarded-For or X-Internal-User are not copied.
    const upstream = await fetch(new URL(url.pathname + url.search, config.trustedBaseUrl), {
      method: request.method,
      body,
      headers: {
        "content-type": "application/json",
        authorization: `Bearer ${await config.serviceToken()}`,
        "x-request-id": requestId,
        "x-caller-subject": caller.subject,
      },
      signal: AbortSignal.timeout(5_000),
    });

    // Do not leak internal error details to the outside.
    if (upstream.status >= 500) return reject(502, requestId);
    return new Response(upstream.body, {
      status: upstream.status,
      headers: { "content-type": upstream.headers.get("content-type") ?? "application/json", "x-request-id": requestId },
    });
  };
}
```

Conectarlo para el servicio de reembolsos se ve así:

```typescript
declare function verifyJwt(token: string): Promise<Caller | null>;
declare function fetchManagedIdentityToken(audience: string): Promise<string>;

const gatekeeper = createGatekeeper({
  trustedBaseUrl: "https://orders.internal.example:8443",
  serviceToken: () => fetchManagedIdentityToken("api://orders-internal"),
  verifyCaller: verifyJwt,
  log: (event) => console.info(JSON.stringify(event)),
  routes: [
    { method: "GET", pattern: /^\/orders\/ord_[a-z0-9]{12}$/, maxBodyBytes: 0, requiredScope: "orders.read" },
    { method: "POST", pattern: /^\/refunds$/, maxBodyBytes: 4_096, validate: validateRefund, requiredScope: "refunds.write" },
  ],
});

// In Deno or Bun: Deno.serve(gatekeeper) or Bun.serve({ fetch: gatekeeper }).
```

Algunas decisiones son deliberadas. La tabla de rutas es una lista de permitidos, así que un extremo que nadie registró es inalcanzable. El cuerpo se analiza y se vuelve a serializar, así que los trucos que dependen de claves duplicadas o codificaciones raras no sobreviven al viaje. El guardián se autentica ante el host de confianza con su propio token de vida corta, y el host de confianza todavía autoriza la acción para `x-caller-subject`, en el que puede creer solo porque la red no deja que nadie más fije ese encabezado.

## Cuándo usarlo

- Tu aplicación maneja datos sensibles o guarda secretos de alto valor (pagos, salud, identidad) y está expuesta a internet pública.
- Debes cumplir un requisito de cumplimiento o de auditoría que pide aislar los componentes expuestos a internet de los almacenes de datos.
- Muchos extremos necesitan las mismas reglas de validación y saneamiento, y quieres que se apliquen de forma consistente en un solo lugar.
- Operas un sistema distribuido donde un solo nodo del borde comprometido no debe poder alcanzar directamente el almacenamiento ni los vaults de llaves.
- Aceptas tráfico de socios o dispositivos que no controlas y quieres un amortiguador endurecido entre ellos y tus servicios centrales.

## Cuándo no usarlo

- Herramientas internas en una red privada con una base de personas usuarias pequeña y de confianza, donde el salto extra compra poco.
- Caminos críticos en latencia donde un viaje de ida y vuelta adicional por la red es inaceptable y el host de confianza ya valida a fondo.
- Cuando una [Pasarela de API](../pasarela-de-api/) o un firewall de aplicaciones web existente ya impone las mismas reglas y se ejecuta aislado de tus secretos. Agregar un segundo guardián detrás solo duplica el trabajo.
- Cuando los clientes necesitan acceso directo a objetos binarios grandes. Dales un token acotado y con tiempo limitado con la [Llave de valet](../llave-de-valet/) en lugar de transmitir gigabytes a través de un validador.
- Como sustituto de la validación dentro del host de confianza. Si te tienta quitar revisiones del host de confianza porque "el guardián lo hace", perdiste la defensa en profundidad que justificaba el patrón.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Los secretos y el almacenamiento son inalcanzables desde el borde público | El salto extra de red agrega latencia a cada solicitud |
| Comprometer al guardián rinde poco | Otro servicio que desplegar, parchar, monitorear y escalar |
| Validación y saneamiento de solicitudes centrales y consistentes | Punto único de falla a menos que se ejecute de forma redundante |
| Las solicitudes mal formadas y demasiado grandes nunca consumen recursos del host de confianza | Las reglas de validación pueden desviarse de lo que espera el host de confianza |
| Un punto de auditoría claro para cada solicitud externa | Los equipos pueden tratar por error al guardián como la única línea de defensa |

La tensión central es el aislamiento contra el costo. Cada separación que agregas (proceso separado, host separado, red separada, identidad separada) hace más difícil escalar una intrusión, y cada una también agrega latencia, carga operativa y un componente que puede fallar. Decide según lo que expondría un compromiso del borde. Si la respuesta es "la base de datos de pagos", paga por el aislamiento. Si es "un catálogo de productos de solo lectura", una pasarela bien configurada probablemente basta.

## Notas de implementación

- **Impón el aislamiento en la red, no solo en el código.** Coloca el host de confianza en una subred privada o detrás de un extremo privado, y permite el tráfico entrante solo desde la identidad o el rango de direcciones del guardián. De otro modo, un atacante simplemente puede rodearlo.
- **Ejecuta el guardián con el [Principio de mínimo privilegio](../principio-de-mínimo-privilegio/).** Sin llaves de almacenamiento, sin credenciales de bases de datos, sin acceso de escritura a la configuración. Usa una identidad administrada o un token de vida corta para llamar al host de confianza.
- **Prefiere las listas de permitidos.** Registra las rutas, los métodos, los tipos de contenido y los campos que aceptas. Las listas de entradas "malas" prohibidas pierden contra el siguiente truco de codificación.
- **Reconstruye las solicitudes en lugar de reenviarlas.** Copia solo los encabezados que quieres pasar. Quita todo lo que los servicios posteriores podrían interpretar como de confianza, como los encabezados de identidad o de reenvío.
- **Devuelve errores aburridos.** Mapea las fallas internas a respuestas genéricas con un ID de correlación; registra el detalle del lado de adentro.
- **Escálalo y replícalo.** Ejecuta varias instancias del guardián detrás de un balanceador de carga, y vigila su latencia tan de cerca como la del host de confianza.
- **Mantenlo delgado.** En el momento en que la lógica de negocio se cuela en el guardián, necesita acceso a datos, y el aislamiento desaparece.
- **Prueba con entradas hostiles.** Haz fuzzing del guardián con cuerpos demasiado grandes, UTF-8 inválido, JSON profundamente anidado y métodos inesperados, y verifica que nada llegue al host de confianza.

## Usos conocidos

- Microsoft documenta el patrón Gatekeeper en el Azure Architecture Center e implementa el lado de la red con extremos privados, reglas de redes virtuales e identidades administradas.
- Los firewalls de aplicaciones web como el OWASP ModSecurity Core Rule Set, AWS WAF y Azure Web Application Firewall realizan la mitad de inspección de solicitudes del rol de guardián frente a las aplicaciones.
- Muchos sistemas de pagos mantienen el entorno de datos de tarjetas detrás de una capa de tokenización separada, para que solo un componente pequeño y auditado vea alguna vez los números de tarjeta en bruto, lo que reduce el alcance de las evaluaciones de PCI DSS (Payment Card Industry Data Security Standard).

## Patrones relacionados

- [Llave de valet](../llave-de-valet/): les da a los clientes un token estrecho y con tiempo limitado para el acceso directo al almacenamiento; el guardián los mantiene completamente lejos del almacenamiento. A menudo aparecen juntos.
- [Pasarela de API](../pasarela-de-api/): un punto de entrada único general para el enrutamiento, la composición y los asuntos transversales; un guardián es más estrecho y se define por su aislamiento de los secretos.
- [Descarga en la pasarela](../descarga-en-la-pasarela/): mueve asuntos compartidos como TLS y la autenticación a una pasarela por conveniencia; el guardián mueve la validación a un host separado por seguridad.
- [Defensa en profundidad](../defensa-en-profundidad/): el principio al que sirve el guardián; agrega una capa y no debe reemplazar a las demás.
- [Principio de mínimo privilegio](../principio-de-mínimo-privilegio/): el guardián guarda solo los permisos que necesita para reenviar solicitudes.
- [Arquitectura de confianza cero](../arquitectura-de-confianza-cero/): trata cada salto como no confiable, lo que te empuja a autenticar también el canal entre el guardián y el host.
- [Validación de entradas](../validación-de-entradas/): la actividad central que realiza el guardián en nombre del host de confianza.
- [Identidad federada](../identidad-federada/): permite que el guardián verifique tokens emitidos por un proveedor de identidad externo en lugar de guardar credenciales.

## Referencias y lecturas adicionales

- Microsoft, "Gatekeeper pattern", Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/patterns/gatekeeper>
- Alex Homer, John Sharp, Larry Brader, Masashi Narumoto y Trent Swanson, *Cloud Design Patterns: Prescriptive Architecture Guidance for Cloud Applications*, Microsoft patterns & practices, 2014. El catálogo original que introdujo el patrón.
- Microsoft, "Valet Key pattern", Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/patterns/valet-key>
- Jerome H. Saltzer y Michael D. Schroeder, "The Protection of Information in Computer Systems", *Proceedings of the IEEE*, 1975. La fuente del mínimo privilegio y de principios de diseño relacionados.
- Scott Rose, Oliver Borchert, Stu Mitchell y Sean Connelly, *Zero Trust Architecture*, NIST Special Publication 800-207, 2020. <https://csrc.nist.gov/pubs/sp/800/207/final>
- OWASP Foundation, "OWASP Top Ten". <https://owasp.org/www-project-top-ten/>
- OWASP Foundation, "Input Validation Cheat Sheet". <https://cheatsheetseries.owasp.org/cheatsheets/Input_Validation_Cheat_Sheet.html>
- Wikipedia, "Defense in depth (computing)". <https://en.wikipedia.org/wiki/Defense_in_depth_(computing)>
