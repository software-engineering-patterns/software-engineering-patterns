---
title: Arquitectura sin servidor
slug: arquitectura-sin-servidor
category: architecture
kind: pattern
summary: Construye aplicaciones a partir de funciones de vida corta disparadas por eventos y de servicios totalmente gestionados, para que el proveedor de la nube opere, escale y cobre la infraestructura según el uso.
aliases:
  - Serverless
  - Función como servicio
  - Serverless Architecture
  - Function as a Service
  - FaaS
tags:
  - architecture-style
  - cloud
  - event-driven
  - managed-services
  - autoscaling
related:
  - arquitectura-dirigida-por-eventos
  - arquitectura-de-microservicios
  - función-de-servicio-sin-estado
  - nivelación-de-carga-basada-en-colas
  - receptor-idempotente
  - dependencia-del-proveedor
  - escalado-automático
  - solicitud-respuesta-asíncrona
---
# Arquitectura sin servidor

## Resumen

Una arquitectura sin servidor construye una aplicación a partir de funciones que se ejecutan solo cuando un evento las dispara, combinadas con servicios totalmente gestionados para el almacenamiento, la mensajería, la autenticación y las APIs. Tú escribes la lógica de negocio; el proveedor aprovisiona, escala (incluso hasta cero), parchea y cobra según el uso real. Los servidores siguen existiendo, pero ya no te toca dimensionarlos ni operarlos, y eso cambia tanto tus costes como tus restricciones de diseño.

## También conocido como

Serverless, función como servicio (FaaS, por sus siglas en inglés). El artículo de Mike Roberts en martinfowler.com distingue dos significados que se solapan: la [función como servicio](https://en.wikipedia.org/wiki/Function_as_a_service), donde tu código se ejecuta en contenedores de vida corta disparados por eventos, y el «backend como servicio» (BaaS), donde reemplazas componentes del lado del servidor con servicios gestionados de terceros, como bases de datos y autenticación alojadas. La mayoría de los sistemas sin servidor combinan ambos.

## Intención

Quitar del trabajo del equipo de la aplicación la gestión de servidores y la planificación de capacidad, pagar solo por el cómputo que realmente se usa y escalar automáticamente con la demanda, expresando la aplicación como reacciones sin estado a eventos más servicios gestionados.

## Problema

Un equipo pequeño opera una funcionalidad de procesamiento de documentos para un producto de contabilidad. Los clientes suben recibos; el sistema extrae los importes con un servicio de reconocimiento óptico de caracteres (OCR), los clasifica y guarda los resultados. El uso es irregular: tranquilo por la noche y los fines de semana, y luego miles de cargas en los últimos tres días de cada mes, cuando los clientes corren a cerrar sus libros.

Hoy la funcionalidad se ejecuta en una flota de máquinas virtuales dimensionada para el pico de fin de mes. Durante 27 días al mes están casi ociosas, y aun así alguien parchea sus sistemas operativos, rota sus certificados y recibe alertas cuando se llena un disco. A fin de mes, a veces la flota sigue siendo demasiado pequeña, y el equipo corre a agregar capacidad a mano. El equipo tiene cuatro ingenieros. Prefieren dedicar su tiempo a la precisión de la clasificación que a la planificación de capacidad y la higiene de los servidores.

## Contexto y fuerzas

- **Carga irregular o impredecible.** Aprovisionar para el pico desperdicia dinero; aprovisionar para la media descarta solicitudes.
- **Equipos pequeños.** El trabajo de operaciones compite directamente con el trabajo de producto.
- **Trabajo con forma de evento.** Buena parte del trabajo lo dispara de forma natural algo: una carga, un mensaje, una solicitud HTTP, un horario.
- **Modelo de costes.** El pago por uso es barato con volumen bajo o en ráfagas, y puede volverse caro con volumen alto y constante.
- **Restricciones de la plataforma.** Las funciones tienen límites de tiempo de ejecución, topes de memoria, disco local limitado y ningún estado garantizado entre invocaciones.
- **Latencia.** Una función que no se ha ejecutado recientemente puede necesitar un [arranque en frío](https://en.wikipedia.org/wiki/Cold_start_(computing)), lo que agrega latencia a la primera solicitud.
- **Dependencia del proveedor.** Los disparadores, los permisos y los servicios gestionados son específicos de cada proveedor.

## Solución

Descompón la aplicación en funciones, cada una un manejador pequeño y sin estado para un tipo de evento, y delega todo lo demás a servicios gestionados: almacenamiento de objetos, colas y enrutadores de eventos gestionados, bases de datos gestionadas, pasarelas de API y proveedores de identidad. La plataforma crea instancias de funciones bajo demanda, ejecuta tantas en paralelo como requiera la carga (hasta los límites configurados) y las quita cuando están ociosas.

Los participantes son:

- **Fuentes de eventos**: solicitudes HTTP a través de una pasarela de API gestionada, notificaciones del almacenamiento de objetos, mensajes de colas, flujos de cambios de bases de datos y horarios.
- **Funciones**: manejadores de vida corta y sin estado. Cada invocación recibe un evento, hace su trabajo y devuelve. Cualquier estado que deba sobrevivir vive en otro sitio.
- **Servicios gestionados (BaaS)**: bases de datos, almacenamiento de objetos, colas, autenticación y búsqueda, consumidos como servicios y no como servidores.
- **Plataforma**: el runtime de FaaS que gestiona el escalado, la concurrencia, los reintentos para los disparadores asíncronos, los logs y la facturación.
- **Configuración y permisos**: ajustes de entorno por función y políticas de acceso de alcance estrecho, normalmente definidos con [Infraestructura como código](../infraestructura-como-código/).

Sin servidor es más un modelo de despliegue y operación que una estrategia de descomposición, así que se combina con otros estilos en lugar de reemplazarlos. Es de forma natural una [Arquitectura dirigida por eventos](../arquitectura-dirigida-por-eventos/), porque las funciones solo se ejecutan en respuesta a eventos. Se solapa con la [Arquitectura de microservicios](../arquitectura-de-microservicios/): un microservicio se puede implementar como un puñado de funciones, pero una función normalmente no es un servicio por sí sola, y dividir cada operación en su propia función invita a los [Nanoservicios](../nanoservicios/). Una [Función de servicio sin estado](../función-de-servicio-sin-estado/) es un patrón más acotado para servir predicciones de modelos, que a menudo se despliega en plataformas sin servidor.

## Estructura

```mermaid
flowchart LR
    Client[Customer app] -- POST /receipts --> GW[Managed API gateway]
    GW --> F1[Function: create upload]
    F1 -- presigned URL --> Client
    Client -- upload file --> S3[(Object storage)]
    S3 -- object created --> Q[[Managed queue]]
    Q --> F2[Function: process receipt]
    F2 --> OCR[Managed OCR service]
    F2 --> DB[(Managed key-value database)]
    Q -. after max retries .-> DLQ[[Dead-letter queue]]
```

El cliente le pide a la primera función una URL de carga, y luego sube directamente al almacenamiento de objetos, así que los archivos grandes nunca pasan por una función. El almacenamiento emite un evento de «objeto creado» a una cola. La plataforma escala la función de procesamiento según la profundidad de la cola, y cada invocación procesa un lote pequeño. Los resultados llegan a una base de datos gestionada. Los mensajes que siguen fallando pasan a un [Canal de mensajes muertos](../canal-de-mensajes-muertos/) para inspeccionarlos. Ningún componente del diagrama es un servidor que opere el equipo.

## Ejemplo

Los manejadores de abajo son TypeScript con la forma de manejadores de AWS Lambda, con los tipos de eventos reducidos a lo que usa el ejemplo. La misma estructura se aplica en Azure Functions o en Google Cloud Run functions con formas de eventos distintas.

```typescript
// types.ts: minimal versions of the provider's event types
export interface HttpEvent {
  body?: string;
  requestContext: { authorizer?: { jwt?: { claims: Record<string, string> } } };
}
export interface HttpResult { statusCode: number; headers?: Record<string, string>; body: string }

export interface QueueRecord { messageId: string; body: string; attributes: { ApproximateReceiveCount: string } }
export interface QueueEvent { Records: QueueRecord[] }
// Reporting partial failures lets the platform retry only the failed messages.
export interface QueueBatchResult { batchItemFailures: { itemIdentifier: string }[] }
```

La primera función crea una URL de carga de vida corta. Los clientes se crean en el ámbito del módulo, fuera del manejador, para que las invocaciones en caliente reutilicen las conexiones.

```typescript
// create-upload.ts
import { randomUUID } from "node:crypto";
import type { HttpEvent, HttpResult } from "./types.js";
import { createStorageClient } from "./clients.js";

const BUCKET = requiredEnv("RECEIPTS_BUCKET");
const storage = createStorageClient(); // initialized once per function instance

export async function handler(event: HttpEvent): Promise<HttpResult> {
  const customerId = event.requestContext.authorizer?.jwt?.claims["sub"];
  if (!customerId) return { statusCode: 401, body: "" };

  const { contentType } = JSON.parse(event.body ?? "{}") as { contentType?: string };
  if (contentType !== "image/jpeg" && contentType !== "application/pdf") {
    return { statusCode: 400, body: JSON.stringify({ error: "Only JPEG and PDF receipts are accepted" }) };
  }

  const receiptId = randomUUID();
  const key = `incoming/${customerId}/${receiptId}`;
  const uploadUrl = await storage.presignPut(BUCKET, key, { contentType, expiresInSeconds: 300 });

  return {
    statusCode: 201,
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ receiptId, uploadUrl }),
  };
}

function requiredEnv(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`Missing environment variable ${name}`);
  return value;
}
```

La segunda función procesa las notificaciones de almacenamiento encoladas. Las colas entregan al menos una vez, así que reclama cada recibo con una escritura condicional antes de hacer el trabajo caro, lo que la convierte en un [Receptor idempotente](../receptor-idempotente/).

```typescript
// process-receipt.ts
import type { QueueEvent, QueueBatchResult } from "./types.js";
import { createStorageClient, createOcrClient, createTable } from "./clients.js";

const storage = createStorageClient();
const ocr = createOcrClient();
const receipts = createTable<{
  pk: string;
  status: "processing" | "done";
  totalCents?: number;
  merchant?: string;
  category?: string;
}>(process.env.RECEIPTS_TABLE ?? "receipts");

interface StorageNotification { bucket: string; key: string }

export async function handler(event: QueueEvent): Promise<QueueBatchResult> {
  const failures: { itemIdentifier: string }[] = [];

  await Promise.all(
    event.Records.map(async (record) => {
      try {
        const { bucket, key } = JSON.parse(record.body) as StorageNotification;
        const [, customerId, receiptId] = key.split("/");
        const pk = `${customerId}#${receiptId}`;

        // Conditional put: only one invocation may claim this receipt.
        const claimed = await receipts.putIfAbsent({ pk, status: "processing" });
        if (!claimed) return; // duplicate delivery or already processed

        const file = await storage.getBytes(bucket, key);
        const { merchant, totalCents } = await ocr.extractReceipt(file);
        await receipts.update(pk, { status: "done", merchant, totalCents, category: categorize(merchant) });
      } catch (error) {
        console.error(JSON.stringify({ messageId: record.messageId, error: String(error) }));
        failures.push({ itemIdentifier: record.messageId });
      }
    }),
  );

  return { batchItemFailures: failures };
}

function categorize(merchant: string): string {
  const m = merchant.toLowerCase();
  if (/(airline|air|rail|taxi|uber|lyft)/.test(m)) return "travel";
  if (/(cafe|coffee|restaurant|grill|pizza)/.test(m)) return "meals";
  return "uncategorized";
}
```

La infraestructura se describe en prosa porque vive fuera del código de la aplicación: una ruta de la pasarela de API con un autorizador JWT invoca `create-upload`; el bucket envía las notificaciones de «objeto creado» para el prefijo `incoming/` a una cola; la cola dispara `process-receipt` con un tamaño de lote de 10, notificando los fallos parciales de lote; después de cinco recepciones fallidas, los mensajes pasan a una cola de mensajes muertos con una alarma sobre su profundidad. Cada función tiene un rol que permite solo las llamadas al bucket, a la tabla y a los servicios que necesita ([Principio de mínimo privilegio](../principio-de-mínimo-privilegio/)). A fin de mes, la plataforma ejecuta cientos de instancias de `process-receipt` en paralelo; por la noche no se ejecuta ninguna y no cuesta nada. Una advertencia: una implementación real necesita gestionar una caída después del reclamo y antes de `done`, por ejemplo dejando que un reclamo `processing` expire para que un reintento pueda tomarlo.

## Cuándo usarlo

- La carga es irregular, estacional o impredecible, y buena parte del tiempo la demanda está cerca de cero.
- El trabajo tiene forma de evento: cargas de archivos, mensajes, webhooks, trabajos programados, pasos de pipelines de datos.
- Un equipo pequeño quiere publicar funcionalidades de producto en lugar de operar servidores.
- Las tareas individuales son cortas (de segundos a unos cuantos minutos) y se pueden hacer sin estado e idempotentes.
- Quieres pegamento entre servicios gestionados: reaccionar a eventos de almacenamiento, transformar datos o enviar notificaciones.
- Estás prototipando o lanzando un producto cuyo tráfico todavía no puedes predecir.

## Cuándo no usarlo

- La carga es alta y constante. El precio por invocación normalmente cuesta más que los contenedores o las máquinas virtuales reservados con una utilización sostenida.
- Los presupuestos de latencia son estrechos y los arranques en frío son inaceptables, a menos que pagues por capacidad aprovisionada de antemano.
- El trabajo es de larga duración, necesita mucho estado local o mantiene conexiones de larga vida (WebSockets sin una pasarela gestionada, streaming, cachés grandes en memoria).
- La portabilidad entre proveedores es un requisito estricto. Los disparadores, los permisos y los servicios gestionados te atan a una plataforma; ver [Dependencia del proveedor](../dependencia-del-proveedor/).
- La aplicación necesita un control fino sobre el entorno de ejecución, como kernels específicos, GPUs bajo demanda o redes personalizadas.
- Tu equipo no tiene las herramientas de observabilidad para depurar muchas invocaciones distribuidas de vida corta.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| No hay servidores que aprovisionar, parchear ni dimensionar | Los arranques en frío agregan latencia a las funciones que se usan poco |
| Escala automáticamente, incluso hasta cero | Los límites de tiempo de ejecución, memoria y tamaño de carga útil restringen el diseño |
| Pago por uso; muy barato con volumen bajo o en ráfagas | Caro con carga alta y sostenida en comparación con la capacidad reservada |
| Unidades desplegables pequeñas y enfocadas, con ciclos de publicación rápidos | Fuerte acoplamiento a los disparadores, servicios y permisos del proveedor |
| Alta disponibilidad integrada y reintentos para los disparadores asíncronos | Las pruebas locales y la depuración de punta a punta son más difíciles |
| Fomenta un diseño sin estado, dirigido por eventos e idempotente | Los picos de concurrencia pueden abrumar a las bases de datos y APIs posteriores |

La tensión central está entre el apalancamiento operativo y el control. Sin servidor le entrega al proveedor tu escalado, tus parches y tu disponibilidad, lo que es un ahorro enorme para un equipo pequeño o una carga de trabajo irregular. A cambio aceptas los límites, el modelo de precios y las abstracciones del proveedor, y pierdes los mandos que ajustarías cuando pasa algo inusual. El artículo de Roberts lo plantea como cambiar control por un coste operativo menor. Usa sin servidor donde domina el apalancamiento (trabajo irregular, con forma de evento o de pegamento), mantén la lógica de negocio central en módulos simples que no dependan de la firma del manejador, y prepárate para mover una carga caliente y constante a contenedores cuando la factura lo diga, como hizo públicamente el equipo de supervisión de Amazon Prime Vídeo en 2023.

## Notas de implementación

- **Mantén delgados los manejadores.** Analiza el evento, llama a funciones de dominio simples y mapea el resultado. Eso mantiene la lógica de negocio fácil de probar sin la plataforma y portable si cambias de plataforma.
- **Diseña para la entrega al menos una vez.** Los disparadores asíncronos reintentan. Haz idempotente cada manejador, y usa colas de mensajes muertos y alarmas para los mensajes venenosos.
- **Protege los sistemas posteriores.** Una función puede escalar a cientos de instancias concurrentes en segundos, lo que puede agotar las conexiones de una base de datos relacional. Limita la concurrencia, usa un proxy de conexiones o pon una cola enfrente ([Nivelación de carga basada en colas](../nivelación-de-carga-basada-en-colas/)).
- **Inicializa fuera del manejador.** Crea los clientes y carga la configuración en el ámbito del módulo para que las invocaciones en caliente los reutilicen, y mantén pequeños los paquetes de despliegue para acortar los arranques en frío.
- **Evita las cadenas de funciones.** Que una función invoque a otra de forma síncrona duplica el coste y la latencia. Usa colas, enrutadores de eventos o un servicio de flujos de trabajo gestionado para la orquestación, o el patrón [Solicitud-respuesta asíncrona](../solicitud-respuesta-asíncrona/) para el trabajo largo detrás de HTTP.
- **Observa todo.** Usa [Registro estructurado](../registro-estructurado/), identificadores de correlación y [Rastreo distribuido](../rastreo-distribuido/). Supervisa las limitaciones de tasa, los errores, la duración y la antigüedad de las colas, no solo las invocaciones.
- **Gestiona la configuración como código.** Define las funciones, los disparadores y los permisos con herramientas de infraestructura como código, y guarda los secretos en un almacén de secretos gestionado en lugar de en variables de entorno en texto plano ([Gestión de secretos](../gestión-de-secretos/)).

## Usos conocidos

- AWS Lambda (lanzado en 2014), Azure Functions, Google Cloud Run functions y Cloudflare Workers son plataformas de funciones muy usadas.
- Los servicios gestionados como Amazon DynamoDB, Amazon S3, Azure Cosmos DB serverless y Firebase son bloques de construcción comunes de «backend como servicio».
- Las plataformas de código abierto como Knative y OpenFaaS ofrecen escalado de estilo sin servidor sobre Kubernetes.
- La publicación de 2023 de Amazon Prime Vídeo sobre su servicio de supervisión de audio y vídeo describió cómo pasaron una carga de trabajo de componentes sin servidor a un solo proceso en contenedor para reducir el coste, un ejemplo muy conocido de los límites del estilo.

## Patrones relacionados

- [Arquitectura dirigida por eventos](../arquitectura-dirigida-por-eventos/): el estilo más amplio; las funciones sin servidor normalmente son consumidoras de eventos.
- [Arquitectura de microservicios](../arquitectura-de-microservicios/): los servicios se pueden construir con funciones; sin servidor cambia cómo se ejecutan, no dónde van las fronteras.
- [Función de servicio sin estado](../función-de-servicio-sin-estado/): un patrón más acotado para servir modelos de aprendizaje automático, que con frecuencia se despliega en plataformas sin servidor.
- [Nivelación de carga basada en colas](../nivelación-de-carga-basada-en-colas/): suaviza las ráfagas para que las funciones y sus dependencias posteriores no se vean abrumadas.
- [Receptor idempotente](../receptor-idempotente/): necesario porque los disparadores asíncronos entregan al menos una vez.
- [Escalado automático](../escalado-automático/): la capacidad general que las plataformas sin servidor ofrecen de forma automática.
- [Solicitud-respuesta asíncrona](../solicitud-respuesta-asíncrona/): expone el trabajo de larga duración detrás de una llamada HTTP corta.
- [Dependencia del proveedor](../dependencia-del-proveedor/): el riesgo de antipatrón de atar la lógica de negocio a los servicios de un solo proveedor.

## Referencias y lecturas adicionales

- Mike Roberts, «Serverless Architectures», martinfowler.com, 2018. <https://martinfowler.com/articles/serverless.html>
- Eric Jonas, Johann Schleier-Smith, Vikram Sreekanti y otros, «Cloud Programming Simplified: A Berkeley View on Serverless Computing», University of California, Berkeley, 2019. <https://arxiv.org/abs/1902.03383>
- Joseph M. Hellerstein, Jose Faleiro, Joseph E. Gonzalez y otros, «Serverless Computing: One Step Forward, Two Steps Back», CIDR 2019. <https://arxiv.org/abs/1812.03651>
- Microsoft, «Azure Functions overview», Microsoft Learn. <https://learn.microsoft.com/en-us/azure/azure-functions/functions-overview>
- Amazon Web Services, «What is AWS Lambda?», AWS Lambda Developer Guide. <https://docs.aws.amazon.com/lambda/latest/dg/welcome.html>
- Microsoft, «Event-driven architecture style», Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/guide/architecture-styles/event-driven>
- Marcin Kolny, «Scaling up the Prime Vídeo audio/vídeo monitoring service and reducing costs by 90 %», blog Prime Vídeo Tech, 2023.
- Wikipedia, «Serverless computing». <https://en.wikipedia.org/wiki/Serverless_computing>
