---
title: Aceptador-conector
slug: aceptador-conector
category: concurrency
kind: pattern
summary: Separa el establecimiento y la inicialización de las conexiones de red del trabajo que se hace sobre ellas, usando un aceptador para las conexiones pasivas, un conector para las activas y los mismos manejadores de servicio para ambas.
aliases:
  - Acceptor-Connector
tags:
  - posa2
  - networking
  - connection-management
  - event-handling
related:
  - reactor
  - proactor
  - mitad-síncrono-mitad-asíncrono
  - configurador-de-componentes
  - método-de-fábrica
  - reintento
  - retroceso-exponencial-con-fluctuación
  - negociación
---
# Aceptador-conector

## Resumen

Aceptador-conector divide el código de red en dos tipos de objetos: los que preparan las conexiones y los que las usan. Un *aceptador* espera de forma pasiva a que los pares se conecten, un *conector* se conecta de forma activa a los pares, y ambos le entregan cada conexión nueva a un *manejador de servicio* recién creado que ejecuta el protocolo de la aplicación. El manejador de servicio nunca sabe, ni le importa, qué lado abrió la conexión.

## Intención

Desacoplar los roles activo y pasivo del establecimiento de las conexiones y la inicialización de los servicios del procesamiento que hacen los servicios una vez que existe una conexión. Esto te permite cambiar cómo se hacen las conexiones (dirección, transporte, tiempos de espera, política de reintentos, cifrado) sin tocar el código del protocolo, y agregar servicios nuevos sin reescribir el código de conexión.

## Problema

Considera un centro regional de inventario de una cadena de ferreterías. Las terminales de punto de venta de cada tienda se conectan *hacia* el centro por [TCP](https://en.wikipedia.org/wiki/Transmission_Control_Protocol) y transmiten los cambios de existencias a medida que venden artículos. El centro también se conecta *hacia afuera* a dos almacenes de proveedores, cuyos sistemas están detrás de firewalls que solo permiten tráfico saliente desde el centro. Una vez conectados, ambos tipos de enlace hablan exactamente el mismo protocolo orientado a líneas: un mensaje de saludo, y luego actualizaciones de existencias, cada una con acuse de recibo.

La primera implementación creció de forma orgánica. El callback del servidor que acepta las conexiones de las tiendas configura el socket, envía el saludo, analiza las líneas entrantes, actualiza las existencias y registra las desconexiones. El cliente de los proveedores lo escribió después otra persona, que copió el código de análisis al callback de `connect`, lo ajustó y agregó la lógica de reintentos a medias. Ahora hay dos copias del protocolo que ya divergieron: el lado de los proveedores no gestiona bien las líneas divididas, y solo el lado de las tiendas valida los mensajes. Agregar TLS significa editar ambas. Escribir una prueba unitaria para el analizador significa abrir un socket real.

La confusión de fondo es que tres asuntos no relacionados viven en las mismas funciones: *quién inicia la conexión*, *cómo se prepara la conexión* (opciones del socket, negociación, cifrado) y *qué se dicen los dos pares* una vez que está lista. Los dos primeros cambian por razones operativas; el tercero cambia por razones de negocio.

## Contexto y fuerzas

- **Los roles de conexión son asimétricos, los servicios no.** Un lado escucha y el otro marca, pero después de la negociación ambos son pares que intercambian mensajes.
- **La preparación de la conexión tiene su propia complejidad.** El enlace, la escucha, los tiempos de espera, los reintentos con retroceso, los keepalives y las negociaciones de TLS merecen un hogar único y bien probado.
- **Los servicios cambian por razones distintas que la lógica de conexión.** Los tipos de mensajes nuevos llegan cada mes; las reglas de firewall y los transportes cambian cada año.
- **La topología de despliegue cambia.** Un servicio que ayer aceptaba conexiones puede necesitar marcar hacia afuera mañana cuando un par se mueve detrás de un firewall o un NAT.
- **Se establecen muchas conexiones a la vez.** Un centro puede necesitar conectarse a cientos de pares en paralelo al arrancar, sin bloquearse en cada negociación.
- **Las capas extra cuestan algo.** Cada abstracción agrega indirección a código que ya es difícil de depurar.

## Solución

Introduce tres roles y mantenlos estrictamente separados:

- **Manejador de servicio**: implementa un extremo del protocolo de la aplicación sobre una conexión ya establecida y ya configurada. Tiene un gancho `open` al que se llama una vez que la conexión está lista, después de lo cual lee, escribe y finalmente cierra.
- **Aceptador**: una fábrica que escucha de forma pasiva en un extremo, acepta cada conexión entrante, la prepara, crea un manejador de servicio y lo activa llamando a `open`. Luego vuelve a escuchar.
- **Conector**: una fábrica que se conecta de forma activa a un extremo remoto, de forma síncrona o asíncrona, espera a que la conexión se complete (con un tiempo de espera), la prepara, crea un manejador de servicio y lo activa. Los intentos fallidos se notifican o se reintentan aquí, nunca en el manejador.
- **Despachador**: el [Reactor](../reactor/) o el [Proactor](../proactor/) que le notifica al aceptador las conexiones entrantes y al conector las conexiones completadas. En muchos entornos de ejecución es el bucle de eventos debajo de la biblioteca de red.
- **Extremo de transporte**: el socket o descriptor parecido que crean el aceptador y el conector y que le pasan al manejador.

Ambas fábricas reciben una fábrica de manejadores, que es un [Método de fábrica](../método-de-fábrica/) en forma de función, así que el mismo aceptador y el mismo conector pueden crear cualquier tipo de servicio. La inicialización de la conexión termina por completo antes de que el manejador la vea, así que un manejador puede suponer que el socket está conectado, configurado y, si se requiere, cifrado.

## Estructura

```mermaid
classDiagram
    class ServiceHandler {
        <<interface>>
        +open(socket)
    }
    class Acceptor {
        -makeHandler: HandlerFactory
        +listen(port)
        -activate(socket)
    }
    class Connector {
        -makeHandler: HandlerFactory
        +connect(peer) Promise~ServiceHandler~
    }
    class StockSyncHandler {
        +open(socket)
    }
    class Dispatcher {
        <<event loop>>
    }
    Acceptor ..> ServiceHandler : creates and opens
    Connector ..> ServiceHandler : creates and opens
    ServiceHandler <|.. StockSyncHandler
    Acceptor --> Dispatcher : notified of new connections
    Connector --> Dispatcher : notified of completed connects
```

El aceptador y el conector dependen del despachador para los eventos y de la interfaz del manejador para la activación, pero nunca de un protocolo concreto. `StockSyncHandler` no depende de ninguna de las dos fábricas. En el centro, el aceptador crea manejadores para las terminales de las tiendas y el conector crea manejadores para los almacenes de los proveedores, y ambos terminan como objetos `StockSyncHandler` idénticos hablando sobre un socket listo.

## Ejemplo

El ejemplo usa el módulo `net` de Node.js. El manejador de servicio implementa el protocolo de existencias y nada más:

```typescript
import net from "node:net";

export interface PeerAddress {
  host: string;
  port: number;
}

export interface ServiceHandler {
  open(socket: net.Socket): void;
}

export type HandlerFactory = (peer: PeerAddress) => ServiceHandler;

interface StockUpdate {
  type: "stock";
  seq: number;
  warehouse: string;
  sku: string;
  onHand: number;
}

function isStockUpdate(value: unknown): value is StockUpdate {
  const m = value as Partial<StockUpdate> | null;
  return (
    m?.type === "stock" && Number.isInteger(m.seq) && typeof m.warehouse === "string" &&
    typeof m.sku === "string" && Number.isInteger(m.onHand)
  );
}

export class StockLedger {
  private readonly levels = new Map<string, number>();
  constructor(readonly nodeId: string) {}

  apply(update: StockUpdate): void {
    this.levels.set(`${update.warehouse}:${update.sku}`, update.onHand);
  }

  level(warehouse: string, sku: string): number | undefined {
    return this.levels.get(`${warehouse}:${sku}`);
  }
}

// One end of the protocol. Knows nothing about who dialed whom.
export class StockSyncHandler implements ServiceHandler {
  private pending = "";

  constructor(private readonly peer: PeerAddress, private readonly ledger: StockLedger) {}

  open(socket: net.Socket): void {
    socket.setEncoding("utf8");
    socket.on("data", (chunk: string) => this.receive(socket, chunk));
    socket.on("error", (error) => console.warn(`${this.label()}: ${error.message}`));
    socket.on("close", () => console.info(`${this.label()}: disconnected`));
    this.send(socket, { type: "hello", node: this.ledger.nodeId });
  }

  private receive(socket: net.Socket, chunk: string): void {
    this.pending += chunk;
    let newline = this.pending.indexOf("\n");
    while (newline >= 0) {
      const line = this.pending.slice(0, newline).trim();
      this.pending = this.pending.slice(newline + 1);
      if (line) this.handleLine(socket, line);
      newline = this.pending.indexOf("\n");
    }
  }

  private handleLine(socket: net.Socket, line: string): void {
    let message: unknown;
    try {
      message = JSON.parse(line);
    } catch {
      socket.destroy(new Error("malformed frame"));
      return;
    }
    if (isStockUpdate(message)) {
      this.ledger.apply(message);
      this.send(socket, { type: "ack", seq: message.seq });
    }
  }

  private send(socket: net.Socket, message: object): void {
    socket.write(JSON.stringify(message) + "\n");
  }

  private label(): string {
    return `peer ${this.peer.host}:${this.peer.port}`;
  }
}
```

El aceptador y el conector son dueños de cada detalle de la preparación de la conexión: opciones del socket, tiempos de espera y el momento de la activación.

```typescript
function prepare(socket: net.Socket): void {
  socket.setNoDelay(true);
  socket.setKeepAlive(true, 30_000);
}

export class Acceptor {
  private server: net.Server | null = null;

  constructor(private readonly makeHandler: HandlerFactory) {}

  listen(port: number, host = "0.0.0.0"): Promise<void> {
    return new Promise((resolve, reject) => {
      const server = net.createServer((socket) => this.activate(socket));
      server.once("error", reject);
      server.listen(port, host, () => {
        server.off("error", reject);
        server.on("error", (error) => console.error(`acceptor on ${port}: ${error.message}`));
        this.server = server;
        resolve();
      });
    });
  }

  private activate(socket: net.Socket): void {
    prepare(socket);
    const peer = { host: socket.remoteAddress ?? "unknown", port: socket.remotePort ?? 0 };
    this.makeHandler(peer).open(socket);
  }

  close(): Promise<void> {
    return new Promise((resolve) => (this.server ? this.server.close(() => resolve()) : resolve()));
  }
}

export class Connector {
  constructor(
    private readonly makeHandler: HandlerFactory,
    private readonly timeoutMs = 5_000,
  ) {}

  connect(peer: PeerAddress): Promise<ServiceHandler> {
    return new Promise((resolve, reject) => {
      const socket = net.connect({ host: peer.host, port: peer.port });
      const timer = setTimeout(
        () => socket.destroy(new Error(`connect to ${peer.host}:${peer.port} timed out`)),
        this.timeoutMs,
      );
      const onError = (error: Error) => {
        clearTimeout(timer);
        reject(error);
      };
      socket.once("error", onError);
      socket.once("connect", () => {
        clearTimeout(timer);
        socket.off("error", onError);
        prepare(socket);
        const handler = this.makeHandler(peer);
        handler.open(socket);
        resolve(handler);
      });
    });
  }

  async connectWithRetry(peer: PeerAddress, attempts = 5, baseDelayMs = 500): Promise<ServiceHandler> {
    for (let attempt = 1; ; attempt++) {
      try {
        return await this.connect(peer);
      } catch (error) {
        if (attempt >= attempts) throw error;
        const delay = Math.random() * baseDelayMs * 2 ** attempt; // full jitter
        await new Promise((resolve) => setTimeout(resolve, delay));
      }
    }
  }
}
```

Conectar el centro toma unas cuantas líneas. Una sola fábrica de manejadores sirve en ambas direcciones:

```typescript
const ledger = new StockLedger("hub-midwest-1");
const stockSync: HandlerFactory = (peer) => new StockSyncHandler(peer, ledger);

const acceptor = new Acceptor(stockSync);
await acceptor.listen(7400); // store terminals dial in

const connector = new Connector(stockSync, 3_000);
const suppliers: PeerAddress[] = [
  { host: "wh-columbus.supplier.example", port: 7400 },
  { host: "wh-memphis.supplier.example", port: 7400 },
];

// Connect to all suppliers in parallel; one slow handshake does not delay the others.
const outcomes = await Promise.allSettled(suppliers.map((peer) => connector.connectWithRetry(peer)));
outcomes.forEach((outcome, i) => {
  if (outcome.status === "rejected") console.error(`supplier ${suppliers[i]?.host} unreachable`, outcome.reason);
});
```

Ahora considera los cambios que antes dolían. Cifrar los enlaces con los proveedores significa un `TlsConnector` que llama a `tls.connect` y activa el manejador en `secureConnect`; como `tls.TLSSocket` extiende `net.Socket`, `StockSyncHandler` queda sin tocar. Un proveedor que sale del firewall y empieza a marcar hacia adentro no necesita ningún cambio de código, solo quitar una entrada de `suppliers`. Y el protocolo puede probarse unitariamente llamando a `open` con un extremo de un flujo dúplex en memoria.

## Cuándo usarlo

- Un servicio debe tanto aceptar conexiones de algunos pares como iniciar conexiones hacia otros, con el mismo protocolo en ambas direcciones.
- La preparación de la conexión no es trivial: tiempos de espera, reintentos, retroceso, opciones del socket, TLS, negociaciones de autenticación o paso a través de proxies.
- Necesitas establecer muchas conexiones salientes de forma concurrente, por ejemplo, una pasarela que se conecta a cientos de pares al arrancar.
- Los roles de cliente y servidor pueden invertirse a medida que cambian la topología de despliegue, los firewalls o las reglas de NAT.
- Quieres manejadores de protocolo que puedan probarse sin sockets reales y reutilizarse entre transportes.
- Estás construyendo un framework o una capa de middleware donde las aplicaciones conectan servicios y el framework gestiona las conexiones.

## Cuándo no usarlo

- Un cliente simple que hace una conexión a un servidor. Una llamada directa a `connect` y una función son más claras.
- Servicios HTTP de solicitud y respuesta donde un framework de servidor maduro ya es dueño de la aceptación de conexiones; tu código trabaja al nivel de las solicitudes, no de las conexiones.
- Protocolos sin conexión como UDP, donde no hay conexión que establecer e inicializar.
- Scripts y herramientas de vida corta, donde un trío separado de aceptador, conector y manejador es ceremonia sin recompensa.
- Cuando el pool de conexiones es el problema real. Un [Pool de objetos](../pool-de-objetos/) de conexiones reutiliza enlaces ya establecidos; aceptador-conector los crea y los inicializa.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| El código del protocolo se escribe una sola vez y funciona sin importar qué lado inicie | Más clases e indirección que un simple callback de servidor |
| Las políticas de conexión (tiempos de espera, reintentos, TLS) viven en un lugar probado | El ciclo de vida del manejador ahora se divide entre dos objetos, lo que complica la depuración |
| Muchas conexiones salientes pueden establecerse de forma concurrente | El informe de errores cruza una frontera: el conector falla, el manejador nunca existe |
| Los manejadores son fáciles de probar unitariamente con flujos en memoria | Para programas de una sola conexión, la estructura es sobreingeniería |
| Los servicios nuevos se conectan a los aceptadores y conectores existentes mediante una fábrica | La lógica de conexión asíncrona es sutil (tiempos de espera, finalizaciones tardías, limpieza) |

La tensión central está entre la separación y la inmediatez. Mantener la preparación de la conexión fuera de los manejadores de servicio da frutos en cuanto hay dos direcciones, dos transportes o dos equipos. Hasta entonces, es un salto más que seguir al leer el código. La señal de que necesitas el patrón es la duplicación: el mismo análisis del protocolo viviendo junto a una llamada `listen` y a una llamada `connect`, o lógica de reintentos enredada dentro de la gestión de mensajes.

## Notas de implementación

- **Termina la inicialización antes de la activación.** Llama al `open` del manejador solo una vez que la conexión esté completamente establecida y configurada. Un manejador que recibe un socket medio abierto o todavía sin cifrar anula el propósito.
- **Gestiona las finalizaciones tardías.** Una conexión asíncrona puede completarse después de que se disparó su tiempo de espera. Destruye el socket al agotarse el tiempo de espera, como hace el ejemplo, para que un evento `connect` tardío nunca active un manejador.
- **Reintenta en el conector, con retroceso.** Usa el [Reintento](../reintento/) con el [Retroceso exponencial con fluctuación](../retroceso-exponencial-con-fluctuación/) para que un centro que se reinicia no le pegue a cada proveedor al mismo paso. Reconecta después de una conexión caída mediante el mismo conector.
- **Haz que la negociación sea parte del protocolo o del transporte, a propósito.** Un paso de [Negociación](../negociación/) a nivel de aplicación (el mensaje de saludo) pertenece al manejador; la seguridad del transporte pertenece al aceptador o al conector.
- **Controla la contrapresión del aceptador.** Limita las conexiones concurrentes (`server.maxConnections` en Node.js) y pausa la aceptación cuando haya sobrecarga en lugar de crear manejadores que no puedes atender.
- **Elige el modelo de concurrencia por separado.** Los manejadores pueden ejecutarse en el bucle de eventos, en un [Pool de hilos](../pool-de-hilos/) o cada uno en su propio hilo. [Mitad síncrono, mitad asíncrono](../mitad-síncrono-mitad-asíncrono/) es una combinación común: aceptación y conexión asíncronas, procesamiento síncrono del servicio.
- **Configura los servicios en tiempo de ejecución si se necesita.** El [Configurador de componentes](../configurador-de-componentes/) puede cargar y enlazar fábricas de manejadores de forma dinámica, como el clásico superservidor `inetd` mapea puertos a servicios.

## Usos conocidos

- El superservidor `inetd` de Unix escucha en muchos puertos y, cuando llega una conexión, arranca el servicio registrado para ese puerto; juega el rol de aceptador para servicios que no saben nada de escuchar.
- El framework ACE proporciona las plantillas `ACE_Acceptor`, `ACE_Connector` y `ACE_Svc_Handler` que implementan el patrón directamente.
- El ORB CORBA de tiempo real TAO usa aceptadores y conectores en el núcleo de su ORB para establecer las conexiones entre clientes y servidores.
- Netty, el framework de red de Java, separa `ServerBootstrap` (aceptar) de `Bootstrap` (conectar), mientras que ambos instalan el mismo tipo de pipeline de `ChannelHandler` en los canales nuevos.

## Patrones relacionados

- [Reactor](../reactor/): demultiplexa los eventos de «llegó una conexión» y «se completó la conexión» que impulsan a los aceptadores y conectores.
- [Proactor](../proactor/): el despachador alternativo basado en finalización, donde aceptar y conectar son operaciones asíncronas.
- [Mitad síncrono, mitad asíncrono](../mitad-síncrono-mitad-asíncrono/): se combina con frecuencia para que la preparación de la conexión sea asíncrona y el procesamiento del servicio sea síncrono.
- [Configurador de componentes](../configurador-de-componentes/): configura qué manejadores de servicio crea un aceptador o un conector, sin recompilar.
- [Método de fábrica](../método-de-fábrica/): la fábrica de manejadores que se pasa al aceptador y al conector es este patrón en forma de función.
- [Reintento](../reintento/) y [Retroceso exponencial con fluctuación](../retroceso-exponencial-con-fluctuación/): políticas que aplica un conector cuando fallan los intentos de conexión activos.
- [Negociación](../negociación/): el saludo a nivel de protocolo que realiza un manejador de servicio una vez activado.

## Referencias y lecturas adicionales

- Douglas C. Schmidt, Michael Stal, Hans Rohnert y Frank Buschmann, *Pattern-Oriented Software Architecture, Volume 2: Patterns for Concurrent and Networked Objects*, Wiley, 2000. La entrada canónica de catálogo. <https://www.dre.vanderbilt.edu/~schmidt/POSA/POSA2/>
- Douglas C. Schmidt, «Acceptor-Connector: An Object Creational Pattern for Connecting and Initializing Communication Services». Una versión anterior apareció en Robert Martin, Dirk Riehle y Frank Buschmann (editores), *Pattern Languages of Program Design 3*, Addison-Wesley, 1997. <https://www.dre.vanderbilt.edu/~schmidt/PDF/Acc-Con.pdf>
- Douglas C. Schmidt y Stephen D. Huston, *C++ Network Programming, Volume 2: Systematic Reuse with ACE and Frameworks*, Addison-Wesley, 2002. Cubre a fondo el framework aceptador-conector de ACE.
- W. Richard Stevens, Bill Fenner y Andrew M. Rudoff, *UNIX Network Programming, Volume 1: The Sockets Networking API*, 3.ª edición, Addison-Wesley, 2003. Las primitivas pasivas `listen`/`accept` y activa `connect` que envuelve el patrón.
- Documentación de Node.js, «Net». <https://nodejs.org/api/net.html>
- Página principal de Adaptive Communication Environment (ACE). <https://www.dre.vanderbilt.edu/~schmidt/ACE.html>
- Wikipedia, «Berkeley sockets». <https://en.wikipedia.org/wiki/Berkeley_sockets>
