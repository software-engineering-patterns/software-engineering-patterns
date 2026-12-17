---
title: Control de acceso basado en roles
slug: control-de-acceso-basado-en-roles
category: security
kind: pattern
summary: Concede permisos a roles con nombre que reflejan funciones de trabajo, y después asigna roles a las personas usuarias, para que el acceso siga lo que las personas hacen y no quiénes son.
aliases:
  - RBAC
  - Seguridad basada en roles
  - Role-Based Access Control
  - Role-based security
tags:
  - authorization
  - access-control
  - identity
  - enterprise
related:
  - control-de-acceso-basado-en-atributos
  - control-de-acceso-basado-en-relaciones
  - punto-de-aplicación-de-políticas
  - principio-de-mínimo-privilegio
  - separación-de-privilegios
  - multitenencia
  - pista-de-auditoría
---
# Control de acceso basado en roles

## Resumen

El control de acceso basado en roles (RBAC, por sus siglas en inglés) pone una capa de roles con nombre entre las personas usuarias y los permisos. Quienes administran definen roles que corresponden a funciones de trabajo («agente de soporte», «gerente de almacén»), asignan permisos a los roles y asignan personas usuarias a los roles; una persona puede realizar una operación si alguno de sus roles se la concede. Es el modelo de [autorización](https://en.wikipedia.org/wiki/Authorization) más desplegado en el software de negocio porque coincide con la forma en que las organizaciones ya piensan en la responsabilidad.

## También conocido como

RBAC, seguridad basada en roles (role-based security). David Ferraiolo y Richard Kuhn formalizaron el modelo en el NIST en 1992, y se estandarizó como ANSI INCITS 359 en 2004.

## Intención

Hacer gestionables las decisiones de acceso a escala organizacional expresándolas como funciones de trabajo estables, para que las contrataciones, los cambios de puesto y las salidas modifiquen un puñado de asignaciones de roles en lugar de cientos de permisos individuales.

## Problema

El sistema de gestión de pedidos de un distribuidor mayorista empezó con permisos por persona usuaria. Cada persona empleada tenía una fila de casillas: `orders.view`, `orders.refund`, `inventory.adjust`, `pricing.edit` y cuarenta más. Cuando María entró al equipo de devoluciones, un administrador copió las casillas de una colega. Cuando se cambió a compras un año después, alguien añadió los permisos de compras y nadie quitó los de devoluciones.

A los tres años, los auditores hacen dos preguntas. «¿Quién puede emitir reembolsos de más de 10 000 $?» requiere revisar las casillas de cada persona. «¿Por qué este empleado de compras puede aprobar reembolsos?» no tiene una respuesta que alguien recuerde. La proliferación de permisos (a veces llamada acumulación de privilegios) dejó a docenas de personas con derechos que ya no necesitan, y la próxima contratación va a recibir lo que haya acumulado el colega que se use de plantilla. El modelo de casillas escala con personas usuarias por permisos, y nadie puede razonar sobre una matriz de ese tamaño.

## Contexto y fuerzas

- **Las organizaciones piensan en funciones de trabajo.** A las gerencias les resulta mucho más fácil decir «el equipo de devoluciones necesita reembolsar pedidos» que revisar 40 casillas por persona.
- **Las personas cambian de puesto con más frecuencia de lo que cambian los puestos.** El conjunto de tareas llamado «agente de devoluciones» es estable durante años; las personas que lo ocupan no.
- **Los auditores necesitan preguntas con respuesta.** «¿Quién tiene el permiso de reembolso, y a través de qué rol?» debe tener una respuesta rápida y demostrable.
- **Mínimo privilegio.** Cada persona usuaria debería tener solo los derechos que exigen sus tareas actuales (ver el [Principio de mínimo privilegio](../principio-de-mínimo-privilegio/)).
- **Separación de funciones.** Algunas combinaciones, como dar de alta a un proveedor y aprobar pagos a ese proveedor, no deben recaer en una sola persona.
- **A veces importa el contexto.** «Las gerencias pueden aprobar reembolsos, pero solo de su propia región» no cabe en una verificación de roles pura.
- **Simplicidad.** Quienes desarrollan necesitan una verificación que puedan llamar en todas partes sin un viaje remoto ni un lenguaje de políticas.

## Solución

Introduce los **roles** como la unidad de asignación. Los permisos se conceden solo a roles; las personas usuarias adquieren permisos solo a través de roles. La pregunta de autorización pasa a ser: ¿algún rol asignado a esta persona lleva este permiso?

El modelo del NIST define cuatro niveles, y la mayoría de los sistemas usan los dos o tres primeros:

- **RBAC básico**: personas usuarias, roles, permisos (operación más tipo de objeto), asignaciones de persona a rol, asignaciones de rol a permiso, y sesiones en las que una persona activa algunos de sus roles.
- **RBAC jerárquico**: los roles heredan de otros roles, así que «líder de devoluciones» incluye todo lo que tiene «agente de devoluciones», y más.
- **Separación estática de funciones**: restricciones que prohíben asignar roles en conflicto a la misma persona.
- **Separación dinámica de funciones**: restricciones que prohíben activar roles en conflicto en la misma sesión, aunque la persona tenga ambos.

Los participantes son:

- **Persona usuaria**: una persona o una identidad de servicio.
- **Rol**: una función de trabajo con nombre, definida por la organización.
- **Permiso**: una operación aprobada sobre un tipo de recurso, como `refund:approve`.
- **Asignaciones**: las dos relaciones de muchos a muchos, de persona a rol y de rol a permiso.
- **Verificación de autorización**: una función, normalmente llamada en un [Punto de aplicación de políticas](../punto-de-aplicación-de-políticas/), que responde «¿puede esta persona hacer esto?».

RBAC responde preguntas sobre operaciones en tipos de recursos. Por sí solo, no dice qué pedidos individuales puede tocar una persona. El alcance por inquilino, región o propiedad normalmente se añade con asignaciones de roles acotadas a un recurso (como «gerente de la región EU») o combinando RBAC con atributos o relaciones.

## Estructura

```mermaid
classDiagram
    class User {
      id
    }
    class Role {
      name
      inherits: Role[]
    }
    class Permission {
      action
      resourceType
    }
    class RoleAssignment {
      scope
    }
    User "1" --> "*" RoleAssignment
    RoleAssignment "*" --> "1" Role
    Role "*" --> "*" Permission : grants
    Role "*" --> "*" Role : inherits
```

Una persona usuaria tiene asignaciones de roles, opcionalmente limitadas a un alcance como un inquilino o una región. Cada rol concede un conjunto de permisos y puede heredar los permisos de roles subordinados. Al verificar, el sistema expande los roles de la persona a través de la jerarquía, une sus permisos y busca el solicitado. Cada respuesta se puede explicar como un camino: persona, asignación, rol, quizá rol heredado, permiso.

## Ejemplo

Este modelo en TypeScript admite jerarquía de roles, asignaciones acotadas por inquilino, separación estática de funciones y explicaciones para auditorías. Los permisos son literales de cadena tipados, así que un error tipográfico falla en tiempo de compilación.

```typescript
type Permission =
  | "order:view"
  | "order:edit"
  | "refund:request"
  | "refund:approve"
  | "vendor:create"
  | "payment:approve"
  | "inventory:adjust";

interface RoleDefinition {
  name: string;
  permissions: readonly Permission[];
  inherits?: readonly string[];
}

interface RoleAssignment {
  userId: string;
  role: string;
  tenantId: string; // assignments are scoped to one tenant
}

export class AccessDeniedError extends Error {
  constructor(userId: string, permission: Permission, tenantId: string) {
    super(`User ${userId} lacks ${permission} in tenant ${tenantId}`);
    this.name = "AccessDeniedError";
  }
}

export class RoleCatalog {
  private readonly roles = new Map<string, RoleDefinition>();
  private readonly expanded = new Map<string, ReadonlySet<Permission>>();

  constructor(
    definitions: readonly RoleDefinition[],
    private readonly conflicts: readonly [string, string][] = [],
  ) {
    for (const def of definitions) this.roles.set(def.name, def);
    for (const def of definitions) this.expanded.set(def.name, this.expand(def.name, new Set()));
  }

  permissionsOf(role: string): ReadonlySet<Permission> {
    const perms = this.expanded.get(role);
    if (!perms) throw new Error(`Unknown role ${role}`);
    return perms;
  }

  checkSeparationOfDuty(roles: readonly string[]): void {
    for (const [a, b] of this.conflicts) {
      if (roles.includes(a) && roles.includes(b)) {
        throw new Error(`Roles ${a} and ${b} may not be held by the same user`);
      }
    }
  }

  private expand(role: string, visiting: Set<string>): Set<Permission> {
    if (visiting.has(role)) throw new Error(`Role hierarchy cycle at ${role}`);
    const def = this.roles.get(role);
    if (!def) throw new Error(`Unknown role ${role}`);
    visiting.add(role);
    const result = new Set<Permission>(def.permissions);
    for (const parent of def.inherits ?? []) {
      for (const p of this.expand(parent, visiting)) result.add(p);
    }
    visiting.delete(role);
    return result;
  }
}

export class RoleBasedAuthorizer {
  private readonly assignments: RoleAssignment[] = [];

  constructor(private readonly catalog: RoleCatalog) {}

  assign(assignment: RoleAssignment): void {
    const current = this.rolesOf(assignment.userId, assignment.tenantId);
    this.catalog.checkSeparationOfDuty([...current, assignment.role]);
    this.catalog.permissionsOf(assignment.role); // throws on unknown role
    this.assignments.push(assignment);
  }

  revoke(userId: string, role: string, tenantId: string): void {
    const i = this.assignments.findIndex(
      (a) => a.userId === userId && a.role === role && a.tenantId === tenantId,
    );
    if (i >= 0) this.assignments.splice(i, 1);
  }

  can(userId: string, permission: Permission, tenantId: string): boolean {
    return this.explain(userId, permission, tenantId) !== undefined;
  }

  demand(userId: string, permission: Permission, tenantId: string): void {
    if (!this.can(userId, permission, tenantId)) {
      throw new AccessDeniedError(userId, permission, tenantId);
    }
  }

  /** Returns the role that grants the permission, for audit logs. */
  explain(userId: string, permission: Permission, tenantId: string): string | undefined {
    return this.rolesOf(userId, tenantId).find((r) => this.catalog.permissionsOf(r).has(permission));
  }

  holdersOf(permission: Permission, tenantId: string): string[] {
    return [
      ...new Set(
        this.assignments
          .filter((a) => a.tenantId === tenantId && this.catalog.permissionsOf(a.role).has(permission))
          .map((a) => a.userId),
      ),
    ];
  }

  private rolesOf(userId: string, tenantId: string): string[] {
    return this.assignments.filter((a) => a.userId === userId && a.tenantId === tenantId).map((a) => a.role);
  }
}
```

Uso en el servicio de pedidos. Las definiciones de roles viven en una configuración que se revisa como código, y el servicio verifica permisos, nunca nombres de roles.

```typescript
const catalog = new RoleCatalog(
  [
    { name: "returns-agent", permissions: ["order:view", "refund:request"] },
    { name: "returns-lead", permissions: ["refund:approve"], inherits: ["returns-agent"] },
    { name: "purchasing-clerk", permissions: ["order:view", "vendor:create"] },
    { name: "accounts-payable", permissions: ["payment:approve"] },
  ],
  [["purchasing-clerk", "accounts-payable"]], // create vendor and pay vendor must be split
);

const authz = new RoleBasedAuthorizer(catalog);
authz.assign({ userId: "maria", role: "returns-lead", tenantId: "acme-wholesale" });
authz.assign({ userId: "dev", role: "purchasing-clerk", tenantId: "acme-wholesale" });

async function approveRefund(userId: string, tenantId: string, refundId: string): Promise<void> {
  authz.demand(userId, "refund:approve", tenantId);
  console.info(`refund ${refundId} approved by ${userId} via ${authz.explain(userId, "refund:approve", tenantId)}`);
  // ...mark the refund approved and publish an event
}

await approveRefund("maria", "acme-wholesale", "rf-1009"); // allowed via returns-lead
console.log(authz.holdersOf("refund:approve", "acme-wholesale")); // ["maria"]

try {
  authz.assign({ userId: "dev", role: "accounts-payable", tenantId: "acme-wholesale" });
} catch (e) {
  console.warn((e as Error).message); // separation of duty violation
}
```

Fíjate en que `approveRefund` pide `refund:approve`, no `returns-lead`. Verificar nombres de roles en el código (`if (user.role === "admin")`) suelda el organigrama al código fuente, y cada reorganización se convierte en un despliegue.

## Cuándo usarlo

- El acceso sigue la función de trabajo, y las funciones de trabajo son razonablemente estables y pocas (decenas, no miles).
- Personas administradoras que no desarrollan deben conceder y revocar acceso a través de una interfaz de usuario.
- Debes responder rápido preguntas de auditoría como «¿quién puede aprobar pagos, y por qué?».
- Necesitas restricciones de separación de funciones para regímenes de cumplimiento como SOX o PCI DSS.
- Tu plataforma expone el control de acceso a sus clientes, que esperan nombres de roles conocidos (Viewer, Editor, Admin).

## Cuándo no usarlo

- Las decisiones dependen de propiedades del recurso específico o de la solicitud: la clasificación del registro, el importe, la hora del día, la ubicación de la persona. Usa el [Control de acceso basado en atributos](../control-de-acceso-basado-en-atributos/), quizá junto con los roles.
- El acceso sigue la propiedad y lo que se comparte entre personas usuarias, como documentos compartidos con un colega o carpetas cuyo contenido hereda permisos. Usa el [Control de acceso basado en relaciones](../control-de-acceso-basado-en-relaciones/).
- Te descubres creando roles como `refund-approver-eu-under-5000`. Eso es una explosión de roles, y significa que los atributos deben entrar en la decisión.
- Una aplicación de terceros necesita un subconjunto de los derechos de una persona. Eso es [Autorización delegada](../autorización-delegada/), que estrecha el modelo que uses debajo.
- Una aplicación diminuta con un solo administrador y todas las demás personas iguales. Un booleano es honesto; un framework de roles es ceremonia.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Coincide con la forma en que las organizaciones describen la responsabilidad | No puede expresar condiciones sobre el recurso o el contexto sin extensiones |
| Verificaciones baratas, locales y rápidas | Explosión de roles cuando se usan para codificar atributos |
| Auditoría fácil: los permisos se revisan por rol, no por persona | Los roles se alejan de la realidad si no se revisan de forma periódica |
| Las altas, los cambios y las bajas modifican pocas asignaciones | Grueso: «editor» suele conceder más de lo que necesita cualquier tarea |
| Admite restricciones de separación de funciones | Los nombres de roles filtrados al código convierten las reorganizaciones en despliegues |
| Ampliamente entendido por administradores y auditores | El alcance (por inquilino, por proyecto) debe diseñarse desde el inicio |

La tensión central está entre la simplicidad y la precisión. Un puñado de roles amplios es fácil de administrar y auditar, pero concede más de lo que necesita cada persona. Hacer los roles lo bastante precisos para el mínimo privilegio los multiplica hasta que nadie puede distinguir `orders-editor-limited` de `orders-editor-restricted`, y desaparece el beneficio para la auditoría. Mantén los roles alineados con funciones de trabajo reales, acota las asignaciones por inquilino o proyecto, y lleva las condiciones realmente contextuales a atributos en lugar de a más roles.

## Notas de implementación

- **Verifica permisos, no roles,** en el código de la aplicación. Los roles son datos; los permisos son el contrato entre el código y la política.
- **Acota las asignaciones** a un inquilino, proyecto o unidad organizacional desde el primer día. Añadir alcance después a una tabla global de roles es doloroso (ver [Multitenencia](../multitenencia/)).
- **Revisa de forma periódica.** La recertificación de accesos (que las gerencias confirmen cada trimestre los roles de cada persona a su cargo) es la defensa estándar contra la acumulación de privilegios.
- **Registra el camino de cada decisión** (persona, rol, permiso) en una [Pista de auditoría](../pista-de-auditoría/) para que «¿por qué se permitió esto?» tenga respuesta.
- **Falla cerrado.** Los roles desconocidos, las asignaciones faltantes y los errores al cargar el catálogo deben negar (ver [Valores predeterminados a prueba de fallos](../valores-predeterminados-a-prueba-de-fallos/)).
- **Cuida la jerarquía.** Las cadenas de herencia profundas hacen difícil ver qué concede un rol. Mantenla poco profunda y calcula los conjuntos expandidos de permisos al cargar, como hace el ejemplo.
- **Prueba la política como datos:** para cada rol, verifica el conjunto exacto de permisos al que se expande, para que un cambio en un rol padre aparezca en la revisión.

## Usos conocidos

- El RBAC de Kubernetes, con objetos `Role`, `ClusterRole`, `RoleBinding` y `ClusterRoleBinding` acotados a namespaces o a todo el clúster.
- Azure RBAC, que asigna definiciones de roles integradas o personalizadas a principales en el alcance de grupo de administración, suscripción, grupo de recursos o recurso.
- Los roles de PostgreSQL, que funcionan a la vez como personas usuarias y grupos y conceden privilegios sobre objetos de la base de datos.
- La mayoría de los productos SaaS (organizaciones de GitHub, productos de Atlassian, perfiles y conjuntos de permisos de Salesforce) exponen modelos basados en roles a quienes los administran.

## Patrones relacionados

- [Control de acceso basado en atributos](../control-de-acceso-basado-en-atributos/): decide según atributos del sujeto, el recurso y el entorno; un rol puede ser solo un atributo entre muchos.
- [Control de acceso basado en relaciones](../control-de-acceso-basado-en-relaciones/): decide según relaciones en un grafo, como «dueño de» o «miembro del grupo que puede editar».
- [Punto de aplicación de políticas](../punto-de-aplicación-de-políticas/): donde se aplica la verificación de RBAC en cada solicitud.
- [Principio de mínimo privilegio](../principio-de-mínimo-privilegio/): el objetivo al que sirve RBAC, y la medida de si los roles son demasiado amplios.
- [Separación de privilegios](../separación-de-privilegios/): el principio detrás de las restricciones de separación de funciones.
- [Multitenencia](../multitenencia/): las asignaciones de roles acotadas por inquilino son la forma habitual en que RBAC se encuentra con los sistemas multiinquilino.
- [Pista de auditoría](../pista-de-auditoría/): registra quién hizo qué y a través de qué rol.

## Referencias y lecturas adicionales

- David F. Ferraiolo y D. Richard Kuhn, «Role-Based Access Controls», Proceedings of the 15th National Computer Security Conference, 1992.
- Ravi S. Sandhu, Edward J. Coyne, Hal L. Feinstein y Charles E. Youman, «Role-Based Access Control Models», *IEEE Computer*, vol. 29, núm. 2, 1996. <https://doi.org/10.1109/2.485845>
- Ravi Sandhu, David Ferraiolo y Richard Kuhn, «The NIST Model for Role-Based Access Control: Towards a Unified Standard», Proceedings of the Fifth ACM Workshop on Role-Based Access Control, 2000.
- David F. Ferraiolo, D. Richard Kuhn y Ramaswamy Chandramouli, *Role-Based Access Control*, 2.ª edición, Artech House, 2007.
- NIST Computer Security Resource Center, proyecto «Role Based Access Control». <https://csrc.nist.gov/projects/role-based-access-control>
- Documentación de Kubernetes, «Using RBAC Authorization». <https://kubernetes.io/docs/reference/access-authn-authz/rbac/>
- Microsoft, «What is Azure role-based access control (Azure RBAC)?», Microsoft Learn. <https://learn.microsoft.com/en-us/azure/role-based-access-control/overview>
- OWASP, «Authorization Cheat Sheet», OWASP Cheat Sheet Series. <https://cheatsheetseries.owasp.org/cheatsheets/Authorization_Cheat_Sheet.html>
- Wikipedia, «Role-based access control». <https://en.wikipedia.org/wiki/Role-based_access_control>
