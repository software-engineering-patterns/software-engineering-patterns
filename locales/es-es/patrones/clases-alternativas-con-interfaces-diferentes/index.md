---
title: Clases alternativas con interfaces diferentes
slug: clases-alternativas-con-interfaces-diferentes
category: code-smells
kind: code-smell
summary: Dos clases hacen el mismo trabajo pero exponen nombres de métodos y firmas distintos, así que los llamadores no pueden cambiar una por la otra y tienen que tratar cada una como caso especial.
aliases:
  - Alternative Classes with Different Interfaces
tags:
  - polymorphism
  - interfaces
  - refactoring
  - code-quality
related:
  - código-duplicado
  - adaptador
  - cambiar-declaración-de-función
  - extraer-superclase
  - mover-función
  - switches-repetidos
  - principio-de-sustitución-de-liskov
  - estrategia
---
# Clases alternativas con interfaces diferentes

## Resumen

Este olor aparece cuando dos (o más) clases desempeñan el mismo papel en tu sistema, pero cada una habla su propio dialecto: una tiene `getRate(parcel)`, la otra tiene `quote(weightKg, dims)`; una devuelve céntimos, la otra devuelve una cadena decimal. Como las interfaces difieren, los llamadores no pueden tratar las clases como intercambiables, y se pierde el gran beneficio de las clases, la [sustitución](https://en.wikipedia.org/wiki/Polymorphism_(computer_science)). Fowler y Beck lo incluyen en *Refactoring* con un remedio simple: haz que coincidan los nombres y las firmas de los métodos, mueve comportamiento hasta que los protocolos coincidan, y extrae un padre o una interfaz compartida si queda duplicación.

## Síntomas

- Dos clases con responsabilidades parecidas, a menudo con nombres que lo insinúan: `CardBilling` y `InvoiceBilling`, `ObjectStorageUploader` y `LocalDiskStore`, `EmailNotifier` y `SmsSender`.
- Los llamadores se ramifican según cuál tienen: `if (carrier === "fast") ... else ...`, con los mismos pasos escritos dos veces usando nombres de métodos distintos.
- El mismo concepto con nombres distintos (`send` contra `dispatch`, `fetch` contra `load`) o en unidades distintas (céntimos contra decimales, milisegundos contra segundos).
- Parámetros en un orden o una forma distintos para lo que lógicamente es la misma operación.
- Añadir una tercera implementación significa editar cada llamador en lugar de escribir una sola clase nueva.
- Las pruebas de los llamadores tienen dos suites casi idénticas, una por implementación.

## Por qué perjudica

El sentido de tener dos clases que hacen el mismo trabajo es que al resto del sistema no le importe con cuál está hablando. Cuando sus interfaces difieren, la diferencia se filtra a cada llamador. Cada llamador tiene que conocer las manías de las dos, así que obtienes [Switches repetidos](../switches-repetidos/) sobre el tipo de implementación dispersos por todo el código.

Eso tiene los costes de siempre. Añadir una tercera implementación toca cada switch. Los bugs se corrigen en una rama y no en la otra. Quienes leen tienen que traducir entre dos vocabularios para un solo concepto, lo que es más lento e invita a errores: ¿aquí `rate.amount` está en céntimos o en dólares?

También hay un coste más sutil. Dos interfaces para un solo papel normalmente significan que nadie ha decidido cuál es el papel. Su contrato (qué pasa cuando falla, qué unidades usa, si es síncrono) lo definen de forma implícita dos clases distintas, y probablemente no coinciden en los casos límite. Hasta que escribas una sola interfaz, no puedes escribir un solo conjunto de pruebas que cada implementación deba pasar.

## Causas

- **Autoría independiente.** Dos desarrolladores, o dos equipos, resolvieron el mismo problema en momentos distintos sin ver el trabajo del otro.
- **APIs de terceros envueltas.** Cada SDK de proveedor tiene sus propios nombres, y los envoltorios delgados conservaron el vocabulario del proveedor en lugar del de tu dominio.
- **La segunda implementación llegó tarde.** La primera clase se escribió como algo único, sin pensar en una interfaz; cuando llegó un segundo proveedor, alguien copió la forma de su SDK en lugar de la de la primera clase.
- **Renuencia a cambiar una clase que funciona.** Renombrar los métodos de una clase con muchos llamadores parece arriesgado, así que la clase nueva recibe sus propios nombres para no tocar la antigua.

## Ejemplo

Un back end de comercio electrónico admite dos empresas de mensajería. Cada una tiene una clase cliente escrita por un desarrollador distinto.

```typescript
interface Parcel { weightGrams: number; lengthCm: number; widthCm: number; heightCm: number }
interface Address { name: string; line1: string; city: string; postalCode: string; country: string }

class ParcelFastClient {
  async getRate(parcel: Parcel, to: Address): Promise<{ priceCents: number; days: number }> {
    const res = await fetch("https://api.parcelfast.example/rates", {
      method: "POST",
      body: JSON.stringify({ parcel, destination: to }),
    });
    return (await res.json()) as { priceCents: number; days: number };
  }

  async createLabel(parcel: Parcel, to: Address): Promise<string> {
    const res = await fetch("https://api.parcelfast.example/labels", {
      method: "POST",
      body: JSON.stringify({ parcel, destination: to }),
    });
    const body = (await res.json()) as { trackingNumber: string };
    return body.trackingNumber;
  }
}

class SwiftShipApi {
  async quote(weightKg: number, dims: [number, number, number], postalCode: string, country: string) {
    const res = await fetch(`https://swiftship.example/v2/quote?w=${weightKg}&d=${dims.join("x")}&pc=${postalCode}&c=${country}`);
    return (await res.json()) as { total: string; transitDays: number }; // total like "12.40"
  }

  async ship(to: Address, weightKg: number, dims: [number, number, number]) {
    const res = await fetch("https://swiftship.example/v2/shipments", {
      method: "POST",
      body: JSON.stringify({ to, weightKg, dims }),
    });
    return (await res.json()) as { tracking: { id: string } };
  }
}

// The caller has to know both dialects.
async function cheapestQuote(parcel: Parcel, to: Address, fast: ParcelFastClient, swift: SwiftShipApi) {
  const a = await fast.getRate(parcel, to);
  const b = await swift.quote(
    parcel.weightGrams / 1000,
    [parcel.lengthCm, parcel.widthCm, parcel.heightCm],
    to.postalCode,
    to.country,
  );
  const bCents = Math.round(Number(b.total) * 100);
  return a.priceCents <= bCents
    ? { carrier: "parcelfast", priceCents: a.priceCents, days: a.days }
    : { carrier: "swiftship", priceCents: bCents, days: b.transitDays };
}
```

Cada lugar que compra una etiqueta de envío repite las mismas conversiones de unidades y la misma ramificación. Cuando llega una tercera empresa de mensajería, `cheapestQuote` y sus hermanas necesitan todas una tercera rama.

La corrección empieza por decidir cuál es el papel, en los términos de tu dominio, y escribirlo como una interfaz. Después renombras y le das nueva forma a cada clase para que coincida, usando [Cambiar declaración de función](../cambiar-declaración-de-función/), y mueves las conversiones de unidades de los llamadores a las clases con [Mover función](../mover-función/).

```typescript
interface Parcel { weightGrams: number; lengthCm: number; widthCm: number; heightCm: number }
interface Address { name: string; line1: string; city: string; postalCode: string; country: string }

export interface RateQuote { carrier: string; priceCents: number; transitDays: number }

export interface Carrier {
  readonly name: string;
  quote(parcel: Parcel, to: Address): Promise<RateQuote>;
  createLabel(parcel: Parcel, to: Address): Promise<{ trackingNumber: string }>;
}

class ParcelFastCarrier implements Carrier {
  readonly name = "parcelfast";

  async quote(parcel: Parcel, to: Address): Promise<RateQuote> {
    const res = await fetch("https://api.parcelfast.example/rates", {
      method: "POST",
      body: JSON.stringify({ parcel, destination: to }),
    });
    const body = (await res.json()) as { priceCents: number; days: number };
    return { carrier: this.name, priceCents: body.priceCents, transitDays: body.days };
  }

  async createLabel(parcel: Parcel, to: Address) {
    const res = await fetch("https://api.parcelfast.example/labels", {
      method: "POST",
      body: JSON.stringify({ parcel, destination: to }),
    });
    return (await res.json()) as { trackingNumber: string };
  }
}

class SwiftShipCarrier implements Carrier {
  readonly name = "swiftship";

  async quote(parcel: Parcel, to: Address): Promise<RateQuote> {
    const params = new URLSearchParams({
      w: String(parcel.weightGrams / 1000),
      d: SwiftShipCarrier.dims(parcel).join("x"),
      pc: to.postalCode,
      c: to.country,
    });
    const res = await fetch(`https://swiftship.example/v2/quote?${params}`);
    const body = (await res.json()) as { total: string; transitDays: number };
    return { carrier: this.name, priceCents: Math.round(Number(body.total) * 100), transitDays: body.transitDays };
  }

  async createLabel(parcel: Parcel, to: Address) {
    const res = await fetch("https://swiftship.example/v2/shipments", {
      method: "POST",
      body: JSON.stringify({ to, weightKg: parcel.weightGrams / 1000, dims: SwiftShipCarrier.dims(parcel) }),
    });
    const body = (await res.json()) as { tracking: { id: string } };
    return { trackingNumber: body.tracking.id };
  }

  private static dims(p: Parcel): [number, number, number] {
    return [p.lengthCm, p.widthCm, p.heightCm];
  }
}

// Callers now work with any number of carriers.
export async function cheapestQuote(parcel: Parcel, to: Address, carriers: readonly Carrier[]): Promise<RateQuote> {
  const quotes = await Promise.all(carriers.map((c) => c.quote(parcel, to)));
  return quotes.reduce((best, q) => (q.priceCents < best.priceCents ? q : best));
}

const carriers: Carrier[] = [new ParcelFastCarrier(), new SwiftShipCarrier()];
const best = await cheapestQuote(
  { weightGrams: 1200, lengthCm: 30, widthCm: 20, heightCm: 10 },
  { name: "Ada Lovelace", line1: "12 St James's Sq", city: "London", postalCode: "SW1Y 4JH", country: "GB" },
  carriers,
);
console.log(`Cheapest: ${best.carrier} at ${best.priceCents} cents`);
```

Cambiaron tres cosas. Los nombres de los métodos coinciden (`quote`, `createLabel`). Las unidades coinciden (céntimos, días, gramos), y cada clase hace su propia conversión. Y hay una interfaz `Carrier` declarada, así que el verificador de tipos impone la coincidencia y una tercera empresa de mensajería es una sola clase nueva. Si los clientes de los proveedores vinieran de SDKs que no puedes editar, el mismo resultado se obtiene envolviendo cada SDK en un [Adaptador](../adaptador/); las clases de arriba son, en efecto, adaptadores.

El [tipado estructural](https://en.wikipedia.org/wiki/Structural_type_system) de TypeScript ayuda aquí: en cuanto las formas coinciden, las clases son sustituibles incluso antes de que añadas `implements Carrier`. Añade la cláusula `implements` de todos modos, para que un cambio futuro a una clase que rompa la forma compartida falle en la clase y no en algún llamador lejano.

## Refactorizaciones que ayudan

- [Cambiar declaración de función](../cambiar-declaración-de-función/): renombra los métodos y reordena o reforma los parámetros hasta que las firmas coincidan.
- [Mover función](../mover-función/): mueve comportamiento (conversiones de unidades, mapeo de respuestas) de los llamadores a las clases hasta que los protocolos sean iguales.
- [Extraer superclase](../extraer-superclase/): una vez que las interfaces coinciden, sube el código de verdad compartido a un padre común, o extrae una interfaz compartida si solo el contrato es común.
- [Reemplazar condicional con polimorfismo](../reemplazar-condicional-con-polimorfismo/): quita la ramificación del lado del llamador en cuanto las clases sean sustituibles.
- [Introducir objeto parámetro](../introducir-objeto-parámetro/): cuando una clase recibe valores sueltos y la otra recibe un objeto, quédate con el objeto.

## Cuándo usarlo

Tolerar interfaces distintas es razonable cuando:

- Las clases solo se parecen. Un `PaymentRefund` y un `StoreCredit` los dos «devuelven dinero», pero con reglas, plazos y modos de fallo distintos. Forzar una sola interfaz produciría un contrato lleno de parámetros opcionales y errores de «no admitido».
- Cada clase la usa exactamente un llamador en un solo lugar, y no hay una perspectiva realista de intercambiarlas.
- Cada una vive en su propio [Contexto delimitado](../contexto-delimitado/), donde cada nombre sigue a propósito el lenguaje de su contexto.
- Una de ellas está a punto de borrarse, por ejemplo durante una migración de un proveedor antiguo a uno nuevo.

## Cuándo no usarlo

Unifica las interfaces cuando:

- Los llamadores se ramifican según qué implementación tienen, o la misma ramificación aparece en más de un lugar.
- Esperas añadir otra implementación (otra empresa de mensajería, proveedor de pagos o back end de almacenamiento).
- Quieres probar los llamadores contra un falso, o ejecutar una sola suite de pruebas de contrato contra cada implementación.
- Las unidades o las convenciones distintas entre las clases ya causaron un bug.

## Patrones relacionados

- [Código duplicado](../código-duplicado/): dos clases que hacen el mismo trabajo normalmente también duplican lógica; unificar las interfaces es el paso que te deja quitarla.
- [Adaptador](../adaptador/): el patrón de diseño para darle a una clase existente la interfaz que esperan los clientes, cuando no puedes cambiar la clase misma.
- [Estrategia](../estrategia/): en lo que se convierten las clases unificadas cuando los llamadores eligen una en tiempo de ejecución.
- [Switches repetidos](../switches-repetidos/): el síntoma de este olor del lado del llamador.
- [Principio de sustitución de Liskov](../principio-de-sustitución-de-liskov/): en cuanto las clases comparten una interfaz, cada una tiene que respetar su contrato, no solo sus firmas.
- [Legado rechazado](../legado-rechazado/): el fallo opuesto, donde las clases comparten una interfaz a la que en realidad no se ajustan.
- [Principio de segregación de interfaces](../principio-de-segregación-de-interfaces/): mantén la interfaz compartida tan pequeña como lo necesite el papel.

## Referencias y lecturas adicionales

- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, 2.ª edición, Addison-Wesley, 2018, capítulo 3, «Bad Smells in Code» (escrito con Kent Beck). <https://martinfowler.com/books/refactoring.html>
- Martin Fowler, catálogo en línea de refactorizaciones, «Change Function Declaration». <https://refactoring.com/catalog/changeFunctionDeclaration.html>
- Erich Gamma, Richard Helm, Ralph Johnson y John Vlissides, *Design Patterns: Elements of Reusable Object-Oriented Software*, Addison-Wesley, 1994. Adapter y Strategy.
- Joshua Kerievsky, *Refactoring to Patterns*, Addison-Wesley, 2004. Incluye «Unify Interfaces with Adapter».
- William C. Wake, *Refactoring Workbook*, Addison-Wesley, 2003.
- Barbara Liskov y Jeannette Wing, «A Behavioral Notion of Subtyping», *ACM Transactions on Programming Languages and Systems*, 16(6), 1994. <https://doi.org/10.1145/197320.197383>
- Manual de TypeScript, «Type Compatibility». <https://www.typescriptlang.org/docs/handbook/type-compatibility.html>
- Wikipedia, «Code smell». <https://en.wikipedia.org/wiki/Code_smell>
