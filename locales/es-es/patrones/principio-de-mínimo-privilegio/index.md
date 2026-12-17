---
title: Principio de mínimo privilegio
slug: principio-de-mínimo-privilegio
category: security
kind: pattern
summary: Dale a cada persona usuaria, proceso y componente solo los permisos que necesita para su trabajo actual, y solo durante el tiempo que los necesite.
aliases:
  - Mínimo privilegio
  - Principio de mínima autoridad
  - Principio de privilegio mínimo
  - Principle of Least Privilege
  - Least Privilege
  - Principle of Least Authority
  - Principle of Minimal Privilege
tags:
  - security
  - access-control
  - authorization
  - saltzer-schroeder
related:
  - defensa-en-profundidad
  - separación-de-privilegios
  - separación-de-privilegios-de-procesos
  - seguridad-basada-en-capacidades
  - control-de-acceso-basado-en-roles
  - gestión-de-secretos
  - mecanismo-común-mínimo
  - caja-de-arena
---
# Principio de mínimo privilegio

## Resumen

El principio de mínimo privilegio dice que cada programa y cada persona usuaria deberían operar con el conjunto más pequeño de privilegios necesario para completar la tarea en cuestión. Cuando algo sale mal, por un error, una credencial robada o alguien malintencionado desde dentro, el daño queda acotado por lo que esa identidad tenía permitido hacer. El mínimo privilegio no detiene el primer compromiso; reduce lo que ese compromiso vale.

## También conocido como

Mínimo privilegio (Least Privilege), principio de mínima autoridad (Principle of Least Authority, POLA, común en la comunidad de seguridad basada en capacidades), principio de privilegio mínimo (Principle of Minimal Privilege).

## Intención

Limitar el daño que cualquier accidente, error o compromiso puede causar, y reducir el número de interacciones entre componentes privilegiados que tienes que auditar.

## Problema

Una tienda en línea ejecuta cada noche un trabajo que exporta las facturas del día anterior al sistema de contabilidad. Cuando se escribió, la forma más rápida de hacerlo funcionar fue reutilizar las credenciales de base de datos de la aplicación principal y las claves de administrador de la cuenta de nube, que ya estaban en el entorno de despliegue. El trabajo funcionó, y nadie volvió a mirarlo.

Dos años después, una dependencia del trabajo de exportación resulta comprometida en un ataque a la cadena de suministro. El código malicioso se ejecuta dentro del trabajo, con las credenciales del trabajo. Puede leer el hash de contraseña de cada persona cliente, cambiar los precios de los productos, borrar las copias de seguridad y crear nuevos usuarios de nube para conservar el acceso. El trabajo de exportación necesitaba leer una tabla y escribir un archivo en un bucket. Se le confió toda la empresa.

Esta es la forma más común de una brecha dañina: el primer punto de apoyo es pequeño, y el privilegio excesivo lo convierte en uno grande. Saltzer y Schroeder lo dijeron sin rodeos en 1975: cada programa y cada persona usuaria deberían operar usando el conjunto mínimo de privilegios necesario para completar la tarea. El trabajo de exportación violaba ese principio de tres formas: tenía permisos sobre recursos que nunca usaba (otras tablas), tipos de acceso que nunca necesitaba (escribir, borrar) y acceso durante mucho más tiempo del que se ejecutaba (claves permanentes para un trabajo de cinco minutos).

## Contexto y fuerzas

- **Los permisos amplios son cómodos.** Dar acceso de administrador hace que el error desaparezca hoy. Averiguar los permisos exactos lleva tiempo y conocimiento.
- **Los requisitos cambian.** Un trabajo con alcance estrecho gana una funcionalidad, se topa con «acceso denegado» en producción, y alguien amplía el permiso en lugar de ajustarlo.
- **Los permisos se acumulan.** Las personas cambian de equipo y conservan sus accesos antiguos. Los servicios reciben permisos nuevos y nunca pierden los antiguos.
- **Demasiado estrecho también es un fallo.** Un sistema que bloquea el trabajo legítimo entrena a las personas a pedir excepciones generales o a compartir credenciales.
- **La granularidad cuesta.** Los roles detallados y los permisos por recurso necesitan herramientas, revisiones y disciplina de nombres para seguir siendo gestionables.
- **Los permisos estáticos sobreviven a su propósito.** Un permiso que se necesita una vez al mes no debería estar vigente todo el mes.

## Solución

Trata cada privilegio como un pasivo que hay que justificar, y reduce el privilegio en tres dimensiones:

- **Alcance**: qué recursos. Una tabla, un prefijo de bucket, una cola o un inquilino específicos, no «todos».
- **Derechos**: qué operaciones. Leer sin escribir, añadir sin borrar, invocar sin configurar.
- **Tiempo**: por cuánto tiempo. Credenciales de vida corta emitidas para una tarea y que expiran con ella, en lugar de claves de larga vida.

Después aplica el principio en cada nivel donde existen identidades:

- **Personas**: permisos basados en roles, elevación justo a tiempo para tareas poco frecuentes, revisiones de acceso regulares.
- **Servicios y trabajos**: una identidad por carga de trabajo, cada una con su propia política estrecha.
- **Procesos**: suelta los privilegios del sistema operativo después del arranque, ejecuta como usuario que no sea root, restringe las llamadas al sistema con herramientas como [seccomp](https://en.wikipedia.org/wiki/Seccomp).
- **Código**: pasa objetos que solo puedan hacer lo que necesita quien los recibe. Una función que da formato a facturas debería recibir un lector de facturas, no la conexión a la base de datos.

Los participantes son:

- **Sujeto**: la persona usuaria, el servicio, el proceso o la función que actúa.
- **Privilegio**: un derecho a realizar una operación sobre un recurso.
- **Autoridad que otorga**: el componente que emite privilegios, como un proveedor de identidad, un servicio de tokens o un almacén de políticas.
- **Punto de aplicación**: el componente que comprueba el privilegio en cada acceso (consulta [Mediación completa](../mediación-completa/)).

## Estructura

```mermaid
sequenceDiagram
    participant Job as Invoice export job
    participant STS as Token service
    participant DB as Database
    participant Bucket as Export bucket
    Job->>STS: request grant for task "export-invoices:2026-12-10"
    STS-->>Job: token: SELECT invoices, PUT exports/2026-12-10/*, expires in 15 min
    Job->>DB: SELECT from invoices (token)
    DB-->>Job: rows
    Job->>Bucket: PUT exports/2026-12-10/invoices.csv (token)
    Job->>DB: SELECT from customers (token)
    DB-->>Job: denied
```

El trabajo no tiene credenciales permanentes. Cuando arranca, le pide al servicio de tokens un permiso ligado a una tarea. El permiso nombra una tabla, un prefijo de almacenamiento y una expiración corta. Cada recurso comprueba el permiso en cada llamada, así que una dependencia comprometida que intente leer la tabla `customers`, o seguir usando el token mañana, es rechazada.

## Ejemplo

El TypeScript de abajo muestra el mínimo privilegio en dos niveles. Primero, un pequeño servicio de permisos emite permisos con alcance de tarea y con expiración, y los recursos los hacen cumplir. Segundo, la lógica de exportación misma recibe interfaces estrechas, así que ni siquiera el código dentro del proceso puede alcanzar lo que no necesita.

```typescript
type Action = "read" | "write" | "delete";

interface Permission { action: Action; resource: string } // resource may end with "*" as a prefix match

interface Grant {
  subject: string;
  task: string;
  permissions: readonly Permission[];
  expiresAt: number; // epoch ms
}

class PermissionDenied extends Error {
  constructor(subject: string, action: Action, resource: string) {
    super(`${subject} may not ${action} ${resource}`);
    this.name = "PermissionDenied";
  }
}

// Policy: the most any task of this kind may ever receive.
const TASK_POLICIES: Record<string, (date: string) => Permission[]> = {
  "export-invoices": (date) => [
    { action: "read", resource: "db:invoices" },
    { action: "write", resource: `bucket:exports/${date}/*` },
  ],
};

export class GrantService {
  constructor(private readonly now: () => number = Date.now) {}

  issue(subject: string, taskKind: string, date: string, ttlMs = 15 * 60_000): Grant {
    const policy = TASK_POLICIES[taskKind];
    if (!policy) throw new Error(`no policy for task kind ${taskKind}`); // unknown means nothing
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) throw new Error("invalid date");
    return { subject, task: `${taskKind}:${date}`, permissions: policy(date), expiresAt: this.now() + ttlMs };
  }
}

export function authorize(grant: Grant, action: Action, resource: string, now = Date.now()): void {
  const ok =
    now < grant.expiresAt &&
    grant.permissions.some(
      (p) =>
        p.action === action &&
        (p.resource.endsWith("*") ? resource.startsWith(p.resource.slice(0, -1)) : resource === p.resource),
    );
  if (!ok) throw new PermissionDenied(grant.subject, action, resource);
}
```

Los recursos comprueban el permiso en cada llamada. El código de exportación nunca ve directamente la base de datos ni el bucket; recibe dos capacidades estrechas.

```typescript
interface Invoice { id: string; customerId: string; totalCents: number; issuedOn: string }

// Narrow capabilities: this is everything the export logic can do.
interface InvoiceReader { invoicesIssuedOn(date: string): Promise<Invoice[]> }
interface ExportWriter { put(fileName: string, body: string): Promise<void> }

interface SqlClient { query<R>(sql: string, params: unknown[]): Promise<R[]> }
interface ObjectStore { putObject(key: string, body: string): Promise<void> }

function invoiceReader(grant: Grant, sql: SqlClient): InvoiceReader {
  return {
    async invoicesIssuedOn(date) {
      authorize(grant, "read", "db:invoices");
      return sql.query<Invoice>(
        'SELECT id, customer_id AS "customerId", total_cents AS "totalCents", issued_on AS "issuedOn" FROM invoices WHERE issued_on = $1',
        [date],
      );
    },
  };
}

function exportWriter(grant: Grant, store: ObjectStore, date: string): ExportWriter {
  return {
    async put(fileName, body) {
      const key = `exports/${date}/${fileName}`;
      authorize(grant, "write", `bucket:${key}`);
      await store.putObject(key, body);
    },
  };
}

// The business logic depends only on the capabilities it was handed.
export async function exportInvoices(date: string, reader: InvoiceReader, writer: ExportWriter): Promise<number> {
  const invoices = await reader.invoicesIssuedOn(date);
  const csv = ["id,customer_id,total_cents,issued_on", ...invoices.map((i) => `${i.id},${i.customerId},${i.totalCents},${i.issuedOn}`)].join("\n");
  await writer.put("invoices.csv", csv);
  return invoices.length;
}

// Usage in the job's entry point.
declare const sql: SqlClient;
declare const store: ObjectStore;

const date = "2026-12-10";
const grant = new GrantService().issue("job:invoice-export", "export-invoices", date);
const count = await exportInvoices(date, invoiceReader(grant, sql), exportWriter(grant, store, date));
console.log(`exported ${count} invoices`);
```

En producción, el permiso sería un token firmado de tu proveedor de identidad o del servicio de tokens de tu nube, y la base de datos y el bucket lo harían cumplir por sí mismos, usando un rol de base de datos con `SELECT` sobre una tabla y una política de almacenamiento limitada a un prefijo. Las llamadas a `authorize` dentro del proceso pasan a ser entonces una segunda comprobación, más barata, que es una pequeña instancia de [Defensa en profundidad](../defensa-en-profundidad/). Las interfaces estrechas importan por sí solas: quien revisa puede ver por la firma de `exportInvoices` que no puede tocar a las personas clientes ni borrar nada.

## Cuándo usarlo

- Siempre, como postura predeterminada para las identidades de producción: servicios, trabajos, pipelines de CI, personas y dispositivos.
- Cuando ejecutas código de terceros: dependencias, plugins, scripts de compilación, agentes de IA con acceso a herramientas.
- Cuando las credenciales podrían filtrarse, que es el caso de todas: pon el radio de impacto más pequeño posible detrás de cada una.
- En sistemas multiinquilino, donde el compromiso de un inquilino no debe alcanzar a los demás.
- Al diseñar API internas, para que quienes llaman reciban capacidades estrechas en lugar de subsistemas completos.

## Cuándo no usarlo

- No persigas una granularidad perfecta en un prototipo o en un entorno desechable sin datos reales. Pon fronteras sensatas (sin acceso a producción) y sigue adelante.
- No dividas los privilegios tan finamente que quienes operan no puedan responder a incidentes. Ofrece un camino de emergencia (break-glass) controlado y auditado en lugar de quitar la capacidad por completo.
- No lo trates como un reemplazo de la autenticación o de la validación de entradas. El mínimo privilegio limita el daño; no previene el primer exploit.
- No confundas «mínimo» con «la menor cantidad de roles». Un rol amplio es más simple y viola el principio; muchos roles diminutos y sin revisar lo satisfacen en papel y nadie puede auditarlos.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Limita el radio de impacto de los errores, las filtraciones y los compromisos | Cuesta esfuerzo descubrir los permisos exactos que necesita una carga de trabajo |
| Hace el código privilegiado lo bastante pequeño para auditarlo | Los permisos demasiado estrechos causan fallos en producción y presión para otorgar de más |
| Los permisos de vida corta reducen el valor de las credenciales robadas | La emisión de tokens añade una dependencia y un poco de latencia |
| Las interfaces estrechas documentan lo que puede hacer el código | Más roles, políticas e identidades que gestionar y revisar |
| Apoya el cumplimiento normativo y las revisiones de acceso | El acceso de emergencia (break-glass) necesita un diseño cuidadoso |

La tensión central está entre la seguridad y la fricción. Cuanto más estrechos sean los permisos, menos vale un compromiso, y con más frecuencia el trabajo legítimo choca con un muro. La fricción no es un coste pequeño: cada «acceso denegado» que bloquea un lanzamiento le enseña al equipo a pedir un acceso más amplio la próxima vez. Resuélvelo con herramientas en lugar de fuerza de voluntad. Genera las políticas a partir del acceso observado (varios proveedores de nube ofrecen analizadores de acceso), haz que pedir un permiso estrecho sea más fácil que pedir uno amplio, usa la elevación justo a tiempo con expiración automática, y revisa los permisos sin usar según un calendario.

## Notas de implementación

- **Empieza desde cero.** Las identidades nuevas no reciben nada, y después ganan permisos específicos. Esto son los [Valores predeterminados a prueba de fallos](../valores-predeterminados-a-prueba-de-fallos/) aplicados a los permisos.
- **Una identidad por carga de trabajo.** Las cuentas de servicio compartidas hacen imposible acotar los privilegios o atribuir las acciones.
- **Prefiere las credenciales de vida corta.** La federación de identidad de cargas de trabajo, los tokens firmados con expiración y las credenciales dinámicas de base de datos son mejores que las claves estáticas guardadas en variables de entorno. Consulta [Gestión de secretos](../gestión-de-secretos/).
- **Quita los permisos sin usar.** Registra la marca de tiempo del último uso de cada permiso y quita lo que no se haya usado en un periodo de revisión.
- **Suelta los privilegios pronto.** Un proceso que necesita root para enlazar un puerto debería enlazarlo y después cambiar a un usuario sin privilegios, como lo hace la separación de privilegios de OpenSSH (consulta [Separación de privilegios de procesos](../separación-de-privilegios-de-procesos/)).
- **Cuidado con el diputado confundido.** Un servicio privilegiado que actúa en nombre de quien llama con menos privilegios debe comprobar la autoridad de quien llama, no la propia. El [problema del diputado confundido](https://en.wikipedia.org/wiki/Confused_deputy_problem) es un fallo de mínimo privilegio dentro del diputado.
- **Distínguelo de sus vecinos.** La [Separación de privilegios](../separación-de-privilegios/) requiere más de una condición (dos claves) antes de otorgar acceso. El [Mecanismo común mínimo](../mecanismo-común-mínimo/) minimiza los mecanismos compartidos entre personas usuarias. La [Seguridad basada en capacidades](../seguridad-basada-en-capacidades/) es una forma de implementar el mínimo privilegio, haciendo de la autoridad algo que tienes y pasas en lugar de algo que se consulta.

## Usos conocidos

- AWS IAM, Google Cloud IAM y el control de acceso basado en roles de Azure nombran el mínimo privilegio en su guía oficial de mejores prácticas, y ofrecen herramientas que informan de los permisos sin usar.
- El control de acceso basado en roles (RBAC) de Kubernetes te permite vincular roles estrechos a cuentas de servicio individuales, y su guía de buenas prácticas recomienda explícitamente el mínimo privilegio.
- OpenSSH y Postfix se dividen en procesos con privilegios distintos para que las partes expuestas a la red se ejecuten con muy poca autoridad.
- La llamada al sistema `pledge` de OpenBSD permite que un programa prometa usar solo un conjunto declarado de grupos de llamadas al sistema durante el resto de su vida.
- Deno ejecuta los scripts sin acceso a archivos, a la red ni al entorno a menos que otorgues cada uno con banderas, y Node.js ofrece un modelo de permisos opcional parecido.

## Patrones relacionados

- [Defensa en profundidad](../defensa-en-profundidad/): el mínimo privilegio hace de cada capa y cada componente un premio pequeño, para que una brecha no desbloquee la siguiente capa.
- [Separación de privilegios](../separación-de-privilegios/): requiere varias condiciones independientes antes de otorgar acceso; complementa los permisos estrechos.
- [Separación de privilegios de procesos](../separación-de-privilegios-de-procesos/): divide un programa en partes con distintos niveles de privilegio, para que la mayor parte del código se ejecute con poca autoridad.
- [Seguridad basada en capacidades](../seguridad-basada-en-capacidades/): un modelo donde tener una referencia es el permiso, lo que hace natural el mínimo privilegio en el código.
- [Control de acceso basado en roles](../control-de-acceso-basado-en-roles/): una forma común de gestionar a escala permisos de mínimo privilegio para personas.
- [Gestión de secretos](../gestión-de-secretos/): emite y rota las credenciales de vida corta de las que depende el mínimo privilegio.
- [Mecanismo común mínimo](../mecanismo-común-mínimo/): reduce los mecanismos compartidos, un principio hermano de Saltzer y Schroeder.
- [Caja de arena](../caja-de-arena/): hace cumplir el mínimo privilegio sobre código en el que no confías.

## Referencias y lecturas adicionales

- Jerome H. Saltzer y Michael D. Schroeder, «The Protection of Information in Computer Systems», *Proceedings of the IEEE*, 63(9), 1975. <https://doi.org/10.1109/PROC.1975.9939>
- Norm Hardy, «The Confused Deputy (or why capabilities might have been invented)», *ACM SIGOPS Operating Systems Review*, 22(4), 1988.
- Niels Provos, Markus Friedl y Peter Honeyman, «Preventing Privilege Escalation», 12th USENIX Security Symposium, 2003. <https://www.usenix.org/legacy/events/sec03/tech/full_papers/provos_et_al/provos_et_al.pdf>
- Heather Adkins, Betsy Beyer, Paul Blankinship, Piotr Lewandowski, Ana Oprea y Adam Stubblefield, *Building Secure and Reliable Systems*, O'Reilly, 2020, capítulo 5, «Design for Least Privilege». <https://google.github.io/building-secure-and-reliable-systems/>
- Amazon Web Services, «Security best practices in IAM», AWS Identity and Access Management User Guide. <https://docs.aws.amazon.com/IAM/latest/UserGuide/best-practices.html>
- Microsoft, «Best practices for Azure RBAC», Microsoft Learn. <https://learn.microsoft.com/en-us/azure/role-based-access-control/best-practices>
- Kubernetes, «Role Based Access Control Good Practices». <https://kubernetes.io/docs/concepts/security/rbac-good-practices/>
- MITRE, «CWE-250: Execution with Unnecessary Privileges». <https://cwe.mitre.org/data/definitions/250.html>
- Matt Bishop, *Computer Security: Art and Science*, 2.ª edición, Addison-Wesley, 2018.
- Wikipedia, «Principle of least privilege». <https://en.wikipedia.org/wiki/Principle_of_least_privilege>
