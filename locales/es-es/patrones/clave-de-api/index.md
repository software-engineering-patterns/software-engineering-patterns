---
title: Clave de API
slug: clave-de-api
category: security
kind: pattern
summary: Dale a cada programa que llama un secreto aleatorio largo que lo identifique en cada solicitud, guarda solo un hash de él, y asocia a esa identidad alcances, expiración y revocación.
aliases:
  - Clave de aplicación
  - Clave de suscripción
  - Clave de desarrollador
  - API Key
  - Application Key
  - Subscription Key
  - Developer Key
tags:
  - authentication
  - api-security
  - credentials
related:
  - token-de-acceso
  - autorización-delegada
  - tls-mutuo
  - gestión-de-secretos
  - limitación-de-tasa
  - pasarela-de-api
  - hash-de-contraseñas-con-sal
  - principio-de-mínimo-privilegio
---
# Clave de API

## Resumen

Una clave de API es una cadena larga, aleatoria y opaca que un programa envía con cada solicitud para que el servidor sepa qué cliente está llamando. El servidor guarda solo un hash de la clave, busca el cliente al que pertenece y aplica los alcances, cuotas y expiración de ese cliente. Bien hecha, es la credencial más simple que sigue siendo segura para llamadas de servidor a servidor; hecha con descuido, es una contraseña que nunca expira y que se pega en todos los repositorios.

## También conocido como

Clave de aplicación (application key), clave de suscripción (subscription key, en Azure API Management), clave de desarrollador (developer key), clave secreta. Los proveedores a menudo las dividen en claves «publicables», que solo identifican, y claves «secretas», que autentican.

## Intención

Identificar y autenticar a una aplicación que llama (no a una persona) con una credencial que sea fácil de usar desde cualquier cliente HTTP, barata de verificar, y que puedas acotar, medir, rotar y revocar de forma independiente para cada cliente.

## Problema

Supón que operas una plataforma de gestión de pedidos y tus comercios quieren llevar los pedidos a sus sistemas de almacén con un script nocturno. El script se ejecuta sin supervisión en un servidor, así que no hay nadie para escribir una contraseña o aprobar un aviso de login. Quien desarrolla para el comercio quiere algo que pueda poner en una variable de entorno y enviar en un header con `curl`.

La primera versión normalmente tiene este aspecto: un solo token compartido en un archivo de configuración, comparado con `===`, que da acceso a todo. Pronto tienes cuarenta comercios, uno de ellos subió el token a un repositorio público, no puedes saber qué comercio hizo los 2 millones de solicitudes que hicieron lenta la base de datos el martes pasado, y revocar el token filtrado rompería todas las demás integraciones. Tampoco puedes dejar que un comercio le dé a su proveedor de analítica acceso de solo lectura sin entregarle acceso completo de escritura.

Lo que necesitas es una credencial separada por cliente y por propósito, que el servidor pueda reconocer rápido, atribuir en los logs, restringir a ciertas operaciones, limitar en volumen y eliminar por sí sola sin tocar a nadie más.

## Contexto y fuerzas

- **Quienes llaman son programas.** No hay navegador, no hay ninguna persona presente y no hay oportunidad de un login interactivo ni de un segundo factor.
- **La simplicidad impulsa la adopción.** Un header con una cadena funciona desde cualquier lenguaje, shell y herramienta sin código. Cualquier cosa más pesada aumenta el coste de integrarse contigo.
- **Las claves se filtran.** Terminan en el control de versiones, en los logs de CI, en capturas de pantalla, en tickets de soporte y en paquetes de apps móviles. Debes suponer que algunas se van a exponer y planificar una revocación rápida y precisa.
- **La verificación está en la ruta crítica.** Cada solicitud verifica la clave, así que la verificación debe ser barata y no debe convertirse en un oráculo de tiempos.
- **El contenido de la base de datos también se filtra.** Si se exfiltra tu tabla de claves, no debe entregarle al atacante credenciales que funcionen.
- **La atribución importa.** Las cuotas, la facturación, la gestión de abusos y la auditoría necesitan saber qué cliente hizo una llamada.
- **Una clave es una credencial al portador.** Quien la tenga puede usarla. Nada en la clave prueba que quien la envía sea su dueño legítimo.

## Solución

Emite para cada cliente una o más claves generadas con un [generador de números aleatorios criptográficamente seguro](https://en.wikipedia.org/wiki/Cryptographically_secure_pseudorandom_number_generator), con al menos 128 bits (preferiblemente 256) de entropía. Muéstrale la clave completa al cliente exactamente una vez, al crearla, y guarda solo un hash de su parte secreta. Dale a cada clave un identificador público, incrustado en la clave misma, para que puedas encontrar el registro correcto con una búsqueda indexada y después comparar hashes en tiempo constante.

Asocia al registro de la clave todo lo que te importe: el inquilino dueño, un nombre legible («sincronización del almacén, producción»), una lista de alcances, una fecha de expiración, una marca de tiempo de revocación y una marca de tiempo del último uso. Los clientes envían la clave por TLS en un header, nunca en una URL, porque las URLs terminan en logs de proxies, en el historial del navegador y en headers de referrer.

Los participantes son:

- **Aplicación cliente**: guarda la clave en su propio almacén de secretos y la envía en cada solicitud.
- **Emisor de claves**: una consola de autoservicio o una API de administración que crea, lista, rota y revoca claves.
- **Almacén de claves**: la tabla de registros de claves, con hashes, nunca texto plano.
- **Verificador**: middleware (o una [Pasarela de API](../pasarela-de-api/)) que analiza la clave, encuentra el registro, verifica el hash, la expiración y la revocación, y asocia la identidad del cliente a la solicitud.
- **Verificaciones de políticas**: verificaciones de alcances para la autorización y una capa de [Limitación de tasa](../limitación-de-tasa/) con la clave del cliente.

Como las claves de API son valores aleatorios de alta entropía y no contraseñas elegidas por personas, un solo hash rápido como SHA-256 basta para protegerlas en reposo. Las funciones lentas y con sal que describe el [Hash de contraseñas con sal](../hash-de-contraseñas-con-sal/) existen para resistir que se adivinen secretos de baja entropía; un secreto aleatorio de 256 bits no se puede adivinar, así que el coste extra solo haría más lenta cada solicitud.

## Estructura

```mermaid
sequenceDiagram
    participant Admin as Merchant developer
    participant Issuer as Key issuer
    participant Store as Key store
    participant Client as Client application
    participant API as API verifier
    Admin->>Issuer: create key (name, scopes, expiry)
    Issuer->>Store: insert id, SHA-256(secret), scopes
    Issuer-->>Admin: full key, shown once
    Admin->>Client: put key in secret store
    Client->>API: GET /orders, Authorization: Bearer prefix_id_secret
    API->>Store: find record by id
    API->>API: constant-time compare hashes, check expiry, revocation, scope
    API-->>Client: 200 orders, or 401 / 403
```

Quien desarrolla crea una clave a través del emisor, que persiste solo el hash y devuelve el texto plano una vez. El cliente guarda la clave en su propio almacén de secretos y la presenta en cada llamada. El verificador usa el identificador incrustado para obtener un registro, compara el hash del secreto presentado con el hash guardado, y después verifica el ciclo de vida y el alcance antes de que la solicitud llegue a la lógica de negocio.

## Ejemplo

El servicio de abajo emite claves de la forma `shop_live_<id>_<secret>`. El prefijo hace que las claves filtradas sean fáciles de reconocer para los escáneres de secretos, el identificador permite una búsqueda indexada y el secreto son 32 bytes aleatorios.

```typescript
import { createHash, randomBytes, timingSafeEqual } from "node:crypto";

export type Scope = "orders:read" | "orders:write" | "inventory:read";

export interface ApiKeyRecord {
  id: string;
  tenantId: string;
  name: string;
  secretHash: Buffer;
  scopes: readonly Scope[];
  createdAt: Date;
  expiresAt: Date | null;
  revokedAt: Date | null;
  lastUsedAt: Date | null;
}

export interface ApiKeyRepository {
  insert(record: ApiKeyRecord): Promise<void>;
  findById(id: string): Promise<ApiKeyRecord | undefined>;
  touch(id: string, at: Date): Promise<void>;
  revoke(id: string, at: Date): Promise<void>;
}

const KEY_PATTERN = /^shop_live_(?<id>[0-9a-f]{16})_(?<secret>[A-Za-z0-9_-]{43})$/;
const DAY_MS = 86_400_000;

const sha256 = (value: string): Buffer => createHash("sha256").update(value, "utf8").digest();

export class ApiKeyService {
  constructor(
    private readonly repo: ApiKeyRepository,
    private readonly now: () => Date = () => new Date(),
  ) {}

  async issue(tenantId: string, name: string, scopes: readonly Scope[], ttlDays = 365) {
    const id = randomBytes(8).toString("hex");
    const secret = randomBytes(32).toString("base64url"); // 43 characters
    const createdAt = this.now();
    await this.repo.insert({
      id,
      tenantId,
      name,
      secretHash: sha256(secret),
      scopes,
      createdAt,
      expiresAt: new Date(createdAt.getTime() + ttlDays * DAY_MS),
      revokedAt: null,
      lastUsedAt: null,
    });
    // The only time the plaintext exists on the server side.
    return { id, key: `shop_live_${id}_${secret}` };
  }

  async authenticate(presented: string): Promise<ApiKeyRecord | null> {
    const groups = KEY_PATTERN.exec(presented)?.groups;
    if (!groups?.id || !groups.secret) return null;

    const record = await this.repo.findById(groups.id);
    if (!record) return null;
    if (!timingSafeEqual(record.secretHash, sha256(groups.secret))) return null;

    const now = this.now();
    if (record.revokedAt) return null;
    if (record.expiresAt && record.expiresAt <= now) return null;

    this.repo.touch(record.id, now).catch(() => {}); // best effort, off the hot path
    return record;
  }

  async rotate(old: ApiKeyRecord): Promise<{ id: string; key: string }> {
    // Issue a replacement with the same scopes; the old key stays valid until revoked.
    return this.issue(old.tenantId, `${old.name} (rotated)`, old.scopes);
  }

  revoke(id: string): Promise<void> {
    return this.repo.revoke(id, this.now());
  }
}
```

Este es el verificador en un gestor HTTP simple de Node.js. Acepta la clave en el header `Authorization`, distingue «¿quién eres?» (401) de «no puedes hacer eso» (403), y le pasa la identidad del inquilino al limitador de tasa y a la lógica de negocio.

```typescript
import { createServer, type IncomingMessage, type ServerResponse } from "node:http";

declare const apiKeys: ApiKeyService;
declare const rateLimiter: { tryAcquire(clientId: string): boolean };
declare function listOrders(tenantId: string): Promise<unknown[]>;

function presentedKey(req: IncomingMessage): string | null {
  const header = req.headers.authorization;
  return header?.startsWith("Bearer ") ? header.slice("Bearer ".length).trim() : null;
}

async function requireKey(req: IncomingMessage, res: ServerResponse, scope: Scope) {
  const key = presentedKey(req);
  const record = key ? await apiKeys.authenticate(key) : null;
  if (!record) {
    res.writeHead(401, { "www-authenticate": 'Bearer realm="orders-api"' }).end();
    return null;
  }
  if (!record.scopes.includes(scope)) {
    res.writeHead(403, { "content-type": "application/json" })
      .end(JSON.stringify({ error: "insufficient_scope", required: scope }));
    return null;
  }
  if (!rateLimiter.tryAcquire(record.id)) {
    res.writeHead(429, { "retry-after": "1" }).end();
    return null;
  }
  return record;
}

createServer(async (req, res) => {
  if (req.method === "GET" && req.url === "/v1/orders") {
    const client = await requireKey(req, res, "orders:read");
    if (!client) return;
    const orders = await listOrders(client.tenantId);
    res.writeHead(200, { "content-type": "application/json" }).end(JSON.stringify(orders));
    return;
  }
  res.writeHead(404).end();
}).listen(8080);
```

Algunos detalles sostienen la seguridad. La comparación de hashes usa `timingSafeEqual` para que el tiempo de respuesta no revele cuántos bytes coincidieron (un [ataque de tiempos](https://en.wikipedia.org/wiki/Timing_attack)). Ambos buffers son digests SHA-256, así que siempre tienen la misma longitud, que es lo que exige `timingSafeEqual`. El limitador de tasa usa como clave el identificador de la clave, lo que hace que las cuotas sean por cliente y no por dirección IP. Y la rotación tiene dos pasos: emite la clave nueva, deja que el cliente la despliegue, y después revoca la antigua cuando su marca de último uso deje de moverse.

## Cuándo usarlo

- Integraciones de servidor a servidor donde un socio o cliente ejecuta código sin supervisión contra tu API.
- APIs públicas donde necesitas atribuir el uso para cuotas, facturación, analítica y gestión de abusos.
- Herramientas internas y scripts que necesitan una credencial simple y revocable con alcances estrechos.
- Como identificador de cliente para endpoints anónimos y de bajo riesgo (una clave publicable para un widget de mapas), donde mide el uso y se restringe por referrer o por aplicación, sin pretender ser secreta.
- Cuando quienes consumen tu API varían mucho en sofisticación y una credencial en un header es la única opción que todos pueden adoptar.

## Cuándo no usarlo

- Para actuar en nombre de una persona usuaria final. Usa [Autorización delegada](../autorización-delegada/) (por ejemplo, OAuth 2.0) para que la persona dé su consentimiento y el [Token de acceso](../token-de-acceso/) resultante lleve su identidad y expire pronto.
- Dentro de JavaScript del navegador o apps móviles para cualquier cosa sensible. Todo lo que se entrega a un dispositivo se puede extraer, así que una clave «secreta» ahí es pública.
- Para el tráfico de alta garantía entre servicios dentro de tu propia plataforma, donde el [TLS mutuo](../tls-mutuo/) o los tokens de carga de trabajo de corta duración te dan prueba de posesión y rotación automática.
- Cuando la regulación o tu modelo de amenazas exige una prueba de que quien envía tiene una clave privada. Una clave al portador solo prueba que quien envía tiene una copia de la cadena.
- Como único control sobre una API de escritura de alto valor. Combina las claves con alcances, listas de IPs permitidas o firma de solicitudes, o pasa a credenciales más fuertes.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Trivial de usar para los clientes desde cualquier lenguaje o herramienta | Credencial al portador: una clave filtrada le funciona a cualquiera hasta que se revoca |
| Barata de verificar: una búsqueda indexada y un hash | De larga duración por defecto, así que las ventanas de exposición son largas |
| Atribución por cliente para cuotas, facturación y auditoría | Identifica a una aplicación, no a una persona, así que no hay consentimiento por persona |
| Revocación y alcances independientes por clave | La rotación depende de que los clientes vuelvan a desplegar, y muchos nunca lo hacen |
| El hash en reposo significa que una tabla robada no da claves utilizables | Fácil de usar mal (claves en URLs, en código de front-end, en logs) |

La tensión central es la comodidad frente a la exposición. La propiedad que hace populares a las claves de API (una cadena estática que funciona en cualquier parte) es la misma que las hace peligrosas, porque una cadena estática se puede copiar a cualquier parte. Gestionas la tensión haciendo que las filtraciones sean sobrevivibles: alcances estrechos, fechas de expiración, prefijos reconocibles para el escaneo, registro del último uso para ver las claves muertas, y revocación con un clic. Cuando lo que está en juego supera lo que cubren las filtraciones sobrevivibles, sube a tokens de corta duración o a [TLS mutuo](../tls-mutuo/).

## Notas de implementación

- **Ponle prefijo a tus claves.** Un prefijo distintivo como `shop_live_` te permite a ti, a tus clientes y a los escáneres de secretos de los servicios de alojamiento de código detectar claves filtradas. Prefijos distintos para los entornos de prueba y de producción impiden que las claves de prueba funcionen en producción.
- **Nunca registres la clave completa.** Registra solo el identificador. Añade a tu pipeline de logs una censura del patrón de la clave como medida de respaldo.
- **Separa la identificación del secreto.** Si una clave tiene que ir incrustada en una aplicación cliente, trátala como pública, restríngela por referrer, ID del paquete o API, y aplica cuotas. Mantén las claves secretas en los servidores.
- **Devuelve 401 y 403 correctamente.** Las claves faltantes o inválidas reciben 401; las claves válidas a las que les falta un alcance reciben 403. No reveles si un identificador dado existe.
- **Planifica la rotación como solapamiento.** Permite al menos dos claves activas por cliente para que puedan cambiar sin tiempo fuera de servicio.
- **Considera firmar las solicitudes.** Para una garantía mayor, saca el secreto por completo de la red y haz que los clientes firmen cada solicitud con un [HMAC](https://en.wikipedia.org/wiki/HMAC) sobre el método, la ruta, la marca de tiempo y el hash del cuerpo. AWS Signature Version 4 es un ejemplo conocido.
- **Guarda en caché los resultados de verificación por poco tiempo.** Una caché corta en memoria de las búsquedas recientes saca a la base de datos de la ruta crítica, pero mantén corto el TTL para que la revocación surta efecto rápido.
- **Del lado del cliente, guarda las claves como cualquier otro secreto.** Recomienda a quienes consumen tu API la [Gestión de secretos](../gestión-de-secretos/), no archivos `.env` subidos a Git.

## Usos conocidos

- Stripe emite claves secretas y publicables con prefijos del estilo `sk_live_` y `pk_live_`, además de claves restringidas con permisos limitados.
- Google Cloud admite claves de API con restricciones por aplicación y por API, y recomienda otras credenciales para cualquier cosa que requiera la identidad de una persona.
- Azure API Management usa claves de suscripción, enviadas en un header, para identificar a quienes consumen y aplicar productos y cuotas.
- Amazon API Gateway usa claves de API con planes de uso para la limitación y las cuotas, y su documentación desaconseja depender solo de ellas para la autorización.
- GitHub adoptó formatos de token con prefijo (como `ghp_`) para que el escaneo de secretos pueda detectar tokens filtrados.

## Patrones relacionados

- [Token de acceso](../token-de-acceso/): credencial de corta duración, a menudo atada a una persona, emitida por un servidor de autorización; prefiérela cuando hay una persona de por medio.
- [Autorización delegada](../autorización-delegada/): el flujo al estilo OAuth para actuar en nombre de una persona, que las claves de API no pueden expresar.
- [TLS mutuo](../tls-mutuo/): autentica a quien llama con un certificado y una clave privada, lo que da la prueba de posesión que le falta a una clave al portador.
- [Hash de contraseñas con sal](../hash-de-contraseñas-con-sal/): el almacenamiento correcto para secretos elegidos por personas; las claves de API aleatorias solo necesitan un hash rápido.
- [Gestión de secretos](../gestión-de-secretos/): donde los clientes deben guardar sus claves, y cómo rotarlas.
- [Limitación de tasa](../limitación-de-tasa/): con la identidad de la clave de API como clave, para aplicar cuotas por cliente.
- [Pasarela de API](../pasarela-de-api/): un lugar común para verificar las claves una sola vez para muchos servicios de backend.
- [Principio de mínimo privilegio](../principio-de-mínimo-privilegio/): la razón por la que cada clave debería llevar los alcances más estrechos que funcionen.

## Referencias y lecturas adicionales

- OWASP, «OWASP Top 10 API Security Risks, 2023». <https://owasp.org/API-Security/editions/2023/en/0x11-t10/>
- OWASP, «API2:2023 Broken Authentication». <https://owasp.org/API-Security/editions/2023/en/0xa2-broken-authentication/>
- OWASP Cheat Sheet Series, «REST Security Cheat Sheet». <https://cheatsheetseries.owasp.org/cheatsheets/REST_Security_Cheat_Sheet.html>
- Google Cloud, «Best practices for managing API keys». <https://cloud.google.com/docs/authentication/api-keys-best-practices>
- Microsoft, «Subscriptions in Azure API Management», Microsoft Learn. <https://learn.microsoft.com/en-us/azure/api-management/api-management-subscriptions>
- Amazon Web Services, «Usage plans and API keys for REST APIs in API Gateway». <https://docs.aws.amazon.com/apigateway/latest/developerguide/api-gateway-api-usage-plans.html>
- Stripe, documentación de «API keys». <https://docs.stripe.com/keys>
- GitHub Engineering, «Behind GitHub's new authentication token formats», 2021. <https://github.blog/engineering/platform-security/behind-githubs-new-authentication-token-formats/>
- M. Jones y D. Hardt, «The OAuth 2.0 Authorization Framework: Bearer Token Usage», RFC 6750, IETF, 2012. <https://www.rfc-editor.org/rfc/rfc6750>
- Wikipedia, «API key». <https://en.wikipedia.org/wiki/API_key>
