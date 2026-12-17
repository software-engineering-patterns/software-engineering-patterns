---
title: Alta cohesión
slug: alta-cohesión
category: grasp
kind: pattern
summary: Asigna las responsabilidades de modo que cada clase haga un conjunto enfocado de cosas estrechamente relacionadas y siga siendo comprensible, mantenible y reutilizable.
aliases:
  - High Cohesion
tags:
  - grasp
  - cohesion
  - modularity
  - responsibility-assignment
related:
  - bajo-acoplamiento
  - experto-en-información
  - fabricación-pura
  - principio-de-responsabilidad-única
  - objeto-dios
  - clase-grande
  - cambio-divergente
  - extraer-clase
---
# Alta cohesión

## Resumen

La Alta cohesión es el principio GRASP (General Responsibility Assignment Software Patterns) que mantiene enfocada cada clase. La [cohesión](https://en.wikipedia.org/wiki/Cohesion_(computer_science)) mide hasta qué punto deben ir juntas las responsabilidades de un elemento. Cuando asignes una responsabilidad nueva, prefiere la opción que mantiene a cada clase haciendo bien un solo tipo de trabajo, para que las clases sigan siendo lo bastante pequeñas para entenderse, cambien por una sola razón y se reutilicen sin arrastrar equipaje sin relación.

## Intención

Mantener fuertemente relacionadas las responsabilidades de cada elemento del diseño y manejable su cantidad de trabajo, para que la complejidad siga bajo control. Como el [Bajo acoplamiento](../bajo-acoplamiento/), Larman lo presenta como un principio evaluativo: lo usas para juzgar asignaciones alternativas y para decidir cuándo la elección obvia sobrecargaría una clase.

## Problema

Una empresa de software por suscripción les cobra a sus clientes cada mes. A lo largo de tres años, una clase se volvió el lugar para cualquier cosa que tuviera que ver con una cuenta de cliente:

```typescript
class AccountManager {
  async register(email: string, password: string) { /* hash password, insert row, send welcome email */ }
  async changePlan(accountId: string, planId: string) { /* prorate, update row, call payment provider */ }
  async renderInvoicePdf(invoiceId: string) { /* 200 lines of layout code */ }
  async exportCsvForFinance(month: string) { /* query, format, upload to storage */ }
  async resetPassword(token: string, newPassword: string) { /* verify token, hash, update */ }
  isEligibleForTrial(email: string) { /* domain blocklist, previous trials */ }
  // ...41 more methods
}
```

Tiene 47 métodos, 19 dependencias en el constructor y 3400 líneas. El equipo de facturación, el equipo de identidad y el equipo de herramientas de finanzas la editan todos en cada sprint, y los conflictos de merge son rutina. Un cambio en el diseño del PDF requiere revisar un archivo que también hace hash de contraseñas. Sus pruebas unitarias necesitan mocks de cada uno de sus 19 colaboradores, incluso para probar la elegibilidad de una prueba gratuita. Nadie puede decir en una frase qué hace la clase, que es la señal más fiable de baja cohesión. Esto es un [Objeto dios](../objeto-dios/), y creció método a método, cada uno de apariencia razonable.

## Contexto y fuerzas

- **El hogar obvio a menudo ya está ocupado.** El [Experto en información](../experto-en-información/) apunta a la clase que tiene los datos, y las clases de dominio centrales tienen muchos datos.
- **El trabajo relacionado va junto.** Dividir de forma demasiado fina dispersa un concepto entre muchas clases y aumenta el acoplamiento.
- **El trabajo sin relación cambia por razones distintas.** Las reglas de facturación, la autenticación y el renderizado de documentos evolucionan con calendarios separados, a menudo impulsados por equipos separados.
- **Entender tiene un presupuesto.** Una clase que puedes leer y tener en la cabeza es más fácil de cambiar con seguridad que una en la que tienes que buscar.
- **La reutilización necesita enfoque.** No puedes reutilizar la lógica de prorrateo en una herramienta de cotización si está soldada al hash de contraseñas y al diseño de PDF.

## Solución

Al asignar una responsabilidad, elige la opción que mantiene alta la cohesión: cada clase debería tener un pequeño conjunto de responsabilidades que tratan de lo mismo y se usan juntas. Cuando una clase empieza a hacer varios tipos de trabajo, divídela por las líneas donde el trabajo difiere.

Preguntas útiles:

- **¿Puedes describir la clase en una frase sin «y»?** «Calcula el prorrateo de los cambios de plan» es cohesivo. «Gestiona las cuentas» oculta una docena de trabajos.
- **¿Los métodos usan los mismos campos?** Si la mitad de los métodos usa los campos de contraseñas y la otra mitad los de facturas, hay dos clases dentro.
- **¿Quién pide los cambios?** Si varios grupos de personas piden cambios a la misma clase por razones distintas, esa clase mezcla preocupaciones. El [Principio de responsabilidad única](../principio-de-responsabilidad-única/) de Robert C. Martin lo enuncia como «una sola razón para cambiar».
- **¿El trabajo es de tipos distintos?** Las reglas de dominio, la persistencia, la presentación y la integración son tipos de trabajo distintos y normalmente pertenecen a clases distintas, lo que a menudo significa introducir una [Fabricación pura](../fabricación-pura/).

La escala clásica del diseño estructurado (Stevens, Myers y Constantine, y luego Yourdon y Constantine) ordena la cohesión de la peor a la mejor: coincidental (cosas sin relación agrupadas por accidente), lógica (agrupadas porque son de la misma categoría, como «todas las exportaciones»), temporal (se ejecutan al mismo tiempo, como las tareas de arranque), procedimental, comunicacional (operan sobre los mismos datos), secuencial (la salida de una alimenta a la siguiente) y funcional (todo contribuye a una sola tarea bien definida). Apunta a la cohesión funcional o comunicacional.

## Estructura

```mermaid
classDiagram
    class AccountRegistration {
        +register(email, password) Promise~Account~
    }
    class TrialEligibility {
        +isEligible(email) Promise~boolean~
    }
    class PlanChange {
        +change(accountId, planId, today) Promise~Proration~
    }
    class ProrationCalculator {
        +prorate(current, next, period, today) Proration
    }
    class InvoicePdfRenderer {
        +render(invoice) Promise~Uint8Array~
    }
    class FinanceExport {
        +exportMonth(month) Promise~string~
    }
    AccountRegistration --> TrialEligibility
    PlanChange --> ProrationCalculator
```

Cada clase ahora responde a una sola preocupación y a un solo grupo de interesados. `ProrationCalculator` es pura aritmética y una herramienta de cotización la puede reutilizar. `InvoicePdfRenderer` conoce el diseño y nada de contraseñas. Las pocas flechas muestran que dividir por las costuras reales no creó una red de dependencias nuevas.

## Ejemplo

La regla de prorrateo, antes enterrada dentro de `changePlan`, se vuelve una clase pequeña y funcionalmente cohesiva:

```typescript
interface Plan { id: string; monthlyPriceCents: number }
interface BillingPeriod { start: Date; end: Date }
interface Proration { creditCents: number; chargeCents: number; netCents: number }

const DAY_MS = 86_400_000;

class ProrationCalculator {
  prorate(current: Plan, next: Plan, period: BillingPeriod, today: Date): Proration {
    const totalDays = Math.round((period.end.getTime() - period.start.getTime()) / DAY_MS);
    const remainingDays = Math.max(0, Math.round((period.end.getTime() - today.getTime()) / DAY_MS));
    const fraction = remainingDays / totalDays;
    const creditCents = Math.round(current.monthlyPriceCents * fraction);
    const chargeCents = Math.round(next.monthlyPriceCents * fraction);
    return { creditCents, chargeCents, netCents: chargeCents - creditCents };
  }
}
```

El caso de uso de cambio de plan coordina los pasos pero delega cada tipo de trabajo. Todas sus dependencias tratan de cambiar de plan:

```typescript
interface Account { id: string; planId: string; period: BillingPeriod; paymentCustomerId: string }
interface Accounts { get(id: string): Promise<Account>; updatePlan(id: string, planId: string): Promise<void> }
interface Plans { get(id: string): Promise<Plan> }
interface Payments { charge(customerId: string, amountCents: number, description: string): Promise<void> }

class PlanChange {
  constructor(
    private readonly accounts: Accounts,
    private readonly plans: Plans,
    private readonly payments: Payments,
    private readonly proration = new ProrationCalculator(),
  ) {}

  async change(accountId: string, newPlanId: string, today: Date): Promise<Proration> {
    const account = await this.accounts.get(accountId);
    if (account.planId === newPlanId) throw new Error("already on this plan");
    const [current, next] = await Promise.all([this.plans.get(account.planId), this.plans.get(newPlanId)]);

    const result = this.proration.prorate(current, next, account.period, today);
    if (result.netCents > 0) {
      await this.payments.charge(account.paymentCustomerId, result.netCents, `Upgrade to ${next.id}`);
    }
    await this.accounts.updatePlan(accountId, newPlanId);
    return result;
  }
}
```

El uso y una prueba de la regla, sin ningún mock porque la calculadora no tiene dependencias:

```typescript
const calc = new ProrationCalculator();
const result = calc.prorate(
  { id: "starter", monthlyPriceCents: 2_000 },
  { id: "team", monthlyPriceCents: 5_000 },
  { start: new Date("2026-06-01"), end: new Date("2026-07-01") },
  new Date("2026-06-16"),
);
// 15 of 30 days remain: credit 1000, charge 2500, net 1500
console.log(result); // { creditCents: 1000, chargeCents: 2500, netCents: 1500 }
```

Las otras responsabilidades del antiguo `AccountManager` se mueven de la misma forma: el restablecimiento de contraseñas y el registro a un módulo de identidad, el renderizado de PDF a un módulo de documentos y la exportación de finanzas a un trabajo de informes. Cada clase nueva tiene tres o cuatro dependencias en lugar de diecinueve. El equipo de facturación ahora edita clases de facturación; el equipo de identidad edita clases de identidad; sus cambios ya no chocan.

## Cuándo usarlo

- Siempre, como verificación al decidir a dónde va una responsabilidad nueva. Pregúntate si encaja con lo que ya hace la clase candidata.
- Una clase ha crecido mucho y sigue creciendo: el smell de la [Clase grande](../clase-grande/).
- Distintos tipos de cambios siguen cayendo en la misma clase: el smell del [Cambio divergente](../cambio-divergente/).
- Una clase necesita muchas dependencias sin relación, o sus pruebas necesitan muchos mocks para ejercitar cualquier método.
- Varios equipos editan el mismo archivo por razones sin relación y chocan en los merges.
- Quieres reutilizar una pieza de lógica (un cálculo, una validación) que hoy está enredada con la infraestructura.

## Cuándo no usarlo

- Dividir separaría cosas que siempre cambian juntas, obligando a cada cambio a tocar varias clases diminutas: eso cambia la baja cohesión por la [Cirugía de escopeta](../cirugía-de-escopeta/).
- La clase ya es pequeña y legible; extraer un método de dos líneas a su propia clase añade coste de navegación sin ganancia.
- Estás dividiendo por capa técnica dentro de un solo concepto (una «clase de getters» y una «clase de setters»), lo que reduce la cohesión en lugar de aumentarla.
- El código es un [Guion de transacción](../guion-de-transacción/) coherente para un caso de uso simple; un procedimiento que hace un solo trabajo es cohesivo aunque toque varias tablas.
- Código crítico para el rendimiento donde la localidad de los datos importa más que la separación conceptual, y el perfilado lo demuestra.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Las clases son fáciles de nombrar, entender y revisar | Más clases y archivos que recorrer |
| Los cambios por una razón tocan un solo lugar | Dividir demasiado dispersa un concepto y aumenta el acoplamiento |
| Las clases enfocadas son fáciles de probar y reutilizar | Encontrar las costuras correctas requiere entender el dominio e iterar |
| Los equipos chocan menos en el código compartido | Un caso de uso puede necesitar un coordinador que una las clases enfocadas |
| Apoya el Bajo acoplamiento: las clases enfocadas necesitan menos colaboradores | La sobrefragmentación produce «código ravioli» difícil de seguir de punta a punta |

La tensión central es con el Bajo acoplamiento y con el Experto en información. El Experto empuja el comportamiento hacia la clase con los datos; la cohesión empuja en sentido contrario cuando ese comportamiento es otro tipo de trabajo. Dividir una clase aumenta la cohesión pero puede aumentar el acoplamiento si la división atraviesa un concepto en lugar de pasar entre conceptos. El objetivo son módulos fuertes por dentro y sueltos entre sí: divide por las líneas donde difieren las razones para cambiar, y mantén junto lo que cambia junto.

## Notas de implementación

- **Usa los nombres como prueba.** Si el mejor nombre que encuentras es `Manager`, `Helper`, `Utils` o `Processor`, probablemente la clase carece de un solo propósito.
- **Mira el uso de los campos.** Los métodos que tocan conjuntos de campos disjuntos son una división esperando a ocurrir. La métrica LCOM (Lack of Cohesion in Methods) de Chidamber y Kemerer automatiza esta verificación, aunque es una señal aproximada, no una meta.
- **Divide con refactorizaciones.** [Extraer clase](../extraer-clase/) y [Mover función](../mover-función/) son los pasos mecánicos; hazlos bajo pruebas, responsabilidad a responsabilidad.
- **La cohesión se aplica a todas las escalas.** Las funciones, las clases, los módulos, los paquetes y los servicios se benefician de ella. El [Principio de cierre común](../principio-de-cierre-común/) es la versión a nivel de paquete: agrupa las clases que cambian juntas.
- **Separa primero los tipos de trabajo.** La ganancia de cohesión más rápida en la mayoría de las bases de código es sacar el código de persistencia, formato e integración de las clases de dominio.
- **Acepta una cohesión moderada en los coordinadores.** Un controlador o un servicio de aplicación coordina varios pasos de un caso de uso; es cohesivo en torno al caso de uso aunque toque varios colaboradores.

## Usos conocidos

- Las arquitecturas en capas separan la presentación, la aplicación, el dominio y el acceso a datos para que cada capa tenga responsabilidades cohesivas.
- El conjunto de herramientas de Unix (`grep`, `sort`, `uniq`, `cut`) es un ejemplo muy conocido de programas pequeños que hacen cada uno una sola cosa.
- Los contextos delimitados del diseño guiado por el dominio aplican la cohesión al nivel de modelos y equipos enteros.

## Patrones relacionados

- [Bajo acoplamiento](../bajo-acoplamiento/): el principio compañero; juntos describen una buena estructura modular.
- [Experto en información](../experto-en-información/): el principio que la Alta cohesión verifica y anula con más frecuencia.
- [Fabricación pura](../fabricación-pura/): el remedio habitual cuando el Experto reduciría la cohesión, inventando una clase enfocada.
- [Principio de responsabilidad única](../principio-de-responsabilidad-única/): la reformulación de la cohesión de Robert C. Martin en términos de razones para cambiar.
- [Objeto dios](../objeto-dios/): el antipatrón de una clase con muy baja cohesión.
- [Clase grande](../clase-grande/): el code smell que con más frecuencia señala baja cohesión.
- [Cambio divergente](../cambio-divergente/): el smell de una clase que cambia por muchas razones distintas.
- [Extraer clase](../extraer-clase/): la refactorización que aumenta la cohesión dividiendo una clase.

## Referencias y lecturas adicionales

- Craig Larman, *Applying UML and Patterns: An Introduction to Object-Oriented Analysis and Design and Iterative Development*, 3.ª edición, Prentice Hall, 2004. La Alta cohesión como principio evaluativo de GRASP.
- W. P. Stevens, G. J. Myers y L. L. Constantine, «Structured Design», *IBM Systems Journal*, vol. 13, núm. 2, 1974. Introduce la cohesión junto con el acoplamiento.
- Edward Yourdon y Larry L. Constantine, *Structured Design: Fundamentals of a Discipline of Computer Program and Systems Design*, Prentice Hall, 1979. Los niveles de cohesión en detalle.
- Shyam R. Chidamber y Chris F. Kemerer, «A Metrics Suite for Object Oriented Design», *IEEE Transactions on Software Engineering*, vol. 20, núm. 6, 1994. Define LCOM.
- Robert C. Martin, *Agile Software Development: Principles, Patterns, and Practices*, Prentice Hall, 2002. El Principio de responsabilidad única y los principios de cohesión de paquetes.
- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, 2.ª edición, Addison-Wesley, 2018. Large Class, Divergent Change y Extract Class. <https://martinfowler.com/books/refactoring.html>
- Wikipedia, «Cohesion (computer science)». <https://en.wikipedia.org/wiki/Cohesion_(computer_science)>
- Wikipedia, «GRASP (object-oriented design)». <https://en.wikipedia.org/wiki/GRASP_(object-oriented_design)>
