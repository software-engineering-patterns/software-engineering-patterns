---
title: Lago de datos
slug: lago-de-datos
category: data
kind: pattern
summary: Deposita los datos crudos de muchas fuentes en un almacenamiento barato y escalable en su formato original, y aplica la estructura solo cuando alguien los lee.
aliases:
  - Almacén con esquema en la lectura
  - Lago de datos empresarial
  - Data Lake
  - Schema-on-read store
  - Enterprise data lake
tags:
  - analytics
  - big-data
  - object-storage
  - data-engineering
related:
  - lakehouse-de-datos
  - arquitectura-medallón
  - extraer-cargar-transformar
  - extraer-transformar-cargar
  - esquema-de-estrella
  - malla-de-datos
  - arquitectura-lambda
  - captura-de-datos-de-cambios
---
# Lago de datos

## Resumen

Un lago de datos es un repositorio central que guarda los datos crudos de muchas fuentes, estructurados o no, en su formato nativo sobre un almacenamiento barato y escalable como un sistema de archivos distribuido o el [almacenamiento de objetos](https://en.wikipedia.org/wiki/Object_storage). Los datos se escriben primero y se interpretan después: cada consumidor aplica su propio esquema cuando lee («esquema en la lectura»). El lago cambia el modelado por adelantado de un almacén de datos por flexibilidad y un bajo coste de ingesta, y necesita catalogación y gobierno deliberados para seguir siendo útil.

## También conocido como

Almacén con esquema en la lectura (schema-on-read store); lago de datos empresarial (enterprise data lake). A un lago que perdió su catálogo y su propiedad a menudo se le llama [pantano de datos](https://en.wikipedia.org/wiki/Data_swamp).

## Intención

Capturar todos los datos potencialmente útiles de forma barata y completa, sin decidir primero cada pregunta que responderán, para que las personas analistas, las científicas de datos y los pipelines aguas abajo puedan explorarlos, reprocesarlos y modelarlos después.

## Problema

Una empresa de viajes compartidos opera un [almacén de datos](https://en.wikipedia.org/wiki/Data_warehouse) clásico. Cada conjunto de datos nuevo pasa por una solicitud: una persona ingeniera diseña las tablas, escribe un proceso de [Extraer, transformar, cargar](../extraer-transformar-cargar/) y descarta todo lo que no cabe en el esquema destino. Los pings de GPS de la app de conductores (miles de millones por día), el JSON crudo del clickstream, las transcripciones de los chats de soporte y los archivos CSV diarios del proveedor de pagos se rechazan como «datos que no son de informes» o se aprietan en columnas que pierden detalle.

Luego el equipo de ciencia de datos quiere entrenar un modelo de precios con los rastros de GPS segundo a segundo del año pasado. Los rastros se añadieron a una fila por viaje antes de cargarlos, y los pings crudos se borraron. La pregunta no puede responderse, y ninguna cantidad de SQL traerá de vuelta el detalle.

El almacén de datos además cuesta demasiado para guardar ese volumen. Su almacenamiento y su cómputo están acoplados y tienen precios pensados para consultas interactivas sobre datos modelados, no para retener petabytes de archivos semiestructurados que quizá se lean una vez por trimestre.

## Contexto y fuerzas

- **Preguntas futuras desconocidas.** Los análisis útiles a menudo se descubren después de recopilar los datos. Descartar detalle en el momento de la carga cierra puertas para siempre.
- **Variedad.** Los eventos JSON, las exportaciones CSV, las imágenes, los registros y los flujos de cambios de las bases de datos no caben en un solo esquema relacional.
- **Volumen y coste.** Conservar años de historia cruda en un almacén de datos es caro; el almacenamiento de objetos es un orden de magnitud más barato por terabyte.
- **Velocidad de ingesta.** Los equipos quieren empezar a recopilar una fuente nueva hoy, no después de un proyecto de modelado.
- **Encontrabilidad y confianza.** Los archivos crudos sin catálogo, dueño ni documentación pasan a ser rápidamente inutilizables e inseguros.
- **Seguridad y privacidad.** Una copia central de todo concentra los datos sensibles y debe gobernarse en consecuencia.

## Solución

Separa el guardado de los datos de su modelado. Ingiere cada fuente tal cual en un almacenamiento durable y barato, organizado por fuente y por momento de llegada, y registra en un catálogo lo que se depositó. Deja que cada consumidor lea los archivos crudos con el esquema que necesite, usando motores que puedan consultar archivos directamente. Construye conjuntos de datos curados y modelados (incluidas las tablas del almacén de datos) aguas abajo del lago, para que siempre puedan reconstruirse a partir de la copia cruda.

Los participantes son:

- **Capa de almacenamiento**: el almacenamiento de objetos (Amazon S3, Azure Data Lake Storage, Google Cloud Storage) o un sistema de archivos distribuido como HDFS de [Apache Hadoop](https://en.wikipedia.org/wiki/Apache_Hadoop). Barato, durable, en la práctica ilimitado, desacoplado del cómputo.
- **Ingesta**: depósitos de archivos por lotes, sumideros de streaming y fuentes de [Captura de datos de cambios](../captura-de-datos-de-cambios/) que depositan los datos sin modificar, normalmente con una mentalidad de [Extraer, cargar, transformar](../extraer-cargar-transformar/).
- **Zonas**: áreas separadas para los datos crudos (depósito inmutable), limpios o estandarizados, y curados. Los nombres varían; la [Arquitectura medallón](../arquitectura-medallón/) es una convención popular.
- **Catálogo y metadatos**: un registro de los conjuntos de datos, los esquemas, los dueños, las particiones y el linaje (Hive Metastore, AWS Glue Data Catalog, Unity Catalog). Sin él, el lago es un montón de archivos.
- **Motores de procesamiento y consulta**: [Apache Spark](https://en.wikipedia.org/wiki/Apache_Spark), Trino, Presto, Hive y los servicios de consulta sin servidor que leen los archivos en su lugar.
- **Gobierno**: control de acceso, cifrado, reglas de retención y clasificación de datos.

## Estructura

```mermaid
flowchart LR
    subgraph Sources
        A[App events]
        B[Database CDC]
        C[Partner CSV files]
        D[Logs and images]
    end
    subgraph Lake["Object storage"]
        R[(raw zone)]
        S[(standardized zone)]
        K[(curated zone)]
    end
    CAT[[Catalog and lineage]]
    A --> R
    B --> R
    C --> R
    D --> R
    R --> S --> K
    R -.registers.-> CAT
    S -.registers.-> CAT
    K -.registers.-> CAT
    K --> WH[Warehouse and BI]
    S --> DS[Data science notebooks]
    R --> RE[Reprocessing jobs]
```

Todo entra por la zona cruda sin tocarse y nunca se edita ahí. Los procesos leen los datos crudos, corrigen los tipos y los formatos, y escriben la zona estandarizada, normalmente en un formato columnar como [Apache Parquet](https://en.wikipedia.org/wiki/Apache_Parquet). Los conjuntos de datos curados sirven usos específicos. Cada escritura se registra en el catálogo. Como la zona cruda se conserva, cualquier conjunto de datos aguas abajo puede reconstruirse cuando cambie la lógica.

## Ejemplo

El TypeScript de abajo es el lado de aplicación de un lago: un depositador que escribe lotes de eventos crudos en el almacenamiento de objetos bajo una ruta predecible y particionada y los registra en un catálogo, y un consumidor con esquema en la lectura que aplica sus propias reglas de análisis cuando lee. Las interfaces `ObjectStore` y `Catalog` representan un cliente compatible con S3 y un metastore.

```typescript
import { createHash, randomUUID } from "node:crypto";

interface ObjectStore {
  put(key: string, body: Uint8Array, metadata: Record<string, string>): Promise<void>;
  get(key: string): Promise<Uint8Array>;
  list(prefix: string): Promise<string[]>;
}

interface DatasetRegistration {
  dataset: string;
  zone: "raw" | "standardized" | "curated";
  path: string;
  format: "jsonl" | "csv" | "parquet";
  owner: string;
  containsPersonalData: boolean;
  sourceSystem: string;
  recordCount: number;
  checksum: string;
  ingestedAt: string;
}

interface Catalog {
  register(entry: DatasetRegistration): Promise<void>;
}

class RawLander {
  private readonly encoder = new TextEncoder();

  constructor(
    private readonly store: ObjectStore,
    private readonly catalog: Catalog,
    private readonly owner: string,
  ) {}

  // Writes records exactly as received; no parsing, no dropped fields.
  async land(source: string, dataset: string, records: readonly unknown[], personal: boolean) {
    const now = new Date();
    const day = now.toISOString().slice(0, 10);
    const key = `raw/${source}/${dataset}/ingest_date=${day}/${now.getTime()}-${randomUUID()}.jsonl`;
    const body = this.encoder.encode(records.map((r) => JSON.stringify(r)).join("\n"));
    const checksum = createHash("sha256").update(body).digest("hex");

    await this.store.put(key, body, { source, dataset, checksum });
    await this.catalog.register({
      dataset: `${source}.${dataset}`,
      zone: "raw",
      path: key,
      format: "jsonl",
      owner: this.owner,
      containsPersonalData: personal,
      sourceSystem: source,
      recordCount: records.length,
      checksum,
      ingestedAt: now.toISOString(),
    });
    return key;
  }
}

// One consumer's view of the raw GPS data. Another team may read the same files differently.
interface GpsPing {
  driverId: string;
  at: Date;
  lat: number;
  lon: number;
}

function parsePing(line: string): GpsPing | undefined {
  const raw: unknown = JSON.parse(line);
  if (typeof raw !== "object" || raw === null) return undefined;
  const r = raw as Record<string, unknown>;
  // Old app versions sent "ts" in seconds; newer ones send "timestamp" in ISO format.
  const at =
    typeof r.timestamp === "string" ? new Date(r.timestamp)
    : typeof r.ts === "number" ? new Date(r.ts * 1000)
    : undefined;
  const lat = Number(r.lat);
  const lon = Number(r.lon ?? r.lng);
  if (!at || typeof r.driver_id !== "string" || !Number.isFinite(lat) || !Number.isFinite(lon)) {
    return undefined;
  }
  return { driverId: r.driver_id, at, lat, lon };
}

async function readPings(store: ObjectStore, day: string): Promise<GpsPing[]> {
  const decoder = new TextDecoder();
  const keys = await store.list(`raw/driver-app/gps/ingest_date=${day}/`);
  const pings: GpsPing[] = [];
  for (const key of keys) {
    const text = decoder.decode(await store.get(key));
    for (const line of text.split("\n")) {
      if (!line) continue;
      const ping = parsePing(line);
      if (ping) pings.push(ping);
    }
  }
  return pings;
}

// Usage
async function demo(store: ObjectStore, catalog: Catalog, incoming: unknown[]) {
  const lander = new RawLander(store, catalog, "mobility-data-team");
  await lander.land("driver-app", "gps", incoming, true);

  const pings = await readPings(store, new Date().toISOString().slice(0, 10));
  console.log(`parsed ${pings.length} pings`);
}
```

El depositador no toma decisiones sobre el significado, que es justo la idea: el archivo crudo guarda lo que haya enviado la app, incluidos los campos que nadie usa todavía. El consumidor lleva el esquema, incluido el conocimiento de dos formatos históricos de contenido. Esa flexibilidad también es el riesgo: si cinco equipos escriben cada uno su propio `parsePing`, no van a coincidir. Promueve el análisis compartido a un conjunto de datos de la zona estandarizada en cuanto más de un consumidor lo necesite.

## Cuándo usarlo

- Necesitas retener datos de alto volumen, semiestructurados o no estructurados (eventos, registros, lecturas de sensores, documentos, imágenes) a bajo coste.
- Los usos futuros de los datos son desconocidos, y conservar el detalle crudo preserva la opción de responder preguntas nuevas.
- Los equipos de ciencia de datos y aprendizaje automático necesitan datos crudos y granulares que un almacén de datos modelado habría agregado.
- Quieres una copia cruda que se pueda repetir para que los modelos aguas abajo, incluidas las tablas del almacén de datos, puedan reconstruirse cuando cambie la lógica.
- Hay que incorporar muchas fuentes rápidamente, y el modelado puede venir después.

## Cuándo no usarlo

- Tus datos son mayormente relacionales, de tamaño moderado, y se usan para informes bien entendidos. Un almacén de datos con un [Esquema de estrella](../esquema-de-estrella/) sirve mejor para eso y con menos trabajo operativo.
- No puedes asignar personal a la catalogación, la propiedad y el control de acceso. Un lago sin gobierno se convierte en un pantano, y un riesgo de cumplimiento si guarda datos personales.
- Las personas usuarias necesitan actualizaciones transaccionales, borrados y lecturas concurrentes consistentes sobre las mismas tablas. Un lago de archivos simple carece de garantías [ACID](https://en.wikipedia.org/wiki/ACID); considera un [Lakehouse de datos](../lakehouse-de-datos/).
- Los consumidores necesitan búsquedas puntuales de baja latencia o cuadros de mando interactivos con respuesta de menos de un segundo. Los archivos crudos no están indexados para eso.
- «Guardar todo por si acaso» choca con las obligaciones de minimización de datos de las leyes de privacidad para los datos en cuestión.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Almacenamiento muy barato para grandes volúmenes y retención larga | Sin un catálogo y dueños, los datos pasan a ser imposibles de encontrar y poco fiables |
| Acepta cualquier formato; incorporar una fuente es rápido | Cada consumidor debe entender los formatos crudos; la lógica de esquemas se duplica |
| La historia cruda permite un reprocesamiento completo | No hay transacciones, actualizaciones ni borrados integrados sobre archivos simples |
| El almacenamiento y el cómputo escalan de forma independiente | El rendimiento de las consultas depende de la disposición de los archivos, los formatos y la disciplina de particionado |
| Sirve directamente a la ciencia de datos y al aprendizaje automático | Concentra datos sensibles; el control de acceso a nivel de archivo es grueso |

La tensión central está entre posponer las decisiones y hacer que los datos sean utilizables. El esquema en la lectura es liberador al escribir y caro al leer: cada pregunta vuelve a pagar el coste de interpretar los datos crudos, y cada equipo puede interpretarlos distinto. Los lagos exitosos mantienen la zona cruda como un archivo inmutable y avanzan rápido hacia un número pequeño de conjuntos de datos estandarizados, documentados y con dueño que la mayoría de la gente lee en su lugar.

## Notas de implementación

- **Haz la zona cruda de solo anexión.** Nunca edites los archivos depositados. Las correcciones llegan como archivos nuevos; los procesos aguas abajo deciden qué versión gana.
- **Diseña las rutas para la poda.** Particiona por fecha y por fuente (`ingest_date=2026-12-11`) para que los motores puedan saltarse los archivos irrelevantes. Evita millones de archivos diminutos; compáctalos en las zonas posteriores.
- **Convierte temprano a formatos columnares.** Parquet u ORC en la zona estandarizada reducen drásticamente el coste de almacenamiento y de recorrido comparados con JSON o CSV.
- **Registra todo.** Las escrituras que se saltan el catálogo crean datos huérfanos. Haz que el registro sea parte del código de depósito, como en el ejemplo, y registra el [linaje de datos](https://en.wikipedia.org/wiki/Data_lineage).
- **Clasifica los datos sensibles al depositarlos.** Etiqueta los datos personales al llegar, cífralos y planifica cómo atenderás las solicitudes de borrado en un almacenamiento inmutable (por ejemplo, guardando los campos personales en archivos separados que se puedan borrar o con el crypto-shredding).
- **Define la retención por zona.** Lo crudo puede conservarse durante años en un nivel de almacenamiento de archivo; las zonas intermedias pueden ser más cortas.

## Usos conocidos

- James Dixon, entonces CTO de Pentaho, acuñó el término «data lake» en una publicación de blog de 2010 que lo contrastaba con el «data mart», al que comparó con el agua embotellada.
- Los clústeres de Hadoop con HDFS y Hive fueron la primera ola de lagos de datos empresariales; la mayoría se ha movido desde entonces al almacenamiento de objetos en la nube.
- Amazon S3 con AWS Lake Formation y Glue, Azure Data Lake Storage Gen2 y Google Cloud Storage con BigLake son los bloques de construcción comunes en la nube.

## Patrones relacionados

- [Lakehouse de datos](../lakehouse-de-datos/): añade formatos de tabla transaccionales y funciones de almacén de datos encima del almacenamiento del lago, corrigiendo los puntos más débiles del lago.
- [Arquitectura medallón](../arquitectura-medallón/): una convención de nombres y capas para las zonas dentro de un lago o un lakehouse.
- [Extraer, cargar, transformar](../extraer-cargar-transformar/): el estilo de carga que implica un lago, donde los datos crudos se depositan primero y se transforman después.
- [Extraer, transformar, cargar](../extraer-transformar-cargar/): la alternativa al estilo del almacén de datos que da forma a los datos antes de guardarlos.
- [Esquema de estrella](../esquema-de-estrella/): una forma común para los conjuntos de datos curados y listos para consultar construidos a partir del lago.
- [Malla de datos](../malla-de-datos/): una respuesta organizacional a que el equipo central del lago se convierta en un cuello de botella, que reparte la propiedad por dominio.
- [Arquitectura lambda](../arquitectura-lambda/): a menudo usa el lago como su conjunto de datos maestro inmutable para la capa de lotes.
- [Captura de datos de cambios](../captura-de-datos-de-cambios/): una forma estándar de alimentar la zona cruda con los cambios de las bases de datos operativas.

## Referencias y lecturas adicionales

- James Dixon, «Pentaho, Hadoop, and Data Lakes», 2010. <https://jamesdixon.wordpress.com/2010/10/14/pentaho-hadoop-and-data-lakes/>
- Martin Fowler, «DataLake», martinfowler.com, 2015. <https://martinfowler.com/bliki/DataLake.html>
- Microsoft, «What is a data lake?», Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/data-guide/scenarios/data-lake>
- Amazon Web Services, «What is a data lake?». <https://aws.amazon.com/what-is/data-lake/>
- Joe Reis y Matt Housley, *Fundamentals of Data Engineering*, O'Reilly, 2022.
- Martin Kleppmann, *Designing Data-Intensive Applications*, O'Reilly, 2017. El capítulo 10 trata cómo guardar datos crudos en sistemas de archivos distribuidos e interpretarlos después. <https://dataintensive.net/>
- Michael Armbrust, Ali Ghodsi, Reynold Xin y Matei Zaharia, «Lakehouse: A New Generation of Open Platforms that Unify Data Warehousing and Advanced Analytics», CIDR 2021. Describe los problemas de las configuraciones de dos niveles con lago y almacén de datos. <https://www.cidrdb.org/cidr2021/papers/cidr2021_paper17.pdf>
- Wikipedia, «Data lake». <https://en.wikipedia.org/wiki/Data_lake>
