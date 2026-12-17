---
title: Virtualización de servicios
slug: virtualización-de-servicios
category: testing
kind: pattern
summary: Reemplaza una dependencia real con una simulación a nivel de red que habla su protocolo, para que puedas probar contra ella cuando la real no está disponible, es costosa o es imposible de dirigir.
aliases:
  - Simulación de APIs
  - Servicio virtual
  - Stub a nivel de red
  - Service Virtualization
  - API Simulation
  - Virtual Service
  - Over-the-wire Stub
tags:
  - integration-testing
  - test-environments
  - microservices
  - http
related:
  - doble-de-prueba
  - stub-de-prueba
  - objeto-falso
  - contratos-dirigidos-por-el-consumidor
  - prueba-hermética
  - objeto-simulado
  - ingeniería-del-caos
  - pipeline-de-despliegue
---
# Virtualización de servicios

## Resumen

La virtualización de servicios levanta un sustituto de una dependencia real que escucha en un puerto de red real y responde peticiones de protocolo reales (HTTP, gRPC, mensajería) con respuestas grabadas o programadas. Tu sistema bajo prueba no puede notar la diferencia sin mirar de cerca. La usas para probar contra dependencias que no están disponibles, que son compartidas, lentas o caras por llamada, o que es imposible llevar a los estados incómodos que tus pruebas necesitan.

## También conocido como

Simulación de APIs (API simulation), servicio virtual (virtual service), stub a nivel de red (over-the-wire stub) y, en la documentación de las herramientas, «servidor HTTP simulado» (HTTP mock server) o «servidor stub» (stub server). La literatura empresarial más antigua también usa «virtualización de servicios» para los productos comerciales que simulan mainframes y brokers de mensajes.

## Intención

Desacoplar tus pruebas y tu entorno de desarrollo de la disponibilidad y el comportamiento de los servicios reales de los que dependes, sin dejar de ejercitar tu código de red real, la serialización, los timeouts y la gestión de errores.

## Problema

Tu servicio de pedidos llama a tres cosas por la red: un proveedor de pagos que cobra una comisión por cada transacción del sandbox y limita la tasa de las cuentas de prueba, un sistema de inventario del almacén que pertenece a otro equipo y que solo está operativo en horario laboral en su entorno de staging compartido, y una API de tarifas de envío cuyo sandbox devuelve las mismas tres tarifas sin importar lo que le mandes.

Tus pruebas de integración fallan cada noche porque el inventario de staging está caído. Nadie puede probar qué pasa cuando el proveedor de pagos tarda ocho segundos en responder, porque el sandbox siempre responde en 200 milisegundos. Nadie puede probar un `409 Conflict` del inventario, porque no puedes hacer que el sistema del otro equipo devuelva uno a voluntad. Quienes desarrollan desde un tren no pueden ejecutar la aplicación en absoluto.

Podrías reemplazar cada cliente con un [Doble de prueba](../doble-de-prueba/) dentro del proceso. Eso arregla la velocidad y el determinismo, pero se salta el cliente HTTP, el análisis del JSON, la política de reintentos, la configuración de timeouts y los ajustes de TLS: justo el código que se rompe en producción. Quieres algo intermedio: el código real del cliente hablando por un socket real con algo que tú controlas.

## Contexto y fuerzas

- **Fidelidad frente a control.** La dependencia real es la compañera de pruebas más fiel y la menos controlable. Un stub dentro del proceso es el más controlable y se salta por completo la capa de red.
- **Contención de entornos.** Los entornos de staging compartidos son escasos, intermitentes y están llenos de datos de otros equipos.
- **Coste y cuotas.** Algunos sandboxes de terceros cobran por llamada, limitan las claves de prueba o prohíben las pruebas de carga.
- **Estados difíciles de alcanzar.** Los timeouts, los errores `5xx`, las cargas útiles malformadas, las respuestas lentas que llegan a cuentagotas y los estados de negocio raros (tarjeta rechazada por fraude, artículo descontinuado) son lo que más necesitas probar y lo que menos quieren producir los sistemas reales.
- **Deriva.** Una simulación solo es tan buena como su última actualización. Cuando la API real cambia, la simulación sigue mintiendo con toda confianza.
- **Desarrollo en paralelo.** Los equipos a menudo necesitan construir contra una API que todavía no existe.

## Solución

Ejecuta un proceso que suplante a la dependencia a nivel de protocolo. Apunta tu sistema bajo prueba hacia él mediante configuración (una URL base, un nombre de host, la dirección de un broker), nunca cambiando código. El servicio virtual compara las peticiones entrantes con un conjunto de reglas y devuelve respuestas programadas, opcionalmente con retrasos, fallos o cambios de estado.

Los participantes son:

- **Sistema bajo prueba**: tu servicio, sin cambios, configurado con la dirección del servicio virtual.
- **Servicio virtual**: un servidor que habla el protocolo de la dependencia. Contiene comparadores de peticiones, plantillas de respuesta, estado opcional y un diario de peticiones.
- **Definiciones de simulación**: los datos que describen el comportamiento, idealmente guardados en el control de versiones. Vienen de tres fuentes: stubs escritos a mano, grabaciones de tráfico real o generación a partir de una especificación de API como OpenAPI.
- **Interfaz de control**: una API de administración que las pruebas usan para cargar escenarios, fijar estado («este SKU ahora está agotado»), inyectar fallos y leer el diario de peticiones recibidas para verificarlas.
- **Grabador** (opcional): un modo proxy que reenvía el tráfico a la dependencia real una vez y guarda los intercambios como nuevas definiciones de simulación.

El movimiento clave es que la frontera está en el cable, no en tu grafo de objetos. Todo lo que está de tu lado del cable, incluidos el pool de conexiones, la serialización y la gestión de timeouts, se ejecuta de verdad.

## Estructura

```mermaid
flowchart LR
    T[Test or developer] -->|load scenario, set state| A[Control API]
    T -->|drives| S[System under test]
    S -->|real HTTP| V[Virtual service]
    A --> V
    V --> M{Match request}
    M -->|matched| R[Scripted response, delay, or fault]
    M -->|no match| E[Explicit 501 and journal entry]
    V -. record mode .-> D[(Real dependency)]
    D -. saved exchanges .-> V
```

Una prueba primero le dice al servicio virtual qué escenario reproducir. Después ejercita el sistema bajo prueba de forma normal. Cada petición saliente llega al servicio virtual, que la compara con las reglas y responde. Las peticiones que no coinciden reciben un error ruidoso y distintivo en lugar de un valor predeterminado silencioso, así que los vacíos de la simulación aparecen como fallos y no como comportamiento confuso. Después de la prueba, el diario te permite afirmar sobre lo que tu servicio envió en realidad. En modo de grabación, el servicio virtual reenvía a la dependencia real y captura el intercambio para reproducirlo después.

## Ejemplo

Este es un servicio virtual de inventario pequeño pero completo, construido sobre el módulo `http` de Node. Admite comparación por método y ruta, estado por escenario, latencia, inyección de fallos y un diario. Las herramientas reales como WireMock o Mountebank hacen mucho más, pero la forma es la misma.

```typescript
import { createServer, type IncomingMessage, type Server } from "node:http";
import type { AddressInfo } from "node:net";

interface RecordedRequest { method: string; path: string; body: unknown; at: number }

interface StubRule {
  method: "GET" | "POST" | "PUT" | "DELETE";
  path: RegExp;
  respond: (match: RegExpMatchArray, body: unknown, state: Map<string, number>) => {
    status: number;
    body?: unknown;
    delayMs?: number;
    fault?: "reset"; // drop the connection without a response
  };
}

async function readJson(req: IncomingMessage): Promise<unknown> {
  const chunks: Buffer[] = [];
  for await (const chunk of req) chunks.push(chunk as Buffer);
  const raw = Buffer.concat(chunks).toString("utf8");
  return raw ? JSON.parse(raw) : undefined;
}

export class VirtualService {
  readonly journal: RecordedRequest[] = [];
  readonly state = new Map<string, number>();
  private rules: StubRule[] = [];
  private server?: Server;

  use(rules: StubRule[]): this {
    this.rules = rules;
    return this;
  }

  async start(port = 0): Promise<string> {
    this.server = createServer(async (req, res) => {
      const body = await readJson(req);
      const path = new URL(req.url ?? "/", "http://localhost").pathname;
      this.journal.push({ method: req.method ?? "GET", path, body, at: Date.now() });

      for (const rule of this.rules) {
        const match = req.method === rule.method ? path.match(rule.path) : null;
        if (!match) continue;
        const reply = rule.respond(match, body, this.state);
        if (reply.delayMs) await new Promise((r) => setTimeout(r, reply.delayMs));
        if (reply.fault === "reset") return req.socket.destroy();
        res.writeHead(reply.status, { "content-type": "application/json" });
        return res.end(reply.body === undefined ? "" : JSON.stringify(reply.body));
      }
      // Unmatched requests fail loudly so gaps in the simulation are visible.
      res.writeHead(501, { "content-type": "application/json" });
      res.end(JSON.stringify({ error: "no stub matched", method: req.method, path }));
    });
    await new Promise<void>((resolve) => this.server!.listen(port, resolve));
    const { port: bound } = this.server.address() as AddressInfo;
    return `http://127.0.0.1:${bound}`;
  }

  async stop(): Promise<void> {
    await new Promise<void>((resolve, reject) => this.server?.close((e) => (e ? reject(e) : resolve())));
  }
}
```

Un escenario es un conjunto reutilizable de reglas. Este modela los niveles de existencias con estado, así que una reserva de verdad descuenta existencias y una segunda reserva de la última unidad recibe un `409`.

```typescript
export function inventoryScenario(): StubRule[] {
  return [
    {
      method: "GET",
      path: /^\/v2\/stock\/([A-Z0-9-]+)$/,
      respond: ([, sku], _body, state) =>
        state.has(sku) ? { status: 200, body: { sku, available: state.get(sku) } } : { status: 404 },
    },
    {
      method: "POST",
      path: /^\/v2\/reservations$/,
      respond: (_m, body, state) => {
        const { sku, quantity } = body as { sku: string; quantity: number };
        const available = state.get(sku) ?? 0;
        if (quantity > available) return { status: 409, body: { code: "INSUFFICIENT_STOCK", available } };
        state.set(sku, available - quantity);
        return { status: 201, body: { reservationId: `res-${sku}-${available}`, sku, quantity } };
      },
    },
  ];
}

export function slowInventoryScenario(delayMs: number): StubRule[] {
  return inventoryScenario().map((rule) => ({
    ...rule,
    respond: (m, b, s) => ({ ...rule.respond(m, b, s), delayMs }),
  }));
}
```

La prueba controla el `InventoryClient` real, con su llamada real a `fetch` y su timeout real, contra el servicio virtual.

```typescript
import { test, before, after, beforeEach } from "node:test";
import assert from "node:assert/strict";

class InventoryUnavailableError extends Error {}

class InventoryClient {
  constructor(private readonly baseUrl: string, private readonly timeoutMs = 1_000) {}

  async reserve(sku: string, quantity: number): Promise<{ reservationId: string } | { outOfStock: true }> {
    let response: Response;
    try {
      response = await fetch(`${this.baseUrl}/v2/reservations`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ sku, quantity }),
        signal: AbortSignal.timeout(this.timeoutMs),
      });
    } catch (cause) {
      throw new InventoryUnavailableError("inventory did not answer", { cause });
    }
    if (response.status === 409) return { outOfStock: true };
    if (!response.ok) throw new InventoryUnavailableError(`inventory returned ${response.status}`);
    return (await response.json()) as { reservationId: string };
  }
}

const inventory = new VirtualService();
let baseUrl = "";

before(async () => { baseUrl = await inventory.start(); });
after(async () => { await inventory.stop(); });
beforeEach(() => {
  inventory.journal.length = 0;
  inventory.state.clear();
  inventory.state.set("LAMP-042", 1);
  inventory.use(inventoryScenario());
});

test("second reservation for the last unit reports out of stock", async () => {
  const client = new InventoryClient(baseUrl);
  assert.ok("reservationId" in (await client.reserve("LAMP-042", 1)));
  assert.deepEqual(await client.reserve("LAMP-042", 1), { outOfStock: true });
  assert.equal(inventory.journal.length, 2);
});

test("a slow inventory system surfaces as InventoryUnavailableError", async () => {
  inventory.use(slowInventoryScenario(1_500));
  const client = new InventoryClient(baseUrl, 300);
  await assert.rejects(client.reserve("LAMP-042", 1), InventoryUnavailableError);
});
```

La segunda prueba es la que no puedes escribir contra un sistema de staging real: demuestra que el timeout del cliente de verdad se dispara sobre un socket real. Un stub de `InventoryClient` dentro del proceso nunca ejercitaría ese código.

## Cuándo usarlo

- Una dependencia pertenece a otro equipo o a un tercero y a menudo no está disponible, es compartida o es lenta de reiniciar en los entornos de prueba.
- Las llamadas a la dependencia real cuestan dinero, consumen cuotas o tienen efectos secundarios que no puedes deshacer (enviar correos, cobrar tarjetas, registrar envíos).
- Necesitas probar a voluntad timeouts, reinicios de conexión, respuestas `5xx`, cargas útiles malformadas o estados de negocio raros.
- Quieres que quienes desarrollan ejecuten el servicio completo de forma local o sin conexión, sin una docena de servicios más.
- Estás construyendo contra una API que está especificada pero todavía no implementada.
- Ejecutas pruebas de rendimiento y necesitas una dependencia que responda con una latencia predecible, o que no se caiga bajo tu carga.

## Cuándo no usarlo

- Para las pruebas unitarias de tu propia lógica. Un [Stub de prueba](../stub-de-prueba/) o un [Objeto falso](../objeto-falso/) dentro del proceso es más rápido, más simple y no tiene puertos que administrar.
- Como tu única verificación de que tú y el proveedor están de acuerdo. Una simulación codifica tus suposiciones; usa [Contratos dirigidos por el consumidor](../contratos-dirigidos-por-el-consumidor/) o una ejecución periódica contra el sistema real para detectar la deriva.
- Cuando la dependencia real es barata, rápida y fácil de ejecutar en un contenedor (una base de datos, una caché, un broker). Ejecuta la real; simular PostgreSQL es una batalla perdida.
- Cuando el comportamiento de la dependencia es tan complejo y con tanto estado que la simulación se convertiría en una segunda implementación de ella que tendrías que mantener.
- Cuando nadie se va a encargar de actualizar las simulaciones conforme evoluciona la API real.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Ejercita tu código real de red, de serialización y de timeouts | Las simulaciones se alejan de la API real y pueden dar una falsa confianza |
| Hace reproducibles a voluntad los fallos y los estados raros | Otro proceso, otro puerto y otro conjunto de definiciones que ejecutar y mantener |
| Elimina la dependencia de entornos compartidos e intermitentes | Es fácil equivocarse de forma sutil con el comportamiento con estado |
| Evita los costes por llamada, las cuotas y los efectos secundarios irreversibles | El tráfico grabado puede capturar secretos o datos personales |
| Permite que los equipos construyan contra APIs que todavía no existen | Más lento que los dobles dentro del proceso, así que encaja peor en suites unitarias grandes |

La tensión central está entre la fidelidad y el mantenimiento. Una simulación delgada con un puñado de respuestas enlatadas es barata y se mantiene más o menos correcta; una simulación rica y con estado te permite probar más, pero se convierte en software que tienes que mantener sincronizado con el sistema de otra persona. Mantén las simulaciones tan delgadas como lo necesiten las pruebas, genéralas a partir de la especificación del proveedor o de grabaciones cuando puedas, y combínalas con pruebas de contrato para que la deriva se convierta en un build fallido y no un incidente en producción.

## Notas de implementación

- **Falla de forma ruidosa ante peticiones que no coinciden.** Devuelve un estado distintivo como `501` con los detalles de la petición, y haz fallar la prueba. Un valor predeterminado permisivo (`200` con un cuerpo vacío) esconde bugs.
- **Guarda las definiciones en el control de versiones** junto a las pruebas que las usan, y revisa sus cambios como si fueran código.
- **Limpia las grabaciones.** El tráfico grabado a menudo contiene tokens, números de tarjeta y datos personales. Censúralos antes de hacer commit, y nunca grabes contra producción con cuentas reales de clientes.
- **Vuelve a grabar o a verificar de forma programada.** Un trabajo nocturno que reproduce las peticiones contra el sandbox real y compara las respuestas detecta la deriva pronto.
- **Aísla por prueba.** Reinicia el estado y el diario entre pruebas, o arranca un servicio virtual por archivo de prueba en un puerto aleatorio (`listen(0)`), para que las pruebas puedan ejecutarse en paralelo. Así mantienes [herméticas](../prueba-hermética/) las suites.
- **Verifica con moderación.** El diario te permite afirmar sobre las llamadas salientes, lo cual es útil para verificaciones como «nunca cobramos dos veces». Afirmar sobre cada encabezado acopla las pruebas a detalles incidentales, la misma trampa que abusar de un [Objeto simulado](../objeto-simulado/).
- **Simula fallos a propósito.** La latencia, los reinicios y las respuestas parciales son baratos de añadir y prueban el código de resiliencia (timeouts, [Interruptor automático](../interruptor-automático/), [Reintento](../reintento/)) que de otra forma solo se ejecuta durante los incidentes. Provocar fallos parecidos contra producción es [Ingeniería del caos](../ingeniería-del-caos/), una actividad distinta y más arriesgada, con otro objetivo.
- **Ten presente la diferencia con los dobles de prueba.** El vocabulario de [Doble de prueba](../doble-de-prueba/) de Gerard Meszaros (stub, falso, simulado, espía) describe roles; un servicio virtual cumple esos roles a través de la red en lugar de dentro del proceso. Un servicio virtual que solo devuelve datos enlatados es un stub fuera del proceso; uno con comportamiento con estado es un falso fuera del proceso.

## Usos conocidos

- WireMock, originalmente una biblioteca de Java, se ejecuta como un servidor de simulación HTTP independiente con comparación de peticiones, plantillas, escenarios con estado, inyección de fallos y grabación y reproducción.
- Mountebank ofrece «impostores» para HTTP, HTTPS, TCP y SMTP, configurados mediante una API REST.
- Hoverfly es una herramienta de simulación basada en proxy, escrita en Go, con modos de captura y de simulación.
- Mock Service Worker intercepta las peticiones en navegadores y en Node.js; virtualiza a nivel de intercepción de peticiones y no en un puerto aparte.
- Los productos comerciales de proveedores como Broadcom (antes CA Technologies), Parasoft y Tricentis llevaron el término «virtualización de servicios» a las pruebas empresariales, sobre todo para dependencias de mainframe y de mensajería.

## Patrones relacionados

- [Doble de prueba](../doble-de-prueba/): la idea general; la virtualización de servicios es un doble de prueba que vive al otro lado de una conexión de red.
- [Stub de prueba](../stub-de-prueba/): el equivalente dentro del proceso de un servicio virtual que devuelve respuestas enlatadas.
- [Objeto falso](../objeto-falso/): el equivalente dentro del proceso de un servicio virtual con estado.
- [Objeto simulado](../objeto-simulado/): verifica interacciones; el diario de un servicio virtual ofrece una verificación parecida a posteriori.
- [Contratos dirigidos por el consumidor](../contratos-dirigidos-por-el-consumidor/): mantienen honestas las simulaciones verificando al proveedor contra las expectativas del consumidor.
- [Prueba hermética](../prueba-hermética/): los servicios virtuales son una forma común de hacer herméticas las pruebas sin renunciar al código de red real.
- [Ingeniería del caos](../ingeniería-del-caos/): inyecta fallos en sistemas de producción reales, mientras que la virtualización de servicios las inyecta en una prueba controlada.
- [Pipeline de despliegue](../pipeline-de-despliegue/): los servicios virtuales permiten que las primeras etapas del pipeline ejecuten pruebas de integración sin entornos compartidos.

## Referencias y lecturas adicionales

- Wikipedia, «Service virtualization». <https://en.wikipedia.org/wiki/Service_virtualization>
- Gerard Meszaros, *xUnit Test Patterns: Refactoring Test Code*, Addison-Wesley, 2007. La fuente del vocabulario de los dobles de prueba. <http://xunitpatterns.com/>
- Martin Fowler, «TestDouble», martinfowler.com, 2006. <https://martinfowler.com/bliki/TestDouble.html>
- Martin Fowler, «SelfInitializingFake», martinfowler.com, 2009. Describe el enfoque de grabar y después reproducir. <https://martinfowler.com/bliki/SelfInitializingFake.html>
- Toby Clemson, «Testing Strategies in a Microservice Architecture», martinfowler.com, 2014. <https://martinfowler.com/articles/microservice-testing/>
- Ian Robinson, «Consumer-Driven Contracts: A Service Evolution Pattern», martinfowler.com, 2006. <https://martinfowler.com/articles/consumerDrivenContracts.html>
- Jez Humble y David Farley, *Continuous Delivery: Reliable Software Releases through Build, Test, and Deployment Automation*, Addison-Wesley, 2010. Analiza los dobles de prueba para sistemas externos en las pruebas de aceptación.
- Documentación de WireMock. <https://wiremock.org/docs/>
- Documentación de Mock Service Worker. <https://mswjs.io/>
