---
title: LOB serializado
slug: lob-serializado
category: enterprise-application
kind: pattern
summary: Guarda un grafo de objetos serializándolo en un solo objeto grande, de texto o binario, almacenado en una columna de la fila del dueño.
aliases:
  - Objeto grande serializado
  - Columna JSON
  - Columna de documento
  - Serialized LOB
  - Serialized Large Object
  - JSON Column
  - Document Column
tags:
  - object-relational-mapping
  - persistence
  - serialization
  - relational-databases
related:
  - valor-incrustado
  - mapeo-dependiente
  - mapeo-de-clave-foránea
  - modelo-entidad-atributo-valor
  - persistencia-políglota
  - objeto-de-valor
  - expandir-y-contraer
  - mapeador-de-datos
---
# LOB serializado

## Resumen

El LOB serializado guarda todo un grupo de objetos en una sola columna de la base de datos. En lugar de repartir una estructura anidada entre muchas tablas, el mapeador la [serializa](https://en.wikipedia.org/wiki/Serialization) en un solo objeto grande (LOB, por sus siglas en inglés), ya sea binario (un [BLOB](https://en.wikipedia.org/wiki/Binary_large_object)) o de texto (un [CLOB](https://en.wikipedia.org/wiki/Character_large_object), o hoy normalmente una columna JSON), y lo deserializa al cargar. Renuncias a poder consultar el interior de la estructura con SQL simple a cambio de un esquema y un mapeador mucho más simples.

## También conocido como

Objeto grande serializado (Serialized large object). En las bases de datos relacionales modernas, la forma común es una columna JSON (`jsonb` en PostgreSQL, `JSON` en MySQL), a veces llamada columna de documento.

## Intención

Persistir un grafo de objetos complejo, profundamente anidado o irregular que la aplicación siempre lee y escribe como unidad, sin mapear cada una de sus clases a tablas.

## Problema

Un producto de inteligencia de negocios permite que cada persona usuaria construya cuadros de mando. Un cuadro de mando tiene filas; cada fila tiene paneles; cada panel tiene un tipo (gráfico, tabla, mosaico de KPI, nota de texto) y configuraciones específicas del tipo: un gráfico tiene una métrica, una agrupación, una ventana de tiempo y una lista de colores de series; una nota de texto tiene Markdown; un mosaico de KPI tiene umbrales. Los paneles pueden contener grupos de pestañas anidados con más paneles dentro. Quienes gestionan el producto añaden un tipo de panel nuevo cada pocas semanas.

Mapear esto a tablas es un suplicio. Necesitas `dashboard_rows`, `dashboard_panels`, una forma de guardar las configuraciones específicas de cada tipo (un mapeo de herencia por cada tipo de panel, o una tabla dispersa de columnas que admiten nulos), una clave foránea autorreferenciada para los grupos de pestañas anidados, columnas de orden por todas partes y una migración por cada tipo de panel nuevo. Cargar un cuadro de mando requiere media docena de consultas o un join enorme, y guardarlo implica comparar un árbol.

Mientras tanto, la aplicación nunca le hace a la base de datos una pregunta sobre los paneles. Nadie ejecuta «encuentra todos los mosaicos de KPI con un umbral rojo mayor que 90». Las únicas operaciones son «carga el cuadro de mando 42» y «guarda el cuadro de mando 42». Toda esa estructura relacional no aportaría nada.

## Contexto y fuerzas

- **La estructura es un árbol o un grafo que pertenece a una entidad.** Sus partes no tienen vida fuera del dueño.
- **La estructura es irregular y cambia a menudo.** Distintos tipos de nodos llevan distintos campos, y aparecen tipos nuevos con regularidad.
- **Se lee y se escribe completa.** Ninguna consulta, informe o join necesita mirar dentro.
- **Las migraciones de esquema son caras.** Cada cambio a un mapeo de una tabla por nodo toca el esquema de la base de datos, a menudo en producción.
- **Los datos opacos son difíciles de trabajar.** Por defecto, los datos dentro del LOB no pueden restringirse, indexarse ni unirse con joins, y el análisis ad hoc se vuelve más difícil.
- **Los formatos serializados sobreviven al código.** Los datos escritos por el código del año pasado todavía deben cargarse con las clases de este año.

## Solución

Elige una entidad dueña con su propia tabla e identidad. Añade una sola columna LOB a esa tabla. Al guardar, el mapeador del dueño serializa el grafo dependiente en esa columna; al cargar, lee la columna y reconstruye el grafo.

Prefiere un formato de texto que controles (normalmente JSON) sobre la serialización binaria nativa de un lenguaje. El texto es legible al depurar, sobrevive a las actualizaciones de lenguajes y bibliotecas, y puede consultarse parcialmente en bases de datos que lo entienden. Los formatos binarios nativos (la serialización de Java, `BinaryFormatter` de .NET, `pickle` de Python) atan los datos guardados a la disposición de las clases, se rompen cuando se renombran clases y, en varios casos, son peligrosos de deserializar desde fuentes no fiables.

Escribe una versión de esquema explícita dentro de los datos serializados, y actualiza las versiones antiguas al leerlas. Eso te da un camino de migración sin tocar el esquema de la base de datos.

Mantén fuera del LOB todo lo que otros objetos referencien. Si un panel hace referencia a una definición de métrica guardada que otros cuadros de mando también usan, guarda dentro del LOB el ID de la métrica, no una copia de la métrica. De lo contrario, obtienes datos duplicados que se desincronizan, y un objeto dentro del LOB nunca puede ser el destino de una clave foránea.

Participantes:

- **Dueño** (`Dashboard`), una entidad guardada en una fila normal con su propia clave y las columnas por las que necesites consultar.
- **Grafo serializado** (filas, paneles, configuraciones), datos simples sin código de persistencia.
- **Mapeador del dueño**, que serializa, deserializa, valida y actualiza versiones.

## Estructura

```mermaid
flowchart LR
  subgraph Memory["In memory"]
    D["Dashboard<br/>id, ownerId, title"]
    L["Layout v2"]
    R1["Row"]
    P1["ChartPanel"]
    P2["KpiPanel"]
    P3["TabGroup"]
    P4["TextPanel"]
    D --> L --> R1
    R1 --> P1
    R1 --> P2
    R1 --> P3 --> P4
  end
  subgraph Row["dashboards row"]
    C["id | owner_id | title | updated_at | layout (jsonb)"]
  end
  Mapper["DashboardMapper<br/>serialize, validate, upgrade"]
  Memory -- "JSON.stringify" --> Mapper
  Mapper -- "one column" --> Row
  Row -- "parse + upgrade" --> Mapper
```

Los datos consultables del dueño (dueño, título, fecha de actualización) viven en columnas ordinarias, porque la aplicación lista y filtra los cuadros de mando por ellos. Todo lo que está debajo del nodo de disposición es un solo valor JSON en una sola columna. El mapeador es el único lugar que sabe de versiones.

## Ejemplo

La disposición es una unión discriminada de tipos de panel. El mapeador valida la estructura al cargar y actualiza las disposiciones de la versión 1, que guardaban una lista plana de paneles, a la versión 2, que agrupa los paneles en filas.

```typescript
interface Sql {
  query<T>(text: string, params?: readonly unknown[]): Promise<T[]>;
}

type Panel =
  | { kind: "chart"; metricId: string; groupBy: string; windowDays: number }
  | { kind: "kpi"; metricId: string; warnAt: number; alertAt: number }
  | { kind: "text"; markdown: string }
  | { kind: "tabs"; tabs: { title: string; panels: Panel[] }[] };

interface LayoutV2 {
  version: 2;
  rows: { heightPx: number; panels: Panel[] }[];
}

interface LayoutV1 {
  version: 1;
  panels: Panel[]; // flat list, one panel per row
}

class Dashboard {
  constructor(
    readonly id: string,
    readonly ownerId: string,
    public title: string,
    public layout: LayoutV2,
    readonly updatedAt: Date,
  ) {}

  addRow(...panels: Panel[]): void {
    this.layout = { ...this.layout, rows: [...this.layout.rows, { heightPx: 320, panels }] };
  }

  // Referenced metrics live in their own table; the LOB only holds their IDs.
  metricIds(): Set<string> {
    const ids = new Set<string>();
    const visit = (p: Panel): void => {
      if (p.kind === "chart" || p.kind === "kpi") ids.add(p.metricId);
      if (p.kind === "tabs") p.tabs.forEach((t) => t.panels.forEach(visit));
    };
    this.layout.rows.forEach((r) => r.panels.forEach(visit));
    return ids;
  }
}

function isPanel(x: unknown): x is Panel {
  if (typeof x !== "object" || x === null || !("kind" in x)) return false;
  const p = x as Record<string, unknown>;
  switch (p.kind) {
    case "chart": return typeof p.metricId === "string" && typeof p.windowDays === "number";
    case "kpi": return typeof p.metricId === "string" && typeof p.alertAt === "number";
    case "text": return typeof p.markdown === "string";
    case "tabs": return Array.isArray(p.tabs) && p.tabs.every((t: { panels?: unknown }) => Array.isArray(t.panels) && t.panels.every(isPanel));
    default: return false;
  }
}

function upgrade(raw: unknown): LayoutV2 {
  const doc = raw as { version?: number; panels?: unknown[]; rows?: { heightPx: number; panels: unknown[] }[] };
  if (doc.version === 1 && Array.isArray(doc.panels) && doc.panels.every(isPanel)) {
    return { version: 2, rows: (doc as LayoutV1).panels.map((p) => ({ heightPx: 320, panels: [p] })) };
  }
  if (doc.version === 2 && Array.isArray(doc.rows) && doc.rows.every((r) => r.panels.every(isPanel))) {
    return doc as LayoutV2;
  }
  throw new Error(`Unreadable layout version ${String(doc.version)}`);
}

type DashboardRow = { id: string; owner_id: string; title: string; layout: unknown; updated_at: Date };

class DashboardMapper {
  constructor(private readonly db: Sql) {}

  async find(id: string): Promise<Dashboard | undefined> {
    const [row] = await this.db.query<DashboardRow>(
      "SELECT id, owner_id, title, layout, updated_at FROM dashboards WHERE id = $1",
      [id],
    );
    if (!row) return undefined;
    // The driver parses jsonb for us; we still validate and upgrade it.
    return new Dashboard(row.id, row.owner_id, row.title, upgrade(row.layout), row.updated_at);
  }

  async save(d: Dashboard): Promise<Date> {
    const rows = await this.db.query<{ updated_at: Date }>(
      `UPDATE dashboards
          SET title = $2, layout = $3::jsonb, updated_at = now()
        WHERE id = $1 AND updated_at = $4
        RETURNING updated_at`,
      [d.id, d.title, JSON.stringify(d.layout), d.updatedAt],
    );
    if (rows.length === 0) throw new Error(`Dashboard ${d.id} was modified elsewhere; reload and retry`);
    return rows[0].updated_at;
  }
}

// Usage: add an on-call row to an existing dashboard.
export async function addOnCallRow(db: Sql, dashboardId: string): Promise<void> {
  const mapper = new DashboardMapper(db);
  const dashboard = await mapper.find(dashboardId);
  if (!dashboard) throw new Error(`No dashboard ${dashboardId}`);

  dashboard.addRow(
    { kind: "kpi", metricId: "open-incidents", warnAt: 3, alertAt: 5 },
    { kind: "chart", metricId: "p95-latency", groupBy: "service", windowDays: 7 },
    { kind: "text", markdown: "Escalate via the **#oncall** channel." },
  );
  await mapper.save(dashboard);
}
```

Reescribir toda la columna en cada guardado es justamente la idea: el mapeador nunca compara el árbol. Las disposiciones de la versión 1 se actualizan en memoria al leerlas y se escriben como versión 2 la próxima vez que se guarda el cuadro de mando, así que los datos desactualizados migran de forma perezosa. La verificación de `updated_at` hace que las ediciones concurrentes fallen de forma ruidosa en lugar de que una persona usuaria sobrescriba en silencio la disposición de otra. Y `metricIds()` muestra en acción la única regla de referencias cruzadas: las métricas se comparten, así que el LOB guarda solo sus IDs.

## Cuándo usarlo

- Una estructura pertenece a una sola entidad y siempre se carga y se guarda con ella: disposiciones de cuadros de mando, definiciones de formularios, grafos de flujos de trabajo, preferencias de las personas usuarias, árboles de reglas de precios.
- La estructura es irregular o polimórfica, y un mapeo de una tabla por nodo necesitaría muchas tablas dispersas.
- La forma evoluciona más rápido de lo que quieres ejecutar migraciones de esquema.
- Necesitas una instantánea inmutable, como el contenido exacto del carrito y el desglose de precios en el momento del pago, guardada para auditoría y nunca editada.
- La base de datos ofrece un tipo JSON, así que todavía puedes añadir índices o restricciones específicos más adelante si un campo se vuelve importante.

## Cuándo no usarlo

- Necesitas consultar, unir o agregar regularmente sobre campos dentro de la estructura. Mapea esos campos a columnas ([Valor incrustado](../valor-incrustado/)) o a tablas ([Mapeo dependiente](../mapeo-dependiente/)).
- Otras entidades necesitan referenciar partes de la estructura. Nada puede tener una clave foránea hacia el interior de un blob; usa [Mapeo de clave foránea](../mapeo-de-clave-foránea/).
- La estructura contiene datos compartidos que deben mantenerse consistentes, como nombres de clientes o precios de productos. Las copias dentro de muchos LOBs se van separando.
- Varias personas usuarias editan de forma concurrente distintas partes de la misma estructura. Reescribir toda la columna convierte cada edición en un conflicto potencial.
- Recurres a él para evitar diseñar un esquema para datos de negocio centrales. Ese camino suele llevar a los mismos problemas que el [Modelo entidad-atributo-valor](../modelo-entidad-atributo-valor/): tipado débil, ninguna integridad y informes dolorosos.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Una columna reemplaza muchas tablas; el mapeador son unas cuantas líneas. | El SQL simple no puede ver el interior sin operadores JSON específicos de la base de datos. |
| Cargar y guardar todo un grafo es una lectura y una escritura. | Sin claves foráneas, sin restricciones check y poca verificación de tipos dentro del LOB. |
| Las estructuras irregulares y polimórficas encajan de forma natural. | Cada guardado reescribe el valor completo, incluso para un cambio de un solo campo. |
| Los cambios de forma necesitan código, no migraciones de esquema. | Los datos serializados antiguos deben actualizarse con código para siempre, o migrarse en bloque. |
| Fácil de guardar como instantánea y versionar como documento inmutable. | Los datos compartidos copiados en el LOB se desactualizan; la identidad dentro del LOB se pierde. |

La tensión central es la flexibilidad contra las garantías de la base de datos. El LOB serializado saca la estructura del esquema y la mete en el código de la aplicación, lo que abarata los cambios y acelera la carga, y deja a la base de datos ciega a todo lo que hay dentro de la columna. Esa ceguera está bien para datos que solo lee la aplicación dueña. Se convierte en un coste serio cuando los informes, otros servicios o las reglas de integridad necesitan mirar dentro, así que elige la frontera con cuidado y mantén los datos consultables en columnas reales junto al LOB.

## Notas de implementación

- **Prefiere JSON u otro formato documentado** sobre la serialización nativa de objetos. Los formatos binarios nativos de los lenguajes se rompen con los cambios de clases y pueden ser un riesgo de seguridad; OWASP advierte sobre deserializar datos no fiables.
- **Versiona cada documento.** Un campo `version` y una función de actualización por versión cuestan poco y te ahorran adivinar después. Combina las actualizaciones perezosas con una reescritura masiva ocasional para que las versiones antiguas desaparezcan con el tiempo, de forma parecida a [Expandir y contraer](../expandir-y-contraer/) para columnas.
- **Valida al leer.** Trata el JSON guardado como entrada no fiable; un validador de esquemas o una guarda de tipos detecta pronto las filas corruptas o editadas a mano.
- **Promueve campos cuando aparezcan consultas.** Si un campo empieza a aparecer en cláusulas `WHERE`, cópialo a una columna real (o a una columna generada, en las bases de datos que las admiten) e indexalo.
- **Cuida el tamaño.** Las bases de datos guardan los valores grandes fuera de la fila (PostgreSQL lo llama TOAST), lo que hace que los LOBs muy grandes sean más lentos de leer y actualizar. Mantén los documentos en kilobytes, no en megabytes.
- **Usa a propósito el soporte JSON de la base de datos.** Los índices y operadores de `jsonb` pueden rescatar una consulta ocasional, pero si dependes mucho de ellos, una base de datos de documentos podría convenirte más; consulta [Persistencia políglota](../persistencia-políglota/).

## Usos conocidos

- Los tipos `json` y `jsonb` de PostgreSQL, el tipo `JSON` de MySQL y las funciones JSON de SQLite se usan mucho para guardar grafos de objetos serializados dentro de filas relacionales.
- Los métodos `serialize` y `store` de Active Record de Ruby on Rails persisten hashes y objetos en una sola columna de texto o JSON.
- Entity Framework Core puede mapear tipos propios a una columna JSON con `ToJson` desde la versión 7.
- Hibernate 6 admite mapear tipos incrustables y de colección a columnas JSON con `@JdbcTypeCode(SqlTypes.JSON)`.

## Patrones relacionados

- [Valor incrustado](../valor-incrustado/): aplana un valor pequeño en columnas tipadas; úsalo cuando necesites consultar los campos.
- [Mapeo dependiente](../mapeo-dependiente/): mapea las hijas con dueño a su propia tabla, manteniéndolas consultables a costa de más código de mapeo.
- [Mapeo de clave foránea](../mapeo-de-clave-foránea/): necesario para todo lo que otras entidades deban referenciar.
- [Objeto de valor](../objeto-de-valor/): los grafos serializados son más fáciles de gestionar cuando sus partes son valores inmutables.
- [Modelo entidad-atributo-valor](../modelo-entidad-atributo-valor/): otra forma de escapar de un esquema fijo, con intercambios distintos y a menudo peores.
- [Persistencia políglota](../persistencia-políglota/): cuando la mayoría de tus datos tienen forma de documento, un almacén de documentos puede ser un mejor hogar.
- [Expandir y contraer](../expandir-y-contraer/): la disciplina de migración de esquemas que reflejan las actualizaciones de versión dentro del LOB.
- [Mapeador de datos](../mapeador-de-datos/): el mapeador del dueño realiza la serialización.

## Referencias y lecturas adicionales

- Martin Fowler, *Patterns of Enterprise Application Architecture*, Addison-Wesley, 2002. La fuente del patrón. <https://martinfowler.com/books/eaa.html>
- Martin Fowler, «Serialized LOB», Catalog of Patterns of Enterprise Application Architecture. <https://martinfowler.com/eaaCatalog/serializedLOB.html>
- Martin Fowler, «EmbeddedDocument», bliki de martinfowler.com. Sobre cómo gestionar documentos JSON que pasan a través de una aplicación. <https://martinfowler.com/bliki/EmbeddedDocument.html>
- Documentación de PostgreSQL, «JSON Types». <https://www.postgresql.org/docs/current/datatype-json.html>
- Documentación de PostgreSQL, «TOAST». <https://www.postgresql.org/docs/current/storage-toast.html>
- Ruby on Rails API, «ActiveRecord::AttributeMethods::Serialization::ClassMethods». <https://api.rubyonrails.org/classes/ActiveRecord/AttributeMethods/Serialization/ClassMethods.html>
- OWASP, «Deserialization Cheat Sheet». <https://cheatsheetseries.owasp.org/cheatsheets/Deserialization_Cheat_Sheet.html>
- Martin Kleppmann, *Designing Data-Intensive Applications*, O'Reilly, 2017. El capítulo 4 trata los formatos de codificación y la evolución de esquemas.
- Wikipedia, «Serialization». <https://en.wikipedia.org/wiki/Serialization>
