---
title: Políticas como código
slug: políticas-como-código
category: devops
kind: pattern
summary: Escribe las reglas organizacionales de seguridad, cumplimiento y operación como código versionado y probado que las herramientas evalúan automáticamente contra los cambios y los sistemas en ejecución.
aliases:
  - Cumplimiento como código
  - Barandillas como código
  - Policy as Code
  - Compliance as Code
  - Guardrails as Code
tags:
  - devops
  - security
  - compliance
  - governance
related:
  - infraestructura-como-código
  - gitops
  - punto-de-aplicación-de-políticas
  - control-de-acceso-basado-en-atributos
  - pipeline-de-despliegue
  - valores-predeterminados-a-prueba-de-fallos
  - defensa-en-profundidad
  - pista-de-auditoría
---
# Políticas como código

## Resumen

Las políticas como código expresan reglas como «los buckets de almacenamiento no deben ser públicos», «las bases de datos de producción necesitan protección contra borrado» o «los contenedores no deben ejecutarse como root» en forma de código legible por máquinas. Ese código vive bajo control de versiones, tiene pruebas y se evalúa automáticamente: en los pull requests, en los pipelines de despliegue, en la admisión a un clúster y contra los recursos en ejecución. Una violación bloquea o marca el cambio con una explicación precisa, en lugar de esperar a que una persona revisora lo note.

## También conocido como

Cumplimiento como código (Compliance as Code), barandillas como código (Guardrails as Code). Algunos proveedores llaman al componente que las hace cumplir un «motor de políticas» y a las reglas «políticas» o «restricciones».

## Intención

Convertir las reglas escritas en verificaciones ejecutables que se ejecutan de forma consistente en cada cambio, para que la gobernanza escale con el ritmo de cambio y las violaciones se detecten antes de llegar a producción.

## Problema

Una cadena minorista se muda a la nube y adopta la [Infraestructura como código](../infraestructura-como-código/). Treinta equipos de producto ahora entregan cambios de infraestructura cada día. El equipo de seguridad mantiene una wiki de cuarenta páginas con reglas: cifrar los datos en reposo, nunca abrir SSH a internet, etiquetar cada recurso con un centro de costes, usar solo las regiones aprobadas, retener los logs de auditoría durante un año.

Hacerlas cumplir ocurre en una revisión de arquitectura semanal y en una auditoría trimestral. La revisión es una cola; los equipos esperan días a que una persona ingeniera de seguridad lea sus planes. Quienes revisan están cansados y son inconsistentes: uno aprueba un bucket público porque la descripción dice «recursos estáticos», otro rechaza lo mismo. La auditoría trimestral encuentra cuarenta violaciones que llevan semanas en vivo, incluida una instantánea de base de datos compartida públicamente. Cada hallazgo se convierte en un ticket que compite con el trabajo de funcionalidades.

Las reglas son razonables. El problema es que son prosa, aplicada por personas, después del hecho. La prosa es ambigua, las personas no escalan a treinta equipos y «después del hecho» significa que la exposición ya ocurrió.

## Contexto y fuerzas

- **El volumen de cambios supera la revisión manual.** La entrega automatizada produce más cambios de los que cualquier comité de revisión puede leer con cuidado.
- **Las reglas deben aplicarse de forma consistente.** Dos personas que leen la misma regla no deberían llegar a veredictos distintos.
- **La retroalimentación debería llegar pronto.** Una violación encontrada en un pull request cuesta minutos; una encontrada en una auditoría cuesta días y conlleva riesgo.
- **Las reglas cambian.** Las regulaciones nuevas, los servicios nuevos y las lecciones de los incidentes añaden o ajustan reglas, y esos cambios también necesitan revisión.
- **Las excepciones son reales.** Algunas cargas de trabajo necesitan legítimamente lo que una regla prohíbe, y la excepción debe ser explícita, tener un responsable y vencer.
- **Bloquear de más fomenta los rodeos.** Si las políticas son ruidosas u opacas, los equipos las esquivan.
- **Existen varios puntos de aplicación.** La revisión de código, el pipeline, la admisión al desplegar y el escaneo en tiempo de ejecución detectan cosas distintas.

## Solución

Escribe cada regla como una función de decisión pequeña y pura sobre una entrada estructurada: un cambio de infraestructura planificado, un manifiesto de Kubernetes, una petición a una API o un inventario de los recursos en ejecución. La función devuelve permitir o denegar, con una razón legible por personas. Guarda las políticas bajo control de versiones, pruébalas con entradas de ejemplo y evalúalas automáticamente en cada punto por donde se podría colar un cambio.

La jugada clave es desacoplar la decisión de su aplicación. Un motor de políticas toma las decisiones; los puntos de aplicación (un trabajo de CI, un admission webhook de Kubernetes, el servicio de políticas de un proveedor de nube) le preguntan al motor y actúan según la respuesta. Así, la misma regla puede ejecutarse pronto en un pull request como consejo y después en la admisión como una barrera estricta.

Los participantes son:

- **Política**: una regla en un lenguaje de políticas (Rego para Open Policy Agent, Sentinel, Cedar, el YAML de Kyverno) o en un lenguaje de propósito general, con metadatos como la severidad y el responsable.
- **Documento de entrada**: los datos estructurados que se evalúan, por ejemplo un plan de Terraform exportado como JSON.
- **Motor de políticas**: evalúa las políticas contra la entrada y devuelve decisiones.
- **Punto de aplicación**: el lugar que pide una decisión y bloquea, advierte o registra. En términos de control de acceso, es un [Punto de aplicación de políticas](../punto-de-aplicación-de-políticas/).
- **Registro de excepciones**: una lista versionada de dispensas aprobadas, cada una con una razón, un responsable y una fecha de vencimiento.
- **Pruebas de políticas**: entradas de ejemplo con las decisiones esperadas, que se ejecutan en el pipeline propio del repositorio de políticas.

## Estructura

```mermaid
flowchart LR
    PolicyRepo[(Policy repo: rules, tests, exceptions)] --> Engine[Policy engine]
    Change[IaC change or manifest] --> CI[Pull request check]
    CI -->|plan as JSON| Engine
    Engine -->|deny with reasons| CI
    Deploy[Cluster or cloud API] --> Admission[Admission control]
    Admission -->|object| Engine
    Engine -->|allow or deny| Admission
    Scanner[Runtime scanner] -->|inventory| Engine
    Engine -->|findings| Report[Compliance report]
```

El mismo repositorio de políticas alimenta cada punto de aplicación. En un pull request, el pipeline convierte el cambio propuesto en una entrada estructurada y le pregunta al motor; las denegaciones aparecen como comentarios de revisión con sus razones. Al desplegar, el control de admisión vuelve a preguntar, lo que detecta cualquier cosa que se haya saltado el pipeline. Un escáner periódico evalúa los recursos en ejecución para detectar la deriva y los recursos creados antes de que existiera la regla. Cada punto es opcional por sí solo, y juntos dan [Defensa en profundidad](../defensa-en-profundidad/).

## Ejemplo

Los equipos a menudo escriben las políticas en Rego y las evalúan con Open Policy Agent o con Conftest. Para mantener visible el mecanismo, este ejemplo implementa en TypeScript un motor de políticas pequeño que evalúa la forma JSON de un plan de Terraform (producida por `terraform show -json plan.out`). Cada política es una función pura que va de un cambio de recurso a cero o más violaciones.

```typescript
type Action = "create" | "update" | "delete" | "read" | "no-op";

export interface ResourceChange {
  address: string;  // for example "aws_s3_bucket.invoices"
  type: string;
  change: { actions: Action[]; after: Record<string, unknown> | null };
}

export interface Plan {
  resource_changes?: ResourceChange[];
}

export interface Violation {
  policyId: string;
  address: string;
  severity: "deny" | "warn";
  message: string;
}

export interface Policy {
  id: string;
  severity: "deny" | "warn";
  appliesTo: (rc: ResourceChange) => boolean;
  check: (rc: ResourceChange) => string | undefined; // reason if violated
}

export interface Exception {
  policyId: string;
  address: string;
  reason: string;
  expires: string; // ISO date
}

const creatingOrUpdating = (rc: ResourceChange) =>
  rc.change.actions.includes("create") || rc.change.actions.includes("update");

export const policies: Policy[] = [
  {
    id: "storage-no-public-acl",
    severity: "deny",
    appliesTo: (rc) => rc.type === "aws_s3_bucket_acl" && creatingOrUpdating(rc),
    check: (rc) => {
      const acl = rc.change.after?.["acl"];
      return acl === "public-read" || acl === "public-read-write" ? `ACL "${acl}" makes the bucket public` : undefined;
    },
  },
  {
    id: "db-deletion-protection",
    severity: "deny",
    appliesTo: (rc) => rc.type === "aws_db_instance" && creatingOrUpdating(rc),
    check: (rc) => (rc.change.after?.["deletion_protection"] === true ? undefined : "deletion_protection must be true"),
  },
  {
    id: "no-stateful-replacement",
    severity: "deny",
    appliesTo: (rc) => ["aws_db_instance", "aws_s3_bucket", "aws_dynamodb_table"].includes(rc.type),
    check: (rc) =>
      rc.change.actions.includes("delete") && rc.change.actions.includes("create")
        ? "this change replaces a stateful resource and would destroy its data"
        : undefined,
  },
  {
    id: "cost-center-tag",
    severity: "warn",
    appliesTo: (rc) => creatingOrUpdating(rc) && rc.change.after !== null && "tags" in rc.change.after,
    check: (rc) => {
      const tags = (rc.change.after?.["tags"] ?? {}) as Record<string, string>;
      return tags["cost-center"] ? undefined : 'missing "cost-center" tag';
    },
  },
];

export function evaluate(plan: Plan, rules: Policy[], exceptions: Exception[], today = new Date()): Violation[] {
  const waived = (policyId: string, address: string) =>
    exceptions.some((e) => e.policyId === policyId && e.address === address && new Date(e.expires) > today);

  return (plan.resource_changes ?? []).flatMap((rc) =>
    rules
      .filter((p) => p.appliesTo(rc))
      .flatMap((p) => {
        const reason = p.check(rc);
        if (!reason || waived(p.id, rc.address)) return [];
        return [{ policyId: p.id, address: rc.address, severity: p.severity, message: reason }];
      }),
  );
}
```

El paso del pipeline lee el plan, lo evalúa, imprime cada hallazgo y falla solo con `deny`:

```typescript
import { readFile } from "node:fs/promises";

const plan = JSON.parse(await readFile("plan.json", "utf8")) as Plan;
const exceptions = JSON.parse(await readFile("policy/exceptions.json", "utf8")) as Exception[];

const violations = evaluate(plan, policies, exceptions);
for (const v of violations) {
  console.log(`[${v.severity.toUpperCase()}] ${v.policyId} ${v.address}: ${v.message}`);
}

if (violations.some((v) => v.severity === "deny")) {
  console.error("Policy check failed. Fix the change or request a time-limited exception.");
  process.exitCode = 1;
}
```

Las políticas son código, así que reciben pruebas como cualquier otro código:

```typescript
import { describe, expect, it } from "vitest";

describe("db-deletion-protection", () => {
  const change = (after: Record<string, unknown>): Plan => ({
    resource_changes: [{ address: "aws_db_instance.orders", type: "aws_db_instance", change: { actions: ["create"], after } }],
  });

  it("denies a database without deletion protection", () => {
    expect(evaluate(change({ deletion_protection: false }), policies, [])).toContainEqual(
      expect.objectContaining({ policyId: "db-deletion-protection", severity: "deny" }),
    );
  });

  it("honors an unexpired exception", () => {
    const waiver = { policyId: "db-deletion-protection", address: "aws_db_instance.orders", reason: "ephemeral load test", expires: "2099-01-01" };
    expect(evaluate(change({ deletion_protection: false }), policies, [waiver])).toEqual([]);
  });
});
```

## Cuándo usarlo

- Muchos equipos cambian la infraestructura o despliegan cargas de trabajo, y la revisión central se ha convertido en un cuello de botella o un simple sello de aprobación.
- Tienes reglas que se pueden decidir a partir de datos estructurados: valores de configuración, etiquetas, regiones, exposición de red, orígenes de las imágenes.
- Los reguladores o los clientes te piden demostrar que los controles se hacen cumplir, no solo que están documentados.
- La misma regla debe valer en varias plataformas o puntos de aplicación.
- Has tenido incidentes causados por cambios que una regla sencilla habría detectado.

## Cuándo no usarlo

- Para los juicios que necesitan un contexto que una máquina no puede ver, como si una arquitectura es apropiada para una necesidad del negocio. Deja eso a las personas.
- Cuando tus reglas todavía no están asentadas. Codificar una política que cambia cada semana crea agitación; ejecútala en modo de solo advertencia hasta que se estabilice.
- Para un equipo pequeño con un puñado de recursos, donde una lista de verificación en la plantilla del pull request es más barata.
- Como sustituto de los valores predeterminados seguros. Si un módulo de plataforma crea recursos cifrados y privados de forma predeterminada, eso es mejor que una política que rechace los inseguros; consulta [Valores predeterminados a prueba de fallos](../valores-predeterminados-a-prueba-de-fallos/).

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Veredictos consistentes e instantáneos en cada cambio | Las políticas son código y necesitan responsables, pruebas y mantenimiento |
| La retroalimentación llega en el pull request, no en la auditoría | Los lenguajes de políticas como Rego tienen una curva de aprendizaje |
| Las reglas están versionadas, revisadas y son auditables | Las políticas ruidosas u opacas empujan a los equipos a esquivarlas |
| La misma regla se ejecuta en varios puntos de aplicación | Las reglas solo ven los datos que se les dan; los huecos son invisibles |
| Excepciones explícitas y con vencimiento en lugar de silenciosas | Los equipos centrales de políticas pueden convertirse en un nuevo cuello de botella |

La tensión central está entre la rigidez y el flujo. Cada política que bloquea previene una clase de errores y también detiene algún cambio legítimo que su autor no anticipó. Las políticas se ganan la confianza cuando sus mensajes son precisos, cuando empiezan en modo de advertencia y después pasan a denegar, y cuando las excepciones son fáciles de pedir y vencen automáticamente. Trata los falsos positivos como bugs de la política, no como un problema de quien la usa.

## Notas de implementación

- **Muévelo a la izquierda y después hazlo cumplir a la derecha.** Ejecuta las políticas en los pull requests para tener retroalimentación rápida, y otra vez en la admisión o al desplegar, porque los pipelines se pueden saltar.
- **Escribe los mensajes para la persona que los va a leer.** Di qué está mal, por qué existe la regla y cómo corregirlo. Enlaza al código fuente de la política.
- **Versiona las políticas y fíjalas.** Los pipelines deberían evaluar una versión conocida de las políticas, para que un cambio de política no rompa builds no relacionados sin aviso.
- **Usa niveles de severidad.** Introduce las reglas nuevas como advertencias, mide con qué frecuencia se disparan y después promuévelas a denegaciones.
- **Haz de las excepciones datos.** Guárdalas bajo control de versiones con un responsable y un vencimiento, e informa sobre ellas; una lista de excepciones que solo crece es una señal.
- **Prueba en ambas direcciones.** Cada política necesita al menos una entrada que pase y una que falle, como en el ejemplo.
- **Sepáralas del control de acceso.** Las políticas como código son una práctica de entrega para cualquier regla. El [Control de acceso basado en atributos](../control-de-acceso-basado-en-atributos/) y el [Control de acceso basado en roles](../control-de-acceso-basado-en-roles/) son modelos para las decisiones de autorización, que los motores de políticas como Open Policy Agent y Cedar también pueden implementar. La diferencia es el propósito: la gobernanza de los cambios frente a quién puede hacer qué en el momento de la petición.
- **No te olvides del tiempo de ejecución.** Los recursos creados desde las consolas, los pipelines antiguos u otras cuentas nunca pasan por tus verificaciones de pull request. Escanea el estado en ejecución con las mismas reglas.

## Usos conocidos

- Open Policy Agent, un proyecto graduado de la CNCF, evalúa políticas escritas en Rego y se usa en pipelines, API gateways y Kubernetes.
- Conftest ejecuta políticas de Open Policy Agent contra archivos de configuración estructurados, como los planes de Terraform y los manifiestos de Kubernetes.
- OPA Gatekeeper y Kyverno hacen cumplir las políticas como controladores de admisión de Kubernetes.
- HashiCorp Sentinel hace cumplir las políticas en Terraform Cloud y otros productos de HashiCorp.
- Azure Policy y las reglas de AWS Config evalúan de forma continua los recursos de la nube contra las reglas declaradas.
- Cedar es un lenguaje de políticas de código abierto de AWS para las decisiones de autorización.

## Patrones relacionados

- [Infraestructura como código](../infraestructura-como-código/): produce los cambios legibles por máquinas que evalúan las políticas.
- [GitOps](../gitops/): las políticas se ejecutan en los pull requests al repositorio de configuración y en la admisión al clúster.
- [Punto de aplicación de políticas](../punto-de-aplicación-de-políticas/): el componente que pide y hace cumplir una decisión; las políticas como código dan la lógica de la decisión.
- [Control de acceso basado en atributos](../control-de-acceso-basado-en-atributos/): un modelo de autorización que a menudo se implementa con los mismos motores.
- [Pipeline de despliegue](../pipeline-de-despliegue/): el lugar más común para ejecutar las verificaciones de políticas.
- [Valores predeterminados a prueba de fallos](../valores-predeterminados-a-prueba-de-fallos/): prevención por omisión, que complementa la detección por políticas.
- [Defensa en profundidad](../defensa-en-profundidad/): varios puntos de aplicación son una defensa en capas.
- [Pista de auditoría](../pista-de-auditoría/): las decisiones de las políticas y las excepciones son evidencia de auditoría.

## Referencias y lecturas adicionales

- Documentación de Open Policy Agent. <https://www.openpolicyagent.org/docs>
- Open Policy Agent, «Terraform» (usar OPA para probar planes de Terraform). <https://www.openpolicyagent.org/docs/terraform>
- Jimmy Ray, *Policy as Code: Improving Cloud Native Security*, O'Reilly Media, 2024.
- HashiCorp, «JSON output format», documentación de Terraform. <https://developer.hashicorp.com/terraform/internals/json-format>
- HashiCorp, documentación de Sentinel. <https://developer.hashicorp.com/sentinel>
- Documentación de Kubernetes, «Admission Control in Kubernetes». <https://kubernetes.io/docs/reference/access-authn-authz/admission-controllers/>
- Microsoft, «Overview of Azure Policy», Microsoft Learn. <https://learn.microsoft.com/en-us/azure/governance/policy/overview>
- Documentación de Conftest. <https://www.conftest.dev/>
- Kief Morris, *Infrastructure as Code: Dynamic Systems for the Cloud Age*, 2.ª edición, O'Reilly Media, 2020.
