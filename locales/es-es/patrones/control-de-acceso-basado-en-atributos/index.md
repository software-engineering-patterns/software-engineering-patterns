---
title: Control de acceso basado en atributos
slug: control-de-acceso-basado-en-atributos
category: security
kind: pattern
summary: Decide cada solicitud de acceso evaluando políticas sobre los atributos del sujeto, el recurso, la acción y el entorno.
aliases:
  - ABAC
  - Control de acceso basado en políticas
  - Attribute-Based Access Control
  - Policy-based access control
tags:
  - authorization
  - access-control
  - policy
  - compliance
related:
  - control-de-acceso-basado-en-roles
  - control-de-acceso-basado-en-relaciones
  - punto-de-aplicación-de-políticas
  - políticas-como-código
  - especificación
  - arquitectura-de-confianza-cero
  - valores-predeterminados-a-prueba-de-fallos
---
# Control de acceso basado en atributos

## Resumen

El control de acceso basado en atributos (ABAC, por sus siglas en inglés) concede o niega una solicitud evaluando reglas sobre atributos: propiedades del sujeto (departamento, nivel de autorización, tipo de contratación), del recurso (dueño, clasificación, región, monto), de la acción (leer, aprobar, exportar) y del entorno (hora, red, postura del dispositivo). En lugar de preguntar «¿tiene esta persona el rol correcto?», ABAC pregunta «¿los hechos sobre esta solicitud cumplen la política?». La Publicación Especial 800-162 del NIST es la referencia estándar.

## También conocido como

ABAC, control de acceso basado en políticas (PBAC, policy-based access control). Algunos proveedores usan «autorización de grano fino» de manera laxa tanto para ABAC como para los modelos basados en relaciones.

## Intención

Expresar las reglas de acceso en términos de las propiedades que realmente hacen aceptable una solicitud, para que las nuevas personas usuarias, recursos y situaciones queden cubiertos por la política existente sin que nadie cree un rol nuevo ni edite una lista de acceso.

## Problema

El sistema de expedientes clínicos de un hospital usa [Control de acceso basado en roles](../control-de-acceso-basado-en-roles/): los médicos pueden leer los expedientes de pacientes, el personal de enfermería puede leerlos y anotarlos, y el personal de facturación puede leer los códigos de facturación. Luego llegan los requisitos reales.

Una médica puede leer el expediente de un paciente solo mientras ese paciente está internado en su departamento, o en una emergencia, en cuyo caso el acceso debe marcarse para revisión. Los expedientes marcados como psiquiátricos o de consumo de sustancias requieren un atributo de consentimiento adicional. El personal contratista puede acceder a los expedientes solo desde dispositivos administrados por el hospital. Quienes investigan pueden leer expedientes solo de pacientes inscritos en su estudio aprobado, y solo los campos sin datos identificables.

El equipo intenta resolverlo con roles: `cardiology-doctor`, `cardiology-doctor-emergency`, `contractor-nurse-onsite`. El número de roles pasa de 300 y todavía no puede expresar «la sala actual del paciente», porque eso cambia cada hora y es una propiedad del expediente, no de la persona usuaria. Cada regla nueva significa roles nuevos, asignaciones nuevas y una revisión que nadie puede completar. Esto es la explosión de roles, y es señal de que la decisión depende de atributos que RBAC no puede ver.

## Contexto y fuerzas

- **Las reglas dependen del recurso y del momento,** no solo de quién es la persona: la sensibilidad de un expediente, el monto de una factura, la hora del día, la red de la que vino la solicitud.
- **Los atributos ya existen** en los sistemas de recursos humanos, el proveedor de identidad, los metadatos de los recursos y la administración de dispositivos. Copiarlos en roles los duplica y deja que se vuelvan obsoletos.
- **Las políticas cambian** con la regulación, y los equipos de cumplimiento quieren leerlas y revisarlas como reglas y no como matrices de roles.
- **Las decisiones deben poder explicarse.** «Negado porque la clasificación del expediente es restringida y el dispositivo no está administrado» debe poder producirse para auditores y personal de soporte.
- **Calidad de los atributos.** Una decisión es tan confiable como su atributo menos confiable. ¿Quién afirma el departamento de una persona, y qué tan reciente es ese dato?
- **Rendimiento.** Obtener atributos de varias fuentes en cada solicitud cuesta latencia.
- **Revisabilidad.** Las reglas libres pueden interactuar de formas sorprendentes; puede ser difícil responder a la inversa «¿quién puede leer este expediente?».

## Solución

Describe el acceso como **políticas**: reglas que combinan condiciones sobre atributos con un efecto (permitir o negar). Para cada solicitud, reúne los atributos de las cuatro categorías, evalúa cada política aplicable y combina los resultados con un **algoritmo de combinación** declarado, como «la negación prevalece» (gana cualquier negación aplicable) o «el permiso prevalece». Si no aplica nada, el valor predeterminado es negar.

NIST SP 800-162 y el estándar [XACML](https://en.wikipedia.org/wiki/XACML) describen a los participantes como una arquitectura que la entrada [Punto de aplicación de políticas](../punto-de-aplicación-de-políticas/) trata a fondo:

- **Atributos del sujeto**: identidad, departamento, nivel de autorización, tipo de contratación, roles asignados (los roles se vuelven un atributo entre muchos).
- **Atributos del recurso**: dueño, clasificación, inquilino, región, estado, monto.
- **Atributos de la acción**: la operación solicitada, como `read`, `annotate`, `export`.
- **Atributos del entorno**: hora, zona de red, cumplimiento del dispositivo, nivel de amenaza, modo de emergencia.
- **Política**: un conjunto de reglas con objetivos (a qué solicitudes aplican), condiciones y efectos.
- **Punto de decisión de políticas (PDP)**: evalúa las políticas contra los atributos y devuelve una decisión, a menudo con obligaciones como «registra este acceso para revisión».
- **Punto de información de políticas (PIP)**: obtiene los atributos que la solicitud no trajo.
- **Punto de aplicación de políticas (PEP)**: intercepta la solicitud, le pregunta al PDP y hace cumplir la respuesta.
- **Punto de administración de políticas (PAP)**: donde se escriben, versionan y despliegan las políticas.

## Estructura

```mermaid
flowchart LR
    Req[Request: subject, action, resource] --> PEP[Policy enforcement point]
    PEP -->|decision request| PDP[Policy decision point]
    PDP --> PIP[Policy information points]
    PIP --> HR[(HR / identity provider)]
    PIP --> Meta[(Resource metadata)]
    PIP --> Env[(Device and network context)]
    PAP[Policy administration point] -->|versioned policies| PDP
    PDP -->|permit or deny plus obligations| PEP
    PEP -->|allowed| Res[Protected resource]
```

El punto de aplicación le manda al PDP los atributos que tenga. El PDP resuelve el resto a través de los puntos de información, evalúa cada política cuyo objetivo coincide, combina los efectos y devuelve una decisión con sus obligaciones. Las políticas llegan desde el punto de administración como artefactos versionados, independientes de los despliegues de las aplicaciones. En sistemas pequeños todos estos papeles viven en una sola llamada a una biblioteca; en los grandes son servicios separados.

## Ejemplo

Este esbozo en TypeScript implementa un motor ABAC pequeño con atributos tipados, objetivos de política, combinación de «la negación prevalece», obligaciones y explicaciones, aplicado a las reglas del hospital de arriba.

```typescript
interface Subject {
  id: string;
  roles: readonly string[];
  department: string;
  employment: "staff" | "contractor";
  studyIds: readonly string[];
}

interface PatientRecord {
  patientId: string;
  admittedDepartment: string | null;
  sensitivity: "normal" | "restricted";
  restrictedConsentOnFile: boolean;
  studyIds: readonly string[];
}

interface Environment {
  now: Date;
  deviceManaged: boolean;
  emergencyOverride: boolean;
}

type Action = "read" | "annotate" | "export";

interface AccessRequest {
  subject: Subject;
  action: Action;
  resource: PatientRecord;
  environment: Environment;
}

type Effect = "permit" | "deny";

interface Policy {
  id: string;
  description: string;
  effect: Effect;
  appliesTo: (r: AccessRequest) => boolean; // target
  condition: (r: AccessRequest) => boolean;
  obligations?: readonly string[];
}

interface Decision {
  effect: Effect;
  reasons: string[];
  obligations: string[];
}

export function decide(policies: readonly Policy[], request: AccessRequest): Decision {
  const permits: Policy[] = [];
  const denies: Policy[] = [];
  for (const policy of policies) {
    if (!policy.appliesTo(request) || !policy.condition(request)) continue;
    (policy.effect === "deny" ? denies : permits).push(policy);
  }
  if (denies.length > 0) {
    return { effect: "deny", reasons: denies.map((p) => p.id), obligations: [] };
  }
  if (permits.length > 0) {
    return {
      effect: "permit",
      reasons: permits.map((p) => p.id),
      obligations: [...new Set(permits.flatMap((p) => p.obligations ?? []))],
    };
  }
  return { effect: "deny", reasons: ["no-applicable-policy"], obligations: [] };
}

const isClinician = (r: AccessRequest) => r.subject.roles.some((x) => x === "doctor" || x === "nurse");

export const clinicalPolicies: readonly Policy[] = [
  {
    id: "treating-department",
    description: "Clinicians may read and annotate records of patients admitted to their department",
    effect: "permit",
    appliesTo: (r) => isClinician(r) && (r.action === "read" || r.action === "annotate"),
    condition: (r) => r.resource.admittedDepartment === r.subject.department,
  },
  {
    id: "break-glass",
    description: "In an emergency, doctors may read any record; access is flagged for review",
    effect: "permit",
    appliesTo: (r) => r.subject.roles.includes("doctor") && r.action === "read",
    condition: (r) => r.environment.emergencyOverride,
    obligations: ["flag-for-privacy-review", "notify-patient-privacy-office"],
  },
  {
    id: "research-study",
    description: "Researchers may export records of patients enrolled in their approved study",
    effect: "permit",
    appliesTo: (r) => r.subject.roles.includes("researcher") && r.action === "export",
    condition: (r) => r.resource.studyIds.some((s) => r.subject.studyIds.includes(s)),
    obligations: ["deidentify-output"],
  },
  {
    id: "restricted-needs-consent",
    description: "Restricted records require consent on file, unless in emergency",
    effect: "deny",
    appliesTo: (r) => r.resource.sensitivity === "restricted",
    condition: (r) => !r.resource.restrictedConsentOnFile && !r.environment.emergencyOverride,
  },
  {
    id: "contractors-managed-devices",
    description: "Contractors may only use managed devices",
    effect: "deny",
    appliesTo: (r) => r.subject.employment === "contractor",
    condition: (r) => !r.environment.deviceManaged,
  },
];
```

Uso en la API de expedientes. El manejador reúne atributos de la sesión autenticada, del almacén de expedientes y del header de postura del dispositivo que pone el gateway, y luego hace cumplir la decisión y sus obligaciones.

```typescript
declare function loadRecord(patientId: string): Promise<PatientRecord & { body: unknown }>;
declare function recordAuditEvent(event: Record<string, unknown>): Promise<void>;

const obligationHandlers: Record<string, (req: AccessRequest) => Promise<void>> = {
  "flag-for-privacy-review": (req) => recordAuditEvent({ type: "break-glass", subject: req.subject.id, patient: req.resource.patientId }),
  "notify-patient-privacy-office": async () => { /* enqueue a notification */ },
  "deidentify-output": async () => { /* handled by the export pipeline */ },
};

export async function readChart(subject: Subject, patientId: string, environment: Environment) {
  const record = await loadRecord(patientId);
  const request: AccessRequest = { subject, action: "read", resource: record, environment };
  const decision = decide(clinicalPolicies, request);

  await recordAuditEvent({ subject: subject.id, patientId, ...decision });
  if (decision.effect === "deny") {
    throw new Error(`Access denied (${decision.reasons.join(", ")})`);
  }
  for (const obligation of decision.obligations) {
    const handler = obligationHandlers[obligation];
    if (!handler) throw new Error(`Cannot fulfill obligation ${obligation}`); // fail closed
    await handler(request);
  }
  return record.body;
}

const drPatel: Subject = { id: "u-311", roles: ["doctor"], department: "cardiology", employment: "staff", studyIds: [] };
await readChart(drPatel, "p-7781", { now: new Date(), deviceManaged: true, emergencyOverride: false });
```

No hay roles por departamento. Cuando el paciente de la Dra. Patel se transfiere a oncología, el `admittedDepartment` del expediente cambia y su acceso termina en la siguiente solicitud, sin ninguna acción de un administrador. Las obligaciones importan tanto como el permiso: si el punto de aplicación no puede cumplir «marcar para revisión», debe negar.

## Cuándo usarlo

- El acceso depende de propiedades del recurso o del contexto (clasificación, monto, región, hora, dispositivo) que cambian de forma independiente de las asignaciones de las personas usuarias.
- Estás peleando contra la explosión de roles: los roles empezaron a codificar departamentos, regiones o límites.
- La regulación exige reglas expresadas en términos de negocio que el personal de cumplimiento pueda revisar, como la residencia de datos o la necesidad de saber.
- Varias aplicaciones deben aplicar las mismas reglas de forma consistente, así que quieres una sola definición de políticas y un solo servicio de decisión.
- Una [Arquitectura de confianza cero](../arquitectura-de-confianza-cero/) exige que cada solicitud se juzgue por identidad, dispositivo y contexto en lugar de por ubicación en la red.

## Cuándo no usarlo

- El acceso realmente sigue unas pocas funciones de trabajo estables. El [Control de acceso basado en roles](../control-de-acceso-basado-en-roles/) es más simple de administrar y auditar.
- El acceso sigue lo que se comparte y lo que contiene a qué entre objetos (carpetas, equipos, documentos compartidos con un colega). Codificar un grafo como atributos es incómodo; usa el [Control de acceso basado en relaciones](../control-de-acceso-basado-en-relaciones/).
- Necesitas listar de forma eficiente todo lo que una persona puede acceder. Las condiciones arbitrarias sobre atributos son difíciles de invertir en consultas.
- Los atributos de los que dependerías son poco confiables, no tienen dueño o están desactualizados. Los atributos malos producen decisiones equivocadas con toda confianza.
- Un equipo pequeño sin especialistas en políticas. Las políticas libres acumulan conflictos sutiles que nadie nota hasta que hay un incidente.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Expresa reglas contextuales directamente, sin explosión de roles | Es más difícil responder «¿quién puede acceder a X?» o «¿a qué puede acceder Y?» |
| Las nuevas personas usuarias y recursos quedan cubiertos por las políticas existentes | Las decisiones dependen de la calidad y actualidad de muchas fuentes de atributos |
| Las políticas son reglas de negocio revisables, separadas del código | Las interacciones entre políticas y los algoritmos de combinación pueden sorprender a quienes las escriben |
| Soporta condiciones del entorno como la postura del dispositivo y la hora | Las consultas de atributos agregan latencia y modos de falla a cada solicitud |
| Los roles se pueden seguir usando como atributos | Requiere pruebas, versionado y herramientas de políticas para ser seguro |

La tensión central está entre la expresividad y la analizabilidad. Entre más libremente pueda una política combinar atributos, menos roles y excepciones necesitas, y más difícil se vuelve responder las preguntas inversas que hacen auditores y personas usuarias: ¿quién puede ver este expediente, y por qué? Mantén las políticas pocas y estructuradas, prefiere un lenguaje de políticas cuya semántica se pueda analizar (Cedar se diseñó para esto), y mantén un conjunto de pruebas con solicitudes concretas y sus decisiones esperadas.

## Notas de implementación

- **Niega por defecto.** Cuando no aplica ninguna política, o no se puede resolver un atributo, niega (ver [Valores predeterminados a prueba de fallos](../valores-predeterminados-a-prueba-de-fallos/)).
- **Elige un algoritmo de combinación a propósito** y documéntalo. «La negación prevalece» es la elección segura habitual.
- **Conoce a tus autoridades de atributos.** Los atributos del sujeto deben venir del proveedor de identidad o del sistema de recursos humanos, firmados u obtenidos por canales de confianza, nunca de parámetros de la solicitud que controla el cliente.
- **Trata las políticas como código**: versiónalas, revísalas, pruébalas con tablas de solicitudes y resultados esperados, y despliégalas por separado de las aplicaciones (ver [Políticas como código](../políticas-como-código/)).
- **Filtra las listas en la consulta.** Para «muéstrame todos los expedientes que puedo leer», traduce la política a un filtro de base de datos (evaluación parcial) en lugar de cargar todos los expedientes y verificar cada uno.
- **Devuelve razones.** Una explicación por decisión es esencial para depurar, auditar y dar soporte.
- **Guarda en caché los atributos, no las decisiones, por defecto.** Las decisiones en caché sobreviven a los cambios de atributos que debieron haberlas revocado.

## Usos conocidos

- AWS Identity and Access Management soporta ABAC mediante etiquetas en principales y recursos, que se comparan en las condiciones de las políticas.
- Open Policy Agent, un proyecto de la Cloud Native Computing Foundation, evalúa políticas escritas en Rego sobre atributos de entrada en JSON.
- Cedar, un lenguaje de políticas de código abierto de AWS que usa Amazon Verified Permissions, soporta condiciones de roles y de atributos con herramientas de análisis formal.
- XACML 3.0, el estándar de OASIS, define un lenguaje de políticas en XML y la arquitectura de PEP, PDP, PIP y PAP que usan muchos productos empresariales.
- El Acceso condicional de Microsoft Entra ID evalúa atributos de la persona usuaria, el dispositivo, la ubicación y el riesgo antes de emitir tokens.

## Patrones relacionados

- [Control de acceso basado en roles](../control-de-acceso-basado-en-roles/): el modelo más simple que ABAC generaliza; un rol es un atributo del sujeto.
- [Control de acceso basado en relaciones](../control-de-acceso-basado-en-relaciones/): decide según relaciones en un grafo en lugar de predicados sobre atributos.
- [Punto de aplicación de políticas](../punto-de-aplicación-de-políticas/): el punto de intercepción que envía las solicitudes al punto de decisión y hace cumplir su respuesta.
- [Políticas como código](../políticas-como-código/): la práctica de administrar las políticas ABAC en control de versiones y con pruebas.
- [Especificación](../especificación/): un patrón a nivel de dominio para predicados componibles; las reglas ABAC a menudo parecen especificaciones sobre una solicitud.
- [Arquitectura de confianza cero](../arquitectura-de-confianza-cero/): depende de decisiones por solicitud basadas en atributos.
- [Valores predeterminados a prueba de fallos](../valores-predeterminados-a-prueba-de-fallos/): la regla de que los atributos faltantes y las políticas que no aplican niegan.

## Referencias y lecturas adicionales

- Vincent C. Hu, David Ferraiolo, Rick Kuhn, Adam Schnitzer, Kenneth Sandlin, Robert Miller y Karen Scarfone, «Guide to Attribute Based Access Control (ABAC) Definition and Considerations», NIST Special Publication 800-162, 2014, actualizado en 2019. <https://csrc.nist.gov/pubs/sp/800/162/upd2/final>
- OASIS, «eXtensible Access Control Markup Language (XACML) Version 3.0», OASIS Standard, 2013. <https://docs.oasis-open.org/xacml/3.0/xacml-3.0-core-spec-os-en.html>
- Scott Rose, Oliver Borchert, Stu Mitchell y Sean Connelly, «Zero Trust Architecture», NIST Special Publication 800-207, 2020. <https://doi.org/10.6028/NIST.SP.800-207>
- AWS, AWS Identity and Access Management User Guide, sección sobre el control de acceso basado en atributos. <https://docs.aws.amazon.com/IAM/latest/UserGuide/introduction_attribute-based-access-control.html>
- Documentación de Open Policy Agent. <https://www.openpolicyagent.org/docs/latest/>
- Lenguaje de políticas Cedar. <https://www.cedarpolicy.com/>
- OWASP, «Authorization Cheat Sheet», OWASP Cheat Sheet Series. <https://cheatsheetseries.owasp.org/cheatsheets/Authorization_Cheat_Sheet.html>
- Wikipedia, «Attribute-based access control». <https://en.wikipedia.org/wiki/Attribute-based_access_control>
