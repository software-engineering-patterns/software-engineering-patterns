---
title: Transferencia de archivos
slug: transferencia-de-archivos
category: enterprise-integration
kind: pattern
summary: Integra aplicaciones haciendo que una escriba archivos en un formato y una ubicación acordados que otra lee y procesa según su propio calendario.
aliases:
  - Integración basada en archivos
  - Intercambio de archivos por lotes
  - File Transfer
  - File-Based Integration
  - Batch File Exchange
tags:
  - integration-styles
  - batch
  - eip
  - data-exchange
related:
  - base-de-datos-compartida
  - invocación-de-procedimiento-remoto
  - mensajería
  - comprobante-de-reclamo
  - receptor-idempotente
  - modelo-de-datos-canónico
  - consumidor-por-sondeo
  - traductor-de-mensajes
---
# Transferencia de archivos

## Resumen

La transferencia de archivos conecta dos aplicaciones mediante archivos. El productor escribe sus datos en un archivo con un formato acordado por ambos lados, lo deja en una ubicación compartida y vuelve a su propio trabajo; el consumidor toma el archivo más tarde y lo importa. Es el más antiguo y universal de los cuatro estilos de integración de *Enterprise Integration Patterns*, y sigue siendo la respuesta correcta con más frecuencia de lo que sugiere su reputación.

## También conocido como

Integración basada en archivos, intercambio de archivos por lotes, un «file drop» o una «interfaz de archivo plano». En el trabajo entre empresas, la misma idea viaja con el nombre de [intercambio electrónico de datos](https://en.wikipedia.org/wiki/Electronic_data_interchange) (EDI) cuando el formato del archivo es un estándar como ANSI X12 o UN/EDIFACT.

## Intención

Permitir que aplicaciones construidas sobre plataformas distintas, en lenguajes distintos, por equipos o empresas distintos, compartan datos sin saber nada unas de otras excepto un formato de archivo, una ubicación y un calendario.

## Problema

Tu plataforma de comercio electrónico recibe pedidos todo el día. Un almacén externo, operado por otra empresa con un sistema que nunca verás, los envía. El software del almacén tiene una década, ejecuta una importación nocturna, y su proveedor ofrece exactamente una opción de integración: «pon un CSV en nuestra carpeta SFTP antes de las 2 a. m. y lo enviamos a la mañana siguiente».

Podrías insistir en una API. El proveedor no la construirá este año. Podrías pedir acceso a su base de datos. Se van a reír. Lo que ambos lados *sí* pueden hacer, con las herramientas que ya tienen, es leer y escribir archivos. Todos los sistemas operativos, todos los lenguajes y todas las aplicaciones empaquetadas saben hacerlo.

Aun así, la integración tiene que funcionar de forma fiable. El almacén nunca debe importar medio archivo porque tu exportación todavía lo estaba escribiendo. Nunca debe enviar el mismo pedido dos veces porque un archivo se tomó dos veces. Y cuando un pedido se pierde, alguien tiene que poder decir en qué archivo estaba, si ese archivo llegó y si estaba completo.

## Contexto y fuerzas

- **Heterogeneidad.** Las aplicaciones no comparten runtime, lenguaje ni proveedor. Los archivos son el mínimo común denominador.
- **Independencia.** Cada lado quiere cambiar sus detalles internos libremente. Un formato de archivo es un contrato estrecho y explícito que oculta todo lo demás.
- **Ritmos distintos.** El productor trabaja en tiempo real; el consumidor puede ejecutarse una vez por noche. Ninguno debería esperar al otro.
- **Fronteras organizacionales.** Entre empresas, un file drop por [SFTP](https://en.wikipedia.org/wiki/SSH_File_Transfer_Protocol) suele ser el único canal que los equipos de seguridad y legal aprueban rápido.
- **Volumen.** Mover un millón de filas es barato como un solo archivo comprimido y caro como un millón de llamadas de red.
- **Frescura.** Los datos que se mueven una vez al día tienen hasta un día de antigüedad cuando llegan. Algunos procesos de negocio lo toleran; muchos no.
- **Fragilidad operativa.** Los archivos pueden llegar parciales, duplicados, mal nombrados, tarde u omitirse en silencio. Nada de la fontanería te avisa; tú debes construir esas verificaciones.

## Solución

Acuerda un formato de archivo, una convención de nombres, una ubicación y un calendario. El productor exporta sus datos a un archivo y lo publica en la ubicación; el consumidor descubre los archivos nuevos, los valida, los importa y registra que lo hizo. Cada aplicación transforma entre su propio modelo interno y el formato de archivo compartido, así que ninguna necesita conocer los detalles internos de la otra.

Los participantes son:

- **Productor (exportador)**: extrae los datos de su propio almacén y los escribe en el formato acordado.
- **Formato de archivo**: el contrato. [Valores separados por comas](https://en.wikipedia.org/wiki/Comma-separated_values) (CSV), registros de ancho fijo, XML, JSON Lines, Parquet o un estándar de la industria. Su especificación es la API de la integración.
- **Ubicación compartida**: un directorio en una carpeta de red, un servidor SFTP o un bucket de almacenamiento de objetos.
- **Manifiesto o registro final**: metadatos que le dicen al consumidor que el archivo está completo e intacto: recuento de registros, [suma de verificación](https://en.wikipedia.org/wiki/Checksum), identificador del lote y hora de creación.
- **Consumidor (importador)**: descubre los archivos, los valida, los transforma a su propio modelo y lleva el control de cuáles ya procesó.

Las decisiones que hacen o deshacen una transferencia de archivos no tienen que ver con el formato. Tienen que ver con la *completitud* (¿cómo sabe el consumidor que el archivo está terminado?), la *identidad* (¿cómo sabe que ya vio este archivo?) y la *propiedad* (¿quién borra o archiva los archivos, y cuándo?).

## Estructura

```mermaid
sequenceDiagram
    participant P as Producer (order service)
    participant S as Shared location (SFTP or bucket)
    participant C as Consumer (warehouse import)
    P->>P: Export orders to temp file
    P->>S: Upload orders-2026-12-10.csv.part
    P->>S: Rename to orders-2026-12-10.csv
    P->>S: Write orders-2026-12-10.manifest.json
    Note over C: Nightly schedule fires
    C->>S: List *.manifest.json
    C->>S: Read data file, verify count and checksum
    C->>C: Import rows idempotently
    C->>S: Move files to archive/
```

El productor escribe con un nombre temporal y lo renombra solo cuando el archivo está completo, porque un renombrado dentro de un mismo sistema de archivos es [atómico](https://en.wikipedia.org/wiki/Atomicity_(database_systems)) mientras que una escritura larga no lo es. Escribe el manifiesto al final, así que la presencia del manifiesto significa «el archivo de datos está listo». El consumidor solo busca manifiestos, verifica el archivo de datos contra ellos, importa y archiva. Un archivo que no pasa la validación va a una carpeta de cuarentena para que una persona lo inspeccione en lugar de importarse o descartarse en silencio.

## Ejemplo

El exportador de abajo escribe los pedidos de un día como CSV y luego publica un manifiesto con el recuento de filas y una suma de verificación SHA-256. El importador procesa solo los archivos que tienen manifiesto, los verifica, se salta los lotes que ya importó y archiva lo que ya gestionó.

```typescript
import { createHash } from "node:crypto";
import { mkdir, readFile, readdir, rename, writeFile } from "node:fs/promises";
import path from "node:path";

interface OrderLine {
  orderId: string;
  sku: string;
  quantity: number;
  shipToPostalCode: string;
}

interface Manifest {
  batchId: string;
  dataFile: string;
  recordCount: number;
  sha256: string;
  createdAt: string;
  formatVersion: 2;
}

const HEADER = ["order_id", "sku", "quantity", "ship_to_postal_code"];

function csvField(value: string | number): string {
  const text = String(value);
  return /[",\r\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
}

function sha256(content: string): string {
  return createHash("sha256").update(content, "utf8").digest("hex");
}

export async function exportOrders(outboxDir: string, businessDate: string, lines: OrderLine[]): Promise<Manifest> {
  const batchId = `orders-${businessDate}`;
  const dataFile = `${batchId}.csv`;
  const rows = lines.map((l) => [l.orderId, l.sku, l.quantity, l.shipToPostalCode].map(csvField).join(","));
  const content = [HEADER.join(","), ...rows].join("\r\n") + "\r\n";

  // Write under a temporary name, then rename: readers never see a half-written file.
  const tmp = path.join(outboxDir, `${dataFile}.part`);
  await writeFile(tmp, content, "utf8");
  await rename(tmp, path.join(outboxDir, dataFile));

  const manifest: Manifest = {
    batchId,
    dataFile,
    recordCount: lines.length,
    sha256: sha256(content),
    createdAt: new Date().toISOString(),
    formatVersion: 2,
  };
  // The manifest goes last: its presence is the "ready" signal.
  const manifestTmp = path.join(outboxDir, `${batchId}.manifest.json.part`);
  await writeFile(manifestTmp, JSON.stringify(manifest, null, 2), "utf8");
  await rename(manifestTmp, path.join(outboxDir, `${batchId}.manifest.json`));
  return manifest;
}

export interface ImportLedger {
  hasImported(batchId: string): Promise<boolean>;
  recordImport(batchId: string, lines: OrderLine[]): Promise<void>; // one transaction
}

function parseCsv(content: string): OrderLine[] {
  const [header, ...rows] = content.trimEnd().split("\r\n");
  if (header !== HEADER.join(",")) throw new Error(`unexpected header: ${header}`);
  // This format never quotes fields that the warehouse reads; a full CSV parser handles the general case.
  return rows.map((row, i) => {
    const [orderId, sku, quantity, shipToPostalCode] = row.split(",");
    const qty = Number(quantity);
    if (!orderId || !sku || !shipToPostalCode || !Number.isInteger(qty) || qty <= 0) {
      throw new Error(`invalid row ${i + 2}: ${row}`);
    }
    return { orderId, sku, quantity: qty, shipToPostalCode };
  });
}

export async function importPendingBatches(inboxDir: string, ledger: ImportLedger): Promise<string[]> {
  const archiveDir = path.join(inboxDir, "archive");
  const quarantineDir = path.join(inboxDir, "quarantine");
  await Promise.all([mkdir(archiveDir, { recursive: true }), mkdir(quarantineDir, { recursive: true })]);

  const imported: string[] = [];
  const manifests = (await readdir(inboxDir)).filter((f) => f.endsWith(".manifest.json")).sort();

  for (const manifestName of manifests) {
    const manifest = JSON.parse(await readFile(path.join(inboxDir, manifestName), "utf8")) as Manifest;
    const dataPath = path.join(inboxDir, manifest.dataFile);
    const move = async (dir: string) => {
      await rename(dataPath, path.join(dir, manifest.dataFile));
      await rename(path.join(inboxDir, manifestName), path.join(dir, manifestName));
    };

    if (await ledger.hasImported(manifest.batchId)) {
      await move(archiveDir); // a redelivered file: harmless, just tidy up
      continue;
    }
    try {
      const content = await readFile(dataPath, "utf8");
      if (sha256(content) !== manifest.sha256) throw new Error("checksum mismatch");
      const lines = parseCsv(content);
      if (lines.length !== manifest.recordCount) {
        throw new Error(`expected ${manifest.recordCount} records, found ${lines.length}`);
      }
      await ledger.recordImport(manifest.batchId, lines);
      await move(archiveDir);
      imported.push(manifest.batchId);
    } catch (error) {
      console.error(`batch ${manifest.batchId} quarantined:`, error);
      await move(quarantineDir);
    }
  }
  return imported;
}
```

Un programador de tareas en cada lado llama a estas funciones. En el productor, una tarea se ejecuta después de que cierra el día laborable:

```typescript
const lines = await loadShippableOrderLines("2026-12-10");
const manifest = await exportOrders("/srv/outbox/warehouse", "2026-12-10", lines);
console.info(`exported ${manifest.recordCount} lines as ${manifest.batchId}`);
// An SFTP sync job then copies the outbox to the warehouse, data file first, manifest last.

declare function loadShippableOrderLines(businessDate: string): Promise<OrderLine[]>;
```

Tres detalles sostienen la fiabilidad. El renombrado hace atómica la publicación. El manifiesto hace verificable la completitud incluso cuando el transporte (SFTP, una herramienta de sincronización, una persona con una memoria USB) no puede garantizarla. Y el libro de registro indexado por `batchId` hace [idempotente](https://en.wikipedia.org/wiki/Idempotence) la importación, así que un archivo entregado dos veces se importa una sola vez. El libro de registro debe registrar el lote en la misma transacción de base de datos que las filas importadas, o una caída entre ambos reintroduce los duplicados.

## Cuándo usarlo

- El otro lado solo puede intercambiar archivos: un sistema heredado, una aplicación empaquetada, la interfaz por lotes de un socio o el formato de informe de un regulador.
- Estás cruzando una frontera organizacional donde SFTP o un bucket de almacenamiento de objetos es el canal aprobado.
- Los datos son naturalmente un lote (liquidaciones de fin de día, ejecuciones de nómina, listas de precios, instantáneas nocturnas de inventario) y el negocio acepta horas de latencia.
- Los volúmenes son lo bastante grandes para que la transferencia en bloque supere por órdenes de magnitud a las llamadas registro por registro.
- Estás alimentando un pipeline de analítica o un data lake, donde los archivos en formatos columnares son la unidad de trabajo nativa.

## Cuándo no usarlo

- El negocio necesita los datos en segundos o minutos: niveles de inventario en una página de producto, autorización de pagos, verificaciones de fraude. Usa [Mensajería](../mensajería/) o [Invocación de procedimiento remoto](../invocación-de-procedimiento-remoto/).
- Ambas aplicaciones deben estar de acuerdo en los mismos datos en el mismo momento, por ejemplo, dos sistemas que no deben vender ambos el último artículo. Eso requiere una sola fuente de verdad, como una [Base de datos compartida](../base-de-datos-compartida/) o una llamada al servicio dueño.
- Controlas ambos lados y ya comparten un broker de mensajes. Escribir archivos para evitar usarlo agrega planificación, limpieza y supervisión para nada.
- Los datos son un flujo de cambios pequeños e independientes. Agruparlos en archivos agrega latencia y convierte un registro malo en un archivo malo.
- Las cargas son grandes pero la conversación es de grano fino. Pon la parte grande en almacenamiento y pasa una referencia con un [Comprobante de reclamo](../comprobante-de-reclamo/) en su lugar.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Funciona con casi cualquier plataforma, lenguaje o producto empaquetado | La latencia está limitada por el calendario, a menudo horas |
| Acoplamiento mínimo: solo se comparten el formato del archivo y la ubicación | Los datos se desincronizan entre ejecuciones |
| Eficiente para volúmenes en bloque; los archivos se comprimen y se transmiten bien | La completitud, la duplicación y el orden son tu problema |
| Fácil de inspeccionar, reproducir y archivar para auditoría | Los fallos se descubren tarde, a menudo por una persona usuaria del negocio |
| Cada lado se ejecuta según su propio calendario y puede estar fuera de línea | Las convenciones de nombres, limpieza y retención necesitan gobernanza |
| Encaja de forma natural en intercambios entre empresas y regulados | Los cambios de esquema requieren entregas coordinadas o formatos versionados |

La tensión central está entre el desacoplamiento y la frescura. La transferencia de archivos te da el acoplamiento más débil de los cuatro estilos de integración: las dos aplicaciones no comparten nada más que un formato, y cualquiera puede estar caída durante horas sin que la otra lo note. El precio es que los sistemas no están de acuerdo sobre el mundo entre ejecuciones, y descubres los problemas solo cuando el siguiente archivo llega tarde o mal. Puedes reducir el intervalo (archivos cada hora, luego cada cinco minutos), pero en algún punto de ese camino estás construyendo un sistema de mensajería lento hecho a mano, y la verdadera [Mensajería](../mensajería/) se vuelve la mejor herramienta.

## Notas de implementación

- **Señala la completitud de forma explícita.** Usa nombres temporales y renombra, un manifiesto o un archivo marcador de «listo», o un registro final con recuentos. Nunca te fíes de que «el archivo dejó de crecer».
- **Haz idempotentes las importaciones.** Registra los identificadores de los lotes procesados en la base de datos del consumidor, en la misma transacción que los datos importados. Es la versión para archivos de un [Receptor idempotente](../receptor-idempotente/).
- **Versiona el formato.** Incluye una versión del formato en el manifiesto o en la fila de encabezado, y deja que el consumidor acepte la versión actual y la anterior durante una migración.
- **Especifica el formato con precisión.** «CSV» no es una especificación. Pon por escrito la codificación, el delimitador, las reglas de comillas, los finales de línea, los formatos de fecha y decimales, y la zona horaria. [RFC 4180](https://www.rfc-editor.org/rfc/rfc4180) es una base útil para CSV.
- **Prefiere las instantáneas completas cuando puedas.** Una instantánea completa cada noche se repara sola; un flujo de archivos delta se rompe para siempre si se pierde un delta. Los deltas necesitan números de secuencia y detección de huecos.
- **Pon en cuarentena, no descartes.** Mueve a un lado los archivos inválidos, alerta y guárdalos para el diagnóstico.
- **Supervisa la ausencia.** El fallo más común es un archivo que nunca llega. Alerta cuando el archivo esperado se retrasa, no solo cuando falla el procesamiento.
- **Recolección dirigida por eventos.** El almacenamiento de objetos puede avisarle a un consumidor cuando llega un archivo (por ejemplo, las notificaciones de eventos de Amazon S3), lo que elimina el retraso del sondeo y conserva el contrato de archivo.
- **Pruebas.** Mantén un conjunto de archivos de referencia, incluidos algunos mal formados, y ejecuta el importador contra ellos en integración continua.

## Usos conocidos

- Los intercambios EDI entre minoristas y proveedores, con documentos ANSI X12 o UN/EDIFACT enviados por SFTP o AS2 ([RFC 4130](https://www.rfc-editor.org/rfc/rfc4130)).
- La red Automated Clearing House de Estados Unidos, que mueve pagos como archivos por lotes en el formato Nacha.
- Los flujos de nómina, prestaciones y estados de cuenta bancarios entre las empresas y sus proveedores de servicios.
- La ingesta de data lakes, donde los sistemas de origen dejan archivos Parquet o CSV en el almacenamiento de objetos para las tareas posteriores.
- Los frameworks de integración ofrecen este estilo directamente, por ejemplo, los componentes File y FTP de Apache Camel y los lectores y escritores de archivos de Spring Batch.

## Patrones relacionados

- [Base de datos compartida](../base-de-datos-compartida/): el estilo de integración que cambia el desacoplamiento de los archivos por un solo almacén siempre consistente.
- [Invocación de procedimiento remoto](../invocación-de-procedimiento-remoto/): el estilo para cuando una aplicación necesita que otra actúe ahora y responda.
- [Mensajería](../mensajería/): el estilo que conserva el desacoplamiento de la transferencia de archivos mientras mueve unidades pequeñas de datos de forma rápida y fiable.
- [Comprobante de reclamo](../comprobante-de-reclamo/): combina la mensajería con archivos guardados, pasando una referencia en lugar de una carga grande.
- [Receptor idempotente](../receptor-idempotente/): la técnica que hace segura la entrega repetida de archivos.
- [Consumidor por sondeo](../consumidor-por-sondeo/): el comportamiento del lado del consumidor de una tarea de importación programada.
- [Traductor de mensajes](../traductor-de-mensajes/): la transformación entre el modelo de cada aplicación y el formato compartido.
- [Modelo de datos canónico](../modelo-de-datos-canónico/): un formato compartido que evita que cada interfaz de archivos invente el suyo.

## Referencias y lecturas adicionales

- Gregor Hohpe y Bobby Woolf, *Enterprise Integration Patterns: Designing, Building, and Deploying Messaging Solutions*, Addison-Wesley, 2003. La fuente del patrón y de los cuatro estilos de integración. <https://www.informit.com/store/enterprise-integration-patterns-designing-building-9780321200686>
- Gregor Hohpe y Bobby Woolf, «File Transfer», sitio web de Enterprise Integration Patterns. <https://www.enterpriseintegrationpatterns.com/patterns/messaging/FileTransferIntegration.html>
- Gregor Hohpe y Bobby Woolf, «Integration Styles», sitio web de Enterprise Integration Patterns. <https://www.enterpriseintegrationpatterns.com/patterns/messaging/IntegrationStylesIntro.html>
- Martin Kleppmann, *Designing Data-Intensive Applications*, O'Reilly, 2017. El capítulo sobre el procesamiento por lotes cubre los flujos de datos basados en archivos a gran escala. <https://dataintensive.net/>
- Y. Shafranovich, «Common Format and MIME Type for Comma-Separated Values (CSV) Files», RFC 4180, 2005. <https://www.rfc-editor.org/rfc/rfc4180>
- D. Moberg y R. Drummond, «MIME-Based Secure Peer-to-Peer Business Data Interchange Using HTTP, Applicability Statement 2 (AS2)», RFC 4130, 2005. <https://www.rfc-editor.org/rfc/rfc4130>
- Documentación de Apache Camel, componente «File». <https://camel.apache.org/components/latest/file-component.html>
- Documentación del proyecto Spring Batch. <https://spring.io/projects/spring-batch>
- Wikipedia, «Managed file transfer». <https://en.wikipedia.org/wiki/Managed_file_transfer>
