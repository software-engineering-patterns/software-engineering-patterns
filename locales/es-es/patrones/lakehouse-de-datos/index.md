---
title: Lakehouse de datos
slug: lakehouse-de-datos
category: data
kind: pattern
summary: Pon una capa de tablas transaccional y funciones de almacén de datos (esquemas, confirmaciones ACID, indexación, gobierno) directamente sobre archivos abiertos en un almacenamiento de objetos barato, para que una sola copia de los datos sirva tanto a la BI como al aprendizaje automático.
aliases:
  - Lakehouse
  - Data Lakehouse
tags:
  - analytics
  - object-storage
  - table-formats
  - data-engineering
related:
  - lago-de-datos
  - arquitectura-medallón
  - esquema-de-estrella
  - arquitectura-lambda
  - arquitectura-kappa
  - captura-de-datos-de-cambios
  - registro-de-escritura-anticipada
  - malla-de-datos
---
# Lakehouse de datos

## Resumen

Un lakehouse de datos guarda los datos como archivos columnares abiertos en un almacenamiento de objetos de bajo coste, como un [Lago de datos](../lago-de-datos/), y añade una capa de metadatos que convierte grupos de archivos en tablas reales con transacciones [ACID](https://en.wikipedia.org/wiki/ACID), esquemas que se hacen cumplir, versionado y estadísticas para consultas rápidas. Los cuadros de mando de BI, las personas analistas de SQL, los procesos de streaming y el código de aprendizaje automático leen y escriben todos las mismas tablas, lo que elimina la copia separada del almacén de datos que mantienen las arquitecturas de dos niveles.

## También conocido como

Lakehouse. Databricks popularizó el término en 2020 y lo formalizó el artículo de CIDR 2021 de Armbrust, Ghodsi, Xin y Zaharia.

## Intención

Obtener la fiabilidad, el rendimiento y el gobierno de un almacén de datos sin renunciar al almacenamiento barato, abierto y escalable de un lago de datos, para que una organización conserve una sola copia autoritativa de sus datos analíticos en un formato abierto.

## Problema

Una empresa de medios en streaming opera la configuración común de dos niveles. Los eventos crudos y las extracciones de las bases de datos se depositan en un lago de almacenamiento de objetos como Parquet. Cada noche, un proceso de [Extraer, transformar, cargar](../extraer-transformar-cargar/) copia un subconjunto curado a un almacén de datos en la nube para los cuadros de mando. El equipo de ciencia de datos entrena los modelos de recomendación directamente sobre los archivos del lago.

Las grietas aparecen rápido. Un proceso de Spark que reescribe una partición falla a la mitad, y durante seis horas quienes leen ven una mezcla de archivos antiguos y nuevos. Dos procesos anexan a la misma tabla de forma concurrente y uno sobrescribe en silencio la salida del otro. Una solicitud de privacidad exige borrar las filas de un usuario, lo que significa reescribir cientos de archivos a mano. La copia del almacén de datos lleva un día de retraso, así que los cuadros de mando y los modelos discrepan sobre las cifras de reproducción de anoche. La empresa paga por guardar y gobernar los mismos datos dos veces, con dos conjuntos de reglas de acceso que se desvían.

El lago es barato y abierto pero poco fiable; el almacén de datos es fiable pero caro, cerrado y siempre va atrás. Nadie eligió mantener dos sistemas; simplemente ocurrió.

## Contexto y fuerzas

- **Fiabilidad sobre el almacenamiento de objetos.** Los almacenes de objetos ofrecen escrituras durables de objetos individuales, pero no transacciones de varios objetos, así que una tabla hecha de muchos archivos no tiene una actualización atómica.
- **Una copia frente a copias especializadas.** Cada copia extra cuesta almacenamiento, pipelines, desactualización y esfuerzo de gobierno.
- **Formatos abiertos.** Los equipos quieren consultar los mismos datos desde Spark, motores SQL, Python y herramientas futuras sin dependencia del proveedor.
- **Rendimiento de BI.** Los cuadros de mando necesitan una velocidad como la de un almacén de datos, lo que necesita estadísticas, poda de archivos, caché y archivos bien organizados.
- **Mutaciones.** Los upserts desde la [Captura de datos de cambios](../captura-de-datos-de-cambios/), las correcciones tardías y los borrados por privacidad deben ser operaciones de primera clase.
- **Streaming y lotes juntos.** La misma tabla debería aceptar anexiones en streaming y servir consultas por lotes.

## Solución

Guarda los datos en archivos columnares abiertos ([Apache Parquet](https://en.wikipedia.org/wiki/Apache_Parquet) en la práctica) sobre el almacenamiento de objetos, y define cada tabla mediante un registro de transacciones o un árbol de metadatos guardado junto a los archivos. El registro anota qué archivos forman cada versión de la tabla. Una confirmación escribe primero los archivos de datos nuevos, y después añade de forma atómica una entrada nueva al registro que hace referencia a ellos. Quienes leen eligen una versión del registro y leen solo los archivos que lista, así que nunca ven una escritura a medias. Esto es [control de concurrencia multiversión](https://en.wikipedia.org/wiki/Multiversion_concurrency_control) construido sobre archivos.

Encima de esa capa el lakehouse añade capacidades de almacén de datos: aplicación y evolución de esquemas, viaje en el tiempo a versiones anteriores, estadísticas por archivo para saltarse datos, compactación y agrupamiento, control de acceso detallado mediante un catálogo y motores optimizados para SQL sobre estas tablas.

Los participantes son:

- **Almacenamiento de objetos**: almacenamiento barato y durable para los archivos de datos y los registros.
- **Formato de tabla abierto**: [Delta Lake](https://en.wikipedia.org/wiki/Delta_Lake), [Apache Iceberg](https://en.wikipedia.org/wiki/Apache_Iceberg) o Apache Hudi; define el registro, las instantáneas y el protocolo de confirmación.
- **Catálogo**: nombra las tablas, las asigna a sus metadatos actuales y hace cumplir los permisos (Unity Catalog, AWS Glue, Apache Polaris, Hive Metastore).
- **Motores**: Spark, Trino, Flink, motores de almacén de datos y bibliotecas de Python que leen y escriben mediante el formato de tabla.
- **Servicios de tablas**: compactación en segundo plano, limpieza de los archivos sin referencia y recopilación de estadísticas.

## Estructura

```mermaid
flowchart TB
    subgraph Engines
        BI[SQL and BI engine]
        SP[Spark batch jobs]
        ST[Streaming writer]
        ML[ML and Python]
    end
    CAT[[Catalog and access control]]
    subgraph Storage["Object storage"]
        LOG[(Transaction log: versions 0..n)]
        F1[(Parquet data files)]
    end
    BI --> CAT
    SP --> CAT
    ST --> CAT
    ML --> CAT
    CAT --> LOG
    LOG -->|lists files per version| F1
    TS[Table services: compaction, vacuum] --> LOG
```

Cada motor resuelve el nombre de una tabla mediante el catálogo, lee la versión más reciente (o una solicitada) del registro y luego lee solo los archivos de datos que lista esa versión. Quienes escriben añaden archivos y luego compiten por crear la siguiente entrada del registro; exactamente uno gana cada número de versión, y el perdedor reintenta contra el estado nuevo. Los servicios de tablas reescriben los archivos pequeños en grandes mediante confirmaciones ordinarias, así que quienes leen nunca se ven afectados.

## Ejemplo

Los formatos de tabla reales son grandes, pero su núcleo es lo bastante pequeño para mostrarlo. El TypeScript de abajo implementa una tabla transaccional mínima sobre un almacén de objetos: un registro de solo anexión de archivos de confirmación JSON donde cada versión se crea con un «put si no existe» condicional, reintentos optimistas ante conflictos, lecturas de instantáneas y viaje en el tiempo. La mayoría de los almacenes de objetos, incluidos Amazon S3, Azure Blob Storage y Google Cloud Storage, ofrecen ya este tipo de escritura condicional.

```typescript
import { randomUUID } from "node:crypto";

interface ObjectStore {
  /** Resolves false if the key already exists; the write is atomic. */
  putIfAbsent(key: string, body: string): Promise<boolean>;
  put(key: string, body: string): Promise<void>;
  get(key: string): Promise<string | undefined>;
  list(prefix: string): Promise<string[]>;
}

type Action =
  | { kind: "add"; path: string; rows: number; minDate: string; maxDate: string }
  | { kind: "remove"; path: string };

interface Commit {
  version: number;
  timestamp: string;
  operation: "append" | "overwrite" | "delete";
  actions: Action[];
}

interface Snapshot {
  version: number;
  files: Map<string, Extract<Action, { kind: "add" }>>;
}

class ConcurrentCommitError extends Error {}

class LakehouseTable {
  constructor(private readonly store: ObjectStore, private readonly root: string) {}

  private logKey(version: number): string {
    return `${this.root}/_log/${String(version).padStart(20, "0")}.json`;
  }

  async snapshot(asOfVersion?: number): Promise<Snapshot> {
    const keys = (await this.store.list(`${this.root}/_log/`)).sort();
    const files: Snapshot["files"] = new Map();
    let version = -1;
    for (const key of keys) {
      const body = await this.store.get(key);
      if (!body) continue;
      const commit = JSON.parse(body) as Commit;
      if (asOfVersion !== undefined && commit.version > asOfVersion) break;
      for (const a of commit.actions) {
        if (a.kind === "add") files.set(a.path, a);
        else files.delete(a.path);
      }
      version = commit.version;
    }
    return { version, files };
  }

  /** Data files are written first; the commit makes them visible atomically. */
  async commit(
    operation: Commit["operation"],
    build: (current: Snapshot) => Action[],
    maxAttempts = 5,
  ): Promise<number> {
    for (let attempt = 1; attempt <= maxAttempts; attempt++) {
      const current = await this.snapshot();
      const next: Commit = {
        version: current.version + 1,
        timestamp: new Date().toISOString(),
        operation,
        actions: build(current),
      };
      if (await this.store.putIfAbsent(this.logKey(next.version), JSON.stringify(next))) {
        return next.version;
      }
      // Another writer took this version. Rebuild actions against the new snapshot.
    }
    throw new ConcurrentCommitError(`gave up after ${maxAttempts} attempts on ${this.root}`);
  }

  async writeDataFile(rowsAsParquet: string): Promise<string> {
    const path = `${this.root}/data/${randomUUID()}.parquet`;
    await this.store.put(path, rowsAsParquet);
    return path;
  }
}

// Usage: append a day of viewing events, then read with data skipping and time travel.
async function nightlyAppend(store: ObjectStore, encodedParquet: string) {
  const table = new LakehouseTable(store, "s3://media-lake/tables/viewing_events");
  const path = await table.writeDataFile(encodedParquet);

  const version = await table.commit("append", () => [
    { kind: "add", path, rows: 1_250_000, minDate: "2026-12-10", maxDate: "2026-12-10" },
  ]);

  const latest = await table.snapshot();
  const filesForDay = [...latest.files.values()].filter(
    (f) => f.minDate <= "2026-12-10" && f.maxDate >= "2026-12-10",
  );
  console.log(`v${version}: ${filesForDay.length} files to scan for 2026-12-10`);

  const yesterday = await table.snapshot(version - 1); // time travel
  console.log(`previous version had ${yesterday.files.size} files`);
}
```

Cuatro propiedades de lakehouse salen solas de este pequeño diseño. Las escrituras son atómicas porque una versión existe solo cuando existe su entrada en el registro. Quienes escriben de forma concurrente quedan serializados por la escritura condicional, y el perdedor reconstruye contra el estado fresco. Quienes leen obtienen instantáneas consistentes y pueden viajar en el tiempo deteniéndose antes en el registro. Las estadísticas de mínimo y máximo por archivo permiten que una consulta se salte archivos sin abrirlos. Los formatos de producción añaden puntos de control para que quienes leen no tengan que repetir todo el registro, detección de conflictos que permite que escritores que no se solapan tengan éxito ambos, metadatos de esquema y mucho más.

## Cuándo usarlo

- Operas, o estás a punto de construir, tanto un lago de datos como un almacén de datos, y te duelen el copiado, la desactualización y el doble gobierno entre ellos.
- La BI, la analítica SQL, el streaming y el aprendizaje automático necesitan los mismos datos, y quieres una sola copia en un formato abierto que muchos motores puedan leer.
- Necesitas actualizaciones, fusiones y borrados sobre tablas analíticas grandes, por ejemplo, para aplicar flujos de CDC o atender solicitudes de borrado por privacidad.
- La reproducibilidad importa: quieres volver a ejecutar un informe o reentrenar un modelo contra la versión exacta de la tabla que se usó antes.
- Quieres evitar encerrar tus datos analíticos en el almacenamiento propietario de un solo proveedor.

## Cuándo no usarlo

- Tus datos caben cómodamente en un almacén de datos gestionado y el equipo escribe sobre todo SQL para cuadros de mando. Un almacén de datos por sí solo es más simple, y muchos almacenes de datos ya leen formatos de tabla abiertos de todos modos.
- Necesitas actualizaciones transaccionales a nivel de fila a alta frecuencia con latencia de milisegundos. Esa es una carga de trabajo de base de datos operativa; las confirmaciones de un lakehouse son gruesas y se miden en segundos.
- No tienes capacidad para operar el mantenimiento de las tablas (compactación, limpieza, estadísticas). Sin él, los archivos pequeños y las instantáneas antiguas degradan de forma constante el rendimiento y el coste.
- Tus cargas de trabajo son casi totalmente no estructuradas (imágenes, audio) sin consultas tabulares; un [Lago de datos](../lago-de-datos/) simple con buena catalogación basta.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Una sola copia de los datos para la BI, el SQL, el streaming y el aprendizaje automático | Requiere disciplina en el mantenimiento de las tablas para seguir siendo rápido |
| Confirmaciones ACID, instantáneas y viaje en el tiempo sobre almacenamiento barato | El rendimiento de las confirmaciones es limitado; muchas escrituras diminutas concurrentes entran en conflicto |
| Formatos abiertos que muchos motores pueden leer | Los ecosistemas de formatos y catálogos todavía están convergiendo; la interoperabilidad necesita pruebas |
| Actualizaciones, fusiones y borrados sobre tablas grandes | Los borrados son lógicos hasta que se limpian los archivos antiguos, lo que importa para los plazos de privacidad |
| El almacenamiento y el cómputo escalan de forma independiente | El rendimiento de BI puede ir detrás de un almacén de datos ajustado para consultas pequeñas y muy concurrentes |

La tensión central está entre la unificación y la especialización. Un lakehouse apuesta a que una sola capa de almacenamiento abierta, hecha transaccional, puede servir casi cualquier carga de trabajo analítica lo bastante bien como para que una segunda copia especializada no valga su coste. Esa apuesta suele salir bien para cargas de trabajo grandes y mixtas. Compensa menos cuando una carga de trabajo domina y un sistema especializado la sirve mucho mejor, y ahí la respuesta honesta puede ser un lakehouse más un pequeño almacén de servicio.

## Notas de implementación

- **Organiza las tablas en capas.** La mayoría de los lakehouses adoptan la [Arquitectura medallón](../arquitectura-medallón/): tablas bronce crudas, tablas plata limpias y tablas oro listas para el negocio, a menudo modeladas como esquemas de estrella (consulta [Esquema de estrella](../esquema-de-estrella/)).
- **Combate los archivos pequeños.** El streaming y las anexiones frecuentes crean muchos archivos pequeños. Programa la compactación, y usa agrupamiento o Z-ordering en las columnas de filtro comunes.
- **Limpia con cuidado.** Quitar los archivos a los que ya no hacen referencia las versiones recientes recupera espacio y finaliza los borrados, y también termina el viaje en el tiempo a esas versiones. Ajusta la retención para cubrir tus consultas más largas y tus necesidades de auditoría.
- **Elige el particionado de forma conservadora.** Particionar de más por columnas de alta cardinalidad crea archivos diminutos. Prefiere particiones gruesas más las estadísticas de archivos o las funciones de agrupamiento propias del formato.
- **Elige un solo catálogo.** El control de acceso, el linaje y el descubrimiento pertenecen a un solo catálogo que usen todos los motores; de lo contrario reconstruyes la brecha de gobierno que intentabas cerrar.
- **Prueba los escritores concurrentes.** Simula dos procesos que confirman en la misma tabla y confirma que tu formato y tu configuración producen reintentos, no actualizaciones perdidas.

## Usos conocidos

- Delta Lake, creado por Databricks y ahora un proyecto de la Linux Foundation, es el formato de tabla debajo de la plataforma de Databricks.
- Apache Iceberg, desarrollado originalmente en Netflix, es compatible con Snowflake, AWS (Athena, EMR, S3 Tables), Google BigQuery, Trino, Spark y Flink.
- Apache Hudi, desarrollado originalmente en Uber, se centra en los upserts incrementales y los flujos de cambios sobre las tablas del lago.
- Microsoft Fabric guarda sus tablas de OneLake en el formato Delta Lake.

## Patrones relacionados

- [Lago de datos](../lago-de-datos/): el predecesor; un lakehouse es un lago con una capa de tablas transaccional y funciones de almacén de datos añadidas.
- [Arquitectura medallón](../arquitectura-medallón/): la forma habitual de organizar las tablas en capas dentro de un lakehouse.
- [Esquema de estrella](../esquema-de-estrella/): el modelo común para las tablas de la capa oro que sirven a la BI.
- [Arquitectura lambda](../arquitectura-lambda/) y [Arquitectura kappa](../arquitectura-kappa/): diseños de streaming que un lakehouse simplifica, porque una sola tabla puede aceptar escrituras en streaming y servir lecturas por lotes.
- [Captura de datos de cambios](../captura-de-datos-de-cambios/): alimenta las tablas del lakehouse con los cambios operativos mediante fusiones.
- [Registro de escritura anticipada](../registro-de-escritura-anticipada/): la misma idea a escala de base de datos; el registro de transacciones del formato de tabla es un registro de los cambios de archivos previstos.
- [Malla de datos](../malla-de-datos/): un modelo organizacional que a menudo usa una plataforma de lakehouse compartida para los productos de datos de los dominios.

## Referencias y lecturas adicionales

- Michael Armbrust, Ali Ghodsi, Reynold Xin y Matei Zaharia, «Lakehouse: A New Generation of Open Platforms that Unify Data Warehousing and Advanced Analytics», Conference on Innovative Data Systems Research (CIDR), 2021. <https://www.cidrdb.org/cidr2021/papers/cidr2021_paper17.pdf>
- Michael Armbrust et al., «Delta Lake: High-Performance ACID Table Storage over Cloud Object Stores», Proceedings of the VLDB Endowment 13(12), 2020. <https://www.vldb.org/pvldb/vol13/p3411-armbrust.pdf>
- Databricks, «What is a data lakehouse?», glosario. <https://www.databricks.com/glossary/data-lakehouse>
- Microsoft, «What is a data lakehouse?», documentación de Azure Databricks. <https://learn.microsoft.com/en-us/azure/databricks/lakehouse/>
- Documentación de Apache Iceberg. <https://iceberg.apache.org/>
- Documentación de Delta Lake. <https://delta.io/>
- Documentación de Apache Hudi. <https://hudi.apache.org/>
- Joe Reis y Matt Housley, *Fundamentals of Data Engineering*, O'Reilly, 2022.
- Wikipedia, «Data lakehouse». <https://en.wikipedia.org/wiki/Data_lakehouse>
