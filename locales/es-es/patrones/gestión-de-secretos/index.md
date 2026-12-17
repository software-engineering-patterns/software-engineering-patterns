---
title: Gestión de secretos
slug: gestión-de-secretos
category: security
kind: pattern
summary: Mantén las credenciales, las claves y los tokens fuera del código y de la configuración guardándolos en un servicio dedicado, con control de acceso y auditado, que se los entrega en tiempo de ejecución a las cargas de trabajo autorizadas y los rota.
aliases:
  - Almacén de secretos
  - Bóveda de secretos
  - Gestión de credenciales
  - Secrets Management
  - Secret Store
  - Secrets Vault
  - Credential Management
tags:
  - credentials
  - configuration
  - key-management
  - operations
related:
  - configuración-externalizada
  - cifrado-de-sobre
  - clave-de-api
  - tls-mutuo
  - principio-de-mínimo-privilegio
  - pista-de-auditoría
  - sidecar
  - hash-de-contraseñas-con-sal
---
# Gestión de secretos

## Resumen

La gestión de secretos trata las credenciales (contraseñas de bases de datos, claves de API, claves de firma, certificados) como un tipo distinto de datos con su propio ciclo de vida. Un almacén central de secretos los guarda cifrados, autentica a cada carga de trabajo por su identidad de plataforma, le concede a cada una solo los secretos que necesita, registra cada acceso, y rota o genera secretos para que ninguno viva mucho tiempo. El código de la aplicación pide un secreto en tiempo de ejecución en lugar de encontrarlo en un archivo.

## También conocido como

Almacén de secretos (secret store), bóveda de secretos (secrets vault), gestión de credenciales (credential management). Los productos suelen llamarse vaults o key vaults; el patrón es independiente de cualquier producto.

## Intención

Asegurar que cada secreto tenga un único hogar autorizado, llegue solo a las cargas de trabajo que lo necesitan, nunca se escriba en el código fuente, en imágenes ni en logs, se pueda rotar sin una publicación y deje un registro de auditoría cada vez que se lee.

## Problema

Tu servicio de inventario se conecta a PostgreSQL, a un proveedor de pagos y a un intermediario de mensajes. La contraseña de la base de datos empezó su vida en `config/production.json`, que está en Git. Después pasó a una variable de entorno definida en el manifiesto de despliegue, que también está en Git, codificada en base64. La clave del proveedor de pagos está pegada en el sistema de CI, en los archivos `.env` de tres desarrolladores y en una página de la wiki titulada «credenciales de prod».

Un contratista se va. Nadie sabe qué secretos vio. Rotar la contraseña de la base de datos significa editar cuatro lugares, volver a desplegar seis servicios en el orden correcto y esperar que no se rompa el script del portátil de nadie. Así que nadie la rota, y la contraseña ya tiene cinco años. Cuando un log de CI imprime por accidente el entorno durante un build fallido, la clave queda expuesta a todas las personas con acceso a los logs de build, y no puedes saber si se usó.

El problema de fondo es que los secretos se trataron como configuración. La configuración está hecha para copiarse, versionarse, revisarse y leerse libremente. Los secretos necesitan lo contrario en casi todos los ejes.

## Contexto y fuerzas

- **Los secretos proliferan.** Sin un hogar, las credenciales se acumulan en repositorios, imágenes, variables de CI, chats y documentación. Cada copia es una filtración esperando a ocurrir.
- **Los secretos estáticos envejecen mal.** Una credencial que nunca cambia sigue siendo válida para cada persona y sistema que alguna vez la vio.
- **Rotar es arriesgado.** Cambiar un secreto que comparten varios servicios requiere coordinación, así que los equipos lo evitan.
- **El arranque es inevitable.** Una carga de trabajo necesita alguna credencial inicial para obtener secretos. El truco es que esa primera credencial sea algo que da la plataforma, no otro secreto estático.
- **La disponibilidad importa.** Si el almacén de secretos está caído al arrancar, nada arranca. Si los secretos se guardan en caché, la revocación es más lenta.
- **Los auditores preguntan quién accedió a qué.** Tanto la regulación como la respuesta a incidentes necesitan un registro de cada lectura.
- **Quienes desarrollan necesitan un camino con poca fricción.** Si el camino seguro es más difícil que pegar una contraseña en un archivo, la gente la va a pegar.

## Solución

Introduce un almacén de secretos dedicado y haz que sea la única fuente autorizada de secretos. Sus responsabilidades:

- **Almacenamiento cifrado.** Los secretos se cifran en reposo, normalmente con [Cifrado de sobre](../cifrado-de-sobre/) bajo una clave raíz guardada en un módulo de seguridad de hardware o en un servicio de gestión de claves en la nube.
- **Acceso basado en identidad.** Las cargas de trabajo se autentican con una identidad que la plataforma ya garantiza (un token de cuenta de servicio de Kubernetes, una identidad de instancia en la nube, un certificado [mTLS](../tls-mutuo/)), no con una contraseña estática.
- **Política de grano fino.** Cada identidad puede leer solo rutas específicas, según el [Principio de mínimo privilegio](../principio-de-mínimo-privilegio/).
- **Auditoría.** Cada lectura, escritura y cambio de política se registra con la identidad de quien llama en una [Pista de auditoría](../pista-de-auditoría/).
- **Ciclo de vida.** Los secretos tienen versiones, expiración y rotación. Donde el sistema destino lo permite, el almacén genera **secretos dinámicos**: credenciales únicas y de corta duración creadas bajo demanda (por ejemplo, un usuario de base de datos que existe por una hora) y revocadas cuando vence el arrendamiento.

Los participantes son el **almacén de secretos**, el **proveedor de identidad** que responde por las cargas de trabajo, la **política** que asocia identidades con rutas de secretos, el **consumidor** (la aplicación o un agente [Sidecar](../sidecar/) que obtiene los secretos en su nombre) y los **sistemas destino** cuyas credenciales emite o rota el almacén.

Esto es distinto de la [Configuración externalizada](../configuración-externalizada/). La configuración externalizada saca los ajustes del build para que un solo artefacto se ejecute en muchos entornos; está bien que esos ajustes sean visibles para quienes operan. La gestión de secretos añade confidencialidad, acceso de mínimo privilegio, auditoría y rotación. Muchos equipos usan ambas: la configuración dice *qué* ruta de secreto leer, y el almacén de secretos da el valor.

## Estructura

```mermaid
sequenceDiagram
    participant App as inventory-service
    participant Platform as Platform identity
    participant Store as Secret store
    participant DB as PostgreSQL
    Platform-->>App: service account token (mounted)
    App->>Store: login with platform token
    Store->>Platform: verify token
    Store-->>App: store token (TTL 1 h)
    App->>Store: read database/creds/inventory-rw
    Store->>DB: CREATE ROLE v-inventory-x7k2 VALID UNTIL +1 h
    Store-->>App: username, password, lease 1 h
    App->>DB: connect with dynamic credentials
    Note over App,Store: before lease expiry: renew, or fetch new credentials and reconnect
    Store->>DB: DROP ROLE when lease ends
```

La aplicación arranca solo con el token de identidad que su plataforma le monta. Intercambia ese token por un token del almacén de corta duración, y después pide credenciales de base de datos. El almacén crea un rol de base de datos único con expiración y lo devuelve con un arrendamiento. Antes de que se acabe el arrendamiento, la aplicación lo renueva o rota a credenciales nuevas; cuando el arrendamiento termina, el almacén elimina el rol. No existe en ninguna parte una contraseña de base de datos de larga duración.

## Ejemplo

Este cliente en TypeScript habla con una API HTTP al estilo de HashiCorp Vault. Inicia sesión con un token de cuenta de servicio de Kubernetes, obtiene credenciales dinámicas de base de datos y las refresca antes de que expire el arrendamiento. Un pool de conexiones se reconstruye cuando cambian las credenciales.

```typescript
import { readFile } from "node:fs/promises";

interface DatabaseCredentials { username: string; password: string }
interface Lease<T> { value: T; leaseId: string; expiresAt: number }

export class SecretStoreClient {
  private token: { value: string; expiresAt: number } | null = null;

  constructor(
    private readonly address: string,
    private readonly role: string,
    private readonly jwtPath = "/var/run/secrets/kubernetes.io/serviceaccount/token",
  ) {}

  private async login(): Promise<string> {
    if (this.token && this.token.expiresAt - Date.now() > 60_000) return this.token.value;
    const jwt = (await readFile(this.jwtPath, "utf8")).trim();
    const body = await this.call<{ auth: { client_token: string; lease_duration: number } }>(
      "POST", "/v1/auth/kubernetes/login", { role: this.role, jwt }, null,
    );
    this.token = {
      value: body.auth.client_token,
      expiresAt: Date.now() + body.auth.lease_duration * 1000,
    };
    return this.token.value;
  }

  async databaseCredentials(dbRole: string): Promise<Lease<DatabaseCredentials>> {
    const token = await this.login();
    const body = await this.call<{
      lease_id: string;
      lease_duration: number;
      data: DatabaseCredentials;
    }>("GET", `/v1/database/creds/${encodeURIComponent(dbRole)}`, undefined, token);
    return {
      value: { username: body.data.username, password: body.data.password },
      leaseId: body.lease_id,
      expiresAt: Date.now() + body.lease_duration * 1000,
    };
  }

  private async call<T>(method: string, path: string, json: unknown, token: string | null): Promise<T> {
    const response = await fetch(`${this.address}${path}`, {
      method,
      headers: {
        "content-type": "application/json",
        ...(token ? { "x-vault-token": token } : {}),
      },
      body: json === undefined ? undefined : JSON.stringify(json),
      signal: AbortSignal.timeout(5_000),
    });
    if (!response.ok) throw new Error(`secret store ${method} ${path} failed: ${response.status}`);
    return (await response.json()) as T;
  }
}
```

El refrescador mantiene un arrendamiento vigente, obtiene credenciales nuevas a dos tercios de la vida del arrendamiento y le avisa al pool que haga el cambio. Los fallos se reintentan mientras las credenciales antiguas sigan siendo válidas, así que una breve caída del almacén no tumba el servicio.

```typescript
interface Pool { end(): Promise<void> }
declare function createPool(credentials: DatabaseCredentials): Pool;

export class RotatingDatabase {
  private pool: Pool | null = null;
  private timer: NodeJS.Timeout | undefined;

  constructor(private readonly secrets: SecretStoreClient, private readonly dbRole: string) {}

  async start(): Promise<void> {
    await this.refresh();
  }

  current(): Pool {
    if (!this.pool) throw new Error("database not started");
    return this.pool;
  }

  private async refresh(): Promise<void> {
    try {
      const lease = await this.secrets.databaseCredentials(this.dbRole);
      const previous = this.pool;
      this.pool = createPool(lease.value);
      previous?.end().catch(() => {}); // drain old connections; the old role expires on its own
      this.schedule(((lease.expiresAt - Date.now()) * 2) / 3);
    } catch (error) {
      console.error(JSON.stringify({ event: "secrets.refresh_failed", message: String(error) }));
      if (!this.pool) throw error; // cannot start without credentials
      this.schedule(15_000);       // keep using current credentials and retry soon
    }
  }

  private schedule(delayMs: number): void {
    clearTimeout(this.timer);
    this.timer = setTimeout(() => void this.refresh(), Math.max(1_000, delayMs));
    this.timer.unref();
  }
}

// Usage at startup: the only input is non-secret configuration.
const secrets = new SecretStoreClient(process.env.SECRET_STORE_ADDR!, "inventory-service");
const database = new RotatingDatabase(secrets, "inventory-rw");
await database.start();
```

Fíjate en lo que falta: ninguna contraseña en una variable de entorno, ninguna contraseña en un archivo, nada que rotar a mano. Lo único que hay en la configuración es la dirección del almacén y los nombres de los roles, que se pueden subir al repositorio sin riesgo.

## Cuándo usarlo

- Cualquier sistema de producción que tenga credenciales de bases de datos, APIs de terceros, claves de firma o certificados.
- Cuando varios servicios, equipos o entornos comparten infraestructura y necesitas separar quién puede leer qué secretos.
- Cuando el cumplimiento (PCI DSS, SOC 2, ISO 27001, HIPAA) exige control de acceso, auditoría y rotación de credenciales.
- Cuando quieres credenciales de corta duración o dinámicas, para que un valor filtrado expire por sí solo.
- Cuando la respuesta a incidentes debe poder responder «¿qué cargas de trabajo leyeron este secreto, y cuándo?».

## Cuándo no usarlo

- Para configuración no sensible como feature flags, timeouts y URLs de servicios. Mantenla en la [Configuración externalizada](../configuración-externalizada/), donde es fácil de leer y revisar.
- Para guardar contraseñas de personas usuarias que solo necesitas verificar. Esas deben pasar por [Hash de contraseñas con sal](../hash-de-contraseñas-con-sal/), nunca guardarse de forma recuperable.
- Para cifrar datos en masa. Guarda claves, no terabytes; cifra los datos con [Cifrado de sobre](../cifrado-de-sobre/) y deja en el servicio gestionado solo la clave que cifra claves.
- Para un prototipo de una sola persona sin datos reales, donde un archivo local fuera del control de versiones es proporcionado. Planifica la migración antes de que llegue la primera credencial real.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Un hogar único, autorizado y cifrado para cada secreto | El almacén pasa a ser infraestructura crítica; su caída puede bloquear despliegues y arranques |
| Acceso basado en identidad y de mínimo privilegio por carga de trabajo | Arrancar la identidad y las políticas requiere trabajo real de plataforma |
| Pista de auditoría completa de lecturas y cambios | Las aplicaciones necesitan código o un sidecar para obtener y refrescar secretos |
| La rotación y los secretos dinámicos reducen la vida útil de una filtración | Las credenciales dinámicas añaden movimiento en los sistemas destino (muchos roles de base de datos de corta duración) |
| Saca los secretos de los repositorios, las imágenes y los logs de CI | La caché por resiliencia retrasa la revocación; sin caché quedas muy atado a la disponibilidad del almacén |

La tensión central está entre el control y la disponibilidad. Cuanto más centralices los secretos, y más cortas hagas sus vidas, más dependen tus sistemas de que el almacén de secretos esté accesible en el momento en que lo necesitan. Resuélvela operando el almacén con alta disponibilidad, guardando los secretos en memoria no más tiempo que su arrendamiento, renovando mucho antes de la expiración y asegurando que un servicio en marcha siga funcionando durante una breve caída del almacén, como hace el refrescador de arriba.

## Notas de implementación

- **Empieza con un descubrimiento.** Escanea los repositorios y su historia en busca de secretos existentes (herramientas como gitleaks o el escaneo de secretos de la plataforma). Rota todo lo que encuentres, porque borrarlo del último commit no lo quita de la historia.
- **Evita las variables de entorno para los secretos donde puedas.** Se filtran a volcados de errores, procesos hijos y endpoints de depuración. Prefiere obtenerlos en memoria, o archivos en un volumen respaldado en memoria con permisos estrictos.
- **Prefiere lo dinámico a lo estático, lo corto a lo largo.** Donde el sistema destino lo admita, genera credenciales por carga de trabajo con arrendamientos. Donde no, automatiza la rotación con dos versiones válidas solapadas.
- **Ten claro qué son los Secrets de Kubernetes.** Son objetos codificados en base64, no cifrados por defecto. Activa el cifrado en reposo de etcd, restringe el RBAC, o sincronízalos desde un almacén externo con herramientas como el External Secrets Operator.
- **Asegura el camino de rompe-el-vidrio.** Los tokens raíz y las claves para quitar el sello deben repartirse entre varias personas y usarse solo en emergencias auditadas.
- **Mantén los secretos fuera de los logs.** Envuelve los valores secretos en un tipo cuyos `toString` y `toJSON` devuelvan un marcador, para que un log accidental no imprima nada útil.
- **Prepárate para cuando el almacén esté caído.** Decide de forma explícita cuánto tiempo puede funcionar un servicio con credenciales en caché, y prueba ese camino.

## Usos conocidos

- HashiCorp Vault (y su fork OpenBao) ofrece secretos KV, credenciales dinámicas de bases de datos y de la nube, emisión de PKI y un servicio de cifrado en tránsito.
- AWS Secrets Manager guarda secretos con rotación automática mediante funciones Lambda, junto a AWS Systems Manager Parameter Store para los casos más simples.
- Azure Key Vault y Google Cloud Secret Manager ofrecen almacenamiento gestionado de secretos atado a los sistemas de identidad de sus plataformas.
- Los Secrets de Kubernetes, con cifrado en reposo y el Secrets Store CSI Driver, montan en los pods secretos de almacenes externos.
- CyberArk Conjur y Doppler ofrecen gestión de secretos centrada en las aplicaciones y en los flujos de trabajo de quienes desarrollan.

## Patrones relacionados

- [Configuración externalizada](../configuración-externalizada/): saca del build los ajustes no secretos; la gestión de secretos añade confidencialidad, auditoría y rotación.
- [Cifrado de sobre](../cifrado-de-sobre/): cómo los almacenes de secretos cifran su contenido, y cómo las aplicaciones cifran datos con claves que protege el almacén.
- [Clave de API](../clave-de-api/): uno de los secretos más comunes que los clientes deben guardar y rotar.
- [TLS mutuo](../tls-mutuo/): una identidad de carga de trabajo que puede autenticarse ante el almacén, y certificados que el almacén puede emitir.
- [Principio de mínimo privilegio](../principio-de-mínimo-privilegio/): guía las políticas por carga de trabajo sobre las rutas de secretos.
- [Pista de auditoría](../pista-de-auditoría/): registra cada acceso a secretos para el cumplimiento y la respuesta a incidentes.
- [Sidecar](../sidecar/): un agente junto a la aplicación que obtiene y renueva los secretos para que el código solo lea un archivo.
- [Hash de contraseñas con sal](../hash-de-contraseñas-con-sal/): para las contraseñas de las personas usuarias, que deben verificarse, no guardarse como secretos recuperables.

## Referencias y lecturas adicionales

- OWASP Cheat Sheet Series, «Secrets Management Cheat Sheet». <https://cheatsheetseries.owasp.org/cheatsheets/Secrets_Management_Cheat_Sheet.html>
- OWASP Cheat Sheet Series, «Key Management Cheat Sheet». <https://cheatsheetseries.owasp.org/cheatsheets/Key_Management_Cheat_Sheet.html>
- Elaine Barker, *Recommendation for Key Management: Part 1, General*, NIST SP 800-57 Part 1 Revision 5, 2020. <https://doi.org/10.6028/NIST.SP.800-57pt1r5>
- MITRE, «CWE-798: Use of Hard-coded Credentials». <https://cwe.mitre.org/data/definitions/798.html>
- Adam Wiggins, «The Twelve-Factor App: III. Config». <https://12factor.net/config>
- HashiCorp, «Database secrets engine», documentación de Vault. <https://developer.hashicorp.com/vault/docs/secrets/databases>
- Amazon Web Services, «What is AWS Secrets Manager?». <https://docs.aws.amazon.com/secretsmanager/latest/userguide/intro.html>
- Microsoft, «About Azure Key Vault», Microsoft Learn. <https://learn.microsoft.com/en-us/azure/key-vault/general/overview>
- Documentación de Kubernetes, «Secrets». <https://kubernetes.io/docs/concepts/configuration/secret/>
- Documentación del External Secrets Operator. <https://external-secrets.io/latest/>
