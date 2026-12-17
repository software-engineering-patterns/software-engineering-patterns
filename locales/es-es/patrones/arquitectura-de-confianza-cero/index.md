---
title: Arquitectura de confianza cero
slug: arquitectura-de-confianza-cero
category: security
kind: pattern
summary: No concedas confianza implícita por la ubicación en la red; autentica y autoriza cada solicitud según su persona usuaria, su carga de trabajo y su dispositivo, con contexto actualizado y una política central.
aliases:
  - Confianza cero
  - Modelo de seguridad de confianza cero
  - Seguridad sin perímetro
  - Zero Trust Architecture
  - Zero trust
  - Zero trust security model
  - Perimeterless security
tags:
  - access-control
  - identity
  - network-security
  - distributed-systems
related:
  - punto-de-aplicación-de-políticas
  - tls-mutuo
  - token-de-acceso
  - control-de-acceso-basado-en-atributos
  - mediación-completa
  - defensa-en-profundidad
  - autenticación-multifactor
  - principio-de-mínimo-privilegio
---
# Arquitectura de confianza cero

## Resumen

La arquitectura de confianza cero (ZTA, por sus siglas en inglés) abandona la suposición de que todo lo que está dentro de la red corporativa es de confianza. Cada solicitud, venga de un portátil en la oficina o de un servicio en el mismo clúster, se autentica y autoriza por sus propios méritos: quién es la persona usuaria, qué carga de trabajo está llamando, en qué estado está el dispositivo y qué recurso quiere. Las decisiones salen de una política central y se hacen cumplir lo más cerca posible del recurso.

## También conocido como

Confianza cero (zero trust), el [modelo de seguridad de confianza cero](https://en.wikipedia.org/wiki/Zero_trust_security_model), seguridad sin perímetro (perimeterless security). La implementación interna de Google se llama BeyondCorp. Los productos que aplican la idea al acceso remoto suelen venderse como acceso a la red de confianza cero (ZTNA).

## Intención

Eliminar la ubicación en la red como fuente de confianza, para que un atacante que entra a la red no obtenga nada que no pudiera obtener desde fuera, y para que el acceso a cada recurso dependa de una identidad verificada y del contexto actual.

## Problema

Una empresa de logística opera sus herramientas internas de la manera tradicional. Las personas empleadas se conectan a través de una [red privada virtual](https://en.wikipedia.org/wiki/Virtual_private_network) (VPN), y una vez conectadas pueden llegar al cuadro de mando del almacén, al sistema de recursos humanos y al servicio de nómina, que aceptan cualquier solicitud desde el rango de direcciones internas. Los servicios se llaman entre sí por HTTP simple porque «todo es interno».

Un atacante obtiene por phishing la contraseña de VPN de un supervisor del almacén. Desde ese punto de apoyo escanea la red interna, encuentra el servicio de nómina y descubre que confía en cualquier llamador de la subred interna. Cambia la cuenta bancaria en una docena de registros de personal. Nada en los logs parece raro: las solicitudes vinieron de dentro, así que eran de confianza por construcción.

Esto es [movimiento lateral](https://en.wikipedia.org/wiki/Lateral_movement_(cybersecurity)), y el modelo de perímetro lo facilita. El firewall era un caparazón duro alrededor de un interior blando. El informe de Forrester de 2010 de John Kindervag, que le dio nombre al modelo de confianza cero, argumentaba justo esto: la red detrás del firewall debe tratarse como hostil, no como una zona segura. El problema empeoró conforme el trabajo se fue a servicios en la nube, dispositivos personales y redes domésticas, donde «dentro» ya no significa nada.

## Contexto y fuerzas

- **El perímetro se disolvió.** Las personas trabajan desde casa, los servicios se ejecutan en varias nubes y los socios se conectan por APIs. No hay un único interior que defender.
- **Las credenciales se roban.** El phishing, el malware y los tokens filtrados son rutina. Un modelo que confía en cualquiera que entró una vez fracasa gravemente cuando se filtra una credencial.
- **El contexto cambia.** Un dispositivo que tenía los parches al día ayer puede estar comprometido hoy. Una sesión legítima a las 9:00 puede ser secuestrada al mediodía.
- **Cada verificación cuesta latencia e ingeniería.** Autenticar y autorizar cada solicitud, y reunir señales del dispositivo y de la carga de trabajo, añade trabajo a cada ruta de llamada.
- **Los sistemas heredados no siempre pueden participar.** Las aplicaciones antiguas quizá no hablen protocolos de autenticación modernos y necesiten un proxy delante.
- **La política debe ser consistente.** Cientos de servicios, cada uno con su propia lógica de acceso, van a divergir. Una política central con aplicación local mantiene las reglas coherentes.

## Solución

La Publicación Especial 800-207 del NIST describe la confianza cero como un conjunto de principios y una arquitectura lógica. En términos simples, los principios son: trata cada fuente de datos y cada servicio como un recurso; protege toda la comunicación sin importar la ubicación en la red; concede el acceso por sesión; decide el acceso con una política dinámica que incluya la identidad del cliente, la aplicación y el estado observable; monitoriza la integridad y la postura de seguridad de todos los activos; aplica la autenticación y la autorización de forma estricta y dinámica antes del acceso; y recopila tanta información como sea posible para mejorar la postura de seguridad con el tiempo.

Los componentes lógicos de SP 800-207 son:

- **Motor de políticas (PE)**: decide si concede el acceso a un recurso, usando la política más entradas como la identidad, la postura del dispositivo, la inteligencia de amenazas y los logs de actividad.
- **Administrador de políticas (PA)**: ejecuta la decisión del motor estableciendo o cerrando la sesión, por ejemplo emitiendo una credencial de corta duración. Juntos, el PE y el PA forman el punto de decisión de políticas.
- **[Punto de aplicación de políticas](../punto-de-aplicación-de-políticas/) (PEP)**: está en la ruta de la solicitud, delante del recurso, y permite o bloquea el tráfico según la decisión.
- **Sujeto, carga de trabajo y dispositivo**: la persona usuaria, el software que llama y la máquina en la que se ejecuta. Cada uno tiene una identidad verificada.
- **Fuentes de señales**: proveedor de identidad, gestión de dispositivos, autoridad certificadora, fuentes de amenazas y logs.

Los bloques prácticos son una autenticación fuerte de las personas usuarias (normalmente con [Autenticación multifactor](../autenticación-multifactor/)), la identidad de las cargas de trabajo mediante [TLS mutuo](../tls-mutuo/) con certificados de corta duración, [Tokens de acceso](../token-de-acceso/) firmados que llevan las afirmaciones de la persona usuaria entre servicios, verificaciones de la postura del dispositivo y políticas basadas en atributos que se evalúan en cada solicitud. La confianza cero aplica la [Mediación completa](../mediación-completa/) a escala de red.

La confianza cero no es lo mismo que la [Defensa en profundidad](../defensa-en-profundidad/). La defensa en profundidad apila capas de controles; un firewall de perímetro más confianza interna es un diseño de defensa en profundidad que no es de confianza cero. La confianza cero elimina específicamente la confianza implícita en la ubicación en la red, y encaja bien dentro de una defensa por capas. La segmentación y la microsegmentación de la red siguen ayudando en un diseño de confianza cero, como forma de limitar el radio de impacto, pero ya no son la base para conceder el acceso.

## Estructura

```mermaid
flowchart LR
    U[User on device] -->|request + token| PEP[Policy enforcement point]
    S[Calling workload] -->|mTLS identity| PEP
    PEP -->|access request| PE[Policy engine]
    IdP[Identity provider] --> PE
    MDM[Device management] --> PE
    TI[Threat signals] --> PE
    PE -->|decision| PA[Policy administrator]
    PA -->|allow or deny| PEP
    PEP -->|allowed requests only| R[(Resource)]
    PEP --> L[Decision log]
```

Cada solicitud llega al recurso solo a través de un punto de aplicación. El punto de aplicación reúne lo que sabe (token de la persona usuaria, certificado de la carga de trabajo, atestación del dispositivo, acción solicitada) y le pregunta al motor de políticas. El motor combina eso con señales del proveedor de identidad, la gestión de dispositivos y las fuentes de amenazas, y devuelve una decisión. El punto de aplicación la aplica y la registra. Nada sobre la dirección de origen de la solicitud aparece en ninguna parte de la decisión.

## Ejemplo

Este punto de aplicación protege el servicio de nómina. La identidad de la carga de trabajo viene del certificado del cliente que ya verificó el handshake de TLS mutuo, la identidad de la persona usuaria de un token firmado, y la postura del dispositivo del servicio de gestión de dispositivos. Un motor de políticas pequeño evalúa las reglas y niega por defecto.

```typescript
import { X509Certificate } from "node:crypto";

export interface Subject {
  userId: string;
  groups: readonly string[];
  authTime: Date;
  authMethods: readonly string[]; // the "amr" claim, for example ["pwd", "mfa"]
}

export interface DevicePosture {
  deviceId: string;
  managed: boolean;
  diskEncrypted: boolean;
  daysSincePatch: number;
}

export type Action = "read" | "write";

export interface AccessRequest {
  subject: Subject;
  workloadId: string; // SPIFFE ID of the calling service
  device: DevicePosture | null;
  resource: string;
  action: Action;
  at: Date;
}

export type Decision =
  | { allow: true; rule: string; obligations: readonly string[] }
  | { allow: false; rule: string; reason: string };

export interface PolicyRule {
  name: string;
  appliesTo(request: AccessRequest): boolean;
  evaluate(request: AccessRequest): Decision;
}

export class PolicyEngine {
  constructor(private readonly rules: readonly PolicyRule[]) {}

  decide(request: AccessRequest): Decision {
    const rule = this.rules.find((r) => r.appliesTo(request));
    return rule ? rule.evaluate(request) : { allow: false, rule: "default", reason: "no rule grants this access" };
  }
}

const isHealthy = (d: DevicePosture | null): d is DevicePosture =>
  d !== null && d.managed && d.diskEncrypted && d.daysSincePatch <= 14;

const recentMfa = (s: Subject, at: Date, maxMinutes: number): boolean =>
  s.authMethods.includes("mfa") && at.getTime() - s.authTime.getTime() <= maxMinutes * 60_000;

const PAYROLL_WEB = "spiffe://corp.example/ns/hr/sa/payroll-web";

export const payrollPolicy = new PolicyEngine([
  {
    name: "payroll-write",
    appliesTo: (r) => r.resource.startsWith("payroll/") && r.action === "write",
    evaluate: (r) => {
      if (r.workloadId !== PAYROLL_WEB) return { allow: false, rule: "payroll-write", reason: "untrusted calling workload" };
      if (!r.subject.groups.includes("payroll-admins")) return { allow: false, rule: "payroll-write", reason: "not a payroll admin" };
      if (!isHealthy(r.device)) return { allow: false, rule: "payroll-write", reason: "device not compliant" };
      if (!recentMfa(r.subject, r.at, 15)) return { allow: false, rule: "payroll-write", reason: "step-up MFA required" };
      return { allow: true, rule: "payroll-write", obligations: ["notify-employee"] };
    },
  },
  {
    name: "payroll-read",
    appliesTo: (r) => r.resource.startsWith("payroll/") && r.action === "read",
    evaluate: (r) => {
      const staff = r.subject.groups.some((g) => g === "hr-staff" || g === "payroll-admins");
      if (!staff || r.workloadId !== PAYROLL_WEB) return { allow: false, rule: "payroll-read", reason: "not HR staff via payroll-web" };
      // Unmanaged devices may read, but the response is watermarked and downloads are disabled.
      return { allow: true, rule: "payroll-read", obligations: isHealthy(r.device) ? [] : ["watermark", "no-download"] };
    },
  },
]);

export function workloadIdFrom(peerCertificatePem: string): string {
  // The TLS layer has already verified the chain; here we only read the identity.
  const san = new X509Certificate(peerCertificatePem).subjectAltName ?? "";
  const uri = san.split(", ").find((entry) => entry.startsWith("URI:spiffe://"));
  if (!uri) throw new Error("peer certificate has no SPIFFE ID");
  return uri.slice("URI:".length);
}
```

Este es el punto de aplicación que envuelve cada gestor. Nunca mira la dirección IP de origen.

```typescript
export interface IncomingRequest {
  method: string;
  path: string;
  peerCertificatePem: string | undefined;
  headers: Readonly<Record<string, string | undefined>>;
}

export interface Reply {
  status: number;
  body: string;
}

interface TokenVerifier {
  verify(bearerToken: string): Promise<Subject>; // checks signature, issuer, audience, expiry
}

interface DeviceRegistry {
  postureFor(attestation: string): Promise<DevicePosture | null>;
}

interface DecisionLog {
  write(entry: { request: AccessRequest; decision: Decision }): void;
}

type Handler = (request: IncomingRequest, subject: Subject, obligations: readonly string[]) => Promise<Reply>;

export function enforce(
  deps: { tokens: TokenVerifier; devices: DeviceRegistry; policy: PolicyEngine; log: DecisionLog },
  handler: Handler,
): (request: IncomingRequest) => Promise<Reply> {
  return async (request) => {
    const bearer = request.headers["authorization"]?.replace(/^Bearer /, "");
    if (!bearer || !request.peerCertificatePem) return { status: 401, body: "authentication required" };

    let access: AccessRequest;
    try {
      const attestation = request.headers["x-device-attestation"];
      access = {
        subject: await deps.tokens.verify(bearer),
        workloadId: workloadIdFrom(request.peerCertificatePem),
        device: attestation ? await deps.devices.postureFor(attestation) : null,
        resource: request.path.replace(/^\/+/, ""),
        action: request.method === "GET" ? "read" : "write",
        at: new Date(),
      };
    } catch {
      return { status: 401, body: "invalid credentials" };
    }

    const decision = deps.policy.decide(access);
    deps.log.write({ request: access, decision });
    if (!decision.allow) return { status: 403, body: decision.reason };
    return handler(request, access.subject, decision.obligations);
  };
}

declare const tokens: TokenVerifier;
declare const devices: DeviceRegistry;
declare const decisionLog: DecisionLog;
declare function updateBankAccount(path: string, actor: string): Promise<void>;

export const updatePayroll = enforce({ tokens, devices, policy: payrollPolicy, log: decisionLog }, async (request, subject) => {
  await updateBankAccount(request.path, subject.userId);
  return { status: 204, body: "" };
});
```

En la historia del phishing, la contraseña de VPN robada ahora le da al atacante muy poco. No tiene un token con el grupo `payroll-admins`, ni un dispositivo gestionado, ni un segundo factor reciente, ni un certificado para la carga de trabajo `payroll-web`. Incluso una cuenta de supervisor comprometida por completo solo puede hacer lo que ese supervisor podía hacer, desde un dispositivo sano, y cada intento queda en el log de decisiones.

En producción, el motor de políticas suele ser un servicio separado o una biblioteca de políticas como Open Policy Agent, evaluada en un sidecar; el motor dentro del proceso de arriba mantiene legible el ejemplo. Los certificados vienen de un sistema de identidad de cargas de trabajo como SPIFFE y rotan cada pocas horas.

## Cuándo usarlo

- Plantillas de personal remotas o híbridas que usan aplicaciones alojadas en la nube.
- Plataformas de microservicios donde muchos servicios se llaman entre sí y un servicio comprometido no debe llegar a todo.
- Entornos con datos sensibles (nómina, expedientes médicos, pagos) donde el movimiento lateral sería catastrófico.
- Organizaciones con requisitos regulatorios o contractuales de confianza cero, como las agencias federales de Estados Unidos bajo el memorándum M-22-09 de la OMB.
- Reemplazar una VPN que concede un acceso amplio a la red con acceso por aplicación.

## Cuándo no usarlo

- Como un producto que puedes comprar de una sola vez. La confianza cero es una arquitectura y un programa; un gateway de un proveedor delante de una red plana sin cambios es un perímetro con otro nombre.
- Para un sistema pequeño de una sola aplicación donde un único punto de entrada autenticado y autorizado ya media todo acceso. Quizá ya tengas la mayor parte del beneficio.
- Para sistemas de control aislados sin ruta de red hacia el exterior, donde el aislamiento físico es el control más fuerte y la infraestructura de identidad por solicitud añade riesgo.
- Cuando no tienes un proveedor de identidad fiable ni un inventario de activos. Arregla eso primero; una política de confianza cero construida sobre una identidad poco fiable es adivinar.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Un acceso a la red robado ya no implica acceso a los recursos | Requiere una identidad madura para personas usuarias, cargas de trabajo y dispositivos |
| Limita el movimiento lateral y el radio de impacto | Añade latencia y dependencias a cada ruta de solicitud |
| Funciona igual en la oficina, en casa y en la nube | El motor de políticas y el proveedor de identidad pasan a ser dependencias críticas |
| Política central y auditable con un log de cada decisión | Las aplicaciones heredadas necesitan proxies o reescrituras |
| Decisiones con conciencia del contexto (salud del dispositivo, vigencia del MFA) | Migración grande, de varios años, con cambio organizacional |

La tensión central está entre la garantía y la dependencia. Verificar todo en cada solicitud elimina la confianza implícita, y también hace que tu proveedor de identidad, tu autoridad certificadora y tu motor de políticas formen parte de la ruta crítica de cada solicitud. Si fallan, todo falla cerrado. Resuélvela tratando esos componentes como infraestructura de nivel cero con su propia redundancia, guardando en caché decisiones y credenciales de corta duración cerca de los puntos de aplicación, y migrando de forma incremental, empezando por los recursos más valiosos.

## Notas de implementación

- **Empieza por la identidad y el inventario.** No puedes escribir políticas sobre personas usuarias, dispositivos y servicios que no puedes identificar.
- **Usa credenciales de corta duración.** Los certificados y tokens que expiran en minutos u horas limitan el valor de un robo y hacen menos crítica la revocación.
- **Falla en modo cerrado, pero planifícalo.** Cuando el motor de políticas no esté disponible, niega. Después asegúrate de que casi nunca deje de estar disponible.
- **Mantén la política fuera del código de la aplicación.** Exprésala con reglas de [Control de acceso basado en atributos](../control-de-acceso-basado-en-atributos/) o como política en código, versionada y probada como software.
- **Registra cada decisión.** Las solicitudes permitidas y negadas, con sus entradas, son tu mejor señal tanto para la respuesta a incidentes como para ajustar las políticas.
- **Aplica el mínimo privilegio por solicitud.** La confianza cero te da el contexto para conceder exactamente lo que necesita cada solicitud, que es el [Principio de mínimo privilegio](../principio-de-mínimo-privilegio/) aplicado de forma continua.
- **Usa un modelo de madurez.** El Zero Trust Maturity Model de CISA divide el camino en pilares (identidad, dispositivos, redes, aplicaciones y cargas de trabajo, datos) y etapas, lo que ayuda a ordenar el trabajo.

## Usos conocidos

- BeyondCorp de Google movió el acceso de su personal de una red privilegiada a verificaciones por solicitud de la persona usuaria y el dispositivo, como se describe en una serie de artículos que empezó en 2014.
- El memorándum M-22-09 (2022) de la OMB ordena a las agencias federales de Estados Unidos avanzar hacia arquitecturas de confianza cero, con el modelo de madurez de CISA como guía.
- El Acceso condicional de Microsoft Entra evalúa señales de persona usuaria, dispositivo, ubicación y riesgo en cada inicio de sesión a Microsoft y a las aplicaciones conectadas.
- SPIFFE y su implementación de referencia SPIRE emiten identidades de corta duración para cargas de trabajo que se usan en TLS mutuo entre servicios.
- Las mallas de servicios como Istio hacen cumplir el TLS mutuo y políticas de autorización por solicitud entre servicios.

## Patrones relacionados

- [Punto de aplicación de políticas](../punto-de-aplicación-de-políticas/): el componente en la ruta de la solicitud que aplica las decisiones de confianza cero.
- [TLS mutuo](../tls-mutuo/): autentica ambos extremos de cada conexión, la base habitual de la identidad de las cargas de trabajo.
- [Token de acceso](../token-de-acceso/): lleva la identidad verificada y las afirmaciones de la persona usuaria entre servicios.
- [Control de acceso basado en atributos](../control-de-acceso-basado-en-atributos/): el modelo de políticas que usa contexto como la postura del dispositivo y la hora.
- [Mediación completa](../mediación-completa/): el principio de 1975 de verificar cada acceso, que la confianza cero aplica a través de la red.
- [Defensa en profundidad](../defensa-en-profundidad/): controles por capas; la confianza cero elimina el interior de confianza que esas capas a menudo suponían.
- [Autenticación multifactor](../autenticación-multifactor/): una autenticación fuerte de las personas usuarias es un requisito previo.
- [Principio de mínimo privilegio](../principio-de-mínimo-privilegio/): las decisiones por solicitud hacen práctico conceder permisos estrechos.

## Referencias y lecturas adicionales

- Scott Rose, Oliver Borchert, Stu Mitchell y Sean Connelly, *Zero Trust Architecture*, NIST Special Publication 800-207, 2020. <https://csrc.nist.gov/pubs/sp/800/207/final>
- John Kindervag, «No More Chewy Centers: Introducing the Zero Trust Model of Information Security», Forrester Research, 2010.
- Rory Ward y Betsy Beyer, «BeyondCorp: A New Approach to Enterprise Security», *;login:*, vol. 39, núm. 6, 2014. <https://research.google/pubs/beyondcorp-a-new-approach-to-enterprise-security/>
- Evan Gilman y Doug Barth, *Zero Trust Networks: Building Secure Systems in Untrusted Networks*, O'Reilly, 2017.
- CISA, *Zero Trust Maturity Model*, versión 2.0, 2023. <https://www.cisa.gov/zero-trust-maturity-model>
- Office of Management and Budget, «Moving the U.S. Government Toward Zero Trust Cybersecurity Principles», memorándum M-22-09, 2022. <https://www.whitehouse.gov/wp-content/uploads/2022/01/M-22-09.pdf>
- UK National Cyber Security Centre, «Zero trust architecture design principles». <https://www.ncsc.gov.uk/collection/zero-trust-architecture>
- Microsoft, «Zero Trust as a security foundation», Microsoft Learn. <https://learn.microsoft.com/en-us/security/zero-trust/zero-trust-overview>
- Documentación del proyecto SPIFFE. <https://spiffe.io/>
- Wikipedia, «Zero trust security model». <https://en.wikipedia.org/wiki/Zero_trust_security_model>
