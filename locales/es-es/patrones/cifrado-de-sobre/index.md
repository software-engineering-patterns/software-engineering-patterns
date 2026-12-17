---
title: Cifrado de sobre
slug: cifrado-de-sobre
category: security
kind: pattern
summary: Cifra los datos con una clave de datos nueva, cifra esa clave de datos con una clave maestra que nunca sale de un servicio de gestión de claves, y guarda la clave envuelta junto al texto cifrado.
aliases:
  - Envoltura de claves
  - Jerarquía de claves de dos niveles
  - DEK y KEK
  - Envelope Encryption
  - Key Wrapping
  - Two-Tier Key Hierarchy
  - DEK and KEK
tags:
  - cryptography
  - key-management
  - data-protection
  - encryption-at-rest
related:
  - gestión-de-secretos
  - tokenización
  - hash-de-contraseñas-con-sal
  - defensa-en-profundidad
  - principio-de-mínimo-privilegio
  - pista-de-auditoría
  - tls-mutuo
---
# Cifrado de sobre

## Resumen

El cifrado de sobre usa dos capas de claves. Cada dato se cifra localmente con su propia clave de cifrado de datos (DEK), y después esa DEK se cifra («se envuelve») con una clave de cifrado de claves (KEK) guardada en un servicio de gestión de claves (KMS) o en un módulo de seguridad de hardware. Guardas la DEK envuelta junto al texto cifrado, como una carta en un sobre sellado, y llamas al KMS solo para desenvolver claves pequeñas, nunca para procesar datos en masa.

## También conocido como

Envoltura de claves (key wrapping), jerarquía de claves de dos (o más) niveles, cifrado DEK/KEK. Los proveedores de nube usan el término «envelope encryption» en la documentación de sus KMS; la primitiva subyacente se llama [key wrap](https://en.wikipedia.org/wiki/Key_Wrap).

## Intención

Cifrar datos grandes o numerosos de forma eficiente y local, manteniendo el material de las claves raíz dentro de un servicio endurecido y auditado, para que las claves se puedan rotar, el acceso se pueda controlar y registrar de forma central, y los datos se puedan volver ilegibles destruyendo una sola clave.

## Problema

Tu plataforma de citas médicas guarda notas clínicas de 300 clínicas en una base de datos de documentos y en almacenamiento de objetos. Un regulador y tus clientes más grandes exigen cifrado en reposo con claves que puedan auditar y, para algunos clientes, claves que ellos controlen y puedan revocar.

Los enfoques obvios duelen todos. Cifrar todo con una clave guardada en la configuración de la aplicación significa que cualquiera que lea la configuración y una copia de seguridad de la base de datos lee todo, y rotar esa clave significa volver a cifrar terabytes. Enviar cada nota a la API de cifrado del KMS mantiene segura la clave, pero las llamadas al KMS tienen límites de tamaño (comúnmente unos pocos kilobytes), añaden latencia de red a cada lectura y escritura, cuestan dinero por solicitud y tienen límites de tasa. Una sola clave para todos los inquilinos también significa que un cliente no puede revocar el acceso a sus propios datos sin afectar a todos.

Necesitas cifrado local y rápido de cualquier cantidad de datos, con las claves raíz reales sin salir nunca de un servicio endurecido, control por inquilino, y una rotación que no signifique reescribir cada byte.

## Contexto y fuerzas

- **El cifrado en masa debe ser local.** El volumen de datos y la latencia descartan enviar las cargas a un servicio remoto.
- **Las claves raíz deben protegerse.** Las claves en la memoria y la configuración de la aplicación quedan expuestas a cualquiera que comprometa el host de la aplicación o sus copias de seguridad. Un [módulo de seguridad de hardware](https://en.wikipedia.org/wiki/Hardware_security_module) (HSM) o un KMS en la nube las mantiene no exportables.
- **Cada uso de una clave debería estar autorizado y auditado.** Quieres saber qué servicio descifró los datos de qué inquilino, y revocar esa capacidad de forma central.
- **Las claves deben rotar.** Las políticas y estándares como NIST SP 800-57 definen criptoperiodos; volver a cifrar todos los datos cada vez es impráctico.
- **Una clave por elemento limita el radio de impacto.** Si se filtra una clave de datos, solo queda expuesto un elemento.
- **Las llamadas al KMS cuestan latencia y dinero.** Desenvolver por elemento puede convertirse en un cuello de botella en las rutas de lectura más usadas.

## Solución

Construye una jerarquía de claves con al menos dos niveles:

1. **Clave de cifrado de claves (KEK).** Vive dentro del KMS o HSM y nunca sale de ahí. Te refieres a ella por su identificador. El acceso lo rige la política del KMS y cada uso queda registrado. Normalmente hay una por inquilino, por clasificación de datos o por servicio.
2. **Clave de cifrado de datos (DEK).** Una clave simétrica aleatoria (por ejemplo, AES de 256 bits) generada por objeto, archivo o registro. Cifra los datos localmente con un modo de [cifrado autenticado](https://en.wikipedia.org/wiki/Authenticated_encryption) como AES-GCM.

Para cifrar, pídele al KMS que genere una DEK bajo una KEK. El KMS devuelve la DEK dos veces: una en texto plano y otra envuelta por la KEK. Cifra los datos con la DEK en texto plano, borra la DEK en texto plano de la memoria y guarda el texto cifrado junto con la DEK envuelta, el identificador de la KEK, el nonce y la etiqueta de autenticación.

Para descifrar, envía la DEK envuelta al KMS, que verifica la política, la desenvuelve con la KEK, registra la llamada y devuelve la DEK en texto plano. Descifra los datos localmente.

Ata contexto a ambas capas. Un **contexto de cifrado** (por ejemplo `{tenantId, recordType}`) que se pasa al KMS queda atado criptográficamente a la DEK envuelta, y el mismo contexto usado como datos autenticados adicionales (AAD) en el cifrado de los datos impide que un atacante mueva un texto cifrado de la fila de un inquilino a la de otro.

Los participantes son el **KMS** (guarda las KEK, envuelve y desenvuelve), el **cifrador** (la biblioteca de la aplicación que hace el cifrado local), el **sobre** (el registro guardado del texto cifrado más los metadatos) y la **política de claves** (quién puede usar qué KEK para qué contexto).

La rotación resulta barata. Rotar una KEK significa volver a envolver cada DEK pequeña bajo la nueva versión de la KEK, o simplemente dejar que los datos nuevos usen la nueva versión mientras el KMS conserva las versiones antiguas para descifrar. Los datos en masa nunca cambian. Y pasa a ser posible el [borrado criptográfico](https://en.wikipedia.org/wiki/Crypto-shredding) (crypto-shredding): programa el borrado de la KEK de un inquilino y todas sus DEK, y por lo tanto todos sus datos, quedan irrecuperables, incluso en las copias de seguridad.

## Estructura

```mermaid
flowchart TB
    subgraph KMS["Key management service (HSM-backed)"]
        KEK["KEK: tenant-42 (non-exportable)"]
    end
    subgraph App["Application"]
        GEN["GenerateDataKey(tenant-42, context)"]
        ENC["AES-256-GCM encrypt (AAD = context)"]
    end
    subgraph Store["Database or object storage"]
        ENV["envelope: kekId, wrappedDek, iv, tag, ciphertext"]
    end
    GEN -->|request| KEK
    KEK -->|plaintext DEK + wrapped DEK| GEN
    GEN -->|plaintext DEK, then discard| ENC
    ENC --> ENV
    GEN -->|wrapped DEK| ENV
```

La aplicación le pide al KMS una clave de datos bajo la KEK del inquilino. Usa la DEK en texto plano una vez para el cifrado autenticado local y después la descarta. El sobre guardado lleva todo lo necesario para descifrar después, excepto la KEK, que nunca sale del KMS. El descifrado invierte el flujo: envía la DEK envuelta y el contexto al KMS, recibe de vuelta la DEK y abre el sobre localmente.

## Ejemplo

El código depende de una pequeña interfaz `KeyManagementService`, así que el mismo cifrador funciona con un KMS en la nube en producción y con una implementación en memoria en las pruebas. Los datos se cifran con AES-256-GCM, y el contexto de cifrado se ata en ambas capas.

```typescript
import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";

export type EncryptionContext = Readonly<Record<string, string>>;

export interface KeyManagementService {
  generateDataKey(kekId: string, context: EncryptionContext): Promise<{ plaintext: Buffer; wrapped: Buffer; kekId: string }>;
  unwrap(kekId: string, wrapped: Buffer, context: EncryptionContext): Promise<Buffer>;
  rewrap(kekId: string, wrapped: Buffer, context: EncryptionContext, newKekId: string): Promise<Buffer>;
}

export interface Envelope {
  version: 1;
  kekId: string;
  wrappedDek: string; // base64
  iv: string;         // base64, 12 bytes
  tag: string;        // base64, 16 bytes
  ciphertext: string; // base64
}

// Canonical form so the same context always yields the same AAD bytes.
const aad = (context: EncryptionContext): Buffer =>
  Buffer.from(JSON.stringify(Object.entries(context).sort(([a], [b]) => a.localeCompare(b))));

export class EnvelopeEncryptor {
  constructor(private readonly kms: KeyManagementService) {}

  async encrypt(kekId: string, plaintext: Buffer, context: EncryptionContext): Promise<Envelope> {
    const dek = await this.kms.generateDataKey(kekId, context);
    try {
      const iv = randomBytes(12);
      const cipher = createCipheriv("aes-256-gcm", dek.plaintext, iv);
      cipher.setAAD(aad(context));
      const ciphertext = Buffer.concat([cipher.update(plaintext), cipher.final()]);
      return {
        version: 1,
        kekId: dek.kekId,
        wrappedDek: dek.wrapped.toString("base64"),
        iv: iv.toString("base64"),
        tag: cipher.getAuthTag().toString("base64"),
        ciphertext: ciphertext.toString("base64"),
      };
    } finally {
      dek.plaintext.fill(0); // best effort: do not keep the DEK around
    }
  }

  async decrypt(envelope: Envelope, context: EncryptionContext): Promise<Buffer> {
    const dek = await this.kms.unwrap(envelope.kekId, Buffer.from(envelope.wrappedDek, "base64"), context);
    try {
      const decipher = createDecipheriv("aes-256-gcm", dek, Buffer.from(envelope.iv, "base64"));
      decipher.setAAD(aad(context));
      decipher.setAuthTag(Buffer.from(envelope.tag, "base64"));
      // final() throws if the ciphertext, tag, or context was tampered with.
      return Buffer.concat([decipher.update(Buffer.from(envelope.ciphertext, "base64")), decipher.final()]);
    } finally {
      dek.fill(0);
    }
  }

  // KEK rotation: only the small wrapped key changes; the ciphertext is untouched.
  async rotate(envelope: Envelope, context: EncryptionContext, newKekId: string): Promise<Envelope> {
    const wrapped = await this.kms.rewrap(
      envelope.kekId, Buffer.from(envelope.wrappedDek, "base64"), context, newKekId,
    );
    return { ...envelope, kekId: newKekId, wrappedDek: wrapped.toString("base64") };
  }
}
```

Para las pruebas y el desarrollo local, un KMS en memoria envuelve las DEK con AES-GCM bajo KEK que él mismo guarda. En producción lo reemplazarías con un adaptador alrededor del SDK del KMS de tu proveedor de nube, cuyas operaciones de generar clave de datos y descifrar se comportan igual.

```typescript
export class InMemoryKms implements KeyManagementService {
  private readonly keks = new Map<string, Buffer>();

  createKey(kekId: string): void {
    this.keks.set(kekId, randomBytes(32));
  }

  async generateDataKey(kekId: string, context: EncryptionContext) {
    const plaintext = randomBytes(32);
    return { plaintext: Buffer.from(plaintext), wrapped: this.wrap(kekId, plaintext, context), kekId };
  }

  async unwrap(kekId: string, wrapped: Buffer, context: EncryptionContext): Promise<Buffer> {
    const kek = this.kek(kekId);
    const decipher = createDecipheriv("aes-256-gcm", kek, wrapped.subarray(0, 12));
    decipher.setAAD(aad(context));
    decipher.setAuthTag(wrapped.subarray(12, 28));
    return Buffer.concat([decipher.update(wrapped.subarray(28)), decipher.final()]);
  }

  async rewrap(kekId: string, wrapped: Buffer, context: EncryptionContext, newKekId: string) {
    const dek = await this.unwrap(kekId, wrapped, context);
    try {
      return this.wrap(newKekId, dek, context);
    } finally {
      dek.fill(0);
    }
  }

  private wrap(kekId: string, dek: Buffer, context: EncryptionContext): Buffer {
    const iv = randomBytes(12);
    const cipher = createCipheriv("aes-256-gcm", this.kek(kekId), iv);
    cipher.setAAD(aad(context));
    const body = Buffer.concat([cipher.update(dek), cipher.final()]);
    return Buffer.concat([iv, cipher.getAuthTag(), body]);
  }

  private kek(kekId: string): Buffer {
    const key = this.keks.get(kekId);
    if (!key) throw new Error(`unknown or deleted KEK ${kekId}`);
    return key;
  }
}

// Usage: per-tenant KEKs for clinical notes.
const kms = new InMemoryKms();
kms.createKey("tenant-42/v1");
const encryptor = new EnvelopeEncryptor(kms);

const context = { tenantId: "42", recordType: "clinical-note" };
const envelope = await encryptor.encrypt("tenant-42/v1", Buffer.from("Patient reports improvement."), context);
// Persist JSON.stringify(envelope) in the notes table or as object metadata.

const note = await encryptor.decrypt(envelope, context);
console.log(note.toString("utf8"));

kms.createKey("tenant-42/v2");
const rotated = await encryptor.rotate(envelope, context, "tenant-42/v2");
```

El contexto importa tanto como las claves. Si alguien copia el sobre del inquilino 42 en la fila del inquilino 7, descifrar con el contexto del inquilino 7 falla en el KMS (contexto equivocado para la clave envuelta) y otra vez en GCM (AAD equivocado), en lugar de devolver en silencio las notas de otra clínica. El IV aleatorio nuevo de 12 bytes para cada cifrado es seguro aquí porque cada DEK cifra exactamente un mensaje; si reutilizas una DEK para muchos mensajes, lleva la cuenta de cuántos para mantenerte muy por debajo de los límites del [modo Galois/Counter](https://en.wikipedia.org/wiki/Galois/Counter_Mode).

## Cuándo usarlo

- Cifrar datos de la aplicación en reposo (registros, archivos, copias de seguridad, cargas de mensajes) con claves protegidas por un KMS o HSM.
- Sistemas multiinquilino donde cada cliente necesita una clave separada, revocación independiente o claves gestionadas por el cliente.
- Objetos grandes que superan los límites de tamaño de las solicitudes al KMS, o rutas de alto volumen donde el cifrado remoto por elemento sería demasiado lento o caro.
- Cuando necesitas rotar claves sin volver a cifrar todos los datos guardados.
- Cuando necesitas borrado criptográfico: volver irrecuperables los datos en todas partes, incluso en las copias de seguridad, destruyendo una clave.

## Cuándo no usarlo

- Para guardar contraseñas de personas usuarias. Las contraseñas deben verificarse, nunca descifrarse; usa el [Hash de contraseñas con sal](../hash-de-contraseñas-con-sal/).
- Cuando la plataforma ya ofrece un cifrado transparente en reposo que cumple tus requisitos (cifrado gestionado de discos o bases de datos, que normalmente usa cifrado de sobre por dentro). No añadas una capa en la aplicación sin una amenaza que la justifique.
- Para secretos diminutos como una clave de API o una contraseña que tu servicio necesita leer. Guárdalos en la [Gestión de secretos](../gestión-de-secretos/) y deja que ella se encargue del cifrado.
- Cuando necesitas usar valores sensibles en sistemas posteriores sin exponerlos, como números de tarjeta en la analítica. La [Tokenización](../tokenización/) reemplaza el valor con un token sin significado en lugar de cifrarlo.
- Cuando no puedes operar la política de claves, la auditoría y las copias de seguridad de las claves del KMS. Una KEK borrada o inaccesible significa una pérdida permanente de datos.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Los datos en masa se cifran localmente a toda velocidad, sin importar el tamaño | Más piezas: jerarquía de claves, formato del sobre, integración con el KMS |
| Las claves raíz nunca salen del KMS o HSM | Cada descifrado necesita una llamada al KMS a menos que guardes las DEK en caché, lo que debilita el aislamiento |
| Política y auditoría centrales para cada uso de claves | La disponibilidad del KMS pasa a ser una dependencia para las lecturas |
| Rotación barata de la KEK volviendo a envolver claves pequeñas | Perder o borrar una KEK destruye los datos de forma irreversible |
| Las KEK por inquilino permiten revocación separada y borrado criptográfico | La base de datos no puede indexar, buscar ni ordenar los campos cifrados |

La tensión central está entre el aislamiento y el coste. El diseño más puro usa una DEK nueva por elemento y una llamada al KMS en cada descifrado, lo que da la auditoría más fina y el radio de impacto más pequeño con la latencia y el precio más altos. Guardar en caché por poco tiempo las DEK desenvueltas, o reutilizar una DEK para un lote de elementos, abarata las lecturas pero amplía lo que expone un compromiso de la memoria y hace menos preciso el log del KMS. Elige la vida de la caché y los límites de reutilización a propósito, escríbelos y hazlos configurables por clasificación de datos.

## Notas de implementación

- **Usa una biblioteca auditada cuando puedas.** El AWS Encryption SDK y Google Tink implementan correctamente el cifrado de sobre, el compromiso de claves y la caché de claves de datos. Escribe tu propio código solo para la delgada capa del adaptador.
- **Versiona el formato del sobre.** Incluye un campo de versión, el identificador de la KEK y los detalles del algoritmo, para poder cambiar de algoritmo después sin adivinar cómo se escribieron los registros antiguos.
- **Ata el contexto, y hazlo canónico.** Usa identificadores estables y no secretos (inquilino, tabla, tipo de registro, ID del registro) y serialízalos de forma determinista, como hace la función auxiliar `aad`.
- **Nunca guardes DEK en texto plano.** Ni en logs, ni en cachés en disco, ni en mensajes de error. Pon en cero los buffers después de usarlos, aceptando que los runtimes con recolección de basura hacen de esto un mejor esfuerzo.
- **Protégete contra el borrado de KEK.** Activa ventanas de borrado o borrado suave en el KMS, restringe quién puede programar el borrado de claves y alerta cuando ocurra.
- **Rota las KEK con un calendario.** La mayoría de los productos de KMS pueden rotar automáticamente añadiendo una nueva versión de la clave mientras conservan las antiguas para descifrar. Vuelve a envolver las DEK antiguas en segundo plano si la política lo exige.
- **Restringe los permisos del KMS.** Dale a cada servicio derechos de descifrado solo sobre las KEK y los contextos que necesita, según el [Principio de mínimo privilegio](../principio-de-mínimo-privilegio/), y envía los logs del KMS a tu [Pista de auditoría](../pista-de-auditoría/).
- **Prueba la manipulación.** Las pruebas unitarias deben mostrar que un byte cambiado en el texto cifrado, la etiqueta, la clave envuelta o el contexto hace fallar el descifrado.

## Usos conocidos

- AWS KMS expone `GenerateDataKey` y `Decrypt` para el cifrado de sobre, y servicios como Amazon S3 y Amazon EBS lo usan para el cifrado del lado del servidor.
- Google Cloud KMS documenta el cifrado de sobre como su enfoque recomendado, y los servicios de Google Cloud lo usan para las claves de cifrado gestionadas por el cliente.
- El cifrado del lado del cliente de Azure Storage envuelve una clave de cifrado de contenido por blob con una clave de cifrado de claves de Azure Key Vault.
- El motor de secretos transit de HashiCorp Vault puede generar claves de datos para el cifrado de sobre.
- Kubernetes puede cifrar los Secrets en reposo en etcd usando un plugin de proveedor KMS que sigue el mismo modelo de DEK y KEK.

## Patrones relacionados

- [Gestión de secretos](../gestión-de-secretos/): guarda secretos pequeños y a menudo los protege por dentro con cifrado de sobre.
- [Tokenización](../tokenización/): reemplaza los valores sensibles con sustitutos en lugar de cifrarlos en su lugar.
- [Hash de contraseñas con sal](../hash-de-contraseñas-con-sal/): la alternativa unidireccional para los valores que solo necesitas verificar.
- [Defensa en profundidad](../defensa-en-profundidad/): el cifrado de sobre a nivel de aplicación añade una capa debajo del cifrado de discos y bases de datos.
- [Principio de mínimo privilegio](../principio-de-mínimo-privilegio/): acota qué servicios pueden desenvolver las claves de qué inquilinos.
- [Pista de auditoría](../pista-de-auditoría/): los logs del KMS muestran cada desenvoltura, quién la hizo y para qué contexto.
- [TLS mutuo](../tls-mutuo/): protege en tránsito los datos que el cifrado de sobre protege en reposo.

## Referencias y lecturas adicionales

- Amazon Web Services, «AWS KMS cryptography essentials» (cifrado de sobre), AWS Key Management Service Developer Guide. <https://docs.aws.amazon.com/kms/latest/developerguide/kms-cryptography.html>
- Amazon Web Services, «Encryption context», AWS Key Management Service Developer Guide. <https://docs.aws.amazon.com/kms/latest/developerguide/encrypt_context.html>
- Google Cloud, «Envelope encryption», documentación de Cloud KMS. <https://cloud.google.com/kms/docs/envelope-encryption>
- Microsoft, «Client-side encryption for blobs», Microsoft Learn. <https://learn.microsoft.com/en-us/azure/storage/common/storage-client-side-encryption>
- Elaine Barker, *Recommendation for Key Management: Part 1, General*, NIST SP 800-57 Part 1 Revision 5, 2020. <https://doi.org/10.6028/NIST.SP.800-57pt1r5>
- Morris Dworkin, *Recommendation for Block Cipher Modes of Operation: Galois/Counter Mode (GCM) and GMAC*, NIST SP 800-38D, 2007. <https://doi.org/10.6028/NIST.SP.800-38D>
- J. Schaad y R. Housley, «Advanced Encryption Standard (AES) Key Wrap Algorithm», RFC 3394, IETF, 2002. <https://www.rfc-editor.org/rfc/rfc3394>
- OWASP Cheat Sheet Series, «Cryptographic Storage Cheat Sheet». <https://cheatsheetseries.owasp.org/cheatsheets/Cryptographic_Storage_Cheat_Sheet.html>
- Amazon Web Services, «What is the AWS Encryption SDK?». <https://docs.aws.amazon.com/encryption-sdk/latest/developer-guide/introduction.html>
- Google, documentación de la biblioteca criptográfica Tink. <https://developers.google.com/tink>
