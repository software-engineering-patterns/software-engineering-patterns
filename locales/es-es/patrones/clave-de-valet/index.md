---
title: Clave de valet
slug: clave-de-valet
category: cloud
kind: pattern
summary: Dale a un cliente un token o una URL firmada de vida corta y alcance estrecho para que pueda leer o escribir directamente un recurso específico en un servicio de almacenamiento, sin que tu aplicación retransmita los datos.
aliases:
  - URL prefirmada
  - URL firmada
  - Firma de acceso compartido
  - Valet Key
  - Presigned URL
  - Signed URL
  - Shared Access Signature
tags:
  - cloud
  - security
  - storage
  - performance
  - authorization
related:
  - alojamiento-de-contenido-estático
  - token-de-acceso
  - guardián
  - identidad-federada
  - gestión-de-secretos
  - solicitud-respuesta-asíncrona
  - descarga-en-la-pasarela
---
# Clave de valet

## Resumen

Una clave de valet es un token que permite que un cliente acceda a un recurso específico, con permisos específicos, durante poco tiempo, directamente en el servicio de almacenamiento o de mensajería que lo guarda. Tu aplicación revisa quién es la persona usuaria y qué puede hacer, luego firma una clave y se hace a un lado; los bytes pesados fluyen entre el cliente y el servicio de almacenamiento. El nombre viene de la clave del coche que le das al valet del aparcamiento: arranca el coche pero no abre la maletero.

## También conocido como

URL prefirmada (presigned URL, en Amazon S3), URL firmada (signed URL, en Google Cloud Storage y la mayoría de las CDN), firma de acceso compartido o SAS (shared access signature, en Azure Storage). La idea general es una [capacidad](https://en.wikipedia.org/wiki/Capability-based_security): poseer el token es el permiso.

## Intención

Descargar la transferencia de datos de la aplicación a un servicio construido para ello, mientras las decisiones de autorización se quedan en la aplicación y se limita lo que puede hacer un token filtrado o mal usado.

## Problema

Una app de procesamiento de reclamaciones permite que los clientes de una aseguradora suban fotos y vídeos de los daños de su vehículo. Los archivos van de fotos de 3 MB a vídeos de teléfono de 400 MB. La primera versión transmite las subidas a través de la API: el navegador envía un formulario multipart, un servicio Node.js lo guarda en búfer, lo valida y lo escribe en el almacenamiento de objetos.

Funciona en las pruebas. En producción, una granizada cae sobre una ciudad y miles de clientes suben archivos a la vez. Cada subida ocupa la memoria y la red de una instancia de la API durante minutos en conexiones móviles lentas. Los tiempos de espera de las solicitudes en el balanceador de carga cortan los vídeos largos a los 60 segundos. La API escala automáticamente según el CPU, que se mantiene bajo porque las instancias pasan la mayor parte del tiempo esperando en los sockets, así que nunca llegan instancias nuevas. Mientras tanto, las solicitudes ordinarias (revisar el estatus de una reclamación, chatear con un ajustador) hacen fila detrás de las subidas. Estás pagando precios de cómputo por ser un proxy lento y frágil.

La alternativa obvia, darle al navegador la clave de acceso de la cuenta de almacenamiento, está fuera de discusión: esa clave puede leer y borrar los archivos de cada cliente.

## Contexto y fuerzas

- **El ancho de banda le pertenece al almacenamiento.** Los almacenes de objetos están diseñados para transferencias masivas en paralelo a bajo costo; las instancias de aplicación no.
- **La autorización le pertenece a la aplicación.** Solo tu código sabe que el cliente 4411 puede agregar archivos a la reclamación C-982 pero no a la reclamación de nadie más.
- **Las credenciales deben seguir siendo secretas.** Las claves de las cuentas y las credenciales de servicio no pueden salir del servidor.
- **Mínimo privilegio.** Un token debería permitir una operación sobre un recurso, durante el menor tiempo práctico.
- **La revocación es difícil.** Los tokens firmados autocontenidos son válidos hasta que expiran a menos que se cambie la clave de firma o una política guardada.
- **La validación todavía importa.** La aplicación ya no ve los bytes en tránsito, así que debe revisarlos después de los hechos.

## Solución

El cliente le pide a la aplicación permiso para realizar una operación sobre un recurso. La aplicación autentica a la persona usuaria, autoriza la solicitud contra sus propias reglas y luego le pide al servicio de almacenamiento (o usa sus credenciales de forma local) que produzca un token que codifique el recurso, las operaciones permitidas, la expiración y restricciones opcionales como el tipo de contenido, el tamaño máximo o el rango de IP del cliente. El token está firmado, normalmente con un [HMAC](https://en.wikipedia.org/wiki/HMAC), para que el servicio de almacenamiento pueda verificarlo sin volver a llamar a la aplicación. El cliente usa el token directamente contra el almacenamiento. Por último, la aplicación se entera de la operación completada, ya sea porque el cliente la confirma o mediante un evento del almacenamiento, y valida el resultado.

Participantes:

- **Cliente**: pide una clave, luego transfiere los datos directamente con el servicio de almacenamiento.
- **Aplicación (emisora de claves)**: autentica, autoriza, elige el alcance y firma la clave. Guarda las credenciales reales.
- **Servicio de almacenamiento**: verifica la firma, impone el alcance y la expiración, y realiza la operación.
- **Manejador de terminación**: verifica y registra lo que el cliente hizo en realidad.

## Estructura

```mermaid
sequenceDiagram
    participant C as Client
    participant A as Application
    participant S as Storage service
    C->>A: Request upload slot for claim C-982 (authenticated)
    A->>A: Authorize user against claim
    A->>A: Sign key: PUT one object, image/jpeg, 10 minutes
    A-->>C: Signed URL and object key
    C->>S: PUT file using signed URL
    S->>S: Verify signature, scope, expiry
    S-->>C: 200 OK
    S-)A: Object-created event
    A->>A: Validate file, attach to claim
```

La aplicación aparece dos veces y el archivo pasa por ella cero veces. La primera llamada es barata (unos cientos de bytes de JSON); la transferencia costosa es entre el cliente y el almacenamiento, que maneja los reintentos, las subidas reanudables y el paralelismo mucho mejor que un proxy. El evento final cierra el ciclo para que la aplicación pueda escanear, validar y registrar el archivo.

## Ejemplo

Este servicio en TypeScript emite claves de subida y de descarga para los adjuntos de las reclamaciones. La firma usa el AWS SDK for JavaScript, pero la forma es la misma con las SAS de Azure o las URLs firmadas de Google Cloud. La autorización se queda en la aplicación; la URL firmada solo codifica el resultado.

```typescript
import { S3Client, PutObjectCommand, GetObjectCommand, HeadObjectCommand } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { randomUUID } from "node:crypto";

const ALLOWED_TYPES = new Set(["image/jpeg", "image/png", "image/heic", "video/mp4", "video/quicktime"]);
const UPLOAD_TTL_SECONDS = 10 * 60;
const DOWNLOAD_TTL_SECONDS = 5 * 60;
const MAX_BYTES = 500 * 1024 * 1024;

export class ForbiddenError extends Error {}
export class ValidationError extends Error {}

export interface ClaimsRepository {
  canAddEvidence(userId: string, claimId: string): Promise<boolean>;
  canViewEvidence(userId: string, claimId: string): Promise<boolean>;
  findAttachment(claimId: string, attachmentId: string): Promise<{ objectKey: string; fileName: string } | undefined>;
  recordAttachment(claimId: string, attachment: { id: string; objectKey: string; contentType: string; sizeBytes: number }): Promise<void>;
}

export interface UploadSlot {
  attachmentId: string;
  uploadUrl: string;
  requiredHeaders: Record<string, string>;
  expiresAt: string;
}

export class EvidenceKeyIssuer {
  constructor(
    private readonly s3: S3Client,
    private readonly bucket: string,
    private readonly claims: ClaimsRepository,
    private readonly now: () => Date = () => new Date(),
  ) {}

  async issueUploadKey(userId: string, claimId: string, contentType: string): Promise<UploadSlot> {
    if (!(await this.claims.canAddEvidence(userId, claimId))) throw new ForbiddenError("Not your claim");
    if (!ALLOWED_TYPES.has(contentType)) throw new ValidationError(`Unsupported type ${contentType}`);

    // The server chooses the key; the client never names its own object.
    const attachmentId = randomUUID();
    const objectKey = `incoming/claims/${claimId}/${attachmentId}`;
    const command = new PutObjectCommand({ Bucket: this.bucket, Key: objectKey, ContentType: contentType });
    const uploadUrl = await getSignedUrl(this.s3, command, { expiresIn: UPLOAD_TTL_SECONDS });

    return {
      attachmentId,
      uploadUrl,
      requiredHeaders: { "Content-Type": contentType },
      expiresAt: new Date(this.now().getTime() + UPLOAD_TTL_SECONDS * 1000).toISOString(),
    };
  }

  async issueDownloadKey(userId: string, claimId: string, attachmentId: string): Promise<string> {
    if (!(await this.claims.canViewEvidence(userId, claimId))) throw new ForbiddenError("Not your claim");
    const attachment = await this.claims.findAttachment(claimId, attachmentId);
    if (!attachment) throw new ValidationError("No such attachment");

    const command = new GetObjectCommand({
      Bucket: this.bucket,
      Key: attachment.objectKey,
      ResponseContentDisposition: `attachment; filename="${attachment.fileName.replace(/"/g, "")}"`,
    });
    return getSignedUrl(this.s3, command, { expiresIn: DOWNLOAD_TTL_SECONDS });
  }

  // Called from a storage event or from the client's "upload finished" call. Never trust the client's word alone.
  async confirmUpload(claimId: string, attachmentId: string): Promise<void> {
    const objectKey = `incoming/claims/${claimId}/${attachmentId}`;
    const head = await this.s3.send(new HeadObjectCommand({ Bucket: this.bucket, Key: objectKey }));
    const size = head.ContentLength ?? 0;
    const type = head.ContentType ?? "";

    if (size === 0 || size > MAX_BYTES) throw new ValidationError(`Rejected size ${size}`);
    if (!ALLOWED_TYPES.has(type)) throw new ValidationError(`Rejected type ${type}`);

    await this.claims.recordAttachment(claimId, { id: attachmentId, objectKey, contentType: type, sizeBytes: size });
  }
}
```

El navegador pide un espacio, sube directamente y luego le dice a la API que terminó. La API nunca toca los bytes del archivo.

```typescript
export async function uploadEvidence(apiBase: string, claimId: string, file: File, authToken: string): Promise<string> {
  const slotResponse = await fetch(`${apiBase}/claims/${claimId}/evidence/upload-slots`, {
    method: "POST",
    headers: { Authorization: `Bearer ${authToken}`, "Content-Type": "application/json" },
    body: JSON.stringify({ contentType: file.type }),
  });
  if (!slotResponse.ok) throw new Error(`Could not get upload slot: HTTP ${slotResponse.status}`);
  const slot = (await slotResponse.json()) as { attachmentId: string; uploadUrl: string; requiredHeaders: Record<string, string> };

  const put = await fetch(slot.uploadUrl, { method: "PUT", headers: slot.requiredHeaders, body: file });
  if (!put.ok) throw new Error(`Upload rejected by storage: HTTP ${put.status}`);

  const confirm = await fetch(`${apiBase}/claims/${claimId}/evidence/${slot.attachmentId}/complete`, {
    method: "POST",
    headers: { Authorization: `Bearer ${authToken}` },
  });
  if (!confirm.ok) throw new Error(`Upload not accepted: HTTP ${confirm.status}`);
  return slot.attachmentId;
}
```

Un `PUT` prefirmado no puede imponer por sí mismo un tamaño máximo, así que el ejemplo revisa el tamaño después de los hechos; donde el servicio lo admite, una política de `POST` prefirmado con una condición `content-length-range` rechaza las subidas demasiado grandes en la puerta. En cuanto a la infraestructura, el bucket bloquea todo el acceso público, tiene una regla de CORS que permite `PUT` desde tu origen web y envía los eventos de objeto creado a una cola que dispara `confirmUpload` y un escaneo de malware antes de que el archivo salga de `incoming/`.

## Cuándo usarlo

- Los clientes suben o descargan archivos grandes (medios, respaldos, exportaciones, conjuntos de datos) y hacerlos pasar por un proxy ocuparía la capacidad de la aplicación.
- Necesitas compartir un archivo privado con alguien de forma temporal, como un enlace de descarga en un correo que expira en un día.
- Un tercero (un socio, un servicio de procesamiento) necesita acceso breve a un objeto o una cola sin recibir las credenciales de la cuenta.
- Los clientes móviles en redes poco confiables se benefician del soporte de subidas reanudables o multipart del servicio de almacenamiento.
- Los archivos privados están junto a recursos públicos en el [Alojamiento de contenido estático](../alojamiento-de-contenido-estático/) y no deben volverse públicos.

## Cuándo no usarlo

- Cada lectura necesita revisiones finas por solicitud (filtrado a nivel de fila, marcas de agua, redacción) que el servicio de almacenamiento no puede evaluar; mantén la aplicación o un [Guardián](../guardián/) en el camino de los datos.
- Debes poder revocar el acceso al instante para personas usuarias individuales; las URLs firmadas autocontenidas siguen siendo válidas hasta su expiración.
- Los archivos son pocos y pequeños, así que hacerlos pasar por un proxy no cuesta casi nada y mantiene un solo camino de código más simple.
- Los datos deben inspeccionarse o transformarse en vuelo (cifrado con claves que el cliente no debe ver, conversión de formato) antes de caer en cualquier lado.
- Necesitas registros de auditoría de cada lectura individual con la identidad de la persona usuaria, y el servicio de almacenamiento solo registra el token, no a la persona detrás de él.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| La aplicación ya no retransmite bytes, así que la capacidad y el costo bajan mucho | Cualquiera que tenga la URL puede usarla hasta que expire |
| Usa la escala, el paralelismo y las transferencias reanudables del servicio de almacenamiento | La revocación es gruesa: rota la clave de firma o una política de acceso guardada |
| Las credenciales de la cuenta nunca salen del servidor | La validación se mueve a después de los hechos, así que necesitas un paso de cuarentena |
| El alcance y la vida limitan el daño de un token filtrado | Un flujo de cliente de dos pasos y una configuración de CORS que hay que hacer bien |
| Funciona para compartir con terceros sin crear cuentas | Las URLs firmadas se filtran por los registros, el historial del navegador y los encabezados `Referer` |

La tensión central está entre la comodidad y el control. Una clave amplia y de vida larga es fácil para los clientes y fácil de abusar; una clave válida durante un minuto sobre un objeto es segura pero obliga a los clientes a volver seguido y falla en las subidas lentas. Elige el alcance más estrecho que corresponda a una acción de la persona usuaria, y una vida que cubra una transferencia realista en una mala red más un margen. Luego diseña para que el token se filtre de todos modos: nombres de objetos elegidos por el servidor, un área de cuarentena y validación al terminar significan que una URL de subida robada le permite a un atacante poner un archivo en un lugar en cuarentena durante unos minutos, lo cual es una molestia y no una brecha.

## Notas de implementación

- **Deja que el servidor elija el nombre del objeto.** Nunca firmes una ruta enviada por el cliente; así es como las personas usuarias sobrescriben los archivos de otras.
- **Restringe todo lo que permite el servicio.** Operación, un solo objeto, tipo de contenido, expiración y, donde se admita, rango de tamaño, rango de IP y solo HTTPS.
- **Pon en cuarentena las subidas.** Escribe en un prefijo `incoming/`, luego escanea, valida y mueve. Los servicios de procesamiento deberían leer solo del área validada.
- **Mantén las URLs fuera de los registros.** Las URLs firmadas llevan su firma en la query string. Redáctalas en los registros de la aplicación y fija `Referrer-Policy` en las páginas que enlazan a ellas.
- **Planea para la revocación.** Azure admite políticas de acceso guardadas que puedes cambiar para invalidar los tokens SAS; las URLs prefirmadas de S3 dejan de funcionar cuando las credenciales de firma expiran o se revocan, así que firmar con credenciales de rol de vida corta acota su vida. Conoce el mecanismo de tu servicio antes de un incidente.
- **Vidas cortas, relojes sincronizados.** La expiración la revisa el reloj del servicio de almacenamiento; permite un poco de desfase pero no mucho.
- **No solo almacenamiento.** La misma idea aplica a las colas y los event hubs, donde un token acotado permite que un dispositivo envíe solo a una cola.
- **Prueba con URLs expiradas y alteradas.** Verifica que cambiar la clave, el método o el tipo de contenido haga que el almacenamiento rechace la solicitud.

## Usos conocidos

- Las URLs prefirmadas y las políticas de `POST` prefirmado de Amazon S3.
- Las firmas de acceso compartido de Azure Storage (SAS de servicio, de cuenta y de delegación de usuario).
- Las URLs firmadas y los documentos de política firmados de Google Cloud Storage.
- Las URLs firmadas y las cookies firmadas de las CDN (por ejemplo, en Amazon CloudFront) para vídeo pagado o privado.
- Los widgets de subida y los productos para compartir archivos que entregan enlaces de descarga que expiran.

## Patrones relacionados

- [Alojamiento de contenido estático](../alojamiento-de-contenido-estático/): sirve archivos públicos desde el almacenamiento; la clave de valet maneja los privados en el mismo lugar.
- [Token de acceso](../token-de-acceso/): prueba ante tus servicios quién es quien llama; una clave de valet prueba qué acción está permitida, independientemente de la identidad.
- [Guardián](../guardián/): la decisión opuesta, mantener un broker en el camino de los datos para inspeccionar cada solicitud.
- [Identidad federada](../identidad-federada/): autentica a la persona usuaria antes de que la aplicación decida si emitir una clave.
- [Gestión de secretos](../gestión-de-secretos/): guarda y rota las claves de cuenta que firman las claves de valet.
- [Solicitud-respuesta asíncrona](../solicitud-respuesta-asíncrona/): un compañero natural cuando la subida dispara un procesamiento largo que el cliente sondea.
- [Descarga en la pasarela](../descarga-en-la-pasarela/): mueve el trabajo transversal a la infraestructura; la clave de valet mueve la transferencia de datos en sí.

## Referencias y lecturas adicionales

- Microsoft, «Valet Key pattern», Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/patterns/valet-key>
- Microsoft, «Grant limited access to data with shared access signatures (SAS)», documentación de Azure. <https://learn.microsoft.com/en-us/azure/storage/common/storage-sas-overview>
- Amazon Web Services, «Sharing objects with presigned URLs», Amazon S3 User Guide. <https://docs.aws.amazon.com/AmazonS3/latest/userguide/ShareObjectPreSignedURL.html>
- Amazon Web Services, «Uploading objects with presigned URLs», Amazon S3 User Guide. <https://docs.aws.amazon.com/AmazonS3/latest/userguide/PresignedUrlUploadObject.html>
- Google Cloud, «Signed URLs», documentación de Cloud Storage. <https://cloud.google.com/storage/docs/access-control/signed-urls>
- Alex Homer, John Sharp, Larry Brader, Masashi Narumoto y Trent Swanson, *Cloud Design Patterns: Prescriptive Architecture Guidance for Cloud Applications*, Microsoft patterns & practices, 2014.
- Wikipedia, «Capability-based security». <https://en.wikipedia.org/wiki/Capability-based_security>
