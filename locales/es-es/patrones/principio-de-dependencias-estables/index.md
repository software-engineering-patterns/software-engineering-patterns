---
title: Principio de dependencias estables
slug: principio-de-dependencias-estables
category: principles
kind: principle
summary: Haz que cada dependencia entre componentes apunte hacia el componente más estable, para que el código diseñado para cambiar a menudo nunca sea algo de lo que dependa código difícil de cambiar.
aliases:
  - SDP
  - Depende en la dirección de la estabilidad
  - Stable Dependencies Principle
  - Depend in the Direction of Stability
tags:
  - architecture
  - modularity
  - component-design
  - coupling
  - metrics
related:
  - principio-de-dependencias-acíclicas
  - principio-de-abstracciones-estables
  - principio-de-inversión-de-dependencias
  - principio-de-cierre-común
  - función-de-aptitud-de-arquitectura
  - arquitectura-hexagonal
  - arquitectura-limpia
  - interfaz-separada
---
# Principio de dependencias estables

## Resumen

El Principio de dependencias estables (SDP, por sus siglas en inglés) dice que las dependencias entre componentes deberían apuntar en la dirección de la estabilidad. Un componente del que dependen muchos otros es difícil de cambiar, porque cada cambio se propaga hacia sus dependientes. Si un componente así depende de algo volátil, la volatilidad se filtra y el componente estable se vuelve difícil de cambiar *y* obligado a cambiar. Robert C. Martin ofrece una métrica simple, la inestabilidad, para verificar la regla: cada componente debería depender solo de componentes más estables que él.

## Enunciado

Martin lo enuncia en pocas palabras:

> Depende en la dirección de la estabilidad.

Con su métrica de inestabilidad `I`, la regla se vuelve verificable: el `I` de un componente debería ser mayor que el `I` de los componentes de los que depende. En otras palabras, la inestabilidad debería disminuir a medida que sigues las flechas de dependencia.

## Origen

Martin introdujo el principio en los noventa en sus columnas de *C++ Report* sobre el diseño de paquetes, incluida «Stability» (1997), y lo reunió en *Agile Software Development: Principles, Patterns, and Practices* (2002). En *Clean Architecture* (2017) es el segundo de los tres principios de acoplamiento de componentes, entre el [Principio de dependencias acíclicas](../principio-de-dependencias-acíclicas/) y el [Principio de abstracciones estables](../principio-de-abstracciones-estables/). Las métricas que lo sostienen, el acoplamiento aferente, el acoplamiento eferente y la inestabilidad, se resumen en el artículo de Wikipedia sobre las [métricas de paquetes de software](https://en.wikipedia.org/wiki/Software_package_metrics).

## Explicación

«Estable» aquí no significa «cambia rara vez» ni «tiene pocos errores». Martin define la estabilidad como la resistencia al cambio: cuánto trabajo cuesta cambiar un componente. La fuente principal de ese trabajo son los dependientes. Un componente del que dependen otros veinte es difícil de cambiar, porque cada cambio debe verificarse contra veinte consumidores. Es *responsable* ante ellos. Un componente que no depende de nada más es *independiente*: nada fuera de él lo obliga a cambiar. Los componentes más estables son responsables e independientes a la vez. Los más inestables no tienen a nadie que dependa de ellos y dependen de muchas cosas.

Martin mide esto con dos recuentos:

- **Fan-in**, o acoplamientos aferentes (`Ca`): las dependencias entrantes, el número de clases fuera del componente que dependen de clases dentro de él.
- **Fan-out**, o acoplamientos eferentes (`Ce`): las dependencias salientes, el número de clases dentro del componente que dependen de clases fuera de él.

La inestabilidad es `I = Fan-out / (Fan-in + Fan-out)`. Va de 0, máximamente estable, a 1, máximamente inestable. Un componente de interfaz de usuario que nadie importa tiene `I = 1`; es libre de cambiar. Un núcleo compartido de tipos centrales que todo el mundo importa y que no importa nada tiene `I = 0`.

De ahí se sigue el principio. Algunos componentes *deberían* ser volátiles: las partes del sistema donde esperas cambios frecuentes, como la interfaz de usuario, los experimentos y las integraciones con proveedores que cambian rápido. Esos componentes deben ser fáciles de cambiar, lo que significa que pocas cosas pueden depender de ellos. Si un componente estable depende de uno volátil, pasan dos cosas malas. El componente volátil se vuelve difícil de cambiar, porque ahora algo importante depende de él. Y el componente estable hereda la volatilidad, porque cada vez que cambia lo volátil, lo estable puede tener que cambiar también, y lo mismo *sus* dependientes.

El SDP es fácil de confundir con sus hermanos. El [Principio de dependencias acíclicas](../principio-de-dependencias-acíclicas/) prohíbe los ciclos pero no dice nada de la dirección dentro de un grafo acíclico. El [Principio de abstracciones estables](../principio-de-abstracciones-estables/) dice que los componentes estables también deberían ser abstractos, para que ser difíciles de cambiar no les impida extenderse. El [Principio de inversión de dependencias](../principio-de-inversión-de-dependencias/) (DIP) es la herramienta que usas para corregir las violaciones del SDP: te permite invertir una flecha introduciendo una interfaz en el componente estable.

## Ejemplo

Una tienda en línea tiene estos componentes: `web-app`, `checkout`, `catalog`, `pricing`, `experiments` (pruebas A/B y banderas de funcionalidades), `analytics` y `shared-kernel`. `pricing` lo usan tanto checkout como catalog. Alguien agregó una dependencia de `pricing` a `experiments` para poder probar los descuentos.

El verificador de abajo calcula la inestabilidad a partir de un grafo a nivel de componentes e informa de cada arista que apunta de un componente más estable a uno menos estable. Por simplicidad cuenta las aristas entre componentes en lugar de las clases, que es una aproximación común.

```typescript
export type DependencyGraph = Readonly<Record<string, readonly string[]>>;

export interface ComponentMetrics {
  fanIn: number;
  fanOut: number;
  instability: number; // fanOut / (fanIn + fanOut); 0 = stable, 1 = unstable
}

export interface SdpViolation {
  from: string;
  to: string;
  fromInstability: number;
  toInstability: number;
}

export function computeMetrics(graph: DependencyGraph): Map<string, ComponentMetrics> {
  const names = new Set(Object.keys(graph));
  for (const deps of Object.values(graph)) for (const dep of deps) names.add(dep);

  const fanIn = new Map<string, number>();
  for (const deps of Object.values(graph)) {
    for (const dep of new Set(deps)) fanIn.set(dep, (fanIn.get(dep) ?? 0) + 1);
  }

  const metrics = new Map<string, ComponentMetrics>();
  for (const name of names) {
    const inCount = fanIn.get(name) ?? 0;
    const outCount = new Set(graph[name] ?? []).size;
    const total = inCount + outCount;
    metrics.set(name, { fanIn: inCount, fanOut: outCount, instability: total === 0 ? 0 : outCount / total });
  }
  return metrics;
}

export function findSdpViolations(graph: DependencyGraph, tolerance = 0): SdpViolation[] {
  const metrics = computeMetrics(graph);
  const violations: SdpViolation[] = [];
  for (const [from, deps] of Object.entries(graph)) {
    const fromI = metrics.get(from)!.instability;
    for (const to of deps) {
      const toI = metrics.get(to)!.instability;
      if (toI > fromI + tolerance) violations.push({ from, to, fromInstability: fromI, toInstability: toI });
    }
  }
  return violations;
}
```

Ejecútalo sobre el grafo actual:

```typescript
const current: DependencyGraph = {
  "web-app": ["checkout", "catalog"],
  checkout: ["pricing", "shared-kernel"],
  catalog: ["pricing", "shared-kernel"],
  pricing: ["shared-kernel", "experiments"],
  experiments: ["analytics", "shared-kernel"],
  analytics: ["shared-kernel"],
  "shared-kernel": [],
};

console.table([...computeMetrics(current)].map(([name, m]) => ({ name, ...m, instability: m.instability.toFixed(2) })));
console.log(findSdpViolations(current));
// [{ from: "pricing", to: "experiments", fromInstability: 0.5, toInstability: 0.666... }]
```

`pricing` tiene dos dependientes y dos dependencias, así que `I = 0.50`. `experiments` tiene un dependiente y dos dependencias, así que `I = 0.67`. La flecha apunta cuesta arriba. En la práctica, esto se nota en que el equipo de experimentos no puede cambiar la API de sus banderas sin romper los precios, y en que el equipo de precios tiene que volver a desplegar cada vez que se actualiza una biblioteca de banderas.

La corrección es la inversión de dependencias. `pricing` declara la pequeña interfaz que necesita; `experiments` la implementa; la raíz de composición en `web-app` los conecta.

```typescript
// packages/pricing/src/discount-policy.ts
export interface DiscountPolicySource {
  percentOffFor(customerId: string, sku: string): number; // 0..100
}

export function priceCents(listCents: number, customerId: string, sku: string, policy: DiscountPolicySource): number {
  const percent = Math.min(100, Math.max(0, policy.percentOffFor(customerId, sku)));
  return Math.round(listCents * (100 - percent) / 100);
}

// packages/experiments/src/experiment-discounts.ts
import type { DiscountPolicySource } from "@shop/pricing";

export class ExperimentDiscounts implements DiscountPolicySource {
  constructor(private readonly variantOf: (experiment: string, customerId: string) => "control" | "treatment") {}
  percentOffFor(customerId: string, _sku: string): number {
    return this.variantOf("spring-discount-2026", customerId) === "treatment" ? 10 : 0;
  }
}
```

El grafo nuevo, con `web-app` dependiendo ahora también de `experiments` para conectarlo:

```typescript
const fixed: DependencyGraph = {
  "web-app": ["checkout", "catalog", "experiments"],
  checkout: ["pricing", "shared-kernel"],
  catalog: ["pricing", "shared-kernel"],
  pricing: ["shared-kernel"],
  experiments: ["pricing", "analytics", "shared-kernel"],
  analytics: ["shared-kernel"],
  "shared-kernel": [],
};

console.log(findSdpViolations(fixed)); // []
```

`pricing` ahora tiene tres dependientes y una dependencia (`I = 0.25`), y `experiments` tiene un dependiente y tres dependencias (`I = 0.75`). Cada flecha apunta hacia una inestabilidad menor. El equipo de experimentos puede cambiar libremente sus detalles internos siempre que siga implementando una interfaz de cuatro líneas de la que es dueño el equipo de precios.

## Cuándo usarlo

- Estás organizando una base de código en componentes (paquetes, módulos, bibliotecas) que distintos equipos poseen y cambian a ritmos distintos.
- Un componente muy usado sigue viéndose obligado a publicarse por cambios en otros lados.
- Estás decidiendo dónde poner una interfaz entre dos componentes y quieres una respuesta con fundamento.
- Quieres una verificación automatizada de arquitectura que vaya más allá de «sin ciclos».
- Estás revisando una dependencia nueva de un componente central hacia algo periférico, como el SDK de un proveedor, un framework de experimentos o una biblioteca de interfaz.

## Cuándo no usarlo

- En una base de código pequeña con un solo equipo y un puñado de módulos, donde la métrica es ruido y una conversación es más barata.
- En las bibliotecas de terceros que no controlas; su estabilidad es una propiedad de quienes las mantienen, no de tu grafo de importaciones. Envuelve las volátiles detrás de tu propia interfaz.
- Como una regla numérica exacta a nivel de clases. La métrica está diseñada para componentes; aplicarla a cada par de clases produce violaciones sin sentido.
- En los componentes que son hojas deliberadamente inestables, como las pruebas, los scripts y los puntos de entrada de las aplicaciones. Se espera que dependan de todo.
- Cuando un componente es estable por razones que la métrica no puede ver (un estándar publicado, un protocolo congelado), y depender de él desde algo menos estable obviamente está bien. Usa el juicio por encima de la aritmética.

## Cómo aplicar el principio

Decide qué componentes *quieres* que sean volátiles. Martin señala que la métrica solo mide la estructura de dependencias, mientras que la volatilidad trata del cambio esperado. La interfaz de usuario, las integraciones, los experimentos y las políticas que cambian con el negocio normalmente están pensados para ser volátiles. Las reglas centrales del dominio, los tipos compartidos y las interfaces abstractas normalmente están pensados para ser estables.

Calcula la métrica y busca las flechas cuesta arriba. Un grafo a nivel de componentes es fácil de extraer de los manifiestos del workspace o de las sentencias de importación, como en el ejemplo. Trata el resultado como el inicio de una conversación, no como un veredicto.

Corrige las violaciones moviendo la interfaz, no el código. El movimiento habitual es declarar una interfaz en el componente estable e implementarla en el volátil, como en los puertos y adaptadores de la [Arquitectura hexagonal](../arquitectura-hexagonal/). Si el componente estable solo necesita datos, pásale los datos. Si ambos componentes comparten algo, extráelo a un componente nuevo y más estable del que ambos dependan.

Haz abstractos los componentes estables. Un componente con `I` cercano a 0 es difícil de cambiar, así que debería contener cosas que rara vez necesitas cambiar: interfaces, tipos y reglas centrales. Ese es el [Principio de abstracciones estables](../principio-de-abstracciones-estables/), y es la razón por la que el SDP y el DIP funcionan juntos.

Automatiza la verificación. Agrega el buscador de violaciones a la CI como una [Función de aptitud de arquitectura](../función-de-aptitud-de-arquitectura/), con una pequeña tolerancia para evitar oscilaciones con valores casi iguales, y aprieta poco a poco el recuento de violaciones hacia abajo.

## Mal uso y límites

La métrica es un indicador indirecto. Cuenta dependencias, no la frecuencia real de cambio, la importancia para el negocio ni la calidad. Un componente puede tener una inestabilidad baja según la fórmula y aun así cambiar todos los días porque sus requisitos cambian. Combina la métrica con la historia del control de versiones: un componente con `I` bajo y mucha rotación es el verdadero punto caliente.

La estabilidad no es una virtud en sí misma. Un sistema en el que cada componente es máximamente estable no puede cambiar en absoluto. Martin señala que quieres una mezcla: componentes estables en el núcleo e inestables en los bordes, con las flechas yendo de los bordes hacia dentro. Es la misma forma que la [Arquitectura limpia](../arquitectura-limpia/) y su regla de dependencias.

La inversión se puede exagerar. Introducir una interfaz en cada arista, «por si acaso», agrega indirección en todas partes y hace el código más difícil de leer. Invierte donde haya una violación real o una razón clara para esperar volatilidad.

El recuento importa. La definición original de Martin cuenta las clases que cruzan la frontera, mientras que muchas herramientas cuentan aristas entre componentes o archivos. Conteos distintos dan números distintos. Elige uno, aplícalo de forma consistente y compara los componentes entre sí en lugar de contra umbrales absolutos.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Mantiene el código volátil fácil de cambiar y el código central aislado de él | Requiere decidir qué componentes deberían ser volátiles |
| Da una regla medible y automatizable para la dirección de las dependencias | La métrica de inestabilidad es un indicador indirecto y puede engañar |
| Reduce las publicaciones forzadas de los componentes muy usados | Corregir las violaciones agrega interfaces y código de cableado |
| Fomenta una arquitectura clara del núcleo hacia los bordes | Aplicado en exceso, lleva a indirección en todas partes |
| Se combina de forma natural con el DIP y el Principio de abstracciones estables | Poco valor en sistemas pequeños o bases de código de un solo equipo |

La tensión central está entre la flexibilidad y la fiabilidad. Todo el mundo quiere depender de cosas que no cambiarán bajo sus pies, y todo el mundo quiere que su propio código sea libre de cambiar. El SDP reconcilia las dos cosas ordenando los componentes de modo que las cosas que deben quedarse quietas sean de las que se depende, y que nadie dependa de las cosas que deben moverse libremente. El precio es un poco más de abstracción en las fronteras donde se encuentran esos dos tipos de código.

## Patrones relacionados

- [Principio de dependencias acíclicas](../principio-de-dependencias-acíclicas/): el requisito previo; sin ciclos, el SDP decide hacia dónde debe apuntar cada arista.
- [Principio de abstracciones estables](../principio-de-abstracciones-estables/): los componentes estables deberían ser abstractos, para poder extenderse sin cambiarse.
- [Principio de inversión de dependencias](../principio-de-inversión-de-dependencias/): la técnica estándar para invertir una dependencia cuesta arriba.
- [Principio de cierre común](../principio-de-cierre-común/): agrupar el código que cambia junto reduce el número de aristas que cruzan fronteras de volatilidad.
- [Interfaz separada](../interfaz-separada/): el patrón de declarar una interfaz en un componente e implementarla en otro, como en el ejemplo.
- [Arquitectura hexagonal](../arquitectura-hexagonal/): pone el código estable del dominio en el centro y los adaptadores volátiles en los bordes.
- [Arquitectura limpia](../arquitectura-limpia/): su regla de dependencias es el SDP aplicado a capas concéntricas.
- [Función de aptitud de arquitectura](../función-de-aptitud-de-arquitectura/): ejecuta automáticamente la verificación de inestabilidad en la CI.

## Referencias y lecturas adicionales

- Robert C. Martin, *Clean Architecture: A Craftsman's Guide to Software Structure and Design*, Prentice Hall, 2017. <https://www.pearson.com/en-us/subject-catalog/p/clean-architecture-a-craftsman-s-guide-to-software-structure-and-design/P200000009528>
- Robert C. Martin, *Agile Software Development: Principles, Patterns, and Practices*, Prentice Hall, 2002.
- Robert C. Martin, «Stability», *C++ Report*, 1997.
- Robert C. Martin, «OO Design Quality Metrics: An Analysis of Dependencies», 1994. El artículo que introdujo las métricas de inestabilidad y abstracción.
- Wikipedia, «Stable dependencies principle». <https://en.wikipedia.org/wiki/Stable_dependencies_principle>
- Wikipedia, «Software package metrics». <https://en.wikipedia.org/wiki/Software_package_metrics>
- Neal Ford, Rebecca Parsons y Patrick Kua, *Building Evolutionary Architectures*, O'Reilly Media, 2017.
- Adam Tornhill, *Your Code as a Crime Scene*, Pragmatic Bookshelf, 2015. Combina la historia del control de versiones con la estructura para encontrar puntos calientes, un complemento útil de la métrica de inestabilidad.
