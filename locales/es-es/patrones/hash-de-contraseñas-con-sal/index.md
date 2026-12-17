---
title: Hash de contraseñas con sal
slug: hash-de-contraseñas-con-sal
category: security
kind: pattern
summary: Guarda las contraseñas como la salida de una función hash lenta y que exige mucha memoria, calculada sobre la contraseña más una sal aleatoria única, nunca como texto plano ni como texto cifrado reversible.
aliases:
  - Hash de contraseñas
  - Hash adaptativo de contraseñas
  - Almacenamiento de contraseñas
  - Salted Password Hashing
  - Password Hashing
  - Adaptive Password Hashing
  - Password Storage
tags:
  - authentication
  - cryptography
  - credentials
related:
  - autenticación-multifactor
  - clave-de-api
  - gestión-de-secretos
  - cifrado-de-sobre
  - defensa-en-profundidad
  - limitación-de-tasa
  - seguro-por-defecto
---
# Hash de contraseñas con sal

## Resumen

Nunca guardes la contraseña de una persona usuaria. Guarda un valor derivado de ella mediante una función unidireccional deliberadamente lenta y con sal (Argon2id, scrypt, bcrypt o PBKDF2), junto con la sal y los parámetros de coste. Al iniciar sesión, vuelve a calcular la función sobre la contraseña enviada y compara. Si la base de datos se filtra, los atacantes no obtienen ninguna contraseña directamente y tienen que gastar tiempo real de cómputo en cada intento para cada cuenta por separado.

## También conocido como

Hash de contraseñas (password hashing), hash adaptativo de contraseñas (adaptive password hashing), almacenamiento de contraseñas (password storage). Las funciones involucradas suelen llamarse funciones de hash de contraseñas o [funciones de derivación de claves](https://en.wikipedia.org/wiki/Key_derivation_function) (KDF) basadas en contraseñas.

## Intención

Hacer que una base de datos de credenciales robada sea lo más inútil posible: sin texto plano que leer, sin trabajo compartido que un atacante pueda reutilizar entre personas usuarias, y con un coste por intento lo bastante alto para que solo caigan las contraseñas débiles, y lentamente.

## Problema

Tu plataforma de reservas tiene 4 millones de cuentas de clientes. Una copia de seguridad de la tabla `users` queda expuesto por accidente en un bucket de almacenamiento público. Lo que pasa después depende por completo de una columna.

Si guarda texto plano, todas las cuentas quedan comprometidas al instante, junto con todos los demás sitios donde esos clientes reutilizaron la contraseña. Si guarda contraseñas cifradas con una clave que está en el mismo repositorio de configuración, el resultado es el mismo con un paso más. Si guarda hashes SHA-256 sin sal, los atacantes los buscan en [tablas arcoíris](https://en.wikipedia.org/wiki/Rainbow_table) precalculadas y rompen las comunes en minutos; peor aún, cada persona con `Summer2024!` tiene el mismo hash, así que romper uno rompe miles. Incluso con sal, SHA-256 está diseñado para ser rápido, y una sola GPU moderna calcula miles de millones de hashes SHA-256 por segundo, así que una ejecución de [fuerza bruta](https://en.wikipedia.org/wiki/Brute-force_attack) con diccionario atraviesa en una noche una gran parte de las contraseñas elegidas por personas.

El problema es que las contraseñas son secretos de baja entropía elegidos por personas. La defensa no puede depender de que el secreto sea difícil de adivinar; tiene que hacer caro cada intento y asegurar que ningún intento sirva para más de una cuenta.

## Contexto y fuerzas

- **Las brechas ocurren.** La inyección SQL, las copias de seguridad filtradas, el acceso interno y las réplicas mal configuradas exponen tablas. Prepárate para que algún día la columna de hashes sea pública.
- **Las contraseñas humanas se pueden adivinar.** Los diccionarios, las listas de contraseñas filtradas y las reglas de deformación cubren casi todo lo que eligen las personas.
- **Los atacantes tienen hardware paralelo.** Las GPU y los chips a la medida hacen trivial atacar a gran escala las funciones hash baratas y rápidas.
- **El login debe seguir siendo lo bastante rápido.** Cada login ejecuta el hash una vez. Un cuarto de segundo es aceptable; diez segundos no, y un hash caro en un endpoint sin autenticar es una superficie de denegación de servicio.
- **El hardware es más rápido cada año.** Un coste que era adecuado en 2015 hoy es débil, así que los parámetros deben poder ajustarse sin forzar restablecimientos de contraseña.
- **El cifrado es reversible.** Todo lo que se puede descifrar lo puede descifrar quien robe la clave junto con los datos.

## Solución

Aplica a cada contraseña una función dedicada de hash de contraseñas, con una sal aleatoria nueva por contraseña, y guarda el resultado en un formato autodescriptivo.

- **Sal.** Una [sal](https://en.wikipedia.org/wiki/Salt_(cryptography)) es un valor aleatorio (16 bytes es más que suficiente) generado por contraseña y guardado junto al hash. No es secreta. Su trabajo es hacer que contraseñas idénticas produzcan hashes distintos y que las tablas precalculadas no sirvan, para que los atacantes tengan que atacar cada cuenta por separado.
- **Función lenta y que exige mucha memoria.** Usa Argon2id (RFC 9106) donde esté disponible, scrypt (RFC 7914) como alternativa fuerte, bcrypt por compatibilidad heredada, o PBKDF2 (RFC 8018) con un número alto de iteraciones donde solo se permitan primitivas validadas por FIPS. Estas funciones reciben un factor de trabajo ajustable, y Argon2id y scrypt además exigen una cantidad configurable de memoria, lo que desactiva los ataques con GPU y ASIC.
- **Almacenamiento autodescriptivo.** Guarda el algoritmo, los parámetros, la sal y el hash juntos en una sola cadena, por ejemplo en el formato de cadena PHC (`$argon2id$v=19$m=19456,t=2,p=1$<salt>$<hash>`). Esto te permite subir los parámetros después y seguir verificando los hashes antiguos.
- **Vuelve a hacer el hash al iniciar sesión.** Cuando una persona inicia sesión con éxito con un hash que usa parámetros desactualizados, tienes el texto plano en memoria por un momento; calcula y guarda un hash nuevo con los parámetros actuales.
- **Pimienta opcional.** Una [pimienta](https://en.wikipedia.org/wiki/Pepper_(cryptography)) (pepper) es una clave secreta, guardada fuera de la base de datos (en un gestor de secretos o un módulo de seguridad de hardware), que se aplica con HMAC antes o después del hash. Así, una filtración solo de la base de datos no da nada que se pueda romper.

Los participantes son el **generador de hashes de contraseñas** (la función y sus parámetros), el **almacén de credenciales** (una fila por persona con el hash codificado), el **verificador** (el código de login que vuelve a calcular y compara en tiempo constante) y la **política** (los parámetros objetivo actuales y la regla para volver a hacer el hash).

## Estructura

```mermaid
flowchart LR
    subgraph Registration
        P1[password] --> H1[scrypt or Argon2id]
        S1[random 16-byte salt] --> H1
        H1 --> E1["$scrypt$ln=17,r=8,p=1$salt$hash"]
        E1 --> DB[(users.password_hash)]
    end
    subgraph Login
        P2[submitted password] --> H2[same function, stored salt and params]
        DB --> H2
        H2 --> C{constant-time equal?}
        C -->|yes, params outdated| R[rehash with current params]
        C -->|yes| OK[authenticated]
        C -->|no| NO[reject]
    end
```

En el registro, una sal nueva y los parámetros actuales producen un hash, y la cadena codificada va a la base de datos. En el login, el verificador analiza la cadena guardada, vuelve a ejecutar la misma función con la sal y los parámetros guardados sobre la contraseña enviada, y compara las salidas en tiempo constante. Si coinciden y los parámetros guardados están por debajo de la política actual, actualiza el hash en ese momento.

## Ejemplo

Node.js incluye scrypt en `node:crypto`, así que este ejemplo no necesita dependencias. Sigue la recomendación para scrypt de la OWASP Password Storage Cheat Sheet (N = 2^17, r = 8, p = 1), que necesita unos 128 MiB de memoria por hash, así que sube `maxmem` por encima del valor predeterminado.

```typescript
import { randomBytes, scrypt, timingSafeEqual, type ScryptOptions } from "node:crypto";

interface ScryptParams { logN: number; r: number; p: number }

const CURRENT: ScryptParams = { logN: 17, r: 8, p: 1 };
const KEY_LENGTH = 32;
const SALT_LENGTH = 16;

function derive(password: string, salt: Buffer, params: ScryptParams): Promise<Buffer> {
  const options: ScryptOptions = {
    N: 2 ** params.logN,
    r: params.r,
    p: params.p,
    maxmem: 256 * 1024 * 1024, // must exceed 128 * N * r bytes
  };
  return new Promise((resolve, reject) => {
    scrypt(password.normalize("NFKC"), salt, KEY_LENGTH, options, (err, key) =>
      err ? reject(err) : resolve(key),
    );
  });
}

function encode(params: ScryptParams, salt: Buffer, hash: Buffer): string {
  return `$scrypt$ln=${params.logN},r=${params.r},p=${params.p}$${salt.toString("base64")}$${hash.toString("base64")}`;
}

function decode(stored: string): { params: ScryptParams; salt: Buffer; hash: Buffer } | null {
  const m = /^\$scrypt\$ln=(\d+),r=(\d+),p=(\d+)\$([A-Za-z0-9+/=]+)\$([A-Za-z0-9+/=]+)$/.exec(stored);
  if (!m) return null;
  return {
    params: { logN: Number(m[1]), r: Number(m[2]), p: Number(m[3]) },
    salt: Buffer.from(m[4], "base64"),
    hash: Buffer.from(m[5], "base64"),
  };
}

export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(SALT_LENGTH);
  return encode(CURRENT, salt, await derive(password, salt, CURRENT));
}

export async function verifyPassword(
  password: string,
  stored: string,
): Promise<{ valid: boolean; upgradedHash?: string }> {
  const parsed = decode(stored);
  if (!parsed) return { valid: false };
  const candidate = await derive(password, parsed.salt, parsed.params);
  const valid = candidate.length === parsed.hash.length && timingSafeEqual(candidate, parsed.hash);
  if (!valid) return { valid: false };

  const outdated =
    parsed.params.logN < CURRENT.logN || parsed.params.r !== CURRENT.r || parsed.params.p !== CURRENT.p;
  return outdated ? { valid: true, upgradedHash: await hashPassword(password) } : { valid: true };
}
```

El servicio de login lo usa así. Fíjate en la verificación ficticia cuando el correo es desconocido, para que el tiempo de respuesta no revele qué correos tienen cuenta, y en el tope de longitud, que acota el trabajo que un atacante puede forzar por solicitud.

```typescript
interface UserRow { id: string; email: string; passwordHash: string }

declare const db: {
  findUserByEmail(email: string): Promise<UserRow | undefined>;
  updatePasswordHash(userId: string, hash: string): Promise<void>;
};

const MAX_PASSWORD_LENGTH = 256;
const DUMMY_HASH = await hashPassword(randomBytes(16).toString("hex"));

export async function register(email: string, password: string): Promise<string> {
  if (password.length < 12 || password.length > MAX_PASSWORD_LENGTH) {
    throw new Error("Password must be 12 to 256 characters");
  }
  return hashPassword(password); // persist this string, never the password
}

export async function login(email: string, password: string): Promise<string | null> {
  if (password.length > MAX_PASSWORD_LENGTH) return null;
  const user = await db.findUserByEmail(email.trim().toLowerCase());
  const result = await verifyPassword(password, user?.passwordHash ?? DUMMY_HASH);
  if (!user || !result.valid) return null;

  if (result.upgradedHash) await db.updatePasswordHash(user.id, result.upgradedHash);
  return user.id;
}
```

Tres decisiones aquí son deliberadas. La contraseña se normaliza en Unicode antes del hash para que la misma contraseña escrita en teclados distintos produzca el mismo hash. La comparación usa `timingSafeEqual` después de verificar la longitud, porque esa función lanza una excepción con longitudes distintas. Y `verifyPassword` devuelve un hash actualizado en lugar de escribirlo, lo que mantiene el módulo de hash libre de asuntos de base de datos y fácil de probar.

## Cuándo usarlo

- Cada vez que tu sistema guarda un secreto que una persona eligió o memorizó: contraseñas de cuentas, PIN usados como contraseñas, frases de paso.
- Códigos de recuperación y de reserva para la [Autenticación multifactor](../autenticación-multifactor/), que son lo bastante cortos para que valga la pena protegerlos de la misma forma.
- Como formato destino al migrar desde un esquema heredado (MD5 o SHA-1 sin sal, o cifrado reversible).
- Cuando debes derivar una clave de cifrado a partir de una frase de paso, usando las mismas funciones como KDF.

## Cuándo no usarlo

- Para credenciales aleatorias de alta entropía como las [Claves de API](../clave-de-api/) o los tokens de sesión. Un solo SHA-256 basta porque no se pueden adivinar, y un hash lento solo añadiría latencia a cada solicitud.
- Cuando necesitas recuperar el valor original, por ejemplo una contraseña de base de datos que tu servicio debe presentarle a un servidor. Ese es trabajo para la [Gestión de secretos](../gestión-de-secretos/) o el [Cifrado de sobre](../cifrado-de-sobre/), no para el hash.
- Cuando puedes evitar por completo guardar contraseñas delegando el login a un proveedor de identidad mediante inicio de sesión único, o usando passkeys. La base de datos de contraseñas más segura es la que no tienes.
- Para la integridad general de datos o sumas de verificación, donde los hashes rápidos como SHA-256 son la herramienta correcta.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Una tabla filtrada no revela ninguna contraseña directamente | Cada login cuesta decenas a cientos de milisegundos de CPU y memoria real |
| Las sales obligan a atacar cuenta por cuenta y derrotan las tablas arcoíris | Un hash caro en un endpoint público se puede abusar para una denegación de servicio |
| El coste ajustable sigue el ritmo del hardware al volver a hacer el hash en el login | Las contraseñas débiles siguen cayendo ante intentos dirigidos, solo que más lento |
| El formato autodescriptivo permite migrar de algoritmo de forma gradual | Las personas que nunca inician sesión conservan hashes antiguos y más débiles hasta un restablecimiento forzado |
| Bien entendido, con bibliotecas maduras en todos los lenguajes | Elegir los parámetros requiere hacer benchmarks en tu hardware de producción |

La tensión central está entre el coste que les impones a los atacantes y el coste que pagas en cada login legítimo. Compras seguridad con tiempo de CPU y memoria, y la compras en los servidores que además tienen que seguir respondiendo bajo carga. La solución habitual es hacer benchmarks de tu hardware, elegir los parámetros más altos que mantengan una sola verificación por debajo de más o menos un cuarto de segundo, proteger el endpoint de login con [Limitación de tasa](../limitación-de-tasa/) y revisar los números cada uno o dos años.

## Notas de implementación

- **Usa una biblioteca o la plataforma.** No inventes una construcción como `sha256(salt + password)` repetida unas cuantas veces. Usa Argon2id, scrypt, bcrypt o PBKDF2 de una implementación mantenida.
- **Conoce los límites de bcrypt.** bcrypt usa solo los primeros 72 bytes de la entrada. Pon un tope de 72 bytes a las contraseñas o aplica un prehash con cuidado (HMAC con una pimienta, codificado en base64), porque los prehashes binarios crudos pueden contener bytes nulos que algunas implementaciones truncan.
- **Actualiza los hashes heredados sin esperar.** Envuelve los hashes antiguos: guarda `scrypt(md5_hash)` para cada persona ahora, marca la fila como envuelta y reemplázala con un hash directo en el siguiente login. Eso cierra la exposición de inmediato.
- **Mantén las pimientas fuera de la base de datos.** Si usas una, guárdala en un gestor de secretos o en un módulo de seguridad de hardware y planifica cómo rotarla, porque rotarla requiere un restablecimiento o una pimienta versionada.
- **Haz el hash fuera del event loop.** En Node.js, el `scrypt` asíncrono se ejecuta en el pool de hilos de libuv; dimensiona el pool (`UV_THREADPOOL_SIZE`) para los logins concurrentes.
- **Nunca registres contraseñas.** Quítalas de los logs de solicitudes, los informes de errores y la analítica, incluidos los intentos fallidos, que a menudo contienen una contraseña escrita en el campo de usuario.
- **Compara contra contraseñas filtradas.** NIST SP 800-63B recomienda rechazar en el registro y en el cambio las contraseñas que aparecen en compendios de brechas conocidas.
- **Prueba con parámetros bajos.** Inyecta los parámetros para que las pruebas unitarias se ejecuten con un coste diminuto, mientras una prueba de integración fija los valores de producción.

## Usos conocidos

- Los sistemas Unix guardan hashes de contraseñas con sal desde finales de los años setenta; las distribuciones modernas de Linux usan yescrypt o crypt basado en SHA-512 en `/etc/shadow`.
- Django usa por defecto PBKDF2 con SHA-256 y admite Argon2 y bcrypt, actualizando los hashes en el login cuando cambia la configuración.
- El `DelegatingPasswordEncoder` de Spring Security guarda un prefijo con el identificador del algoritmo para que las aplicaciones puedan migrar entre codificadores.
- Argon2 ganó la Password Hashing Competition en 2015 y ahora está estandarizado en el RFC 9106.
- bcrypt, que OpenBSD introdujo en 1999, sigue siendo el predeterminado en muchos frameworks, incluido `has_secure_password` de Ruby on Rails.

## Patrones relacionados

- [Autenticación multifactor](../autenticación-multifactor/): añade un factor que una contraseña robada o rota no puede dar.
- [Clave de API](../clave-de-api/): credenciales de máquina de alta entropía, guardadas con un hash rápido en lugar de uno lento.
- [Gestión de secretos](../gestión-de-secretos/): el lugar correcto para una pimienta, y para los secretos que tu servicio debe volver a leer.
- [Cifrado de sobre](../cifrado-de-sobre/): la contraparte reversible, para los datos que debes descifrar después; las contraseñas nunca deben cifrarse en lugar de pasar por un hash.
- [Limitación de tasa](../limitación-de-tasa/): limita los intentos en línea y la CPU que un atacante puede obligarte a gastar.
- [Defensa en profundidad](../defensa-en-profundidad/): el hash limita el daño de una brecha; no la previene.
- [Seguro por defecto](../seguro-por-defecto/): los frameworks que hacen bien el hash de contraseñas de fábrica le ahorran a cada equipo tener que acertar por su cuenta.

## Referencias y lecturas adicionales

- OWASP Cheat Sheet Series, «Password Storage Cheat Sheet». <https://cheatsheetseries.owasp.org/cheatsheets/Password_Storage_Cheat_Sheet.html>
- National Institute of Standards and Technology, *Digital Identity Guidelines: Authentication and Authenticator Management*, NIST SP 800-63B-4, 2025. <https://doi.org/10.6028/NIST.SP.800-63B-4>
- Robert Morris y Ken Thompson, «Password Security: A Case History», *Communications of the ACM* 22(11), 1979.
- Niels Provos y David Mazières, «A Future-Adaptable Password Scheme», USENIX Annual Technical Conference, 1999. <https://www.usenix.org/legacy/events/usenix99/provos/provos.pdf>
- A. Biryukov, D. Dinu, D. Khovratovich y S. Josefsson, «Argon2 Memory-Hard Function for Password Hashing and Proof-of-Work Applications», RFC 9106, IETF, 2021. <https://www.rfc-editor.org/rfc/rfc9106>
- C. Percival y S. Josefsson, «The scrypt Password-Based Key Derivation Function», RFC 7914, IETF, 2016. <https://www.rfc-editor.org/rfc/rfc7914>
- K. Moriarty, B. Kaliski y A. Rusch, «PKCS #5: Password-Based Cryptography Specification Version 2.1», RFC 8018, IETF, 2017. <https://www.rfc-editor.org/rfc/rfc8018>
- Password Hashing Competition. <https://www.password-hashing.net/>
- Documentación de Node.js, «Crypto». <https://nodejs.org/api/crypto.html>
- Wikipedia, «Salt (cryptography)». <https://en.wikipedia.org/wiki/Salt_(cryptography)>
