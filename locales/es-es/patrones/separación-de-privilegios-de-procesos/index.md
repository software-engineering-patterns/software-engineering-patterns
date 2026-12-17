---
title: Separación de privilegios de procesos
slug: separación-de-privilegios-de-procesos
category: security
kind: pattern
summary: Divide un programa en una parte privilegiada pequeña que hace solo las operaciones que necesitan privilegios y una parte sin privilegios más grande que trata la entrada no fiable, conectadas por una interfaz estrecha y validada.
aliases:
  - Privsep
  - Monitor privilegiado
  - Separación de procesos
  - Privilege Separation
  - Privileged Monitor
  - Process Separation
tags:
  - least-privilege
  - process-isolation
  - attack-surface
  - containment
related:
  - principio-de-mínimo-privilegio
  - separación-de-privilegios
  - caja-de-arena
  - mediación-completa
  - economía-de-mecanismos
  - defensa-en-profundidad
  - seguridad-basada-en-capacidades
  - gestión-de-secretos
---
# Separación de privilegios de procesos

## Resumen

La separación de privilegios divide un programa en al menos dos procesos con derechos distintos. Un proceso privilegiado pequeño y escrito con cuidado (el monitor) tiene las claves, los derechos de root o los datos sensibles. Un proceso sin privilegios más grande (el worker) habla con el mundo exterior y analiza la entrada no fiable. El worker le pide al monitor las operaciones privilegiadas a través de una interfaz estrecha, y el monitor verifica cada solicitud. Si un atacante explota al worker, obtiene un proceso que casi no puede hacer nada por sí solo.

## También conocido como

Privsep (el término de OpenSSH), monitor privilegiado (privileged monitor), separación de procesos (process separation).

## Intención

Reducir al mínimo la cantidad de código que se ejecuta con privilegios, para que la parte grande, compleja y que trata entradas de un programa se pueda comprometer sin darle al atacante los privilegios del programa.

## Problema

Piensa en un servicio de reembolsos de una tienda en línea. Recibe solicitudes de reembolso de la herramienta de soporte y webhooks de un proveedor de pagos, las analiza y después envía instrucciones de reembolso firmadas al banco. La clave de firma vive en un archivo que el servicio puede leer, y el servicio escucha en el puerto 443.

Todo el código del servicio se ejecuta como un solo proceso con un solo conjunto de derechos. Eso incluye el analizador HTTP, el analizador JSON, una biblioteca multipart para los anexos, un verificador de firmas de webhooks y unas cuantas docenas de dependencias transitivas. Cualquier bug de seguridad de memoria, contaminación de prototipos, fallo de deserialización o dependencia maliciosa en cualquier parte de esa pila se ejecuta con acceso completo a la clave de firma. Un bug en un analizador, y un atacante puede firmar reembolsos arbitrarios a su propia cuenta.

Auditar cada línea es imposible; solo el árbol de dependencias son cientos de miles de líneas. Sin embargo, solo dos operaciones en todo el servicio necesitan de verdad privilegios: leer la clave para firmar un reembolso, y ligar el puerto de red. El problema es que esas dos operaciones comparten un espacio de direcciones con todo lo demás.

## Contexto y fuerzas

- **El privilegio atrae a los atacantes.** El proceso que tiene una clave o se ejecuta como root es el que vale la pena explotar.
- **El tratamiento de entradas es donde viven los bugs.** Los analizadores, las máquinas de estados de protocolos y las bibliotecas de terceros son grandes, complejos y están expuestos.
- **Las operaciones privilegiadas son pocas y simples.** Firma esto, abre ese archivo, liga ese puerto, cambia a ese usuario. Son fáciles de describir como un conjunto pequeño de solicitudes.
- **Dividir cuesta algo.** Dos procesos significan [comunicación entre procesos](https://en.wikipedia.org/wiki/Inter-process_communication) (IPC), serialización, más modos de fallo y más código que desplegar y probar.
- **Una división ingenua mueve el problema.** Si el monitor hace lo que le pida el worker, el atacante simplemente se lo pide; un [diputado confundido](https://en.wikipedia.org/wiki/Confused_deputy_problem) no es mejor que un proceso compartido.
- **Las necesidades de privilegios cambian con el tiempo.** Un servidor puede necesitar root para arrancar, la identidad de una persona después del login, y nada en absoluto mientras analiza una solicitud.

## Solución

Identifica las operaciones que necesitan privilegios. Muévelas a un proceso monitor pequeño que conserva el privilegio y no hace nada más. Ejecuta todo lo demás en un proceso worker que haya renunciado a todos los derechos que pueda: un ID de usuario separado y sin privilegios, un `chroot` o una vista vacía del sistema de archivos, sin acceso a claves e idealmente dentro de una [Caja de arena](../caja-de-arena/). Conecta ambos con un protocolo de IPC estrecho en el que cada mensaje nombra una operación con parámetros tipados.

El monitor trata cada solicitud como potencialmente hostil, porque el worker quizá ya esté comprometido. Valida los argumentos, aplica su propia política (límites, tasas, estado) y rechaza todo lo que esté fuera del protocolo. Nunca ejecuta un comando ni evalúa una expresión en nombre del worker.

Provos, Friedl y Honeyman, que aplicaron esto a OpenSSH, describen el monitor como una máquina de estados finitos que permite solo las solicitudes válidas en la fase actual. Antes de la autenticación, el worker puede pedirle al monitor que verifique una contraseña o una firma de clave pública; después de una autenticación exitosa, el monitor crea un worker nuevo con la identidad de la persona autenticada y nada más.

Los participantes son:

- **Monitor**: el proceso privilegiado. Pequeño, auditado y aburrido por diseño.
- **Worker**: el proceso sin privilegios. Trata la entrada de la red y todo el análisis.
- **Canal de IPC**: un pipe, un par de sockets o un canal de mensajes que lleva solicitudes y respuestas tipadas.
- **Política de solicitudes**: la lista de operaciones permitidas del monitor, con validación y límites para cada una.

No confundas este patrón con la [Separación de privilegios](../separación-de-privilegios/), el principio de diseño de Saltzer y Schroeder que dice que una acción sensible debería requerir dos condiciones independientes, como dos claves o dos aprobaciones. La separación de privilegios de procesos, en el sentido que se usa aquí, trata de dividir un programa para que la mayor parte se ejecute sin privilegios. Es una aplicación estructural del [Principio de mínimo privilegio](../principio-de-mínimo-privilegio/). A diferencia de una [Caja de arena](../caja-de-arena/), que confina código que consideras hostil, la separación de privilegios de procesos divide tu propio programa, y su worker a menudo se mete además en una caja de arena como capa extra.

## Estructura

```mermaid
flowchart LR
    Net((Internet)) -- untrusted requests --> W
    subgraph Worker[Worker: uid refunds-worker, no key, no secrets]
        W[HTTP and JSON parsing, business validation]
    end
    subgraph Monitor[Monitor: holds signing key, no network listener]
        M[Request policy and signer]
    end
    W -->|"sign-refund: orderId, amountCents"| M
    M -- signature or refusal --> W
    M -. bound socket handed over at start-up .-> W
    W -- signed instruction --> Bank((Bank API))
```

Al arrancar, el monitor lee la clave de firma y liga el puerto 443, y después arranca el worker con un usuario sin privilegios y le pasa el socket de escucha ya ligado. De ahí en adelante, solo el worker toca la red. Cuando necesita firmar un reembolso, envía una solicitud pequeña y tipada; el monitor verifica el importe contra sus propios límites y firma una carga que él mismo construye. Incluso un worker comprometido por completo solo puede obtener las firmas que permite la política del monitor.

## Ejemplo

El ejemplo usa procesos hijos de Node.js en un sistema POSIX. El monitor arranca como root (o con los permisos de archivo necesarios), carga una clave Ed25519, liga el puerto y crea el worker con otro ID de usuario y de grupo.

```typescript
// monitor.ts: the privileged side. Keep this file small.
import { fork } from "node:child_process";
import { createPrivateKey, sign, type KeyObject } from "node:crypto";
import { readFileSync } from "node:fs";
import { createServer } from "node:net";

export type MonitorRequest = { id: string; op: "sign-refund"; orderId: string; amountCents: number };
export type MonitorResponse =
  | { id: string; ok: true; payload: string; signature: string }
  | { id: string; ok: false; error: string };

const WORKER_UID = 2001;  // refunds-worker
const WORKER_GID = 2001;
const MAX_REFUND_CENTS = 50_000;
const DAILY_BUDGET_CENTS = 2_000_000;

const key: KeyObject = createPrivateKey(readFileSync("/etc/refunds/signing-key.pem")); // root-only file
let spentToday = 0;
let budgetDay = new Date().toISOString().slice(0, 10);
const signedOrders = new Set<string>();

function handle(req: MonitorRequest): MonitorResponse {
  if (req.op !== "sign-refund") return { id: req.id, ok: false, error: "unknown operation" };
  if (typeof req.orderId !== "string" || !/^ord_[a-z0-9]{12}$/.test(req.orderId)) {
    return { id: req.id, ok: false, error: "bad order id" };
  }
  if (!Number.isInteger(req.amountCents) || req.amountCents < 1 || req.amountCents > MAX_REFUND_CENTS) {
    return { id: req.id, ok: false, error: "amount outside limits" };
  }
  const today = new Date().toISOString().slice(0, 10);
  if (today !== budgetDay) { budgetDay = today; spentToday = 0; signedOrders.clear(); }
  if (signedOrders.has(req.orderId)) return { id: req.id, ok: false, error: "already refunded today" };
  if (spentToday + req.amountCents > DAILY_BUDGET_CENTS) return { id: req.id, ok: false, error: "daily budget exhausted" };

  // The monitor builds the payload itself; the worker never supplies bytes to sign.
  const payload = JSON.stringify({ type: "refund", orderId: req.orderId, amountCents: req.amountCents, currency: "USD", issuedAt: new Date().toISOString() });
  spentToday += req.amountCents;
  signedOrders.add(req.orderId);
  return { id: req.id, ok: true, payload, signature: sign(null, Buffer.from(payload), key).toString("base64") };
}

const listener = createServer().listen(443, () => {
  const worker = fork(new URL("./worker.js", import.meta.url), [], {
    uid: WORKER_UID,
    gid: WORKER_GID,
    env: { NODE_ENV: "production", BANK_API_URL: "https://bank.example/refunds" }, // no secrets
    serialization: "json",
  });
  worker.send({ type: "listen" }, listener); // hand over the bound socket
  worker.on("message", (msg) => worker.send(handle(msg as MonitorRequest)));
  worker.on("exit", (code) => {
    console.error(`worker exited with ${code}; shutting down`);
    process.exit(1); // let the supervisor restart both, with fresh state
  });
});
```

El worker es dueño de todo el código complejo. Nunca ve la clave, y solo llega a la funcionalidad privilegiada a través de una función tipada:

```typescript
// worker.ts: the unprivileged side. Parsers, frameworks, and dependencies live here.
import { randomUUID } from "node:crypto";
import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import type { Server } from "node:net";
import type { MonitorRequest, MonitorResponse } from "./monitor.js";

const pending = new Map<string, (res: MonitorResponse) => void>();

process.on("message", (message: unknown, handle: unknown) => {
  const msg = message as MonitorResponse | { type: "listen" };
  if ("type" in msg && msg.type === "listen" && handle) {
    createServer(onRequest).listen(handle as Server);
    return;
  }
  const res = msg as MonitorResponse;
  pending.get(res.id)?.(res);
  pending.delete(res.id);
});

function requestRefundSignature(orderId: string, amountCents: number): Promise<{ payload: string; signature: string }> {
  const req: MonitorRequest = { id: randomUUID(), op: "sign-refund", orderId, amountCents };
  return new Promise((resolve, reject) => {
    pending.set(req.id, (res) => (res.ok ? resolve(res) : reject(new Error(res.error))));
    process.send!(req);
  });
}

async function onRequest(req: IncomingMessage, res: ServerResponse): Promise<void> {
  try {
    const body = await readJson(req, 8_192);         // untrusted parsing happens here, unprivileged
    const { orderId, amountCents } = body as { orderId: string; amountCents: number };
    const signed = await requestRefundSignature(orderId, amountCents);
    const bank = await fetch(process.env.BANK_API_URL!, {
      method: "POST",
      headers: { "content-type": "application/json", "x-signature": signed.signature },
      body: signed.payload,
    });
    res.writeHead(bank.ok ? 202 : 502).end();
  } catch (error) {
    res.writeHead(400, { "content-type": "application/json" }).end(JSON.stringify({ error: String(error) }));
  }
}

async function readJson(req: IncomingMessage, limit: number): Promise<unknown> {
  let raw = "";
  for await (const chunk of req) {
    raw += chunk;
    if (raw.length > limit) throw new Error("body too large");
  }
  return JSON.parse(raw);
}
```

Supón que la biblioteca multipart del worker tiene un bug de ejecución remota de código. El atacante ahora ejecuta código como `refunds-worker`. No puede leer el archivo de la clave. No puede pedirle al monitor que firme bytes arbitrarios, porque el monitor construye la carga. Lo más que puede hacer es solicitar reembolsos dentro del tope por reembolso y del presupuesto diario del monitor, que además son exactamente los números que vigilan tus alertas. Es un mal día, no una catástrofe.

Una versión de producción además autenticaría a quienes llaman en el worker, verificaría en el monitor o en un servicio posterior que el pedido existe y se pagó, metería al worker en una caja de arena con seccomp o un perfil de contenedor, y registraría cada decisión del monitor en una [Pista de auditoría](../pista-de-auditoría/).

## Cuándo usarlo

- Un programa expuesto a la red necesita un privilegio (root, una clave privada, una credencial de base de datos con derechos de escritura) para un número pequeño de operaciones bien definidas.
- El programa analiza entradas complejas, controladas por atacantes, con código grande o de terceros.
- Puedes describir las operaciones privilegiadas como una lista corta de solicitudes tipadas que el monitor puede validar en sus propios términos.
- Las distintas fases de una sesión necesitan derechos distintos, como antes y después de la autenticación.
- Tu modelo de amenazas incluye dependencias comprometidas, y quieres que se ejecuten sin acceso a secretos.

## Cuándo no usarlo

- El programa no necesita ningún privilegio; simplemente córrelo como un usuario sin privilegios según el [Principio de mínimo privilegio](../principio-de-mínimo-privilegio/).
- Las operaciones privilegiadas son amplias y abiertas («ejecuta esta consulta», «lee esta ruta»). Un monitor que las reenvía es un diputado confundido; primero rediseña las operaciones.
- Todo el programa es lo bastante pequeño y simple para auditarlo, y el proceso extra añadiría más complejidad de la que quita.
- El privilegio se puede soltar por completo después de arrancar. Ligar un puerto y después llamar a `setuid` con un usuario sin privilegios, o recibir los sockets del gestor de servicios, puede ser todo lo que necesitas.
- Puedes mover la operación privilegiada a un servicio separado, como un servicio de gestión de claves que firma bajo solicitud. Eso es separación de privilegios entre máquinas, y a menudo encaja mejor en los despliegues en la nube.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Un bug en la parte grande y expuesta no entrega los privilegios | Más procesos, código de IPC y modos de fallo que gestionar |
| El código privilegiado es lo bastante pequeño para revisarlo con cuidado | Diseñar un protocolo de solicitudes estrecho y seguro requiere pensarlo de verdad |
| Las políticas del monitor limitan el daño incluso después de un compromiso | La IPC añade latencia a cada operación privilegiada |
| Funciona bien con caja de arena, chroot y seccomp para el worker | Específico de la plataforma: los IDs de usuario, el paso de descriptores de archivo y las APIs de procesos varían |
| Hace explícita y comprobable la frontera de seguridad | Un monitor descuidado que confía en su worker da una falsa sensación de seguridad |

La tensión central está entre lo estrecho de la interfaz y la comodidad del programa. Un monitor que ofrece «firma estos bytes» es fácil de usar y casi no vale nada; uno que ofrece «firma un reembolso de 500 $ como máximo para un pedido que no se ha reembolsado hoy» es más seguro y exige que el monitor entienda el dominio. Apunta a la interfaz más estrecha con la que pueda vivir el worker, lleva al monitor las decisiones que limitan el daño, y mantén el monitor lo bastante pequeño para que una sola persona pueda leerlo completo.

## Notas de implementación

- **Mantén diminuto el monitor.** Sin frameworks, con dependencias mínimas, sin analizar formatos complejos. Su tamaño es su argumento de seguridad, en línea con la [Economía de mecanismos](../economía-de-mecanismos/).
- **Deja que el monitor construya lo que firma o ejecuta.** Acepta parámetros estructurados, nunca blobs opacos para firmar ni comandos para ejecutar.
- **Valida cada solicitud**, en cada llamada, como exige la [Mediación completa](../mediación-completa/); el worker puede estar mintiendo.
- **Suelta los privilegios de forma irrevocable en el worker.** Cambia el grupo antes que el usuario, verifica que el cambio tuvo éxito y asegúrate de que el worker no pueda recuperar privilegios (sin set-user-ID guardado, sin descriptores de archivo heredados hacia secretos). Pasar `uid` y `gid` al crear el proceso evita que el código del worker se ejecute alguna vez como root.
- **Confina más al worker.** Una raíz vacía y de solo lectura (OpenSSH usa `/var/empty`), un filtro seccomp y ningún secreto en el entorno convierten al worker en una [Caja de arena](../caja-de-arena/).
- **Falla en modo cerrado.** Si el worker muere o se porta mal, reinícialo limpio en lugar de confiar en su estado. Si el monitor tiene dudas, que rechace.
- **Prueba la frontera.** Escribe pruebas que envíen directamente al monitor solicitudes mal formadas, fuera de orden y fuera de la política, como lo haría un worker comprometido.

## Usos conocidos

- OpenSSH usa separación de privilegios desde 2002: un hijo sin privilegios y con chroot gestiona el protocolo de red antes de la autenticación, y un monitor privilegiado hace las verificaciones de autenticación.
- Postfix está construido con muchos procesos pequeños con privilegios distintos, coordinados por un proceso maestro; la mayoría nunca se ejecuta como root.
- qmail separa sus componentes en procesos con distintos IDs de usuario, un diseño que Daniel J. Bernstein revisó en su artículo de 2007 sobre la seguridad de qmail.
- El proceso del navegador de Chromium tiene los privilegios y media las solicitudes, mientras que los procesos de renderizado que analizan el contenido web se ejecutan con muy pocos derechos.
- OpenBSD aplica la separación de privilegios en muchos daemons del sistema base, a menudo combinada con `pledge` y `unveil`.

## Patrones relacionados

- [Principio de mínimo privilegio](../principio-de-mínimo-privilegio/): el principio; la separación de privilegios de procesos es una forma estructural de aplicarlo dentro de un programa.
- [Separación de privilegios](../separación-de-privilegios/): una idea distinta con un nombre parecido, que exige dos condiciones independientes para una acción sensible.
- [Caja de arena](../caja-de-arena/): confina código en una caja con límites explícitos; a menudo se aplica al worker.
- [Mediación completa](../mediación-completa/): el monitor verifica cada solicitud, cada vez.
- [Economía de mecanismos](../economía-de-mecanismos/): la razón por la que el monitor debe mantenerse pequeño y simple.
- [Defensa en profundidad](../defensa-en-profundidad/): la separación de privilegios es una capa, junto con la caja de arena y la monitorización.
- [Seguridad basada en capacidades](../seguridad-basada-en-capacidades/): pasarle al worker un socket ya ligado es una entrega de capacidad, que concede exactamente una autoridad.
- [Gestión de secretos](../gestión-de-secretos/): mantiene las claves por completo fuera del entorno del worker.

## Referencias y lecturas adicionales

- Niels Provos, Markus Friedl y Peter Honeyman, «Preventing Privilege Escalation», Proceedings of the 12th USENIX Security Symposium, 2003. <https://www.usenix.org/conference/12th-usenix-security-symposium/preventing-privilege-escalation>
- Niels Provos, «Privilege Separated OpenSSH». <http://www.citi.umich.edu/u/provos/ssh/privsep.html>
- Jerome H. Saltzer y Michael D. Schroeder, «The Protection of Information in Computer Systems», Proceedings of the IEEE, volumen 63, número 9, 1975. <https://doi.org/10.1109/PROC.1975.9939>
- Daniel J. Bernstein, «Some thoughts on security after ten years of qmail 1.0», 2007. <https://cr.yp.to/qmail/qmailsec-20071101.pdf>
- Documentación de Postfix, «Postfix Architecture Overview». <https://www.postfix.org/OVERVIEW.html>
- Adam Barth, Collin Jackson, Charles Reis y el equipo de Google Chrome, «The Security Architecture of the Chromium Browser», informe técnico de Stanford, 2008. <https://seclab.stanford.edu/websec/chromium/chromium-security-architecture.pdf>
- Wikipedia, «Privilege separation». <https://en.wikipedia.org/wiki/Privilege_separation>
- Wikipedia, «Privilege escalation». <https://en.wikipedia.org/wiki/Privilege_escalation>
