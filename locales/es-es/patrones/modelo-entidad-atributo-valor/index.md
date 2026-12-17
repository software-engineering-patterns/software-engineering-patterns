---
title: Modelo entidad-atributo-valor
slug: modelo-entidad-atributo-valor
category: data
kind: pattern
summary: Guarda los atributos dispersos y abiertos como filas de (entidad, atributo, valor) en lugar de como columnas, cambiando la simplicidad de las consultas y la integridad por flexibilidad de esquema.
aliases:
  - EAV
  - Esquema abierto
  - Modelo vertical de base de datos
  - Modelo objeto-atributo-valor
  - Entity-Attribute-Value Model
  - Open schema
  - Vertical database model
  - Object-attribute-value model
tags:
  - relational-databases
  - schema-design
  - sparse-data
  - metadata-driven
related:
  - lob-serializado
  - herencia-de-tabla-única
  - herencia-de-tabla-por-clase
  - herencia-de-tabla-concreta
  - persistencia-políglota
  - desnormalización
---
# Modelo entidad-atributo-valor

## Resumen

El modelo entidad-atributo-valor (EAV) guarda los datos como filas estrechas de tres partes: qué entidad, qué atributo y qué valor. Añadir un atributo nuevo significa insertar una fila en una tabla de metadatos, no alterar una tabla. Encaja bien con los atributos dispersos, que cambian rápido y que definen las personas usuarias, y es famoso por usarse mal: como esquema de propósito general renuncia a los tipos, las restricciones y las consultas simples, que es por lo que Bill Karwin lo incluye entre sus antipatrones de SQL.

## También conocido como

EAV, esquema abierto (open schema), modelo vertical de base de datos (vertical database model), modelo objeto-atributo-valor (object-attribute-value model) y, en los sistemas clínicos, el «modelado en filas» de las observaciones. Una variante con metadatos de clases y relaciones se llama EAV/CR.

## Intención

Permitir que una base de datos relacional guarde entidades cuyo conjunto de atributos es grande, disperso y definido en tiempo de ejecución, moviendo las definiciones de los atributos del esquema a los datos, mientras se conservan suficientes metadatos (tipos, valores permitidos, banderas de obligatorio) para validar y presentar esos atributos.

## Problema

Operas un marketplace en línea. Un portátil tiene tamaño de pantalla, RAM, CPU y duración de batería. Una camiseta tiene talla, color, tela y corte. Una bicicleta tiene tamaño de cuadro, diámetro de rueda y número de velocidades. Las personas que gestionan las categorías añaden categorías nuevas cada semana y quieren añadir atributos («frecuencia de actualización» para los monitores, «piel vegana» para los zapatos) sin esperar una migración de base de datos y un despliegue.

El diseño relacional obvio, una columna por atributo en una tabla `product`, termina con cientos de columnas, casi todas nulas para cualquier fila dada. Una tabla por categoría es más limpia pero significa una migración cada vez que a alguien de categorías se le ocurre una idea, y una búsqueda entre categorías se convierte en una unión sobre docenas de tablas. Los sistemas clínicos enfrentan la misma forma a mayor escala: hay decenas de miles de posibles análisis de laboratorio y observaciones, y cualquier visita de un paciente registra un puñado.

Necesitas guardar atributos que el esquema no conoce de antemano, y aun así permitir que la gente filtre los productos por «RAM de al menos 16 GB».

## Contexto y fuerzas

- **Dispersión.** El espacio de atributos posibles es grande; cada entidad usa un subconjunto pequeño. Una tabla con una columna por atributo está llena de [nulos](https://en.wikipedia.org/wiki/Null_(SQL)).
- **Ritmo de cambio.** Aparecen atributos nuevos con frecuencia, definidos por personas expertas en el dominio en lugar de por personas desarrolladoras.
- **Infraestructura relacional.** El resto del sistema (pedidos, inventario, informes) vive en una base de datos relacional con transacciones, y también quieres ahí los datos de los productos.
- **Integridad.** Todavía quieres tipos, campos obligatorios y valores permitidos, que una definición de columna te habría dado gratis.
- **Coste de las consultas.** Reconstruir una entidad, o filtrar por varios atributos, requiere pivotar las filas de vuelta en columnas.
- **Informes.** Quienes analizan y las herramientas de inteligencia de negocio esperan una columna por atributo.

## Solución

Divide los datos en tres tipos de tablas:

- **Tabla de entidades.** Una fila por cosa (producto, visita de paciente), con los atributos que tiene toda entidad como columnas normales: identificador, categoría, fecha de creación.
- **Tabla de atributos (metadatos).** Una fila por definición de atributo: código, etiqueta, tipo de dato, unidad, valores permitidos, si es obligatorio y a qué categoría se aplica.
- **Tabla de valores.** Una fila por entidad y atributo que tenga un valor: id de la entidad, id del atributo y el valor.

El valor es la parte difícil. Una sola columna `TEXT` pierde los tipos y hace que `ORDER BY` y los filtros por rango estén mal. La corrección habitual es una columna con tipo por cada tipo de dato (`value_text`, `value_number`, `value_date`, `value_boolean`) con una comprobación de que exactamente una esté asignada, o una tabla de valores por tipo de dato.

Las aplicaciones nunca dejan que las personas usuarias escriban nombres de atributo arbitrarios; cada valor hace referencia a un atributo definido, y la aplicación valida los valores contra los metadatos del atributo. Este enfoque dirigido por metadatos es lo que separa un diseño EAV disciplinado, como en los sistemas clínicos descritos por Prakash Nadkarni y sus colegas, del antipatrón del que advierte Karwin, donde una tabla `(entity, attr_name, value)` con nombres de texto libre reemplaza en silencio el esquema.

Mantén el EAV en los bordes. Los atributos que tiene toda entidad, y cualquier cosa por la que unas, filtres o agregues constantemente, pertenecen a columnas reales.

## Estructura

```mermaid
erDiagram
    CATEGORY ||--o{ PRODUCT : classifies
    CATEGORY ||--o{ ATTRIBUTE_DEFINITION : defines
    PRODUCT ||--o{ PRODUCT_ATTRIBUTE_VALUE : has
    ATTRIBUTE_DEFINITION ||--o{ PRODUCT_ATTRIBUTE_VALUE : types
    PRODUCT {
        uuid id PK
        text category_id FK
        text name
        int price_cents
    }
    ATTRIBUTE_DEFINITION {
        int id PK
        text category_id FK
        text code
        text data_type
        bool required
    }
    PRODUCT_ATTRIBUTE_VALUE {
        uuid product_id FK
        int attribute_id FK
        text value_text
        float value_number
        bool value_boolean
        date value_date
    }
```

`PRODUCT` guarda lo que tiene todo producto. `ATTRIBUTE_DEFINITION` dice qué atributos puede usar cada categoría y de qué tipo es cada uno. `PRODUCT_ATTRIBUTE_VALUE` guarda una fila por producto y atributo, con el valor en la columna que coincide con el tipo del atributo. La clave primaria de la tabla de valores es `(product_id, attribute_id)`, así que un producto no puede tener dos valores para un atributo.

## Ejemplo

El esquema en PostgreSQL:

```sql
CREATE TABLE attribute_definition (
  id          serial PRIMARY KEY,
  category_id text NOT NULL REFERENCES category(id),
  code        text NOT NULL,
  label       text NOT NULL,
  data_type   text NOT NULL CHECK (data_type IN ('string', 'number', 'boolean', 'date')),
  required    boolean NOT NULL DEFAULT false,
  allowed     text[],
  UNIQUE (category_id, code)
);

CREATE TABLE product_attribute_value (
  product_id    uuid NOT NULL REFERENCES product(id) ON DELETE CASCADE,
  attribute_id  int  NOT NULL REFERENCES attribute_definition(id),
  value_text    text,
  value_number  double precision,
  value_boolean boolean,
  value_date    date,
  PRIMARY KEY (product_id, attribute_id),
  CHECK (num_nonnulls(value_text, value_number, value_boolean, value_date) = 1)
);
CREATE INDEX ON product_attribute_value (attribute_id, value_number);
CREATE INDEX ON product_attribute_value (attribute_id, value_text);
```

La capa de aplicación valida contra los metadatos, escribe los valores con tipo, reconstruye las entidades y construye las consultas de filtrado. Fíjate en que cada filtro añade una unión.

```typescript
type DataType = "string" | "number" | "boolean" | "date";
type AttributeValue = string | number | boolean | Date;

interface AttributeDefinition {
  id: number;
  code: string;
  label: string;
  dataType: DataType;
  required: boolean;
  allowed: string[] | null;
}

interface Db {
  query<T>(sql: string, params?: unknown[]): Promise<T[]>;
  transaction<T>(work: (tx: Db) => Promise<T>): Promise<T>;
}

const COLUMN: Record<DataType, string> = {
  string: "value_text",
  number: "value_number",
  boolean: "value_boolean",
  date: "value_date",
};

export class AttributeValidationError extends Error {}

export class ProductAttributeStore {
  constructor(private readonly db: Db) {}

  async definitions(categoryId: string): Promise<Map<string, AttributeDefinition>> {
    const rows = await this.db.query<AttributeDefinition>(
      `SELECT id, code, label, data_type AS "dataType", required, allowed
         FROM attribute_definition WHERE category_id = $1`,
      [categoryId],
    );
    return new Map(rows.map((d) => [d.code, d]));
  }

  async setAttributes(productId: string, categoryId: string, values: Record<string, AttributeValue>): Promise<void> {
    const defs = await this.definitions(categoryId);
    for (const def of defs.values()) {
      if (def.required && values[def.code] === undefined) {
        throw new AttributeValidationError(`${def.label} is required`);
      }
    }
    await this.db.transaction(async (tx) => {
      for (const [code, value] of Object.entries(values)) {
        const def = defs.get(code);
        if (!def) throw new AttributeValidationError(`Unknown attribute "${code}" for ${categoryId}`);
        checkType(def, value);
        const column = COLUMN[def.dataType];
        await tx.query(
          `INSERT INTO product_attribute_value (product_id, attribute_id, ${column})
           VALUES ($1, $2, $3)
           ON CONFLICT (product_id, attribute_id) DO UPDATE
             SET value_text = EXCLUDED.value_text, value_number = EXCLUDED.value_number,
                 value_boolean = EXCLUDED.value_boolean, value_date = EXCLUDED.value_date`,
          [productId, def.id, value],
        );
      }
    });
  }

  async getAttributes(productId: string): Promise<Record<string, AttributeValue>> {
    const rows = await this.db.query<{
      code: string;
      value_text: string | null;
      value_number: number | null;
      value_boolean: boolean | null;
      value_date: Date | null;
    }>(
      `SELECT d.code, v.value_text, v.value_number, v.value_boolean, v.value_date
         FROM product_attribute_value v
         JOIN attribute_definition d ON d.id = v.attribute_id
        WHERE v.product_id = $1`,
      [productId],
    );
    const result: Record<string, AttributeValue> = {};
    for (const r of rows) {
      result[r.code] = r.value_text ?? r.value_number ?? r.value_boolean ?? (r.value_date as Date);
    }
    return result;
  }

  /** Every filter becomes one more join against the value table. */
  async findProducts(
    categoryId: string,
    filters: { code: string; op: "=" | "<" | "<=" | ">" | ">="; value: AttributeValue }[],
  ): Promise<string[]> {
    const defs = await this.definitions(categoryId);
    const params: unknown[] = [categoryId];
    const joins = filters.map((f, i) => {
      const def = defs.get(f.code);
      if (!def) throw new AttributeValidationError(`Unknown attribute "${f.code}"`);
      checkType(def, f.value);
      params.push(def.id, f.value);
      const a = params.length - 1;
      return `JOIN product_attribute_value v${i}
                ON v${i}.product_id = p.id AND v${i}.attribute_id = $${a}
               AND v${i}.${COLUMN[def.dataType]} ${f.op} $${a + 1}`;
    });
    const rows = await this.db.query<{ id: string }>(
      `SELECT p.id FROM product p ${joins.join("\n")} WHERE p.category_id = $1`,
      params,
    );
    return rows.map((r) => r.id);
  }
}

function checkType(def: AttributeDefinition, value: AttributeValue): void {
  const ok =
    (def.dataType === "string" && typeof value === "string") ||
    (def.dataType === "number" && typeof value === "number" && Number.isFinite(value)) ||
    (def.dataType === "boolean" && typeof value === "boolean") ||
    (def.dataType === "date" && value instanceof Date);
  if (!ok) throw new AttributeValidationError(`${def.label} must be a ${def.dataType}`);
  if (def.allowed && !def.allowed.includes(String(value))) {
    throw new AttributeValidationError(`${def.label} must be one of ${def.allowed.join(", ")}`);
  }
}
```

Usándolo desde un servicio de catálogo:

```typescript
declare const db: Db;
const attributes = new ProductAttributeStore(db);

await attributes.setAttributes("6f1c0e2a-8d4b-4c55-9a51-2d0c1b7e9f10", "laptops", {
  screen_inches: 14,
  ram_gb: 16,
  cpu_family: "arm",
  touchscreen: false,
});

const matches = await attributes.findProducts("laptops", [
  { code: "ram_gb", op: ">=", value: 16 },
  { code: "screen_inches", op: "<=", value: 14 },
]);
```

El código de validación es el precio del EAV hecho visible: todo lo que un tipo de columna, `NOT NULL` y una restricción `CHECK` habrían hecho cumplir ahora es lógica de aplicación, y cualquier escritor que se salte esta clase se salta las reglas. La consulta de filtrado es el otro precio: dos filtros significan dos uniones contra la misma tabla grande, y diez filtros significan diez.

## Cuándo usarlo

- El conjunto de atributos es grande y disperso, y la mayoría de las entidades usan pocos atributos: especificaciones de productos en muchas categorías, observaciones clínicas, resultados de laboratorio, metadatos de sensores.
- Las personas expertas en el dominio, no las desarrolladoras, definen los atributos nuevos, y necesitan hacerlo sin migraciones de esquema.
- De todos modos necesitas metadatos a nivel de atributo (etiquetas, unidades, valores permitidos, orden de visualización) para dirigir formularios y filtros generados.
- Necesitas auditoría o historia por valor, donde una fila por valor es una unidad natural para las marcas de tiempo y la autoría.
- Tu base de datos carece de un buen tipo de documento, o las regulaciones exigen que los atributos sean filas direccionables y auditables de forma individual.

## Cuándo no usarlo

- Los atributos se conocen en tiempo de diseño y cambian unas cuantas veces al año. Usa columnas y migraciones; consulta [Migraciones de base de datos versionadas](../migraciones-de-base-de-datos-versionadas/).
- La variación sigue un conjunto pequeño y estable de subtipos. Usa [Herencia de tabla única](../herencia-de-tabla-única/), [Herencia de tabla por clase](../herencia-de-tabla-por-clase/) o [Herencia de tabla concreta](../herencia-de-tabla-concreta/).
- Tu base de datos tiene un buen tipo de columna de documento como `jsonb` de PostgreSQL con indexación. Un [LOB serializado](../lob-serializado/) o una columna JSON con un esquema en el código de aplicación suele ser más simple y más rápido.
- Las reglas de integridad de datos importan más que la flexibilidad: claves foráneas desde los valores de atributos, unicidad entre entidades o restricciones entre atributos.
- La carga de trabajo principal es analítica. Pivotar los datos EAV para cada informe es lento y propenso a errores; cárgalos primero en una tabla ancha o un [Esquema de estrella](../esquema-de-estrella/).

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Atributos nuevos sin cambios de esquema | Los tipos, `NOT NULL`, las claves foráneas y las restricciones `CHECK` se mueven al código de aplicación |
| Almacenamiento proporcional a los valores presentes, no a los atributos posibles | Leer una entidad significa muchas filas; filtrar por N atributos significa N uniones |
| Los metadatos pueden dirigir formularios, validación y facetas de búsqueda | Las consultas son difíciles de escribir, de optimizar y de entregar a quienes analizan |
| La auditoría y la historia por valor encajan de forma natural | El planificador de consultas tiene malas estadísticas sobre una tabla que mezcla todos los atributos |
| Funciona en cualquier base de datos relacional | Es fácil deslizarse hacia el antipatrón: nombres de atributo de texto libre, valores sin tipo, todo el dominio en una tabla |

La tensión central está entre la flexibilidad del esquema y todo lo que el esquema te da gratis. Cada garantía que proporciona una definición de columna (un tipo, una restricción, un índice con sentido, una consulta legible) tiene que reconstruirse a mano en un diseño EAV, y cada persona desarrolladora que escribe una consulta contra él tiene que conocer las reglas reconstruidas. Vale la pena pagar ese coste cuando los atributos de verdad son datos, definidos y cambiados por el negocio en tiempo de ejecución. No vale la pena pagarlo para evitar escribir migraciones. Hoy una columna JSON con tipos suele ser el mejor punto medio, y el EAV se gana su lugar sobre todo donde importan los metadatos por valor, la auditoría o la portabilidad.

## Notas de implementación

- **Usa columnas de valor con tipo,** o una tabla de valores por tipo. Una sola columna de texto hace que las comparaciones numéricas y la ordenación estén mal.
- **Nunca aceptes directamente nombres de atributo de las personas usuarias.** Resuélvelos siempre mediante la tabla de definiciones de atributos, por id, como hace el ejemplo.
- **Indexa para los filtros que ofreces:** `(attribute_id, value_number)` y `(attribute_id, value_text)` permiten que el planificador encuentre rápido las entidades por el valor de un atributo.
- **Pivota para las lecturas.** Construye una vista ancha materializada, o un índice de búsqueda como Elasticsearch u OpenSearch, para las páginas de listado y la búsqueda por facetas, y conserva el EAV como el sistema de registro.
- **Los diseños híbridos funcionan bien.** Los atributos comunes como columnas, los dispersos en EAV o JSON. El catálogo de Magento hace esto con atributos estáticos en la tabla de entidades.
- **Versiona los metadatos.** Cambiar el tipo o los valores permitidos de un atributo necesita una migración de los valores existentes, igual que la necesitaría un cambio de columna.
- **Prueba el validador como probarías un esquema.** Valores obligatorios faltantes, tipos equivocados, códigos desconocidos y valores fuera de la lista permitida.

## Usos conocidos

- Magento (Adobe Commerce) guarda los atributos del catálogo y de los clientes en tablas EAV divididas por tipo de dato.
- OpenMRS, el sistema de historias clínicas de código abierto, registra las observaciones clínicas como filas de concepto y valor.
- La plataforma de investigación clínica i2b2 guarda los hechos en una tabla central de observaciones con clave por paciente, concepto y tiempo.
- WordPress guarda metadatos arbitrarios de publicaciones y de personas usuarias en las tablas de clave y valor `wp_postmeta` y `wp_usermeta`.

## Patrones relacionados

- [LOB serializado](../lob-serializado/): guarda los atributos flexibles como un documento serializado por entidad; las columnas JSON de hoy son su sucesor y la alternativa habitual al EAV.
- [Herencia de tabla única](../herencia-de-tabla-única/): gestiona la variación entre unos cuantos subtipos conocidos con columnas que admiten nulos.
- [Herencia de tabla por clase](../herencia-de-tabla-por-clase/): una tabla por subtipo; mejor cuando los subtipos son estables.
- [Herencia de tabla concreta](../herencia-de-tabla-concreta/): una tabla completa por subtipo concreto, una opción cuando los subtipos rara vez comparten consultas.
- [Persistencia políglota](../persistencia-políglota/): pone los datos de atributos flexibles en un almacén de documentos en lugar de forzarlos en filas relacionales.
- [Desnormalización](../desnormalización/): pivotar las filas EAV en modelos de lectura anchos es un paso de desnormalización deliberado.

## Referencias y lecturas adicionales

- Bill Karwin, *SQL Antipatterns, Volume 1: Avoiding the Pitfalls of Database Programming*, Pragmatic Bookshelf, 2022, capítulo «Entity-Attribute-Value». <https://pragprog.com/titles/bksap1/sql-antipatterns-volume-1/>
- Wikipedia, «Entity-attribute-value model». <https://en.wikipedia.org/wiki/Entity%E2%80%93attribute%E2%80%93value_model>
- Prakash M. Nadkarni, *Metadata-driven Software Systems in Biomedicine: Designing Systems that Can Adapt to Changing Knowledge*, Springer, 2011.
- Valentin Dinu y Prakash Nadkarni, «Guidelines for the effective use of entity-attribute-value modeling for biomedical databases», *International Journal of Medical Informatics*, 2007.
- Prakash M. Nadkarni et al., «Organization of heterogeneous scientific data using the EAV/CR representation», *Journal of the American Medical Informatics Association*, 1999.
- Martin Fowler, *Patterns of Enterprise Application Architecture*, Addison-Wesley, 2002, «Serialized LOB» y los patrones de mapeo de herencia, para las alternativas.
- Documentación de PostgreSQL, «JSON Types». <https://www.postgresql.org/docs/current/datatype-json.html>
- Documentación de PostgreSQL, «hstore». <https://www.postgresql.org/docs/current/hstore.html>
