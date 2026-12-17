---
title: Autenticación multifactor
slug: autenticación-multifactor
category: security
kind: pattern
summary: Exige pruebas de al menos dos tipos de evidencia independientes (algo que sabes, que tienes o que eres) antes de tratar un login como autenticado.
aliases:
  - MFA
  - Autenticación de dos factores
  - 2FA
  - Autenticación reforzada
  - Multi-Factor Authentication
  - Two-Factor Authentication
  - Step-Up Authentication
tags:
  - authentication
  - identity
  - account-security
related:
  - hash-de-contraseñas-con-sal
  - inicio-de-sesión-único
  - identidad-federada
  - arquitectura-de-confianza-cero
  - defensa-en-profundidad
  - limitación-de-tasa
  - pista-de-auditoría
  - clave-de-api
---
# Autenticación multifactor

## Resumen

La autenticación multifactor (MFA, por sus siglas en inglés) le pide a una persona que demuestre quién es con dos o más tipos de evidencia independientes: algo que sabe (una contraseña), algo que tiene (un teléfono, una clave de seguridad) o algo que es (una huella digital). Un atacante que roba un factor, como una contraseña de una brecha, sigue sin poder iniciar sesión. Las formas más fuertes además atan la prueba al sitio web real, lo que derrota al phishing.

## También conocido como

Autenticación de dos factores (2FA, two-factor authentication) cuando se usan exactamente dos factores. Autenticación reforzada (step-up authentication) cuando se pide un segundo factor solo para acciones sensibles. La verificación en dos pasos es un término relacionado, pero dos pasos del mismo tipo (dos contraseñas) no son multifactor.

## Intención

Hacer que tomar el control de una cuenta requiera comprometer varias cosas independientes a la vez, para que el fallo más común (una contraseña robada o adivinada) ya no baste para hacerse pasar por una persona usuaria.

## Problema

Operas una plataforma de nómina. La persona administradora de cada cliente inicia sesión con un correo y una contraseña y puede cambiar los datos bancarios de cada persona empleada. Un lunes, tres administradores informan de que los sueldos se fueron a cuentas desconocidas. Tus logs muestran logins exitosos desde países nuevos con las contraseñas correctas. Ninguno de tus sistemas sufrió una brecha: los administradores reutilizaron contraseñas que se filtraron de una tienda en línea sin relación, y los atacantes probaron esos pares contra tu página de login. Esto es el [relleno de credenciales](https://en.wikipedia.org/wiki/Credential_stuffing) (credential stuffing), y funciona porque una contraseña es un secreto único y copiable.

Mejores reglas de contraseñas no arreglan esto. Las personas reutilizan contraseñas, caen en phishing y las escriben en páginas de login falsas. La limitación de tasa hace más lento adivinar, pero una contraseña correcta al primer intento pasa sin problema. Necesitas que el login dependa de algo que no tiene un atacante que solo tiene la contraseña.

## Contexto y fuerzas

- **Las contraseñas se filtran a gran escala.** Los compendios de brechas contienen miles de millones de credenciales, y la reutilización es común. No puedes controlar lo que hacen las personas en otros sitios.
- **El phishing es barato.** Una página de login falsa convincente captura una contraseña, y a menudo también un código de un solo uso, y los retransmite en tiempo real.
- **La fricción cuesta logins.** Cada paso extra pierde a algunas personas y crea tickets de soporte, sobre todo solicitudes de recuperación.
- **Los dispositivos se pierden.** Los teléfonos se reemplazan, las claves de seguridad se extravían, y la recuperación es donde muchos esquemas de MFA son más débiles.
- **Los factores difieren en fortaleza.** Los códigos por SMS se pueden interceptar o redirigir con ataques de [cambio de SIM](https://en.wikipedia.org/wiki/SIM_swap_scam). Los códigos generados por una app resisten eso pero aún se pueden obtener por phishing. Los autenticadores de clave pública atados al origen del sitio resisten el phishing.
- **No todas las acciones llevan el mismo riesgo.** Leer un recibo de nómina y cambiar los datos bancarios merecen distintos niveles de garantía.

## Solución

Trata la autenticación como reunir evidencia hasta que la sesión alcance el nivel de garantía requerido. Después del primer factor (normalmente la contraseña, verificada contra un hash como en el [Hash de contraseñas con sal](../hash-de-contraseñas-con-sal/)), el servidor no emite una sesión completa. Emite un estado «pendiente», limitado y de corta duración, que solo sirve para completar un segundo factor. Solo cuando se verifica un segundo factor independiente, el servidor emite una sesión marcada con los factores usados y la hora de la autenticación.

Segundos factores comunes, de más débil a más fuerte:

- **Códigos de un solo uso por SMS o voz.** Muy disponibles, pero vulnerables a la intercepción y al cambio de SIM. NIST SP 800-63B los clasifica como autenticador restringido.
- **Contraseñas de un solo uso basadas en tiempo (TOTP).** Una app autenticadora deriva un código de seis dígitos a partir de un secreto compartido y la hora actual, como define el RFC 6238. Funciona sin conexión y resiste el cambio de SIM, pero un sitio de phishing puede retransmitir el código.
- **Aprobación por notificación push.** El servidor envía un aviso a una app registrada. Es cómodo, pero las personas pueden rendirse ante avisos repetidos («fatiga de MFA»), así que añade coincidencia de números.
- **Autenticadores de clave pública.** Las claves de seguridad y los autenticadores de plataforma que usan [WebAuthn](https://en.wikipedia.org/wiki/WebAuthn) (FIDO2, incluidas las passkeys) firman un reto del servidor con una clave privada acotada al origen del sitio. Un dominio de phishing recibe una firma que no puede usar, lo que los hace resistentes al phishing.

Los participantes son:

- **Persona usuaria y autenticadores**: la persona más los dispositivos o secretos que producen evidencia.
- **Verificador**: el servicio de login que verifica cada factor y lleva el registro de cuáles se han cumplido.
- **Servicio de registro**: registra autenticadores y genera códigos de recuperación, detrás de una autenticación reciente.
- **Emisor de sesiones**: emite sesiones que registran los métodos y la hora de autenticación, para que el código posterior pueda exigir una autenticación reforzada.
- **Proceso de recuperación**: el camino para las personas que pierden un factor, que debe ser al menos tan fuerte como los factores que evita.

## Estructura

```mermaid
stateDiagram-v2
    [*] --> Anonymous
    Anonymous --> PasswordVerified: correct password
    Anonymous --> Anonymous: wrong password (rate limited)
    PasswordVerified --> Authenticated: valid second factor
    PasswordVerified --> Anonymous: timeout or too many failures
    Authenticated --> StepUpRequired: sensitive action, auth too old
    StepUpRequired --> Authenticated: fresh second factor
```

Una persona usuaria empieza como anónima. Una contraseña correcta la lleva a un estado intermedio que no concede nada salvo el derecho de presentar un segundo factor, y ese estado expira en minutos. Un segundo factor válido produce una sesión completa que registra qué factores se usaron y cuándo. Después, una operación sensible como cambiar los datos bancarios verifica lo reciente que es la autenticación y, si es demasiado antigua, envía a la persona a una autenticación reforzada que vuelve a pedir un factor.

## Ejemplo

Este ejemplo implementa TOTP como segundo factor con los módulos integrados de Node.js. Deriva los códigos según el RFC 6238, acepta un paso de tiempo de desfase del reloj en cualquier dirección y se niega a aceptar el mismo código dos veces, como recomienda el RFC 6238.

```typescript
import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";

const STEP_SECONDS = 30;
const DIGITS = 6;

function hotp(secret: Buffer, counter: bigint): string {
  const message = Buffer.alloc(8);
  message.writeBigUInt64BE(counter);
  const digest = createHmac("sha1", secret).update(message).digest();
  const offset = digest[digest.length - 1] & 0x0f;
  const binary = digest.readUInt32BE(offset) & 0x7fffffff;
  return (binary % 10 ** DIGITS).toString().padStart(DIGITS, "0");
}

const BASE32 = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
function base32(bytes: Buffer): string {
  let bits = 0;
  let value = 0;
  let out = "";
  for (const byte of bytes) {
    value = (value << 8) | byte;
    bits += 8;
    while (bits >= 5) {
      out += BASE32[(value >>> (bits - 5)) & 31];
      bits -= 5;
    }
  }
  if (bits > 0) out += BASE32[(value << (5 - bits)) & 31];
  return out;
}

export interface TotpEnrollment {
  secret: Buffer;     // store encrypted at rest
  lastUsedStep: bigint;
}

export function enrollTotp(issuer: string, account: string) {
  const secret = randomBytes(20);
  const label = encodeURIComponent(`${issuer}:${account}`);
  const uri = `otpauth://totp/${label}?secret=${base32(secret)}&issuer=${encodeURIComponent(issuer)}`;
  return { enrollment: { secret, lastUsedStep: -1n } satisfies TotpEnrollment, provisioningUri: uri };
}

export function verifyTotp(enrollment: TotpEnrollment, code: string, nowMs = Date.now()): bigint | null {
  if (!/^\d{6}$/.test(code)) return null;
  const current = BigInt(Math.floor(nowMs / 1000 / STEP_SECONDS));
  for (const drift of [0n, -1n, 1n]) {
    const step = current + drift;
    if (step <= enrollment.lastUsedStep) continue; // replay protection
    const expected = Buffer.from(hotp(enrollment.secret, step));
    if (timingSafeEqual(expected, Buffer.from(code))) return step;
  }
  return null;
}
```

El flujo de login mantiene separados el paso de la contraseña y el del segundo factor, limita los intentos en el estado pendiente y registra cómo se autenticó la sesión para que las operaciones sensibles puedan exigir un segundo factor reciente.

```typescript
interface PendingLogin { userId: string; expiresAt: number; attempts: number }
interface Session { userId: string; methods: ("pwd" | "otp")[]; authTime: number }

declare const users: {
  verifyPassword(email: string, password: string): Promise<string | null>;
  totpFor(userId: string): Promise<TotpEnrollment | null>;
  saveLastUsedStep(userId: string, step: bigint): Promise<void>;
};
declare const pending: Map<string, PendingLogin>;
declare const audit: (event: string, userId: string) => void;

const PENDING_TTL_MS = 5 * 60_000;
const MAX_OTP_ATTEMPTS = 5;
const STEP_UP_MAX_AGE_MS = 10 * 60_000;

export async function startLogin(email: string, password: string) {
  const userId = await users.verifyPassword(email, password);
  if (!userId) return { ok: false as const };
  const loginId = randomBytes(16).toString("base64url");
  pending.set(loginId, { userId, expiresAt: Date.now() + PENDING_TTL_MS, attempts: 0 });
  return { ok: true as const, loginId, next: "totp" as const };
}

export async function completeLogin(loginId: string, code: string): Promise<Session | null> {
  const state = pending.get(loginId);
  if (!state || state.expiresAt < Date.now()) return null;
  if (++state.attempts > MAX_OTP_ATTEMPTS) {
    pending.delete(loginId);
    audit("mfa.locked", state.userId);
    return null;
  }
  const enrollment = await users.totpFor(state.userId);
  const step = enrollment ? verifyTotp(enrollment, code) : null;
  if (step === null) return null;

  await users.saveLastUsedStep(state.userId, step);
  pending.delete(loginId);
  audit("mfa.success", state.userId);
  return { userId: state.userId, methods: ["pwd", "otp"], authTime: Date.now() };
}

export function requireRecentMfa(session: Session): void {
  const fresh = Date.now() - session.authTime <= STEP_UP_MAX_AGE_MS;
  if (!session.methods.includes("otp") || !fresh) {
    throw new Error("step_up_required"); // client re-prompts for a code
  }
}

// Usage: changing payout details requires a recent second factor.
export async function updateBankAccount(session: Session, iban: string) {
  requireRecentMfa(session);
  // ...persist the new IBAN and notify the user through a separate channel
}
```

Fíjate en lo que no hace el estado pendiente: no es una sesión, no puede leer datos y muere después de cinco minutos o cinco códigos incorrectos. Guardar `lastUsedStep` impide que un atacante que ve un código por encima del hombro lo reutilice dentro de la misma ventana de 30 segundos. Para resistir el phishing, añadirías WebAuthn junto a TOTP; su lado del servidor verifica firmas sobre un reto y el origen, algo que conviene hacer con una biblioteca mantenida y no a mano.

## Cuándo usarlo

- Cualquier cuenta que pueda mover dinero, cambiar pagos, leer datos personales sensibles o administrar otras cuentas.
- El acceso del personal al correo, al control de versiones, a las consolas de la nube, a las VPN y a los sistemas de producción.
- Aplicaciones de consumo donde el relleno de credenciales es un riesgo conocido, ofrecida al menos como opción y promovida con incentivos.
- Como autenticación reforzada antes de acciones de alto riesgo como cambiar contraseñas, añadir beneficiarios o exportar datos.
- Cuando los marcos de cumplimiento la exigen, como PCI DSS para el acceso administrativo a los entornos de datos de titulares de tarjetas.

## Cuándo no usarlo

- Para llamadas de máquina a máquina. Los programas no pueden cargar un teléfono; usa [TLS mutuo](../tls-mutuo/), identidad de cargas de trabajo o [Claves de API](../clave-de-api/) con alcance.
- Cuando ya delegas el login a un proveedor de identidad mediante [Inicio de sesión único](../inicio-de-sesión-único/) o [Identidad federada](../identidad-federada/). Exige el MFA en el proveedor en lugar de añadir un segundo aviso separado en cada aplicación.
- En cada solicitud de una sesión que ya está fuertemente autenticada. Los avisos repetidos enseñan a las personas a aprobar sin pensar.
- Como MFA solo por SMS para cuentas de alto valor, donde el cambio de SIM y la intercepción lo hacen demasiado débil. Ofrece en su lugar factores basados en apps o resistentes al phishing.
- Antes de tener un proceso de recuperación sólido. Un MFA con un atajo débil de «envíame un enlace de restablecimiento por correo» es sobre todo teatro.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Las contraseñas robadas o reutilizadas ya no bastan para tomar cuentas | Fricción extra en el login y el registro, con abandono medible |
| Los factores resistentes al phishing derrotan los ataques de retransmisión en tiempo real | La recuperación de cuentas resulta más difícil y pasa a ser el nuevo blanco de ataque |
| La autenticación reforzada ajusta la garantía al riesgo de cada acción | Más piezas: registro, gestión de dispositivos, códigos de respaldo |
| Ampliamente reconocida por reguladores, aseguradoras y clientes | Los factores por SMS y push tienen debilidades conocidas que las personas quizá no aprecien |
| El método y la hora de autenticación pasan a ser hechos auditables de la sesión | El coste de soporte sube con los dispositivos perdidos y las personas bloqueadas |

La tensión central está entre la garantía y la usabilidad, y se nota más en la recuperación. Cada factor que una persona puede perder necesita un camino de vuelta, y ese camino pasa a ser la fortaleza efectiva de todo el esquema. Por eso, un MFA fuerte significa diseñar el registro de varios autenticadores, códigos de recuperación de un solo uso guardados con [Hash de contraseñas con sal](../hash-de-contraseñas-con-sal/), y un respaldo verificado por una persona para lo demás, manteniendo el camino cotidiano lo bastante corto para que nadie busque cómo rodearlo.

## Notas de implementación

- **Limita la tasa de ambos factores.** Los códigos de seis dígitos tienen solo un millón de valores. Pon un tope de intentos por login pendiente y por cuenta, y aplica [Limitación de tasa](../limitación-de-tasa/) en el borde.
- **Prefiere los factores resistentes al phishing.** Ofrece primero claves de seguridad WebAuthn y passkeys, después TOTP, y SMS solo como respaldo.
- **Protege los secretos TOTP.** Son secretos compartidos, así que cífralos en reposo, por ejemplo con [Cifrado de sobre](../cifrado-de-sobre/), y nunca los vuelvas a mostrar después del registro.
- **Exige reautenticación para cambiar factores.** Añadir o quitar un autenticador es en sí una acción sensible que necesita un segundo factor reciente y una notificación a la persona.
- **Usa coincidencia de números en push.** Haz que la persona escriba en la app el número que aparece en la pantalla de login, lo que derrota la aprobación a ciegas.
- **Registra los métodos.** Pon los métodos y la hora de autenticación en la sesión (OpenID Connect usa las afirmaciones `amr` y `auth_time`) para que los servicios puedan exigir autenticación reforzada.
- **Prueba con un reloj inyectable.** TOTP depende del tiempo, así que pasa `nowMs` en las pruebas en lugar de esperar pasos de 30 segundos.
- **Registra cada evento de factores** en una [Pista de auditoría](../pista-de-auditoría/): registros, eliminaciones, fallos y bloqueos.

## Usos conocidos

- Las cuentas de Google, Microsoft, Apple y GitHub admiten apps TOTP, claves de seguridad y passkeys como segundos factores.
- GitHub exigió la autenticación de dos factores a quienes publican código en la plataforma, implementándola a partir de 2023.
- Proveedores de identidad como Microsoft Entra ID, Okta y Auth0 ofrecen políticas de acceso condicional que exigen MFA según el riesgo y el recurso.
- AWS permite que quienes administran exijan MFA para iniciar sesión en la consola y para acciones específicas de la API mediante condiciones en las políticas.

## Patrones relacionados

- [Hash de contraseñas con sal](../hash-de-contraseñas-con-sal/): protege el primer factor en reposo; el MFA protege contra su robo en uso.
- [Inicio de sesión único](../inicio-de-sesión-único/): centraliza el login para que el MFA se exija una sola vez, en el proveedor de identidad.
- [Identidad federada](../identidad-federada/): delega la autenticación, incluido el MFA, a un proveedor externo de confianza.
- [Arquitectura de confianza cero](../arquitectura-de-confianza-cero/): exige una autenticación fuerte y evaluada de forma continua para cada acceso.
- [Defensa en profundidad](../defensa-en-profundidad/): el MFA es una capa; no reemplaza la monitorización, los límites de tasa ni el mínimo privilegio.
- [Limitación de tasa](../limitación-de-tasa/): acota los intentos de adivinar códigos cortos de un solo uso.
- [Pista de auditoría](../pista-de-auditoría/): registra los eventos de registro y autenticación para las investigaciones.
- [Clave de API](../clave-de-api/): la contraparte para credenciales de máquinas, que no puede usar factores humanos.

## Referencias y lecturas adicionales

- National Institute of Standards and Technology, *Digital Identity Guidelines: Authentication and Authenticator Management*, NIST SP 800-63B-4, 2025. <https://doi.org/10.6028/NIST.SP.800-63B-4>
- National Institute of Standards and Technology, *Digital Identity Guidelines: Authentication and Lifecycle Management*, NIST SP 800-63B, 2017. <https://pages.nist.gov/800-63-3/sp800-63b.html>
- OWASP Cheat Sheet Series, «Multifactor Authentication Cheat Sheet». <https://cheatsheetseries.owasp.org/cheatsheets/Multifactor_Authentication_Cheat_Sheet.html>
- OWASP Cheat Sheet Series, «Authentication Cheat Sheet». <https://cheatsheetseries.owasp.org/cheatsheets/Authentication_Cheat_Sheet.html>
- D. M'Raihi, S. Machani, M. Pei y J. Rydell, «TOTP: Time-Based One-Time Password Algorithm», RFC 6238, IETF, 2011. <https://www.rfc-editor.org/rfc/rfc6238>
- D. M'Raihi, M. Bellare, F. Hoornaert, D. Naccache y O. Ranen, «HOTP: An HMAC-Based One-Time Password Algorithm», RFC 4226, IETF, 2005. <https://www.rfc-editor.org/rfc/rfc4226>
- W3C, «Web Authentication: An API for accessing Public Key Credentials, Level 2», W3C Recommendation, 2021. <https://www.w3.org/TR/webauthn-2/>
- CISA, «Implementing Phishing-Resistant MFA», hoja informativa, 2022. <https://www.cisa.gov/sites/default/files/publications/fact-sheet-implementing-phishing-resistant-mfa-508c.pdf>
- Wikipedia, «Multi-factor authentication». <https://en.wikipedia.org/wiki/Multi-factor_authentication>
