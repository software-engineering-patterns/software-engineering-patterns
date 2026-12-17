---
title: Dependencia circular
slug: dependencia-circular
category: anti-patterns
kind: anti-pattern
summary: Dos o más módulos dependen unos de otros, directamente o a través de una cadena, así que ninguno se puede compilar, probar, reutilizar ni entender por separado.
aliases:
  - Dependencia cíclica
  - Ciclo de dependencias
  - Circular Dependency
  - Cyclic Dependency
  - Dependency Cycle
tags:
  - coupling
  - modularity
  - architecture
  - build-systems
related:
  - principio-de-dependencias-acíclicas
  - principio-de-inversión-de-dependencias
  - interfaz-separada
  - observador
  - principio-de-dependencias-estables
  - arquitectura-en-capas
  - gran-bola-de-lodo
  - infierno-de-dependencias
---
# Dependencia circular

## Resumen

Existe una dependencia circular cuando el módulo A depende del módulo B y B, directamente o a través de otros módulos, depende de vuelta de A. Los módulos del ciclo dejan de ser unidades separadas: no puedes compilar, probar, publicar ni razonar sobre uno sin los demás, así que en la práctica forman un solo módulo grande con fronteras internas engañosas. En JavaScript y TypeScript, los ciclos también causan bugs reales en tiempo de ejecución, porque el orden en que se inicializan los módulos pasa a ser significativo y puede dejar importaciones en `undefined`.

## También conocido como

Dependencia cíclica, ciclo de dependencias. Cuando los miembros de un ciclo son clases que se llaman los métodos entre sí, también se dice que son [mutuamente recursivas](https://en.wikipedia.org/wiki/Mutual_recursion). El [Principio de dependencias acíclicas](../principio-de-dependencias-acíclicas/) de Robert C. Martin es la regla que rompe este antipatrón: el grafo de dependencias de los paquetes debería ser un [grafo dirigido acíclico](https://en.wikipedia.org/wiki/Directed_acyclic_graph). No lo confundas con el [Infierno de dependencias](../infierno-de-dependencias/), que trata de versiones en conflicto de paquetes de terceros y no de ciclos entre tus propios módulos.

## Síntomas

- **Las herramientas lo detectan.** `madge --circular`, dependency-cruiser, la regla de ESLint `import/no-cycle` o la vista de grafo de tu sistema de compilación listan ciclos. En las bases de código grandes, la primera ejecución a menudo encuentra docenas.
- **`undefined` al importar.** Un valor importado de otro módulo es `undefined`, o recibes «ReferenceError: Cannot access 'X' before initialization», y el error desaparece o se mueve cuando alguien reordena las importaciones.
- **Pruebas que necesitan media base de código.** Probar un módulo pequeño arrastra una larga cadena de importaciones que se cierra sobre sí misma, así que simular una de ellas no basta.
- **Paquetes que se deben publicar juntos.** En un monorepo, publicar `billing` requiere una versión nueva de `customers`, que requiere un `billing` nuevo. Ninguno puede moverse primero.
- **Trucos en el orden de compilación.** Referencias de proyecto o pasos de compilación que deben ejecutarse dos veces, o un archivo `types-only` creado para romper un ciclo que el compilador rechazó.
- **Correcciones del tipo «solo impórtalo de forma diferida».** Un `require()` dentro del cuerpo de una función o un `import()` dinámico añadido únicamente para esquivar un ciclo.

## Causas

- **Relaciones en ambos sentidos en el dominio.** Los clientes tienen pedidos, y los pedidos tienen clientes. Modelar ambas direcciones como importaciones de módulos produce un ciclo de inmediato.
- **Callbacks conectados de forma directa.** Un módulo de bajo nivel necesita notificar a uno de alto nivel, así que lo importa, mientras que el módulo de alto nivel ya importa al de bajo nivel.
- **Módulos de utilidades que crecen.** Un módulo `utils` o `common` empieza a depender de módulos de dominio porque un ayudante necesitaba un tipo, y cada módulo de dominio ya depende de `utils`.
- **Archivos barril.** Los archivos `index.ts` que reexportan todo facilitan importar `../orders` desde dentro de las propias dependencias de `orders` sin darse cuenta.
- **Erosión gradual.** En un sistema grande, un desarrollador añade una importación conveniente sin ver que el camino inverso existe cinco módulos más allá. Lakos observó este tipo de dependencia física cíclica accidental como un problema central de los sistemas grandes en C++.
- **Responsabilidad mal ubicada.** Una función vive en el módulo A pero trata sobre todo de los datos de B, así que los llamadores de B importan A, y A importa B. Esto es [Envidia de funcionalidad](../envidia-de-funcionalidad/) a escala de módulo.

## Consecuencias

- **El ciclo es la unidad.** Cada módulo de un ciclo se debe entender, compilar y probar junto con los demás. Martin describe el efecto: el ciclo forma un solo componente grande, y un cambio en cualquier miembro puede afectarlos a todos.
- **Bugs por el orden de inicialización.** Los módulos de ECMAScript evalúan las dependencias antes que los dependientes. En un ciclo eso no puede funcionar para todos, así que un módulo se ejecuta primero y ve sin inicializar las exportaciones del otro. Que falle o no depende de qué módulo importó primero la aplicación.
- **La reutilización es imposible.** No puedes extraer `pricing` a una biblioteca si depende de `orders`, que depende de `pricing`.
- **Compilaciones lentas y frágiles.** Los compiladores incrementales y las cachés de compilación pierden eficacia cuando un cambio en un módulo invalida cada módulo de su ciclo.
- **Fugas de memoria en algunos entornos de ejecución.** A nivel de objetos, los ciclos de referencias vencen a los recolectores basados puramente en el [recuento de referencias](https://en.wikipedia.org/wiki/Reference_counting). Los motores de JavaScript usan recolectores por trazado y gestionan esto, pero las cachés y los listeners de eventos que enlazan objetos en ambos sentidos todavía se mantienen vivos unos a otros.
- **La erosión se acelera.** Una vez que existe un ciclo, añadir otra arista dentro de él no cuesta nada, así que los ciclos crecen hasta que partes grandes del sistema son una sola maraña, un camino hacia una [Gran bola de lodo](../gran-bola-de-lodo/).

## Ejemplo

Un servicio de facturación con dos módulos. `customers.ts` necesita el saldo pendiente de un cliente, que calcula a partir de las facturas abiertas. `invoices.ts` necesita las condiciones de pago del cliente para calcular las fechas de vencimiento y define una factura predeterminada para las ventas de mostrador.

```typescript
// customers.ts
import { Invoice, openInvoicesFor } from "./invoices.js";

export class Customer {
  constructor(readonly id: string, readonly name: string, readonly paymentTermsDays: number, readonly creditLimitCents: number) {}

  outstandingCents(all: readonly Invoice[]): number {
    return openInvoicesFor(this.id, all).reduce((sum, inv) => sum + inv.amountCents, 0);
  }

  canBuy(amountCents: number, all: readonly Invoice[]): boolean {
    return this.outstandingCents(all) + amountCents <= this.creditLimitCents;
  }
}

export const WALK_IN = new Customer("walk-in", "Walk-in customer", 0, 0);
```

```typescript
// invoices.ts
import { Customer, WALK_IN } from "./customers.js";

export class Invoice {
  constructor(readonly id: string, readonly customer: Customer, readonly amountCents: number, readonly issuedOn: Date, public paid = false) {}

  get dueOn(): Date {
    const due = new Date(this.issuedOn);
    due.setUTCDate(due.getUTCDate() + this.customer.paymentTermsDays);
    return due;
  }
}

export function openInvoicesFor(customerId: string, all: readonly Invoice[]): Invoice[] {
  return all.filter((inv) => inv.customer.id === customerId && !inv.paid);
}

// Evaluated at module load.
export const CASH_SALE_TEMPLATE = new Invoice("template", WALK_IN, 0, new Date(0), true);
```

```typescript
// main.ts
import { Customer } from "./customers.js"; // customers.ts imports invoices.ts, which evaluates first
// ReferenceError: Cannot access 'WALK_IN' before initialization
```

El orden de evaluación lo decide todo. Si la aplicación importa primero `invoices.ts`, `invoices.ts` espera a que `customers.ts` termine, `WALK_IN` existe y todo está bien. Si importa primero `customers.ts`, el cargador arranca `invoices.ts` antes de que `customers.ts` se haya ejecutado, `WALK_IN` sigue en su zona muerta temporal y la aplicación se cae al arrancar. Un cambio de apariencia inofensiva en el orden de las importaciones de `main.ts`, o una prueba nueva que importa `customers.ts` directamente, alterna entre los dos casos. Los empaquetadores y CommonJS muestran la misma clase de bug, a veces como un `undefined` silencioso en lugar de un error. Más allá de la caída, el problema de diseño sigue ahí: no puedes probar las verificaciones de crédito sin cargar las facturas, ni las fechas de vencimiento de las facturas sin cargar los clientes.

## Solución refactorizada

Rompe cada ciclo decidiendo hacia dónde debería apuntar la dependencia e invirtiendo o quitando las aristas que apuntan en el otro sentido. Hay tres movimientos estándar:

1. **Invierte una arista con una interfaz.** El módulo que debería ser más estable declara la interfaz que necesita; el otro módulo la implementa. Este es el [Principio de inversión de dependencias](../principio-de-inversión-de-dependencias/), y la ubicación de la interfaz es la [Interfaz separada](../interfaz-separada/).
2. **Extrae la parte compartida.** Si ambos módulos necesitan el mismo concepto, muévelo a un tercer módulo del que dependan ambos.
3. **Reemplaza una arista de callback con eventos.** Si el módulo de nivel más bajo solo necesita notificar al de nivel más alto, publica un evento y deja que el módulo de nivel más alto se suscriba, como en [Observador](../observador/).

Aquí, `customers` es el concepto más estable. No debería saber qué es una factura; solo necesita saber «¿cuánto debe este cliente?».

```typescript
// customers.ts: depends on nothing in this service.
export interface BalanceSource {
  outstandingCents(customerId: string): number;
}

export class Customer {
  constructor(readonly id: string, readonly name: string, readonly paymentTermsDays: number, readonly creditLimitCents: number) {}

  canBuy(amountCents: number, balances: BalanceSource): boolean {
    return balances.outstandingCents(this.id) + amountCents <= this.creditLimitCents;
  }
}

export const WALK_IN = new Customer("walk-in", "Walk-in customer", 0, 0);
```

```typescript
// invoices.ts: depends on customers, never the reverse.
import { type BalanceSource, Customer, WALK_IN } from "./customers.js";

export class Invoice {
  constructor(readonly id: string, readonly customer: Customer, readonly amountCents: number, readonly issuedOn: Date, public paid = false) {}

  get dueOn(): Date {
    const due = new Date(this.issuedOn);
    due.setUTCDate(due.getUTCDate() + this.customer.paymentTermsDays);
    return due;
  }
}

export class InvoiceLedger implements BalanceSource {
  constructor(private readonly invoices: readonly Invoice[]) {}
  outstandingCents(customerId: string): number {
    return this.invoices
      .filter((inv) => inv.customer.id === customerId && !inv.paid)
      .reduce((sum, inv) => sum + inv.amountCents, 0);
  }
}

export const CASH_SALE_TEMPLATE = new Invoice("template", WALK_IN, 0, new Date(0), true);
```

```typescript
// main.ts: the composition root wires the two together.
import { Customer } from "./customers.js";
import { Invoice, InvoiceLedger } from "./invoices.js";

const acme = new Customer("c-17", "Acme Bakery", 30, 500_000);
const ledger = new InvoiceLedger([
  new Invoice("inv-1", acme, 320_000, new Date("2026-11-02")),
  new Invoice("inv-2", acme, 90_000, new Date("2026-11-20"), true),
]);
console.log(acme.canBuy(150_000, ledger)); // true: 320,000 + 150,000 <= 500,000
console.log(acme.canBuy(200_000, ledger)); // false
```

El grafo ahora va de `main` a `invoices` a `customers`, sin camino de vuelta. El orden de las importaciones ya no importa. `Customer` se puede probar con un `BalanceSource` falso de una línea. Si un módulo futuro de informes necesita los saldos de los clientes, depende de `BalanceSource`, no de las facturas.

Mantenlo así con herramientas. Añade `import/no-cycle` a ESLint, o ejecuta `madge --circular src` o dependency-cruiser en CI (integración continua) para que un ciclo nuevo haga fallar la compilación. En un monorepo, declara las direcciones de dependencia permitidas entre paquetes (varias herramientas de monorepo admiten reglas de fronteras entre módulos) para que el grafo se mantenga en capas. Para una base de código existente con muchos ciclos, registra los ciclos actuales como línea base, falla solo con los nuevos y quita los antiguos a medida que los toques. Encontrar ciclos es un problema de grafos: los ciclos son las [componentes fuertemente conexas](https://en.wikipedia.org/wiki/Strongly_connected_component) del grafo de módulos, que el algoritmo de Tarjan encuentra en tiempo lineal.

## Cuándo usarlo

Los ciclos son aceptables en unos cuantos lugares acotados:

- **Dentro de un solo módulo cohesivo.** Las clases del mismo archivo o de un paquete pequeño que modelan una relación de dominio en ambos sentidos (un nodo de un árbol y sus hijos, un pedido y sus líneas) pueden referenciarse entre sí. El principio de dependencias acíclicas trata del grafo entre módulos y paquetes, no de cada clase.
- **Funciones mutuamente recursivas.** Los analizadores sintácticos y los intérpretes a menudo tienen `parseExpression` que llama a `parseTerm` que llama a `parseExpression`. Mantenlas en un solo módulo.
- **Importaciones solo de tipos.** Las aristas `import type` se borran en tiempo de compilación y no pueden causar bugs de inicialización. De todos modos acoplan conceptualmente los módulos, así que trátalas como un problema menor, no como un pase libre.
- **Código generado** como las entidades de ORM (mapeo objeto-relacional) generadas a partir de un esquema con relaciones en ambos sentidos, siempre que nada escrito a mano participe en el ciclo.

## Cuándo no usarlo

- **Entre paquetes, bibliotecas o unidades desplegables.** Aquí los ciclos impiden el versionado y la publicación independientes, lo que anula el propósito de separarlos.
- **A través de capas arquitectónicas.** Si la capa de dominio importa de la capa web, la [Arquitectura en capas](../arquitectura-en-capas/) se derrumbó en silencio.
- **Cuando cualquier módulo del ciclo ejecuta código al cargarse.** Las constantes de nivel superior, los registros y los decoradores hacen que importe el orden de inicialización, y los ciclos lo hacen impredecible.
- **Cuando el ciclo pasa por un módulo compartido `utils` o `common`.** Esos módulos deberían ser hojas que no dependen de nada de tu dominio.
- **Cuando distintos equipos son dueños de distintos miembros del ciclo.** Cada cambio necesita entonces coordinación entre equipos, que es el coste que se suponía que la modularidad iba a quitar.

## Patrones relacionados

- [Principio de dependencias acíclicas](../principio-de-dependencias-acíclicas/): el principio que viola este antipatrón; el grafo de componentes no debe tener ciclos.
- [Principio de inversión de dependencias](../principio-de-inversión-de-dependencias/): la técnica principal para invertir una arista de un ciclo.
- [Interfaz separada](../interfaz-separada/): pone una interfaz en el módulo del cliente y la implementación en otro sitio, que es como se organiza físicamente la inversión.
- [Observador](../observador/): reemplaza una dependencia de callback con una suscripción, quitando la arista inversa.
- [Principio de dependencias estables](../principio-de-dependencias-estables/): te dice en qué dirección debería apuntar la arista que queda, hacia el módulo más estable.
- [Arquitectura en capas](../arquitectura-en-capas/): una estructura que prohíbe las dependencias hacia arriba, y así prohíbe por construcción la mayoría de los ciclos.
- [Gran bola de lodo](../gran-bola-de-lodo/): a donde llevan los ciclos sin control, a medida que más partes del sistema se derrumban en una sola maraña.
- [Infierno de dependencias](../infierno-de-dependencias/): un problema de dependencias distinto, sobre versiones incompatibles de paquetes externos y no sobre ciclos.

## Referencias y lecturas adicionales

- John Lakos, *Large-Scale C++ Software Design*, Addison-Wesley, 1996. La nivelación y los costes de las dependencias físicas cíclicas. <https://www.informit.com/store/large-scale-c-plus-plus-software-design-9780201633627>
- Robert C. Martin, *Agile Software Development, Principles, Patterns, and Practices*, Prentice Hall, 2002. El principio de dependencias acíclicas y las técnicas para romper ciclos.
- Robert C. Martin, *Clean Architecture: A Craftsman's Guide to Software Structure and Design*, Prentice Hall, 2017. Los principios de componentes, incluidas las dependencias acíclicas.
- Hayden Melton y Ewan Tempero, «An empirical study of cycles among classes in Java», *Empirical Software Engineering* 12(4), 2007. Encuentra que los ciclos están muy extendidos en bases de código Java reales. <https://doi.org/10.1007/s10664-006-9033-1>
- Robert Tarjan, «Depth-First Search and Linear Graph Algorithms», *SIAM Journal on Computing*, 1972. El algoritmo clásico para encontrar componentes fuertemente conexas.
- Documentación de Node.js, «Modules: CommonJS modules», incluida la sección sobre los ciclos. <https://nodejs.org/api/modules.html>
- eslint-plugin-import, documentación de la regla «import/no-cycle». <https://github.com/import-js/eslint-plugin-import/blob/main/docs/rules/no-cycle.md>
- Madge, una herramienta para visualizar grafos de módulos y encontrar dependencias circulares. <https://github.com/pahen/madge>
- Wikipedia, «Circular dependency». <https://en.wikipedia.org/wiki/Circular_dependency>
- Wikipedia, «Acyclic dependencies principle». <https://en.wikipedia.org/wiki/Acyclic_dependencies_principle>
