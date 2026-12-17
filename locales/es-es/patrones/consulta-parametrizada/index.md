---
title: Consulta parametrizada
slug: consulta-parametrizada
category: security
kind: pattern
summary: Envía a la base de datos la sentencia SQL y sus datos por separado, con marcadores de posición en la sentencia, para que los valores proporcionados por las personas usuarias nunca se puedan interpretar como SQL.
aliases:
  - Sentencia preparada
  - Variables ligadas
  - Parametrización de consultas
  - Parameterized Query
  - Prepared Statement
  - Bind Variables
  - Query Parameterization
tags:
  - sql-injection
  - injection
  - owasp
  - databases
related:
  - validación-de-entradas
  - codificación-de-salidas
  - objeto-de-consulta
  - repositorio
  - defensa-en-profundidad
  - principio-de-mínimo-privilegio
  - seguro-por-defecto
---
# Consulta parametrizada

## Resumen

Una consulta parametrizada mantiene fija en el código la forma de una sentencia SQL y le pasa a la base de datos los valores proporcionados por las personas usuarias como parámetros separados, marcados en la sentencia con marcadores de posición como `$1` o `?`. La base de datos primero analiza la sentencia y después liga los valores, así que un valor solo puede ser un valor. Es la defensa estándar y fiable contra la [inyección SQL](https://en.wikipedia.org/wiki/SQL_injection).

## También conocido como

Sentencia preparada (prepared statement; en sentido estricto, una sentencia que la base de datos analiza una vez y ejecuta muchas veces; la mayoría de las APIs de sentencias preparadas son parametrizadas), variables ligadas (bind variables, el término de Oracle), parametrización de consultas (query parameterization).

## Intención

Separar el código de los datos en el acceso a la base de datos, para que ninguna entrada, por muy elaborada que sea, pueda cambiar lo que hace una consulta.

## Problema

Imagina la pantalla de historial de pedidos en el back office de una tienda. Los agentes de soporte buscan por correo del cliente, filtran por estado y ordenan por fecha o por total. La primera implementación construye el SQL concatenando:

```typescript
const sql = "SELECT id, email, status, total_cents FROM orders WHERE email = '" + email +
  "' AND status = '" + status + "' ORDER BY " + sortColumn;
```

Funciona en la demo. Después, un cliente de apellido O'Brien no puede ver sus pedidos, porque el apóstrofo termina la literal de cadena y la consulta falla. Una persona curiosa escribe `' OR '1'='1` en el campo de correo y ve todos los pedidos del sistema. Alguien más intenta `'; UPDATE orders SET status = 'refunded' --`, y que eso se ejecute depende solo de si el driver permite varias sentencias por llamada. Una solicitud con `sortColumn=(SELECT password_hash FROM staff LIMIT 1)` sondea la base de datos a través de los mensajes de error.

El equipo intenta escapar las comillas con `replace(/'/g, "''")`. Eso arregla lo de O'Brien, y falla contra trucos con barras invertidas en algunas configuraciones de base de datos y conjuntos de caracteres multibyte, contra los campos numéricos donde no hay comillas de por medio, y contra la cláusula `ORDER BY`, donde escapar no ayuda en absoluto. Cada consulta nueva es otra oportunidad de olvidarlo.

## Contexto y fuerzas

- **SQL es un lenguaje, y concatenar construye programas.** Cualquier valor que se empalma en el texto pasa a formar parte del programa que compila la base de datos.
- **Escapar depende del contexto y es frágil.** Depende de la base de datos, de su conjunto de caracteres, de configuraciones del servidor como standard-conforming strings, y de si el valor está en una cadena, un número o un identificador.
- **Las consultas suelen ser dinámicas.** Las pantallas de búsqueda añaden filtros de forma condicional y dejan que las personas elijan el orden, lo que tienta a quienes desarrollan a volver a construir cadenas.
- **Algunas partes no pueden ser parámetros.** Los nombres de tablas, los nombres de columnas, las direcciones de orden y las palabras clave de SQL son estructura, no datos, y ningún marcador de posición puede sustituirlos.
- **El rendimiento y la corrección también importan.** Las bases de datos pueden guardar en caché el [plan de consulta](https://en.wikipedia.org/wiki/Query_plan) de una sentencia parametrizada, y los parámetros tipados evitan bugs de conversión con fechas y decimales.

## Solución

Escribe la sentencia SQL con marcadores de posición donde van los valores, y pásale los valores al driver como un array aparte. El driver envía a la base de datos el texto de la sentencia y los parámetros por separado (por ejemplo, en el protocolo de consulta extendido de PostgreSQL, como pasos distintos de análisis y ligado) o, en algunas bibliotecas cliente, los sustituye con el escape correcto para ese servidor exacto. De cualquier forma, la base de datos analiza la sentencia antes de ver los valores.

Para las partes de una consulta que no pueden ser parámetros, asocia las elecciones de la persona usuaria con una lista permitida fija de fragmentos SQL en el código. La persona elige una clave como `"newest"`; tu código la traduce a `created_at DESC`. El texto de la persona nunca llega a la cadena SQL.

Los participantes son:

- **Plantilla de la sentencia**: texto SQL con marcadores de posición, escrito por quienes desarrollan y fijo en tiempo de build, o construido solo a partir de fragmentos en el código.
- **Parámetros**: los valores, ligados por posición o por nombre, tipados por el driver.
- **Driver**: transporta la sentencia y los parámetros por separado, o los sustituye de forma segura.
- **Base de datos**: analiza y planifica la sentencia, y después la ejecuta con los valores ligados.
- **Lista permitida de identificadores**: asocia las elecciones de la persona usuaria con nombres de columnas, direcciones de orden y otros fragmentos estructurales conocidos.

Una consulta parametrizada es distinta de la [Codificación de salidas](../codificación-de-salidas/): codificar hace seguros los datos para incrustarlos en una sola cadena, mientras que parametrizar evita por completo la incrustación usando un canal separado. También es distinta de la [Validación de entradas](../validación-de-entradas/), que es una capa extra útil pero no puede ser la defensa principal, porque datos legítimos como O'Brien contienen metacaracteres de SQL. Y es de más bajo nivel que el [Objeto de consulta](../objeto-de-consulta/) o el [Repositorio](../repositorio/): esos organizan las consultas, y sus implementaciones deberían parametrizar por debajo.

## Estructura

```mermaid
sequenceDiagram
    participant App as Order search
    participant Driver as Database driver
    participant DB as PostgreSQL
    App->>Driver: text "... WHERE email = $1 AND status = ANY($2)", values [email, statuses]
    Driver->>DB: Parse (statement text only)
    DB-->>Driver: statement parsed
    Driver->>DB: Bind ($1, $2 as typed values)
    Driver->>DB: Execute
    DB-->>App: rows
```

La sentencia cruza la red antes que cualquier dato de las personas usuarias. Para cuando llegan los valores, la base de datos ya decidió qué partes de la sentencia son palabras clave, identificadores y operadores, así que una comilla o un punto y coma dentro de un valor es solo un carácter en una cadena. Los drivers que sustituyen los valores en el cliente comprimen estos pasos en un solo mensaje, pero la separación se mantiene en tu código.

## Ejemplo

El ejemplo usa una interfaz mínima de base de datos con la forma del popular cliente node-postgres (`query(text, values)` con marcadores `$1`, `$2`). Un pequeño constructor mantiene correcta la numeración de los marcadores cuando los filtros son opcionales, que es donde suele romperse la parametrización escrita a mano.

```typescript
interface Db {
  query<Row>(text: string, values: readonly unknown[]): Promise<{ rows: Row[] }>;
}

class SqlBuilder {
  private readonly parts: string[] = [];
  private readonly values: unknown[] = [];

  // Appends a fragment written in code; each "?" becomes the next $n placeholder.
  add(fragment: string, ...params: unknown[]): this {
    let i = 0;
    const text = fragment.replace(/\?/g, () => {
      if (i >= params.length) throw new Error(`Too few parameters for: ${fragment}`);
      this.values.push(params[i++]);
      return `$${this.values.length}`;
    });
    if (i !== params.length) throw new Error(`Too many parameters for: ${fragment}`);
    this.parts.push(text);
    return this;
  }

  build(): { text: string; values: readonly unknown[] } {
    return { text: this.parts.join(" "), values: [...this.values] };
  }
}

// Escape LIKE wildcards so a user's "%" matches a literal percent sign.
const likeContains = (term: string) => `%${term.replace(/[\\%_]/g, (c) => "\\" + c)}%`;

const SORTS = {
  newest: "created_at DESC, id DESC",
  oldest: "created_at ASC, id ASC",
  largest: "total_cents DESC, id DESC",
} as const;

type OrderStatus = "pending" | "paid" | "shipped" | "refunded";

interface OrderSearch {
  email?: string;
  statuses?: OrderStatus[];
  noteContains?: string;
  placedAfter?: Date;
  sort: keyof typeof SORTS;
  limit: number;
}

interface OrderRow { id: string; email: string; status: OrderStatus; total_cents: number; created_at: Date }

export async function searchOrders(db: Db, s: OrderSearch): Promise<OrderRow[]> {
  const q = new SqlBuilder().add("SELECT id, email, status, total_cents, created_at FROM orders WHERE true");

  if (s.email) q.add("AND lower(email) = lower(?)", s.email);
  if (s.statuses?.length) q.add("AND status = ANY(?::text[])", s.statuses);
  if (s.noteContains) q.add("AND internal_note LIKE ? ESCAPE '\\'", likeContains(s.noteContains));
  if (s.placedAfter) q.add("AND created_at >= ?", s.placedAfter);

  q.add(`ORDER BY ${SORTS[s.sort]}`); // structure from an allowlist, never from the request
  q.add("LIMIT ?", Math.min(Math.max(1, Math.trunc(s.limit)), 200));

  const { text, values } = q.build();
  const { rows } = await db.query<OrderRow>(text, values);
  return rows;
}
```

El gestor HTTP valida la forma de la solicitud y después llama a la búsqueda. Fíjate en que el correo hostil del problema pasa sin tocarse: simplemente no coincide con ninguna fila.

```typescript
declare const db: Db;

function parseSort(raw: string | null): keyof typeof SORTS {
  return raw !== null && Object.hasOwn(SORTS, raw) ? (raw as keyof typeof SORTS) : "newest";
}

async function handleOrderSearch(params: URLSearchParams): Promise<OrderRow[]> {
  return searchOrders(db, {
    email: params.get("email") ?? undefined,           // "' OR '1'='1" is just an odd email address
    statuses: params.getAll("status").filter((s): s is OrderStatus =>
      ["pending", "paid", "shipped", "refunded"].includes(s)),
    noteContains: params.get("note") ?? undefined,
    sort: parseSort(params.get("sort")),               // "(SELECT ...)" falls back to "newest"
    limit: Number(params.get("limit") ?? 50) || 50,
  });
}

// Produces:
// text:   SELECT ... WHERE true AND lower(email) = lower($1) AND status = ANY($2::text[])
//         ORDER BY created_at DESC, id DESC LIMIT $3
// values: ["' OR '1'='1", ["paid", "shipped"], 50]
```

Dos detalles son fáciles de pasar por alto. `= ANY($2)` pasa un array completo como un solo parámetro, lo que evita construir a mano `IN ($2, $3, $4, ...)`. Y los patrones de `LIKE` necesitan su propio escape de `%` y `_`, porque la parametrización protege la gramática de SQL, no el lenguaje de patrones dentro del valor. Un comodín ahí no es inyección, pero puede devolver resultados sorprendentes o hacer cara una búsqueda.

## Cuándo usarlo

- Cada vez que una consulta incluye un valor que no vino de una constante en tu código: datos de solicitudes, contenido de archivos, mensajes y valores leídos de tu propia base de datos.
- En procedimientos almacenados que construyen SQL dinámico por dentro; usa la ejecución parametrizada de la base de datos (por ejemplo, `EXECUTE ... USING` en PL/pgSQL o `sp_executesql` con parámetros en SQL Server).
- Con los constructores de consultas y los mapeadores objeto-relacionales (ORM), cuyas APIs normales parametrizan, sobre todo cuando bajas a sus salidas de emergencia de SQL crudo.
- Para otros lenguajes de consulta que ofrecen parámetros: Cypher, SPARQL, bibliotecas de LDAP con constructores de filtros y motores de búsqueda con consultas en plantilla.

## Cuándo no usarlo

- Para identificadores y palabras clave: los nombres de tablas, los nombres de columnas, las direcciones de orden y `LIMIT` en algunas bases de datos no pueden ser marcadores de posición. Usa una asociación con lista permitida, o la función del driver para entrecomillar identificadores en los nombres que vienen de tu propia configuración.
- Cuando la base de datos o el driver no admiten parámetros para un tipo de sentencia (algunos comandos DDL, por ejemplo). Evita la entrada de personas usuarias en esas sentencias, o valídala contra una lista permitida estricta.
- Como pretexto para saltarte la [Validación de entradas](../validación-de-entradas/). La parametrización detiene la inyección; no detiene una cantidad negativa ni una cadena de 10 MB.
- Como protección para la salida. Los datos guardados de forma segura mediante parámetros aún pueden llevar un script a una página HTML; codifícalos al renderizar.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Elimina por construcción la inyección SQL en cada valor parametrizado | No cubre identificadores, palabras clave ni estructura dinámica |
| Trata correctamente comillas, Unicode, fechas y datos binarios | Las consultas dinámicas necesitan un constructor para mantener en orden la numeración de los marcadores |
| Permite guardar en caché el plan de las sentencias que se ejecutan repetidamente | Las sentencias preparadas del lado del servidor pueden interactuar mal con los poolers de conexiones en modo transacción |
| Fácil de auditar: el texto SQL es estático y se puede buscar con grep | Los planes genéricos en caché pueden ser más lentos que los planes a medida con datos sesgados |
| Admitida por todos los drivers y ORM principales | Las salidas de emergencia de SQL crudo de los ORM reintroducen el riesgo si se usan mal |

La tensión central está entre las consultas dinámicas y la estructura fija. Las personas usuarias quieren búsquedas flexibles, y la flexibilidad empuja hacia construir cadenas SQL en tiempo de ejecución. Mantén la flexibilidad en la elección de fragmentos, todos escritos en el código, y mantén cada valor proporcionado por las personas usuarias en la lista de parámetros. Cuando un requisito parezca exigir texto de las personas usuarias en la estructura del SQL, ese requisito necesita una lista permitida, no una función de escape.

## Notas de implementación

- **Prohíbe concatenar cadenas en el SQL.** Las reglas de análisis estático y las listas de verificación de la revisión de código pueden marcar las plantillas literales o los `+` que se pasan a las funciones de consulta. En TypeScript, una plantilla etiquetada (el estilo que usan postgres.js y Slonik) que convierte cada interpolación en un parámetro hace que la forma segura sea la fácil.
- **Conoce el modo de tu driver.** Algunos drivers sustituyen los parámetros en el cliente con escape (por ejemplo, el `query` de mysql2), mientras otros usan ligado en el servidor (el `execute` de mysql2, node-postgres). Ambos son seguros si se usan bien; la sustitución en el cliente depende de que el driver conozca el conjunto de caracteres de la conexión.
- **Vigila las salidas de emergencia de los ORM.** La plantilla etiquetada `$queryRaw` de Prisma parametriza; `$queryRawUnsafe` no. Sequelize y TypeORM tienen pares parecidos. Haz que las formas inseguras sean raras y revisadas.
- **La inyección de segundo orden sigue siendo inyección.** Un valor leído de tu propia tabla y concatenado en otra consulta es tan peligroso como uno leído de una solicitud.
- **Combínala con el mínimo privilegio.** Dale a la cuenta de base de datos de la aplicación solo los derechos que necesita, para que un punto olvidado no pueda borrar tablas; ver el [Principio de mínimo privilegio](../principio-de-mínimo-privilegio/).
- **Prueba con valores hostiles.** Incluye O'Brien, comillas, puntos y comas, marcadores de comentario y caracteres comodín en tus datos de prueba.

## Usos conocidos

- El `PreparedStatement` de JDBC, el `SqlParameter` de ADO.NET, los marcadores de posición de la DB-API de Python y las sentencias preparadas de PDO en PHP son las interfaces estándar de base de datos en sus plataformas.
- node-postgres acepta `query(text, values)` con marcadores numerados; postgres.js y Slonik usan plantillas etiquetadas que convierten las interpolaciones en parámetros.
- El protocolo de consulta extendido de PostgreSQL separa los mensajes Parse, Bind y Execute a nivel de red.
- Los ORM como Hibernate, Entity Framework Core, el ORM de Django y ActiveRecord parametrizan las consultas que generan.

## Patrones relacionados

- [Validación de entradas](../validación-de-entradas/): una segunda capa que rechaza los sinsentidos; nunca un sustituto de los parámetros.
- [Codificación de salidas](../codificación-de-salidas/): el mismo objetivo para HTML y otras salidas de una sola cadena donde no existe un canal de datos separado.
- [Objeto de consulta](../objeto-de-consulta/): una forma de más alto nivel de construir consultas; su generación de SQL debería parametrizar por debajo.
- [Repositorio](../repositorio/): esconde las consultas detrás de una interfaz parecida a una colección, lo que mantiene el SQL parametrizado en un solo lugar.
- [Principio de mínimo privilegio](../principio-de-mínimo-privilegio/): limita el daño si se cuela una inyección.
- [Defensa en profundidad](../defensa-en-profundidad/): parámetros, validación, mínimo privilegio y monitorización juntos.
- [Seguro por defecto](../seguro-por-defecto/): bibliotecas cuya API más simple es la parametrizada.

## Referencias y lecturas adicionales

- OWASP Cheat Sheet Series, «SQL Injection Prevention Cheat Sheet». <https://cheatsheetseries.owasp.org/cheatsheets/SQL_Injection_Prevention_Cheat_Sheet.html>
- OWASP Cheat Sheet Series, «Query Parameterization Cheat Sheet». <https://cheatsheetseries.owasp.org/cheatsheets/Query_Parameterization_Cheat_Sheet.html>
- OWASP, «A03:2021 Injection», OWASP Top 10. <https://owasp.org/Top10/A03_2021-Injection/>
- MITRE, «CWE-89: Improper Neutralization of Special Elements used in an SQL Command ('SQL Injection')». <https://cwe.mitre.org/data/definitions/89.html>
- Documentación de node-postgres, «Queries». <https://node-postgres.com/features/queries>
- Justin Clarke y otros, *SQL Injection Attacks and Defense*, 2.ª edición, Syngress, 2012.
- Bobby Tables, «A guide to preventing SQL injection». <https://bobby-tables.com/>
- Wikipedia, «Prepared statement». <https://en.wikipedia.org/wiki/Prepared_statement>
- Wikipedia, «SQL injection». <https://en.wikipedia.org/wiki/SQL_injection>
