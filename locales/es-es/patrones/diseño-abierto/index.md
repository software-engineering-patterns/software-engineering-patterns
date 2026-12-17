---
title: Diseño abierto
slug: diseño-abierto
category: security
kind: pattern
summary: Diseña un sistema para que siga siendo seguro aun cuando las personas atacantes sepan exactamente cómo funciona, con la seguridad apoyada solo en secretos pequeños y reemplazables como las claves.
aliases:
  - Principio de Kerckhoffs
  - Máxima de Shannon
  - Sin seguridad por oscuridad
  - Open Design
  - Kerckhoffs's Principle
  - Shannon's Maxim
  - No Security Through Obscurity
tags:
  - security
  - cryptography
  - design
  - saltzer-schroeder
related:
  - gestión-de-secretos
  - economía-de-mecanismos
  - modelado-de-amenazas
  - defensa-en-profundidad
  - hash-de-contraseñas-con-sal
  - cifrado-de-sobre
  - clave-de-api
---
# Diseño abierto

## Resumen

El diseño abierto dice que la seguridad de un mecanismo no debería depender de mantener en secreto su diseño. Supón que la persona atacante tiene tu código fuente, la especificación de tu protocolo y tus diagramas de arquitectura, y asegúrate de que aun así no pueda entrar sin una clave secreta, una contraseña o un token. Esos secretos son pequeños, fáciles de proteger y fáciles de reemplazar cuando se filtran; un diseño secreto no es ninguna de esas cosas.

## También conocido como

[Principio de Kerckhoffs](https://en.wikipedia.org/wiki/Kerckhoffs%27s_principle), por Auguste Kerckhoffs, quien lo enunció para los cifrados militares en 1883. Máxima de Shannon, por la reformulación posterior de Claude Shannon de que el enemigo conoce el sistema. Su negación suele llamarse [seguridad por oscuridad](https://en.wikipedia.org/wiki/Security_through_obscurity).

## Intención

Poner toda la seguridad de un sistema en secretos que sean pequeños, separables del diseño y baratos de rotar, para que revelar el diseño no cueste nada y la revisión pública pueda fortalecerlo.

## Problema

Una empresa de venta de entradas construye enlaces para restablecer contraseñas. Una persona desarrolladora, recelosa de guardar tokens, inventa un esquema: el enlace contiene la dirección de correo de la persona usuaria y una marca de tiempo de expiración, «cifradas» con una rutina XOR a la medida que usa una constante incrustada en el código, y después codificadas en base64. El servidor descifra el parámetro, comprueba la marca de tiempo y deja que la persona usuaria defina una contraseña nueva. El esquema no tiene tabla en la base de datos ni gestión de claves, y parece ilegible. El equipo razona que nadie descubrirá el formato.

Alguien lo descubre, y rápido. Una persona usuaria curiosa pide dos enlaces de restablecimiento para direcciones que difieren en un carácter y compara las salidas. La constante XOR sale en una tarde. Ahora cualquiera puede generar un enlace de restablecimiento válido para cualquier cuenta, incluida la del administrador. Peor aún, la corrección no es una rotación de clave: la «clave» era el algoritmo, que está compilado en cada versión desplegada y es visible en compilaciones antiguas, apps móviles y el historial de git del portátil de cada persona desarrolladora. La empresa tiene que rediseñar el mecanismo, invalidar todos los enlaces pendientes y preguntarse desde cuándo se conocía el formato.

El fallo no es que se filtrara el diseño; los diseños siempre se filtran, mediante exempleados, binarios descompilados, dependencias de código abierto y experimentos pacientes. El fallo es que el diseño era el secreto. Saltzer y Schroeder incluyeron el diseño abierto entre sus principios de 1975 por esta razón: no es realista mantener un mecanismo en secreto ante atacantes potenciales que pueden estudiar el sistema, y un mecanismo que depende de ese secreto pierde toda protección en el momento en que se entiende.

## Contexto y fuerzas

- **Los diseños se filtran.** El código fuente se comparte, los binarios se someten a ingeniería inversa y el personal se va. El secreto de un diseño decae con el tiempo y no se puede restaurar.
- **Los secretos necesitan ser reemplazables.** Cuando un secreto queda expuesto, necesitas cambiarlo en minutos. No puedes rediseñar un protocolo en minutos.
- **La revisión encuentra fallos, y las personas atacantes revisan gratis.** Un diseño secreto solo lo revisan sus autores, mientras que las personas atacantes motivadas lo analizan de todas formas.
- **La oscuridad es barata y parece protectora.** Renombrar el endpoint de administración u ocultar los banners de versión no cuesta nada y sí frena a las personas atacantes poco sofisticadas.
- **Publicar no es una prueba.** Un diseño publicado aún puede ser débil, o haberse debilitado a propósito, si nadie calificado lo examina.
- **Presión comercial.** Los proveedores a veces tratan los mecanismos de seguridad como diferenciadores propietarios y se resisten a revelarlos.

## Solución

Separa el mecanismo del secreto, y después trátalos de forma distinta:

- **El mecanismo es público.** Los algoritmos, los protocolos, los formatos y el código que los implementa pueden publicarse o suponerse conocidos. Prefiere construcciones estándar y analizadas públicamente (AES, SHA-256, HMAC, TLS, OAuth 2.0) por encima de cualquier cosa inventada en casa.
- **El secreto es pequeño y gestionado.** Las claves, las contraseñas y los tokens aleatorios contienen toda la seguridad. Se generan con un [generador de números pseudoaleatorios criptográficamente seguro](https://en.wikipedia.org/wiki/Cryptographically_secure_pseudorandom_number_generator), se guardan fuera del código, con control de acceso, y se pueden rotar, normalmente mediante la [Gestión de secretos](../gestión-de-secretos/).
- **La rotación viene integrada en el diseño.** Los formatos llevan un identificador de clave para que se pueda introducir una clave nueva mientras todavía se verifican los tokens antiguos, y retirar una clave antigua.
- **Prueba bajo divulgación completa.** Un modelo de amenazas (consulta [Modelado de amenazas](../modelado-de-amenazas/)) debería suponer que la persona atacante leyó tu código. Si un ataque funciona con el código y falla solo sin él, el diseño depende de la oscuridad.

Los participantes son:

- **Mecanismo público**: el algoritmo, el protocolo o el código, que se supone conocido por todos.
- **Parámetro secreto**: la clave o el token, lo único que la persona atacante no debe tener.
- **Custodio de claves**: el gestor de secretos o el servicio de gestión de claves que genera, guarda, rota y audita el secreto.
- **Revisores**: todas las personas que pueden examinar el mecanismo, incluidas las investigadoras externas e, inevitablemente, las atacantes.

## Estructura

```mermaid
flowchart LR
    subgraph Public["Public: design, code, format"]
        Format["Token format: random 256-bit value, stored as SHA-256 hash"]
        Code["Reset service code"]
    end
    subgraph Secret["Secret: small and rotatable"]
        Token["The random token itself, sent only to the user"]
        Keys["Signing and database keys in a secrets manager"]
    end
    Code --> Format
    Code -->|reads at runtime| Keys
    Code -->|emails once| Token
```

Todo lo de la izquierda puede aparecer en un blog público. Todo lo de la derecha es pequeño, se genera al azar y es reemplazable. Una persona atacante que conoce el formato, el código y la función hash todavía tiene que adivinar un valor aleatorio de 256 bits, lo cual es inviable.

## Ejemplo

Este es el mecanismo de restablecimiento de contraseñas rediseñado con diseño abierto. Su seguridad no depende de que nadie ignore cómo funciona: el token es aleatorio, el servidor guarda solo su hash, los tokens expiran y son de un solo uso, y el código podría publicarse sin cambios.

```typescript
import { createHash, randomBytes, timingSafeEqual } from "node:crypto";

interface ResetRecord {
  tokenHash: Buffer;      // SHA-256 of the token; the token itself is never stored
  userId: string;
  expiresAt: Date;
  usedAt: Date | null;
}

interface ResetStore {
  insert(record: ResetRecord): Promise<void>;
  findByHash(tokenHash: Buffer): Promise<ResetRecord | null>;
  markUsed(tokenHash: Buffer, at: Date): Promise<boolean>; // atomic: false if already used
  invalidateAllFor(userId: string): Promise<void>;
}

interface Mailer { sendResetLink(email: string, url: string): Promise<void> }
interface Users {
  findByEmail(email: string): Promise<{ id: string; email: string } | null>;
  setPassword(userId: string, newPassword: string): Promise<void>; // hashes with a slow, salted function
}

const TOKEN_BYTES = 32;                 // 256 bits of entropy
const TOKEN_TTL_MS = 30 * 60_000;

const sha256 = (value: string) => createHash("sha256").update(value).digest();

export class PasswordResetService {
  constructor(
    private readonly users: Users,
    private readonly store: ResetStore,
    private readonly mailer: Mailer,
    private readonly baseUrl: string,
    private readonly now: () => Date = () => new Date(),
  ) {}

  async requestReset(email: string): Promise<void> {
    const user = await this.users.findByEmail(email);
    if (!user) return; // same response either way, so the endpoint does not reveal accounts

    const token = randomBytes(TOKEN_BYTES).toString("base64url");
    await this.store.invalidateAllFor(user.id);
    await this.store.insert({
      tokenHash: sha256(token),
      userId: user.id,
      expiresAt: new Date(this.now().getTime() + TOKEN_TTL_MS),
      usedAt: null,
    });
    await this.mailer.sendResetLink(user.email, `${this.baseUrl}/reset?token=${token}`);
  }

  async completeReset(token: string, newPassword: string): Promise<"ok" | "invalid"> {
    if (!/^[A-Za-z0-9_-]{43}$/.test(token)) return "invalid";
    const hash = sha256(token);
    const record = await this.store.findByHash(hash);
    if (!record || !timingSafeEqual(record.tokenHash, hash)) return "invalid";
    if (record.usedAt !== null || record.expiresAt <= this.now()) return "invalid";
    if (!(await this.store.markUsed(hash, this.now()))) return "invalid"; // lost a race with another use

    await this.users.setPassword(record.userId, newPassword);
    await this.store.invalidateAllFor(record.userId);
    return "ok";
  }
}
```

El uso desde un gestor HTTP es ordinario:

```typescript
declare const resets: PasswordResetService;

export async function postResetRequest(body: { email?: unknown }): Promise<{ status: number }> {
  if (typeof body.email === "string") await resets.requestReset(body.email.trim().toLowerCase());
  return { status: 202 }; // always accepted, whether or not the account exists
}

export async function postResetComplete(body: { token?: unknown; password?: unknown }): Promise<{ status: number }> {
  if (typeof body.token !== "string" || typeof body.password !== "string" || body.password.length < 12) {
    return { status: 400 };
  }
  return (await resets.completeReset(body.token, body.password)) === "ok" ? { status: 204 } : { status: 400 };
}
```

Repasa lo que gana una persona atacante al leer este código: nada que le ayude. Aprende que los tokens son 32 bytes aleatorios, que solo se guardan sus hashes SHA-256, y que los tokens expiran después de 30 minutos y funcionan una vez. Para restablecer la contraseña de alguien más, todavía necesita adivinar un valor de 256 bits o interceptar el correo de la víctima. Incluso una copia completa de la base de datos solo entrega hashes, de los que no se puede recuperar ningún token utilizable. Y si algo sí sale mal, digamos que un error de registro escribe las URL de restablecimiento en un archivo de log, la respuesta es operativa, no arquitectónica: invalida los tokens pendientes y arregla el log. El mecanismo no cambia.

## Cuándo usarlo

- En cualquier diseño criptográfico: cifrado, firmas, formatos de tokens, almacenamiento de contraseñas, intercambio de claves.
- En los mecanismos de autenticación y de sesión, incluidos los enlaces de restablecimiento, los enlaces mágicos y las claves de API.
- En el software que se distribuirá a personas que no controlas: apps móviles, clientes de escritorio, firmware, código de navegador. Supón que se va a descompilar.
- En los proyectos de código abierto y las plataformas internas con muchas personas colaboradoras, donde el diseño no puede seguir en secreto.
- En las adquisiciones: al evaluar la seguridad de un proveedor, favorece los mecanismos que están documentados y revisados de forma independiente.

## Cuándo no usarlo

- No lo leas como «publícalo todo». Las claves, las credenciales, los nombres de host internos y los detalles de los incidentes son secretos o datos operativos sensibles, y el diseño abierto dice que hay que protegerlos con cuidado.
- No lo uses para rechazar toda forma de oscuridad. Ocultar los banners de versión, usar rutas de administración no predeterminadas o mantener privadas las reglas de detección puede añadir fricción como una capa de la [Defensa en profundidad](../defensa-en-profundidad/). La regla es solo que esas medidas nunca deben ser aquello de lo que depende la seguridad.
- No trates la publicación como validación. Un diseño público pero sin revisar, o revisado solo por sus autores, gana poco. Usa construcciones estándar y ampliamente analizadas en lugar de publicar la tuya y esperar que alguien la revise.
- La detección de fraude y abuso es una excepción parcial: publicar los umbrales y las señales exactos ayuda a los adversarios a ajustar su comportamiento. Mantén privados los detalles de la puntuación, asegurándote de que los controles de acceso subyacentes no dependan de ellos.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Revelar el diseño no cuesta nada | Requiere una gestión de claves real, lo que cuesta esfuerzo |
| Un compromiso se arregla rotando un secreto, no rediseñando | Los diseños públicos les dan a las personas atacantes una ventaja inicial en el análisis |
| Se beneficia de la revisión externa y de las primitivas estándar | Publicar sin una revisión competente da una falsa tranquilidad |
| Fomenta secretos pequeños y bien definidos que se pueden auditar | Algunas defensas (reglas de fraude, honeypots) pierden valor al publicarse |
| Funciona para el software distribuido al que se le hará ingeniería inversa | Los proveedores pierden una supuesta ventaja propietaria |

La tensión central está entre lo que la divulgación les da a las personas atacantes y lo que les da a quienes defienden. Un diseño público permite que las personas atacantes lo estudien con calma, pero lo van a estudiar de todas formas, mediante ingeniería inversa y experimentos. Lo que añade la publicación es la revisión por parte de quienes defienden y la capacidad de recuperarse rotando una clave. Resuélvelo haciendo público el mecanismo y privado el secreto, usando construcciones que muchas personas expertas ya atacaron, y conservando la oscuridad solo como una capa extra desechable cuya pérdida apenas notarías.

## Notas de implementación

- **Usa primitivas estándar.** Prefiere bibliotecas y construcciones examinadas por encima de cifrados o codificaciones a la medida. Base64 y XOR son codificaciones, no cifrado.
- **Genera bien los secretos.** Usa `crypto.randomBytes` o la Web Crypto API, nunca `Math.random`, marcas de tiempo ni datos de la persona usuaria.
- **Guarda verificadores, no secretos.** Guarda hashes de los tokens y de las claves de API, y hashes lentos y con sal de las contraseñas (consulta [Hash de contraseñas con sal](../hash-de-contraseñas-con-sal/) y [Clave de API](../clave-de-api/)).
- **Versiona tus claves.** Incluye un identificador de clave en los tokens y en los textos cifrados, para que puedas rotar sin tiempo fuera de servicio. El [Cifrado de sobre](../cifrado-de-sobre/) hace práctico rotar las claves de datos.
- **Haz la prueba de divulgación.** En la revisión de diseño, pregunta: «Si este repositorio fuera público mañana, ¿qué tendríamos que cambiar?». Cualquier respuesta distinta de «nada» apunta a un secreto escondido en el diseño.
- **Recuerda la economía de mecanismos.** Los diseños pequeños son más fáciles de publicar y de revisar; consulta [Economía de mecanismos](../economía-de-mecanismos/).
- **Invita a la revisión.** Las políticas de seguridad con un contacto de divulgación, y los [programas de recompensas por errores](https://en.wikipedia.org/wiki/Bug_bounty_program), convierten la atención externa en correcciones.

## Usos conocidos

- El Advanced Encryption Standard lo eligió NIST mediante una competencia pública, con los algoritmos candidatos analizados abiertamente por la comunidad criptográfica; SHA-3 se seleccionó de la misma forma.
- TLS, SSH y OAuth 2.0 están especificados en documentos públicos de la IETF e implementados en bibliotecas de código abierto, y su seguridad descansa en claves y credenciales.
- El Signal Protocol está documentado públicamente y ha sido objeto de análisis académicos publicados.
- El [Content Scramble System](https://en.wikipedia.org/wiki/Content_Scramble_System) de los DVD, el cifrado A5/1 de GSM y el cifrado [Crypto-1](https://en.wikipedia.org/wiki/Crypto-1) de las tarjetas MIFARE Classic se mantuvieron todos en secreto y todos se rompieron después de someterse a ingeniería inversa, que es el argumento clásico a favor del diseño abierto.
- El generador de números aleatorios [Dual_EC_DRBG](https://en.wikipedia.org/wiki/Dual_EC_DRBG) se publicó y se estandarizó, pero se sospechó ampliamente que contenía una puerta trasera, un recordatorio de que el diseño abierto necesita una revisión genuina y escéptica.

## Patrones relacionados

- [Gestión de secretos](../gestión-de-secretos/): protege y rota los secretos pequeños de los que depende el diseño abierto.
- [Economía de mecanismos](../economía-de-mecanismos/): los mecanismos pequeños y simples son más fáciles de publicar y de verificar.
- [Modelado de amenazas](../modelado-de-amenazas/): debería suponer una persona atacante que conoce el diseño.
- [Defensa en profundidad](../defensa-en-profundidad/): donde la oscuridad puede aparecer como una capa extra, nunca como la única.
- [Hash de contraseñas con sal](../hash-de-contraseñas-con-sal/): un mecanismo público y estándar cuya seguridad descansa en la contraseña y en las sales por persona usuaria.
- [Cifrado de sobre](../cifrado-de-sobre/): estructura las claves para que puedan rotarse sin tocar el diseño público.
- [Clave de API](../clave-de-api/): una credencial secreta cuyo formato y verificación pueden ser públicos.

## Referencias y lecturas adicionales

- Jerome H. Saltzer y Michael D. Schroeder, «The Protection of Information in Computer Systems», *Proceedings of the IEEE*, 63(9), 1975. <https://doi.org/10.1109/PROC.1975.9939>
- Auguste Kerckhoffs, «La cryptographie militaire», *Journal des sciences militaires*, 1883. Fabien Petitcolas mantiene escaneos y una transcripción. <https://www.petitcolas.net/kerckhoffs/>
- Claude E. Shannon, «Communication Theory of Secrecy Systems», *Bell System Technical Journal*, 28(4), 1949.
- Bruce Schneier, «Secrecy, Security, and Obscurity», *Crypto-Gram*, 15 de mayo de 2002. <https://www.schneier.com/crypto-gram/archives/2002/0515.html>
- James Nechvatal y otros, «Report on the Development of the Advanced Encryption Standard (AES)», National Institute of Standards and Technology, 2000. <https://www.nist.gov/publications/report-development-advanced-encryption-standard-aes>
- MITRE, «CWE-656: Reliance on Security Through Obscurity». <https://cwe.mitre.org/data/definitions/656.html>
- Ross Anderson, *Security Engineering: A Guide to Building Dependable Distributed Systems*, 3.ª edición, Wiley, 2020. <https://www.cl.cam.ac.uk/~rja14/book.html>
- Eric S. Raymond, *The Cathedral and the Bazaar*, O'Reilly, 1999.
- Wikipedia, «Kerckhoffs's principle». <https://en.wikipedia.org/wiki/Kerckhoffs%27s_principle>
