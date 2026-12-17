---
title: Instanciación inadecuada
slug: instanciación-inadecuada
category: anti-patterns
kind: anti-pattern
summary: Crear una instancia nueva, en cada solicitud, de un objeto que está pensado para crearse una vez y compartirse, como un pool de base de datos o un cliente HTTP.
aliases:
  - Cliente por solicitud
  - Instanciación por llamada
  - Improper Instantiation
  - Client-per-Request
  - Per-Call Instantiation
tags:
  - performance
  - cloud
  - connection-management
  - resource-management
related:
  - pool-de-conexiones
  - pool-de-objetos
  - singleton
  - inyección-de-dependencias
  - peso-ligero
  - inicialización-diferida
  - base-de-datos-ocupada
  - e-s-conversadora
---
# Instanciación inadecuada

## Resumen

La instanciación inadecuada es la costumbre de construir un objeto caro y compartible, como un pool de conexiones a la base de datos, un cliente HTTP, un cliente de un SDK de la nube o una plantilla compilada, dentro de la ruta de código que se ejecuta en cada solicitud, y tirarlo un momento después. Cada construcción paga un coste de preparación (sockets, handshakes de TLS, autenticación, búsquedas de metadatos) que el objeto fue diseñado para amortizar a lo largo de miles de llamadas. Con poca carga nada parece ir mal; con carga real el servicio se queda sin sockets, sin conexiones o sin memoria, y la latencia sube sin ninguna razón obvia.

## También conocido como

El catálogo de antipatrones de rendimiento de Azure de Microsoft usa el nombre Improper Instantiation. También vas a oír «cliente por solicitud», «crear el pool con new en el gestor» o, en el mundo de .NET, el problema específico de «un `HttpClient` por solicitud» que hizo famoso al patrón.

## Síntomas

- **El rendimiento se desploma antes que la CPU.** El servicio se satura con una tasa de solicitudes modesta mientras la CPU y la memoria parecen estar bien. El límite es algo contable: sockets, conexiones a la base de datos, descriptores de archivos.
- **Errores de agotamiento de sockets.** Errores como `EADDRNOTAVAIL`, «address already in use» o «cannot assign requested address» aparecen del lado del cliente. Miles de sockets se quedan en `TIME_WAIT`, y cada uno retiene un [puerto efímero](https://en.wikipedia.org/wiki/Ephemeral_port) durante un minuto o más después de cerrarse.
- **La base de datos informa de «too many connections».** Cada solicitud abrió un pool nuevo, así que la base de datos ve una cantidad de conexiones proporcional a las solicitudes concurrentes multiplicadas por las instancias, en lugar de un número pequeño y estable.
- **Alta latencia en el primer byte.** Las trazas muestran una conexión TCP y un handshake de TLS en cada llamada saliente, donde esperabas una [conexión persistente](https://en.wikipedia.org/wiki/HTTP_persistent_connection) reutilizada.
- **Crecimiento de la memoria y presión sobre la recolección de basura.** Los objetos grandes (pools, analizadores, cachés dentro de los clientes de SDK) se asignan y se descartan en cada solicitud.
- **Las pruebas de carga pasan, la producción falla.** Una prueba corta con poca concurrencia nunca llega a los límites que sí alcanza una carga sostenida de producción.

## Causas

- **Guías de inicio rápido copiadas y pegadas.** La documentación a menudo muestra «crea un cliente, haz una llamada» en unas cuantas líneas. Pegado en un gestor de solicitudes, el paso de «crear» se ejecuta cada vez.
- **Instintos de limpieza mal ubicados.** Los desarrolladores a quienes se les enseñó a liberar todo lo que crean escriben `try { ... } finally { client.close() }` alrededor de cada llamada, lo que es correcto para una conexión prestada de un pool e incorrecto para el pool mismo.
- **Miedo al estado compartido.** Algunos equipos evitan los objetos de larga vida porque alguna vez se toparon con un bug de seguridad entre hilos. La mayoría de los clientes y pools modernos están diseñados para el uso concurrente, y su documentación lo dice.
- **Construcción escondida.** Una función auxiliar o un registro de inyección de dependencias con un ciclo de vida transitorio crea un cliente nuevo cada vez que se resuelve, así que el problema es invisible en el punto de llamada.
- **Pensar en serverless y por invocación.** En las plataformas de funciones, el código dentro del gestor se ejecuta en cada invocación, mientras que el código a nivel de módulo se ejecuta una vez por contenedor. Poner la preparación del cliente en el gestor es un error común.

## Consecuencias

- **Agotamiento de recursos.** Los puertos efímeros, los descriptores de archivos y los espacios de conexión de la base de datos son finitos. Quedarse sin ellos convierte un problema de rendimiento en una caída.
- **Latencia desperdiciada.** Un handshake de TLS con una región remota puede costar decenas de milisegundos, que se pagan en cada solicitud en lugar de una vez por la vida de la conexión.
- **Carga desplazada hacia las dependencias.** Cada pool nuevo se autentica con la base de datos, que gasta CPU en establecer conexiones en lugar de en las consultas. Esto a menudo aparece como una [Base de datos ocupada](../base-de-datos-ocupada/) aunque las consultas sean baratas.
- **Fallos impredecibles al escalar hacia fuera.** Añadir instancias multiplica la cantidad de conexiones, así que la «corrección» de escalar hacia fuera hace que el límite de la base de datos llegue antes.
- **Optimizaciones perdidas.** Los objetos construidos para reutilizarse a menudo guardan cachés (resultados de DNS, sentencias preparadas, tokens de autenticación, metadatos del esquema) que nunca tienen oportunidad de calentarse.

## Ejemplo

Un servicio de inventario expone un endpoint que devuelve los niveles de existencias de un SKU (stock-keeping unit, unidad de mantenimiento de existencias). El desarrollador crea un pool de PostgreSQL dentro del gestor y lo termina al acabar, creyendo que así mantiene ordenados los recursos.

```typescript
import { createServer } from "node:http";
import { Pool } from "pg";

interface StockLevel {
  sku: string;
  warehouseId: string;
  onHand: number;
}

async function getStockLevels(sku: string): Promise<StockLevel[]> {
  // Anti-pattern: a brand-new pool (and TCP + TLS + auth handshake) per request.
  const pool = new Pool({ connectionString: process.env.DATABASE_URL, max: 10 });
  try {
    const result = await pool.query<{ sku: string; warehouse_id: string; on_hand: number }>(
      "SELECT sku, warehouse_id, on_hand FROM stock WHERE sku = $1",
      [sku],
    );
    return result.rows.map((r) => ({ sku: r.sku, warehouseId: r.warehouse_id, onHand: r.on_hand }));
  } finally {
    await pool.end();
  }
}

async function notifyReorder(sku: string): Promise<void> {
  // Same mistake for HTTP: a new keep-alive agent per call means nothing is ever kept alive.
  const { Agent, request } = await import("node:https");
  const agent = new Agent({ keepAlive: true });
  await new Promise<void>((resolve, reject) => {
    const req = request("https://purchasing.example.com/reorders", { method: "POST", agent }, (res) => {
      res.resume();
      res.on("end", () => resolve());
    });
    req.on("error", reject);
    req.end(JSON.stringify({ sku }));
  });
  agent.destroy();
}

createServer(async (req, res) => {
  const sku = new URL(req.url ?? "/", "http://localhost").searchParams.get("sku") ?? "";
  const levels = await getStockLevels(sku);
  if (levels.every((l) => l.onHand === 0)) await notifyReorder(sku);
  res.writeHead(200, { "content-type": "application/json" });
  res.end(JSON.stringify(levels));
}).listen(8080);
```

A 20 solicitudes por segundo esto funciona. A 500 solicitudes por segundo en diez instancias, la base de datos ve miles de intentos de conexión por segundo, cada uno autenticado y desmontado, y el servicio de compras ve un handshake de TLS nuevo en cada reorden. La configuración `max: 10` no tiene sentido, porque cada pool atiende exactamente una consulta.

## Solución refactorizada

Crea los objetos compartibles una vez por proceso, pásalos al código que los necesita y ciérralos solo cuando el proceso se apague. El pool presta conexiones y las recibe de vuelta; el agente mantiene abiertos los sockets entre llamadas.

```typescript
import { createServer } from "node:http";
import { Agent, request } from "node:https";
import { Pool } from "pg";

interface StockLevel {
  sku: string;
  warehouseId: string;
  onHand: number;
}

// Long-lived, shared, safe for concurrent use. Created once at startup.
class InventoryRepository {
  constructor(private readonly pool: Pool) {}

  async stockFor(sku: string): Promise<StockLevel[]> {
    const result = await this.pool.query<{ sku: string; warehouse_id: string; on_hand: number }>(
      "SELECT sku, warehouse_id, on_hand FROM stock WHERE sku = $1",
      [sku],
    );
    return result.rows.map((r) => ({ sku: r.sku, warehouseId: r.warehouse_id, onHand: r.on_hand }));
  }
}

class PurchasingClient {
  constructor(private readonly agent: Agent, private readonly baseUrl: string) {}

  requestReorder(sku: string): Promise<void> {
    return new Promise((resolve, reject) => {
      const req = request(
        new URL("/reorders", this.baseUrl),
        { method: "POST", agent: this.agent, headers: { "content-type": "application/json" }, timeout: 2_000 },
        (res) => {
          res.resume();
          res.on("end", () => (res.statusCode && res.statusCode < 300 ? resolve() : reject(new Error(`HTTP ${res.statusCode}`))));
        },
      );
      req.on("timeout", () => req.destroy(new Error("reorder request timed out")));
      req.on("error", reject);
      req.end(JSON.stringify({ sku }));
    });
  }
}

// Composition root: the only place that constructs infrastructure.
const pool = new Pool({ connectionString: process.env.DATABASE_URL, max: 20, idleTimeoutMillis: 30_000 });
const agent = new Agent({ keepAlive: true, maxSockets: 50 });
const inventory = new InventoryRepository(pool);
const purchasing = new PurchasingClient(agent, "https://purchasing.example.com");

const server = createServer(async (req, res) => {
  try {
    const sku = new URL(req.url ?? "/", "http://localhost").searchParams.get("sku") ?? "";
    const levels = await inventory.stockFor(sku);
    if (levels.every((l) => l.onHand === 0)) await purchasing.requestReorder(sku);
    res.writeHead(200, { "content-type": "application/json" });
    res.end(JSON.stringify(levels));
  } catch {
    res.writeHead(503).end();
  }
}).listen(8080);

// Close shared resources once, on shutdown.
process.on("SIGTERM", () => {
  server.close(async () => {
    agent.destroy();
    await pool.end();
  });
});
```

Los cambios son pequeños pero cambian por completo el perfil de recursos:

- El pool se crea una vez, al arrancar, con un tamaño deliberado. La base de datos ahora ve como máximo 20 conexiones por instancia, y puedes hacer la aritmética: las instancias por el tamaño del pool deben caber debajo del límite de conexiones de la base de datos.
- El HTTP saliente reutiliza los sockets, así que el handshake de TLS ocurre una vez por conexión, y `maxSockets` limita cuántas conexiones puede abrir el servicio hacia compras.
- La construcción vive en un solo lugar, la raíz de composición, lo que hace visibles y verificables los ciclos de vida. Con un contenedor de [Inyección de dependencias](../inyección-de-dependencias/), registra estos objetos con un ciclo de vida singleton en lugar de uno transitorio.
- La limpieza todavía ocurre, pero con la granularidad correcta: una vez, cuando el proceso se apaga.

Algunas notas para aplicar la corrección en otros lugares:

- **Lee la documentación del cliente sobre la seguridad entre hilos y el ciclo de vida.** La mayoría de los clientes oficiales de SDK (de bases de datos, almacenamiento de objetos, brokers de mensajes y HTTP) dicen de forma explícita que una sola instancia se debe reutilizar durante toda la vida de la aplicación. La guía de Microsoft para el `HttpClient` de .NET es un ejemplo muy conocido.
- **Cuidado con el estado obsoleto en los objetos de larga vida.** Un cliente que resuelve el DNS una vez y conserva las conexiones para siempre no va a notar una conmutación por error. Configura la vida de las conexiones o los tiempos de espera por inactividad para que las conexiones se reciclen de forma periódica, en lugar de volver a crearlas por solicitud.
- **En las funciones serverless, inicializa fuera del gestor.** El código a nivel de módulo se ejecuta una vez por contenedor y se reutiliza en las invocaciones en caliente.
- **No confundas un objeto compartido con un estado global mutable.** Comparte el pool y el cliente; mantén los datos específicos de la solicitud (identidad de la persona usuaria, estado de la transacción) en objetos por solicitud.
- **Demuéstralo con métricas.** Da seguimiento a las conexiones abiertas, a la tasa de creación de conexiones y a los sockets en `TIME_WAIT`. Después de la corrección, la tasa de creación debería bajar casi a cero en estado estable.

## Cuándo usarlo

Crear un objeto por solicitud a veces es la elección correcta y deliberada:

- **El objeto es barato y no retiene recursos externos.** Los objetos de valor, los objetos de transferencia de datos pequeños y el contexto con alcance de solicitud están pensados para crearse por solicitud.
- **El objeto no es seguro para el uso concurrente y no se puede poner en un pool.** Algunos drivers o analizadores heredados guardan estado por llamada. Prefiere un pool de instancias, pero si el uso es raro, crearlo por llamada puede ser aceptable.
- **El aislamiento importa más que el rendimiento.** Un script administrativo de un solo uso, una prueba que necesita un cliente nuevo para evitar el estado compartido, o una frontera de seguridad donde las credenciales por inquilino nunca se deben mezclar.
- **Volumen muy bajo y en ráfagas.** Un trabajo nocturno que hace tres llamadas no gana nada con un cliente de larga vida, y uno de vida corta evita mantener conexiones inactivas abiertas todo el día.

## Cuándo no usarlo

- **En cualquier ruta de solicitud caliente.** Los pools, los clientes HTTP, los clientes de SDK y las expresiones regulares o plantillas compiladas pertenecen al alcance del proceso.
- **Cuando el objeto envuelve conexiones de red.** Los sockets y las sesiones TLS son exactamente el recurso caro que un cliente existe para reutilizar.
- **Cuando escalas de forma horizontal.** La creación por solicitud multiplica la cantidad de conexiones por la cantidad de instancias y va a chocar con los límites de la base de datos o de los puertos.
- **En los gestores serverless con reutilización en caliente.** Crear clientes dentro del gestor desperdicia el principal beneficio de un contenedor caliente.
- **Cuando la biblioteca documenta un ciclo de vida singleton.** Pelear contra el ciclo de vida previsto invita tanto problemas de rendimiento como bugs sutiles.

## Patrones relacionados

- [Pool de conexiones](../pool-de-conexiones/): el mecanismo que la instanciación inadecuada anula al crear un pool nuevo por solicitud.
- [Pool de objetos](../pool-de-objetos/): el patrón general para reutilizar objetos caros que no se pueden compartir de forma concurrente.
- [Singleton](../singleton/): una forma de garantizar una sola instancia, aunque pasar la instancia de forma explícita suele ser más limpio que un accesor global.
- [Inyección de dependencias](../inyección-de-dependencias/): hace explícitos los ciclos de vida; registrar un cliente como transitorio es una causa escondida común.
- [Inicialización diferida](../inicialización-diferida/): crea el objeto compartido en el primer uso en lugar de al arrancar, todavía una sola vez.
- [Peso ligero](../peso-ligero/): comparte el estado intrínseco inmutable entre muchos usos, una forma relacionada de reutilización.
- [Base de datos ocupada](../base-de-datos-ocupada/): un síntoma que puedes ver cuando la base de datos se pasa el tiempo aceptando conexiones.
- [E/S conversadora](../e-s-conversadora/): un antipatrón de rendimiento hermano, sobre demasiadas llamadas pequeñas en lugar de demasiados clientes nuevos.

## Referencias y lecturas adicionales

- Microsoft, «Improper Instantiation antipattern», Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/antipatterns/improper-instantiation/>
- Microsoft, «Performance antipatterns for cloud applications», Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/antipatterns/>
- Microsoft, «Guidelines for using HttpClient», documentación de .NET. <https://learn.microsoft.com/en-us/dotnet/fundamentals/networking/http/httpclient-guidelines>
- Documentación de Node.js, módulo «HTTP», que incluye `http.Agent` y el comportamiento de keep-alive. <https://nodejs.org/api/http.html>
- Michael T. Nygard, *Release It! Design and Deploy Production-Ready Software*, 2.ª edición, Pragmatic Bookshelf, 2018. Cubre los pools de conexiones, el agotamiento de recursos y los antipatrones de capacidad. <https://pragprog.com/titles/mnee2/release-it-second-edition/>
- Wikipedia, «Connection pool». <https://en.wikipedia.org/wiki/Connection_pool>
- Wikipedia, «HTTP persistent connection». <https://en.wikipedia.org/wiki/HTTP_persistent_connection>
- Wikipedia, «Ephemeral port». <https://en.wikipedia.org/wiki/Ephemeral_port>
