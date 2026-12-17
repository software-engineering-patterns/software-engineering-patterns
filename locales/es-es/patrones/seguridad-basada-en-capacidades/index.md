---
title: Seguridad basada en capacidades
slug: seguridad-basada-en-capacidades
category: security
kind: pattern
summary: Concede autoridad entregando referencias infalsificables que a la vez designan un recurso y llevan el derecho de usarlo, en lugar de verificar identidades contra listas de acceso.
aliases:
  - Capacidades
  - Modelo de capacidades de objetos
  - Capability-Based Security
  - Capabilities
  - Object-capability model
  - Ocap
tags:
  - authorization
  - access-control
  - least-privilege
  - operating-systems
related:
  - principio-de-mínimo-privilegio
  - clave-de-valet
  - caja-de-arena
  - token-de-acceso
  - proxy
  - inyección-de-dependencias
  - autorización-delegada
  - control-de-acceso-basado-en-relaciones
---
# Seguridad basada en capacidades

## Resumen

En la seguridad basada en capacidades, una capacidad es un token infalsificable que a la vez nombra un recurso y concede derechos específicos sobre él. El código solo puede actuar sobre aquello de lo que tiene capacidades, y solo obtiene capacidades al crearlas, al recibirlas cuando se construye o al recibirlas en un mensaje. No hay un espacio de nombres global al cual meter la mano ni una verificación de «¿quién pregunta?» en el recurso: la posesión es la autoridad. La idea viene de Dennis y Van Horn en 1966, y Mark S. Miller y otras personas la desarrollaron hasta el modelo de capacidades de objetos.

## También conocido como

Capacidades (capabilities), el [modelo de capacidades de objetos](https://en.wikipedia.org/wiki/Object-capability_model) (ocap), direccionamiento basado en capacidades. Los descriptores de archivo de Unix, los handles de Fuchsia y las URLs firmadas son capacidades cotidianas, aunque nadie las llame así.

## Intención

Hacer que la autoridad que tiene cada componente sea explícita, mínima y rastreable atándola a referencias que se pasan de forma deliberada, para que un componente no pueda abusar de una autoridad que nunca recibió ni pueda ser engañado para usar autoridad en nombre de otro.

## Problema

Un servicio de impresión en la red de una oficina se ejecuta con permiso para escribir en el directorio de facturación, porque añade una línea a `/billing/usage.log` por cada trabajo. Las personas usuarias envían trabajos con una ruta de salida para un informe opcional del trabajo. Una persona envía un trabajo cuya ruta de informe es `/billing/usage.log`. El servicio de impresión no verifica nada especial: tiene permiso para escribir ahí, así que la apertura tiene éxito, y la persona acaba de sobrescribir los registros de facturación con un informe de trabajo.

Este es el [problema del diputado confundido](https://en.wikipedia.org/wiki/Confused_deputy_problem), que Norm Hardy describió en 1988 a propósito de un servicio de compilación con exactamente este defecto. El diputado tiene autoridad de dos fuentes (la suya, para la facturación, y la de la persona usuaria, para el informe) y el sistema no puede saber cuál quiso usar, porque el control de acceso mira quién es el proceso, no por qué abre un archivo. Cada verificación contra una lista de control de acceso pregunta «¿este sujeto tiene permiso?», y el diputado siempre lo tiene.

El mismo patrón aparece en el código moderno. Un servicio del lado del servidor que descarga imágenes, con acceso a la red interna, descarga una URL que proporcionó una persona usuaria, y resulta ser el endpoint de metadatos de la nube. Un plugin de build al que se le dio todo el acceso del proceso al sistema de archivos lee `~/.ssh`. Una dependencia de npm de terceros, importada para formatear fechas, puede abrir sockets y leer variables de entorno porque todo en el proceso comparte un solo fondo de [autoridad ambiental](https://en.wikipedia.org/wiki/Ambient_authority).

## Contexto y fuerzas

- **Mínimo privilegio de grano fino.** Cada componente, incluso cada llamada, debería tener solo la autoridad que necesita (ver el [Principio de mínimo privilegio](../principio-de-mínimo-privilegio/)).
- **La autoridad ambiental es cómoda.** Los sistemas de archivos globales, el acceso global a la red y los clientes singleton son fáciles de usar y le dan a cada línea de código todo el poder del proceso.
- **La delegación debería ser fácil y estrecha.** Darle a quien colabora acceso a un archivo no debería requerir a un administrador ni un rol nuevo.
- **La designación y la autoridad van juntas.** Cuando una solicitud dice sobre qué objeto actuar y, por separado, depende de la identidad de quien llama para el permiso, se puede apuntar a un diputado hacia el objeto equivocado.
- **Revocación.** Las capacidades se pueden copiar y pasar; recuperarlas requiere diseño.
- **Auditar «¿quién puede acceder a X?»** es más difícil cuando la autoridad fluye por referencias en lugar de estar en una lista central.

## Solución

Reemplaza «verifica la identidad de quien llama contra una lista» con «quien llama debe presentar una referencia que ya lleve el derecho». Las reglas del modelo de capacidades de objetos, como las resume Miller, son:

- **Referencias infalsificables.** Una capacidad no se puede adivinar, construir a partir de un entero ni convertir desde otro tipo. En un lenguaje con seguridad de memoria, una referencia a objeto lo es. A través de una red, una capacidad es un token imposible de adivinar o uno firmado criptográficamente.
- **La conectividad engendra conectividad.** Un componente solo puede obtener una capacidad al crear el objeto, al recibirla al construirse (su dotación), al recibirla en un mensaje, o por ser el objeto mismo. Sin búsquedas globales.
- **Sin autoridad ambiental.** Nada en el entorno (sistema de archivos global, red global) es alcanzable sin una capacidad.
- **Atenuación.** Puedes envolver una capacidad en otro objeto que exponga menos operaciones (solo lectura), un alcance más estrecho (un directorio) o un límite de tiempo, y entregar el envoltorio.
- **Revocación por indirección.** Entrega un reenviador (un cuidador) en lugar del objeto real; desactivar el reenviador revoca todas las copias.

Los participantes son:

- **Recurso**: el objeto, archivo o servicio que se protege.
- **Capacidad**: una referencia que designa el recurso y lleva derechos sobre él.
- **Poseedor**: el código que tiene la capacidad y puede invocarla o pasarla.
- **Atenuador**: un envoltorio que expone un subconjunto de la autoridad de una capacidad.
- **Cuidador**: un reenviador revocable que quien concede puede desactivar.
- **Powerbox o raíz de composición**: el código de confianza que crea las capacidades y las conecta a los componentes al arrancar, muy parecido a un contenedor de [Inyección de dependencias](../inyección-de-dependencias/).

## Estructura

```mermaid
flowchart LR
    Root[Composition root holds full authority] -->|creates| Store[(Document store)]
    Root -->|attenuates| RO[Read-only view of /reports]
    Root -->|wraps in| CT[Revocable caretaker]
    RO --> CT
    CT -->|passed at construction| Plugin[Report renderer plugin]
    Root -->|passes own billing log capability| Printer[Print service]
    User[User request] -->|passes capability to output file| Printer
    Root -.->|revoke| CT
```

Solo la raíz de composición empieza con autoridad amplia. Crea una vista estrecha, de solo lectura y revocable para el plugin que no es de confianza, que no puede nombrar nada más. El servicio de impresión recibe de la raíz su capacidad para el log de facturación y recibe de la persona usuaria la capacidad del archivo de salida, así que ya no puede confundirse sobre qué autoridad usar: escribe el informe a través de la referencia que le entregó la persona, y la persona no puede entregarle una referencia al log de facturación porque nunca tuvo una.

## Ejemplo

Las referencias a objetos de TypeScript son capacidades dentro de los límites de lo que el lenguaje hace cumplir. Este ejemplo construye una pequeña capa de capacidades para un servicio de informes: una capacidad de almacén de archivos, una vista atenuada de un directorio de solo lectura, un cuidador revocable y un servicio de impresión que no se puede confundir.

```typescript
export interface ReadableFile {
  readonly name: string;
  read(): Promise<string>;
}

export interface WritableFile extends ReadableFile {
  write(content: string): Promise<void>;
  append(content: string): Promise<void>;
}

export interface Directory {
  list(): Promise<string[]>;
  open(name: string): Promise<WritableFile>;
}

export interface ReadOnlyDirectory {
  list(): Promise<string[]>;
  open(name: string): Promise<ReadableFile>;
}

// The root capability: an in-memory store standing in for a real file system.
export class InMemoryDirectory implements Directory {
  readonly #files = new Map<string, string>();

  async list(): Promise<string[]> {
    return [...this.#files.keys()];
  }

  async open(name: string): Promise<WritableFile> {
    if (name.includes("/") || name.includes("..")) throw new Error("Names are relative to this directory");
    const files = this.#files;
    if (!files.has(name)) files.set(name, "");
    return {
      name,
      read: async () => files.get(name) ?? "",
      write: async (content) => void files.set(name, content),
      append: async (content) => void files.set(name, (files.get(name) ?? "") + content),
    };
  }
}

// Attenuation: expose only reading. The wrapper never leaks the writable object.
export function readOnly(dir: Directory): ReadOnlyDirectory {
  return Object.freeze({
    list: () => dir.list(),
    open: async (name: string): Promise<ReadableFile> => {
      const file = await dir.open(name);
      return Object.freeze({ name: file.name, read: () => file.read() });
    },
  });
}

// Revocation: a caretaker forwards calls until its owner revokes it.
export function revocable(dir: ReadOnlyDirectory): { capability: ReadOnlyDirectory; revoke: () => void } {
  let target: ReadOnlyDirectory | null = dir;
  const live = (): ReadOnlyDirectory => {
    if (!target) throw new Error("Capability revoked");
    return target;
  };
  return {
    capability: Object.freeze({
      list: () => live().list(),
      open: (name: string) => live().open(name),
    }),
    revoke: () => {
      target = null;
    },
  };
}
```

Ahora los componentes. El servicio de impresión tiene su propia capacidad de facturación y recibe el destino del informe como capacidad, nunca como ruta. El plugin recibe solo lo que necesita.

```typescript
interface PrintJob {
  jobId: string;
  pages: number;
  reportTo?: WritableFile; // the requester's capability, not a path string
}

export class PrintService {
  constructor(private readonly billingLog: WritableFile) {}

  async print(job: PrintJob): Promise<void> {
    // ...send pages to the printer
    await this.billingLog.append(`${new Date().toISOString()} ${job.jobId} ${job.pages}\n`);
    await job.reportTo?.write(`Job ${job.jobId} printed ${job.pages} pages\n`);
  }
}

export class ReportRendererPlugin {
  constructor(private readonly reports: ReadOnlyDirectory) {}

  async renderIndex(): Promise<string> {
    const names = await this.reports.list();
    return names.map((n) => `<li>${n}</li>`).join("");
  }
}

// Composition root: the only place that holds broad authority.
const billingDir = new InMemoryDirectory();
const reportsDir = new InMemoryDirectory();
const userHome = new InMemoryDirectory();

const printer = new PrintService(await billingDir.open("usage.log"));
const { capability: pluginView, revoke: revokePlugin } = revocable(readOnly(reportsDir));
const plugin = new ReportRendererPlugin(pluginView);

// A user can only pass a capability they hold, such as a file in their own home directory.
await printer.print({ jobId: "job-311", pages: 12, reportTo: await userHome.open("job-311.txt") });

console.log(await plugin.renderIndex());
revokePlugin(); // the plugin is being uninstalled
await plugin.renderIndex().catch((e: Error) => console.warn(e.message)); // "Capability revoked"
```

El directorio de facturación no es alcanzable desde ninguna solicitud de una persona usuaria, así que ninguna solicitud puede nombrarlo. Los campos privados de clase (`#files`) y los envoltorios congelados impiden que los poseedores rodeen un atenuador para llegar al objeto de adentro. Sin embargo, la garantía solo es tan fuerte como la frontera del lenguaje: cualquier módulo en el mismo proceso de Node.js todavía puede hacer `import` del módulo `fs` y esquivar todo esto. Se necesita Hardened JavaScript (SES y su API `Compartment`), WebAssembly con WASI o el aislamiento de procesos para eliminar esa autoridad ambiental.

## Cuándo usarlo

- Ejecutas código que no es de confianza o solo lo es en parte (plugins, extensiones, dependencias de terceros, scripts de personas usuarias) y quieres darle exactamente los recursos que necesita.
- Un servicio actúa en nombre de quienes lo llaman con autoridad propia, y los ataques de diputado confundido son un riesgo (falsificación de solicitudes del lado del servidor, recorrido de rutas hacia ubicaciones privilegiadas).
- Las personas usuarias necesitan delegar fácilmente el acceso a un objeto específico, como con enlaces para compartir, URLs de carga prefirmadas o el paso de descriptores de archivo.
- Diseñas un sistema operativo, un runtime o una caja de arena, donde las capacidades dan un núcleo de seguridad pequeño y analizable.
- Quieres el mínimo privilegio expresado en la estructura del código, para que los parámetros de un constructor documenten exactamente qué puede afectar un componente.

## Cuándo no usarlo

- Quienes administran deben responder «¿quién puede acceder a este recurso?» a partir de una lista central, y el cumplimiento lo exige. Las capacidades hacen difícil esa pregunta; usa [Control de acceso basado en roles](../control-de-acceso-basado-en-roles/) o [Control de acceso basado en relaciones](../control-de-acceso-basado-en-relaciones/), quizá acuñando capacidades a partir de sus decisiones.
- Tu plataforma no puede impedir la falsificación ni el acceso ambiental (cualquier código puede abrir cualquier archivo o socket). La disciplina de capacidades en ese entorno es una convención útil, no una frontera que se haga cumplir.
- Necesitas una revocación inmediata y garantizada de todas las copias de un bearer token a través de una red, y no puedes añadir indirección. Las capacidades filtradas siguen siendo válidas hasta que expiran.
- Las reglas de acceso dependen mucho del contexto en el momento de uso (hora del día, postura del dispositivo). El [Control de acceso basado en atributos](../control-de-acceso-basado-en-atributos/) evalúa eso en cada solicitud.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Elimina los problemas de diputado confundido al atar la designación a la autoridad | «¿Quién puede acceder a X?» es difícil de responder sin rastrear cada referencia |
| El mínimo privilegio sale de la estructura del código y de los parámetros de los constructores | Requiere una plataforma que impida la falsificación y elimine la autoridad ambiental |
| Delegar es fácil: pasa la referencia, o un envoltorio atenuado | La revocación necesita una indirección deliberada (cuidadores, expiración) |
| Se compone bien: los componentes que no son de confianza reciben exactamente lo que se les entrega | Las capacidades de red filtradas (tokens, URLs) las puede usar cualquiera que las tenga |
| Base de confianza pequeña y analizable en sistemas operativos y runtimes | Desconocido para muchos equipos, y las APIs existentes suponen acceso ambiental |

La tensión central está entre la delegación descentralizada y la supervisión centralizada. Las capacidades hacen fácil y seguro que componentes y personas usuarias compartan exactamente lo que quieren, sin ningún administrador de por medio, y esa misma libertad significa que ninguna tabla central lista quién tiene qué. Los sistemas que necesitan ambas cosas suelen ponerlas en capas: una política central (roles, relaciones) decide quién puede obtener una capacidad, y las capacidades llevan esa decisión al punto de uso, con duraciones cortas y cuidadores para la revocación.

## Notas de implementación

- **Las capacidades de red necesitan entropía o firmas.** Usa al menos 128 bits de aleatoriedad para los tokens opacos, o firma las capacidades con una expiración y los derechos exactos (como hacen las URLs firmadas en una [Clave de valet](../clave-de-valet/)). Nunca uses identificadores secuenciales.
- **No las filtres por descuido en URLs.** Las URLs de capacidad terminan en logs, en el historial del navegador y en headers `Referer`. Mantén cortas las duraciones y define una política de referrer restrictiva.
- **Pasa capacidades, no nombres.** Las APIs que aceptan una cadena de ruta y la abren con la autoridad propia del servicio recrean el diputado confundido. Acepta en su lugar un handle abierto, un cliente acotado o un token.
- **Atenúa en la frontera.** Dale al código que no es de confianza vistas de solo lectura, de un solo directorio, con límite de tasa o con límite de tiempo, construidas como objetos [Proxy](../proxy/) que no expongan el objeto subyacente.
- **Planifica la revocación desde el inicio** con cuidadores o expiración; no se puede añadir después a las referencias crudas.
- **Usa lo que hace cumplir la plataforma.** En Node.js, las referencias a objetos son una convención, porque cualquier módulo puede importar `fs`. Las fronteras reales vienen de los compartimentos de Hardened JavaScript, WASI, procesos separados con descriptores de archivo pasados, o una [Caja de arena](../caja-de-arena/).
- **Prueba la autoridad, no solo el comportamiento.** Verifica en las pruebas que un componente construido con una vista de solo lectura no tenga ningún método que escriba, y que los cuidadores revocados lancen una excepción.

## Usos conocidos

- Los descriptores de archivo de Unix son capacidades: una vez abierto, un descriptor se puede pasar entre procesos por sockets de dominio Unix (`SCM_RIGHTS`) y usarse sin más verificaciones de ruta.
- Capsicum, en FreeBSD, añade un modo de capacidades y derechos de grano fino sobre los descriptores de archivo para aislar aplicaciones.
- El microkernel seL4 y los sistemas KeyKOS y EROS controlan todo acceso mediante capacidades.
- El kernel Zircon de Fuchsia representa todo acceso a objetos del kernel como handles con derechos que se pueden reducir al duplicarlos.
- WebAssembly System Interface (WASI) les da a los módulos solo los directorios y sockets que el host abre de antemano para ellos.
- Hardened JavaScript (SES) y el lenguaje de programación E aplican el modelo de capacidades de objetos a los lenguajes de programación.
- Las URLs prefirmadas de Amazon S3 y las firmas de acceso compartido de Azure Storage son capacidades de red para objetos individuales.

## Patrones relacionados

- [Principio de mínimo privilegio](../principio-de-mínimo-privilegio/): las capacidades hacen del mínimo privilegio el valor predeterminado por construcción.
- [Clave de valet](../clave-de-valet/): una URL firmada, acotada y con expiración es una capacidad de red para un objeto de almacenamiento.
- [Caja de arena](../caja-de-arena/): el aislamiento que elimina la autoridad ambiental para que las capacidades sean el único camino a los recursos.
- [Token de acceso](../token-de-acceso/): un bearer token con alcance es una capacidad para una API; se aplican las mismas preocupaciones de filtración y revocación.
- [Proxy](../proxy/): los atenuadores y los cuidadores son proxies de protección.
- [Inyección de dependencias](../inyección-de-dependencias/): pasar colaboradores por constructores es la regla de dotación del modelo de capacidades de objetos aplicada al diseño.
- [Autorización delegada](../autorización-delegada/): las concesiones de OAuth acuñan tokens parecidos a capacidades a partir de la autoridad de una persona usuaria.
- [Control de acceso basado en relaciones](../control-de-acceso-basado-en-relaciones/): la alternativa basada en listas; la autoridad se busca de forma central en lugar de llevarse consigo.

## Referencias y lecturas adicionales

- Jack B. Dennis y Earl C. Van Horn, «Programming Semantics for Multiprogrammed Computations», *Communications of the ACM*, vol. 9, núm. 3, 1966. <https://doi.org/10.1145/365230.365252>
- Norm Hardy, «The Confused Deputy (or why capabilities might have been invented)», *ACM SIGOPS Operating Systems Review*, vol. 22, núm. 4, 1988. <https://doi.org/10.1145/54289.871709>
- Mark S. Miller, «Robust Composition: Towards a Unified Approach to Access Control and Concurrency Control», tesis doctoral, Johns Hopkins University, 2006. <http://www.erights.org/talks/thesis/>
- Mark S. Miller, Ka-Ping Yee y Jonathan Shapiro, «Capability Myths Demolished», informe técnico SRL2003-02, Johns Hopkins University Systems Research Laboratory, 2003.
- Robert N. M. Watson, Jonathan Anderson, Ben Laurie y Kris Kennaway, «Capsicum: Practical Capabilities for UNIX», 19th USENIX Security Symposium, 2010. <https://www.usenix.org/legacy/event/sec10/tech/full_papers/Watson.pdf>
- Henry M. Levy, *Capability-Based Computer Systems*, Digital Press, 1984.
- Documentación de Fuchsia, «Handles». <https://fuchsia.dev/fuchsia-src/concepts/kernel/handles>
- WebAssembly System Interface. <https://wasi.dev/>
- Wikipedia, «Capability-based security». <https://en.wikipedia.org/wiki/Capability-based_security>
