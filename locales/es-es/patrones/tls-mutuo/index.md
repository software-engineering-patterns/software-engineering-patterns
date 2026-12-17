---
title: TLS mutuo
slug: tls-mutuo
category: security
kind: pattern
summary: Haz que ambos extremos de una conexión TLS presenten y verifiquen certificados X.509, para que el servidor sepa qué carga de trabajo está llamando antes de leer un solo byte de la solicitud.
aliases:
  - mTLS
  - TLS bidireccional
  - Autenticación de cliente TLS
  - Autenticación mutua
  - Mutual TLS
  - Two-Way TLS
  - TLS Client Authentication
  - Mutual Authentication
tags:
  - authentication
  - transport-security
  - zero-trust
  - service-to-service
related:
  - arquitectura-de-confianza-cero
  - malla-de-servicios
  - sidecar
  - clave-de-api
  - token-de-acceso
  - gestión-de-secretos
  - descarga-en-la-pasarela
  - principio-de-mínimo-privilegio
---
# TLS mutuo

## Resumen

En el [Transport Layer Security](https://en.wikipedia.org/wiki/Transport_Layer_Security) (TLS) común, solo el servidor demuestra su identidad con un certificado. En el TLS mutuo (mTLS), el cliente también presenta un certificado y demuestra durante el handshake que tiene la clave privada correspondiente. Así, el servidor puede autenticar y autorizar a la carga de trabajo que llama a partir de una identidad criptográfica, sin que ningún secreto compartido cruce la red.

## También conocido como

mTLS, TLS bidireccional (two-way TLS), autenticación de cliente TLS (TLS client authentication), autenticación con certificado de cliente. Es un caso específico de la [autenticación mutua](https://en.wikipedia.org/wiki/Mutual_authentication).

## Intención

Autenticar a ambas partes de una conexión con claves que nunca salen de manos de sus dueños, para que solo las cargas de trabajo conocidas puedan hablar entre sí, y que la identidad usada para la autorización quede atada al propio canal cifrado.

## Problema

Tu servicio de pagos se ejecuta en un clúster junto a otros cuarenta servicios. Hoy confía en cualquier solicitud que llega por la red interna, porque «solo nuestros servicios pueden llegar a él». Después, una vulnerabilidad en un contenedor de analítica de marketing le da a un atacante una shell dentro del clúster. Desde ahí llama directamente al endpoint interno de reembolsos del servicio de pagos. Nada lo detiene, porque la red era la única verificación.

Intentas añadir claves de API compartidas entre servicios. Ahora hay cientos de secretos de larga duración en variables de entorno, cada servicio que tiene una clave puede hacerse pasar por su dueño, las claves casi nunca se rotan porque rotarlas significa despliegues coordinados, y una clave capturada de un log funciona desde cualquier parte. Sigues sin tener una respuesta fuerte a «¿qué carga de trabajo es esta, de verdad?».

Lo que quieres es que cada carga de trabajo tenga su propia identidad, demostrada con una clave privada que nunca envía a ninguna parte, rotada automáticamente y verificada en cada conexión.

## Contexto y fuerzas

- **La red no es una frontera de confianza.** El movimiento lateral después de comprometer una carga de trabajo es el camino común en las brechas reales. La [Arquitectura de confianza cero](../arquitectura-de-confianza-cero/) supone que el atacante ya está dentro.
- **Los secretos al portador se pueden repetir.** Un token o una clave que se envía en cada solicitud se puede robar en tránsito, de los logs o de volcados de memoria, y después usarse en otro sitio.
- **El cifrado ya hace falta.** El tráfico entre servicios lleva datos personales y de pagos, así que de todas formas vas a desplegar TLS.
- **Los certificados expiran y deben rotarse.** Las duraciones cortas limitan el daño de una clave robada pero exigen una emisión y una recarga totalmente automatizadas.
- **Operar una PKI es difícil.** Una [infraestructura de clave pública](https://en.wikipedia.org/wiki/Public_key_infrastructure) necesita una raíz protegida, emisión, revocación o duraciones cortas, y monitorización.
- **Algunos saltos rompen el TLS de extremo a extremo.** Los balanceadores de carga y gateways que terminan TLS ven el certificado del cliente; los servicios detrás de ellos no, a menos que la identidad se reenvíe de forma segura.

## Solución

Dale a cada carga de trabajo un certificado [X.509](https://en.wikipedia.org/wiki/X.509) emitido por una [autoridad certificadora](https://en.wikipedia.org/wiki/Certificate_authority) (CA) privada que tú controlas. El certificado nombra a la carga de trabajo, por ejemplo con un SPIFFE ID en el nombre alternativo del sujeto, como `spiffe://prod.example.com/ns/payments/sa/refund-worker`. Configura cada servidor para que pida un certificado de cliente, rechace las conexiones cuyo certificado no encadene a tu CA, y después autorice al par según la identidad de su certificado. Configura cada cliente para que presente su certificado y verifique el del servidor de la forma habitual.

Durante el handshake de TLS 1.3 (RFC 8446), el servidor envía un CertificateRequest; el cliente responde con su certificado y un mensaje CertificateVerify, una firma sobre la transcripción del handshake hecha con su clave privada. Esa firma demuestra la posesión de la clave para esta conexión específica, así que un certificado capturado por sí solo no sirve.

Los participantes son:

- **Autoridad certificadora**: emite certificados de corta duración para las cargas de trabajo después de verificar su identidad (mediante una atestación de la plataforma, como una cuenta de servicio de Kubernetes).
- **Agente de identidad de cargas de trabajo**: obtiene, renueva y entrega certificados y claves a la carga de trabajo, para que las claves privadas se generen localmente y nunca se copien de un lado a otro.
- **Carga de trabajo cliente**: presenta su certificado y verifica el del servidor.
- **Carga de trabajo servidor**: exige un certificado de cliente, valida la cadena, extrae la identidad y aplica una política de autorización.
- **Política de autorización**: asocia las identidades de los clientes con lo que pueden llamar, según el [Principio de mínimo privilegio](../principio-de-mínimo-privilegio/).

El mTLS responde «¿qué carga de trabajo es esta?». Por sí solo no responde «¿en nombre de qué persona usuaria?». Para eso, lleva un [Token de acceso](../token-de-acceso/) dentro del canal mTLS. El RFC 8705 va más allá y ata los tokens de acceso de OAuth al certificado del cliente, para que un token robado no se pueda usar sin la clave privada correspondiente.

## Estructura

```mermaid
sequenceDiagram
    participant CA as Internal CA
    participant Agent as Identity agent
    participant Client as refund-worker
    participant Server as payments-api
    Agent->>CA: attest workload, request certificate
    CA-->>Agent: short-lived certificate (24 h)
    Agent-->>Client: certificate and key
    Client->>Server: ClientHello
    Server-->>Client: server certificate, CertificateRequest
    Client->>Server: client certificate, CertificateVerify (signature)
    Server->>Server: verify chain to CA, extract SPIFFE ID, check policy
    Client->>Server: POST /refunds (encrypted)
    Server-->>Client: 201 or 403
```

Un agente de identidad obtiene de la CA interna un certificado de corta duración para cada carga de trabajo. Cuando el worker de reembolsos se conecta, ambos lados intercambian certificados y demuestran la posesión de la clave dentro del handshake. La API de pagos valida la cadena del cliente, lee la identidad de la carga de trabajo en el certificado y solo entonces decide si esta identidad puede llamar a este endpoint.

## Ejemplo

Este servidor en TypeScript exige certificados de cliente de la CA interna, asocia el SPIFFE ID del certificado con una lista permitida por ruta y vuelve a cargar los certificados desde el disco cuando el agente de identidad los rota.

```typescript
import { readFileSync, watch } from "node:fs";
import { createServer, type IncomingMessage, type ServerResponse } from "node:https";
import type { TLSSocket } from "node:tls";

const CERT_DIR = "/var/run/identity";

function tlsMaterial() {
  return {
    key: readFileSync(`${CERT_DIR}/svc.key`),
    cert: readFileSync(`${CERT_DIR}/svc.crt`),
    ca: readFileSync(`${CERT_DIR}/bundle.crt`), // internal CA only, not public roots
  };
}

// Which workload identities may call which routes.
const POLICY: Record<string, readonly string[]> = {
  "POST /v1/refunds": ["spiffe://prod.example.com/ns/payments/sa/refund-worker"],
  "GET /v1/payments": [
    "spiffe://prod.example.com/ns/payments/sa/refund-worker",
    "spiffe://prod.example.com/ns/orders/sa/checkout",
  ],
};

function peerIdentity(req: IncomingMessage): string | null {
  const socket = req.socket as TLSSocket;
  if (!socket.authorized) return null;
  const san = socket.getPeerCertificate().subjectaltname ?? "";
  const uris = san.split(", ").filter((entry) => entry.startsWith("URI:spiffe://"));
  return uris.length === 1 ? uris[0].slice("URI:".length) : null; // exactly one identity
}

function handle(req: IncomingMessage, res: ServerResponse) {
  const caller = peerIdentity(req);
  const route = `${req.method} ${req.url?.split("?")[0]}`;
  const allowed = POLICY[route];

  if (!caller) {
    res.writeHead(401).end();
    return;
  }
  if (!allowed?.includes(caller)) {
    console.warn(JSON.stringify({ event: "authz.denied", caller, route }));
    res.writeHead(403).end();
    return;
  }
  res.writeHead(200, { "content-type": "application/json" });
  res.end(JSON.stringify({ ok: true, caller }));
}

const server = createServer(
  {
    ...tlsMaterial(),
    requestCert: true,         // ask every client for a certificate
    rejectUnauthorized: true,  // fail the handshake if it does not chain to our CA
    minVersion: "TLSv1.3",
  },
  handle,
);

// Certificates live for hours; pick up renewed files without restarting.
let reloadTimer: NodeJS.Timeout | undefined;
watch(CERT_DIR, () => {
  clearTimeout(reloadTimer);
  reloadTimer = setTimeout(() => server.setSecureContext(tlsMaterial()), 500);
});

server.listen(8443);
```

El lado que llama presenta su propio certificado a través de un agent y verifica al servidor contra el mismo paquete de CA interna. Fijar `servername` hace explícita la verificación del nombre del host.

```typescript
import { Agent, request } from "node:https";
import { readFileSync } from "node:fs";

const agent = new Agent({
  key: readFileSync("/var/run/identity/svc.key"),
  cert: readFileSync("/var/run/identity/svc.crt"),
  ca: readFileSync("/var/run/identity/bundle.crt"),
  minVersion: "TLSv1.3",
  keepAlive: true,
});

export function requestRefund(paymentId: string, amountCents: number): Promise<number> {
  const body = JSON.stringify({ paymentId, amountCents });
  return new Promise((resolve, reject) => {
    const req = request(
      {
        host: "payments-api.payments.svc",
        servername: "payments-api.payments.svc",
        port: 8443,
        path: "/v1/refunds",
        method: "POST",
        agent,
        headers: { "content-type": "application/json", "content-length": Buffer.byteLength(body) },
      },
      (res) => {
        res.resume();
        res.on("end", () => resolve(res.statusCode ?? 0));
      },
    );
    req.on("error", reject);
    req.end(body);
  });
}
```

Dos decisiones importan. El servidor confía solo en el paquete de la CA interna, nunca en las raíces públicas de la web; de lo contrario, cualquiera con un certificado de una CA pública podría conectarse. Y la autorización usa la identidad completa de la carga de trabajo del nombre alternativo del sujeto y no el nombre común, que es ambiguo y está obsoleto para este propósito. En producción, un agent cliente de larga duración también necesita reconstruirse cuando rota su certificado; un sidecar de [Malla de servicios](../malla-de-servicios/) quita por completo esa preocupación del código de la aplicación.

## Cuándo usarlo

- Tráfico entre servicios dentro de una plataforma donde quieres identidad de carga de trabajo y cifrado en cada salto, como parte de una postura de confianza cero.
- APIs entre empresas donde los socios pueden gestionar certificados, por ejemplo en la banca abierta y las redes de pago.
- Dispositivos en campo (sensores de IoT, terminales punto de venta) que reciben un certificado en la fabricación o en el registro.
- Despliegues de OAuth que necesitan tokens restringidos al remitente, usando el RFC 8705 para atar los tokens a un certificado de cliente.
- Conexiones a bases de datos, intermediarios de mensajes y cachés que admiten autenticación de cliente basada en certificados.

## Cuándo no usarlo

- Para aplicaciones basadas en navegador con personas usuarias comunes. Los certificados de cliente en los navegadores tienen mala usabilidad; usa sesiones con [Autenticación multifactor](../autenticación-multifactor/).
- Para APIs públicas con muchos consumidores pequeños e independientes que no pueden operar herramientas de ciclo de vida de certificados. Las [Claves de API](../clave-de-api/) o las credenciales de cliente de OAuth son mucho más fáciles de adoptar.
- Cuando no tienes automatización para la emisión y la rotación. Los certificados gestionados a mano con duración de un año causan caídas cuando expiran y dan una protección débil cuando se roban.
- Como única capa de autorización cuando las llamadas actúan en nombre de personas usuarias finales. El mTLS identifica al servicio que llama, no a la persona; añade tokens que lleven el contexto de la persona.
- Cuando TLS se termina en un intermediario que no puedes configurar para verificar y reenviar de forma segura la identidad del cliente.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Prueba de posesión: un certificado robado no sirve sin la clave privada | Requiere una PKI: protección de la CA, emisión, rotación, distribución del paquete de confianza |
| Ningún secreto compartido viaja por la red ni se guarda en la configuración | La expiración de certificados es una causa clásica de caídas |
| Cifrado y autenticación en un solo mecanismo | Depurar fallos del handshake es más difícil que leer un 401 |
| La identidad se verifica antes de que cualquier byte de la solicitud llegue al código de la aplicación | Los proxies que terminan TLS rompen la identidad de extremo a extremo si no se configuran con cuidado |
| Los certificados de corta duración limitan el radio de impacto de un robo de claves | Identifica cargas de trabajo, no personas; sigue necesitando tokens para el contexto de la persona |

La tensión central es la fortaleza frente a la carga operativa. El mTLS te da más o menos la identidad de servicio práctica más fuerte que hay, pero solo si los certificados son de corta duración y se rotan automáticamente, y esa automatización es un sistema real que hay que construir o adoptar. Los equipos que adoptan mTLS sin ella terminan con certificados de larga duración copiados de un lado a otro como contraseñas, lo que les da el coste de una PKI con la seguridad de una clave de API. Si no puedes automatizar, empieza con una malla o un sistema de identidad de la plataforma que lo haga por ti.

## Notas de implementación

- **Automatiza el ciclo de vida.** Usa un sistema de identidad de cargas de trabajo como SPIFFE/SPIRE, cert-manager o la CA integrada de una malla de servicios. Apunta a duraciones de certificados medidas en horas o días.
- **Usa un paquete de confianza dedicado.** Confía solo en tu CA interna (y en su sucesora durante la rotación) para los certificados de cliente. Publica tanto la raíz antigua como la nueva durante la rotación de la CA.
- **Autoriza según el nombre alternativo del sujeto.** Haz coincidir exactamente los SAN de tipo URI o DNS. Rechaza los certificados con cero o varias identidades de carga de trabajo.
- **Gestiona la terminación a propósito.** Si un gateway termina el mTLS, haz que reenvíe la identidad verificada en un header que sobrescriba en cada solicitud, y haz que el backend acepte ese header solo del gateway, idealmente por otro salto mTLS. Esta es una forma de [Descarga en la pasarela](../descarga-en-la-pasarela/).
- **Protege las claves privadas.** Genéralas en la carga de trabajo, mantenlas en memoria o en un volumen tmpfs, y nunca las pongas en imágenes ni en Git. Las claves de CA de larga duración van en un módulo de seguridad de hardware, gestionadas mediante la [Gestión de secretos](../gestión-de-secretos/).
- **Vigila la expiración.** Exporta como métrica la vida restante de cada certificado y alerta mucho antes de que llegue a cero.
- **Prueba los caminos de fallo.** Las pruebas de integración deben demostrar que se rechazan la ausencia de certificado, un certificado expirado, un certificado de otra CA y una identidad válida pero no autorizada.

## Usos conocidos

- Istio y Linkerd activan automáticamente el mTLS entre las cargas de trabajo de la malla, emitiendo y rotando certificados de carga de trabajo mediante sus propias CA.
- SPIFFE define un formato estándar de identidad de cargas de trabajo (SPIFFE IDs y SVIDs), y SPIRE es su implementación de referencia.
- El proxy Envoy admite la validación de certificados de cliente, la coincidencia de SAN y el reenvío de los detalles del certificado del cliente a los servicios de destino.
- Amazon API Gateway y Azure API Management admiten TLS mutuo para la autenticación de clientes en APIs públicas.
- Kubernetes mismo usa certificados de cliente para autenticar al kubelet y a quienes administran el clúster ante el servidor de la API.

## Patrones relacionados

- [Arquitectura de confianza cero](../arquitectura-de-confianza-cero/): el modelo más amplio; el mTLS es su mecanismo habitual para autenticar cargas de trabajo.
- [Malla de servicios](../malla-de-servicios/): saca del código de la aplicación el mTLS, la rotación de certificados y las políticas basadas en identidad.
- [Sidecar](../sidecar/): la forma de despliegue que usa una malla para terminar y originar mTLS junto a cada carga de trabajo.
- [Clave de API](../clave-de-api/): una credencial al portador más simple sin prueba de posesión; buena para consumidores públicos, más débil para la confianza interna.
- [Token de acceso](../token-de-acceso/): lleva el contexto de la persona y de los alcances a través de un canal mTLS, opcionalmente atado al certificado según el RFC 8705.
- [Descarga en la pasarela](../descarga-en-la-pasarela/): terminar el mTLS del cliente en el borde y reenviar la identidad verificada.
- [Gestión de secretos](../gestión-de-secretos/): protege las claves de la CA y las pocas claves privadas de larga duración que no puedes evitar.
- [Principio de mínimo privilegio](../principio-de-mínimo-privilegio/): la razón por la que la política asocia cada identidad con el conjunto más estrecho de rutas.

## Referencias y lecturas adicionales

- B. Campbell, J. Bradley, N. Sakimura y T. Lodderstedt, «OAuth 2.0 Mutual-TLS Client Authentication and Certificate-Bound Access Tokens», RFC 8705, IETF, 2020. <https://www.rfc-editor.org/rfc/rfc8705>
- E. Rescorla, «The Transport Layer Security (TLS) Protocol Version 1.3», RFC 8446, IETF, 2018. <https://www.rfc-editor.org/rfc/rfc8446>
- D. Cooper y otros, «Internet X.509 Public Key Infrastructure Certificate and Certificate Revocation List (CRL) Profile», RFC 5280, IETF, 2008. <https://www.rfc-editor.org/rfc/rfc5280>
- Scott Rose, Oliver Borchert, Stu Mitchell y Sean Connelly, *Zero Trust Architecture*, NIST SP 800-207, 2020. <https://doi.org/10.6028/NIST.SP.800-207>
- Proyecto SPIFFE, «SPIFFE Overview». <https://spiffe.io/docs/latest/spiffe-about/overview/>
- Documentación de Istio, conceptos de «Security». <https://istio.io/latest/docs/concepts/security/>
- OWASP Cheat Sheet Series, «Transport Layer Security Cheat Sheet». <https://cheatsheetseries.owasp.org/cheatsheets/Transport_Layer_Security_Cheat_Sheet.html>
- Amazon Web Services, «Mutual TLS authentication for REST APIs in API Gateway». <https://docs.aws.amazon.com/apigateway/latest/developerguide/rest-api-mutual-tls.html>
- Documentación de Envoy, panorama de la arquitectura de «TLS». <https://www.envoyproxy.io/docs/envoy/latest/intro/arch_overview/security/ssl>
- Wikipedia, «Mutual authentication». <https://en.wikipedia.org/wiki/Mutual_authentication>
