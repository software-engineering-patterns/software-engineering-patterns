---
title: Complejidad condicional
slug: complejidad-condicional
category: code-smells
kind: code-smell
summary: Lógica de ramificación que creció tanto, se anidó tanto o se enredó tanto que nadie puede saber qué camino se ejecuta para una entrada dada sin rastrearlo a mano.
aliases:
  - Condicional complejo
  - Proliferación de condicionales
  - Conditional Complexity
  - Complex Conditional
  - Conditional Sprawl
tags:
  - refactoring
  - complexity
  - readability
  - maintainability
  - polymorphism
related:
  - reemplazar-lógica-condicional-con-estrategia
  - reemplazar-condicional-con-polimorfismo
  - descomponer-condicional
  - reemplazar-condicional-anidado-con-cláusulas-de-guarda
  - introducir-objeto-nulo
  - switches-repetidos
  - código-en-flecha
  - explosión-combinatoria
---
# Complejidad condicional

## Resumen

La complejidad condicional es el olor de la lógica de ramificación que ya no cabe en su contenedor. Una función que empezó con un `if` ahora carga una docena, anidados tres niveles, cada uno protegiendo un caso especial que alguien añadió con prisa. Joshua Kerievsky le puso nombre al olor en *Refactoring to Patterns* y lo emparejó con refactorizaciones que sacan la variación de los condicionales y la llevan a objetos: estrategias, estados, decoradores y objetos nulos. La corrección rara vez es «menos funcionalidades»; es darle a cada variación un lugar propio para que la decisión sobre cuál aplica se tome una sola vez, con claridad.

## Síntomas

- Una sola función contiene una cadena larga de `if`/`else if` o un `switch` con muchos casos, y varios de esos casos contienen sus propios condicionales anidados.
- Las expresiones booleanas combinan tres o más condiciones con `&&`, `||` y `!`, y necesitas papel y lápiz para averiguar cuándo son verdaderas.
- El mismo indicador o el mismo campo de tipo se prueba en varios puntos de una función, porque el comportamiento de esa variante está disperso entre los pasos.
- Los requisitos nuevos llegan como «añade otra rama aquí», y cada cambio toca la misma función.
- Las pruebas de la función son numerosas, repetitivas, y aun así te dejan con la duda de si cada camino está cubierto.
- El análisis estático señala una [complejidad ciclomática](https://en.wikipedia.org/wiki/Cyclomatic_complexity) alta (el número de caminos independientes a través del código) o una complejidad cognitiva alta para la función.
- Los comentarios de la revisión de código preguntan «¿qué pasa cuando el cliente es miembro *y* el paquete es peligroso?» y el autor tiene que ejecutar el código para contestar.

La complejidad condicional se solapa con varios vecinos, y nombrar el correcto apunta a la corrección correcta. Los [Switches repetidos](../switches-repetidos/) tratan del *mismo* switch que aparece en muchas funciones; la complejidad condicional trata de un solo lugar donde la ramificación misma es demasiado densa. El [Código en flecha](../código-en-flecha/) describe la forma visual del anidamiento profundo; es un síntoma común de la complejidad condicional, que también puede aparecer como cadenas largas y planas o expresiones booleanas enredadas. La [Explosión combinatoria](../explosión-combinatoria/) es la versión a nivel de clases, donde las variaciones se multiplican en muchos métodos o clases casi duplicados en lugar de ramas. Un [Argumento bandera](../argumento-bandera/) a menudo es la puerta por la que una rama nueva entra a una función. Y la [Función larga](../función-larga/) con frecuencia viaja junto con este olor, porque los condicionales son lo más fácil de seguir añadiendo.

## Por qué perjudica

**Es difícil de leer.** Cada rama duplica el número de caminos posibles que quien lee tiene que tener en mente. El anidamiento los multiplica. Una función con diez decisiones independientes tiene, en principio, más de mil caminos, y quien lee no tiene forma de saber qué combinaciones consideró de verdad el autor.

**Es difícil de cambiar con seguridad.** Cuando el comportamiento de una variante está repartido en varias ramas, cambiar esa variante significa encontrar cada rama que la menciona. Si se te pasa una, entregas una regla aplicada a medias. Añadir una variante significa leer toda la función para ver dónde se debería gestionar, lo que viola el [Principio abierto-cerrado](../principio-abierto-cerrado/): no puedes extender el comportamiento sin modificar el código que ya funciona.

**Es difícil de probar.** La cobertura de caminos crece de forma exponencial con las decisiones independientes. Los equipos responden probando los caminos comunes y esperando lo mejor, y los bugs viven en las combinaciones que nadie anotó.

**Esconde el dominio.** Una cadena de condiciones sobre `customer.tier`, `order.region` e `item.category` normalmente codifica conceptos reales del negocio: políticas de precios, reglas de envío, estados de cuenta. Enterrados en ramas, esos conceptos no tienen nombre, ni documentación, ni un hogar único. El vocabulario del negocio desaparece en la sintaxis.

**Atrae más de lo mismo.** La forma más barata de añadirle un caso especial a una función llena de casos especiales es otro `if`. Cada adición baja la vara para la siguiente, y por eso este olor crece de forma constante en lugar de aparecer de golpe.

## Causas

- **Trabajo incremental de funcionalidades.** Cada requisito es pequeño y urgente, y una rama nueva es el cambio más pequeño que lo satisface. Ningún commit aislado parece malo.
- **Códigos de tipo en lugar de tipos.** Un campo de cadena o enum como `kind: "standard" | "express" | "freight"` invita al código a hacer switch sobre él, y cada switch crece cuando llega un tipo nuevo. Ver [Obsesión por los primitivos](../obsesión-por-los-primitivos/).
- **Falta de modelado de estados.** Un objeto que avanza por un ciclo de vida (borrador, enviado, aprobado, despachado) pero guarda su estado como un campo termina con verificaciones de «si el estado es X e Y entonces» en todas partes. El patrón [Estado](../estado/) o una [Máquina de estados finitos](../máquina-de-estados-finitos/) harían explícitas las transiciones.
- **Verificaciones de nulos.** El código que tiene que defenderse en cada paso de un colaborador ausente acumula guardas `if (x != null)` que un [Objeto nulo](../objeto-nulo/) quitaría.
- **Adornos opcionales.** Las funcionalidades que envuelven el comportamiento central solo a veces (logs, descuentos, envoltura para regalo) se expresan como bloques `if (enabled)` alrededor de la lógica central en lugar de como capas de [Decorador](../decorador/).
- **Miedo a la indirección.** Los desarrolladores a veces evitan el polimorfismo porque «es más difícil de seguir», y terminan con algo todavía más difícil.

## Ejemplo

Esta es una función de cotización de envíos de una tienda en línea. Empezó con dos empresas de mensajería y una tarifa fija. Dos años después tiene este aspecto.

```typescript
type ShippingMethod = "standard" | "express" | "freight";
type Region = "domestic" | "eu" | "international";

interface Parcel {
  weightKg: number;
  hazardous: boolean;
  oversize: boolean;
}

interface QuoteRequest {
  method: ShippingMethod;
  region: Region;
  parcel: Parcel;
  memberTier: "none" | "silver" | "gold";
  promoCode?: string;
}

function quoteShippingCents(req: QuoteRequest): number {
  let cost = 0;
  if (req.method === "standard") {
    if (req.parcel.hazardous) {
      throw new Error("Standard shipping cannot carry hazardous goods");
    }
    if (req.region === "domestic") {
      cost = req.parcel.weightKg <= 2 ? 499 : 499 + Math.ceil(req.parcel.weightKg - 2) * 150;
    } else if (req.region === "eu") {
      cost = 1299 + Math.ceil(req.parcel.weightKg) * 200;
    } else {
      cost = 2499 + Math.ceil(req.parcel.weightKg) * 350;
    }
    if (req.memberTier === "gold" || (req.memberTier === "silver" && req.region === "domestic")) {
      cost = 0;
    }
  } else if (req.method === "express") {
    if (req.parcel.hazardous && req.region !== "domestic") {
      throw new Error("Express hazardous shipping is domestic only");
    }
    cost = req.region === "domestic" ? 1499 : req.region === "eu" ? 2999 : 5999;
    cost += Math.ceil(req.parcel.weightKg) * (req.region === "international" ? 500 : 250);
    if (req.parcel.hazardous) cost += 2000;
    if (req.memberTier === "gold") cost = Math.round(cost * 0.5);
  } else {
    if (req.parcel.weightKg < 30) {
      throw new Error("Freight requires at least 30 kg");
    }
    cost = 9999 + Math.ceil(req.parcel.weightKg) * 80;
    if (req.parcel.hazardous) cost += 5000;
  }
  if (req.parcel.oversize && req.method !== "freight") {
    cost += 1500;
  }
  if (req.promoCode === "FREESHIP" && req.method === "standard" && req.region === "domestic") {
    cost = 0;
  }
  return cost;
}
```

Cada línea aquí es una regla de negocio razonable. Juntas forman una función donde el descuento de miembro gold, el recargo por material peligroso y el cargo por sobredimensión se deciden cada uno en dos o tres lugares, y donde el orden de los bloques `if` finales importa de formas que nadie anotó. (¿`FREESHIP` cancela el cargo por sobredimensión? Aquí sí, por un accidente de orden). Añadir un cuarto método, digamos mensajería el mismo día, significa leerla toda.

La versión refactorizada le da a cada método de envío su propia [Estrategia](../estrategia/) y expresa los ajustes transversales como una lista ordenada de reglas pequeñas y con nombre.

```typescript
class ShippingNotAvailableError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ShippingNotAvailableError";
  }
}

interface ShippingRate {
  readonly method: ShippingMethod;
  /** Throws ShippingNotAvailableError when the method cannot carry this parcel. */
  baseCents(region: Region, parcel: Parcel): number;
}

const perKg = (weightKg: number, cents: number): number => Math.ceil(weightKg) * cents;

const standardRate: ShippingRate = {
  method: "standard",
  baseCents(region, parcel) {
    if (parcel.hazardous) {
      throw new ShippingNotAvailableError("Standard shipping cannot carry hazardous goods");
    }
    switch (region) {
      case "domestic":
        return 499 + perKg(Math.max(0, parcel.weightKg - 2), 150);
      case "eu":
        return 1299 + perKg(parcel.weightKg, 200);
      case "international":
        return 2499 + perKg(parcel.weightKg, 350);
    }
  },
};

const expressRate: ShippingRate = {
  method: "express",
  baseCents(region, parcel) {
    if (parcel.hazardous && region !== "domestic") {
      throw new ShippingNotAvailableError("Express hazardous shipping is domestic only");
    }
    const base = { domestic: 1499, eu: 2999, international: 5999 }[region];
    const perKgCents = region === "international" ? 500 : 250;
    return base + perKg(parcel.weightKg, perKgCents) + (parcel.hazardous ? 2000 : 0);
  },
};

const freightRate: ShippingRate = {
  method: "freight",
  baseCents(_region, parcel) {
    if (parcel.weightKg < 30) {
      throw new ShippingNotAvailableError("Freight requires at least 30 kg");
    }
    return 9999 + perKg(parcel.weightKg, 80) + (parcel.hazardous ? 5000 : 0);
  },
};

const rates: Record<ShippingMethod, ShippingRate> = {
  standard: standardRate,
  express: expressRate,
  freight: freightRate,
};

/** An adjustment sees the request and the running total, and returns the new total. */
interface Adjustment {
  readonly name: string;
  apply(req: QuoteRequest, cents: number): number;
}

const adjustments: readonly Adjustment[] = [
  {
    name: "member benefit",
    apply: (req, cents) => {
      if (req.method === "standard" && req.memberTier === "gold") return 0;
      if (req.method === "standard" && req.memberTier === "silver" && req.region === "domestic") return 0;
      if (req.method === "express" && req.memberTier === "gold") return Math.round(cents * 0.5);
      return cents;
    },
  },
  {
    name: "oversize surcharge",
    apply: (req, cents) => (req.parcel.oversize && req.method !== "freight" ? cents + 1500 : cents),
  },
  {
    name: "FREESHIP promotion",
    apply: (req, cents) =>
      req.promoCode === "FREESHIP" && req.method === "standard" && req.region === "domestic" ? 0 : cents,
  },
];

export function quoteShippingCents(req: QuoteRequest): number {
  const base = rates[req.method].baseCents(req.region, req.parcel);
  return adjustments.reduce((cents, adjustment) => adjustment.apply(req, cents), base);
}
```

Y el llamador no cambia de forma:

```typescript
const quote = quoteShippingCents({
  method: "express",
  region: "domestic",
  parcel: { weightKg: 3.2, hazardous: false, oversize: true },
  memberTier: "gold",
});
console.log(`Express quote: ${(quote / 100).toFixed(2)}`); // (1499 + 1000) * 0.5 + 1500 = 2750 cents
```

Cambiaron algunas cosas más allá de mover código. El cálculo de precio de cada método ahora vive en un objeto que puedes leer por separado y probar con un puñado de casos. El `switch` sobre `region` dentro de `standardRate` es exhaustivo sobre un tipo unión, así que el modo estricto de TypeScript marca un return faltante si alguien añade una región nueva. La pregunta de orden que antes era implícita ahora es explícita: los ajustes se ejecutan en el orden de la lista, la lista tiene nombres, y quien revisa puede ver que los beneficios de miembro van antes del cargo por sobredimensión y que la promoción va al final, exactamente como se comportaba la función antigua. Como esto es una refactorización, conserva ese comportamiento; si el negocio decide que los miembros gold tampoco deberían pagar el cargo por sobredimensión, ahora es una reordenación de una línea en lugar de un proyecto de arqueología. Un método nuevo como la mensajería el mismo día es un `ShippingRate` nuevo más una entrada en `rates`; el tipo `Record<ShippingMethod, ShippingRate>` se niega a compilar hasta que la añadas.

Fíjate en lo que *no* pasó: todavía hay condicionales. El objetivo nunca fue tener cero sentencias `if`. Era darle a cada decisión un hogar y un nombre, y mantener cada condicional restante lo bastante corto para leerlo de un vistazo.

## Refactorizaciones que ayudan

Empieza con la refactorización más barata que aclare el código, y recurre a los patrones solo cuando la variación sea real y recurrente.

- [Descomponer condicional](../descomponer-condicional/): extrae la condición y cada rama a funciones bien nombradas. A menudo basta por sí sola para una expresión booleana densa, y es un buen primer paso antes de algo más grande.
- [Consolidar expresión condicional](../consolidar-expresión-condicional/): fusiona varias verificaciones que llevan al mismo resultado en una sola condición con nombre.
- [Reemplazar condicional anidado con cláusulas de guarda](../reemplazar-condicional-anidado-con-cláusulas-de-guarda/): gestiona primero los casos inusuales y retorna pronto, lo que aplana el [Código en flecha](../código-en-flecha/) para que el camino principal se lea de corrido hacia abajo.
- [Reemplazar lógica condicional con estrategia](../reemplazar-lógica-condicional-con-estrategia/): el remedio principal de Kerievsky cuando las ramas eligen entre variantes de un algoritmo, como en el ejemplo de envíos.
- [Reemplazar condicional con polimorfismo](../reemplazar-condicional-con-polimorfismo/): la versión de Fowler, donde la variación pertenece al tipo de un objeto que ya tienes. Combínala con [Reemplazar código de tipo con subclases](../reemplazar-código-de-tipo-con-subclases/) cuando el tipo hoy es una cadena o un enum.
- [Introducir objeto nulo](../introducir-objeto-nulo/): quita las verificaciones de nulos repetidas dándole al caso de «aquí no hay nada» un objeto con comportamiento que no hace nada.
- Modela la ramificación guiada por el ciclo de vida con el patrón [Estado](../estado/) o con una [Máquina de estados finitos](../máquina-de-estados-finitos/) explícita. Kerievsky llama a esto «Replace State-Altering Conditionals with State».
- Envuelve el comportamiento opcional adicional con un [Decorador](../decorador/), lo que Kerievsky describe como «Move Embellishment to Decorator».
- Cuando las reglas son de las personas del negocio y cambian a menudo, considera una [Especificación](../especificación/) para predicados componibles, o un [Motor de reglas](../motor-de-reglas/) o una [tabla de decisión](https://en.wikipedia.org/wiki/Decision_table) guardada como datos.

## Cuándo usarlo

Tolerar el olor es una elección razonable en estas situaciones:

- El condicional es largo pero plano y mapea una entrada a una salida, como un `switch` de un código de error a un mensaje. Una tabla de búsqueda o un `switch` simple es más claro que una jerarquía de clases.
- La ramificación vive en una sola función bien probada que rara vez cambia. Refactorizar código estable hacia patrones gana poco y arriesga regresiones.
- El código está en una frontera del sistema (analizar una solicitud, despachar un comando de CLI, mapear una fila de base de datos) donde un switch central es el lugar honesto para tomar la decisión. Una fábrica que elige una estrategia es en sí misma un condicional, y eso está bien.
- Estás haciendo un prototipo y todavía no se conocen las variaciones. Espera a que la tercera o cuarta variante te muestre el eje real de cambio antes de introducir abstracciones; las estrategias prematuras se convierten en [Generalidad especulativa](../generalidad-especulativa/).
- Bucles internos críticos para el rendimiento donde importa la sobrecarga medida del despacho dinámico. Esto es más raro de lo que la gente supone, así que mide primero.

## Cuándo no usarlo

El olor se tiene que corregir, no tolerar, en estas situaciones:

- La misma función cambia en la mayoría de las versiones, y cada cambio añade una rama. Esa es la señal más clara de que la variación merece su propio hogar.
- Siguen apareciendo bugs en combinaciones de condiciones, o quienes revisan no pueden contestar «¿qué pasa cuando X e Y?» sin ejecutar el código.
- El mismo código de tipo o campo de estado se prueba en varios lugares dentro de la función, o entre funciones (y en ese punto también tienes [Switches repetidos](../switches-repetidos/)).
- El condicional codifica el ciclo de vida de un objeto y son posibles las transiciones ilegales. Modela los estados de forma explícita, idealmente siguiendo [Haz irrepresentables los estados ilegales](../haz-irrepresentables-los-estados-ilegales/).
- Las pruebas requieren una preparación grande y repetitiva para llegar a una sola rama, así que la cobertura es baja y va a la baja.
- Distintos equipos o dueños del negocio son responsables de distintas ramas, así que la función se ha convertido en un punto caliente de conflictos de merge.

## Patrones relacionados

- [Switches repetidos](../switches-repetidos/): el mismo condicional duplicado entre funciones; la complejidad condicional es un condicional denso en un solo lugar.
- [Código en flecha](../código-en-flecha/): la forma de anidamiento profundo que a menudo toma la complejidad condicional; las cláusulas de guarda corrigen la forma.
- [Explosión combinatoria](../explosión-combinatoria/): variaciones multiplicadas en muchos métodos o clases en lugar de muchas ramas.
- [Función larga](../función-larga/): suele aparecer junto, porque las ramas son lo más fácil de añadir.
- [Argumento bandera](../argumento-bandera/): un parámetro booleano que obliga a una rama dentro del llamado, a menudo como empieza la complejidad.
- [Estrategia](../estrategia/): el patrón que más se extrae de un condicional complejo que elige un algoritmo.
- [Estado](../estado/): el patrón que hay que extraer cuando las ramas dependen del ciclo de vida de un objeto.
- [Principio abierto-cerrado](../principio-abierto-cerrado/): el principio que los condicionales complejos suelen violar.

## Referencias y lecturas adicionales

- Joshua Kerievsky, *Refactoring to Patterns*, Addison-Wesley, 2004. Le pone nombre al olor Conditional Complexity y cataloga Replace Conditional Logic with Strategy, Move Embellishment to Decorator, Replace State-Altering Conditionals with State e Introduce Null Object.
- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, 2.ª edición, Addison-Wesley, 2018. El capítulo sobre simplificar la lógica condicional cubre Decompose Conditional, las cláusulas de guarda y Replace Conditional with Polymorphism. <https://martinfowler.com/books/refactoring.html>
- Martin Fowler, «Replace Conditional with Polymorphism», catálogo de Refactoring. <https://refactoring.com/catalog/replaceConditionalWithPolymorphism.html>
- Martin Fowler, «FlagArgument», martinfowler.com, 2011. <https://martinfowler.com/bliki/FlagArgument.html>
- Erich Gamma, Richard Helm, Ralph Johnson y John Vlissides, *Design Patterns: Elements of Reusable Object-Oriented Software*, Addison-Wesley, 1994. Los patrones Strategy, State y Decorator.
- William C. Wake, *Refactoring Workbook*, Addison-Wesley, 2003. Ejercicios sobre olores cargados de condicionales y sus curas.
- Thomas J. McCabe, «A Complexity Measure», *IEEE Transactions on Software Engineering*, SE-2(4), 1976. El origen de la complejidad ciclomática. <https://doi.org/10.1109/TSE.1976.233837>
- G. Ann Campbell, «Cognitive Complexity: A new way of measuring understandability», white paper de SonarSource, 2018. Una métrica que penaliza el anidamiento más que la complejidad ciclomática.
- Manual de TypeScript, «Narrowing», incluida la verificación de exhaustividad con `never`. <https://www.typescriptlang.org/docs/handbook/2/narrowing.html>
- Wikipedia, «Code smell». <https://en.wikipedia.org/wiki/Code_smell>
