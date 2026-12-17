---
title: Datos globales
slug: datos-globales
category: code-smells
kind: code-smell
summary: Datos que cualquier código en cualquier parte del programa puede leer y cambiar, así que no puedes saber quién los modificó, cuándo ni por qué.
aliases:
  - Variables globales
  - Estado global
  - Global Data
  - Global Variables
  - Global State
tags:
  - coupling
  - state
  - refactoring
  - testability
related:
  - encapsular-variable
  - datos-mutables
  - singleton
  - inyección-de-dependencias
  - almacenamiento-local-de-hilo
  - localizador-de-servicios
  - reemplazar-consulta-con-parámetro
  - lista-de-parámetros-larga
---
# Datos globales

## Resumen

Los datos globales son estado alcanzable desde cualquier lugar: una [variable global](https://en.wikipedia.org/wiki/Global_variable), un export mutable a nivel de módulo, un campo estático de una clase o un [Singleton](../singleton/) que expone campos escribibles. Cualquier línea de código los puede cambiar, y nada en el lenguaje te ayuda a encontrar qué línea lo hizo. En *Refactoring*, Fowler y Beck describen los datos globales como uno de los olores más penetrantes, y las advertencias son antiguas: William Wulf y Mary Shaw publicaron «Global Variable Considered Harmful» en 1973. El planteamiento de Fowler es sobre la dosis: un poco de datos globales hace poco daño, pero el daño crece mucho más rápido que la cantidad.

## Síntomas

- Declaraciones `let` a nivel de módulo, u objetos exportados cuyas propiedades se reasignan en tiempo de ejecución.
- Campos estáticos mutables en las clases, como `static current: User`.
- Un objeto `config`, `context`, `state` o `store` que se importa en todas partes y en el que se escribe desde varios lugares.
- Funciones cuyos resultados dependen de algo que no está en su lista de parámetros. Leer la firma no te dice qué necesitan.
- Pruebas que pasan solas pero fallan cuando se ejecutan juntas o en otro orden, porque una prueba dejó la global en un estado cambiado.
- Código de preparación en las pruebas que reinicia una docena de globales en `beforeEach`.
- Bugs de concurrencia que aparecen solo bajo carga: dos solicitudes sobrescriben el valor «actual» de la otra.
- «Buscar todas las referencias» de una sola variable devuelve docenas de archivos en módulos sin relación.

## Por qué perjudica

El problema central es que los datos globales rompen el vínculo entre la causa y el efecto. Cuando una función recibe un valor como parámetro, puedes seguir la pila de llamadas para ver de dónde vino. Cuando lee una global, el valor lo pudo haber puesto cualquier código que se ejecutó antes, en cualquier módulo, por cualquier ruta. Depurar se convierte en arqueología.

- **Acoplamiento escondido.** Cada lector y escritor de una global está acoplado a todos los demás, y el acoplamiento es invisible en las firmas. No puedes razonar sobre un módulo de forma aislada.
- **Dependencia del orden.** El código funciona solo si algún otro código se ejecutó antes para inicializar la global. Reordena el arranque, o llama a la función desde un punto de entrada nuevo, y se rompe.
- **Riesgos de concurrencia.** En los entornos de ejecución multihilo, las globales sin sincronizar causan [condiciones de carrera](https://en.wikipedia.org/wiki/Race_condition). JavaScript, con su único hilo, no es inmune: un `await` cede el control, y otra solicitud puede cambiar la global antes de que la primera continúe.
- **Dolor en las pruebas.** Las pruebas comparten la global, así que se filtran unas en otras. Ejecutar las pruebas en paralelo pasa a ser imposible o intermitente, y cada prueba tiene que acordarse de reiniciar estado que no tocó de forma obvia.
- **Resistencia al cambio.** Como cualquiera puede depender de una global, quitarla o cambiarle la forma significa auditar toda la base de código.

Las constantes son distintas. Una global que nunca cambia después del arranque, como un objeto de configuración congelado o una tabla de búsqueda, carga mucho menos riesgo, y por eso el olor [Datos mutables](../datos-mutables/) es la otra mitad de esta historia. Global y mutable juntos es la combinación peligrosa.

## Causas

- **Comodidad.** Un valor que necesitan muchas funciones, como la persona usuaria actual, el inquilino, la configuración regional o la conexión a la base de datos, es más fácil de guardar de forma global que de pasar de mano en mano.
- **Escapar de las listas de parámetros largas.** Los desarrolladores cansados de pasar los mismos cinco valores por cada capa los ponen en algún lugar global. Esto cambia un olor, la [Lista de parámetros larga](../lista-de-parámetros-larga/), por uno peor.
- **Singletons usados como registros de servicios.** El patrón [Singleton](../singleton/) garantiza una sola instancia; en la práctica a menudo se convierte en un punto de acceso global con estado mutable.
- **Valores predeterminados del framework y del lenguaje.** Los sistemas de módulos hacen trivialmente fácil crear estado de nivel superior. Algunos frameworks antiguos fomentaban objetos estáticos de «contexto actual».
- **Código que creció a partir de scripts.** Un script corto con unas cuantas variables de nivel superior se convierte en un servicio, y las variables se quedan.

## Ejemplo

Un servicio de facturación multiinquilino guarda el inquilino actual en una variable a nivel de módulo. Un middleware la fija al inicio de cada solicitud, y los repositorios la leen para acotar sus consultas.

```typescript
// tenant.ts
export let currentTenantId: string | null = null;

export function setCurrentTenant(tenantId: string): void {
  currentTenantId = tenantId;
}

// invoice-repository.ts
import { currentTenantId } from "./tenant";

export async function listOpenInvoices(db: Db): Promise<Invoice[]> {
  return db.query<Invoice>(
    "SELECT * FROM invoices WHERE tenant_id = $1 AND status = 'open'",
    [currentTenantId],
  );
}

// handler.ts
export async function handleListInvoices(request: Request, db: Db): Promise<Response> {
  setCurrentTenant(request.headers.get("x-tenant-id") ?? "");
  await auditLog.record("invoices.list", request); // awaits network I/O
  const invoices = await listOpenInvoices(db);
  return Response.json(invoices);
}
```

Con poco tráfico esto funciona. Con tráfico real, filtra datos entre clientes. La solicitud A fija el inquilino en `acme` y espera la escritura del log de auditoría. Mientras espera, llega la solicitud B y fija el inquilino en `globex`. La solicitud A continúa y lista las facturas de Globex. Node.js ejecuta JavaScript en un solo hilo, pero cada `await` es un punto donde se ejecutan otras solicitudes, así que un valor «actual» a nivel de módulo lo comparten todas las solicitudes en curso.

La corrección más segura es hacer explícita la dependencia: el repositorio recibe el inquilino como parámetro, así que su firma dice lo que necesita y ninguna solicitud puede ver el valor de otra. Esto es [Reemplazar consulta con parámetro](../reemplazar-consulta-con-parámetro/) aplicado a la lectura de una global.

```typescript
// invoice-repository.ts
export type TenantId = string & { readonly __brand: "TenantId" };

export class InvoiceRepository {
  constructor(private readonly db: Db) {}

  listOpen(tenantId: TenantId): Promise<Invoice[]> {
    return this.db.query<Invoice>(
      "SELECT * FROM invoices WHERE tenant_id = $1 AND status = 'open'",
      [tenantId],
    );
  }
}

// handler.ts
export function makeListInvoicesHandler(invoices: InvoiceRepository, audit: AuditLog) {
  return async (request: Request): Promise<Response> => {
    const tenantId = parseTenantId(request.headers.get("x-tenant-id"));
    if (!tenantId) return new Response("Missing tenant", { status: 400 });

    await audit.record("invoices.list", tenantId);
    return Response.json(await invoices.listOpen(tenantId));
  };
}

function parseTenantId(raw: string | null): TenantId | null {
  return raw && /^[a-z0-9-]{3,40}$/.test(raw) ? (raw as TenantId) : null;
}
```

La conexión a la base de datos, que antes se pasaba de forma descuidada, ahora llega por el constructor, que es la [Inyección de dependencias](../inyección-de-dependencias/) en su forma más simple. Las pruebas construyen un `InvoiceRepository` con un `Db` falso y no necesitan ninguna preparación global.

Algo de contexto sí es transversal: un ID de solicitud que debería llevar cada línea de log, o un contexto de trazas. Para eso, Node.js ofrece `AsyncLocalStorage`, que mantiene un valor separado por cada cadena de llamadas asíncronas. Envuélvelo para que el resto del código vea un accesor de solo lectura, no una variable, que es la refactorización [Encapsular variable](../encapsular-variable/).

```typescript
import { AsyncLocalStorage } from "node:async_hooks";

interface RequestContext {
  readonly requestId: string;
  readonly tenantId: TenantId;
}

const storage = new AsyncLocalStorage<RequestContext>();

export function runInRequestContext<T>(context: RequestContext, work: () => Promise<T>): Promise<T> {
  return storage.run(context, work);
}

export function currentRequestId(): string {
  return storage.getStore()?.requestId ?? "no-request";
}
```

Esto es el patrón de [Almacenamiento local de hilo](../almacenamiento-local-de-hilo/) adaptado al código asíncrono. Sigue siendo estado ambiental, así que resérvalo para el diagnóstico. La lógica de negocio, como acotar por inquilino, debería seguir recibiendo el inquilino como parámetro, donde quien lee y el verificador de tipos lo pueden ver.

## Refactorizaciones que ayudan

- [Encapsular variable](../encapsular-variable/): el primer movimiento de Fowler para los datos globales. Reemplaza el acceso directo con funciones, para que puedas encontrar cada lector y escritor, añadir validación, hacer imposibles las escrituras o registrarlas mientras averiguas quién depende de qué.
- [Reemplazar consulta con parámetro](../reemplazar-consulta-con-parámetro/): convierte la lectura escondida de una global dentro de una función en un parámetro explícito.
- [Mover función](../mover-función/) y [Mover campo](../mover-campo/): mueve los datos y el código que los usa a un solo módulo o clase, para que el alcance se reduzca de global a local.
- [Combinar funciones en clase](../combinar-funciones-en-clase/): agrupa las funciones que comparten una global en una clase que es dueña de los datos como un campo privado.
- [Eliminar método de asignación](../eliminar-método-de-asignación/): si el valor solo se tiene que fijar una vez al arrancar, quita la posibilidad de cambiarlo después.

## Cuándo usarlo

Tolerar datos globales es razonable cuando:

- Son de verdad constantes después del arranque: configuración congelada cargada una vez, una tabla de búsqueda, una expresión regular compilada. Hazlo explícito con `as const`, `readonly` u `Object.freeze`.
- Son un recurso de todo el proceso que de verdad tiene una sola instancia y ningún estado mutable visible para los llamadores, como un logger o un registro de métricas, y las pruebas lo pueden sustituir.
- Es un script o una herramienta de línea de comandos pequeña y de vida corta donde todo el programa te cabe en la cabeza.
- Una convención de la plataforma lo exige, como las variables de entorno, que son globales por naturaleza. Léelas una vez en el borde y pasa los valores hacia dentro.
- Es un contexto por solicitud deliberado y encapsulado ([Almacenamiento local de hilo](../almacenamiento-local-de-hilo/) o su equivalente asíncrono) usado para asuntos transversales como las trazas.

## Cuándo no usarlo

Quita o encapsula la global cuando:

- Es mutable y se escribe desde más de un lugar.
- Guarda valores por solicitud, por persona usuaria o por inquilino en un servidor que gestiona solicitudes concurrentes.
- Las pruebas interfieren entre sí a través de ella, o no pueden ejecutarse en paralelo por su culpa.
- La corrección depende del orden de inicialización.
- Es una frontera de seguridad, como la persona usuaria actual, el inquilino o el conjunto de permisos.
- No puedes decir, sin buscar, qué módulos escriben en ella.

## Patrones relacionados

- [Datos mutables](../datos-mutables/): los datos globales que nunca cambian son casi inofensivos; el peligro viene de combinar el alcance global con la mutación.
- [Singleton](../singleton/): un patrón que con frecuencia se convierte en datos globales con una clase alrededor.
- [Localizador de servicios](../localizador-de-servicios/) y [Registro](../registro/): puntos de búsqueda global de servicios; cargan el mismo coste de dependencias escondidas en una forma más leve.
- [Inyección de dependencias](../inyección-de-dependencias/): la alternativa habitual, pasar los colaboradores de forma explícita.
- [Almacenamiento local de hilo](../almacenamiento-local-de-hilo/): estado ambiental con alcance, un reemplazo controlado de las globales que deben ser por hilo o por solicitud.
- [Lista de parámetros larga](../lista-de-parámetros-larga/): el olor por el que la gente a menudo cambia los datos globales; un objeto parámetro o una clase resuelve los dos.
- [Encapsular variable](../encapsular-variable/): el primer paso para domar cualquier dato de uso extendido.

## Referencias y lecturas adicionales

- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, 2.ª edición, Addison-Wesley, 2018, capítulo 3, «Bad Smells in Code» (escrito con Kent Beck). <https://martinfowler.com/books/refactoring.html>
- W. Wulf y Mary Shaw, «Global Variable Considered Harmful», *ACM SIGPLAN Notices*, 1973.
- Martin Fowler, «Inversion of Control Containers and the Dependency Injection pattern», martinfowler.com, 2004. <https://martinfowler.com/articles/injection.html>
- Michael Feathers, *Working Effectively with Legacy Code*, Prentice Hall, 2004. Cubre cómo romper las dependencias del estado global y estático para poner el código bajo prueba.
- Steve McConnell, *Code Complete*, 2.ª edición, Microsoft Press, 2004.
- Documentación de Node.js, «Asynchronous context tracking» (`AsyncLocalStorage`). <https://nodejs.org/api/async_context.html>
- Martin Fowler, catálogo en línea de refactorizaciones. <https://refactoring.com/catalog/>
- Wikipedia, «Global variable». <https://en.wikipedia.org/wiki/Global_variable>
- Wikipedia, «Code smell». <https://en.wikipedia.org/wiki/Code_smell>
