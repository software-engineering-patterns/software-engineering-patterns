---
title: Valores predeterminados a prueba de fallos
slug: valores-predeterminados-a-prueba-de-fallos
category: security
kind: pattern
summary: Basa las decisiones de acceso en el permiso explícito en lugar de la exclusión, para que todo lo que no se otorgó, y cualquier error, termine en una denegación.
aliases:
  - Denegar por defecto
  - Fallar cerrado
  - Falla segura
  - Fail-Safe Defaults
  - Default Deny
  - Fail Closed
  - Fail Secure
tags:
  - security
  - access-control
  - authorization
  - saltzer-schroeder
related:
  - seguro-por-defecto
  - principio-de-mínimo-privilegio
  - mediación-completa
  - falla-rápido
  - degradación-elegante
  - alternativa-de-respaldo
  - punto-de-aplicación-de-políticas
  - validación-de-entradas
---
# Valores predeterminados a prueba de fallos

## Resumen

Los valores predeterminados a prueba de fallos significan que la respuesta predeterminada a «¿puede pasar esto?» es no. El acceso se otorga solo cuando una regla explícita lo permite; todo lo que no está en la lista, es desconocido o no se puede decidir, se niega. Cuando la propia comprobación de acceso se rompe, se rompe hacia la denegación, así que una caída, un tiempo de espera agotado o una configuración faltante cierran la puerta en lugar de abrirla.

## También conocido como

Denegar por defecto (Default Deny), fallar cerrado (Fail Closed), falla segura (Fail Secure). El término «lista de permitidos» (allowlist, antes «lista blanca») describe la misma postura aplicada a listas de valores permitidos.

## Intención

Hacer que los errores en una política de acceso aparezcan como denegaciones visibles y corregibles de solicitudes legítimas, en lugar de como permisos silenciosos a solicitudes ilegítimas.

## Problema

El portal de pacientes de una clínica tiene una función de autorización. Se escribió cuando el portal tenía tres tipos de personas usuarias, y tiene este aspecto: si la persona usuaria está suspendida, niega; si es recepcionista y trata de ver notas clínicas, niega; en cualquier otro caso, permite. Funciona, todas las pruebas pasan, y nadie vuelve a pensar en ella.

Después el producto crece. Se añade un nuevo rol de «contratista de facturación» para una firma externa. Se añade una nueva ruta `/lab-results`. Una integración con un socio introduce clientes de API que no tienen ningún rol. Ninguno de estos estaba en la mente de nadie cuando se escribió la lista de exclusiones, así que cada uno está permitido por defecto. El contratista puede leer resultados de laboratorio. Los clientes de API sin ningún rol pueden leer todo.

Un segundo error se esconde en el mismo código. El portal llama a un servicio externo de políticas para comprobar las banderas de consentimiento. Cuando a ese servicio se le agota el tiempo de espera, el código captura el error, lo registra y continúa, lo que significa que continúa «permitiendo». Una persona atacante que pueda hacer lento el servicio de políticas, o que simplemente espere una caída, obtiene acceso sin restricciones.

Ambos errores vienen de la misma decisión de diseño: la posición inicial del sistema era «sí», y sus reglas recortaban excepciones. Saltzer y Schroeder identificaron esto en 1975 y argumentaron que las decisiones de acceso deberían basarse en el permiso en lugar de en la exclusión. Su razonamiento era práctico: un error de diseño en un sistema basado en permisos tiende a rechazar acceso legítimo, algo que alguien notifica rápido; un error en un sistema basado en exclusiones tiende a permitir acceso ilegítimo, algo que nadie notifica en absoluto.

## Contexto y fuerzas

- **Los sistemas cambian más rápido que las políticas.** Aparecen constantemente nuevos roles, rutas, campos y tipos de clientes. Una lista de exclusiones no puede anticiparlos.
- **Los errores son normales.** A los servicios de políticas se les agota el tiempo de espera, los archivos de configuración no cargan y los tokens llegan malformados. Cada camino de error toma una decisión, la escribas o no.
- **Las denegaciones son visibles; los permisos no.** Una persona usuaria a la que se le negó algo por error se queja en minutos. Una persona atacante a la que se le permitió algo por error se queda callada.
- **La disponibilidad también importa.** Negarlo todo durante una caída puede ser un desastre en sí mismo, por ejemplo, un hospital que no puede leer los registros de alergias.
- **Las personas desarrolladoras optimizan para el camino feliz.** `catch (e) { log(e) }` parece inofensivo y en silencio convierte una comprobación en una operación que no hace nada.

## Solución

Estructura cada decisión de acceso para que «permitir» solo sea alcanzable mediante una coincidencia explícita y positiva, y todo otro camino, incluidos los errores, termine en «negar».

En concreto:

- **Enumera lo que está permitido.** Las tablas de rutas, los permisos de roles, los tipos de archivo aceptados, los algoritmos permitidos y los orígenes permitidos son listas de lo que se permite. Todo lo que no está en la lista se rechaza.
- **Haz que la ausencia de datos signifique «no».** Un rol faltante, un conjunto de permisos vacío, una bandera de configuración sin definir o un valor de enum no reconocido niegan.
- **Falla cerrado ante los errores.** Si la decisión no se puede tomar (tiempo de espera agotado, excepción, token que no se puede analizar), la respuesta es negar.
- **Decide fallar abierto de forma explícita, nunca por accidente.** Donde la disponibilidad deba ganar, deja esa decisión por escrito como una excepción con nombre y revisada, con controles compensatorios, como una pista de auditoría (consulta [Pista de auditoría](../pista-de-auditoría/)) y una alerta.

Los participantes son:

- **Política**: el conjunto de permisos explícitos. Su estado vacío lo niega todo.
- **Función de decisión**: evalúa una solicitud contra la política y devuelve permitir solo ante una coincidencia positiva.
- **Punto de aplicación**: llama a la función de decisión y trata todo resultado distinto de un permitir explícito como negar (consulta [Punto de aplicación de políticas](../punto-de-aplicación-de-políticas/)).
- **Gestor de errores**: convierte los fallos en el camino de decisión en denegaciones, con registro.

## Estructura

```mermaid
flowchart TD
    Request --> Known{"Route and action known?"}
    Known -- no --> Deny
    Known -- yes --> Decide["Evaluate explicit grants"]
    Decide -- error or timeout --> Deny
    Decide -- no matching grant --> Deny
    Decide -- explicit grant --> Allow
    Deny --> Log["Log decision"]
    Allow --> Log
```

Hay exactamente una flecha que entra a Allow, y requiere una coincidencia positiva. Cualquier otra arista, incluidas las que no planificaste, lleva a Deny. Esa forma es todo el patrón: el código que otorga acceso es pequeño y explícito, y todo lo demás es denegación por construcción.

## Ejemplo

El TypeScript de abajo muestra la autorización de la clínica reescrita con valores predeterminados a prueba de fallos. Usa una tabla de permisos explícita, trata las rutas y los roles desconocidos como negados, y falla cerrado cuando el servicio externo de consentimiento se porta mal.

```typescript
type Role = "patient" | "nurse" | "physician" | "receptionist" | "billing-contractor";
type Action = "read" | "write";
type ResourceKind = "appointments" | "clinical-notes" | "lab-results" | "invoices";

interface Subject { id: string; roles: readonly string[] } // raw strings: tokens may carry roles we do not know
interface Request { subject: Subject; action: Action; resource: ResourceKind; patientId: string }

type Decision = { allow: true } | { allow: false; reason: string };

const DENY = (reason: string): Decision => ({ allow: false, reason });

// Explicit grants. A role or resource that is not listed has no access.
const GRANTS: Readonly<Record<Role, Partial<Record<ResourceKind, readonly Action[]>>>> = {
  patient: { appointments: ["read", "write"], "lab-results": ["read"], invoices: ["read"] },
  nurse: { appointments: ["read", "write"], "clinical-notes": ["read"], "lab-results": ["read"] },
  physician: { appointments: ["read"], "clinical-notes": ["read", "write"], "lab-results": ["read", "write"] },
  receptionist: { appointments: ["read", "write"] },
  "billing-contractor": { invoices: ["read"] },
};

const KNOWN_ROLES = new Set<string>(Object.keys(GRANTS));

function roleGrants(subject: Subject, resource: ResourceKind, action: Action): boolean {
  return subject.roles
    .filter((r): r is Role => KNOWN_ROLES.has(r)) // unknown roles grant nothing
    .some((r) => GRANTS[r][resource]?.includes(action) ?? false);
}

interface ConsentService {
  hasConsent(patientId: string, subjectId: string, signal: AbortSignal): Promise<boolean>;
}

export class ClinicAuthorizer {
  constructor(private readonly consent: ConsentService, private readonly timeoutMs = 300) {}

  async decide(req: Request): Promise<Decision> {
    if (!roleGrants(req.subject, req.resource, req.action)) return DENY("no matching grant");

    // Patients may only see their own records.
    if (req.subject.roles.includes("patient") && req.subject.roles.length === 1) {
      return req.subject.id === req.patientId ? { allow: true } : DENY("not the patient's own record");
    }

    // Staff need recorded consent. Any failure to confirm consent is a denial.
    try {
      const ok = await this.consent.hasConsent(req.patientId, req.subject.id, AbortSignal.timeout(this.timeoutMs));
      return ok === true ? { allow: true } : DENY("no consent on record");
    } catch (error) {
      console.error("consent check failed; denying", { patientId: req.patientId, error });
      return DENY("consent service unavailable");
    }
  }
}
```

El punto de aplicación en la capa HTTP aplica la misma regla: solo una ruta listada en la tabla es alcanzable, y solo un `allow: true` explícito deja pasar la solicitud.

```typescript
interface HttpRequest { method: string; path: string; subject?: Subject }
interface HttpResponse { status: number; body: unknown }

const ROUTES: ReadonlyArray<{ method: string; pattern: RegExp; resource: ResourceKind; action: Action }> = [
  { method: "GET", pattern: /^\/patients\/([\w-]+)\/appointments$/, resource: "appointments", action: "read" },
  { method: "GET", pattern: /^\/patients\/([\w-]+)\/lab-results$/, resource: "lab-results", action: "read" },
  { method: "POST", pattern: /^\/patients\/([\w-]+)\/notes$/, resource: "clinical-notes", action: "write" },
  { method: "GET", pattern: /^\/patients\/([\w-]+)\/invoices$/, resource: "invoices", action: "read" },
];

export async function guard(
  req: HttpRequest,
  authorizer: ClinicAuthorizer,
  handler: (req: HttpRequest) => Promise<HttpResponse>,
): Promise<HttpResponse> {
  const route = ROUTES.find((r) => r.method === req.method && r.pattern.test(req.path));
  if (!route) return { status: 404, body: { error: "not found" } }; // unlisted routes do not exist
  if (!req.subject) return { status: 401, body: { error: "authentication required" } };

  const patientId = route.pattern.exec(req.path)![1];
  const decision = await authorizer.decide({ subject: req.subject, action: route.action, resource: route.resource, patientId });

  if (decision.allow !== true) return { status: 403, body: { error: "forbidden" } };
  return handler(req);
}
```

Unas cuantas decisiones pequeñas llevan el patrón. Los roles llegan como cadenas simples y se filtran contra `KNOWN_ROLES`, así que un token con un rol inventado el próximo año no otorga nada. La comparación es `ok === true` en lugar de veracidad, así que una respuesta rara como `"false"` o `{}` del servicio de consentimiento no cuenta como consentimiento. El bloque `catch` devuelve una denegación en lugar de seguir de largo. Y el enrutador trata las rutas no listadas como inexistentes, así que un endpoint de depuración olvidado es inalcanzable hasta que alguien lo añada a la tabla a propósito.

## Cuándo usarlo

- En toda decisión de autorización: rutas, registros, campos, acciones de administración, API internas.
- En la aceptación de entradas en las fronteras de confianza: tipos de archivo, tipos de contenido, conjuntos de caracteres, destinos de redirección y orígenes de intercambio de recursos de origen cruzado (CORS) permitidos.
- En la negociación criptográfica: acepta solo los algoritmos y las versiones de protocolo listados. El RFC 8725 recomienda que las bibliotecas de JSON Web Token (JWT) comprueben el algoritmo frente a una lista de permitidos, en parte por los ataques que usan el algoritmo `none`.
- En las políticas de red: firewalls y políticas de red de Kubernetes que niegan el tráfico a menos que una regla lo permita.
- En la configuración de funcionalidades de seguridad: una configuración faltante debería dejar activo el comportamiento protector.

## Cuándo no usarlo

- Cuando una decisión de fallar cerrado pone en mayor peligro la seguridad física que una de fallar abierto. Una puerta contra incendios que se cierra con llave cuando se va la luz puede matar personas; el acceso médico de emergencia puede necesitar un camino de «romper el cristal». Haz ese camino explícito, auditado y estrecho en lugar de hacer que todo el sistema falle abierto.
- Para funcionalidades que no son de seguridad donde una alternativa sensata sirve mejor a las personas usuarias, como las recomendaciones o la personalización. Ahí, la [Degradación elegante](../degradación-elegante/) y la [Alternativa de respaldo](../alternativa-de-respaldo/) son las herramientas correctas.
- Como razón para bloquearlo todo durante el diseño y otorgar ampliamente después «para que funcione». Un sistema de denegar por defecto con un permiso comodín es un sistema de exclusiones disfrazado.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Los roles, las rutas y los clientes nuevos no obtienen acceso hasta que alguien lo otorga | Cada nuevo uso legítimo necesita un permiso explícito |
| Los errores en la política aparecen como quejas, no como brechas | Las caídas en el camino de decisión se convierten en caídas de acceso |
| Las personas atacantes no pueden obtener acceso provocando errores o tiempos de espera agotados | Las comprobaciones que fallan cerrado pueden amplificar el fallo de una dependencia |
| El camino de permitir es pequeño y fácil de revisar | Las listas de permitidos necesitan mantenimiento a medida que evoluciona el uso legítimo |
| Apoya las auditorías: cada permiso está por escrito | Los equipos bajo presión pueden añadir permisos comodín amplios |

La tensión central está entre la seguridad y la disponibilidad. Fallar cerrado protege los datos y cuesta tiempo de servicio cuando el camino de decisión está enfermo. Trata el camino de decisión como infraestructura crítica: ejecuta el motor de políticas cerca de quien llama, guarda en caché las decisiones positivas recientes por un tiempo corto y acotado, y protégelo con tiempos de espera y un [Interruptor automático](../interruptor-automático/) que también falle cerrado. Donde la disponibilidad de verdad deba ganar, deja por escrito la excepción de fallar abierto, limítala al conjunto más estrecho de acciones y alerta cada vez que se use.

## Notas de implementación

- **Distínguelo de Seguro por defecto.** Los valores predeterminados a prueba de fallos son una propiedad de la lógica de decisión: sin coincidencia y ante errores, se niega. [Seguro por defecto](../seguro-por-defecto/) es una propiedad de un producto entregado: su configuración de fábrica es la segura. Se refuerzan mutuamente, y un producto puede tener una sin la otra.
- **Distínguelo de Falla rápido.** [Falla rápido](../falla-rápido/) trata de sacar a la luz los errores pronto en lugar de seguir en un mal estado. Los valores predeterminados a prueba de fallos tratan de hacia dónde va una decisión de seguridad cuando algo es desconocido o está roto. Fallar rápido al arrancar cuando falta el archivo de políticas es una buena forma de lograr fallar cerrado.
- **Cuidado con la veracidad.** En TypeScript y JavaScript, `if (result.denied)` permite cuando falta `denied`. Prueba en cambio el valor explícito de permitir.
- **Vigila los bloques catch.** Busca en tu base de código los gestores de errores alrededor de las llamadas de autorización y comprueba qué devuelve cada uno.
- **Usa los tipos para ayudarte.** Una unión `Decision` con una rama explícita `allow: true` hace incómodo devolver «permitir» por accidente.
- **Prueba lo desconocido.** Incluye pruebas para roles desconocidos, rutas desconocidas, tokens malformados y un servicio de decisión que lanza excepciones o se cuelga.
- **Combínalo con el mínimo privilegio.** Denegar por defecto te da un punto de partida vacío; el [Principio de mínimo privilegio](../principio-de-mínimo-privilegio/) mantiene pequeños los permisos que añades encima.

## Usos conocidos

- Los firewalls, por convención, terminan sus listas de reglas con una regla de «negar todo», y los grupos de seguridad de nube niegan el tráfico entrante a menos que una regla lo permita.
- Las políticas de red de Kubernetes cambian un pod a denegar por defecto en una dirección del tráfico en cuanto cualquier política lo selecciona.
- La política de mismo origen de los navegadores y CORS niegan las lecturas de origen cruzado a menos que el servidor permita explícitamente el origen.
- AWS IAM evalúa las solicitudes como negadas implícitamente a menos que una política las permita explícitamente, y una denegación explícita anula cualquier permiso.
- Content Security Policy permite que los sitios declaren las fuentes de scripts que permiten, bloqueando todo lo demás.

## Patrones relacionados

- [Seguro por defecto](../seguro-por-defecto/): la contraparte en la configuración del producto; entrégalo con las configuraciones protectoras activadas.
- [Principio de mínimo privilegio](../principio-de-mínimo-privilegio/): mantiene lo más pequeños posible los permisos explícitos que se añaden encima de denegar por defecto.
- [Mediación completa](../mediación-completa/): asegura que la comprobación de denegar por defecto se ejecute en cada acceso, no solo en el primero.
- [Punto de aplicación de políticas](../punto-de-aplicación-de-políticas/): el componente que debe tratar como negar todo lo que no sea un permitir explícito.
- [Validación de entradas](../validación-de-entradas/): aplica la misma postura de lista de permitidos a los datos.
- [Falla rápido](../falla-rápido/): un principio relacionado pero distinto sobre sacar a la luz los errores pronto.
- [Degradación elegante](../degradación-elegante/) y [Alternativa de respaldo](../alternativa-de-respaldo/): las opciones correctas para las funcionalidades que no son de seguridad, y las equivocadas para la autorización.

## Referencias y lecturas adicionales

- Jerome H. Saltzer y Michael D. Schroeder, «The Protection of Information in Computer Systems», *Proceedings of the IEEE*, 63(9), 1975. <https://doi.org/10.1109/PROC.1975.9939>
- Michael Howard y David LeBlanc, *Writing Secure Code*, 2.ª edición, Microsoft Press, 2002.
- John Viega y Gary McGraw, *Building Secure Software: How to Avoid Security Problems the Right Way*, Addison-Wesley, 2001.
- Yaron Sheffer, Dick Hardt y Michael B. Jones, «JSON Web Token Best Current Practices», RFC 8725, 2020. <https://www.rfc-editor.org/rfc/rfc8725>
- OWASP, «Authorization Cheat Sheet», OWASP Cheat Sheet Series. <https://cheatsheetseries.owasp.org/cheatsheets/Authorization_Cheat_Sheet.html>
- MITRE, «CWE-636: Not Failing Securely». <https://cwe.mitre.org/data/definitions/636.html>
- MITRE, «CWE-1188: Initialization of a Resource with an Insecure Default». <https://cwe.mitre.org/data/definitions/1188.html>
- Matt Bishop, *Computer Security: Art and Science*, 2.ª edición, Addison-Wesley, 2018.
- Wikipedia, «Saltzer and Schroeder's design principles». <https://en.wikipedia.org/wiki/Saltzer_and_Schroeder%27s_design_principles>
