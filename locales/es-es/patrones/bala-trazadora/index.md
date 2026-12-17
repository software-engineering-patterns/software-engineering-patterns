---
title: Bala trazadora
slug: bala-trazadora
category: organizational
kind: pattern
summary: Construye primero un camino delgado y con calidad de producción a través de cada capa del sistema, mira dónde cae y ajusta tu puntería haciendo crecer ese código real.
aliases:
  - Código trazador
  - Desarrollo con balas trazadoras
  - Tracer Bullet
  - Tracer Code
  - Tracer Bullet Development
tags:
  - agile
  - incremental-delivery
  - architecture
  - risk-reduction
related:
  - esqueleto-ambulante
  - spike
  - producto-mínimo-viable
  - arquitectura-de-cortes-verticales
  - integración-continua
  - gran-diseño-por-adelantado
  - no-vas-a-necesitarlo
---
# Bala trazadora

## Resumen

Una bala trazadora es una pieza delgada de código real y con calidad de producción que recorre de punta a punta cada capa de un sistema nuevo: interfaz de usuario, API, lógica del dominio, almacenamiento y las integraciones externas. Hace muy poco, pero lo hace de verdad, así que puedes ver de inmediato si la arquitectura da en el blanco. Después conservas el código y lo engrosas, funcionalidad por funcionalidad, en lugar de desecharlo.

## También conocido como

Código trazador (Tracer Code), desarrollo con balas trazadoras (Tracer Bullet Development). Andrew Hunt y David Thomas introdujeron el término en *The Pragmatic Programmer*. La idea se solapa mucho con el [Esqueleto ambulante](../esqueleto-ambulante/) de Alistair Cockburn; las diferencias se tratan más abajo.

## Intención

Obtener una retroalimentación rápida y concreta sobre si las piezas de un sistema nuevo encajan y si el resultado es lo que quieren las personas usuarias, construyendo un camino estrecho pero genuino a través de todo el sistema antes de construir cualquier capa a fondo.

## Problema

Tu equipo está empezando una funcionalidad de seguimiento de envíos para una tienda en línea. Los clientes deberían poder abrir la página de un pedido y ver dónde está su paquete. El trabajo toca una página de React, un endpoint REST nuevo, una base de datos de pedidos, la API de seguimiento de una empresa de mensajería, una cola de mensajes para las actualizaciones de estado y un despliegue en un clúster nuevo.

El plan natural es dividir el trabajo por capa. Una persona diseña el esquema completo de la base de datos, otra escribe un cliente completo de la empresa de mensajería que cubre cada endpoint que ofrece, una tercera construye la interfaz con datos simulados. A las seis semanas integran. Ahí es cuando descubren que la empresa de mensajería devuelve marcas de tiempo sin zona horaria, que la cola entrega las actualizaciones en desorden, que la interfaz espera un campo que la API nunca da y que la política de red del clúster bloquea las llamadas salientes a la empresa de mensajería. Cada capa estaba terminada; el sistema no funciona. Peor aún, nadie le mostró nada a un cliente en seis semanas, así que tampoco sabes si «dónde está mi paquete» era siquiera la pregunta correcta.

La dificultad central es que estás disparando a oscuras. Los requisitos son vagos, las tecnologías son nuevas para el equipo y las interacciones entre los componentes son donde vive el riesgo real. Especificar todo por adelantado no elimina esa incertidumbre; solo retrasa el momento en que la descubres.

## Contexto y fuerzas

- **El riesgo de integración es la incógnita más grande.** Los componentes individuales por lo general se entienden. Cómo se comportan juntos, bajo condiciones de red reales, con formatos de datos reales, no.
- **Los requisitos son difusos.** Las personas usuarias a menudo no pueden decir lo que quieren hasta que ven algo funcionando.
- **El trabajo desechable es caro.** Los prototipos te enseñan cosas y después se descartan. Si el aprendizaje pudiera vivir en código que conservas, te ahorras el retrabajo.
- **Las partes interesadas quieren avance visible.** Un camino de punta a punta que funciona es mucho más convincente que un esquema terminado.
- **El código delgado puede seguir siendo buen código.** La calidad de producción significa pruebas, gestión de errores y logging, no completitud. Al principio quieres todo lo primero y casi nada de lo segundo.
- **El primer camino va a estar mal en algunas partes.** El enfoque solo funciona si el equipo acepta ajustar la puntería como algo normal, no como un fracaso.

## Solución

Hunt y Thomas toman la imagen de la artillería. Las balas trazadoras se cargan entre la munición ordinaria y brillan mientras vuelan, así que quien dispara ve dónde caen de verdad los tiros y corrige en tiempo real, en lugar de calcular todo de antemano (consulta [munición trazadora](https://en.wikipedia.org/wiki/Tracer_ammunition)). En el software, la trazadora es la primera pieza de código que conecta cada componente principal, usando las tecnologías reales y el destino de despliegue real.

Construye ese camino con estas reglas:

- **Toca cada capa.** La trazadora va del clic de la persona usuaria a la base de datos y al servicio externo, y de vuelta. Saltarse una capa anula el propósito, porque esa capa es donde espera la sorpresa.
- **Mantenla delgada, no falsa.** Implementa un escenario con un camino feliz, campos mínimos y algoritmos sencillos. Fija en el código lo que tengas que fijar, pero pon esos valores fijos detrás de las interfaces reales.
- **Escríbela con estándares de producción.** Pruebas, gestión de errores, logging estructurado y un pipeline de construcción real. Este código es el esqueleto que vas a hacer crecer, no un boceto.
- **Muéstrala y mídela.** Haz una demostración del camino a las personas usuarias, obsérvalo en un entorno real y reúne lo que aprendas.
- **Ajusta y engrosa.** Cambia las partes que fallaron. Después añade la siguiente funcionalidad extendiendo el camino, nunca construyendo uno paralelo.

Los participantes son:

- **El camino trazador**: la porción mínima de punta a punta a través de todos los componentes.
- **Fronteras de los componentes**: las interfaces entre las capas, que la trazadora ejercita y que se quedan en su lugar conforme crecen las implementaciones.
- **El bucle de retroalimentación**: demostraciones, pruebas automatizadas de punta a punta y telemetría de producción que te dicen dónde cayó el tiro.
- **El equipo**: elige a qué debería darle la siguiente ronda, en función de lo que reveló la anterior.

### En qué se distingue de sus vecinos

Un [Spike](../spike/) es código de investigación escrito para responder una pregunta y después desecharlo. Una bala trazadora se conserva. Un [Esqueleto ambulante](../esqueleto-ambulante/) es la primera bala trazadora vista desde la lente de la arquitectura y el despliegue: Cockburn hace énfasis en una función de punta a punta diminuta más la maquinaria de construcción y despliegue a su alrededor. El desarrollo con balas trazadoras es el hábito continuo de hacer crecer el sistema a lo largo de esos caminos y corregir la puntería después de cada uno. Un [Producto mínimo viable](../producto-mínimo-viable/) pone a prueba una hipótesis de negocio con clientes y puede no involucrar código en absoluto; una bala trazadora pone a prueba una hipótesis técnica y funcional y siempre involucra código real. Por último, *The Pragmatic Programmer* mismo advierte contra confundir el código trazador con el prototipado: un prototipo explora un aspecto de un sistema y es desechable, mientras que el código trazador es una parte real, aunque incompleta, del producto final.

## Estructura

```mermaid
flowchart LR
    UI[Order page] --> API[GET /orders/:id/tracking]
    API --> SVC[TrackingService]
    SVC --> DB[(Orders table)]
    SVC --> CARRIER[Carrier API adapter]
    CARRIER --> EXT[Carrier sandbox]
    TEST[End-to-end test] -. fires through .-> UI
    SVC -. logs and metrics .-> OBS[Observability]
```

La prueba de punta a punta dispara una solicitud a través de la página del pedido y el endpoint, que lee un pedido de la base de datos real y le pide un estado al sandbox de la empresa de mensajería. Cada flecha es una llamada real sobre el transporte real. Detrás de cada caja está la implementación más delgada que funciona: una empresa de mensajería, un campo de estado, sin caché. Los logs y las métricas muestran dónde da en el blanco y dónde falla, y la siguiente iteración engrosa la caja que resultó más débil.

## Ejemplo

Esta trazadora en TypeScript entrega el seguimiento de envíos para una empresa de mensajería, de punta a punta, usando el servidor HTTP integrado de Node y `fetch`. Las interfaces son las que el equipo espera conservar; las implementaciones son deliberadamente delgadas.

```typescript
import { createServer, type IncomingMessage, type ServerResponse } from "node:http";

// Domain types: start with the fields the first screen needs, nothing more.
export interface TrackingStatus {
  orderId: string;
  carrier: "acme-parcel";
  state: "label-created" | "in-transit" | "delivered" | "unknown";
  lastUpdatedAt: string; // ISO 8601, always UTC
}

export interface OrderRepository {
  findTrackingNumber(orderId: string): Promise<string | undefined>;
}

export interface CarrierClient {
  fetchStatus(trackingNumber: string): Promise<Omit<TrackingStatus, "orderId">>;
}

// Thin but real: talks to the actual database through a pooled client.
export class PgOrderRepository implements OrderRepository {
  constructor(private readonly db: { query(sql: string, args: unknown[]): Promise<{ rows: any[] }> }) {}

  async findTrackingNumber(orderId: string): Promise<string | undefined> {
    const { rows } = await this.db.query(
      "select tracking_number from orders where id = $1",
      [orderId],
    );
    return rows[0]?.tracking_number ?? undefined;
  }
}

// Thin but real: one carrier, one endpoint, explicit time zone handling.
export class AcmeParcelClient implements CarrierClient {
  constructor(private readonly baseUrl: string, private readonly apiKey: string) {}

  async fetchStatus(trackingNumber: string): Promise<Omit<TrackingStatus, "orderId">> {
    const response = await fetch(`${this.baseUrl}/v2/shipments/${encodeURIComponent(trackingNumber)}`, {
      headers: { authorization: `Bearer ${this.apiKey}` },
      signal: AbortSignal.timeout(3_000),
    });
    if (!response.ok) throw new Error(`carrier responded ${response.status}`);
    const body = (await response.json()) as { status: string; updated: string; tz_offset: string };
    return {
      carrier: "acme-parcel",
      state: mapAcmeState(body.status),
      // The tracer revealed that the carrier sends local time plus a separate offset.
      lastUpdatedAt: new Date(`${body.updated}${body.tz_offset}`).toISOString(),
    };
  }
}

function mapAcmeState(raw: string): TrackingStatus["state"] {
  switch (raw) {
    case "LBL": return "label-created";
    case "TRN": return "in-transit";
    case "DLV": return "delivered";
    default: return "unknown";
  }
}

export class TrackingService {
  constructor(private readonly orders: OrderRepository, private readonly carrier: CarrierClient) {}

  async statusFor(orderId: string): Promise<TrackingStatus | undefined> {
    const trackingNumber = await this.orders.findTrackingNumber(orderId);
    if (!trackingNumber) return undefined;
    const status = await this.carrier.fetchStatus(trackingNumber);
    return { orderId, ...status };
  }
}

export function trackingHandler(service: TrackingService) {
  return async (req: IncomingMessage, res: ServerResponse): Promise<void> => {
    const match = /^\/orders\/([\w-]+)\/tracking$/.exec(req.url ?? "");
    if (req.method !== "GET" || !match) {
      res.writeHead(404).end();
      return;
    }
    try {
      const status = await service.statusFor(match[1]);
      if (!status) {
        res.writeHead(404, { "content-type": "application/json" }).end('{"error":"no shipment"}');
        return;
      }
      res.writeHead(200, { "content-type": "application/json" }).end(JSON.stringify(status));
    } catch (error) {
      console.error(JSON.stringify({ event: "tracking.failed", orderId: match[1], error: String(error) }));
      res.writeHead(502, { "content-type": "application/json" }).end('{"error":"carrier unavailable"}');
    }
  };
}
```

El cableado y la prueba de punta a punta también son parte de la trazadora. La prueba se ejecuta en el pipeline contra una base de datos sembrada y el sandbox de la empresa de mensajería, así que cada commit vuelve a disparar la bala.

```typescript
import { test } from "node:test";
import assert from "node:assert/strict";
import pg from "pg";

test("an order with a shipment shows its tracking status end to end", async () => {
  const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL });
  await pool.query(
    "insert into orders (id, tracking_number) values ($1, $2) on conflict (id) do nothing",
    ["ord-1001", process.env.SANDBOX_TRACKING_NUMBER],
  );

  const service = new TrackingService(
    new PgOrderRepository(pool),
    new AcmeParcelClient(process.env.CARRIER_SANDBOX_URL!, process.env.CARRIER_API_KEY!),
  );
  const server = createServer(trackingHandler(service)).listen(0);
  const { port } = server.address() as { port: number };

  try {
    const response = await fetch(`http://localhost:${port}/orders/ord-1001/tracking`);
    assert.equal(response.status, 200);
    const body = (await response.json()) as TrackingStatus;
    assert.equal(body.orderId, "ord-1001");
    assert.match(body.lastUpdatedAt, /Z$/);
  } finally {
    server.close();
    await pool.end();
  }
});
```

Fíjate en lo que la trazadora deja fuera: una segunda empresa de mensajería, caché, actualizaciones push por la cola, reintentos y paginación. Cada una de esas pasa a ser una ronda posterior, añadida a este camino. Fíjate también en lo que ya detectó: la peculiaridad de la zona horaria en el payload de la empresa de mensajería, que un cliente simulado habría escondido hasta la semana de integración.

## Cuándo usarlo

- Estás construyendo algo nuevo donde los requisitos son vagos y las personas usuarias necesitan verlo funcionando antes de poder reaccionar.
- El sistema abarca varias tecnologías o equipos, y la parte más arriesgada es cómo se conectan las piezas.
- Estás adoptando un framework, una plataforma o una API de terceros que no conoces y quieres encontrar sus aristas filosas dentro de código real.
- Las partes interesadas necesitan evidencia temprana y honesta del avance en lugar de informes de porcentaje completado por capa.
- Quieres que el pipeline de construcción, pruebas y despliegue exista desde la primera semana en lugar de la última.

## Cuándo no usarlo

- Necesitas responder una pregunta técnica estrecha, como si una biblioteca puede leer un formato. Escribe un [Spike](../spike/) y deséchalo.
- La arquitectura es muy conocida y el equipo ha construido muchas veces el mismo tipo de sistema. Una trazadora aporta poco que el equipo no sepa ya.
- Estás explorando la apariencia o una idea de negocio con las personas usuarias y no piensas conservar el código. Un prototipo en papel o un experimento de [Producto mínimo viable](../producto-mínimo-viable/) es más barato.
- Una restricción externa, como un regulador, obliga a un diseño completamente especificado antes de escribir cualquier código. Igual puedes construir trazadoras dentro de ese diseño, pero no lo van a moldear.
- El equipo no puede resistirse a tratar la trazadora como «terminada». Si un camino delgado se va a entregar como el producto final sin tiempo para engrosarlo, estás construyendo deuda técnica, no una trazadora.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Saca a la luz los problemas de integración en días en lugar de meses | El código temprano está moldeado por suposiciones que pueden necesitar una revisión dolorosa |
| Las personas usuarias ven algo real temprano y reaccionan a ello | Una demostración visible se puede confundir con un producto casi terminado |
| El aprendizaje vive en código que conservas, así que se descarta menos trabajo | Requiere estándares de producción desde el primer día, lo que al principio se siente más lento |
| El pipeline, el despliegue y la observabilidad existen desde el principio | Es difícil de repartir entre especialistas que prefieren ser dueños de una sola capa |
| Cada funcionalidad extiende un camino que funciona, así que el sistema siempre está integrado | Las interfaces del primer camino se pueden endurecer demasiado pronto si el equipo deja de cuestionarlas |

La tensión central está entre conservar el código y mantenerse flexible. Como conservas la trazadora, sus decisiones tempranas pesan, y aun así esas decisiones se tomaron con la menor información que vas a tener jamás. La práctica resuelve esto manteniendo la trazadora lo bastante delgada para que cambiarla sea barato, y tratando cada ronda como una oportunidad de corregir la puntería. Los equipos se meten en problemas en ambos extremos: o pulen el primer camino hasta convertirlo en un marco rígido alrededor del cual las funcionalidades posteriores deben retorcerse, o lo tratan como un prototipo desechable y nunca lo llevan a estándares de producción.

## Notas de implementación

- **Elige primero el camino más arriesgado.** La primera trazadora debería cruzar la integración de la que estás menos seguro, no la que mejor queda en una demostración.
- **Usa infraestructura real.** Despliega la trazadora en un entorno que se parezca a producción. Muchas sorpresas de integración son políticas de red, secretos y certificados.
- **Fija valores detrás de las interfaces.** Si necesitas un tipo de cambio fijo o una sola empresa de mensajería, ponlo dentro de una implementación de la interfaz real para que reemplazarlo después toque una sola clase.
- **Conserva una prueba de punta a punta.** La prueba que demuestra que la trazadora funciona se convierte en la prueba de regresión de todo el camino, y se ejecuta en la [Integración continua](../integración-continua/).
- **Crece en vertical.** Organiza el trabajo posterior como más porciones de punta a punta; la [Arquitectura de cortes verticales](../arquitectura-de-cortes-verticales/) es una estructura de código natural para esto.
- **Resiste las capas especulativas.** No le añadas a la trazadora una capa de caché o un sistema de plugins «porque lo vamos a necesitar». Eso es lo contrario de la idea; consulta [No vas a necesitarlo](../no-vas-a-necesitarlo/).

## Patrones relacionados

- [Esqueleto ambulante](../esqueleto-ambulante/): la primera trazadora, con atención especial a la construcción y el despliegue; los dos términos a menudo se usan como sinónimos.
- [Spike](../spike/): código de investigación desechable; úsalo para responder una pregunta que la trazadora no puede responder de forma barata.
- [Producto mínimo viable](../producto-mínimo-viable/): pone a prueba una hipótesis de negocio con clientes; una trazadora pone a prueba si el sistema se sostiene en conjunto.
- [Arquitectura de cortes verticales](../arquitectura-de-cortes-verticales/): una organización del código adecuada para hacer crecer un sistema un camino de punta a punta a la vez.
- [Integración continua](../integración-continua/): mantiene en verde el camino trazador en cada commit.
- [Gran diseño por adelantado](../gran-diseño-por-adelantado/): el enfoque contra el que empujan las balas trazadoras, donde cada capa se especifica antes de que algo se ejecute.
- [No vas a necesitarlo](../no-vas-a-necesitarlo/): mantiene delgada la trazadora.

## Referencias y lecturas adicionales

- Andrew Hunt y David Thomas, *The Pragmatic Programmer: From Journeyman to Master*, Addison-Wesley, 1999. La sección original «Tracer Bullets».
- David Thomas y Andrew Hunt, *The Pragmatic Programmer: Your Journey to Mastery*, edición del 20.º aniversario, Addison-Wesley, 2019. Discusión revisada de las balas trazadoras y los prototipos. <https://pragprog.com/titles/tpp20/the-pragmatic-programmer-20th-anniversary-edition/>
- Alistair Cockburn, *Crystal Clear: A Human-Powered Methodology for Small Teams*, Addison-Wesley, 2004. Describe la estrategia del esqueleto ambulante.
- Steve Freeman y Nat Pryce, *Growing Object-Oriented Software, Guided by Tests*, Addison-Wesley, 2009. Empieza cada proyecto con un esqueleto ambulante de punta a punta guiado por pruebas de aceptación.
- Jez Humble y David Farley, *Continuous Delivery: Reliable Software Releases through Build, Test, and Deployment Automation*, Addison-Wesley, 2010.
- Wikipedia, «Iterative and incremental development». <https://en.wikipedia.org/wiki/Iterative_and_incremental_development>
- Wikipedia, «Software prototyping», para el contraste entre prototipos desechables y evolutivos. <https://en.wikipedia.org/wiki/Software_prototyping>
