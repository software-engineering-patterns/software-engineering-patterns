---
title: Esqueleto ambulante
slug: esqueleto-ambulante
category: organizational
kind: pattern
summary: Construye y despliega primero la porción de punta a punta más delgada posible de un sistema nuevo, conectando todas sus partes principales de arquitectura, antes de añadir funcionalidades reales.
aliases:
  - Hilo de acero
  - Hola mundo en producción
  - Walking Skeleton
  - Steel Thread
  - Hello World in Production
tags:
  - architecture
  - delivery
  - risk-reduction
  - continuous-delivery
related:
  - bala-trazadora
  - spike
  - producto-mínimo-viable
  - pipeline-de-despliegue
  - entrega-continua
  - prueba-de-humo
  - el-arquitecto-también-implementa
  - función-de-aptitud-de-arquitectura
---
# Esqueleto ambulante

## Resumen

Un esqueleto ambulante es una implementación diminuta de un sistema nuevo que realiza una función trivial de punta a punta, pasando por cada componente principal de la arquitectura, y que se construye, se prueba y se despliega de forma automática en un entorno parecido a producción. Casi no tiene funcionalidades, pero cada hueso está conectado y puede caminar. Alistair Cockburn le puso el nombre, y Steve Freeman y Nat Pryce lo hicieron el punto de partida del desarrollo guiado por pruebas para sistemas completos.

## También conocido como

Hilo de acero (Steel Thread, un término usado en algunas organizaciones para una porción delgada de punta a punta similar), hola mundo en producción (Hello World in Production). Está muy relacionado con una [Bala trazadora](../bala-trazadora/), pero no es lo mismo; consulta los patrones relacionados abajo.

## Intención

Sacar a la luz los riesgos de integración, infraestructura y despliegue al principio mismo de un proyecto, cuando son más baratos de corregir, y darle al equipo un camino automatizado a producción por el que pueda viajar cada funcionalidad posterior.

## Problema

Un equipo empieza a construir un sistema nuevo de gestión de citas para una cadena de clínicas. El plan es sensato: un front end web, un servicio de API, una base de datos PostgreSQL, una cola de mensajes que envía recordatorios mediante un proveedor de SMS y el despliegue en el clúster de Kubernetes de la empresa. Dividen el trabajo por capa. Dos desarrolladores construyen un modelo de dominio rico para las citas y la disponibilidad. Uno construye el front end contra respuestas simuladas. Uno escribe el worker de recordatorios. La infraestructura queda programada para «después, cuando haya algo que desplegar».

A las diez semanas, intentan juntarlo todo. La base de datos que da el equipo de plataforma ejecuta una versión mayor anterior a la que le falta una funcionalidad de la que depende el esquema. Las políticas de red del clúster bloquean que el worker llegue al proveedor de SMS, y cambiarlas necesita una revisión de seguridad con una cola de tres semanas. Los supuestos del front end sobre la autenticación no coinciden con el proveedor de identidad de la empresa. Nada se ejecutó nunca de punta a punta en un entorno real, así que cada uno de estos problemas se descubre a la vez, al final, cuando el calendario ya no tiene margen.

Nada del código era malo. El riesgo estaba en las conexiones entre los componentes y en el camino a producción, y esa es justo la parte que el equipo dejó para el final.

## Contexto y fuerzas

- **La integración es donde viven las sorpresas.** Los componentes que funcionan cada uno por separado a menudo fallan juntos.
- **La infraestructura tiene tiempos de espera.** Los entornos, las credenciales, las reglas de firewall y las aprobaciones pueden tardar semanas en arreglarse.
- **La arquitectura es una hipótesis.** Hasta que los datos fluyen por todas las partes, no sabes si el diseño funciona.
- **Las funcionalidades son lo que quieren las partes interesadas.** Dedicar las primeras semanas a la fontanería puede parecer falta de avance.
- **La automatización es más fácil al principio.** Añadir un pipeline de construcción y despliegue a un código grande existente es mucho más difícil que hacer crecer uno desde el primer día.
- **La estructura temprana moldea todo lo que viene después.** El aspecto que tenga la primera porción se convierte en la plantilla que copian los demás desarrolladores.

## Solución

Antes de construir cualquier funcionalidad real, construye la pieza de funcionalidad más pequeña que ejercite toda la arquitectura de punta a punta, y automatiza su construcción, sus pruebas y su despliegue. Para el sistema de citas eso podría ser: una página que te permita enviar una solicitud de cita, un endpoint de API que la guarde en la base de datos real, un mensaje en la cola real y un worker que registre (o envíe) un recordatorio. Despliégalo a un entorno parecido a producción mediante un pipeline automatizado, con una [prueba de punta a punta](https://en.wikipedia.org/wiki/End-to-end_testing) que demuestre que toda la cadena funciona.

El esqueleto es código de producción, no un prototipo. Lo conservas y lo haces crecer, funcionalidad por funcionalidad, añadiéndole carne a los huesos. Cockburn señala que el esqueleto no necesita usar la arquitectura final en cada detalle, pero sí debería enlazar entre sí los componentes principales de la arquitectura; conforme crece el sistema, la arquitectura y la funcionalidad evolucionan en paralelo.

Los participantes son:

- **Funcionalidad delgada de punta a punta**: deliberadamente trivial, elegida para tocar cada componente.
- **Componentes de arquitectura**: interfaz de usuario, servicios, almacén de datos, mensajería, integraciones externas; cada uno presente en su forma real más sencilla.
- **Construcción automatizada y [Pipeline de despliegue](../pipeline-de-despliegue/)**: compila, prueba y despliega en cada commit.
- **Prueba de aceptación de punta a punta**: ejercita la funcionalidad a través del sistema desplegado y falla si se rompe cualquier conexión.
- **Entorno objetivo**: lo más parecido a producción que puedas lograr, idealmente producción misma detrás de un indicador o sin tráfico público.

Freeman y Pryce, en *Growing Object-Oriented Software, Guided by Tests*, empiezan cada sistema nuevo así: la primera prueba de aceptación se ejecuta contra el sistema desplegado, así que no puede pasar hasta que exista el esqueleto ambulante. Escribir esa prueba primero saca a la luz las preguntas de infraestructura desde el primer día.

## Estructura

```mermaid
flowchart LR
    Dev[Commit] --> Pipe[Build, unit test, package]
    Pipe --> Deploy[Deploy to production-like environment]
    Deploy --> E2E[End-to-end test]
    subgraph Skeleton["Walking skeleton: one trivial request"]
        UI[Web page] --> API[API service]
        API --> DB[(Database)]
        API --> Q[[Message queue]]
        Q --> W[Reminder worker]
        W --> SMS[SMS provider sandbox]
    end
    E2E --> UI
    E2E -->|asserts reminder sent| W
```

Cada commit fluye por el pipeline hacia un entorno real. La prueba de punta a punta lleva una solicitud trivial por cada componente y verifica el otro extremo. Las funcionalidades posteriores reutilizan el mismo camino; el esqueleto gana carne, pero los huesos y el pipeline se quedan en su lugar.

## Ejemplo

Aquí está el lado de la API del esqueleto de citas en TypeScript. Acepta una solicitud de cita, la guarda en PostgreSQL, publica un mensaje de recordatorio y expone un endpoint de salud que verifica sus dependencias reales. La lógica del dominio es deliberadamente trivial; el punto es que cada conexión es real.

```typescript
import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import pg from "pg";

interface Queue {
  publish(topic: string, message: object): Promise<void>;
  ping(): Promise<boolean>;
}

interface AppointmentRequest {
  clinicId: string;
  patientPhone: string;
  startsAt: string; // ISO 8601
}

async function readJson(req: IncomingMessage): Promise<unknown> {
  const chunks: Buffer[] = [];
  for await (const chunk of req) chunks.push(chunk as Buffer);
  return JSON.parse(Buffer.concat(chunks).toString("utf8"));
}

function isAppointmentRequest(body: unknown): body is AppointmentRequest {
  const b = body as Partial<AppointmentRequest> | null;
  return typeof b?.clinicId === "string" && typeof b.patientPhone === "string" && !Number.isNaN(Date.parse(b.startsAt ?? ""));
}

function send(res: ServerResponse, status: number, body: object): void {
  res.writeHead(status, { "content-type": "application/json" }).end(JSON.stringify(body));
}

export function startSkeleton(db: pg.Pool, queue: Queue, port: number) {
  const server = createServer(async (req, res) => {
    try {
      if (req.method === "GET" && req.url === "/health") {
        const [dbOk, queueOk] = await Promise.all([
          db.query("SELECT 1").then(() => true, () => false),
          queue.ping(),
        ]);
        return send(res, dbOk && queueOk ? 200 : 503, { db: dbOk, queue: queueOk, version: process.env.GIT_SHA ?? "dev" });
      }

      if (req.method === "POST" && req.url === "/appointments") {
        const body = await readJson(req);
        if (!isAppointmentRequest(body)) return send(res, 400, { error: "invalid appointment request" });

        const { rows } = await db.query<{ id: string }>(
          "INSERT INTO appointments (clinic_id, patient_phone, starts_at) VALUES ($1, $2, $3) RETURNING id",
          [body.clinicId, body.patientPhone, body.startsAt],
        );
        const id = rows[0]!.id;
        await queue.publish("appointment-reminders", { appointmentId: id, phone: body.patientPhone, startsAt: body.startsAt });
        return send(res, 201, { id });
      }

      send(res, 404, { error: "not found" });
    } catch (err) {
      console.error(err);
      send(res, 500, { error: "internal error" });
    }
  });
  server.listen(port);
  return server;
}
```

La última etapa del pipeline ejecuta una prueba de punta a punta contra el entorno desplegado. Es la primera prueba que escribe el equipo, y se queda en la suite durante toda la vida del sistema como una [Prueba de humo](../prueba-de-humo/).

```typescript
import { test } from "node:test";
import assert from "node:assert/strict";

const BASE_URL = process.env.SKELETON_URL ?? "http://localhost:8080";
const SMS_SANDBOX_URL = process.env.SMS_SANDBOX_URL ?? "http://localhost:9090";

async function waitFor<T>(probe: () => Promise<T | undefined>, timeoutMs: number): Promise<T> {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    const value = await probe();
    if (value !== undefined) return value;
    await new Promise((r) => setTimeout(r, 500));
  }
  throw new Error(`Condition not met within ${timeoutMs} ms`);
}

test("an appointment request travels all the way to an SMS reminder", async () => {
  const health = await fetch(`${BASE_URL}/health`);
  assert.equal(health.status, 200, "deployed service and its dependencies are healthy");

  const phone = `+1555${Math.floor(Math.random() * 1e7).toString().padStart(7, "0")}`;
  const created = await fetch(`${BASE_URL}/appointments`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ clinicId: "clinic-001", patientPhone: phone, startsAt: "2027-01-15T09:30:00Z" }),
  });
  assert.equal(created.status, 201);

  const message = await waitFor(async () => {
    const res = await fetch(`${SMS_SANDBOX_URL}/messages?to=${encodeURIComponent(phone)}`);
    const messages = (await res.json()) as { to: string; body: string }[];
    return messages[0];
  }, 30_000);
  assert.match(message.body, /reminder/i);
});
```

La primera vez que esta prueba pasa contra el entorno real, el equipo demostró que la versión de la base de datos funciona, que las políticas de red permiten que el worker llegue al sandbox de SMS, que las credenciales están conectadas y que el pipeline despliega. Cada una de esas fue una sorpresa fatal para el proyecto en la versión de la historia de arriba.

## Cuándo usarlo

- Estás empezando un sistema nuevo, o un componente mayor nuevo, con varias partes de arquitectura que deben funcionar juntas.
- El despliegue, los entornos o las integraciones involucran a otros equipos o tiempos de espera largos.
- La arquitectura es nueva para el equipo o la organización y necesita validarse pronto.
- Quieres entrega continua desde el primer día en lugar de adaptarla después.
- Varios desarrolladores o equipos van a construir funcionalidades en paralelo y necesitan una base compartida que funcione sobre la cual construir.

## Cuándo no usarlo

- Estás añadiendo una funcionalidad a un sistema maduro que ya tiene un pipeline que funciona y una arquitectura establecida. El esqueleto ya existe.
- Todavía no sabes qué construir o si la tecnología central funciona siquiera. Haz un [Spike](../spike/) para responder esa pregunta primero; un esqueleto supone que tienes una arquitectura creíble que conectar.
- El trabajo es un experimento desechable o un script de una sola vez que nunca se va a desplegar ni mantener.
- La pregunta es si las personas usuarias quieren el producto, no si el sistema funciona. Eso pide un [Producto mínimo viable](../producto-mínimo-viable/), que puede ser mucho menos técnico que un esqueleto.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Los riesgos de integración y despliegue salen a la luz en los primeros días | Las primeras semanas muestran poco avance visible en funcionalidades |
| Existe un camino automatizado a producción desde el principio | Requiere acceso temprano a entornos e infraestructura |
| Cada funcionalidad posterior se entrega por una ruta probada | La estructura de la primera porción se copia, así que los atajos tempranos se propagan |
| La arquitectura se valida con código real, no con diagramas | Las pruebas de punta a punta son más lentas y pueden ser más difíciles de estabilizar |
| Los equipos en paralelo comparten una base que funciona | Puede tentar a los equipos a quedarse en el esqueleto y sobrediseñar la fontanería |

La tensión central está entre el avance visible y el riesgo invisible. Las partes interesadas ven funcionalidades; el esqueleto casi no entrega ninguna. Pero un proyecto que tiene funcionalidades y ningún camino probado a producción carga un riesgo escondido que se cobra en el peor momento. El esqueleto cambia un poco de avance visible temprano por retirar primero ese riesgo, y el intercambio casi siempre vale la pena cuando la arquitectura tiene más de una o dos piezas móviles.

## Notas de implementación

- **Mantén trivial la funcionalidad.** Si la primera porción necesita reglas de negocio reales, estás construyendo una funcionalidad, no un esqueleto. «Guardar una solicitud y enviar un mensaje» es más que suficiente.
- **Hazlo real.** Usa el motor de base de datos real, la cola real, el proveedor de identidad real, el destino de despliegue real. Un esqueleto construido sobre simulaciones no demuestra nada de la integración.
- **Automatiza el despliegue de inmediato.** Un esqueleto desplegado a mano es medio esqueleto. El pipeline es parte de él, idealmente alineado con las prácticas de [Entrega continua](../entrega-continua/).
- **Trátalo como código de producción.** Es la plantilla que otros van a copiar. Un arquitecto que lo construye junto al equipo, como en [El arquitecto también implementa](../el-arquitecto-también-implementa/), fija buenas convenciones pronto.
- **Añade barandillas pronto.** Una o dos primeras [funciones de aptitud de arquitectura](../función-de-aptitud-de-arquitectura/) (fronteras de módulos, un presupuesto de latencia) son baratas de añadir mientras el código es diminuto.
- **Conoce en qué se distingue de sus vecinos.** Un [Spike](../spike/) es investigación desechable. Una [Bala trazadora](../bala-trazadora/), de *The Pragmatic Programmer*, también se conserva y también es de punta a punta, pero su énfasis está en apuntar: disparar una porción que funcione para ver lo cerca que estás del blanco y ajustar. El énfasis del esqueleto ambulante está en conectar cada componente de la arquitectura y el camino de despliegue antes de las funcionalidades. En la práctica, un esqueleto ambulante a menudo es la primera bala trazadora.
- **Acota el tiempo.** De unos días a dos semanas es lo típico. Si lleva mucho más, la infraestructura te está diciendo algo importante.

## Usos conocidos

- Alistair Cockburn describe el esqueleto ambulante como una estrategia central en *Crystal Clear* y en sus otros escritos sobre los métodos Crystal.
- Steve Freeman y Nat Pryce construyen su ejemplo trabajado en *Growing Object-Oriented Software, Guided by Tests* empezando con un esqueleto ambulante y su primera prueba de punta a punta.
- Muchos equipos que empiezan servicios nuevos a partir de las plantillas del [Camino dorado](../camino-dorado/) de una plataforma en la práctica reciben un esqueleto ambulante generado para ellos: un servicio desplegable con un pipeline, verificaciones de salud y observabilidad ya conectados.

## Patrones relacionados

- [Bala trazadora](../bala-trazadora/): una porción de punta a punta que se conserva y se usa para dirigir el desarrollo; un esqueleto ambulante a menudo es la primera.
- [Spike](../spike/): exploración desechable para responder una pregunta; hazlo antes del esqueleto cuando la tecnología no está probada.
- [Producto mínimo viable](../producto-mínimo-viable/): pone a prueba la demanda del mercado; el esqueleto pone a prueba la viabilidad técnica.
- [Pipeline de despliegue](../pipeline-de-despliegue/): se construye como parte del esqueleto y se usa para todo lo que sigue.
- [Entrega continua](../entrega-continua/): el esqueleto la hace posible desde el primer commit.
- [Prueba de humo](../prueba-de-humo/): la prueba de punta a punta del esqueleto por lo general se convierte en la prueba de humo del sistema.
- [El arquitecto también implementa](../el-arquitecto-también-implementa/): construir el esqueleto es una tarea práctica natural para un arquitecto.
- [Función de aptitud de arquitectura](../función-de-aptitud-de-arquitectura/): barandillas que vale la pena añadir mientras el esqueleto es pequeño.

## Referencias y lecturas adicionales

- Alistair Cockburn, *Crystal Clear: A Human-Powered Methodology for Small Teams*, Addison-Wesley, 2004. Describe la estrategia del esqueleto ambulante.
- Steve Freeman y Nat Pryce, *Growing Object-Oriented Software, Guided by Tests*, Addison-Wesley, 2009. Capítulos sobre empezar con un esqueleto ambulante. <https://growing-object-oriented-software.com/>
- David Thomas y Andrew Hunt, *The Pragmatic Programmer: Your Journey to Mastery*, edición del 20.º aniversario, Addison-Wesley, 2019. Describe las balas trazadoras. <https://pragprog.com/titles/tpp20/the-pragmatic-programmer-20th-anniversary-edition/>
- Jez Humble y David Farley, *Continuous Delivery: Reliable Software Releases through Build, Test, and Deployment Automation*, Addison-Wesley, 2010.
- Ward Cunningham y colaboradores, «Walking Skeleton», WikiWikiWeb. <https://wiki.c2.com/?WalkingSkeleton>
- Wikipedia, «Alistair Cockburn». <https://en.wikipedia.org/wiki/Alistair_Cockburn>
