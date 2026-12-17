---
title: Convención sobre configuración
slug: convención-sobre-configuración
category: principles
kind: principle
summary: Dale a cada decisión recurrente un valor por defecto sensato que la herramienta siga automáticamente, para que escribas configuración solo donde tu sistema se aparta de la norma.
aliases:
  - Programación por convención
  - CoC
  - Convention over Configuration
  - Coding by Convention
tags:
  - frameworks
  - defaults
  - developer-experience
  - productivity
related:
  - principio-de-la-mínima-sorpresa
  - configuración-externalizada
  - mapeo-de-metadatos
  - registro-activo
  - camino-dorado
  - codificación-rígida
  - mantenlo-simple
  - aplicación-de-doce-factores
---
# Convención sobre configuración

## Resumen

Convención sobre configuración (CoC, por sus siglas en inglés) dice que un framework o una herramienta debería decidir por ti las preguntas rutinarias, usando nombres, ubicaciones y valores por defecto que la mayoría de los proyectos elegiría de todos modos. Sigues la convención y obtienes el comportamiento gratis; escribes configuración solo para las partes de tu sistema que de verdad son distintas. La recompensa es menos código repetitivo, una incorporación más rápida y bases de código que se parecen entre sí. El precio es un comportamiento oculto que quienes llegan deben aprender y que puede sorprender a cualquiera que no conozca las reglas.

## Enunciado

> Decide el caso común una sola vez, codifícalo como un valor por defecto que la herramienta aplique automáticamente y exige configuración explícita solo para las desviaciones.

El principio tiene dos mitades, y ambas importan. La primera es que el valor por defecto existe y se aplica sin ceremonia: una clase llamada `Order` se mapea a una tabla llamada `orders` sin que nadie lo diga. La segunda es que el valor por defecto se puede sobrescribir localmente, en un solo lugar, cuando tu situación es inusual: una tabla heredada llamada `tbl_ord` recibe una línea de configuración, no una reescritura de la capa de mapeo.

## Origen

La frase se asocia sobre todo con David Heinemeier Hansson y [Ruby on Rails](https://en.wikipedia.org/wiki/Ruby_on_Rails), publicado en 2004. Rails la convirtió en un argumento de venta: los modelos se mapean a tablas en plural, los controladores se mapean a rutas URL, las vistas viven en directorios nombrados según sus controladores y los archivos de prueba se ubican en una estructura predecible. Hansson la puso después por escrito como uno de los pilares de «The Rails Doctrine» (2016), donde describe la meta como abrirse paso por la «jungla, cada vez más grande, de decisiones recurrentes» que enfrentan quienes construyen aplicaciones web, decisiones que «solo necesitan tomarse una vez».

La idea es más antigua que el nombre. Las herramientas de Unix dependían de ubicaciones convencionales de los archivos, Make tiene reglas integradas para compilar archivos `.c` en archivos `.o`, y JavaBeans usaba convenciones de nombres (`getX`, `setX`) para que las herramientas pudieran descubrir las propiedades sin descriptores explícitos. Apache Maven, publicado en la misma época que Rails, aplicó la idea a las compilaciones con su estructura de directorios estándar: pon el código fuente en `src/main/java` y las pruebas en `src/test/java`, y la compilación no necesita ninguna ruta. El concepto más amplio a menudo se llama [programación por convención](https://en.wikipedia.org/wiki/Convention_over_configuration).

Rails ganó su reputación en parte por contraste con los frameworks empresariales de Java de principios de los años 2000, donde los descriptores de despliegue de Enterprise JavaBeans y las primeras configuraciones de Spring y Hibernate exigían archivos XML grandes que repetían, entidad por entidad, hechos que cualquier lector habría podido adivinar. Las versiones posteriores de esos mismos frameworks adoptaron convenciones y anotaciones en abundancia, lo que dice algo de lo persuasivo que era el argumento.

## Explicación

La mayoría de las decisiones de software no son interesantes. Si la columna de la clave primaria se llama `id` u `order_id`, si las pruebas viven en `test/` o en `spec/`, si la ruta `/orders` la atiende un archivo llamado `orders.ts`: cada elección es defendible, ninguna es importante, y cada una cuesta tiempo cuando la gente tiene que tomarla, escribirla y mantenerla sincronizada. Multiplica por cientos de entidades y docenas de personas desarrollando, y la configuración se vuelve una parte considerable del código que mantienes.

Convención sobre configuración ataca ese coste de tres maneras.

- **Elimina decisiones.** Un equipo que acepta la convención nunca debate las trivialidades. El lema de Hansson para esto fue directo: no eres un copo de nieve hermoso y único.
- **Elimina texto.** El conocimiento «esta entidad vive en aquella tabla» existe una vez, en la convención, en lugar de una vez por entidad. Es una forma de [No te repitas](../no-te-repitas/) aplicada al cableado.
- **Crea un mapa compartido.** Cuando cada proyecto sigue la misma estructura, quien conoce un proyecto puede navegar el siguiente. Las convenciones también hacen posible más automatización: como `Person` se mapea a `people`, una asociación declarada como «has many people» puede encontrar la clase `Person` sin que se lo digan.

El principio no dice «nada de configuración». Dice que la configuración debería ser la excepción, para que cada línea configurada lleve información. Cuando un lector ve `table: "tbl_cust"`, esa línea significa algo: esta entidad es inusual. En un sistema donde cada entidad repite el nombre de su tabla, el único nombre inusual queda enterrado entre cien obvios.

Vale la pena separar este principio de dos vecinos. La [Configuración externalizada](../configuración-externalizada/) trata de *dónde* viven los valores específicos de cada despliegue (fuera del artefacto de compilación, en el entorno); no dice nada sobre cuántos valores deberías necesitar. El [Mapeo de metadatos](../mapeo-de-metadatos/) es la alternativa explícita: describes como datos el mapeo entre los objetos y el almacenamiento. Muchos frameworks los combinan, derivando los metadatos de las convenciones y dejándote sobrescribir piezas de forma explícita.

## Ejemplo

Aquí hay un pequeño auxiliar de persistencia para un sistema de gestión de pedidos. Deriva los nombres de tablas y columnas a partir de los nombres de las entidades y los campos, y acepta sobrescrituras solo para las entidades que rompen el patrón.

```typescript
export interface EntityOverrides {
  table?: string;
  primaryKey?: string;
  columns?: Readonly<Record<string, string>>;
}

export interface ResolvedMapping {
  entity: string;
  table: string;
  primaryKey: string;
  column(field: string): string;
}

// Conventions: PascalCase entity -> plural snake_case table, camelCase field -> snake_case column, key "id".
export const toSnakeCase = (name: string): string =>
  name
    .replace(/([a-z0-9])([A-Z])/g, "$1_$2")
    .replace(/([A-Z])([A-Z][a-z])/g, "$1_$2")
    .toLowerCase();

export const pluralize = (word: string): string => {
  if (/(s|x|z|ch|sh)$/.test(word)) return `${word}es`;
  if (/[^aeiou]y$/.test(word)) return `${word.slice(0, -1)}ies`;
  return `${word}s`;
};

export function resolveMapping(entity: string, overrides: EntityOverrides = {}): ResolvedMapping {
  const columns = overrides.columns ?? {};
  const primaryKey = overrides.primaryKey ?? "id";
  return {
    entity,
    table: overrides.table ?? pluralize(toSnakeCase(entity)),
    primaryKey,
    // The "id" field follows the primary key, so overriding the key needs one line, not two.
    column: (field) => columns[field] ?? (field === "id" ? primaryKey : toSnakeCase(field)),
  };
}

export function selectByIdSql<T extends object>(
  mapping: ResolvedMapping,
  fields: readonly (keyof T & string)[],
): string {
  const list = fields.map((f) => `${mapping.column(f)} AS "${f}"`).join(", ");
  return `SELECT ${list} FROM ${mapping.table} WHERE ${mapping.primaryKey} = $1`;
}
```

La mayoría de las entidades no necesita nada en absoluto. La única tabla heredada de un sistema de facturación más antiguo recibe tres líneas, y esas tres líneas son la única configuración del módulo, así que destacan.

```typescript
interface OrderLine { id: string; orderId: string; sku: string; quantity: number; unitPriceCents: number }
interface Customer { id: string; emailAddress: string; displayName: string }

const mappings = {
  OrderLine: resolveMapping("OrderLine"),
  Customer: resolveMapping("Customer", {
    table: "tbl_cust",                      // legacy schema, shared with the billing system
    primaryKey: "cust_no",
    columns: { emailAddress: "email" },
  }),
} as const;

console.log(selectByIdSql<OrderLine>(mappings.OrderLine, ["id", "orderId", "sku", "quantity"]));
// SELECT id AS "id", order_id AS "orderId", sku AS "sku", quantity AS "quantity" FROM order_lines WHERE id = $1

console.log(selectByIdSql<Customer>(mappings.Customer, ["id", "emailAddress"]));
// SELECT cust_no AS "id", email AS "emailAddress" FROM tbl_cust WHERE cust_no = $1

// Make the hidden rules visible: a dev command and a test both print what the conventions produced.
for (const m of Object.values(mappings)) {
  console.log(`${m.entity.padEnd(10)} -> ${m.table} (key: ${m.primaryKey})`);
}
```

Fíjate en el último bucle. Las convenciones ocultan decisiones, así que un buen sistema guiado por convenciones también ofrece una forma de preguntar «¿qué decidiste?». Rails tiene `rails routes`; este módulo tiene un volcado de una línea que una persona o una prueba de snapshot pueden revisar. Fíjate también en la pequeña regla de que el campo `id` sigue a la clave primaria configurada. Sin ella, sobrescribir la clave dejaría en silencio a `id` apuntando a una columna que no existe. Las convenciones interactúan entre sí de maneras como esta, y por eso merecen sus propias pruebas.

## Cuándo usarlo

- Construyes muchas cosas similares (entidades, endpoints, manejadores, trabajos) y la configuración por elemento mayormente repetiría lo obvio.
- Estás diseñando un framework, una plataforma interna o una plantilla de [Camino dorado](../camino-dorado/) que muchos equipos adoptarán, y la consistencia entre sus bases de código tiene un valor real.
- La velocidad de incorporación importa, y quieres que quienes llegan encuentren las cosas adivinando correctamente.
- Los valores por defecto reflejan un consenso genuino, así que la mayoría de quienes los usan nunca necesitará sobrescribirlos.
- Puedes ofrecer una salida de emergencia clara y local para los casos que difieren.

## Cuándo no usarlo

- El dominio no tiene un caso dominante. Si la mitad de tus usuarios sobrescribe el valor por defecto, no es una convención, es lanzar una moneda al aire con pasos extra.
- Los errores son caros y silenciosos. Las políticas de seguridad, la retención de datos y las reglas de facturación es mejor declararlas de forma explícita que inferirlas de un nombre de archivo.
- El sistema es pequeño y de vida corta, y la maquinaria de convenciones pesaría más que la configuración que ahorra.
- El comportamiento depende del entorno de despliegue. Esos valores pertenecen a la [Configuración externalizada](../configuración-externalizada/), no a reglas de nombres incrustadas en el código.
- Tu equipo no puede ver ni probar lo que decidieron las convenciones, así que los fallos aparecen como misterios y no como errores.

## Cómo aplicar el principio

Parte del uso real. Mira diez instancias existentes de lo que quieres automatizar y observa qué tienen en común. Codifica solo lo que de verdad es compartido; la [Regla de tres](../regla-de-tres/) es una guía razonable de cuándo tienes suficiente evidencia para elegir un valor por defecto.

Haz que la convención sea descubrible. Documéntala en un solo lugar, idealmente junto al código que la implementa. Ofrece un comando o una vista de depuración que liste la configuración efectiva, como hace el ejemplo.

Haz que las sobrescrituras sean locales y explícitas. Una sobrescritura debería vivir junto a lo que sobrescribe, con el mismo vocabulario que la convención. Evita los interruptores globales que cambian en silencio la convención para todo el mundo.

Falla en voz alta cuando una convención no coincide. Si un archivo de rutas no exporta nada utilizable, o un modelo no tiene una tabla correspondiente, lanza un error que nombre tanto la convención como lo que la rompió. Los respaldos silenciosos son donde los sistemas de convenciones se ganan su mala reputación.

Mantén estables las convenciones. Cambiar un valor por defecto es un cambio incompatible para cada proyecto que dependía de él sin decirlo, es decir, todos. Versiona el cambio, ofrece una ruta de migración y anúncialo.

## Mal uso y límites

El fallo más común es la «magia»: un comportamiento que ocurre por un nombre o una ubicación, sin un vínculo visible entre la causa y el efecto. Alguien renombra un archivo y una ruta desaparece. Un método llamado `before_save` se ejecuta en un momento que nadie del equipo sabe explicar. La cura no es abandonar las convenciones sino hacerlas observables y hacer ruidosas las violaciones. Las convenciones que sorprenden a la gente rompen el [Principio de la mínima sorpresa](../principio-de-la-mínima-sorpresa/); las buenas lo siguen, porque coinciden con lo que esperaría una persona razonable.

Un segundo fallo es una convención que codifica el gusto de un equipo en lugar de un consenso real. No ahorra tiempo, porque todo el mundo la sobrescribe, y agrega una capa más que depurar.

Una tercera es la incapacidad de desviarse. El mismo Hansson señala en la Rails Doctrine que la mayoría de las aplicaciones que vale la pena construir tienen alguna parte única, y que «lo difícil es saber cuándo apartarse de la convención». Un framework que hace dolorosa la desviación empuja a los equipos a hacer contorsiones, o a reimplementar el framework a un lado de sí mismo.

Por último, no confundas las convenciones con las constantes ocultas. Una convención es una regla documentada que se aplica de manera uniforme. Una URL literal enterrada en una función es [Codificación rígida](../codificación-rígida/), como sea que la llames.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Mucho menos código repetitivo y de cableado | El comportamiento depende de reglas que quien lee quizá no conozca |
| Estructura consistente entre proyectos y equipos | Renombrar y mover puede cambiar el comportamiento en silencio |
| Incorporación más rápida una vez que se aprenden las convenciones | Primer contacto más empinado para quienes no las han aprendido |
| Cada línea de configuración explícita señala algo inusual | Los sistemas inusuales pelean contra los valores por defecto |
| Hace posible más automatización construida sobre nombres predecibles | Cambiar una convención rompe a cada usuario implícito |

La tensión central está entre la explicitud y la economía. La configuración explícita es fácil de leer por separado y tediosa en volumen; las convenciones son económicas en volumen y opacas por separado. La salida es mantener pocas convenciones, ampliamente compartidas, documentadas, inspeccionables y ruidosas cuando se violan, y reservar la configuración explícita para los lugares donde tu sistema merece una segunda mirada.

## Patrones relacionados

- [Principio de la mínima sorpresa](../principio-de-la-mínima-sorpresa/): las buenas convenciones coinciden con lo que la gente ya espera; las malas sorprenden.
- [Configuración externalizada](../configuración-externalizada/): mantiene fuera del código los valores específicos de cada entorno; es complementaria y no rival.
- [Mapeo de metadatos](../mapeo-de-metadatos/): la alternativa explícita, que describe los mapeos como datos; a menudo se genera a partir de convenciones.
- [Registro activo](../registro-activo/): el patrón de persistencia alrededor del cual Rails construyó sus convenciones más conocidas.
- [Camino dorado](../camino-dorado/): un camino pavimentado a nivel de organización que depende de convenciones compartidas.
- [Aplicación de doce factores](../aplicación-de-doce-factores/): un conjunto de convenciones de despliegue que permite que las plataformas ejecuten aplicaciones con configuración mínima.
- [Codificación rígida](../codificación-rígida/): el antipatrón en el que se convierten las «convenciones» no documentadas y que no se pueden sobrescribir.
- [Mantenlo simple](../mantenlo-simple/): las convenciones simplifican el caso común; demasiadas hacen que el conjunto sea más difícil de entender.

## Referencias y lecturas adicionales

- David Heinemeier Hansson, «The Rails Doctrine», rubyonrails.org, 2016. <https://rubyonrails.org/doctrine>
- Wikipedia, «Convention over configuration». <https://en.wikipedia.org/wiki/Convention_over_configuration>
- Sam Ruby, Dave Thomas y David Heinemeier Hansson, *Agile Web Development with Rails*, Pragmatic Bookshelf (varias ediciones desde 2005).
- Ruby on Rails Guides, «Active Record Basics», sección sobre las convenciones de nombres. <https://guides.rubyonrails.org/active_record_basics.html>
- Apache Maven, «Introduction to the Standard Directory Layout». <https://maven.apache.org/guides/introduction/introduction-to-the-standard-directory-layout.html>
- Martin Fowler, *Patterns of Enterprise Application Architecture*, Addison-Wesley, 2002. Describe Active Record y Metadata Mapping, los dos polos entre los que se ubican las convenciones.
- Adam Wiggins, «The Twelve-Factor App». <https://12factor.net/>
