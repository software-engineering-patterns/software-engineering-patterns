---
title: Reflexión
slug: reflexión
category: architecture
kind: pattern
summary: Divide un sistema en un metanivel que describe su propia estructura y comportamiento y un nivel base que consulta esa descripción, para que el sistema pueda cambiarse a sí mismo en tiempo de ejecución mediante un protocolo definido.
aliases:
  - Implementación abierta
  - Arquitectura de metanivel
  - Reflection
  - Open Implementation
  - Meta-Level Architecture
tags:
  - posa
  - adaptability
  - metaprogramming
  - metaobject-protocol
related:
  - mapeo-de-metadatos
  - arquitectura-de-microkernel
  - interceptor
  - proxy
  - objeto-tipo
  - configurador-de-componentes
  - efecto-de-plataforma-interna
  - reflexión-del-agente
---
# Reflexión

## Resumen

El patrón arquitectónico Reflexión divide una aplicación en dos. El metanivel contiene metaobjetos que describen aspectos seleccionados del sistema, como las estructuras de tipos, el comportamiento de las llamadas o las reglas de persistencia. El nivel base contiene la lógica de la aplicación y hace su trabajo consultando esos metaobjetos en lugar de codificar de forma rígida los aspectos que describen. Un protocolo de metaobjetos (MOP, por sus siglas en inglés) es la interfaz controlada mediante la cual cambias los metaobjetos, y por lo tanto el comportamiento del sistema en ejecución, sin editar el código del nivel base.

## También conocido como

Implementación abierta, arquitectura de metanivel. Esta entrada es el patrón arquitectónico de POSA1. Está relacionado con la [programación reflexiva](https://en.wikipedia.org/wiki/Reflective_programming) como característica del lenguaje (que a menudo usa), y es distinto de ella, y no tiene nada que ver con el patrón de agentes [Reflexión del agente](../reflexión-del-agente/) para modelos de lenguaje grandes, donde un modelo critica su propia salida.

## Intención

Ofrecer un mecanismo para cambiar dinámicamente la estructura y el comportamiento de un sistema de software. Hacer que aspectos seleccionados del sistema sean conscientes de sí mismos y modificables mediante una interfaz bien definida, para que el sistema se pueda adaptar a requisitos nuevos sin recompilar ni hacer ediciones dispersas por el código.

## Problema

Imagina un producto de gestión de inventario que se vende a minoristas de productos muy distintos. Una librería quiere un campo ISBN con una regla de dígito verificador. Un tendero quiere una bandera de perecedero, una fecha de consumo preferente y una regla de que los artículos perecederos no se pueden almacenar sin ella. Una tienda de electrónica quiere números de serie, y quiere que cada cambio al precio de un artículo de alto valor se escriba en un registro de auditoría.

Si cada una de esas cosas es código, cada cliente nuevo significa un cambio de código, una publicación y una migración. El equipo de producto intentó con subclases (`BookProduct`, `GroceryProduct`) y se ahogó en combinaciones. Intentó con una columna JSON libre y perdió por completo la validación. El código de validación, de serialización, de auditoría y de los formularios de edición necesitaba saber qué campos tenía un producto, así que cada uno guardaba su propia copia de ese conocimiento, y las copias se desalinearon.

Lo que el sistema necesita es un solo lugar que describa la estructura de un producto y las políticas a su alrededor, una forma de que el código genérico lea esa descripción y una forma segura de cambiarla mientras el sistema está en ejecución.

## Contexto y fuerzas

- **Los requisitos cambian en dimensiones predecibles.** Los campos, las reglas de validación y las políticas transversales varían por cliente o con el tiempo; el flujo de trabajo central no.
- **Los cambios no deberían requerir una publicación.** La configuración por parte de quienes administran o de los inquilinos es un argumento de venta.
- **Muchas piezas de código necesitan el mismo conocimiento.** La validación, el almacenamiento, la interfaz de usuario y la auditoría preguntan todas «¿cómo es este tipo?».
- **Cambiar el sistema debe seguir siendo seguro.** La modificación sin restricciones en tiempo de ejecución puede corromper los datos o romper las invariantes.
- **La indirección cuesta rendimiento y claridad.** El código que le pregunta a un metaobjeto qué hacer es más lento y más difícil de leer que el código que simplemente lo hace.
- **No todo debería poder cambiarse.** Cuanto más abres, más difícil es razonar sobre el sistema.

## Solución

Haz explícitos como datos los aspectos variables del sistema, y construye las partes estables para que interpreten esos datos.

Los participantes son:

- **Metanivel**: un conjunto de metaobjetos. Cada uno encapsula información sobre un aspecto del sistema: la estructura de un tipo, el comportamiento de llamada de una función, un mapeo de persistencia, una política de transacciones. Juntos le dan al sistema un modelo de sí mismo, un proceso que a veces se llama reificación.
- **Nivel base**: la lógica de la aplicación. Está escrita contra los metaobjetos, así que su comportamiento sigue lo que sea que digan en ese momento. El código genérico de validación le pregunta al metaobjeto del tipo qué campos existen; la capa de invocación le pregunta al metaobjeto de comportamiento si debe auditar una llamada.
- **Protocolo de metaobjetos (MOP)**: la interfaz para inspeccionar y cambiar los metaobjetos. Es la única forma de modificar el metanivel, y verifica que cada cambio sea consistente antes de aplicarlo, y luego notifica a todo lo que depende de la forma anterior.

Normalmente aparecen juntos dos tipos de reflexión. La **reflexión estructural** describe qué son las cosas (tipos, campos, relaciones). La **reflexión conductual** describe cómo ocurren las cosas (invocación de métodos, persistencia, planificación). El término «protocolo de metaobjetos» viene del Common Lisp Object System, donde Gregor Kiczales y sus colegas permitieron que quienes programan cambiaran cómo funcionan las clases y el despacho de métodos mismos; ver [protocolo de metaobjetos](https://en.wikipedia.org/wiki/Metaobject_protocol).

## Estructura

```mermaid
flowchart TB
    Admin[Administrator or tenant setup] -->|change requests| MOP
    subgraph Meta["Meta level"]
        MOP[Metaobject protocol] --> TypeMeta[Type metaobjects]
        MOP --> CallMeta[Invocation metaobjects]
    end
    subgraph Base["Base level"]
        Validator[Generic validator] --> TypeMeta
        Store[Product store] --> TypeMeta
        Proxy[Service proxy] --> CallMeta
        Proxy --> Service[Inventory service]
    end
```

Quienes administran nunca tocan directamente el código del nivel base ni los metaobjetos; pasan por el MOP, que valida el cambio e incrementa una versión. Los componentes del nivel base leen los metaobjetos actuales en cada operación. Como el validador y el almacén leen el mismo metaobjeto de tipo, no pueden estar en desacuerdo sobre cómo es un producto. El proxy del servicio lee el metaobjeto de invocación para decidir qué políticas (la auditoría, por ejemplo) envuelven cada llamada.

## Ejemplo

El metanivel describe los tipos de producto y las políticas por operación. El MOP es el único que escribe.

```typescript
type FieldKind = "string" | "number" | "boolean" | "date";

interface FieldMeta {
  readonly name: string;
  readonly kind: FieldKind;
  readonly required: boolean;
  readonly check?: (value: unknown, record: Readonly<Record<string, unknown>>) => string | undefined;
}

interface TypeMeta {
  readonly typeName: string;
  readonly version: number;
  readonly fields: ReadonlyMap<string, FieldMeta>;
}

interface InvocationMeta {
  audited: boolean;
}

type MetaListener = (typeName: string, version: number) => void;

class MetaObjectProtocol {
  private readonly types = new Map<string, TypeMeta>();
  private readonly invocations = new Map<string, InvocationMeta>();
  private readonly listeners: MetaListener[] = [];

  defineType(typeName: string, fields: FieldMeta[]): void {
    if (this.types.has(typeName)) throw new Error(`Type ${typeName} already defined`);
    this.commit({ typeName, version: 1, fields: new Map(fields.map((f) => [f.name, f])) });
  }

  addField(typeName: string, field: FieldMeta): void {
    const current = this.type(typeName);
    if (current.fields.has(field.name)) throw new Error(`${typeName}.${field.name} exists`);
    // A new required field would invalidate stored records, so the MOP refuses it.
    if (field.required) throw new Error("New fields must be optional; backfill, then tighten");
    this.commit({ ...current, version: current.version + 1, fields: new Map([...current.fields, [field.name, field]]) });
  }

  setInvocationPolicy(operation: string, policy: InvocationMeta): void {
    this.invocations.set(operation, { ...policy });
  }

  type(typeName: string): TypeMeta {
    const meta = this.types.get(typeName);
    if (!meta) throw new Error(`Unknown type ${typeName}`);
    return meta;
  }

  invocation(operation: string): InvocationMeta {
    return this.invocations.get(operation) ?? { audited: false };
  }

  onChange(listener: MetaListener): void {
    this.listeners.push(listener);
  }

  private commit(meta: TypeMeta): void {
    this.types.set(meta.typeName, meta);
    for (const listener of this.listeners) listener(meta.typeName, meta.version);
  }
}
```

El nivel base nunca nombra un campo del producto. Les pregunta a los metaobjetos.

```typescript
type ProductRecord = Record<string, unknown> & { sku: string };

function validate(meta: TypeMeta, record: Readonly<Record<string, unknown>>): string[] {
  const errors: string[] = [];
  for (const field of meta.fields.values()) {
    const value = record[field.name];
    if (value === undefined || value === null) {
      if (field.required) errors.push(`${field.name} is required`);
      continue;
    }
    const ok =
      field.kind === "date" ? value instanceof Date && !Number.isNaN(value.getTime()) : typeof value === field.kind;
    if (!ok) errors.push(`${field.name} must be a ${field.kind}`);
    else {
      const problem = field.check?.(value, record);
      if (problem) errors.push(`${field.name}: ${problem}`);
    }
  }
  for (const key of Object.keys(record)) if (!meta.fields.has(key)) errors.push(`unknown field ${key}`);
  return errors;
}

class InventoryService {
  private readonly products = new Map<string, ProductRecord>();
  constructor(private readonly mop: MetaObjectProtocol) {}

  saveProduct(typeName: string, record: ProductRecord): void {
    const errors = validate(this.mop.type(typeName), record);
    if (errors.length) throw new Error(`Invalid ${typeName}: ${errors.join("; ")}`);
    this.products.set(record.sku, { ...record });
  }

  setPrice(sku: string, priceCents: number): void {
    const product = this.products.get(sku);
    if (!product) throw new Error(`Unknown SKU ${sku}`);
    product.priceCents = priceCents;
  }
}

// Behavioral reflection: a proxy consults invocation metaobjects on every call.
function reflective<T extends object>(target: T, serviceName: string, mop: MetaObjectProtocol, audit: (entry: string) => void): T {
  return new Proxy(target, {
    get(obj, prop, receiver) {
      const member = Reflect.get(obj, prop, receiver);
      if (typeof member !== "function" || typeof prop !== "string") return member;
      return (...args: unknown[]) => {
        if (mop.invocation(`${serviceName}.${prop}`).audited) audit(`${serviceName}.${prop}(${JSON.stringify(args)})`);
        return member.apply(obj, args);
      };
    },
  });
}
```

Aquí se configura el inquilino de un tendero y luego se cambia en tiempo de ejecución, sin publicar código:

```typescript
const mop = new MetaObjectProtocol();
mop.onChange((type, version) => console.log(`schema ${type} is now v${version}; refresh edit forms`));

mop.defineType("Product", [
  { name: "sku", kind: "string", required: true },
  { name: "name", kind: "string", required: true },
  { name: "priceCents", kind: "number", required: true, check: (v) => ((v as number) < 0 ? "cannot be negative" : undefined) },
  { name: "perishable", kind: "boolean", required: false },
]);

const service = reflective(new InventoryService(mop), "inventory", mop, (entry) => console.log("AUDIT", entry));
service.saveProduct("Product", { sku: "MILK-1L", name: "Whole milk 1 L", priceCents: 129, perishable: true });

// Later, the grocer asks for best-before dates and price auditing.
mop.addField("Product", {
  name: "bestBefore",
  kind: "date",
  required: false,
  check: (_v, record) => (record.perishable === true ? undefined : "only perishable items have a best-before date"),
});
mop.setInvocationPolicy("inventory.setPrice", { audited: true });

service.saveProduct("Product", { sku: "EGG-12", name: "Eggs, dozen", priceCents: 349, perishable: true, bestBefore: new Date("2027-01-04") });
service.setPrice("EGG-12", 379); // logs: AUDIT inventory.setPrice(["EGG-12",379])
```

Fíjate en que el MOP se negó a agregar un campo obligatorio. Cuidar la consistencia es la tarea principal del protocolo: es lo que separa una arquitectura reflexiva de un mapa de configuración global mutable.

## Cuándo usarlo

- El sistema debe adaptarse a tipos, campos o políticas nuevos por inquilino o por instalación, y puedes predecir qué aspectos varían.
- Varios componentes genéricos (validación, almacenamiento, formularios, auditoría, exportación) necesitan el mismo conocimiento estructural y deben mantenerse de acuerdo.
- Los cambios deben tener efecto en tiempo de ejecución, sin recompilar ni volver a desplegar.
- Estás construyendo un framework, una plataforma o una herramienta cuyos usuarios definen sus propios tipos, como un mapeador objeto-relacional, un constructor de formularios o un producto low-code.

## Cuándo no usarlo

- La variación es pequeña y se conoce de antemano. Unas cuantas clases o una [Estrategia](../estrategia/) son más claras y más rápidas.
- Tu equipo no puede invertir en herramientas (editores de esquemas, verificaciones de migración, visibilidad de los metaobjetos actuales). Sin ellas, nadie sabe qué hace el sistema en ejecución.
- Te tienta hacer todo configurable. Eso lleva al [Efecto de plataforma interna](../efecto-de-plataforma-interna/), una copia lenta y llena de errores del lenguaje de programación dentro de la aplicación.
- El rendimiento es crítico en una ruta caliente donde cuenta cada búsqueda, a menos que guardes en caché o compiles los metaobjetos.
- El tipado estático es tu red de seguridad principal. El código del nivel base que lee metaobjetos pierde la mayor parte de la verificación en tiempo de compilación.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| El comportamiento cambia en tiempo de ejecución sin ediciones de código ni publicaciones | Más difícil de leer: lo que hace el código depende de datos que están en otro sitio |
| Una sola descripción de la estructura que comparten todos los componentes genéricos | La verificación de tipos pasa del tiempo de compilación al tiempo de ejecución |
| Soporta muchos inquilinos o variantes desde una sola base de código | La indirección y las búsquedas cuestan rendimiento |
| El MOP da un solo lugar protegido para todos los cambios | Un MOP deficiente deja que cambios inconsistentes corrompan el sistema |
| Fomenta componentes genéricos y reutilizables en el nivel base | Depurar requiere inspeccionar tanto el código como los metaobjetos actuales |

La tensión central es la flexibilidad frente a la comprensibilidad. Cada aspecto que subes a los metaobjetos puede cambiar sin una publicación, y cada uno de ellos es algo que quien lee ya no puede aprender solo leyendo el código. Refleja solo las dimensiones que has visto cambiar más de una vez, mantén estricto el MOP y haz que el metanivel actual sea fácil de inspeccionar, versionar y comparar.

## Notas de implementación

- **Elige de forma deliberada los aspectos reflejados.** POSA1 aconseja definir primero un modelo de la aplicación, luego identificar qué aspectos varían en realidad y reificar solo esos.
- **Versiona los metaobjetos.** Guarda una versión con cada uno y con cada registro, para que puedas migrar los datos y revertir.
- **Mantén inmutables los metaobjetos** y reemplázalos al cambiar, como hace el ejemplo. Eso evita actualizaciones parciales vistas por operaciones concurrentes del nivel base.
- **Guarda en caché los artefactos derivados.** Compila los metaobjetos en validadores o consultas cuando cambian, en lugar de interpretarlos en cada llamada.
- **Conoce las herramientas de tu lenguaje.** En TypeScript, `Proxy` y `Reflect` te dan intercepción conductual; los decoradores y `reflect-metadata` adjuntan metadatos estáticos a las clases. Esos son mecanismos; el patrón es la separación en nivel base, metanivel y protocolo.
- **Prueba el protocolo.** Haz pruebas unitarias de que el MOP rechaza los cambios inconsistentes, y ejecuta pruebas basadas en propiedades de los componentes del nivel base contra metaobjetos generados al azar.

## Usos conocidos

- El protocolo de metaobjetos del Common Lisp Object System, descrito en *The Art of the Metaobject Protocol*, permite que los programas cambien cómo se comportan las clases, las instancias y las funciones genéricas.
- Los sistemas Smalltalk exponen las clases, los métodos y los contextos como objetos que los programas pueden inspeccionar y modificar.
- La API de reflexión de Java combinada con los proxies dinámicos sostiene frameworks como Spring e Hibernate, que leen las anotaciones como metadatos e interceptan las llamadas.
- Los mapeadores objeto-relacionales guardan los metadatos de mapeo en un metanivel y los usan para generar SQL, que es el patrón más acotado [Mapeo de metadatos](../mapeo-de-metadatos/).

## Patrones relacionados

- [Mapeo de metadatos](../mapeo-de-metadatos/): una aplicación enfocada de la misma idea al mapeo objeto-relacional.
- [Arquitectura de microkernel](../arquitectura-de-microkernel/): el otro enfoque de POSA1 para los sistemas adaptables; agrega comportamiento mediante plugins en lugar de describirlo con metaobjetos.
- [Interceptor](../interceptor/): una forma estructurada de conectar comportamiento al procesamiento de un framework, a menudo impulsada por metaobjetos conductuales.
- [Proxy](../proxy/): el mecanismo habitual para la reflexión conductual sobre las llamadas a métodos.
- [Objeto tipo](../objeto-tipo/): representa los tipos como objetos en tiempo de ejecución, el núcleo de la reflexión estructural.
- [Configurador de componentes](../configurador-de-componentes/): cambia qué componentes se ejecutan, mientras que Reflexión cambia cómo se comportan.
- [Efecto de plataforma interna](../efecto-de-plataforma-interna/): el antipatrón que espera a un diseño demasiado reflexivo.
- [Reflexión del agente](../reflexión-del-agente/): un patrón de modelos de lenguaje grandes sin relación que comparte el nombre.

## Referencias y lecturas adicionales

- Frank Buschmann, Regine Meunier, Hans Rohnert, Peter Sommerlad y Michael Stal, *Pattern-Oriented Software Architecture, Volume 1: A System of Patterns*, Wiley, 1996. El patrón Reflection aparece entre los sistemas adaptables. <https://www.wiley.com/en-us/Pattern+Oriented+Software+Architecture+Volume+1%3A+A+System+of+Patterns-p-9780471958697>
- Gregor Kiczales, Jim des Rivières y Daniel G. Bobrow, *The Art of the Metaobject Protocol*, MIT Press, 1991.
- Pattie Maes, «Concepts and Experiments in Computational Reflection», *OOPSLA '87 Conference Proceedings*, ACM, 1987.
- Brian Cantwell Smith, *Procedural Reflection in Programming Languages*, tesis doctoral, Massachusetts Institute of Technology, 1982.
- MDN Web Docs, «Proxy». <https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Proxy>
- MDN Web Docs, «Reflect». <https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Reflect>
- Wikipedia, «Metaobject». <https://en.wikipedia.org/wiki/Metaobject>
- Wikipedia, «Reflective programming». <https://en.wikipedia.org/wiki/Reflective_programming>
