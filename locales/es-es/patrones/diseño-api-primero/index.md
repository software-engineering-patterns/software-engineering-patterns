---
title: Diseño API primero
slug: diseño-api-primero
category: api-design
kind: pattern
summary: Diseña, revisa y publica el contrato legible por máquinas de una API antes de escribir el código que lo implementa o lo consume, y trata ese contrato como la fuente de verdad.
aliases:
  - Diseño contrato primero
  - Desarrollo de APIs con diseño primero
  - API-First Design
  - Contract-First Design
  - Design-First API Development
tags:
  - openapi
  - contracts
  - api-governance
  - code-generation
related:
  - contratos-dirigidos-por-el-consumidor
  - versionado-de-api
  - diseño-orientado-a-recursos
  - detalles-del-problema
  - lenguaje-publicado
  - servicio-de-host-abierto
  - lector-tolerante
  - federación-de-esquemas
---
# Diseño API primero

## Resumen

El diseño API primero hace del contrato de la API el primer artefacto de una funcionalidad, no un subproducto de la implementación. Escribes el contrato en un lenguaje de descripción legible por máquinas como la [OpenAPI Specification](https://en.wikipedia.org/wiki/OpenAPI_Specification), lo revisas con las personas que lo van a consumir, lo pasas por un linter contra guías compartidas y solo entonces generas a partir de él los tipos, los mocks y la documentación. Proveedores y consumidores construyen en paralelo contra el mismo documento, y las verificaciones automáticas mantienen honesta la implementación.

## También conocido como

Diseño contrato primero (Contract-First Design), desarrollo de APIs con diseño primero (Design-First API Development). «Contrato primero» es el término más antiguo, de la época de SOAP y WSDL; «diseño primero» se usa a menudo para contrastar con «código primero», donde la descripción se genera a partir del código anotado del servidor.

## Intención

Hacer de la interfaz una decisión de diseño deliberada que los consumidores puedan ver, discutir y usar para construir antes de que exista cualquier implementación, para que la API sirva a las personas que la llaman en lugar de reflejar los detalles internos del servicio que la responde.

## Problema

Una empresa de software de citas para clínicas está construyendo un nuevo servicio de citas. El equipo de backend empieza a programar el lunes. Modela la base de datos, escribe los gestores y añade anotaciones para que un framework pueda generar un documento OpenAPI. Tres semanas después publica el documento.

Ahora salen a la luz los problemas. El equipo móvil necesitaba buscar horarios libres por clínica y especialidad; la API solo lista las citas por paciente. Las fechas se devuelven como cadenas de hora local sin desfase, que el front end no puede ubicar en un calendario entre zonas horarias. Los errores son una mezcla de mensajes de texto simple y JSON improvisado. Los nombres de los campos filtran la base de datos: `appt_dt`, `prov_fk`. El equipo de integraciones con socios, que estaba esperando la API, descubre que crear una cita no es seguro de reintentar.

Cada corrección es ahora un cambio incompatible en código que ya está probado y medio desplegado. El equipo móvil ha estado construyendo contra un mock escrito a mano que no coincide con la realidad, así que su trabajo también necesita rehacerse. El documento generado describe con precisión lo que hace el servicio, pero nadie decidió nunca lo que debería hacer.

## Contexto y fuerzas

- **Las interfaces sobreviven a las implementaciones.** Una vez que los consumidores externos dependen de una API, su forma es cara de cambiar, mientras que el código detrás se puede reescribir con libertad.
- **Los consumidores saben lo que necesitan.** Las personas que llaman a la API entienden sus casos de uso mejor que las personas que la implementan, pero los flujos de código primero las escuchan al final.
- **Los equipos quieren trabajar en paralelo.** Los equipos de front end, móvil y de socios no deberían esperar a que se termine un backend para poder empezar.
- **La consistencia importa a escala.** Una organización con 200 APIs quiere que todas paginen, se versionen e informen de los errores de la misma forma.
- **Los documentos se desvían.** Una especificación que nadie verifica contra el servicio en ejecución pronto describe una API que no existe.
- **El diseño lleva tiempo.** Revisar un contrato por adelantado retrasa la primera línea de código y puede sentirse como ceremonia para endpoints pequeños e internos.

## Solución

Invierte el orden habitual. El contrato va primero, en un [lenguaje de descripción de interfaces](https://en.wikipedia.org/wiki/Interface_description_language) estándar (OpenAPI para las APIs HTTP, AsyncAPI para las orientadas a eventos, GraphQL SDL o Protocol Buffers para otras). Todo lo demás se deriva de él o se verifica contra él.

Un flujo de trabajo típico:

1. **Diseña** el contrato a partir de los casos de uso de los consumidores: recursos, operaciones, esquemas de petición y respuesta, formatos de error y requisitos de seguridad.
2. **Revísalo** como un pull request, con los consumidores como revisores. Aquí es donde se discuten los nombres, la paginación y la idempotencia, mientras los cambios todavía no cuestan nada.
3. **Pásalo por el linter** de forma automática contra las guías de APIs de la organización, para que una máquina haga cumplir las reglas de estilo y las revisiones puedan centrarse en el significado.
4. **Haz un mock** a partir de él. Un servidor mock generado a partir del contrato permite que los consumidores se integren desde el primer día.
5. **Genera** a partir de él los tipos, los SDKs de cliente y los stubs del servidor, para que ningún lado copie a mano los nombres de los campos.
6. **Verifica** que la implementación cumpla: valida las peticiones y las respuestas contra el contrato en las pruebas, y haz fallar el build ante cualquier desviación.
7. **Evoluciónalo** bajo control de cambios: una herramienta de diferencias señala los cambios incompatibles antes de que se fusionen.

Los participantes son:

- **Contrato de la API**: la descripción legible por máquinas, versionada en el control de código fuente. Es la única fuente de verdad.
- **Guías de APIs**: las reglas de diseño de la organización (nombres, errores, paginación, versionado), idealmente codificadas como reglas de linter.
- **Proveedor**: el equipo que implementa la API, que construye contra los tipos de servidor generados.
- **Consumidores**: los equipos cliente y los socios, que construyen contra los clientes generados y el mock.
- **Cadena de herramientas**: linter, servidor mock, generador de código, detector de cambios incompatibles y ejecutor de pruebas de contrato, todos guiados por el contrato.

El cambio importante es tanto social como técnico. El contrato pasa a ser el lugar donde se encuentran el proveedor y el consumidor, y las herramientas evitan que ese punto de encuentro se desvíe.

## Estructura

```mermaid
flowchart TD
    UseCases[Consumer use cases] --> Contract[OpenAPI contract in Git]
    Guidelines[API guidelines as lint rules] --> Lint{Lint and review}
    Contract --> Lint
    Lint -->|approved| Mock[Mock server]
    Lint -->|approved| Gen[Generated types and clients]
    Lint -->|approved| Docs[Reference documentation]
    Gen --> Provider[Provider implementation]
    Gen --> Consumer[Consumer applications]
    Mock --> Consumer
    Provider --> Verify{Contract tests in CI}
    Contract --> Verify
```

Los casos de uso y las guías alimentan el contrato. El linter y la revisión lo controlan. Una vez aprobado, el contrato se reparte en un mock, código generado y documentación, así que los consumidores empiezan de inmediato. La implementación del proveedor se verifica contra el mismo contrato en la integración continua, lo que cierra el ciclo: el documento no puede afirmar algo que el servicio no hace.

## Ejemplo

Aquí hay un fragmento del contrato de citas, escrito antes de que exista cualquier gestor. Fija los formatos de hora, hace que la creación sea segura de reintentar con una clave de idempotencia y usa [Detalles del problema](../detalles-del-problema/) para los errores.

```yaml
openapi: 3.1.0
info: { title: Scheduling API, version: 1.0.0 }
paths:
  /appointments:
    post:
      operationId: createAppointment
      parameters:
        - { name: Idempotency-Key, in: header, required: true, schema: { type: string } }
      requestBody:
        required: true
        content:
          application/json:
            schema: { $ref: "#/components/schemas/NewAppointment" }
      responses:
        "201":
          description: Booked
          content:
            application/json:
              schema: { $ref: "#/components/schemas/Appointment" }
        "409":
          description: Slot no longer available
          content:
            application/problem+json:
              schema: { $ref: "#/components/schemas/Problem" }
components:
  schemas:
    NewAppointment:
      type: object
      required: [slotId, patientId]
      properties:
        slotId: { type: string }
        patientId: { type: string }
        reason: { type: string, maxLength: 500 }
    Appointment:
      type: object
      required: [id, slotId, patientId, startsAt, status]
      properties:
        id: { type: string }
        slotId: { type: string }
        patientId: { type: string }
        startsAt: { type: string, format: date-time }
        status: { type: string, enum: [booked, canceled] }
    Problem:
      type: object
      required: [type, title, status]
      properties:
        type: { type: string }
        title: { type: string }
        status: { type: integer }
        detail: { type: string }
```

Ejecutar `npx openapi-typescript scheduling.yaml -o src/generated/scheduling.ts` convierte el contrato en tipos de TypeScript. El consumidor usa un cliente tipado pequeño, así que una ruta mal escrita, un encabezado faltante o una forma de cuerpo equivocada son un error de compilación:

```typescript
// booking-client.ts (consumer side)
import createClient from "openapi-fetch";
import type { components, paths } from "./generated/scheduling";

type Appointment = components["schemas"]["Appointment"];

const scheduling = createClient<paths>({ baseUrl: "https://api.clinic.example.com/v1" });

export async function bookSlot(slotId: string, patientId: string): Promise<Appointment | "slot-taken"> {
  const { data, error, response } = await scheduling.POST("/appointments", {
    params: { header: { "Idempotency-Key": crypto.randomUUID() } },
    body: { slotId, patientId, reason: "Annual checkup" },
  });

  if (data) return data; // typed as Appointment
  if (response.status === 409) return "slot-taken";
  throw new Error(`Booking failed: ${error?.title ?? response.statusText}`);
}
```

El proveedor implementa la operación contra los mismos tipos generados. Si el contrato cambia y el gestor ya no coincide, se rompe el build del proveedor, no producción:

```typescript
// create-appointment.ts (provider side)
import type { components, paths } from "./generated/scheduling";

type CreateOp = paths["/appointments"]["post"];
type NewAppointment = CreateOp["requestBody"]["content"]["application/json"];
type Created = CreateOp["responses"][201]["content"]["application/json"];
type Problem = components["schemas"]["Problem"];

type HandlerResult =
  | { status: 201; body: Created }
  | { status: 409; body: Problem };

interface SlotRepository {
  reserve(slotId: string, patientId: string, idempotencyKey: string):
    Promise<{ ok: true; appointmentId: string; startsAt: Date } | { ok: false }>;
}

export function makeCreateAppointment(slots: SlotRepository) {
  return async (input: NewAppointment, idempotencyKey: string): Promise<HandlerResult> => {
    const result = await slots.reserve(input.slotId, input.patientId, idempotencyKey);
    if (!result.ok) {
      return {
        status: 409,
        body: { type: "https://api.clinic.example.com/problems/slot-taken", title: "Slot no longer available", status: 409 },
      };
    }
    return {
      status: 201,
      body: {
        id: result.appointmentId,
        slotId: input.slotId,
        patientId: input.patientId,
        startsAt: result.startsAt.toISOString(), // the contract demands RFC 3339, so convert explicitly
        status: "booked",
      },
    };
  };
}
```

Mientras el proveedor todavía escribe el repositorio, el equipo móvil apunta su aplicación a un servidor mock generado a partir del mismo archivo (por ejemplo Prism, que se ejecuta como `prism mock scheduling.yaml`), que devuelve respuestas de ejemplo y rechaza las peticiones que violan el esquema. En la CI, un linter como Spectral verifica el contrato contra las reglas de la empresa (IDs de operación presentes, rutas en kebab-case, Detalles del problema para cada 4xx), y una prueba de contrato envía peticiones reales al proveedor y valida cada respuesta contra el documento.

## Cuándo usarlo

- La API va a tener consumidores fuera del equipo que la implementa: otros equipos, aplicaciones móviles, socios o el público.
- Varios equipos necesitan construir en paralelo, y esperar un backend terminado haría secuencial el trabajo.
- Tu organización publica muchas APIs y quiere nombres, errores, paginación y seguridad consistentes.
- Quieres clientes y SDKs generados en varios lenguajes a partir de una sola definición.
- La API es un producto por derecho propio, donde su diseño es parte de lo que juzgan los clientes.
- Estás reemplazando o dividiendo un sistema y quieres acordar la nueva interfaz antes de que empiece la migración, como en una [Aplicación higuera estranguladora](../aplicación-higuera-estranguladora/).

## Cuándo no usarlo

- Un endpoint privado que usa solo el propio front end del mismo equipo, desplegado junto con él, donde un flujo de código primero con documentación generada es más rápido y suficientemente bueno.
- Prototipos desechables cuyo propósito es descubrir cómo debería ser la API. Diseña el contrato una vez que el prototipo te haya enseñado algo.
- Cuando nadie va a mantener las verificaciones del contrato. Un documento de diseño primero sin pruebas de conformidad se convierte en ficción en cuestión de meses, lo que es peor que no tener documento.
- Cuando tu pila ya hace del código el contrato con seguridad de tipos completa de punta a punta (por ejemplo un monorepo de TypeScript que usa tipos compartidos entre el cliente y el servidor), y no existe ningún consumidor externo.
- Como sustituto de hablar con los consumidores. Un contrato perfectamente pasado por el linter pero diseñado de forma aislada repite el error del código primero un paso antes.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Los consumidores le dan forma a la API antes de que sea caro cambiarla | Arranque más lento: el diseño y la revisión ocurren antes de programar |
| El trabajo de front end, de socios y de backend avanza en paralelo | Los lenguajes de descripción son verbosos y tienen una curva de aprendizaje |
| APIs consistentes entre equipos mediante reglas de linter compartidas | Los generadores varían en calidad y pueden producir código incómodo |
| Los tipos, los mocks, los SDKs y la documentación salen de una sola fuente | Requiere herramientas en la CI para evitar desviaciones entre el contrato y el código |
| Los cambios incompatibles son visibles en un diff antes de fusionar | Puede deslizarse hacia un gran diseño por adelantado para endpoints internos simples |
| El contrato es un artefacto revisable para la seguridad y la gobernanza | Algún comportamiento (orden, límites de tasa, consistencia) es difícil de expresar en un esquema |

La tensión central está entre decidir pronto y aprender tarde. El diseño API primero te pide comprometerte con una interfaz antes de haber construido nada, que es justo cuando los consumidores todavía pueden influir en ella de forma barata. También es cuando menos sabes de las restricciones de la implementación. Los equipos que lo hacen bien mantienen pequeño el primer contrato, marcan las primeras operaciones como experimentales y usan el mock para obtener retroalimentación real rápido. Los equipos que lo hacen mal sostienen meses de reuniones de diseño y producen una especificación perfecta para una API que nadie ha probado. Mantén el contrato como la fuente de verdad, pero deja que cambie rápido hasta que el primer consumidor externo dependa de él.

## Notas de implementación

- **Diseño primero frente a código primero es un espectro.** Algunos equipos escriben el contrato a mano; otros escriben primero código anotado pero revisan el contrato generado antes de fusionar cualquier lógica de los gestores. Lo que importa es que el contrato se revise antes de salir, y que un solo artefacto tenga la autoridad.
- **Codifica tus guías.** Las guías publicadas como las RESTful API Guidelines de Zalando o las Microsoft REST API Guidelines son buenos puntos de partida. Convierte las reglas en verificaciones de linter, o no se van a seguir.
- **Detecta los cambios incompatibles de forma mecánica.** Compara el contrato en cada pull request. Quitar un campo, endurecer la validación o añadir un parámetro obligatorio debería fallar a menos que el cambio vaya acompañado de una versión nueva (consulta [Versionado de API](../versionado-de-api/)) y de un plan de deprecación.
- **Prueba la conformidad en ambas direcciones.** Valida las respuestas reales del proveedor contra el contrato, y valida también las peticiones de los consumidores. Para la vista del consumidor sobre la compatibilidad, añade [Contratos dirigidos por el consumidor](../contratos-dirigidos-por-el-consumidor/), que capturan lo que de verdad usa cada consumidor.
- **Recuerda que los clientes van a leer con indulgencia.** Anima a los consumidores a ser [Lectores tolerantes](../lector-tolerante/) que ignoren los campos desconocidos, para que los cambios aditivos sigan sin romper nada.
- **Incluye ejemplos.** Los ejemplos en el contrato alimentan al servidor mock y a la documentación, y a menudo son la parte más leída de la referencia de la API.
- **Usa el lenguaje correcto para el estilo.** OpenAPI encaja con el [Diseño orientado a recursos](../diseño-orientado-a-recursos/) sobre HTTP; AsyncAPI describe canales de mensajes; GraphQL SDL cumple el mismo papel en la [Federación de esquemas](../federación-de-esquemas/), donde los esquemas de los subgrafos se revisan antes de escribir los resolvers.

## Usos conocidos

- Zalando publica sus RESTful API Guidelines, que establecen un principio de API primero y exigen que las APIs se definan en OpenAPI y se revisen antes de la implementación.
- La OpenAPI Initiative, un proyecto de la Linux Foundation, mantiene la OpenAPI Specification, el formato de contrato más usado para las APIs HTTP.
- La API Design Guide de Google y las API Improvement Proposals (AIPs) definen primero las APIs en Protocol Buffers y generan a partir de ellas los clientes y la documentación.
- Las herramientas construidas alrededor de la práctica incluyen Stoplight Spectral (linter), Prism (mocks), openapi-typescript y OpenAPI Generator (generación de código), y Swagger UI y Redoc (documentación).

## Patrones relacionados

- [Contratos dirigidos por el consumidor](../contratos-dirigidos-por-el-consumidor/): el diseño API primero pone por adelantado el contrato del proveedor; los contratos dirigidos por el consumidor capturan aquello de lo que depende cada consumidor. Se complementan.
- [Versionado de API](../versionado-de-api/): cómo entregar los cambios incompatibles que revelan las diferencias del contrato.
- [Diseño orientado a recursos](../diseño-orientado-a-recursos/): un estilo de diseño para los recursos y los métodos que describe el contrato.
- [Detalles del problema](../detalles-del-problema/): un formato de error estándar que vale la pena fijar en el contrato desde el principio.
- [Lenguaje publicado](../lenguaje-publicado/): el patrón del diseño guiado por el dominio de un lenguaje compartido y documentado entre contextos; un contrato de API es una forma concreta de él.
- [Servicio de host abierto](../servicio-de-host-abierto/): un servicio que ofrece un protocolo bien definido a todos los consumidores, y el diseño API primero es una forma disciplinada de construirlo.
- [Lector tolerante](../lector-tolerante/): consumidores que ignoran lo que no necesitan, lo que mantiene seguros los cambios aditivos del contrato.
- [Federación de esquemas](../federación-de-esquemas/): aplica el pensamiento de diseño primero a los esquemas de subgrafos de GraphQL que se componen en un solo grafo.

## Referencias y lecturas adicionales

- OpenAPI Initiative, *OpenAPI Specification*, versión 3.1.0, 2021. <https://spec.openapis.org/oas/v3.1.0>
- Zalando SE, *Zalando RESTful API and Event Guidelines*. <https://opensource.zalando.com/restful-api-guidelines/>
- Arnaud Lauret, *The Design of Web APIs*, Manning, 2019. <https://www.manning.com/books/the-design-of-web-apis>
- James Higginbotham, *Principles of Web API Design: Delivering Value with APIs and Microservices*, Addison-Wesley, 2021. <https://www.informit.com/store/principles-of-web-api-design-delivering-value-with-9780137355631>
- Google, *API Design Guide*, documentación de Google Cloud. <https://cloud.google.com/apis/design>
- Microsoft, *Microsoft REST API Guidelines*, GitHub. <https://github.com/microsoft/api-guidelines>
- Microsoft, «Web API design best practices», Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/best-practices/api-design>
- Ian Robinson, «Consumer-Driven Contracts: A Service Evolution Pattern», martinfowler.com, 2006. <https://martinfowler.com/articles/consumerDrivenContracts.html>
- SmartBear, «Understanding the API-First Approach to Building Products», blog de Swagger. <https://swagger.io/blog/understanding-the-api-first-approach-to-building-products/>
- Stoplight, Spectral, un linter de APIs de código abierto. <https://github.com/stoplightio/spectral>
