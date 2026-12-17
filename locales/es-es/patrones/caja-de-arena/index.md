---
title: Caja de arena
slug: caja-de-arena
category: security
kind: pattern
summary: Ejecuta el código no fiable o arriesgado dentro de un entorno confinado cuyo acceso a archivos, red, llamadas al sistema, memoria y tiempo está limitado, para que, haga lo que haga, el daño se quede dentro de la caja.
aliases:
  - Sandboxing
  - Confinamiento
  - Jaula
  - Sandbox
  - Confinement
  - Jail
tags:
  - isolation
  - untrusted-code
  - containment
  - least-privilege
related:
  - separación-de-privilegios-de-procesos
  - principio-de-mínimo-privilegio
  - seguridad-basada-en-capacidades
  - defensa-en-profundidad
  - mamparo
  - valores-predeterminados-a-prueba-de-fallos
  - plugin
  - codificación-de-salidas
---
# Caja de arena

## Resumen

Una caja de arena (sandbox) ejecuta código en el que no confías del todo (el script de un cliente, un analizador de documentos, una pestaña del navegador, un plugin de terceros) dentro de un entorno que restringe lo que puede tocar. La caja de arena decide qué archivos, endpoints de red, llamadas al sistema y cantidades de CPU y memoria puede usar el código, y hace cumplir esa decisión desde fuera del código. Si el código es malicioso o lo explotan, el atacante obtiene el control de la caja, no de tu sistema.

## También conocido como

Sandboxing, confinamiento (confinement), jaula (jail, por las jails de FreeBSD y la «jaula» más antigua de `chroot`).

## Intención

Contener los efectos del código que podría ser hostil o tener bugs ejecutándolo con un conjunto de recursos y permisos explícitamente acotado, que hace cumplir un mecanismo que el código no puede apagar.

## Problema

Imagina una plataforma de marketplace donde quienes venden escriben pequeñas funciones de JavaScript para personalizar los precios: «10 % de descuento cuando el carrito tiene tres o más artículos de mi tienda», «envío gratis a Canadá los martes». A quienes venden les encanta. La primera implementación ejecuta su código con `new Function(source)` dentro del servicio de precios.

En unas semanas, el servicio de precios tiene problemas. La regla de un vendedor contiene un bucle infinito accidental, y cada checkout que toca sus productos se cuelga hasta que matan el pod. Otra regla reserva un array enorme y el proceso se queda sin memoria, tumbando los checkouts de todos los demás vendedores. Después, una investigadora de seguridad envía una regla que lee `process.env`, encuentra la contraseña de la base de datos y la clave de API del proveedor de pagos, y las envía con `fetch` a un servidor que ella controla.

El equipo prueba después el módulo `vm` de Node, que ejecuta código en un contexto global separado. La documentación de Node.js dice claramente que el módulo `vm` no es un mecanismo de seguridad, y unos cuantos trucos conocidos a través de cadenas de constructores llegan de todos modos al objeto `process` del host. El código está en el mismo proceso, con la misma memoria y los mismos derechos del sistema operativo, así que una cerca a nivel de lenguaje es lo único que separa a un vendedor de las claves de pagos.

## Contexto y fuerzas

- **El código debe ejecutarse.** Apagar la función o revisar cada script a mano no escala, y el valor de negocio está en ejecutar código de los clientes.
- **El aislamiento debe resistir la intención.** Los bugs accidentales son fáciles de contener; un atacante decidido busca la capa más débil, incluidos los bugs del propio runtime del lenguaje.
- **Las fronteras fuertes cuestan sobrecarga.** Una máquina virtual por ejecución es muy segura y lenta para arrancar. Ejecutar dentro del proceso es rápido y casi imposible de asegurar.
- **El código en la caja necesita algunas capacidades.** Una regla de precios necesita el carrito; un renderizador de PDF necesita el archivo de entrada y un lugar donde escribir la salida. Muy poco acceso lo hace inútil.
- **Los recursos son parte de la seguridad.** Una caja que no puede leer tus secretos pero sí puede comerse todos los núcleos de CPU aun así te tumba.
- **Cada capa tiene bugs.** Los kernels, los runtimes y los hipervisores han tenido vulnerabilidades de escape, lo que argumenta a favor de apilar más de una.

## Solución

Ejecuta el código no fiable$1 en un dominio de protección separado cuyos permisos se fijan antes de que arranque el código y que hace cumplir algo que el código no puede alcanzar. Dale un conjunto explícito y mínimo de entradas, recoge una salida restringida y trata todo lo que devuelve como datos no fiable$1.

Una caja de arena tiene varias dimensiones, y una real atiende todas:

- **Frontera de aislamiento**: lo que separa el código del host. Las opciones van desde los runtimes de lenguaje (un módulo de WebAssembly, un isolate de V8), pasando por procesos del sistema operativo con namespaces y filtros de llamadas al sistema [seccomp](https://en.wikipedia.org/wiki/Seccomp), hasta contenedores con kernels en espacio de usuario (gVisor) y máquinas virtuales ligeras (Firecracker).
- **Capacidades**: los archivos, destinos de red, variables de entorno y APIs específicos que puede usar el código. Niega por defecto, concede de forma explícita.
- **Límites de recursos**: tiempo de CPU, tiempo de reloj, memoria, tamaño de archivos, número de procesos y tamaño de la salida.
- **Canal de comunicación**: una interfaz estrecha y estructurada entre el host y la caja, como JSON por la entrada y la salida estándar, con el host validando lo que devuelve.
- **Ciclo de vida**: una caja nueva por ejecución, o al menos por inquilino, para que una ejecución no pueda dejarle trampas a la siguiente.

Los participantes son:

- **Host**: tu aplicación de confianza, que prepara las entradas, lanza la caja, hace cumplir los plazos y valida las salidas.
- **Caja de arena**: el entorno confinado y el mecanismo que hace cumplir sus límites.
- **Invitado**: el código no fiable$1.
- **Intermediario** (opcional): un componente de confianza que realiza acciones privilegiadas específicas en nombre del invitado después de verificar cada solicitud.

Una caja de arena está relacionada con la [Separación de privilegios de procesos](../separación-de-privilegios-de-procesos/), y es distinta de ella. La separación de privilegios divide tu propio programa en una parte privilegiada y una sin privilegios para que un bug en el código expuesto no pueda usar los privilegios. Una caja de arena confina código, a menudo ajeno, en una caja con límites explícitos. Se combinan de forma natural: el proceso de renderizado de Chromium es un hijo con privilegios separados que además se ejecuta dentro de una caja de arena del sistema operativo. Un [Mamparo](../mamparo/) aísla pools de recursos por resiliencia, no por seguridad; una caja de arena espera que el código de adentro ataque.

## Estructura

```mermaid
flowchart LR
    subgraph Host[Pricing service: trusted]
        H[Rule executor]
    end
    subgraph Box[Sandbox: fresh per run]
        G[Seller rule]
    end
    H -- JSON input on stdin --> G
    G -- JSON result on stdout --> H
    H -. deadline, kill .-> Box
    Box -. no network, read-only fs, no secrets, CPU and memory caps .-> Limits[(Kernel enforcement)]
```

El servicio de precios escribe el carrito como JSON hacia la caja, arranca un temporizador y lee como máximo unos pocos kilobytes de salida. La caja no tiene namespace de red, solo ve una copia de solo lectura del runtime y del script ejecutor, tiene un entorno vacío y se ejecuta con límites de CPU y memoria. Si la regla entra en un bucle infinito, el host mata la caja cuando pasa el plazo. Si la regla es maliciosa, no encuentra nada que valga la pena robar ni forma de enviarlo a ninguna parte.

## Ejemplo

Este código en TypeScript es el lado del host. Lanza un ejecutor de Node.js dentro de bubblewrap (una pequeña herramienta de Linux que construye una caja de arena a partir de namespaces), con `prlimit` para los límites de CPU y tamaño de archivos, un plazo de tiempo de reloj, un tope de salida y la validación del resultado. Supone una distribución de Linux con `/usr` unificado.

```typescript
import { spawn } from "node:child_process";

export interface Cart { lines: { sku: string; sellerId: string; quantity: number; unitPriceCents: number }[]; country: string }
export interface Adjustment { sku: string; discountCents: number; reason: string }

export class SandboxError extends Error {
  constructor(message: string, public readonly kind: "timeout" | "crash" | "output") {
    super(message);
    this.name = "SandboxError";
  }
}

const RUNNER_DIR = "/opt/rules-runner"; // contains runner.mjs, owned by root, read-only

function sandboxArgs(): string[] {
  return [
    "--cpu=2", "--fsize=1048576", "--nofile=32", "--", // prlimit: CPU seconds, max file size, open files
    "bwrap",
    "--unshare-all",               // new user, PID, network, IPC, UTS, and cgroup namespaces
    "--die-with-parent", "--new-session", "--cap-drop", "ALL",
    "--ro-bind", "/usr", "/usr",
    "--symlink", "usr/lib", "/lib", "--symlink", "usr/lib64", "/lib64", "--symlink", "usr/bin", "/bin",
    "--ro-bind", RUNNER_DIR, "/runner",
    "--proc", "/proc", "--dev", "/dev", "--tmpfs", "/tmp",
    "--chdir", "/tmp",
    "/usr/bin/node", "--max-old-space-size=64", "/runner/runner.mjs",
  ];
}

export async function runPricingRule(ruleSource: string, cart: Cart, timeoutMs = 1_000): Promise<Adjustment[]> {
  const child = spawn("prlimit", sandboxArgs(), {
    env: {},                         // no secrets cross the boundary
    stdio: ["pipe", "pipe", "pipe"],
  });

  const MAX_OUTPUT = 16_384;
  let stdout = "";
  let overflow = false;
  child.stdout.setEncoding("utf8").on("data", (chunk: string) => {
    stdout += chunk;
    if (stdout.length > MAX_OUTPUT) { overflow = true; child.kill("SIGKILL"); }
  });
  child.stderr.resume(); // drain; a real system would keep a bounded tail for diagnostics

  const timer = setTimeout(() => child.kill("SIGKILL"), timeoutMs);
  child.stdin.end(JSON.stringify({ ruleSource, cart }));

  const exitCode = await new Promise<number | null>((resolve, reject) => {
    child.once("error", reject);
    child.once("close", (code) => resolve(code));
  }).finally(() => clearTimeout(timer));

  if (overflow) throw new SandboxError("Rule produced too much output", "output");
  if (exitCode === null) throw new SandboxError(`Rule exceeded ${timeoutMs} ms`, "timeout");
  if (exitCode !== 0) throw new SandboxError(`Rule exited with code ${exitCode}`, "crash");
  return parseAdjustments(stdout, cart);
}

// Output from the box is untrusted input: validate shape and business limits.
function parseAdjustments(raw: string, cart: Cart): Adjustment[] {
  let data: unknown;
  try { data = JSON.parse(raw); } catch { throw new SandboxError("Rule returned invalid JSON", "output"); }
  if (!Array.isArray(data) || data.length > cart.lines.length) throw new SandboxError("Unexpected result shape", "output");

  return data.map((item: unknown): Adjustment => {
    const a = item as Partial<Adjustment>;
    const line = cart.lines.find((l) => l.sku === a.sku);
    if (!line || typeof a.discountCents !== "number" || !Number.isInteger(a.discountCents)) {
      throw new SandboxError("Invalid adjustment", "output");
    }
    const maxDiscount = line.unitPriceCents * line.quantity;
    return {
      sku: line.sku,
      discountCents: Math.min(Math.max(0, a.discountCents), maxDiscount),
      reason: typeof a.reason === "string" ? a.reason.slice(0, 80) : "Seller promotion",
    };
  });
}
```

El código del checkout trata un fallo de la caja como «sin descuento del vendedor» y sigue adelante, así que una regla rota no puede bloquear una compra:

```typescript
declare function loadRule(sellerId: string): Promise<string | undefined>;
declare const log: { warn(msg: string, data: object): void };

export async function sellerAdjustments(cart: Cart): Promise<Adjustment[]> {
  const sellers = [...new Set(cart.lines.map((l) => l.sellerId))];
  const results = await Promise.all(sellers.map(async (sellerId) => {
    const source = await loadRule(sellerId);
    if (!source) return [];
    const ownLines = { ...cart, lines: cart.lines.filter((l) => l.sellerId === sellerId) }; // each seller sees only its own items
    try {
      return await runPricingRule(source, ownLines);
    } catch (error) {
      if (error instanceof SandboxError) {
        log.warn("seller rule failed", { sellerId, kind: error.kind });
        return []; // fail safe: no discount
      }
      throw error;
    }
  }));
  return results.flat();
}
```

La infraestructura añade las capas externas. El propio servicio de precios se ejecuta en un contenedor con un límite de memoria que hacen cumplir los grupos de control (cgroups), así que un heap de V8 desbocado queda topado dos veces. En una plataforma con necesidades más estrictas, reemplazarías bubblewrap con una microVM como Firecracker o un kernel en espacio de usuario como gVisor, con un coste de arranque mayor, y conservarías el mismo código del lado del host.

## Cuándo usarlo

- Ejecutas código escrito por clientes, inquilinos o el público: plugins, funciones de scripting, notebooks, funciones serverless, trabajos de integración continua.
- Analizas formatos complejos controlados por atacantes (imágenes, fuentes, PDFs, documentos de oficina, archivos comprimidos), donde los bugs de corrupción de memoria en los analizadores son comunes.
- Renderizas contenido no fiable$1 en un navegador, como HTML de personas usuarias en un iframe con el atributo `sandbox`, o widgets de terceros.
- Ejecutas dependencias o herramientas de terceros por cuya cadena de suministro no puedes responder del todo, y puedes confinarlas a un trabajo estrecho.
- Necesitas límites de recursos estrictos por inquilino para que la carga de uno no deje sin recursos a los demás.

## Cuándo no usarlo

- Cuando el código es tuyo, de confianza, y simplemente necesita menos derechos. Reduce los privilegios o divide el programa con la [Separación de privilegios de procesos](../separación-de-privilegios-de-procesos/) en lugar de construir una caja de arena completa.
- Cuando el invitado necesita legítimamente acceso amplio a datos sensibles. Una caja con las llaves dentro no protege nada; rediseña para que un intermediario haga la parte sensible.
- Cuando los presupuestos de latencia por llamada son más estrechos que el coste de arranque de la caja y no puedes agrupar ni reutilizar cajas de forma segura.
- Como reemplazo de parchear y revisar tu propio código. Una caja de arena limita el daño; no hace correcto el código vulnerable.
- Cuando un mecanismo a nivel de lenguaje, como el módulo `vm` de Node o un evaluador de expresiones hecho en casa, es la única frontera. Usa una capa de aislamiento real o un lenguaje de reglas deliberadamente diminuto y no Turing completo.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Contiene los exploits y los bugs en una caja sin acceso valioso | Sobrecarga de arranque, memoria y comunicación por ejecución |
| Te permite ofrecer una extensibilidad potente a personas que no son de confianza | Construir una caja de arena correcta es difícil; se encuentran escapes con regularidad en cada capa |
| Hace cumplir límites de recursos, protegiendo a los demás inquilinos | Las restricciones rompen casos de uso legítimos y necesitan un ajuste cuidadoso |
| Se apila bien con otras capas para la defensa en profundidad | Depurar dentro de una caja es más difícil: sin red, pocas herramientas, logs limitados |
| La interfaz estrecha con el host es fácil de auditar | Complejidad operativa: funciones del kernel, imágenes y runtimes que mantener |

La tensión central está entre la fuerza del aislamiento y el coste. El aislamiento dentro del proceso es rápido y frágil; las máquinas virtuales son fuertes y pesadas; los procesos y los contenedores quedan en medio. Elige la frontera que corresponda a lo hostil que puede ser el código y lo valioso que es el host, y después apila una segunda capa, porque cada tecnología de caja de arena tiene un historial de bugs de escape. Supón siempre que el invitado ya está comprometido, y diseña la interfaz para que un invitado comprometido no pueda hacer nada peor que devolver una respuesta mala.

## Notas de implementación

- **Niega por defecto.** Empieza desde nada (sin red, sin archivos, sin entorno) y añade solo lo que el invitado necesita. Cada capacidad concedida es una posible ruta de escape.
- **Nunca metas secretos.** Ni variables de entorno, ni credenciales montadas, ni tokens en la entrada. Si el invitado necesita llamar a una API, un intermediario del lado del host debe hacer la llamada después de verificar la solicitud.
- **Acota todo.** CPU, tiempo de reloj, memoria, disco, tamaño de la salida, número de procesos y descriptores de archivo. Una caja de arena sin plazo es un vector de denegación de servicio.
- **Trata la salida como hostil.** Valida la forma del resultado y aplica los límites de negocio, como hace `parseAdjustments`. Escápala al renderizar; ver [Codificación de salidas](../codificación-de-salidas/).
- **Prefiere instancias nuevas.** Reutilizar una caja entre inquilinos permite que uno deje estado (archivos, globales, cachés envenenadas) para el siguiente. Si agrupas por velocidad, reinicia a fondo y nunca compartas entre inquilinos.
- **Apila mecanismos.** Combina los namespaces con filtros seccomp, un usuario sin privilegios, sistemas de archivos de solo lectura y límites de recursos. Chromium, por ejemplo, apila varios mecanismos del sistema operativo por plataforma.
- **Falla de forma segura.** Cuando la caja falla o se acaba el tiempo, toma el camino conservador (sin descuento, no renderizar nada, rechazar el archivo), como recomiendan los [Valores predeterminados a prueba de fallos](../valores-predeterminados-a-prueba-de-fallos/).
- **Monitoriza los escapes y las anomalías.** Registra por inquilino las muertes de procesos, los timeouts y las llamadas al sistema negadas; un pico es o un bug o un ataque.

## Usos conocidos

- Los navegadores web aíslan los procesos de renderizado en cajas de arena del sistema operativo; los documentos de diseño de Chromium describen en detalle sus procesos intermediario y objetivo.
- El atributo `sandbox` de los `iframe` de HTML y la Content Security Policy confinan el contenido web no fiable$1 dentro de una página.
- WebAssembly ejecuta los módulos en una caja de arena con seguridad de memoria y sin acceso ambiental al host; WASI concede las capacidades del sistema de forma explícita.
- Cloudflare Workers ejecuta el código de los clientes en isolates de V8, con defensas adicionales a nivel de proceso.
- AWS Lambda ejecuta las funciones en microVMs Firecracker; gVisor de Google ofrece un kernel en espacio de usuario para contenedores.
- Deno niega el acceso a archivos, red y entorno a menos que se conceda con flags como `--allow-net`.
- `pledge` y `unveil` de OpenBSD y seccomp de Linux permiten que un programa se meta a sí mismo en una caja de arena después de arrancar.
- El Security Manager de Java, que alguna vez se usó para aislar applets, quedó obsoleto para su eliminación con el JEP 411, un recordatorio de lo difícil que es hacer bien una caja de arena dentro del lenguaje.

## Patrones relacionados

- [Separación de privilegios de procesos](../separación-de-privilegios-de-procesos/): divide tu propio programa para que la parte expuesta se ejecute sin privilegios; la parte sin privilegios a menudo también está en una caja de arena.
- [Principio de mínimo privilegio](../principio-de-mínimo-privilegio/): el principio que una caja de arena hace cumplir de forma mecánica.
- [Seguridad basada en capacidades](../seguridad-basada-en-capacidades/): un modelo en el que el código solo puede usar las autoridades que se le entregan explícitamente, que es como WASI y Deno conceden el acceso.
- [Defensa en profundidad](../defensa-en-profundidad/): las cajas de arena están diseñadas para ser una de varias capas.
- [Mamparo](../mamparo/): aísla recursos para resistir la sobrecarga, no a los atacantes.
- [Valores predeterminados a prueba de fallos](../valores-predeterminados-a-prueba-de-fallos/): lo que hace el host cuando falla la caja de arena.
- [Plugin](../plugin/): un mecanismo de extensión cuyos plugins, cuando no son de confianza, deberían ejecutarse en una caja de arena.
- [Codificación de salidas](../codificación-de-salidas/): trata lo que sale de la caja cuando se renderiza.

## Referencias y lecturas adicionales

- Ian Goldberg, David Wagner, Randi Thomas y Eric A. Brewer, «A Secure Environment for Untrusted Helper Applications: Confining the Wily Hacker», Proceedings of the 6th USENIX UNIX Security Symposium, 1996. <https://www.usenix.org/legacy/publications/library/proceedings/sec96/goldberg.html>
- Robert Wahbe, Steven Lucco, Thomas E. Anderson y Susan L. Graham, «Efficient Software-Based Fault Isolation», Proceedings of the 14th ACM Symposium on Operating Systems Principles (SOSP), 1993.
- Adam Barth, Collin Jackson, Charles Reis y el equipo de Google Chrome, «The Security Architecture of the Chromium Browser», informe técnico de Stanford, 2008. <https://seclab.stanford.edu/websec/chromium/chromium-security-architecture.pdf>
- The Chromium Projects, documento de diseño «Sandbox». <https://chromium.googlesource.com/chromium/src/+/main/docs/design/sandbox.md>
- Documentación del kernel de Linux, «Seccomp BPF (SECure COMPuting with filters)». <https://www.kernel.org/doc/html/latest/userspace-api/seccomp_filter.html>
- Documentación de Node.js, «VM (executing JavaScript)». <https://nodejs.org/api/vm.html>
- Documentación de Deno, «Security and permissions». <https://docs.deno.com/runtime/fundamentals/security/>
- Poul-Henning Kamp y Robert N. M. Watson, «Jails: Confining the omnipotent root», Proceedings of the 2nd International System Administration and Networking Conference (SANE), 2000.
- Wikipedia, «Sandbox (computer security)». <https://en.wikipedia.org/wiki/Sandbox_(computer_security)>
