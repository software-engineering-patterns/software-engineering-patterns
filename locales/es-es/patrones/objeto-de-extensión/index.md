---
title: Objeto de extensión
slug: objeto-de-extensión
category: object-oriented-design
kind: pattern
summary: Permite que un objeto adquiera interfaces nuevas a posteriori adjuntando objetos de extensión separados que los clientes buscan por clave, en lugar de ensanchar la interfaz propia del objeto.
aliases:
  - Extensión
  - Objeto adaptable
  - Extension Object
  - Extension
  - Adaptable Object
tags:
  - plop
  - structural
  - extensibility
  - interfaces
related:
  - interfaz-de-extensión
  - objeto-rol
  - visitante
  - decorador
  - adaptador
  - principio-de-segregación-de-interfaces
  - principio-abierto-cerrado
  - plugin
---
# Objeto de extensión

## Resumen

El Objeto de extensión permite que una clase soporte interfaces para las que nunca se diseñó. La clase (el sujeto) expone un pequeño método de búsqueda, como `getExtension(key)`, y objetos de extensión separados implementan las interfaces adicionales en su nombre. Los clientes que necesitan una capacidad la piden, obtienen un objeto o nada, y la interfaz propia del sujeto se mantiene pequeña sin importar cuántos módulos quieran algo de él.

## También conocido como

Extensión (Extension), y Objeto adaptable (Adaptable Object) en el mundo de Eclipse, donde la misma idea aparece como `IAdaptable.getAdapter`. El [Component Object Model](https://en.wikipedia.org/wiki/Component_Object_Model) (COM) de Microsoft usa un pariente cercano, `QueryInterface`, que este catálogo describe como [Interfaz de extensión](../interfaz-de-extensión/).

## Intención

Anticipar que la interfaz de un objeto necesitará extenderse en el futuro, y permitir que se definan interfaces adicionales para él sin cambiar su clase, sus clientes existentes ni las interfaces que ya tiene. Erich Gamma planteó así el patrón en *Pattern Languages of Program Design 3*: no puedes predecir cada interfaz que querrán los clientes, así que haz de «pedir una interfaz» una operación de primera clase.

## Problema

Imagina el catálogo de productos en el centro de una plataforma de venta minorista. La clase `Product` empezó con un SKU, un nombre, un precio y un peso. Luego llegaron varios equipos, cada uno con una necesidad legítima:

- El equipo de envíos internacionales necesita una declaración aduanera: un código arancelario del Sistema Armonizado (HS), un país de origen y un valor declarado por unidad.
- El equipo de suscripciones necesita un intervalo de facturación y un precio de renovación para los productos que se venden como suscripciones.
- El equipo del marketplace necesita reglas de pago a vendedores para los productos de terceros.

El camino fácil es agregar todo eso a `Product`. Después de un año la clase tiene cuarenta campos, la mayoría opcionales, y cada equipo edita el mismo archivo. El código que solo quiere un precio ahora arrastra tipos de aduanas y de pagos. La mitad de los productos no son suscripciones, así que `renewalPriceCents` es `undefined` la mayor parte del tiempo, y cada llamador debe acordarse de verificarlo. Un equipo nuevo no puede agregar su capacidad sin una publicación del paquete central del catálogo.

Las subclases tampoco ayudan. Un producto puede ser internacional y a la vez una suscripción, así que necesitarías `InternationalSubscriptionProduct` y todas las demás combinaciones, que es el olor [Explosión combinatoria](../explosión-combinatoria/). Y a menudo las capacidades solo se conocen en tiempo de ejecución, después de cargar el producto desde la base de datos.

Lo que quieres es que `Product` diga «así es como me pides más» y nada más, mientras cada equipo es dueño de su capacidad en su propio módulo.

## Contexto y fuerzas

- **La abstracción central debe mantenerse estable.** Muchos clientes dependen de `Product`. Cada cambio se propaga por todos ellos.
- **Siguen llegando capacidades nuevas, a menudo de otros equipos o de plugins.** Quien es dueño de la clase central no puede ni debe anticiparlas todas.
- **Las capacidades son opcionales y parciales.** Solo algunos objetos soportan una capacidad dada, así que una interfaz amplia estaría llena de métodos que lanzan errores o no devuelven nada.
- **Los clientes saben lo que necesitan.** El módulo de aduanas sabe que necesita una declaración aduanera. No necesita, ni quiere, el resto.
- **La seguridad de tipos sigue importando.** Buscar cosas por clave es un paso lejos del tipado estático, y quieres renunciar a la menor seguridad posible.
- **La indirección les cuesta a quienes leen.** Una llamada de búsqueda oculta qué código se ejecuta, y una extensión faltante aparece en tiempo de ejecución en lugar de en tiempo de compilación.

## Solución

Dale al sujeto una forma única y genérica de pedirle una extensión, y pon cada interfaz adicional en su propio objeto.

Los participantes, según la descripción de Gamma, son:

- **Sujeto**: la clase que se extiende (`Product`). Declara `getExtension(key)`, que devuelve un objeto de extensión o nada.
- **Extensión**: el tipo base que comparten todas las extensiones, a menudo solo un marcador o una referencia de vuelta al sujeto.
- **Extensión abstracta**: la interfaz de una capacidad, como `CustomsDeclaration`. Los clientes programan contra ella.
- **Extensión concreta**: la implementación para un tipo de sujeto, como `ProductCustomsDeclaration`. Normalmente guarda una referencia al sujeto y lee sus datos.
- **Cliente**: el código que le pide una capacidad al sujeto y la usa si está presente.

Las extensiones se pueden crear de forma anticipada y guardarse en el sujeto, crearse de forma perezosa en la primera solicitud o producirse con fábricas registradas desde fuera del módulo del sujeto. La última opción es la que hace que el patrón escale entre equipos: el módulo de aduanas registra «cómo construir una declaración aduanera para un producto», y el catálogo central nunca importa código de aduanas.

El Objeto de extensión está cerca de varios patrones que también agregan comportamiento sin editar una clase. El [Decorador](../decorador/) envuelve un objeto y mantiene su interfaz igual; el Objeto de extensión agrega una interfaz distinta a su lado. El [Visitante](../visitante/) agrega operaciones a lo largo de una jerarquía de clases fija; el Objeto de extensión agrega interfaces a una clase cuyas operaciones deben permanecer abiertas. El [Objeto rol](../objeto-rol/) es una especialización en la que cada extensión modela un rol que el sujeto desempeña en un contexto de negocio, como cliente o proveedor, con su propio estado y ciclo de vida.

## Estructura

```mermaid
classDiagram
    class Product {
        +sku: string
        +getExtension~T~(key) T or undefined
    }
    class ExtensionRegistry {
        +register~T~(key, factory)
        +create~T~(key, product) T or undefined
    }
    class CustomsDeclaration {
        <<interface>>
        +hsCode() string
        +countryOfOrigin() string
    }
    class Subscription {
        <<interface>>
        +billingInterval() string
        +renewalPriceCents() number
    }
    class ProductCustomsDeclaration
    class ProductSubscription
    class InvoiceBuilder
    Product --> ExtensionRegistry : asks for factories
    CustomsDeclaration <|.. ProductCustomsDeclaration
    Subscription <|.. ProductSubscription
    ProductCustomsDeclaration --> Product : reads
    ProductSubscription --> Product : reads
    InvoiceBuilder --> Product : getExtension(Customs)
    InvoiceBuilder ..> CustomsDeclaration : uses
```

Un cliente como `InvoiceBuilder` tiene un `Product` y llama a `getExtension(Customs)`. El producto revisa su caché y luego le pregunta al registro si algún módulo registró una fábrica para esa clave. Si es así, la fábrica construye un `ProductCustomsDeclaration` envuelto alrededor del producto, el producto lo guarda en caché y el cliente lo recibe tipado como `CustomsDeclaration`. Si no existe una fábrica, o la fábrica decide que este producto no cumple los requisitos, el cliente recibe `undefined` y maneja la ausencia.

## Ejemplo

La parte más delicada en TypeScript es mantener segura en tipos la búsqueda. Un objeto clave tipado lo logra: la clave lleva el tipo de la extensión como parámetro de tipo fantasma, así que `getExtension(Customs)` devuelve `CustomsDeclaration | undefined` sin una conversión en el lugar de la llamada.

```typescript
// Core catalog module: knows nothing about customs or subscriptions.
export class ExtensionKey<T> {
  declare readonly __type: T; // phantom, never set at run time
  constructor(readonly name: string) {}
}

type Factory<S, T> = (subject: S) => T | undefined;

export class ExtensionRegistry<S> {
  readonly #factories = new Map<ExtensionKey<unknown>, Factory<S, unknown>>();

  register<T>(key: ExtensionKey<T>, factory: Factory<S, T>): void {
    if (this.#factories.has(key)) throw new Error(`Extension already registered: ${key.name}`);
    this.#factories.set(key, factory);
  }

  create<T>(key: ExtensionKey<T>, subject: S): T | undefined {
    const factory = this.#factories.get(key) as Factory<S, T> | undefined;
    return factory?.(subject);
  }
}

export interface ProductData {
  sku: string;
  name: string;
  priceCents: number;
  weightGrams: number;
  attributes: Readonly<Record<string, string>>;
}

export class Product {
  readonly #cache = new Map<ExtensionKey<unknown>, unknown>();

  constructor(readonly data: ProductData, private readonly registry: ExtensionRegistry<Product>) {}

  get sku(): string { return this.data.sku; }

  getExtension<T>(key: ExtensionKey<T>): T | undefined {
    if (this.#cache.has(key)) return this.#cache.get(key) as T | undefined;
    const extension = this.registry.create(key, this);
    this.#cache.set(key, extension);
    return extension;
  }
}

export const productExtensions = new ExtensionRegistry<Product>();
```

El equipo de aduanas es dueño de su interfaz y de su implementación. La fábrica devuelve `undefined` para los productos a los que les faltan los atributos que aduanas necesita, así que «este producto no se puede enviar al extranjero» se expresa como una extensión faltante en lugar de un objeto rellenado a medias.

```typescript
// Customs module.
export interface CustomsDeclaration {
  hsCode(): string;
  countryOfOrigin(): string;
  declaredValueCents(quantity: number): number;
}

export const Customs = new ExtensionKey<CustomsDeclaration>("customs");

class ProductCustomsDeclaration implements CustomsDeclaration {
  constructor(private readonly product: Product, private readonly hs: string, private readonly origin: string) {}
  hsCode() { return this.hs; }
  countryOfOrigin() { return this.origin; }
  declaredValueCents(quantity: number) { return this.product.data.priceCents * quantity; }
}

productExtensions.register(Customs, (product) => {
  const { hsCode, originCountry } = product.data.attributes;
  return hsCode && originCountry ? new ProductCustomsDeclaration(product, hsCode, originCountry) : undefined;
});

// Subscriptions module.
export interface Subscription {
  billingInterval(): "monthly" | "yearly";
  renewalPriceCents(): number;
}

export const Subscriptions = new ExtensionKey<Subscription>("subscription");

productExtensions.register(Subscriptions, (product) => {
  const interval = product.data.attributes.billingInterval;
  if (interval !== "monthly" && interval !== "yearly") return undefined;
  const discount = interval === "yearly" ? 0.85 : 1;
  return {
    billingInterval: () => interval,
    renewalPriceCents: () => Math.round(product.data.priceCents * discount),
  };
});
```

Los clientes piden exactamente lo que necesitan y manejan la ausencia de forma explícita:

```typescript
interface InvoiceLine { product: Product; quantity: number }

function buildCommercialInvoice(lines: InvoiceLine[]) {
  return lines.map(({ product, quantity }) => {
    const customs = product.getExtension(Customs);
    if (!customs) throw new Error(`${product.sku} has no customs data and cannot ship internationally`);
    return {
      sku: product.sku,
      hsCode: customs.hsCode(),
      origin: customs.countryOfOrigin(),
      valueCents: customs.declaredValueCents(quantity),
    };
  });
}

const kettle = new Product(
  { sku: "KETTLE-01", name: "Steel kettle", priceCents: 4_999, weightGrams: 1_200,
    attributes: { hsCode: "8516.71", originCountry: "DE" } },
  productExtensions,
);
const coffeeClub = new Product(
  { sku: "COFFEE-CLUB", name: "Coffee of the month", priceCents: 2_400, weightGrams: 500,
    attributes: { billingInterval: "yearly" } },
  productExtensions,
);

console.log(buildCommercialInvoice([{ product: kettle, quantity: 2 }]));
// [{ sku: "KETTLE-01", hsCode: "8516.71", origin: "DE", valueCents: 9998 }]

const renewal = coffeeClub.getExtension(Subscriptions)?.renewalPriceCents();
console.log(renewal); // 2040
console.log(coffeeClub.getExtension(Customs)); // undefined
```

Fíjate en lo que no pasó: `Product` nunca importó `CustomsDeclaration` ni `Subscription`, y un cuarto equipo puede agregar su propia clave y su fábrica sin cambiar el módulo del catálogo.

## Cuándo usarlo

- Una clase muy usada sigue atrayendo métodos opcionales específicos de cada equipo, y quieres que esas capacidades pertenezcan a los equipos que las necesitan.
- Las capacidades se aplican solo a algunas instancias y se modelan mejor como «presente o ausente» que como campos que aceptan nulos.
- Terceros o plugins deben agregar interfaces a tus objetos sin acceso a tu código fuente, como en los IDE y los editores extensibles.
- El conjunto de capacidades está abierto, así que no puedes listarlas todas en un tipo unión o una interfaz fija.
- Quieres que los clientes dependan de interfaces estrechas y específicas por rol, en línea con el [Principio de segregación de interfaces](../principio-de-segregación-de-interfaces/).

## Cuándo no usarlo

- Las capacidades son pocas y estables. Agrégalas a la clase, o divide la clase, y deja que el compilador verifique cada llamada.
- Cada instancia soporta la capacidad. Entonces pertenece a la interfaz propia del sujeto, y una búsqueda que puede fallar solo agrega ruido.
- Necesitas agregar operaciones nuevas a lo largo de un conjunto cerrado de clases. El [Visitante](../visitante/) encaja mejor ahí.
- Solo quieres agregar comportamiento alrededor de métodos existentes, como logging o caché. Usa un [Decorador](../decorador/) o un [Proxy](../proxy/).
- Las «extensiones» llevan estado de negocio con su propio ciclo de vida, como una persona que es cliente y empleada a la vez. El [Objeto rol](../objeto-rol/) lo modela de forma más directa.
- Tu equipo se apoya en el análisis estático para encontrar cada uso de una funcionalidad. Las búsquedas por cadena derrotan a «buscar referencias»; si no puedes usar claves tipadas, piénsalo dos veces.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| La interfaz del sujeto se mantiene pequeña y estable | Quienes llaman deben manejar una extensión faltante en tiempo de ejecución |
| Se agregan interfaces nuevas sin editar el sujeto ni sus clientes existentes | El comportamiento se reparte entre módulos, lo que hace más difícil ver el panorama completo |
| Cada equipo es dueño de su capacidad, su código y sus pruebas | El orden de registro y la carga de módulos pasan a formar parte de la corrección |
| Las capacidades pueden depender de los datos de la instancia, no solo de la clase | La búsqueda y la caché agregan un poco de sobrecarga y de memoria por objeto |
| Los clientes dependen solo de la interfaz estrecha que usan | Fácil de abusar, convirtiendo un modelo claro en una bolsa de piezas débilmente tipadas |

La tensión central está entre un núcleo pequeño y estable y la facilidad de descubrimiento. Una clase con todos los métodos es fácil de leer y difícil de cambiar; una clase con `getExtension` es fácil de cambiar y más difícil de leer, porque la respuesta a «¿qué puede hacer un producto?» ahora vive en un registro que llenan muchos módulos. Usa claves tipadas, conserva un solo registro por tipo de sujeto y documenta qué módulos registran qué claves, para que la flexibilidad no te cueste la capacidad de razonar sobre el sistema.

## Notas de implementación

- **Las claves tipadas son mejores que las cadenas.** El original de Gamma usaba nombres de cadena. En TypeScript, un objeto clave con un tipo fantasma te da un resultado tipado y hace que funcione «buscar referencias». Los símbolos también funcionan si los combinas con una tabla de búsqueda tipada.
- **Decide la caché a propósito.** Guardar en caché una extensión por sujeto es barato y mantiene estable la identidad, pero una extensión guardada puede quedar desactualizada si cambian los datos del sujeto. Haz inmutables los sujetos o invalida la caché cuando cambien.
- **Guarda también los resultados negativos.** El ejemplo guarda `undefined` para que una búsqueda fallida repetida no vuelva a ejecutar la fábrica.
- **Mantén explícito el registro.** Un registro a nivel de módulo es cómodo pero se comporta como [datos globales](../datos-globales/). Pasar el registro al sujeto, como hace el ejemplo, mantiene aisladas las pruebas: cada prueba puede construir su propio registro con solo las extensiones que necesita.
- **No dejes que las extensiones muten el sujeto a sus espaldas.** Una extensión debería leer el sujeto o guardar su propio estado. Si una extensión necesita cambiar datos centrales, que pase por los métodos públicos del sujeto.
- **Devuelve ausencia, no excepciones.** «No soportado» es una respuesta normal. Reserva las excepciones para fallos genuinos dentro de una fábrica.
- **Prueba el contrato.** Para cada clave, prueba la fábrica contra un sujeto representativo, incluido el caso en que no devuelve nada. Prueba los clientes con un sujeto construido a mano cuyo registro devuelve una extensión falsa.

## Usos conocidos

- La interfaz `IAdaptable` de la plataforma Eclipse declara `getAdapter(Class)`, y su `IAdapterManager` permite que los plugins registren fábricas de adaptadores para tipos que no les pertenecen. Esto es el Objeto de extensión con el objeto clase como clave tipada.
- `IUnknown::QueryInterface` de COM de Microsoft permite que un cliente le pida a cualquier componente otra interfaz por identificador; es la forma muy cercana de la [Interfaz de extensión](../interfaz-de-extensión/).
- Robert C. Martin presenta el patrón, con un ejemplo desarrollado, junto con Visitor y sus variantes en *Agile Software Development, Principles, Patterns, and Practices*.

## Patrones relacionados

- [Interfaz de extensión](../interfaz-de-extensión/): el componente mismo exporta varias interfaces entre las que los clientes navegan; el Objeto de extensión adjunta objetos separados a una clase existente.
- [Objeto rol](../objeto-rol/): una especialización centrada en el dominio en la que cada extensión es un rol con su propio estado, que se agrega y se quita durante la vida del sujeto.
- [Visitante](../visitante/): agrega operaciones a una jerarquía de clases estable; el Objeto de extensión agrega interfaces a una clase cuyos clientes siguen cambiando.
- [Decorador](../decorador/): agrega comportamiento manteniendo la misma interfaz; el Objeto de extensión agrega una interfaz distinta.
- [Adaptador](../adaptador/): una extensión concreta a menudo es un adaptador del sujeto a la interfaz que espera el cliente.
- [Principio de segregación de interfaces](../principio-de-segregación-de-interfaces/): el Objeto de extensión es una forma de dar a cada cliente una interfaz estrecha.
- [Principio abierto-cerrado](../principio-abierto-cerrado/): el sujeto permanece cerrado a la modificación mientras su conjunto de interfaces permanece abierto.
- [Plugin](../plugin/): los plugins a menudo aportan sus capacidades como fábricas de extensiones registradas.

## Referencias y lecturas adicionales

- Erich Gamma, «Extension Object», en Robert C. Martin, Dirk Riehle y Frank Buschmann (eds.), *Pattern Languages of Program Design 3*, Addison-Wesley, 1998. La descripción original del patrón.
- Robert C. Martin, *Agile Software Development, Principles, Patterns, and Practices*, Prentice Hall, 2002. Trata Extension Object junto con Visitor, Acyclic Visitor y Decorator.
- Douglas Schmidt, Michael Stal, Hans Rohnert y Frank Buschmann, *Pattern-Oriented Software Architecture, Volume 2: Patterns for Concurrent and Networked Objects*, Wiley, 2000. Describe el patrón relacionado Extension Interface.
- Erich Gamma, Richard Helm, Ralph Johnson y John Vlissides, *Design Patterns: Elements of Reusable Object-Oriented Software*, Addison-Wesley, 1994. Contexto sobre Adapter, Decorator y Visitor.
- Documentación de Eclipse, «IAdaptable». <https://help.eclipse.org/latest/topic/org.eclipse.platform.doc.isv/reference/api/org/eclipse/core/runtime/IAdaptable.html>
- Wikipedia, «Component Object Model». <https://en.wikipedia.org/wiki/Component_Object_Model>
- Wikipedia, «Expression problem». Plantea la tensión entre agregar operaciones y agregar tipos que Extension Object y Visitor abordan desde lados opuestos. <https://en.wikipedia.org/wiki/Expression_problem>
