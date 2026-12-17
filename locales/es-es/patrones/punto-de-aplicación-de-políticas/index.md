---
title: Punto de aplicación de políticas
slug: punto-de-aplicación-de-políticas
category: security
kind: pattern
summary: Pon un punto de control único e ineludible delante de los recursos protegidos que le pregunte a un punto de decisión separado si cada solicitud está permitida y haga cumplir la respuesta.
aliases:
  - PEP
  - Separación PEP/PDP
  - Autorización externalizada
  - Policy Enforcement Point
  - PEP/PDP split
  - Externalized authorization
tags:
  - authorization
  - access-control
  - policy
  - architecture
related:
  - mediación-completa
  - control-de-acceso-basado-en-atributos
  - control-de-acceso-basado-en-roles
  - políticas-como-código
  - guardián
  - pasarela-de-api
  - sidecar
  - interceptor
---
# Punto de aplicación de políticas

## Resumen

Un punto de aplicación de políticas (PEP, por sus siglas en inglés) es el componente que intercepta cada solicitud a un recurso protegido, le pregunta a un punto de decisión de políticas (PDP) si la solicitud está permitida y después hace cumplir la respuesta: reenvía la solicitud, la rechaza o cumple las condiciones asociadas a la decisión. Separar la aplicación de la decisión te permite cambiar las reglas de autorización sin cambiar cada servicio, y permite que una sola política gobierne muchos puntos de aplicación. Los términos vienen de las redes basadas en políticas del IETF (RFC 2753) y del estándar XACML de OASIS.

## También conocido como

PEP, la separación PEP/PDP (PEP/PDP split), autorización externalizada (externalized authorization). En la literatura de confianza cero, el PEP es la puerta delante de cada recurso; en las mallas de servicios suele ser un proxy [Sidecar](../sidecar/).

## Intención

Garantizar que cada acceso a un recurso se verifique, enrutándolo a través de un punto de aplicación que no se pueda esquivar, mientras la lógica de quién puede hacer qué se mantiene en un punto de decisión separado y administrado de forma central.

## Problema

Una aseguradora tiene treinta servicios: siniestros, pólizas, pagos, documentos, perfiles de clientes. Cada uno desarrolló su propio código de autorización. El servicio de siniestros verifica `if (user.roles.includes("adjuster"))` en sus controladores. El servicio de documentos verifica la propiedad en una cláusula `WHERE` de SQL. El servicio de pagos tiene un atajo para administradores que se añadió durante un incidente y nunca se quitó. El servicio de informes olvidó verificar cualquier cosa en su endpoint de exportación, y así fue como un becario descargó todos los siniestros del estado.

Ahora llega una regulación: los ajustadores solo pueden ver siniestros en los estados donde tienen licencia, y cualquier acceso a los anexos médicos debe registrarse para revisión. El equipo de seguridad no puede responder «¿dónde verificamos el acceso a los siniestros?» porque la respuesta es «en cuarenta lugares, de forma distinta». Cambiar la regla significa treinta pull requests, treinta despliegues y ninguna confianza en que el camino número treinta y uno esté cubierto.

Los problemas están mezclados. La decisión está dispersa por el código, y la aplicación depende de que cada desarrollador recuerde llamar a la verificación correcta en cada camino. El control de acceso roto ha encabezado el OWASP Top 10 de riesgos de aplicaciones web desde 2021 justamente por esto.

## Contexto y fuerzas

- **Mediación completa.** Cada acceso debe verificarse, cada vez (ver [Mediación completa](../mediación-completa/)). Un solo camino olvidado es una brecha.
- **La política cambia más rápido que el código.** Las regulaciones, los contratos y los organigramas se mueven; los servicios no deberían necesitar volver a desplegarse para seguirlos.
- **Consistencia.** La misma solicitud debería recibir la misma respuesta de cada servicio.
- **Conocimiento local.** Solo el servicio sabe qué recurso toca una solicitud y qué atributos tiene.
- **Latencia y disponibilidad.** Una llamada remota de decisión en cada solicitud añade milisegundos y una dependencia nueva que puede fallar.
- **Auditabilidad.** Los equipos de seguridad necesitan un lugar que registre qué se preguntó y qué se decidió.
- **Comportamiento a prueba de fallos.** Cuando el punto de decisión no está disponible, lo seguro es negar, lo que puede convertir una caída del servicio de políticas en una caída del producto.

## Solución

Divide la autorización en papeles con responsabilidades estrechas, la arquitectura que describen XACML y NIST SP 800-162:

- **Punto de aplicación de políticas (PEP)**: está en la ruta de la solicitud. Construye una solicitud de decisión (sujeto, acción, recurso, contexto), la envía al PDP y hace cumplir el resultado. No contiene lógica de políticas.
- **Punto de decisión de políticas (PDP)**: evalúa las políticas contra la solicitud de decisión y devuelve permitir, negar o «no aplica», opcionalmente con **obligaciones** (cosas que el PEP debe hacer, como registrar o censurar) y **consejos** (cosas que puede hacer).
- **Punto de información de políticas (PIP)**: proporciona los atributos que le faltan a la solicitud, como los estados en los que tiene licencia una persona o la jurisdicción de un siniestro.
- **Punto de administración de políticas (PAP)**: donde las políticas se escriben, revisan, versionan y distribuyen a los PDP.

El contrato del PEP es estricto. Debe estar en cada camino hacia el recurso. Debe tratar cualquier cosa distinta de un permiso explícito (negación, no aplica, timeout, respuesta mal formada, obligación desconocida) como negación. Y debe cumplir las obligaciones antes de liberar la respuesta, o rechazar la solicitud si no puede.

Los PEP pueden vivir en varias capas, a menudo en más de una a la vez: en el borde, en una [Pasarela de API](../pasarela-de-api/) o un [Guardián](../guardián/); junto a cada servicio como proxy sidecar; dentro de cada servicio como middleware o un [Interceptor](../interceptor/); o en la capa de datos como seguridad a nivel de fila. Las verificaciones gruesas («¿es este un token válido de una persona empleada para la API de siniestros?») van en el borde; las finas («¿puede este ajustador leer el siniestro 7781?») van donde se conoce el recurso.

## Estructura

```mermaid
sequenceDiagram
    participant C as Client
    participant PEP as Policy enforcement point
    participant PDP as Policy decision point
    participant PIP as Policy information point
    participant S as Protected service
    C->>PEP: GET /claims/7781/attachments/3
    PEP->>PEP: Authenticate, build decision request
    PEP->>PDP: subject, action, resource, context
    PDP->>PIP: Fetch licensed states, claim jurisdiction
    PIP-->>PDP: Attributes
    PDP-->>PEP: Permit, obligation: log-medical-access
    PEP->>PEP: Fulfill obligation (write audit record)
    PEP->>S: Forward request
    S-->>PEP: Attachment
    PEP-->>C: 200 OK
```

El cliente nunca llega al servicio si no es a través del PEP. El PEP sabe cómo describir la solicitud y cómo hacer cumplir una decisión, pero nada sobre por qué se tomó una decisión. El PDP conoce las políticas pero nunca toca el recurso. Si el PDP hubiera respondido negar, o no hubiera respondido dentro del timeout, el PEP habría devuelto `403` (o `503`) sin contactar al servicio.

## Ejemplo

Este middleware en TypeScript es un PEP para un servicio HTTP. Describe cada solicitud, llama a un PDP con un timeout, guarda los permisos en caché por poco tiempo, falla cerrado y cumple las obligaciones antes de llamar al gestor. La llamada al PDP sigue la forma de la API de datos de Open Policy Agent: la solicitud va envuelta en `input` y la decisión devuelve en `result`.

```typescript
interface DecisionRequest {
  subject: { id: string; roles: readonly string[]; tenantId: string };
  action: string;
  resource: { type: string; id: string; attributes?: Record<string, unknown> };
  context: { ip: string; time: string };
}

interface DecisionResponse {
  decision: "permit" | "deny" | "not-applicable";
  obligations?: readonly string[];
  reason?: string;
}

interface HttpRequest {
  method: string;
  path: string;
  ip: string;
  principal?: { id: string; roles: readonly string[]; tenantId: string };
}

interface HttpResponse { status: number; body: unknown }
type Handler = (req: HttpRequest) => Promise<HttpResponse>;

type ObligationHandler = (req: DecisionRequest) => Promise<void>;

interface PepOptions {
  pdpUrl: string;
  timeoutMs: number;
  permitCacheTtlMs: number;
  describe: (req: HttpRequest) => { action: string; resource: DecisionRequest["resource"] };
  obligations: Record<string, ObligationHandler>;
  audit: (entry: { request: DecisionRequest; response: DecisionResponse | null; enforced: "allow" | "deny" }) => void;
}

export function policyEnforcementPoint(options: PepOptions, handler: Handler): Handler {
  const cache = new Map<string, { response: DecisionResponse; expires: number }>();

  async function decide(request: DecisionRequest): Promise<DecisionResponse | null> {
    const key = JSON.stringify([request.subject, request.action, request.resource]);
    const hit = cache.get(key);
    if (hit && hit.expires > Date.now()) return hit.response;

    try {
      const res = await fetch(options.pdpUrl, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ input: request }),
        signal: AbortSignal.timeout(options.timeoutMs),
      });
      if (!res.ok) return null;
      const body = (await res.json()) as { result?: DecisionResponse };
      const response = body.result;
      if (!response) return null; // undefined policy path or malformed answer
      // Cache only plain permits; denials and obligations are always re-evaluated.
      if (response.decision === "permit" && !response.obligations?.length) {
        cache.set(key, { response, expires: Date.now() + options.permitCacheTtlMs });
      }
      return response;
    } catch {
      return null; // timeout, network error, bad JSON
    }
  }

  return async (req) => {
    if (!req.principal) return { status: 401, body: { error: "unauthenticated" } };

    const { action, resource } = options.describe(req);
    const decisionRequest: DecisionRequest = {
      subject: req.principal,
      action,
      resource,
      context: { ip: req.ip, time: new Date().toISOString() },
    };

    const response = await decide(decisionRequest);
    if (response?.decision !== "permit") {
      options.audit({ request: decisionRequest, response, enforced: "deny" });
      return response === null
        ? { status: 503, body: { error: "authorization unavailable" } }
        : { status: 403, body: { error: "forbidden" } };
    }

    for (const name of response.obligations ?? []) {
      const fulfill = options.obligations[name];
      if (!fulfill) {
        options.audit({ request: decisionRequest, response, enforced: "deny" });
        return { status: 403, body: { error: `unsupported obligation ${name}` } };
      }
      await fulfill(decisionRequest); // if this throws, the request fails
    }

    options.audit({ request: decisionRequest, response, enforced: "allow" });
    return handler(req);
  };
}
```

Conectándolo al servicio de siniestros. La función `describe` asocia rutas con acciones y recursos; es la única parte específica del servicio.

```typescript
declare function writeMedicalAccessLog(req: DecisionRequest): Promise<void>;
declare function getClaimAttachment(claimId: string, attachmentId: string): Promise<Uint8Array>;

const describeClaimsRequest = (req: HttpRequest) => {
  const match = /^\/claims\/([\w-]+)\/attachments\/([\w-]+)$/.exec(req.path);
  if (match) {
    return {
      action: req.method === "GET" ? "claim-attachment:read" : "claim-attachment:write",
      resource: { type: "claim-attachment", id: `${match[1]}/${match[2]}` },
    };
  }
  return { action: "unknown", resource: { type: "unknown", id: req.path } }; // PDP will not permit
};

const getAttachment: Handler = async (req) => {
  const [, , claimId, , attachmentId] = req.path.split("/");
  return { status: 200, body: await getClaimAttachment(claimId ?? "", attachmentId ?? "") };
};

export const protectedGetAttachment = policyEnforcementPoint(
  {
    pdpUrl: "http://localhost:8181/v1/data/claims/authz",
    timeoutMs: 150,
    permitCacheTtlMs: 5_000,
    describe: describeClaimsRequest,
    obligations: { "log-medical-access": writeMedicalAccessLog },
    audit: (entry) => console.info(JSON.stringify({ type: "authz", ...entry })),
  },
  getAttachment,
);

const result = await protectedGetAttachment({
  method: "GET",
  path: "/claims/7781/attachments/3",
  ip: "10.2.4.19",
  principal: { id: "adjuster-55", roles: ["adjuster"], tenantId: "northwind-insurance" },
});
```

La URL del PDP apunta a un sidecar local, así que la llamada de decisión se queda en el mismo host. La regla de licencias y la obligación de registro de lo médico viven en la política, no en este código. Cuando la regulación vuelva a cambiar, el equipo de seguridad actualiza el paquete de políticas, y cada servicio que aplica mediante este middleware lo toma.

## Cuándo usarlo

- Muchos servicios o endpoints deben aplicar las mismas reglas de autorización, y quieres una sola fuente de políticas con muchos puntos de aplicación.
- Las políticas cambian con un calendario distinto al del código de la aplicación, o les pertenecen a un equipo de seguridad o cumplimiento separado.
- Necesitas un solo registro de auditoría de cada decisión de autorización.
- Adoptas el [Control de acceso basado en atributos](../control-de-acceso-basado-en-atributos/) o un servicio central de relaciones y necesitas una forma disciplinada para que los servicios lo consulten.
- Una [Arquitectura de confianza cero](../arquitectura-de-confianza-cero/) requiere una puerta delante de cada recurso en lugar de una red interna de confianza.

## Cuándo no usarlo

- Una sola aplicación con verificaciones de roles simples. Una función local como `authz.demand(user, "refund:approve")` ya es un PEP y un PDP dentro del proceso; un servicio de decisión separado añade latencia y modos de fallo sin ganar nada.
- Decisiones que necesitan un conocimiento profundo del estado del dominio a mitad de una transacción (por ejemplo, un invariante entre varios agregados). Esas son reglas de negocio, no políticas de acceso; mantenlas en el modelo de dominio.
- Rutas de tiempo real estricto donde incluso una llamada a un sidecar local es demasiado lenta y las políticas pueden compilarse dentro del servicio.
- Como reemplazo de la autenticación. El PEP necesita un principal autenticado que describir; verificar la identidad es un paso aparte (ver [Token de acceso](../token-de-acceso/)).

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Un solo punto de paso hace que las verificaciones faltantes sean visibles y raras | Añade un salto de red o un sidecar a cada solicitud |
| Las políticas cambian sin volver a desplegar los servicios | El punto de decisión pasa a ser una dependencia crítica; fallar cerrado convierte su caída en la tuya |
| Decisiones consistentes y una pista de auditoría central | Describir bien las solicitudes (IDs de recursos, atributos) sigue requiriendo código por servicio |
| Separación clara de funciones entre quienes desarrollan y quienes escriben políticas | Guardar decisiones en caché cambia frescura por velocidad y puede retrasar la revocación |
| La aplicación puede ir en capas: borde, sidecar, dentro del proceso, datos | Los PEP gruesos en el borde dan una falsa confianza si faltan las verificaciones finas |

La tensión central está entre la centralización y la disponibilidad. Un punto de decisión central da consistencia y gobernanza, y también pone una llamada remota en la ruta crítica de cada solicitud, así que un PDP lento o caído significa un producto lento o caído. La mayoría de los despliegues maduros lo resuelven distribuyendo políticas en lugar de decisiones: el PAP publica paquetes de políticas firmados, cada servicio ejecuta un PDP local (un sidecar o una biblioteca embebida), y las decisiones se toman en el mismo host a partir del paquete más reciente. El PEP se mantiene simple; el PDP se mantiene cerca.

## Notas de implementación

- **Haz imposible esquivarlo.** Pon el PEP donde todo el tráfico deba pasar: un middleware a nivel del framework aplicado por defecto, una política de red que solo admita tráfico a través del sidecar, o seguridad a nivel de fila en la base de datos. Excluirse debería requerir una anotación visible y revisada.
- **Falla en modo cerrado, y separa los códigos de estado.** Devuelve `403` para la negación y `503` para «no se pudo decidir», para que la monitorización distinga un problema de políticas de una caída (ver [Valores predeterminados a prueba de fallos](../valores-predeterminados-a-prueba-de-fallos/)).
- **Trata las obligaciones desconocidas como negación.** Un PEP que ignora en silencio «censura el número de la Seguridad Social» es peor que no tener PEP.
- **Usa la caché con cuidado.** Guarda los permisos en caché unos segundos como máximo, las negaciones poco tiempo o nada, y nunca guardes decisiones que lleven obligaciones. Cuida las brechas de [tiempo de verificación a tiempo de uso](https://en.wikipedia.org/wiki/Time-of-check_to_time-of-use) entre la decisión y la acción.
- **Filtra las colecciones en la capa de datos.** Para los endpoints de listado, pídele al PDP un filtro (evaluación parcial) y aplícalo en la consulta, en lugar de verificar cada fila después de cargarla.
- **Registra las entradas y salidas de cada decisión** con un ID de correlación, y censura los atributos sensibles. Estos logs son tu [Pista de auditoría](../pista-de-auditoría/) de autorización.
- **Prueba las políticas por separado de la aplicación.** Haz pruebas unitarias de las políticas con solicitudes de decisión (ver [Políticas como código](../políticas-como-código/)), y pruebas de integración de cada PEP para demostrar que niega cuando el PDP está caído o devuelve basura.

## Usos conocidos

- Open Policy Agent se despliega comúnmente como PDP local con PEP en Envoy (mediante su filtro de autorización externa), en el control de admisión de Kubernetes (Gatekeeper) y en middleware de aplicaciones.
- El filtro `ext_authz` de Envoy y las políticas de autorización de Istio funcionan como PEP de sidecar y de gateway.
- Productos de XACML 3.0 como AuthzForce y WSO2 Identity Server implementan los papeles de PEP, PDP, PIP y PAP del estándar de OASIS.
- Amazon Verified Permissions ofrece un PDP de Cedar gestionado al que las aplicaciones llaman desde sus propios PEP.
- La seguridad a nivel de fila de PostgreSQL aplica políticas en la capa de datos, debajo de cada camino de la aplicación.

## Patrones relacionados

- [Mediación completa](../mediación-completa/): el principio que el PEP existe para implementar.
- [Control de acceso basado en atributos](../control-de-acceso-basado-en-atributos/) y [Control de acceso basado en roles](../control-de-acceso-basado-en-roles/): modelos que evalúa el PDP; al PEP le da igual cuál sea.
- [Políticas como código](../políticas-como-código/): cómo se escriben, prueban y entregan las políticas detrás del PDP.
- [Guardián](../guardián/): un host endurecido que valida las solicitudes antes de que lleguen a los servicios de confianza; a menudo aloja un PEP de grano grueso.
- [Pasarela de API](../pasarela-de-api/): un hogar común para los PEP de borde que verifican tokens y alcances.
- [Sidecar](../sidecar/): ejecuta un PEP (y a menudo un PDP local) junto a cada instancia de servicio.
- [Interceptor](../interceptor/): el mecanismo dentro del proceso que se usa para colocar un PEP alrededor de los gestores.
- [Autorización delegada](../autorización-delegada/): el PEP en un servidor de recursos valida los tokens y alcances emitidos por delegación.

## Referencias y lecturas adicionales

- R. Yavatkar, D. Pendarakis y R. Guerin, «A Framework for Policy-based Admission Control», RFC 2753, IETF, 2000. <https://www.rfc-editor.org/rfc/rfc2753>
- OASIS, «eXtensible Access Control Markup Language (XACML) Version 3.0», OASIS Standard, 2013. <https://docs.oasis-open.org/xacml/3.0/xacml-3.0-core-spec-os-en.html>
- Vincent C. Hu y otros, «Guide to Attribute Based Access Control (ABAC) Definition and Considerations», NIST Special Publication 800-162, 2014, actualizado en 2019. <https://csrc.nist.gov/pubs/sp/800/162/upd2/final>
- Scott Rose, Oliver Borchert, Stu Mitchell y Sean Connelly, «Zero Trust Architecture», NIST Special Publication 800-207, 2020. <https://doi.org/10.6028/NIST.SP.800-207>
- Jerome H. Saltzer y Michael D. Schroeder, «The Protection of Information in Computer Systems», *Proceedings of the IEEE*, vol. 63, núm. 9, 1975. <https://www.cs.virginia.edu/~evans/cs551/saltzer/>
- Documentación de Open Policy Agent. <https://www.openpolicyagent.org/docs/latest/>
- Documentación de Envoy, filtro HTTP «External Authorization». <https://www.envoyproxy.io/docs/envoy/latest/configuration/http/http_filters/ext_authz_filter>
- OWASP, «A01:2021 Broken Access Control», OWASP Top 10. <https://owasp.org/Top10/A01_2021-Broken_Access_Control/>
- Wikipedia, «XACML». <https://en.wikipedia.org/wiki/XACML>
