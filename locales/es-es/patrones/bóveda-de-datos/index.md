---
title: Bóveda de datos
slug: bóveda-de-datos
category: data
kind: pattern
summary: Un método de modelado de almacenes de datos que separa las claves de negocio (hubs), las relaciones (links) y la historia descriptiva (satélites) en tablas de solo inserción, para que muchas fuentes puedan integrarse y auditarse sin volver a modelar.
aliases:
  - Modelado Data Vault
  - Data Vault 2.0
  - Data Vault
  - Data Vault modeling
tags:
  - data-warehousing
  - data-modeling
  - auditability
  - integration
related:
  - esquema-de-estrella
  - esquema-de-copo-de-nieve
  - dimensión-de-cambio-lento
  - datos-bitemporales
  - extraer-cargar-transformar
  - captura-de-datos-de-cambios
  - arquitectura-medallón
  - lakehouse-de-datos
---
# Bóveda de datos

## Resumen

Data Vault es una forma de modelar la capa de integración de un [almacén de datos](https://en.wikipedia.org/wiki/Data_warehouse) empresarial. Divide cada concepto de negocio en tres tipos de tabla: hubs que guardan las claves de negocio, links que guardan las relaciones entre claves y satélites que guardan los atributos descriptivos con toda su historia de cambios. Las tres son de solo inserción, así que la bóveda conserva cada versión de cada registro de cada fuente, y agregar una fuente nueva significa agregar tablas en lugar de cambiar las existentes.

## También conocido como

Modelado Data Vault (Data Vault modeling); Data Vault 2.0 para el método revisado que agrega claves hash, una división entre bóveda cruda y bóveda de negocio, y prácticas prescritas de carga y de proyecto.

## Intención

Integrar datos de muchos sistemas de origen cambiantes en un solo almacén historizado y auditable que pueda absorber fuentes nuevas y reglas de negocio cambiadas sin reescribir lo que ya está cargado, y a partir del cual se puedan reconstruir en cualquier momento data marts cómodos para consultar.

## Problema

Una aseguradora tiene las pólizas en un sistema mainframe, los siniestros en un paquete comercial de siniestros, la clientela en dos CRM heredados de una adquisición y los pagos en un servicio de facturación en la nube. El equipo de analítica construyó un esquema de estrella (consulta [Esquema de estrella](../esquema-de-estrella/)) directamente a partir de estas fuentes. Cada vez que una fuente cambia (el proveedor de siniestros agrega un tipo de cobertura, se migra el segundo CRM, finanzas redefine «póliza activa»), las tablas de dimensiones y de hechos deben rediseñarse y volver a cargarse. La historia desaparece cada vez que se eligió una sobrescritura de tipo 1 para ahorrar esfuerzo. Cuando alguien de auditoría pregunta «¿qué decía el almacén de datos que era la prima de esta póliza el 3 de marzo, y qué sistema lo dijo?», nadie puede responder.

El problema de fondo es que un esquema de estrella mezcla tres cosas que cambian a ritmos distintos: la identidad de las entidades de negocio (un número de póliza rara vez cambia de significado), las relaciones entre ellas (una póliza pertenece a un cliente) y los atributos descriptivos y las reglas de negocio que se les aplican (prima, estado, banda de riesgo). Combinarlas en una sola tabla significa que un cambio en cualquiera de ellas toca todo.

## Contexto y fuerzas

- **Muchas fuentes, entidades que se traslapan.** El mismo cliente aparece en varios sistemas con claves distintas y atributos en conflicto.
- **Las fuentes y las reglas cambian constantemente.** Llegan sistemas nuevos, los viejos se retiran y la definición de las métricas de negocio se mueve.
- **Auditabilidad.** Las industrias reguladas deben mostrar qué se cargó, cuándo y de dónde, y deben poder reproducir los informes pasados.
- **Paralelismo de carga.** Los grandes volúmenes y las muchas fuentes empujan hacia cargas que puedan ejecutarse de forma independiente, sin esperarse unas a otras por las claves sustitutas.
- **Usabilidad de las consultas.** Quienes analizan necesitan estructuras simples y rápidas, y un modelo de integración muy normalizado no lo es.
- **Costo para el equipo.** Más tablas y más reglas de modelado necesitan herramientas, automatización y capacitación para seguir siendo manejables.

## Solución

Modela la capa de integración con tres tipos de tabla, cada uno con una sola tarea, y nunca actualices ni borres filas en ellas.

- **Hub**: una fila por cada clave de negocio única de un concepto central (número de cliente, número de póliza, número de pedido). Columnas: la clave de negocio, un hash de ella como la clave del hub, una marca de tiempo de carga y la fuente del registro. Los hubs responden «¿qué entidades existen?».
- **Link**: una fila por cada asociación única de claves de hubs (el cliente tiene la póliza, el siniestro contra la póliza). Columnas: una clave hash calculada a partir de las claves de negocio participantes, las claves hash de los hubs, la marca de tiempo de carga y la fuente del registro. Los links responden «¿qué entidades están relacionadas?» y siempre son de muchos a muchos, así que un cambio de cardinalidad nunca obliga a volver a modelar.
- **Satélite**: los atributos descriptivos de exactamente un hub o un link, con historia. Columnas: la clave hash del padre, la marca de tiempo de carga (juntas forman la clave primaria), un «hash diff» sobre los atributos, la fuente del registro y los atributos. Una fila nueva se inserta solo cuando cambia el hash diff. Normalmente hay un satélite por sistema de origen y por ritmo de cambio, así que las fuentes nuevas agregan satélites en lugar de alterar los existentes.

Data Vault 2.0 calcula las claves [aplicando hash](https://en.wikipedia.org/wiki/Hash_function) a las claves de negocio normalizadas en lugar de sacar [claves sustitutas](https://en.wikipedia.org/wiki/Surrogate_key) de secuencias. Como cualquier cargador puede calcular una clave por su cuenta, los hubs, los links y los satélites de fuentes distintas pueden cargarse en paralelo.

La bóveda normalmente se divide en una **bóveda cruda**, que guarda los datos de la fuente sin aplicar reglas de negocio, y una **bóveda de negocio**, que agrega satélites derivados, links de equivalencia para la clientela deduplicada y tablas de punto en el tiempo y puente que abaratan las consultas. Río abajo, los **data marts de información** (a menudo esquemas de estrella o de copo de nieve; consulta [Esquema de copo de nieve](../esquema-de-copo-de-nieve/)) se construyen como vistas o tablas sobre la bóveda y pueden eliminarse y reconstruirse cada vez que cambien las necesidades de informes.

## Estructura

```mermaid
erDiagram
    HUB_CUSTOMER ||--o{ LNK_CUSTOMER_POLICY : "participates in"
    HUB_POLICY ||--o{ LNK_CUSTOMER_POLICY : "participates in"
    HUB_CUSTOMER ||--o{ SAT_CUSTOMER_CRM : "described by"
    HUB_POLICY ||--o{ SAT_POLICY_MAINFRAME : "described by"
    LNK_CUSTOMER_POLICY ||--o{ SAT_CUSTOMER_POLICY_ROLE : "described by"
    HUB_CUSTOMER {
        char customer_hk
        string customer_number
        timestamp load_ts
        string record_source
    }
    LNK_CUSTOMER_POLICY {
        char customer_policy_hk
        char customer_hk
        char policy_hk
        timestamp load_ts
        string record_source
    }
    SAT_POLICY_MAINFRAME {
        char policy_hk
        timestamp load_ts
        char hash_diff
        string status
        decimal annual_premium
    }
```

Los hubs están en el centro de cada concepto de negocio y no contienen nada más que identidad. Los links conectan hubs y no contienen nada más que la asociación. Los satélites cuelgan de los hubs o de los links y llevan todo lo descriptivo, una fila historizada por cambio. Leer la prima actual de una póliza significa unir el hub de pólizas con su satélite y elegir la marca de tiempo de carga más reciente; leerla «a fecha del 3 de marzo» significa elegir la fila más reciente en ese momento o antes.

## Ejemplo

Este cargador en TypeScript toma filas preparadas del sistema de administración de pólizas y las escribe en un hub, un link y un satélite. Calcula las claves hash y los hash diff, inserta los hubs y los links solo cuando la clave es nueva, e inserta una fila de satélite solo cuando los atributos cambiaron desde la versión más reciente. Cada sentencia es una inserción: nada se actualiza.

```typescript
import { createHash } from "node:crypto";

interface Sql {
  query<T>(text: string, params?: readonly unknown[]): Promise<T[]>;
}

interface StagedPolicy {
  policyNumber: string;
  customerNumber: string;
  status: "quoted" | "active" | "lapsed" | "canceled";
  annualPremium: number;
  currency: string;
}

const RECORD_SOURCE = "policy-admin.mainframe";

// Normalize business keys before hashing so " p-001 " and "P-001" match.
const normalizeKey = (key: string): string => key.trim().toUpperCase();

function hashKey(...businessKeys: string[]): string {
  return createHash("sha256").update(businessKeys.map(normalizeKey).join("||")).digest("hex");
}

function hashDiff(attributes: Record<string, string | number>): string {
  const canonical = Object.keys(attributes)
    .sort()
    .map((k) => `${k}=${String(attributes[k]).trim()}`)
    .join("||");
  return createHash("sha256").update(canonical).digest("hex");
}

class PolicyVaultLoader {
  constructor(private readonly db: Sql) {}

  async load(batch: readonly StagedPolicy[], loadTs: Date): Promise<void> {
    for (const row of batch) {
      const policyHk = hashKey(row.policyNumber);
      const customerHk = hashKey(row.customerNumber);
      const linkHk = hashKey(row.customerNumber, row.policyNumber);

      await this.insertHub("hub_policy", "policy_hk", "policy_number", policyHk, row.policyNumber, loadTs);
      await this.insertHub("hub_customer", "customer_hk", "customer_number", customerHk, row.customerNumber, loadTs);

      await this.db.query(
        `INSERT INTO lnk_customer_policy (customer_policy_hk, customer_hk, policy_hk, load_ts, record_source)
         VALUES ($1, $2, $3, $4, $5)
         ON CONFLICT (customer_policy_hk) DO NOTHING`,
        [linkHk, customerHk, policyHk, loadTs, RECORD_SOURCE],
      );

      await this.insertSatelliteIfChanged(policyHk, row, loadTs);
    }
  }

  private async insertHub(
    table: "hub_policy" | "hub_customer",
    hkColumn: string,
    bkColumn: string,
    hk: string,
    businessKey: string,
    loadTs: Date,
  ): Promise<void> {
    await this.db.query(
      `INSERT INTO ${table} (${hkColumn}, ${bkColumn}, load_ts, record_source)
       VALUES ($1, $2, $3, $4)
       ON CONFLICT (${hkColumn}) DO NOTHING`,
      [hk, normalizeKey(businessKey), loadTs, RECORD_SOURCE],
    );
  }

  private async insertSatelliteIfChanged(policyHk: string, row: StagedPolicy, loadTs: Date) {
    const diff = hashDiff({
      status: row.status,
      annual_premium: row.annualPremium.toFixed(2),
      currency: row.currency,
    });
    // Insert only if the latest version differs; the vault keeps every change.
    await this.db.query(
      `INSERT INTO sat_policy_mainframe
         (policy_hk, load_ts, hash_diff, record_source, status, annual_premium, currency)
       SELECT $1, $2, $3, $4, $5, $6, $7
       WHERE NOT EXISTS (
         SELECT 1 FROM (
           SELECT hash_diff FROM sat_policy_mainframe
           WHERE policy_hk = $1
           ORDER BY load_ts DESC
           LIMIT 1
         ) latest
         WHERE latest.hash_diff = $3
       )`,
      [policyHk, loadTs, diff, RECORD_SOURCE, row.status, row.annualPremium, row.currency],
    );
  }
}

// Usage: an hourly job over the staging area.
async function loadPolicies(db: Sql, staged: readonly StagedPolicy[]) {
  const loader = new PolicyVaultLoader(db);
  await loader.load(staged, new Date());

  // An information mart is just a query over the vault, here "premium as of" a date.
  return db.query<{ policy_number: string; status: string; annual_premium: string }>(
    `SELECT h.policy_number, s.status, s.annual_premium
     FROM hub_policy h
     JOIN LATERAL (
       SELECT status, annual_premium FROM sat_policy_mainframe
       WHERE policy_hk = h.policy_hk AND load_ts <= $1
       ORDER BY load_ts DESC LIMIT 1
     ) s ON true`,
    [new Date("2026-03-03T23:59:59Z")],
  );
}
```

Tres propiedades del código sostienen el patrón. Las claves vienen de aplicar hash, así que las inserciones del hub, del link y del satélite no tienen una dependencia de orden respecto a las secuencias y podrían ejecutarse como procesos paralelos separados. Cada tabla tiene exactamente un tipo de contenido. Y volver a ejecutar es seguro: cargar el mismo lote dos veces no inserta nada nuevo, lo que hace al cargador [idempotente](https://en.wikipedia.org/wiki/Idempotence).

## Cuándo usarlo

- Integras muchas fuentes operativas, con entidades que se traslapan y cambios frecuentes en las fuentes, en un solo almacén de datos empresarial.
- La regulación o la auditoría interna exigen la historia completa con el linaje hasta el registro de origen y el momento de carga.
- Las reglas de negocio no están asentadas o están en disputa, y quieres guardar la historia cruda antes de que alguien decida cómo interpretarla.
- Varios equipos cargan fuentes distintas en paralelo y no deben bloquearse entre sí por secuencias de claves sustitutas compartidas.
- Puedes invertir en automatización (generación de código a partir de metadatos) porque escribir a mano cientos de cargadores de hubs, links y satélites no es sostenible.

## Cuándo no usarlo

- Tienes una o dos fuentes estables y un puñado de informes. Un esquema de estrella (consulta [Esquema de estrella](../esquema-de-estrella/)) construido directamente a partir de las fuentes es mucho más barato.
- Nadie en el equipo conoce el método y no hay herramientas. Una bóveda aplicada a medias, con actualizaciones que se cuelan y satélites de granularidad mezclada, es peor que una bóveda o que un modelo dimensional simple.
- Las personas usuarias necesitan consultar directamente la capa de integración. Las consultas sobre la bóveda necesitan muchas uniones y lógica de punto en el tiempo; construye primero los data marts.
- Tu plataforma ya te da historia inmutable barata (por ejemplo, instantáneas de tablas en un lakehouse; consulta [Lakehouse de datos](../lakehouse-de-datos/)) y quienes auditan están satisfechos con copias crudas de la fuente más los registros de [Captura de datos de cambios](../captura-de-datos-de-cambios/).
- Las metas de latencia son de segundos. La carga de la bóveda y la construcción de los data marts son normalmente por lotes o por microlotes.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Las fuentes nuevas agregan tablas sin cambiar las existentes | Muchas más tablas que un modelo dimensional, y muchas más uniones |
| La historia de solo inserción da una pista de auditoría completa | No es cómoda para consultar; requiere data marts, tablas de punto en el tiempo o puentes encima |
| Las claves hash permiten cargas paralelas e independientes | Las colisiones de hash, la normalización de claves y el diseño del hash diff requieren cuidado |
| La historia cruda sobrevive a los cambios en las reglas de negocio, así que los data marts pueden reconstruirse | El almacenamiento crece con cada cambio; los satélites necesitan dividirse por ritmo de cambio |
| Una estructura muy regular se presta a la generación de código | Curva de aprendizaje empinada; los beneficios dependen de la disciplina y la automatización |

La tensión central está entre la adaptabilidad y lo directo. Data Vault pospone cada interpretación, conserva cada versión y aísla cada preocupación, lo que hace al almacén de datos resistente al cambio y fácil de auditar. El precio es una capa de modelado extra que nadie consulta directamente y que necesita sus propias herramientas. Elígelo cuando el costo de retrabajar un almacén de datos por cada fuente nueva o cambio de reglas sea claramente mayor que el costo de esa capa.

## Notas de implementación

- **Genera, no escribas a mano.** Los hubs, los links y los satélites siguen plantillas estrictas. Dirige los cargadores y el DDL a partir de metadatos para que una fuente nueva sea configuración, no código.
- **Normaliza las claves antes de aplicar hash.** Recorta, pasa a mayúsculas y usa un delimitador entre las partes compuestas. Una normalización inconsistente crea hubs duplicados que parecen correctos.
- **Divide los satélites por fuente y por ritmo de cambio.** Un satélite que mezcla un saldo que cambia a diario con un nombre que cambia rara vez vuelve a guardar el nombre en cada cambio de saldo.
- **Usa tablas de punto en el tiempo (PIT) y tablas puente.** Precalculan «qué fila de satélite estaba vigente en el momento T» para cada clave de hub, lo que convierte las consultas sobre la bóveda de vuelta en equiuniones simples.
- **Trata explícitamente los datos tardíos o corregidos.** La carga de solo inserción con marcas de tiempo de carga registra cuándo el almacén de datos se enteró de algo. Si también necesitas cuándo era verdad en el negocio, agrega una columna de tiempo efectivo y lee [Datos bitemporales](../datos-bitemporales/).
- **Prueba los cargadores repitiendo.** Carga el mismo lote preparado dos veces y comprueba que no haya filas nuevas; carga un lote cambiado y comprueba una fila de satélite nueva por clave cambiada.

## Usos conocidos

- Dan Linstedt desarrolló el método en la década de 1990 y lo publicó en una serie de artículos a partir del 2000; Data Vault 2.0 llegó en la década de 2010.
- Herramientas de automatización como los paquetes de dbt (por ejemplo, AutomateDV), WhereScape y VaultSpeed generan estructuras y cargadores de Data Vault.
- Proveedores de almacenes de datos como Snowflake y Databricks publican guías para implementar Data Vault en sus plataformas, a menudo asignando la bóveda cruda a una capa plata en una [Arquitectura medallón](../arquitectura-medallón/).

## Patrones relacionados

- [Esquema de estrella](../esquema-de-estrella/): la forma habitual de los data marts de información construidos encima de una bóveda; optimizado para las consultas, no para la integración.
- [Esquema de copo de nieve](../esquema-de-copo-de-nieve/): normaliza las dimensiones para el mantenimiento, mientras que Data Vault normaliza todo el modelo para la integración y la historia.
- [Dimensión de cambio lento](../dimensión-de-cambio-lento/): la historia de las dimensiones dentro de un data mart; un satélite de la bóveda es en la práctica historia de tipo 2 para todo.
- [Datos bitemporales](../datos-bitemporales/): agrega el tiempo efectivo de negocio a la historia por momento de carga de la bóveda.
- [Captura de datos de cambios](../captura-de-datos-de-cambios/): una fuente común para el área de preparación desde la que carga la bóveda.
- [Extraer, cargar, transformar](../extraer-cargar-transformar/): la bóveda cruda encaja en un flujo ELT, con las reglas de negocio aplicadas después dentro del almacén de datos.
- [Arquitectura medallón](../arquitectura-medallón/) y [Lakehouse de datos](../lakehouse-de-datos/): plataformas y capas donde a menudo se coloca una bóveda.

## Referencias y lecturas adicionales

- Dan Linstedt y Michael Olschimke, *Building a Scalable Data Warehouse with Data Vault 2.0*, Morgan Kaufmann, 2015.
- Hans Hultgren, *Modeling the Agile Data Warehouse with Data Vault*, 2012.
- Ralph Kimball y Margy Ross, *The Data Warehouse Toolkit*, 3.ª edición, Wiley, 2013. <https://www.kimballgroup.com/data-warehouse-business-intelligence-resources/books/data-warehouse-dw-toolkit/>
- W. H. Inmon, *Building the Data Warehouse*, 4.ª edición, Wiley, 2005. <https://www.wiley.com/en-us/Building+the+Data+Warehouse%2C+4th+Edition-p-9780764599446>
- Joe Reis y Matt Housley, *Fundamentals of Data Engineering*, O'Reilly, 2022. El capítulo 8 compara Inmon, Kimball y Data Vault.
- Data Vault Alliance, la organización de capacitación y comunidad fundada por Dan Linstedt. <https://datavaultalliance.com/>
- Wikipedia, «Data vault modeling». <https://en.wikipedia.org/wiki/Data_vault_modeling>
