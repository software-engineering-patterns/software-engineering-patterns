---
title: Control de acceso basado en relaciones
slug: control-de-acceso-basado-en-relaciones
category: security
kind: pattern
summary: Decide el acceso siguiendo las relaciones entre personas usuarias y objetos en un grafo, como dueño de, miembro de o carpeta padre de.
aliases:
  - ReBAC
  - Autorización al estilo Zanzibar
  - Relationship-Based Access Control
  - Zanzibar-style authorization
tags:
  - authorization
  - access-control
  - graph
  - collaboration
related:
  - control-de-acceso-basado-en-roles
  - control-de-acceso-basado-en-atributos
  - punto-de-aplicación-de-políticas
  - seguridad-basada-en-capacidades
  - multitenencia
  - vista-materializada
  - principio-de-mínimo-privilegio
---
# Control de acceso basado en relaciones

## Resumen

El control de acceso basado en relaciones (ReBAC, por sus siglas en inglés) guarda hechos de la forma «el sujeto tiene una relación con el objeto» (Alice es editora del plan del Q3, el plan del Q3 está en la carpeta de Finanzas, Bob es miembro del equipo de Finanzas) y decide una solicitud preguntando si un camino de relaciones conecta a la persona usuaria con el recurso. Las reglas sobre cómo unas relaciones implican otras («quienes editan también ven», «quienes ven una carpeta ven sus documentos») se declaran una sola vez en un esquema. El sistema Zanzibar de Google popularizó el modelo en los grandes productos colaborativos.

## También conocido como

ReBAC, autorización al estilo Zanzibar (Zanzibar-style authorization), autorización de grano fino (un término de marketing amplio que también abarca ABAC). Carrie Gates propuso el término «control de acceso basado en relaciones» en 2007 para las redes sociales, donde el acceso sigue la amistad y vínculos parecidos.

## Intención

Representar los permisos de la forma en que el software colaborativo realmente los concede, mediante la propiedad, lo que se comparte, la pertenencia a grupos y la contención, para que un solo servicio consistente pueda responder «¿puede esta persona hacerle esto a este objeto?» para miles de millones de objetos.

## Problema

Estás construyendo un producto de colaboración en documentos. Las reglas que esperan las personas usuarias:

- Quien crea un documento es su dueño. Los dueños pueden editar y compartir.
- Cualquiera con quien se comparta un documento como editor puede editar; como lector, puede ver.
- Los documentos viven en carpetas. Cualquiera que pueda ver una carpeta puede ver todo lo que contiene, a cualquier profundidad.
- Los documentos se pueden compartir con un equipo. Los equipos contienen personas usuarias y otros equipos.
- Quienes administran una organización pueden ver todo en su organización.

Intentas con [Control de acceso basado en roles](../control-de-acceso-basado-en-roles/): los roles son globales («editor») pero estos permisos son por objeto. Los roles por objeto pronto significan un rol por cada documento. Intentas con listas de control de acceso en cada documento: entonces mover una carpeta significa reescribir las ACL de diez mil descendientes, y añadir a Bob al equipo de Finanzas significa actualizar cada documento compartido con Finanzas. Intentas con [Control de acceso basado en atributos](../control-de-acceso-basado-en-atributos/): una política como «la persona está en algún equipo que está en la lista de compartidos de alguna carpeta ancestro» se convierte en consultas recursivas enterradas en el código de la aplicación, duplicadas en la aplicación web, el indexador de búsqueda y la API móvil, cada una con bugs ligeramente distintos.

Los permisos son un grafo. Necesitas un modelo que guarde el grafo y responda preguntas de alcanzabilidad sobre él.

## Contexto y fuerzas

- **Los permisos se asocian a objetos individuales,** y puede haber miles de millones.
- **Herencia por contención.** Las carpetas, los proyectos y las organizaciones transmiten permisos a lo que contienen.
- **Los grupos se anidan.** Los equipos contienen equipos, y compartir con un equipo debe seguir de inmediato los cambios de membresía.
- **Muchos servicios necesitan la misma respuesta.** El editor, el índice de búsqueda, las notificaciones, las exportaciones y la API pública necesitan decisiones consistentes.
- **Latencia.** Una página puede necesitar docenas de verificaciones; cada una debe tardar milisegundos.
- **Consistencia.** Si Alice quita a Bob de un documento y después añade un párrafo confidencial, Bob no debe ver el párrafo. El artículo de Zanzibar llama a esto el problema del «nuevo enemigo».
- **Listado.** Las personas usuarias quieren «todos los documentos compartidos conmigo», que es la dirección inversa de una verificación.

## Solución

Modela los datos de autorización como **tuplas de relación**, `object#relation@subject`, donde el sujeto es una persona usuaria o un **conjunto de usuarios** (userset) como `team:finance#member` (todos los miembros del equipo de Finanzas). Declara un **esquema** (configuración de namespaces) que diga, para cada tipo de objeto, qué relaciones existen y cómo se calculan los permisos a partir de ellas:

- **Relaciones directas**: `doc:q3-plan#editor@user:alice`.
- **Relaciones calculadas**: `viewer` incluye a todos los que son `editor`.
- **De tupla a conjunto de usuarios (herencia)**: los `viewer` de un documento incluyen a los `viewer` de su carpeta `parent`.
- **Operaciones de conjuntos**: unión y, en algunos sistemas, intersección y exclusión («lectores excepto personas bloqueadas»).

Una **verificación** es un [recorrido de grafo](https://en.wikipedia.org/wiki/Graph_traversal): ¿algún camino lleva del recurso y el permiso a la persona usuaria? Una consulta de **listado** o **expansión** recorre el grafo en la otra dirección.

Los participantes son:

- **Almacén de tuplas**: persiste las tuplas de relación, con versiones o marcas de tiempo para la consistencia.
- **Esquema**: las reglas que convierten las relaciones en permisos.
- **Motor de verificación**: evalúa el esquema sobre las tuplas, con caché y límites de profundidad.
- **Escritores**: el código de la aplicación que registra relaciones cuando las personas comparten, mueven, se unen o se van.
- **[Punto de aplicación de políticas](../punto-de-aplicación-de-políticas/)**: llama a la verificación antes de cada operación.

## Estructura

```mermaid
flowchart LR
    alice((user:alice)) -- member --> fin[team:finance]
    bob((user:bob)) -- editor --> doc[doc:q3-plan]
    fin -- "viewer (via team:finance#member)" --> folder[folder:finance]
    folder -- parent --> doc
    carol((user:carol)) -- owner --> doc
    doc -. "viewer = owner ∪ editor ∪ direct viewer ∪ parent#viewer" .-> rule[schema]
```

Para verificar si Alice puede ver el plan del Q3, el motor aplica el esquema de `doc#viewer`: busca a Alice como dueña, editora o lectora directa del documento, después sigue `parent` hasta la carpeta de Finanzas y verifica `folder#viewer`. Esa relación incluye el conjunto de usuarios `team:finance#member`, y Alice es miembro. Existe un camino, así que la respuesta es sí. Quitar a Alice del equipo rompe el camino, y cada documento al que se llegaba por él pasa a ser invisible para ella de inmediato.

## Ejemplo

Este esbozo en TypeScript implementa un motor pequeño al estilo Zanzibar: tuplas, un esquema con relaciones calculadas y heredadas, y una verificación con protección contra ciclos y un límite de profundidad. Un sistema de producción añade persistencia, índices, caché y tokens de consistencia.

```typescript
type ObjectRef = `${string}:${string}`;      // "doc:q3-plan"
type SubjectRef = ObjectRef | `${ObjectRef}#${string}`; // "user:alice" or "team:finance#member"

interface Tuple {
  object: ObjectRef;
  relation: string;
  subject: SubjectRef;
}

type Rewrite =
  | { kind: "this" }                                  // direct tuples on this relation
  | { kind: "computed"; relation: string }            // another relation on the same object
  | { kind: "tupleToUserset"; via: string; relation: string }; // follow "via", check relation there

type Schema = Record<string, Record<string, readonly Rewrite[]>>; // type -> relation -> union of rewrites

export class RelationshipStore {
  private readonly byObjectRelation = new Map<string, Set<SubjectRef>>();

  write(tuple: Tuple): void {
    const key = `${tuple.object}#${tuple.relation}`;
    const set = this.byObjectRelation.get(key) ?? new Set<SubjectRef>();
    set.add(tuple.subject);
    this.byObjectRelation.set(key, set);
  }

  delete(tuple: Tuple): void {
    this.byObjectRelation.get(`${tuple.object}#${tuple.relation}`)?.delete(tuple.subject);
  }

  subjects(object: ObjectRef, relation: string): ReadonlySet<SubjectRef> {
    return this.byObjectRelation.get(`${object}#${relation}`) ?? new Set();
  }
}

export class PermissionChecker {
  constructor(
    private readonly schema: Schema,
    private readonly store: RelationshipStore,
    private readonly maxDepth = 25,
  ) {}

  check(object: ObjectRef, relation: string, user: ObjectRef): boolean {
    return this.visit(object, relation, user, 0, new Set());
  }

  private visit(object: ObjectRef, relation: string, user: ObjectRef, depth: number, seen: Set<string>): boolean {
    if (depth > this.maxDepth) throw new Error(`Relationship graph too deep at ${object}#${relation}`);
    const key = `${object}#${relation}`;
    if (seen.has(key)) return false; // cycle: this branch adds nothing new
    seen.add(key);

    const type = object.slice(0, object.indexOf(":"));
    const rewrites = this.schema[type]?.[relation];
    if (!rewrites) throw new Error(`Unknown relation ${type}#${relation}`);

    for (const rewrite of rewrites) {
      switch (rewrite.kind) {
        case "this":
          for (const subject of this.store.subjects(object, relation)) {
            if (subject === user) return true;
            if (subject.includes("#")) {
              const [setObject, setRelation] = subject.split("#") as [ObjectRef, string];
              if (this.visit(setObject, setRelation, user, depth + 1, seen)) return true;
            }
          }
          break;
        case "computed":
          if (this.visit(object, rewrite.relation, user, depth + 1, seen)) return true;
          break;
        case "tupleToUserset":
          for (const linked of this.store.subjects(object, rewrite.via)) {
            if (this.visit(linked as ObjectRef, rewrite.relation, user, depth + 1, seen)) return true;
          }
          break;
      }
    }
    return false;
  }
}
```

El esquema y el uso para el producto de documentos:

```typescript
const schema: Schema = {
  user: {},
  team: { member: [{ kind: "this" }] },
  org: { admin: [{ kind: "this" }] },
  folder: {
    org: [{ kind: "this" }],
    parent: [{ kind: "this" }],
    editor: [{ kind: "this" }, { kind: "tupleToUserset", via: "parent", relation: "editor" }],
    viewer: [
      { kind: "this" },
      { kind: "computed", relation: "editor" },
      { kind: "tupleToUserset", via: "parent", relation: "viewer" },
      { kind: "tupleToUserset", via: "org", relation: "admin" },
    ],
  },
  doc: {
    parent: [{ kind: "this" }],
    owner: [{ kind: "this" }],
    editor: [
      { kind: "this" },
      { kind: "computed", relation: "owner" },
      { kind: "tupleToUserset", via: "parent", relation: "editor" },
    ],
    viewer: [
      { kind: "this" },
      { kind: "computed", relation: "editor" },
      { kind: "tupleToUserset", via: "parent", relation: "viewer" },
    ],
  },
};

const store = new RelationshipStore();
const authz = new PermissionChecker(schema, store);

// Written by application code when users create, share, move, and join.
store.write({ object: "team:finance", relation: "member", subject: "user:alice" });
store.write({ object: "folder:finance", relation: "viewer", subject: "team:finance#member" });
store.write({ object: "folder:finance", relation: "org", subject: "org:acme" });
store.write({ object: "doc:q3-plan", relation: "parent", subject: "folder:finance" });
store.write({ object: "doc:q3-plan", relation: "owner", subject: "user:carol" });
store.write({ object: "doc:q3-plan", relation: "editor", subject: "user:bob" });
store.write({ object: "org:acme", relation: "admin", subject: "user:dana" });

console.log(authz.check("doc:q3-plan", "viewer", "user:alice")); // true, via team and folder
console.log(authz.check("doc:q3-plan", "editor", "user:alice")); // false
console.log(authz.check("doc:q3-plan", "viewer", "user:dana"));  // true, org admin via folder
console.log(authz.check("doc:q3-plan", "editor", "user:carol")); // true, owner implies editor

store.delete({ object: "team:finance", relation: "member", subject: "user:alice" });
console.log(authz.check("doc:q3-plan", "viewer", "user:alice")); // false
```

La aplicación nunca contiene una regla como «quienes ven una carpeta pueden ver sus documentos». Escribe los hechos conforme ocurren y hace preguntas. Mover un documento es un cambio de una tupla (su `parent`), sin importar a cuántas personas afecte ese movimiento.

## Cuándo usarlo

- Las personas usuarias comparten objetos individuales con otras personas, equipos o enlaces, como en editores de documentos, almacenamiento de archivos, alojamiento de código y herramientas de proyectos.
- Los permisos se heredan a través de jerarquías de contención como organización, proyecto, carpeta y archivo.
- Los grupos se anidan y cambian a menudo, y el acceso debe seguir de inmediato los cambios de membresía.
- Muchos servicios deben dar la misma respuesta, así que quieres un solo servicio de autorización con un solo esquema.
- Necesitas tanto «¿puede la persona U acceder al objeto O?» como «¿a qué objetos puede acceder U?» a partir de los mismos datos.

## Cuándo no usarlo

- El acceso sigue unas pocas funciones de trabajo sin compartir por objeto. El [Control de acceso basado en roles](../control-de-acceso-basado-en-roles/) es más simple.
- Las decisiones dependen sobre todo de propiedades del recurso y del contexto (importe, clasificación, hora, dispositivo). El [Control de acceso basado en atributos](../control-de-acceso-basado-en-atributos/) lo expresa directamente; muchos sistemas ReBAC añaden condiciones sobre atributos para el resto.
- No puedes mantener el almacén de tuplas sincronizado con la fuente de verdad. Un grafo de relaciones desactualizado concede acceso que el producto cree revocado.
- Una aplicación pequeña donde «dueño o compartido con» es un solo join de SQL indexado. Un servicio de autorización completo es mucha infraestructura para eso.
- El recurso debería llevar su propia autoridad, como un enlace que cualquiera puede abrir. Eso está más cerca de la [Seguridad basada en capacidades](../seguridad-basada-en-capacidades/) o de una [Clave de valet](../clave-de-valet/).

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Modela de forma natural lo compartido, los grupos y la contención | Requiere un servicio y un almacén de datos dedicados y de alta disponibilidad |
| Una respuesta consistente en todos los servicios | Las tuplas duplican hechos de la base de datos de la aplicación; las escrituras dobles pueden divergir |
| Los cambios de membresía y de jerarquía surten efecto de inmediato | Los grafos profundos o anchos encarecen las verificaciones sin una caché cuidadosa |
| Admite tanto verificaciones como listados inversos | La consistencia (el problema del «nuevo enemigo») necesita tokens de snapshot o un mecanismo parecido |
| El esquema es pequeño y revisable | Las condiciones contextuales (hora, importe) encajan mal sin extensiones |

La tensión central está entre la centralización y la localidad. Un servicio central de relaciones le da a cada superficie del producto la misma respuesta y hace inmediata la revocación, pero pasa a ser una dependencia en la ruta crítica de cada solicitud, y sus datos deben mantenerse sincronizados con los registros propios de la aplicación. Zanzibar lo resuelve con replicación global, caché agresiva y tokens de consistencia (llamados zookies) que permiten que un cliente pida una respuesta al menos tan reciente como una escritura dada. Los sistemas más pequeños suelen aceptar un desfase acotado en las lecturas y exigir verificaciones frescas solo después de escrituras que cambian permisos.

## Notas de implementación

- **Mantén pequeño el esquema.** Unos pocos tipos de relación por tipo de objeto, con permisos calculados a partir de ellos, son más fáciles de razonar que docenas de relaciones directas.
- **Escribe las tuplas en la misma transacción que el cambio de dominio** cuando el almacén vive en tu base de datos, o usa una bandeja de salida cuando es un servicio separado, para que lo compartido y los permisos no diverjan.
- **Prepárate para el problema del nuevo enemigo.** Después de revocar un acceso, cualquier lectura posterior debe usar un snapshot al menos tan reciente como la revocación.
- **Acota la búsqueda.** Impón una profundidad máxima y detecta ciclos, como hace el ejemplo, y alerta sobre esquemas que producen caminos profundos.
- **Precalcula donde convenga.** El índice Leopard de Zanzibar aplana la membresía de grupos muy anidada; una [Vista materializada](../vista-materializada/) de «documentos visibles para la persona» sirve para las páginas de listado.
- **Filtra los resultados de búsqueda después de recuperarlos o con campos de ACL precalculados.** Preguntarle al servicio de autorización por cada uno de 10 000 resultados es demasiado lento; filtra después página por página o indexa la visibilidad.
- **Acota por inquilino.** Prefija los identificadores de objeto con el inquilino, o usa almacenes separados, para que un bug en el esquema no pueda conectar a dos clientes (ver [Multitenencia](../multitenencia/)).

## Usos conocidos

- Google Zanzibar da autorización a Google Drive, YouTube, Calendar, Cloud y Maps, como se describe en su artículo de USENIX ATC de 2019.
- OpenFGA, un proyecto de la Cloud Native Computing Foundation que empezó en Auth0, implementa un modelo inspirado en Zanzibar.
- SpiceDB de AuthZed es una base de datos de código abierto inspirada en Zanzibar, con un lenguaje de esquemas y tokens de consistencia.
- Ory Keto implementa tuplas de relación al estilo Zanzibar.
- Las redes sociales aplican reglas de relaciones como «los amigos de amigos pueden ver esta publicación», el escenario en el que se propuso el término por primera vez.

## Patrones relacionados

- [Control de acceso basado en roles](../control-de-acceso-basado-en-roles/): ReBAC puede expresar RBAC (un rol es una relación con un objeto organización) pero añade relaciones por objeto y herencia.
- [Control de acceso basado en atributos](../control-de-acceso-basado-en-atributos/): decide con predicados sobre atributos en lugar de caminos en un grafo; los híbridos añaden condiciones de atributos a las relaciones.
- [Punto de aplicación de políticas](../punto-de-aplicación-de-políticas/): donde las aplicaciones llaman a la API de verificación.
- [Seguridad basada en capacidades](../seguridad-basada-en-capacidades/): la autoridad viaja con una referencia en lugar de buscarse en un grafo central.
- [Vista materializada](../vista-materializada/): índices inversos precalculados para listar lo que una persona puede ver.
- [Multitenencia](../multitenencia/): el aislamiento de inquilinos debe diseñarse en los identificadores de objeto y en los esquemas.
- [Principio de mínimo privilegio](../principio-de-mínimo-privilegio/): compartir por objeto permite que las personas concedan exactamente el acceso que necesita quien colabora.

## Referencias y lecturas adicionales

- Ruoming Pang, Ramón Cáceres, Mike Burrows y otros, «Zanzibar: Google's Consistent, Global Authorization System», 2019 USENIX Annual Technical Conference. <https://www.usenix.org/conference/atc19/presentation/pang>
- Carrie E. Gates, «Access Control Requirements for Web 2.0 Security and Privacy», IEEE Web 2.0 Privacy and Security Workshop, 2007.
- Philip W. L. Fong, «Relationship-Based Access Control: Protection Model and Policy Language», Proceedings of the First ACM Conference on Data and Application Security and Privacy (CODASPY), 2011.
- Documentación de OpenFGA. <https://openfga.dev/>
- AuthZed, documentación de SpiceDB. <https://authzed.com/docs>
- OWASP, «Authorization Cheat Sheet», OWASP Cheat Sheet Series. <https://cheatsheetseries.owasp.org/cheatsheets/Authorization_Cheat_Sheet.html>
- Wikipedia, «Relationship-based access control». <https://en.wikipedia.org/wiki/Relationship-based_access_control>
