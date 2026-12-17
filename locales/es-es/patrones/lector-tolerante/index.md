---
title: Lector tolerante
slug: lector-tolerante
category: microservices
kind: pattern
summary: Lee solo las partes de un mensaje o una respuesta que de verdad necesitas, ignora todo lo demás y haz la menor cantidad posible de supuestos sobre su estructura, para que el proveedor pueda evolucionar sin romperte.
aliases:
  - Tolerant Reader
tags:
  - api-evolution
  - integration
  - serialization
  - microservices
  - compatibility
related:
  - principio-de-robustez
  - contratos-dirigidos-por-el-consumidor
  - objeto-de-transferencia-de-datos
  - versionado-de-api
  - expandir-y-contraer
  - capa-anticorrupción
  - lenguaje-publicado
  - transferencia-de-estado-transportada-por-eventos
---
# Lector tolerante

## Resumen

Un lector tolerante es un consumidor de un servicio o de un mensaje que extrae solo los campos que necesita, ignora los campos que no reconoce, tolera los datos opcionales faltantes y evita depender de estructura incidental como el orden de los campos o la profundidad del anidamiento. Los proveedores pueden entonces agregar campos, agregar valores de enums y reorganizar partes no relacionadas de una carga útil sin coordinar una publicación con cada consumidor. Toda la tolerancia vive en una pieza pequeña de código, así que el resto del consumidor trabaja con objetos limpios y tipados.

## Intención

Desacoplar a un consumidor de las partes de la interfaz de un proveedor que no usa, para que los cambios que el proveedor hace para otros consumidores, o por sus propias razones, no lo rompan.

## Problema

Tu servicio de almacén se suscribe a los eventos `ProductUpdated` del servicio de catálogo. Al almacén le importan cuatro cosas: el SKU, el peso, las dimensiones y si el artículo es peligroso. El evento del catálogo tiene cuarenta campos, porque marketing, búsqueda y precios también lo consumen.

El equipo del almacén generó tipos de TypeScript a partir del JSON Schema del catálogo y validó cada evento entrante contra ese esquema, rechazando todo lo que no coincidiera exactamente. Se sentía riguroso. Luego el equipo del catálogo agregó un campo `sustainabilityRating` para el sitio de marketing. El validador de esquemas en el almacén, configurado para rechazar propiedades desconocidas, empezó a fallar con cada evento. Los productos dejaron de actualizarse en el almacén, y las listas de preparación de pedidos salieron con pesos desactualizados durante seis horas. Una semana después el equipo del catálogo agregó un nuevo valor de `category`, `"refurbished"`, y el `switch` exhaustivo sobre la categoría en el almacén lanzaba un error con cada producto reacondicionado, aunque el almacén nunca usaba la categoría para nada importante.

Ninguno de los dos cambios rompía la compatibilidad en ningún sentido razonable. El almacén se rompió porque leía mucho más de la carga útil de lo que necesitaba, y la leía mucho más estrictamente de lo que requería su propia lógica. Esa rigidez acopló al almacén con cada decisión que tomaba el equipo del catálogo, incluidas las que tomaba para otros consumidores.

## Contexto y fuerzas

- **Los proveedores sirven a muchos consumidores.** Cada consumidor usa un subconjunto distinto de la interfaz, y el proveedor la cambia para cubrir las necesidades de todos.
- **Las publicaciones coordinadas son caras.** Si cada adición requiere que cada consumidor actualice primero, el despliegue independiente, una promesa central de los microservicios, desaparece.
- **La rigidez atrapa errores reales.** Un campo requerido faltante o un importe mal formado es un problema genuino que quieres detectar, no tapar.
- **Los enlaces generados son cómodos.** La generación de código a partir de un esquema ahorra tecleo, y tiende a atarte al esquema completo.
- **Las malas lecturas silenciosas son peligrosas.** Tolerar todo puede convertir un error del proveedor en datos corruptos en tu sistema.
- **Aparecerán valores desconocidos.** Los enums crecen. Si tu código no puede representar «un valor que no he visto», se caerá cuando llegue uno.

## Solución

Escribe el código de lectura del consumidor para que dependa de lo menos posible de la carga útil, y concentra ese código en un solo lugar.

- **Lee solo lo que usas.** Extrae los campos específicos que necesita tu lógica. Ignora el resto sin quejarte, y no valides campos que nunca lees.
- **Ignora los campos desconocidos.** Las propiedades adicionales nunca deben causar un fallo.
- **Haz supuestos estructurales mínimos.** No dependas del orden de los campos, de las posiciones en los arrays ni de una ruta de anidamiento que no necesitas. El ejemplo original de Martin Fowler prefiere una búsqueda XPath como `//order` sobre una ruta completa como `/order-history/order-list/order`.
- **Pon valores por defecto a lo opcional.** Cuando falta un campo opcional, usa un valor por defecto sensato elegido por el consumidor.
- **Modela lo desconocido.** Mapea los valores de enum no reconocidos a un caso explícito `"unknown"` u `"other"` que tu lógica gestione a propósito.
- **Sé estricto con aquello de lo que dependes.** Si falta o está mal formado un campo que tu lógica requiere, falla de forma ruidosa para ese mensaje. La tolerancia se aplica a lo que no necesitas, no a los datos corruptos que sí necesitas.
- **Envuélvelo en un solo lugar.** Pon el lector detrás de un [Objeto de transferencia de datos](../objeto-de-transferencia-de-datos/) o de una pequeña función de mapeo, para que el resto del código vea un tipo de dominio limpio y nunca toque cargas útiles en bruto.

Los participantes son:

- **Proveedor**: el servicio o el publicador de eventos, que es dueño de la interfaz y la hace evolucionar.
- **Carga útil**: el cuerpo de la respuesta o el mensaje, que puede contener mucho más de lo que necesita cualquier consumidor.
- **Lector tolerante**: la única capa de mapeo del consumidor, que extrae, pone valores por defecto y valida los campos que usa este consumidor.
- **Modelo del consumidor**: la estructura pequeña y tipada con la que trabaja el resto del consumidor.

El lector tolerante es la aplicación del lado del consumidor del [Principio de robustez](../principio-de-robustez/) («sé liberal en lo que aceptas»), acotada y hecha más segura: sé liberal con lo que ignoras y estricto con lo que usas. Está relacionado con la [Capa anticorrupción](../capa-anticorrupción/), y es distinto de ella. Una capa anticorrupción traduce un modelo ajeno a tus propios conceptos y protege tu diseño; un lector tolerante protege tu capacidad de despliegue al no preocuparse por los cambios en los campos que no usas. Una buena capa anticorrupción normalmente se construye con lectores tolerantes.

## Estructura

```mermaid
flowchart LR
    P[Catalog service] -->|ProductUpdated, 40 fields| R
    subgraph Warehouse service
        R[Tolerant reader] -->|4 fields, typed| M[WarehouseProduct]
        M --> L[Slotting and pick logic]
    end
    R -.->|ignores| X[marketing, search, pricing fields]
```

El proveedor publica una carga útil grande. El lector tolerante del almacén es el único código que la toca. Escoge cuatro campos, aplica valores por defecto, mapea los valores desconocidos, rechaza el mensaje solo si uno de esos cuatro es inutilizable y le entrega un objeto pequeño y tipado a la lógica del dominio. Los campos agregados para otros consumidores pasan de largo sin tocarse.

## Ejemplo

El lector de abajo usa unas cuantas funciones auxiliares pequeñas en lugar de una biblioteca de esquemas, para que las reglas de tolerancia sean visibles. Maneja un renombramiento de campo en curso (el proveedor está pasando de `weightGrams` a `shipping.weightGrams`), clases de peligro desconocidas y dimensiones opcionales faltantes.

```typescript
// warehouse/catalog/product-reader.ts
export type HazardClass = "none" | "flammable" | "lithium-battery" | "aerosol" | "unknown";

export interface WarehouseProduct {
  sku: string;
  weightGrams: number;
  dimensionsMm: { length: number; width: number; height: number } | null;
  hazard: HazardClass;
}

export class UnreadableMessageError extends Error {
  constructor(public readonly field: string, detail: string) {
    super(`cannot read ${field}: ${detail}`);
    this.name = "UnreadableMessageError";
  }
}

type Json = Record<string, unknown>;

function isObject(value: unknown): value is Json {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

// Follow a path; return undefined if any step is missing.
function at(source: unknown, ...path: string[]): unknown {
  let current: unknown = source;
  for (const key of path) {
    if (!isObject(current)) return undefined;
    current = current[key];
  }
  return current;
}

function firstPresent(...candidates: unknown[]): unknown {
  return candidates.find((c) => c !== undefined && c !== null);
}

function positiveNumber(value: unknown): number | undefined {
  const n = typeof value === "string" && value.trim() !== "" ? Number(value) : value;
  return typeof n === "number" && Number.isFinite(n) && n > 0 ? n : undefined;
}

const KNOWN_HAZARDS = new Set<HazardClass>(["none", "flammable", "lithium-battery", "aerosol"]);

export function readProductUpdated(message: unknown): WarehouseProduct {
  // Required: without these the warehouse cannot act, so fail this message loudly.
  const sku = at(message, "sku");
  if (typeof sku !== "string" || sku.trim() === "") {
    throw new UnreadableMessageError("sku", "missing or empty");
  }

  // Accept both the old and the new location while the provider migrates.
  const weightGrams = positiveNumber(
    firstPresent(at(message, "shipping", "weightGrams"), at(message, "weightGrams")),
  );
  if (weightGrams === undefined) {
    throw new UnreadableMessageError("weightGrams", `unusable for ${sku}`);
  }

  // Optional: absent or partial dimensions mean "unknown", not an error.
  const dims = firstPresent(at(message, "shipping", "dimensionsMm"), at(message, "dimensionsMm"));
  const length = positiveNumber(at(dims, "length"));
  const width = positiveNumber(at(dims, "width"));
  const height = positiveNumber(at(dims, "height"));
  const dimensionsMm =
    length !== undefined && width !== undefined && height !== undefined ? { length, width, height } : null;

  // Enums grow. An unrecognized value becomes "unknown", which slotting treats conservatively.
  const rawHazard = at(message, "hazard", "class") ?? "none";
  const hazard: HazardClass =
    typeof rawHazard === "string" && KNOWN_HAZARDS.has(rawHazard as HazardClass)
      ? (rawHazard as HazardClass)
      : "unknown";

  return { sku: sku.trim(), weightGrams, dimensionsMm, hazard };
}
```

El manejador de mensajes usa el lector y nada más toca el evento en bruto:

```typescript
// warehouse/catalog/product-updated-handler.ts
import { readProductUpdated, UnreadableMessageError, type WarehouseProduct } from "./product-reader.js";

export class ProductUpdatedHandler {
  constructor(
    private readonly products: { upsert(product: WarehouseProduct): Promise<void> },
    private readonly deadLetters: { send(raw: unknown, reason: string): Promise<void> },
    private readonly log: { warn(message: string, data?: unknown): void },
  ) {}

  async handle(raw: unknown): Promise<void> {
    let product: WarehouseProduct;
    try {
      product = readProductUpdated(raw);
    } catch (error) {
      if (error instanceof UnreadableMessageError) {
        await this.deadLetters.send(raw, error.message); // one bad message, not a stalled stream
        return;
      }
      throw error;
    }
    if (product.hazard === "unknown") {
      this.log.warn("unrecognized hazard class; slotting as restricted", { sku: product.sku });
    }
    await this.products.upsert(product);
  }
}

// Both of these are read successfully. The second has new fields and the new weight location.
const before = { sku: "TOOL-0042", weightGrams: 1200, category: "tools", hazard: { class: "none" } };
const after = {
  sku: "TOOL-0042",
  category: "refurbished",
  sustainabilityRating: "B",
  shipping: { weightGrams: 1200, dimensionsMm: { length: 300, width: 120, height: 80 } },
  hazard: { class: "magnetized" },
};
console.log(readProductUpdated(before), readProductUpdated(after));
```

La segunda carga útil contiene una categoría nueva, un campo nuevo de marketing, un peso reubicado y una clase de peligro de la que el almacén nunca ha oído. Nada de esto rompe al lector. El peligro desconocido sale a la luz como un caso deliberado `"unknown"` con una regla de negocio conservadora, en lugar de una caída o un `"none"` silencioso.

## Cuándo usarlo

- Consumes un servicio o un flujo de eventos de otro equipo que evoluciona según su propio calendario.
- La carga útil es mucho más grande que lo que usas, porque el proveedor sirve a muchos consumidores.
- Despliegas de forma independiente y no puedes coordinar publicaciones entre consumidores para cada cambio aditivo.
- Lees enumeraciones que probablemente crezcan (estado, categorías, tipos de eventos).
- Un proveedor está a la mitad de un cambio de [Expandir y contraer](../expandir-y-contraer/) y por un tiempo envía datos en dos formas.

## Cuándo no usarlo

- Los datos son entradas sensibles para la seguridad que vienen de una parte no fiable, donde los campos inesperados pueden indicar un ataque y el rechazo estricto es el valor por defecto más seguro.
- Eres el proveedor que valida solicitudes. Los proveedores normalmente deberían rechazar con claridad las entradas mal formadas en lugar de adivinar su significado; el RFC 9413 argumenta que la tolerancia excesiva permite que los defectos se propaguen y se vuelvan permanentes.
- Descartar datos en silencio causaría daño, por ejemplo, cuando un campo desconocido podría ser un nuevo atributo legal o financiero que tu sistema debe respetar. Prefiere un esquema con semántica explícita de «debe entenderse» y versionado.
- Ambos lados se despliegan juntos desde un solo código, así que los cambios en la carga útil y en el lector siempre salen a la vez.
- El formato es binario y posicional (registros de ancho fijo, structs sin enmarcado), así que ignorar las partes desconocidas es imposible sin un formato versionado.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Los proveedores pueden agregar campos y valores sin romper a los consumidores | Los datos desconocidos se ignoran en silencio, lo que puede esconder cambios significativos |
| Los consumidores despliegan de forma independiente de las publicaciones del proveedor | Los lectores escritos a mano cuestan más esfuerzo que los enlaces generados |
| Todo el procesamiento de la carga útil vive en un lugar pequeño y fácil de probar | Los valores por defecto pueden enmascarar errores del proveedor si se eligen sin cuidado |
| Los valores de enum desconocidos se gestionan a propósito, no cayéndose | Aceptar varias formas prolonga las migraciones si nadie quita la antigua |
| Funciona con cualquier formato: JSON, XML, Protocol Buffers, CSV | Los proveedores pierden visibilidad de qué campos usan de verdad los consumidores |

La tensión central está entre la resiliencia y la vigilancia. Ignorar lo que no necesitas te hace robusto ante el cambio, y el mismo hábito puede volverte ciego a cambios que debieron importar. Resuélvelo siendo preciso con la frontera: tolera las adiciones y los cambios de forma en los campos que no usas, sé estricto y ruidoso con los campos que sí usas, y dale al proveedor una forma de saber de qué dependes. Los [Contratos dirigidos por el consumidor](../contratos-dirigidos-por-el-consumidor/) cierran esa última brecha diciéndole al proveedor exactamente qué campos lee cada consumidor.

## Notas de implementación

- **Desactiva «rechazar propiedades desconocidas»** en los validadores de esquemas y los deserializadores del lado del consumidor. Muchas bibliotecas JSON en otros lenguajes fallan por defecto ante propiedades desconocidas, lo que anula el patrón.
- **Prefiere formatos diseñados para evolucionar.** Protocol Buffers preserva y se salta los campos desconocidos por diseño, y Avro resuelve los esquemas del lector y del escritor, lo que integra la tolerancia en el formato de transmisión. Consulta la [evolución de esquemas](https://en.wikipedia.org/wiki/Schema_evolution).
- **Nunca conviertas con laxitud el dinero ni los identificadores.** Aceptar un peso como `"1200"` o `1200` es razonable; adivinar la moneda de un importe no lo es.
- **Manda a una cola de mensajes muertos, no te detengas.** Cuando un campo requerido es inutilizable, rechaza ese mensaje hacia una cola de mensajes muertos y sigue consumiendo.
- **Cuenta los desconocidos.** Emite una métrica para los valores de enum desconocidos y los caminos de respaldo para que se note una proporción creciente de `"unknown"`.
- **Quita el soporte de doble forma** una vez que el proveedor termine su migración, o el lector irá acumulando historia poco a poco.
- **Prueba con cargas útiles mutadas.** Alimenta al lector con cargas útiles con campos extra, campos reordenados y valores de enum nuevos; las [Pruebas basadas en propiedades](../pruebas-basadas-en-propiedades/) funcionan bien aquí.

## Usos conocidos

- La entrada de 2011 del bliki de Martin Fowler le dio nombre al patrón para la integración de servicios, y *Service Design Patterns* de Robert Daigneau da una descripción completa de catálogo.
- La guía de Protocol Buffers para actualizar tipos de mensajes depende de que los lectores ignoren los campos que no conocen, que es la lectura tolerante integrada en el formato.
- Los analizadores de HTML de los navegadores web son lectores tolerantes famosos: se saltan los elementos y atributos desconocidos, que es como las nuevas funcionalidades de HTML pueden salir sin romper los navegadores más antiguos.
- El artículo Microservices de James Lewis y Martin Fowler recomienda los lectores tolerantes como una forma de hacer evolucionar las interfaces de los servicios sin versionado.

## Patrones relacionados

- [Principio de robustez](../principio-de-robustez/): el principio general; el lector tolerante aplica su mitad liberal a los consumidores, con límites.
- [Contratos dirigidos por el consumidor](../contratos-dirigidos-por-el-consumidor/): hace visibles para el proveedor las dependencias reales de cada lector tolerante, para que sepa qué cambios son seguros.
- [Objeto de transferencia de datos](../objeto-de-transferencia-de-datos/): el hogar natural del código de lectura, que aísla las cargas útiles en bruto del resto del consumidor.
- [Versionado de API](../versionado-de-api/): lo que necesitan los proveedores cuando un cambio no puede hacerse compatible; los lectores tolerantes reducen la frecuencia con que eso pasa.
- [Expandir y contraer](../expandir-y-contraer/): la técnica del lado del proveedor para los renombramientos y cambios de forma que los lectores tolerantes atraviesan sin problemas.
- [Capa anticorrupción](../capa-anticorrupción/): traduce un modelo ajeno al tuyo; los lectores tolerantes son un bloque de construcción de ella.
- [Lenguaje publicado](../lenguaje-publicado/): un formato de intercambio compartido y documentado que consumen los lectores tolerantes.
- [Transferencia de estado transportada por eventos](../transferencia-de-estado-transportada-por-eventos/): produce eventos grandes que muchos consumidores leen de forma parcial, el escenario clásico de este patrón.

## Referencias y lecturas adicionales

- Martin Fowler, «TolerantReader», martinfowler.com, 2011. <https://martinfowler.com/bliki/TolerantReader.html>
- Robert Daigneau, *Service Design Patterns: Fundamental Design Solutions for SOAP/WSDL and RESTful Web Services*, Addison-Wesley, 2011. <https://www.informit.com/store/service-design-patterns-fundamental-design-solutions-9780321544209>
- James Lewis y Martin Fowler, «Microservices», martinfowler.com, 2014. <https://martinfowler.com/articles/microservices.html>
- Jon Postel (editor), RFC 761, «DoD Standard Transmission Control Protocol», 1980. <https://www.rfc-editor.org/rfc/rfc761>
- Martin Thomson y David Schinazi, RFC 9413, «Maintaining Robust Protocols», 2023. <https://www.rfc-editor.org/rfc/rfc9413>
- Ian Robinson, «Consumer-Driven Contracts: A Service Evolution Pattern», martinfowler.com, 2006. <https://martinfowler.com/articles/consumerDrivenContracts.html>
- Google, «Proto3 Language Guide», documentación de Protocol Buffers. <https://protobuf.dev/programming-guides/proto3/>
- Martin Kleppmann, *Designing Data-Intensive Applications*, O'Reilly Media, 2017, capítulo 4, «Encoding and Evolution».
- Wikipedia, «Robustness principle». <https://en.wikipedia.org/wiki/Robustness_principle>
