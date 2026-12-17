---
title: Economía de mecanismos
slug: economía-de-mecanismos
category: security
kind: pattern
summary: Mantén los mecanismos de seguridad lo más pequeños y simples posible, para que puedan revisarse, probarse y merecer confianza.
aliases:
  - Mantén simple el mecanismo de seguridad
  - Minimiza la base de computación de confianza
  - Economy of Mechanism
  - Keep the Security Mechanism Simple
  - Minimize the Trusted Computing Base
tags:
  - security
  - simplicity
  - design
  - saltzer-schroeder
related:
  - mantenlo-simple
  - mediación-completa
  - defensa-en-profundidad
  - diseño-abierto
  - valores-predeterminados-a-prueba-de-fallos
  - ley-de-gall
  - separación-de-privilegios-de-procesos
---
# Economía de mecanismos

## Resumen

La economía de mecanismos te pide mantener el diseño del código relevante para la seguridad lo más pequeño y simple posible. Los fallos de seguridad suelen estar en caminos que nadie ejercita en el uso normal, así que solo se encuentran con revisiones y pruebas cuidadosas, y estas funcionan solo con código lo bastante pequeño para entenderse por completo. Cada opción, cada modo heredado y cada generalización ingeniosa en un mecanismo de seguridad es otro lugar donde una persona atacante puede buscar.

## También conocido como

Mantén simple el mecanismo de seguridad (Keep the Security Mechanism Simple). Minimiza la [base de computación de confianza](https://en.wikipedia.org/wiki/Trusted_computing_base) (TCB, Minimize the Trusted Computing Base), que es la misma idea aplicada al conjunto de componentes de cuya corrección depende la seguridad.

## Intención

Hacer los mecanismos de seguridad lo bastante pequeños para inspeccionarlos línea por línea, probarlos exhaustivamente y razonar sobre ellos con confianza, quitando cada funcionalidad y cada camino que la protección no necesite estrictamente.

## Problema

Una plataforma de pagos envía webhooks a los comercios y recibe webhooks de su procesador de tarjetas. El código de verificación de los webhooks entrantes empezó pequeño: calcular un HMAC (código de autenticación de mensajes basado en hash) del cuerpo y compararlo con un encabezado. Después los requisitos llegaron uno por uno. Un procesador que enviaba las firmas en otro encabezado. Un segundo algoritmo de hash «por flexibilidad». Una variante en base64 además de hex. Un modo heredado para un socio antiguo que se saltaba la verificación cuando estaba presente un encabezado `X-Legacy-Partner`. Una bandera de funcionalidad para desactivar la verificación en staging, leída de una variable de entorno que también existe en producción. Una lógica de reintentos que volvía a analizar el cuerpo después de un paso de normalización de JSON, así que los bytes verificados no eran los bytes firmados.

Cada adición era razonable por sí sola. Juntas produjeron 400 líneas con una docena de caminos, la mayoría de los cuales solo se ejecutan en circunstancias raras. Quien prueba «firma válida aceptada, inválida rechazada» ejercita dos de ellos. Una persona atacante solo necesita encontrar un camino donde la verificación se omita o se debilite, y el encabezado heredado, la bandera de staging y el paso de normalización ofrecen uno cada uno.

Saltzer y Schroeder nombraron este principio en 1975 justo por esta razón. El uso ordinario de un sistema ejercita los caminos que otorgan acceso legítimo; no ejercita los caminos que deberían rechazar el acceso ilegítimo. Los errores en esos caminos permanecen invisibles hasta que alguien los busca, y la inspección línea por línea solo es práctica cuando hay pocas líneas.

## Contexto y fuerzas

- **Los requisitos se acumulan.** Cada socio, cada caso límite y cada migración piden una opción más.
- **La generalidad se siente como calidad.** Los algoritmos configurables, los formatos intercambiables y las alternativas de respaldo parecen buena ingeniería en el código de funcionalidades.
- **Los caminos raros son caminos sin probar.** El código que se ejecuta una vez al mes es el código que nadie ha mirado últimamente.
- **La complejidad oculta las interacciones.** Dos opciones seguras por separado pueden combinarse en una insegura.
- **Algo de complejidad es necesaria.** La rotación de claves, la migración de algoritmos y la compatibilidad hacia atrás son necesidades reales, y fingir lo contrario empuja la complejidad a otra parte.
- **La simplicidad cuesta esfuerzo.** Decirle que no a una opción, o borrar un modo heredado, cuesta tiempo de negociación.

## Solución

Trata el mecanismo de seguridad como un componente separado y pequeño, y defiende activamente su tamaño pequeño:

- **Aíslalo.** Pon la lógica crítica para la seguridad (autenticación, autorización, verificación de firmas, fronteras de sandbox) en un módulo pequeño con una interfaz estrecha, separado del código de funcionalidades que lo rodea.
- **Admite una sola forma.** Un algoritmo, un formato, un encabezado, un camino de código. Añade un segundo solo cuando un requisito concreto lo exija, y quita el primero cuando termine la migración.
- **Borra las opciones en lugar de desactivarlas por defecto.** Un modo inseguro desactivado sigue siendo un modo, alcanzable mediante una mala configuración.
- **Prefiere primitivas bien entendidas.** Usa la comparación de tiempo constante y el HMAC de una biblioteca estándar en lugar de escribir los tuyos.
- **Haz que se pueda probar por completo.** El mecanismo debería ser lo bastante pequeño para que puedas enumerar sus caminos y probar cada uno, incluido cada rechazo.

Los participantes son:

- **Mecanismo de seguridad**: el módulo pequeño que toma la decisión de protección.
- **Interfaz**: la superficie estrecha mediante la cual el resto del sistema lo usa.
- **Código de funcionalidades**: todo lo demás, que puede ser tan rico como necesite, porque está fuera de la base de confianza.

## Estructura

```mermaid
flowchart LR
    subgraph Untrusted["Feature code (large, changes often)"]
        Handler["Webhook handler"]
        Parsing["JSON parsing and business logic"]
    end
    subgraph TCB["Security mechanism (small, changes rarely)"]
        Verify["verifyWebhook(rawBody, headers, now)"]
    end
    Handler -->|raw bytes, headers| Verify
    Verify -->|verified or rejected| Handler
    Handler -->|only after verification| Parsing
```

El gestor pasa los bytes y los encabezados sin procesar a una sola función de verificación y actúa según un sí o un no. El análisis, el enrutamiento y la lógica de negocio ocurren solo después de que la verificación tiene éxito, así que nada de su complejidad queda dentro de la base de confianza.

## Ejemplo

Este es el verificador de webhooks después de que el equipo aplicó la economía de mecanismos. Admite un algoritmo, un encabezado, una codificación, y dos secretos solo durante la rotación. Verifica los bytes sin procesar recibidos, antes de cualquier análisis.

```typescript
import { createHmac, timingSafeEqual } from "node:crypto";

export type VerifyResult = { ok: true } | { ok: false; reason: "missing-header" | "malformed-header" | "stale" | "bad-signature" };

const HEADER = "x-signature";        // format: t=<unix seconds>,v1=<hex sha256 hmac>
const TOLERANCE_SECONDS = 300;

export function verifyWebhook(
  rawBody: Uint8Array,
  headers: Readonly<Record<string, string | undefined>>,
  secrets: readonly string[],         // current secret, plus the previous one during rotation
  nowSeconds: number,
): VerifyResult {
  const header = headers[HEADER];
  if (!header) return { ok: false, reason: "missing-header" };

  const match = /^t=(\d{1,12}),v1=([0-9a-f]{64})$/.exec(header);
  if (!match) return { ok: false, reason: "malformed-header" };

  const timestamp = Number(match[1]);
  if (Math.abs(nowSeconds - timestamp) > TOLERANCE_SECONDS) return { ok: false, reason: "stale" };

  const received = Buffer.from(match[2], "hex");
  for (const secret of secrets) {
    const expected = createHmac("sha256", secret).update(`${timestamp}.`).update(rawBody).digest();
    if (timingSafeEqual(expected, received)) return { ok: true };
  }
  return { ok: false, reason: "bad-signature" };
}
```

El gestor lo usa como puerta antes de que cualquier otra cosa toque la carga útil.

```typescript
interface IncomingRequest { rawBody: Uint8Array; headers: Record<string, string | undefined> }
interface PaymentEvent { id: string; type: "charge.succeeded" | "charge.refunded"; chargeId: string }

declare function loadWebhookSecrets(): readonly string[];
declare function handlePaymentEvent(event: PaymentEvent): Promise<void>;

export async function onProcessorWebhook(req: IncomingRequest): Promise<{ status: number }> {
  const result = verifyWebhook(req.rawBody, req.headers, loadWebhookSecrets(), Math.floor(Date.now() / 1000));
  if (!result.ok) {
    console.warn("webhook rejected", { reason: result.reason });
    return { status: 401 };
  }
  const event = JSON.parse(new TextDecoder().decode(req.rawBody)) as PaymentEvent;
  await handlePaymentEvent(event);
  return { status: 200 };
}
```

Como el mecanismo es una función pura de cuatro entradas, sus pruebas pueden cubrir cada camino, incluido cada rechazo:

```typescript
import { test } from "node:test";
import assert from "node:assert/strict";
import { createHmac } from "node:crypto";

const body = new TextEncoder().encode('{"id":"evt_1","type":"charge.succeeded","chargeId":"ch_9"}');
const sign = (secret: string, t: number) =>
  `t=${t},v1=${createHmac("sha256", secret).update(`${t}.`).update(body).digest("hex")}`;

test("every path of verifyWebhook", () => {
  const now = 1_765_400_000;
  assert.deepEqual(verifyWebhook(body, {}, ["s1"], now), { ok: false, reason: "missing-header" });
  assert.deepEqual(verifyWebhook(body, { "x-signature": "v1=abc" }, ["s1"], now), { ok: false, reason: "malformed-header" });
  assert.deepEqual(verifyWebhook(body, { "x-signature": sign("s1", now - 301) }, ["s1"], now), { ok: false, reason: "stale" });
  assert.deepEqual(verifyWebhook(body, { "x-signature": sign("other", now) }, ["s1"], now), { ok: false, reason: "bad-signature" });
  assert.deepEqual(verifyWebhook(body, { "x-signature": sign("s1", now) }, ["s1"], now), { ok: true });
  assert.deepEqual(verifyWebhook(body, { "x-signature": sign("old", now) }, ["new", "old"], now), { ok: true }); // rotation
});
```

Compara esto con la versión de 400 líneas. No hay ningún atajo heredado, porque el socio antiguo se migró y el modo se borró. No hay elección de algoritmo, así que ninguna persona atacante puede elegir uno más débil. No hay bandera de entorno, así que staging y producción ejecutan el mismo código, y staging recibe en cambio su propio secreto. La verificación se ejecuta sobre los bytes sin procesar, así que ningún paso de normalización puede hacer que los datos verificados difieran de los firmados. Toda la base de confianza para la autenticidad de los webhooks son unas 25 líneas que quien revisa puede leer en dos minutos.

## Cuándo usarlo

- En la autenticación, la autorización, la verificación de firmas, la gestión de sesiones y cualquier código que decida si confiar en una entrada.
- En los sandboxes, los analizadores en las fronteras de confianza y cualquier cosa que trate datos que no son de confianza en un contexto privilegiado.
- En el diseño y la configuración de protocolos criptográficos, donde cada opción adicional ha sido históricamente una fuente de ataques de degradación.
- Al revisar un componente de seguridad al que con el tiempo le han crecido opciones, modos o banderas.
- Al elegir entre construir una funcionalidad de seguridad y adoptar una biblioteca pequeña y bien revisada.

## Cuándo no usarlo

- No lo apliques a toda la aplicación con el mismo rigor. El código de funcionalidades puede ser tan rico como el producto necesite; el punto es mantenerlo fuera de la base de confianza.
- No quites la resiliencia necesaria. La rotación de claves (la lista de dos secretos de arriba) y la migración de algoritmos son requisitos reales; admítelos con el mecanismo más pequeño que funcione, y quita el camino antiguo cuando termine la migración.
- No confundas simple con ingenuo. Un mecanismo diminuto que omite la protección contra repeticiones o usa una comparación que no es de tiempo constante es pequeño y está mal.
- No sacrifiques las capas independientes por minimalismo. La [Defensa en profundidad](../defensa-en-profundidad/) añade mecanismos a propósito; mantén simple cada capa en lugar de quitar capas.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Los mecanismos pequeños pueden revisarse y probarse por completo | Algunos socios y clientes heredados pierden soporte |
| Menos opciones significa menos ataques de degradación y de confusión | Decirle que no a las funcionalidades necesita respaldo de la organización |
| Los caminos raros desaparecen en lugar de esconder errores | Menos flexibilidad puede significar migraciones disruptivas después |
| Más fácil de explicar, auditar y verificar formalmente | Sacar la complejidad del mecanismo puede moverla a quienes llaman |
| Respuesta a incidentes más rápida: menos lugares donde buscar | La simplicidad puede tentar a los equipos a escribir sus propias primitivas |

La tensión central está entre la flexibilidad y la certeza. Cada opción que añades a un mecanismo de seguridad lo hace útil para un llamador más y más difícil de confiar para todos. Resuélvelo trazando una línea firme entre la base de confianza y todo lo demás: la base de confianza se mantiene pequeña y aburrida, la flexibilidad vive fuera de ella, y cualquier cambio que haga crecer la base de confianza recibe una revisión de seguridad con la pregunta explícita «¿podemos cubrir esta necesidad sin añadir un camino?».

## Notas de implementación

- **Cuenta caminos, no líneas.** Una función corta con seis banderas es más compleja que una función más larga con un solo camino.
- **Borra los modos heredados según un calendario.** Cada modo de compatibilidad debería tener un dueño y una fecha de fin.
- **Evita los interruptores de «desactivar la seguridad».** Usa credenciales separadas por entorno en lugar de una bandera que apague las comprobaciones.
- **Verifica antes de analizar.** Ejecuta el mecanismo de seguridad sobre la entrada sin procesar, y después analiza. Los analizadores son grandes y no son parte de la base de confianza.
- **Reutiliza las primitivas estándar.** `timingSafeEqual` y `createHmac` son pequeñas, revisadas y mantenidas. La criptografía hecha a la medida es lo opuesto a la economía.
- **Relaciónalo con el principio general.** [Mantenlo simple](../mantenlo-simple/) se aplica en todas partes; la economía de mecanismos lo aplica con especial fuerza al código que protege todo lo demás. La [Ley de Gall](../ley-de-gall/) explica por qué los mecanismos simples que funcionan tienden a venir primero.
- **Separa el código privilegiado.** La [Separación de privilegios de procesos](../separación-de-privilegios-de-procesos/) reduce la parte de un programa que se ejecuta con autoridad, que es la economía de mecanismos a nivel de proceso.

## Usos conocidos

- WireGuard se diseñó con una base de código deliberadamente pequeña y un único conjunto fijo de primitivas criptográficas, en contraste con las suites de cifrado configurables de IPsec y OpenVPN; su artículo cita la facilidad de revisión como un objetivo.
- El microkernel seL4 mantiene su kernel de confianza lo bastante pequeño para que su implementación se haya verificado formalmente contra una especificación.
- El servidor de correo qmail de Daniel J. Bernstein se estructuró para minimizar el código que trata entradas que no son de confianza con privilegios, y su retrospectiva sobre su seguridad defiende eliminar código en lugar de añadir defensas.
- TLS 1.3 quitó muchas opciones presentes en versiones anteriores, incluido el intercambio de claves RSA estático y la renegociación, reduciendo la superficie de ataque del protocolo.
- La vulnerabilidad [Heartbleed](https://en.wikipedia.org/wiki/Heartbleed) de OpenSSL estaba en la implementación de la extensión heartbeat de TLS, una funcionalidad que rara vez se necesita, y se cita a menudo como argumento a favor de mecanismos de seguridad más pequeños.

## Patrones relacionados

- [Mantenlo simple](../mantenlo-simple/): el principio general de diseño; la economía de mecanismos es su forma crítica para la seguridad.
- [Mediación completa](../mediación-completa/): el monitor de referencia que media cada acceso debe ser lo bastante pequeño para verificarse.
- [Defensa en profundidad](../defensa-en-profundidad/): el contrapeso que añade capas; mantén económica cada una.
- [Diseño abierto](../diseño-abierto/): los mecanismos pequeños son más fáciles de publicar y de que otros los revisen.
- [Valores predeterminados a prueba de fallos](../valores-predeterminados-a-prueba-de-fallos/): un camino de permitir pequeño con todo lo demás negado es economía de mecanismos en la lógica de decisión.
- [Separación de privilegios de procesos](../separación-de-privilegios-de-procesos/): reduce la base de confianza dividiendo un programa.
- [Ley de Gall](../ley-de-gall/): los sistemas complejos que funcionan evolucionan a partir de sistemas simples que funcionaban.

## Referencias y lecturas adicionales

- Jerome H. Saltzer y Michael D. Schroeder, «The Protection of Information in Computer Systems», *Proceedings of the IEEE*, 63(9), 1975. <https://doi.org/10.1109/PROC.1975.9939>
- Bruce Schneier, «A Plea for Simplicity», *Information Security*, noviembre de 1999. <https://www.schneier.com/essays/archives/1999/11/a_plea_for_simplicit.html>
- Daniel J. Bernstein, «Some thoughts on security after ten years of qmail 1.0», 2007. <https://cr.yp.to/qmail/qmailsec-20071101.pdf>
- Jason A. Donenfeld, «WireGuard: Next Generation Kernel Network Tunnel», Network and Distributed System Security Symposium (NDSS), 2017. <https://www.wireguard.com/papers/wireguard.pdf>
- Gerwin Klein y otros, «seL4: Formal Verification of an OS Kernel», Proceedings of the 22nd ACM Symposium on Operating Systems Principles (SOSP), 2009.
- Eric Rescorla, «The Transport Layer Security (TLS) Protocol Version 1.3», RFC 8446, 2018. <https://www.rfc-editor.org/rfc/rfc8446>
- MITRE, «CWE-637: Unnecessary Complexity in Protection Mechanism (Not Using 'Economy of Mechanism')». <https://cwe.mitre.org/data/definitions/637.html>
- Ross Anderson, *Security Engineering: A Guide to Building Dependable Distributed Systems*, 3.ª edición, Wiley, 2020. <https://www.cl.cam.ac.uk/~rja14/book.html>
- Wikipedia, «Trusted computing base». <https://en.wikipedia.org/wiki/Trusted_computing_base>
