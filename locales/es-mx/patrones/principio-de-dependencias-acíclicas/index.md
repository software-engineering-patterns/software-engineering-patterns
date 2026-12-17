---
title: Principio de dependencias acíclicas
slug: principio-de-dependencias-acíclicas
category: principles
kind: principle
summary: No permitas ciclos en el grafo de dependencias entre componentes, para que cada componente se pueda compilar, probar y publicar sin arrastrar todo lo que depende de él.
aliases:
  - ADP
  - Sin dependencias cíclicas
  - Acyclic Dependencies Principle
  - No Cyclic Dependencies
tags:
  - architecture
  - modularity
  - component-design
  - coupling
related:
  - dependencia-circular
  - principio-de-dependencias-estables
  - principio-de-abstracciones-estables
  - principio-de-inversión-de-dependencias
  - principio-de-cierre-común
  - arquitectura-en-capas
  - monolito-modular
  - función-de-aptitud-de-arquitectura
---
# Principio de dependencias acíclicas

## Resumen

El Principio de dependencias acíclicas (ADP, por sus siglas en inglés) dice que el grafo de dependencias entre tus componentes (paquetes, módulos, bibliotecas, servicios) no debe contener ciclos. Si la facturación depende de los pedidos y los pedidos dependen de la facturación, ya no son dos componentes; son un solo componente partido en dos carpetas, y ninguno puede cambiar, compilarse, probarse ni publicarse por separado. Mantener el grafo como un grafo dirigido acíclico le da a cada componente un conjunto claro de cosas de las que depende y un conjunto claro de cosas que puede ignorar.

## Enunciado

Robert C. Martin enuncia el principio así:

> No permitas ciclos en el grafo de dependencias de los componentes.

Las formulaciones anteriores usaban "paquete" en lugar de "componente". De cualquier forma, la unidad es un grupo de código que se compila, se versiona o tiene dueño en conjunto, no una clase individual. El principio se aplica dondequiera que tengas esas unidades: workspaces de npm en un monorepo, módulos en un [Monolito modular](../monolito-modular/), JAR de Java, ensamblados de .NET o servicios que se llaman entre sí.

## Origen

Martin introdujo el principio a mediados de los noventa en su columna de *C++ Report*, como uno de un conjunto de principios de diseño de paquetes, y los reunió en *Agile Software Development: Principles, Patterns, and Practices* (2002). Volvió a ellos en *Clean Architecture* (2017), donde el ADP encabeza los tres principios de "acoplamiento de componentes" junto con el [Principio de dependencias estables](../principio-de-dependencias-estables/) y el [Principio de abstracciones estables](../principio-de-abstracciones-estables/). Los principios complementarios de "cohesión de componentes" son el Principio de equivalencia entre reutilización y liberación, el [Principio de cierre común](../principio-de-cierre-común/) y el Principio de reutilización común. Wikipedia los agrupa como los [principios de paquetes](https://en.wikipedia.org/wiki/Package_principles).

Martin motiva el ADP con lo que llama el "síndrome de la mañana siguiente": te vas a casa con tu código funcionando, regresas a la mañana siguiente y lo encuentras roto porque alguien cambió algo de lo que dependes. En un equipo grande, todo el mundo le pisa los pies a todo el mundo. Una solución histórica fue la "compilación semanal", donde quienes desarrollan trabajan aislados cuatro días e integran el quinto; luego la integración crece hasta comerse la semana. La solución que prefiere Martin es particionar el sistema en componentes publicables en los que los equipos puedan trabajar de forma independiente, lo que solo funciona si las dependencias entre esos componentes forman un grafo dirigido acíclico.

## Explicación

En un [grafo dirigido acíclico](https://en.wikipedia.org/wiki/Directed_acyclic_graph), siempre puedes encontrar un orden en el que procesar los nodos de modo que cada uno venga después de todo aquello de lo que depende. Ese orden, un ordenamiento topológico, es lo que te permite compilar y publicar los componentes de abajo hacia arriba. Piensa en lo que te da.

- **Publicación independiente.** Para publicar una versión nueva de `pricing`, necesitas verificarla contra los componentes de los que depende. No necesitas recompilar nada que esté por encima de ella.
- **Pruebas enfocadas.** Para probar `orders`, compilas `orders` y sus dependencias. No necesitas el sistema completo.
- **Impacto claro.** Cuando cambias `catalog`, los componentes afectados son exactamente los que dependen de él de forma transitiva, y puedes listarlos.
- **Un orden de compilación sensato.** Las herramientas pueden compilar y publicar los componentes en orden de dependencias sin casos especiales.

Un ciclo destruye las cuatro cosas. Si `orders` depende de `billing`, y `billing` depende de `customers`, y `customers` depende de `orders`, entonces esos tres son una sola unidad fuertemente conexa. Cambiar cualquiera de ellos puede romper a los otros. Probar uno requiere compilar los tres. Publicar uno requiere publicar los tres juntos. Y el ciclo también arrastra todo aquello de lo que depende cada uno, así que el radio de impacto es mayor de lo que parece.

Los ciclos también estorban la comprensión. En un grafo acíclico, puedes entender un componente entendiéndolo a él y a lo que está debajo. En un ciclo no hay "debajo"; para entender cualquier cosa debes entender todo lo que hay en el ciclo.

Es útil separar el ADP de sus vecinos. La [Dependencia circular](../dependencia-circular/) es el antipatrón que el ADP prohíbe, y el catálogo también la describe a nivel de clases y módulos. El [Principio de dependencias estables](../principio-de-dependencias-estables/) supone un grafo acíclico y va más allá, diciendo en qué *dirección* debería apuntar cada arista. El [Principio de inversión de dependencias](../principio-de-inversión-de-dependencias/) es una técnica, la herramienta más común para romper un ciclo sin fusionar componentes.

## Ejemplo

Un sistema de gestión de pedidos tiene un componente `orders` y un componente `billing`. Cuando se hace un pedido, `orders` le pide una factura a `billing`. Para construir la factura, `billing` volvía a meterse en `orders` para cargar las líneas del pedido. Eso creó un ciclo.

```typescript
// packages/orders/src/place-order.ts
import { createInvoice } from "@shop/billing";
import { OrderRepository } from "./order-repository.js";

export async function placeOrder(repo: OrderRepository, orderId: string): Promise<void> {
  await repo.markPlaced(orderId);
  await createInvoice(orderId);
}

// packages/billing/src/create-invoice.ts
import { defaultOrderRepository } from "@shop/orders"; // the edge that closes the cycle

export async function createInvoice(orderId: string): Promise<string> {
  const order = await defaultOrderRepository.findById(orderId);
  const totalCents = order.lines.reduce((sum, l) => sum + l.unitPriceCents * l.quantity, 0);
  return saveInvoice(order.customerId, totalCents);
}
declare function saveInvoice(customerId: string, totalCents: number): Promise<string>;
```

Hay dos correcciones estándar. La primera es aplicar la inversión de dependencias: `billing` declara exactamente los datos que necesita y `orders` los aporta. La arista de `billing` a `orders` desaparece.

```typescript
// packages/billing/src/create-invoice.ts
export interface InvoiceRequest {
  orderId: string;
  customerId: string;
  lines: readonly { sku: string; quantity: number; unitPriceCents: number }[];
}

export async function createInvoice(request: InvoiceRequest): Promise<string> {
  const totalCents = request.lines.reduce((sum, l) => sum + l.unitPriceCents * l.quantity, 0);
  return saveInvoice(request.customerId, totalCents);
}
declare function saveInvoice(customerId: string, totalCents: number): Promise<string>;

// packages/orders/src/place-order.ts
import { createInvoice, type InvoiceRequest } from "@shop/billing";
import type { OrderRepository } from "./order-repository.js";

export async function placeOrder(repo: OrderRepository, orderId: string): Promise<string> {
  const order = await repo.markPlaced(orderId);
  const request: InvoiceRequest = { orderId: order.id, customerId: order.customerId, lines: order.lines };
  return createInvoice(request);
}
```

La segunda corrección es extraer un componente nuevo del que ambos dependan. Si `orders` y `billing` compartían, digamos, un cálculo de impuestos, moverlo a un componente nuevo `tax` que ambos importen convierte el ciclo en una "V". Martin señala que esta segunda corrección hace que la estructura de componentes cambie a medida que el sistema crece, lo cual es normal: el grafo de componentes se moldea según la facilidad de compilación y de mantenimiento, no se dibuja una sola vez al principio.

Corregir un ciclo no basta; quieres enterarte del siguiente antes de que se fusione. Aquí hay un pequeño verificador basado en el algoritmo de Tarjan de [componentes fuertemente conexas](https://en.wikipedia.org/wiki/Strongly_connected_component). Cada componente fuertemente conexa con más de un miembro, o con un miembro que depende de sí mismo, es un ciclo.

```typescript
export type DependencyGraph = Readonly<Record<string, readonly string[]>>;

export function findCycles(graph: DependencyGraph): string[][] {
  let nextIndex = 0;
  const index = new Map<string, number>();
  const lowLink = new Map<string, number>();
  const stack: string[] = [];
  const onStack = new Set<string>();
  const cycles: string[][] = [];

  const visit = (node: string): void => {
    index.set(node, nextIndex);
    lowLink.set(node, nextIndex);
    nextIndex++;
    stack.push(node);
    onStack.add(node);

    for (const dep of graph[node] ?? []) {
      if (!index.has(dep)) {
        visit(dep);
        lowLink.set(node, Math.min(lowLink.get(node)!, lowLink.get(dep)!));
      } else if (onStack.has(dep)) {
        lowLink.set(node, Math.min(lowLink.get(node)!, index.get(dep)!));
      }
    }

    if (lowLink.get(node) === index.get(node)) {
      const members: string[] = [];
      let member: string;
      do {
        member = stack.pop()!;
        onStack.delete(member);
        members.push(member);
      } while (member !== node);
      if (members.length > 1 || (graph[node] ?? []).includes(node)) cycles.push(members.reverse());
    }
  };

  for (const node of Object.keys(graph)) if (!index.has(node)) visit(node);
  return cycles;
}
```

En la CI, genera el grafo a partir de los manifiestos de tu workspace o de las sentencias de importación, y haz fallar la compilación si aparece cualquier ciclo. Esta es una [Función de aptitud de arquitectura](../función-de-aptitud-de-arquitectura/): una prueba automatizada de una propiedad estructural.

```typescript
import { test } from "node:test";
import assert from "node:assert/strict";
import { findCycles } from "./find-cycles.js";
import { loadWorkspaceGraph } from "./workspace-graph.js"; // reads each package.json's dependencies

test("component dependency graph is acyclic", async () => {
  const graph = await loadWorkspaceGraph("packages");
  const cycles = findCycles(graph);
  assert.deepEqual(cycles, [], `Dependency cycles found:\n${cycles.map((c) => c.join(" -> ")).join("\n")}`);
});
```

Para este grafo, `findCycles({ orders: ["billing"], billing: ["customers"], customers: ["orders"], catalog: [] })` devuelve un solo ciclo que contiene `orders`, `billing` y `customers`. Las herramientas existentes hacen el mismo trabajo a nivel de archivo: `madge --circular`, la regla `import/no-cycle` de ESLint, la regla `no-circular` de dependency-cruiser y las reglas de fronteras de módulos de Nx para monorepos.

## Cuándo usarlo

- Tu sistema está dividido en componentes que distintas personas o equipos cambian, compilan o publican.
- Mantienes un monorepo o un monolito modular y quieres que los paquetes se puedan seguir probando de forma independiente.
- Los tiempos de compilación crecen porque cada cambio parece recompilar todo.
- Planeas extraer después un componente a una biblioteca o a un servicio; los ciclos hacen imposible la extracción sin romperlos primero.
- Quieres una regla de arquitectura barata y automatizable con un resultado claro de aprobado o reprobado.

## Cuándo no usarlo

- Dentro de un solo componente pequeño, entre clases que colaboran de cerca. Las referencias mutuas ahí (un padre y sus hijos, una lista doblemente enlazada) a menudo son naturales. El principio trata de las fronteras entre componentes.
- En un prototipo o una exploración donde todavía no se conocen las fronteras de los componentes. Imponer la aciclicidad entre carpetas que vas a reacomodar la próxima semana es ceremonia desperdiciada.
- Cuando dos componentes son de verdad un solo concepto. Si cada cambio toca a ambos, fusiónalos en lugar de contorsionar el diseño para mantenerlos separados.
- Como razón para introducir una interfaz en cada arista. Rompe los ciclos reales; no inviertas dependencias de forma especulativa.

## Cómo aplicar el principio

Mide primero. Genera el grafo de dependencias de los componentes y lista las componentes fuertemente conexas. En un sistema heredado puedes encontrar un solo nudo gigante; eso te dice por dónde empezar.

Rompe los ciclos con la corrección más barata que preserve el significado. Los movimientos comunes, más o menos en orden de preferencia:

1. Mueve el código problemático al componente al que pertenece, lo que a menudo revela que una función estaba en el lugar equivocado.
2. Pasa los datos en lugar de ir a buscarlos de regreso, como en el ejemplo.
3. Invierte la dependencia: el componente inferior declara una interfaz y el superior la implementa. Este es el [Principio de inversión de dependencias](../principio-de-inversión-de-dependencias/) y la esencia de una [Interfaz separada](../interfaz-separada/).
4. Extrae un componente nuevo que contenga lo que comparten ambos lados.
5. Reemplaza una llamada directa con un evento, para que el componente de arriba publique y el de abajo se suscriba. Esto quita la arista en tiempo de compilación, pero cuidado con esconder un ciclo lógico detrás de un bus de mensajes.

Aprieta el trinquete. Una vez que conoces la cantidad de ciclos, haz fallar la compilación si aumenta, y luego llévala hacia cero. Una [Arquitectura en capas](../arquitectura-en-capas/) o una lista explícita de dependencias permitidas puede evitar ciclos nuevos por construcción.

Vigila las aristas de tiempo de ejecución y las de solo tipos. En TypeScript, un `import type` desaparece en tiempo de ejecución pero sigue acoplando la compilación. Decide si tu regla lo cubre (normalmente sí, para las fronteras entre componentes).

## Mal uso y límites

Ser acíclico es necesario, no suficiente. Un grafo sin ciclos todavía puede tener a cada componente dependiendo de uno volátil, o un componente de "utilidades" que todo el mundo importa y del que nadie es dueño. Los principios de dependencias estables y de abstracciones estables atacan esos problemas.

Romper un ciclo de forma mecánica puede esconderlo en lugar de quitarlo. Reemplazar una importación con una búsqueda de servicio por cadena, un bus de eventos global o una llamada por reflexión quita la flecha del grafo de importaciones y conserva el acoplamiento en tiempo de ejecución. Las herramientas se quedan calladas y el sistema sigue igual de enredado. Pregúntate si los dos componentes todavía necesitan cambiar juntos; si es así, el ciclo sigue ahí.

El principio también se aplica a los servicios, pero con más costo. Un ciclo entre dos servicios desplegables significa que ninguno se puede desplegar con seguridad sin el otro, un síntoma de un [Monolito distribuido](../monolito-distribuido/). Ahí, romper los ciclos normalmente requiere volver a trazar las fronteras de los servicios en lugar de agregar una interfaz.

Por último, cero ciclos a nivel de archivo es una meta más estricta que la que exige el ADP. A menudo vale la pena, porque los ciclos a nivel de archivo causan errores de inicialización de módulos en JavaScript, pero es una decisión aparte.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Los componentes se pueden compilar, probar y publicar de forma independiente | Romper los ciclos existentes requiere esfuerzo de diseño |
| El impacto de los cambios es predecible y acotado | Aparecen interfaces o tipos de datos extra en las fronteras |
| Permite un orden de compilación limpio y compilaciones incrementales | Las correcciones mecánicas pueden esconder el acoplamiento en lugar de quitarlo |
| Es fácil de verificar automáticamente en la CI | Las reglas rígidas pueden empujar a los equipos a divisiones incómodas de un solo concepto |
| Hace viable la extracción posterior a bibliotecas o servicios | Por sí solo no garantiza que las dependencias apunten en la dirección correcta |

La tensión central está entre la comodidad local y la independencia global. Estirarse hacia otro componente por una función es lo más fácil en el momento, y cada estirón de esos parece inofensivo. El ciclo que crea lo paga todo el mundo, en compilaciones, pruebas, publicaciones y comprensión. El ADP te pide pagar un pequeño costo de diseño en el momento de la dependencia, pasando datos, invirtiendo una interfaz o moviendo código, a cambio de componentes que siguen siendo separables.

## Patrones relacionados

- [Dependencia circular](../dependencia-circular/): el antipatrón que este principio prohíbe.
- [Principio de dependencias estables](../principio-de-dependencias-estables/): dado un grafo acíclico, hace que las aristas apunten hacia la estabilidad.
- [Principio de abstracciones estables](../principio-de-abstracciones-estables/): los componentes estables deberían ser abstractos, lo que hace práctica la inversión de dependencias.
- [Principio de inversión de dependencias](../principio-de-inversión-de-dependencias/): la técnica principal para romper un ciclo sin fusionar componentes.
- [Principio de cierre común](../principio-de-cierre-común/): agrupa el código que cambia junto, lo que a menudo elimina la razón de un ciclo.
- [Arquitectura en capas](../arquitectura-en-capas/): impone la aciclicidad al permitir dependencias solo hacia abajo.
- [Monolito modular](../monolito-modular/): un contexto donde las fronteras acíclicas entre módulos mantienen mantenible el monolito.
- [Función de aptitud de arquitectura](../función-de-aptitud-de-arquitectura/): la verificación automatizada que mantiene acíclico el grafo con el tiempo.

## Referencias y lecturas adicionales

- Robert C. Martin, *Clean Architecture: A Craftsman's Guide to Software Structure and Design*, Prentice Hall, 2017. <https://www.pearson.com/en-us/subject-catalog/p/clean-architecture-a-craftsman-s-guide-to-software-structure-and-design/P200000009528>
- Robert C. Martin, *Agile Software Development: Principles, Patterns, and Practices*, Prentice Hall, 2002.
- Robert C. Martin, "Granularity", *C++ Report*, 1996.
- John Lakos, *Large-Scale C++ Software Design*, Addison-Wesley, 1996. Un tratamiento temprano y detallado de la nivelación y del costo de las dependencias físicas cíclicas.
- Neal Ford, Rebecca Parsons y Patrick Kua, *Building Evolutionary Architectures*, O'Reilly Media, 2017. Introduce las funciones de aptitud de arquitectura, incluidas las verificaciones de ciclos.
- Wikipedia, "Acyclic dependencies principle". <https://en.wikipedia.org/wiki/Acyclic_dependencies_principle>
- Documentación y conjunto de reglas de dependency-cruiser, incluida `no-circular`. <https://github.com/sverweij/dependency-cruiser>
- eslint-plugin-import, regla `import/no-cycle`. <https://github.com/import-js/eslint-plugin-import/blob/main/docs/rules/no-cycle.md>
