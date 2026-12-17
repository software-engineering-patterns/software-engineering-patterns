---
title: Reemplazar función con comando
slug: reemplazar-función-con-comando
category: refactorings
kind: refactoring
summary: Convierte una función en un objeto con un método execute, para que sus variables locales se conviertan en campos y la lógica se pueda dividir, extender, deshacer o ejecutar después.
aliases:
  - Reemplazar método con objeto método
  - Objeto método
  - Replace Function with Command
  - Replace Method with Method Object
  - Method Object
tags:
  - refactoring
  - functions
  - objects
  - decomposition
related:
  - reemplazar-comando-con-función
  - comando
  - extraer-función
  - función-larga
  - combinar-funciones-en-clase
  - dividir-fase
  - reemplazar-temporal-con-consulta
  - clausura
---
# Reemplazar función con comando

## Resumen

Reemplazar función con comando mueve una función a una clase propia. Los parámetros de la función se convierten en argumentos del constructor, su cuerpo se convierte en un método `execute`, y sus variables locales se pueden convertir en campos. Fowler llama a ese objeto un comando. La ganancia es una flexibilidad que una función simple no tiene: puedes partir un cuerpo enredado en métodos pequeños que comparten estado mediante campos, sobrescribir pasos en subclases, añadir operaciones como deshacer, y crear el comando en un lugar y ejecutarlo en otro. En la primera edición de *Refactoring* esto era Replace Method with Method Object (reemplazar método con objeto método), por el patrón Method Object de Kent Beck. Su inversa es [Reemplazar comando con función](../reemplazar-comando-con-función/).

## Motivación

Las funciones son la opción predeterminada correcta. Son simples, se componen, y quien lee puede ver todo lo que entra y sale. Fowler es explícito en que deberías recurrir a un comando solo cuando necesitas algo que una función no te puede dar. Esas necesidades sí son reales:

- **Una función larga que se resiste a [Extraer función](../extraer-función/).** La razón habitual por la que una función es difícil de partir es que sus fragmentos leen y escriben muchas variables locales compartidas. Cada extracción necesitaría cinco parámetros y tres valores de retorno. En un comando, esas locales se convierten en campos, y cada método extraído puede leerlas y actualizarlas sin pasar nada. Esta es la razón original de Beck para el patrón Method Object en *Smalltalk Best Practice Patterns*.
- **Operaciones complementarias.** Un comando puede cargar un `undo` junto a `execute`, guardar los datos necesarios para revertirse o notificar su progreso. Una función no tiene dónde guardar eso.
- **Un ciclo de vida separado de la llamada.** Puedes construir un comando en un lugar, validarlo, ponerlo en una cola, registrarlo y ejecutarlo después o en otro sitio. Los parámetros viven en campos hasta entonces.
- **Personalización mediante herencia.** Los pasos se convierten en métodos que una subclase puede sobrescribir, que es la forma del patrón Template Method.
- **Configuración más rica.** Un comando puede recibir ajustes opcionales mediante setters o un builder antes de ejecutarse, donde una función necesitaría una lista cada vez más larga de parámetros opcionales.

### Esta refactorización frente al patrón Comando

El patrón de diseño [Comando](../comando/) del libro del Gang of Four existe para desacoplar el objeto que dispara una solicitud del objeto que la ejecuta: elementos de menú, pilas de deshacer, colas de trabajos, grabación de macros. Esos comandos normalmente comparten una interfaz como `execute(): void` para que un invocador los pueda tratar de forma uniforme.

Reemplazar función con comando toma prestada la forma pero a menudo tiene un objetivo más estrecho. La mayoría de las veces la aplicas para tener campos en lugar de locales y así poder descomponer una función difícil. Puede haber una sola llamada, ningún invocador y ningún deshacer. Al objeto resultante a veces se le llama objeto método u objeto función, para distinguirlo de un participante completo del patrón Comando. En cuanto tienes el objeto, hacerlo crecer hasta un patrón Comando real (añadiendo una interfaz compartida, una cola o deshacer) es un paso pequeño, pero no tienes que darlo.

En JavaScript y TypeScript, la [Clausura](../clausura/) te da una tercera opción. Una función que devuelve un objeto de funciones internas que encierran variables compartidas también puede resolver el problema de las locales compartidas. Las clases tienden a ser más claras cuando hay muchos pasos, y hacen visible el estado en una sola lista de campos.

## Mecánica

1. **Crea una clase vacía para la función.** Ponle el nombre de la función o de lo que calcula, por ejemplo `CommissionCalculation` o `CommissionCalculator`.
2. **Usa [Mover función](../mover-función/) para mover la función a la clase.** Conserva la función original como una función de reenvío hasta el final, para que los llamadores todavía no tengan que cambiar. Ponle al método el nombre de la convención que tu equipo usa para los comandos: `execute`, `run`, `call`, o algo específico del dominio como `calculate`.
3. **Considera convertir cada parámetro en un campo que se asigna en el constructor.** Los parámetros que cada paso necesita pertenecen al constructor. Si el comando está pensado para configurarse y después ejecutarse, conserva en el constructor solo los datos obligatorios.
4. **Ejecuta las pruebas.** El comportamiento no cambió; solo la forma.
5. **Convierte las variables locales en campos una a la vez,** donde hacerlo ayude a la extracción. Después usa [Extraer función](../extraer-función/) sobre fragmentos de `execute`, que ahora pueden leer y escribir esos campos directamente. Ejecuta las pruebas después de cada extracción.
6. **Decide qué hacer con la función de reenvío.** Consérvala si los llamadores no deberían saber de la clase, o intégrala si les sirve tener el comando.

Convertir locales en campos cambia un flujo de datos explícito por comodidad. Hazlo solo con las variables que necesitan varios métodos extraídos. Un campo que solo usa un método debería seguir siendo una local dentro de ese método.

## Ejemplo

Una organización de ventas paga comisiones cada mes. El cálculo empezó pequeño y fue acumulando reglas con los años: tasas por niveles, un bono por cuentas nuevas, descuentos por reembolsos y un tope.

```typescript
interface Sale {
  id: string;
  amountCents: number;
  accountIsNew: boolean;
  refundedCents: number;
}

interface CommissionPlan {
  tiers: { upToCents: number; rate: number }[]; // ascending; last tier upToCents = Infinity
  newAccountBonusCents: number;
  capCents: number;
}

export function calculateCommission(sales: Sale[], plan: CommissionPlan): number {
  let netRevenue = 0;
  let newAccounts = 0;
  let clawback = 0;
  for (const sale of sales) {
    netRevenue += sale.amountCents - sale.refundedCents;
    if (sale.accountIsNew && sale.refundedCents === 0) newAccounts++;
    if (sale.refundedCents > 0 && sale.accountIsNew) clawback += plan.newAccountBonusCents / 2;
  }

  let commission = 0;
  let previousCap = 0;
  for (const tier of plan.tiers) {
    if (netRevenue <= previousCap) break;
    const inTier = Math.min(netRevenue, tier.upToCents) - previousCap;
    commission += inTier * tier.rate;
    previousCap = tier.upToCents;
  }

  commission += newAccounts * plan.newAccountBonusCents;
  commission -= clawback;
  commission = Math.max(0, Math.min(commission, plan.capCents));
  return Math.round(commission);
}
```

El equipo de nómina ahora quiere un estado de cuenta que muestre cada componente (comisión por niveles, bono, descuento y si aplicó el tope) para que los vendedores puedan ver por qué recibieron lo que recibieron. Extraer funciones para cada componente es incómodo: `netRevenue`, `newAccounts` y `clawback` los produce un solo bucle y se consumen en varios lugares. Cada función extraída necesitaría que le pasaran varios de ellos, y el estado de cuenta necesitaría que se devolvieran todos.

**Pasos 1 a 4: mueve la función a una clase con una función de reenvío.**

```typescript
export class CommissionCalculation {
  constructor(
    private readonly sales: readonly Sale[],
    private readonly plan: CommissionPlan,
  ) {}

  execute(): number {
    const { sales, plan } = this;
    let netRevenue = 0;
    let newAccounts = 0;
    let clawback = 0;
    for (const sale of sales) {
      netRevenue += sale.amountCents - sale.refundedCents;
      if (sale.accountIsNew && sale.refundedCents === 0) newAccounts++;
      if (sale.refundedCents > 0 && sale.accountIsNew) clawback += plan.newAccountBonusCents / 2;
    }
    let commission = 0;
    let previousCap = 0;
    for (const tier of plan.tiers) {
      if (netRevenue <= previousCap) break;
      commission += (Math.min(netRevenue, tier.upToCents) - previousCap) * tier.rate;
      previousCap = tier.upToCents;
    }
    commission += newAccounts * plan.newAccountBonusCents - clawback;
    return Math.round(Math.max(0, Math.min(commission, plan.capCents)));
  }
}

export function calculateCommission(sales: Sale[], plan: CommissionPlan): number {
  return new CommissionCalculation(sales, plan).execute();
}
```

**Paso 5: convierte las locales compartidas en campos, y después extrae.** Los totales se convierten en campos calculados una vez; cada regla se convierte en un método pequeño que los lee.

```typescript
export interface CommissionStatement {
  netRevenueCents: number;
  tieredCents: number;
  bonusCents: number;
  clawbackCents: number;
  capped: boolean;
  payoutCents: number;
}

export class CommissionCalculation {
  private netRevenue = 0;
  private newAccounts = 0;
  private clawback = 0;

  constructor(
    private readonly sales: readonly Sale[],
    private readonly plan: CommissionPlan,
  ) {}

  execute(): CommissionStatement {
    this.summarizeSales();
    const tiered = this.tieredCommission();
    const bonus = this.newAccounts * this.plan.newAccountBonusCents;
    const uncapped = tiered + bonus - this.clawback;
    const payout = Math.max(0, Math.min(uncapped, this.plan.capCents));
    return {
      netRevenueCents: this.netRevenue,
      tieredCents: Math.round(tiered),
      bonusCents: bonus,
      clawbackCents: this.clawback,
      capped: uncapped > this.plan.capCents,
      payoutCents: Math.round(payout),
    };
  }

  private summarizeSales(): void {
    for (const sale of this.sales) {
      this.netRevenue += sale.amountCents - sale.refundedCents;
      if (!sale.accountIsNew) continue;
      if (sale.refundedCents === 0) this.newAccounts++;
      else this.clawback += this.plan.newAccountBonusCents / 2;
    }
  }

  protected tieredCommission(): number {
    let commission = 0;
    let floor = 0;
    for (const tier of this.plan.tiers) {
      if (this.netRevenue <= floor) break;
      commission += (Math.min(this.netRevenue, tier.upToCents) - floor) * tier.rate;
      floor = tier.upToCents;
    }
    return commission;
  }
}
```

El uso se lee con naturalidad, y la función antigua se queda para los llamadores que solo quieren el número:

```typescript
export function calculateCommission(sales: Sale[], plan: CommissionPlan): number {
  return new CommissionCalculation(sales, plan).execute().payoutCents;
}

const plan: CommissionPlan = {
  tiers: [
    { upToCents: 5_000_000, rate: 0.05 },
    { upToCents: Infinity, rate: 0.08 },
  ],
  newAccountBonusCents: 50_000,
  capCents: 1_500_000,
};

const statement = new CommissionCalculation(marchSales, plan).execute();
console.table(statement);
```

Dos detalles hacen segura esta versión. Primero, `execute` se debería llamar una vez por instancia, porque `summarizeSales` acumula en campos. Muchos equipos lo hacen cumplir creando el comando y ejecutándolo en una sola expresión, como antes, o protegiéndolo con un indicador que lanza una excepción en una segunda llamada. Segundo, `tieredCommission` es `protected`, así que una subclase `PartnerCommissionCalculation` puede sobrescribir la lógica de niveles para los socios de canal y reutilizar todo lo demás. Ese tipo de variación habría necesitado un parámetro callback o un indicador en la versión con función.

En cuanto se asiente todo, revisa si todavía necesitas la clase. Si la única ganancia fue el estado de cuenta, quizá ahora podrías dividir el trabajo con [Dividir fase](../dividir-fase/) en un `summarize(sales)` puro que devuelve los totales y un `commissionFrom(summary, plan)` puro, y después aplicar [Reemplazar comando con función](../reemplazar-comando-con-función/). El comando fue un andamio útil para la descomposición; no tiene que ser el diseño final.

## Cuándo usarlo

- **Cuando una función larga se resiste a la extracción por las variables locales compartidas.** Convertir esas locales en campos te deja extraer con libertad.
- **Cuando necesitas operaciones más allá de la llamada,** como deshacer, notificar el progreso o describir la acción para un log de auditoría.
- **Cuando la creación y la ejecución ocurren en momentos o lugares distintos.** Los trabajos en cola, las tareas programadas y las operaciones reintentables se benefician de un objeto que guarda sus propios parámetros.
- **Cuando los pasos tienen que variar según la subclase.** Un comando con pasos que se pueden sobrescribir admite variaciones sin parámetros indicadores.
- **Cuando la función tiene muchos ajustes opcionales.** Configurar un comando antes de ejecutarlo puede ser más claro que una docena de parámetros opcionales.

## Cuándo no usarlo

- **Cuando una función basta.** La mayoría de las funciones no necesitan ser objetos. Un comando añade una clase, un constructor, campos mutables y una regla de «ejecutar una vez». Fowler recomienda las funciones por defecto y los comandos solo cuando su capacidad extra paga esa complejidad.
- **Cuando el estado compartido se podría pasar como un registro pequeño.** Si las locales que se resisten a la extracción son dos o tres valores calculados juntos, extrae una función que los devuelva como un objeto, o aplica [Dividir fase](../dividir-fase/). Eso mantiene explícito el flujo de datos.
- **Cuando varias funciones comparten datos, en lugar de una función que comparte locales.** Eso es [Combinar funciones en clase](../combinar-funciones-en-clase/): una clase que agrupa operaciones relacionadas sobre datos comunes, en lugar de una operación convertida en objeto.
- **Cuando quieres seguridad ante la concurrencia y el comando se compartiría.** Un comando que guarda resultados intermedios en campos no es seguro de ejecutar dos veces ni de forma concurrente. Crea una instancia nueva por cada ejecución.
- **Cuando el lenguaje ofrece una herramienta más ligera que ya usas.** En código TypeScript funcional, una clausura o un módulo pequeño de funciones puras puede expresar la misma descomposición con menos ceremonia.

## Refactorización inversa

[Reemplazar comando con función](../reemplazar-comando-con-función/) es la inversa. Aplícala cuando ya no se usan las capacidades extra de un comando: tiene un solo llamador, se ejecuta de inmediato, no tiene deshacer y no tiene subclases. Volver a colapsarlo en una función quita la clase, los campos y la regla de «llama a execute exactamente una vez». Muchas clases de comando terminan su vida así después de que la descomposición que habilitaron se simplificó todavía más.

## Patrones relacionados

- [Reemplazar comando con función](../reemplazar-comando-con-función/): la inversa; colapsa un comando que ya no necesita ser un objeto.
- [Comando](../comando/): el patrón de diseño para el que esta refactorización produce la materia prima; añade una interfaz compartida, un invocador y deshacer para llegar ahí.
- [Extraer función](../extraer-función/): la refactorización que esta habilita con más frecuencia, en cuanto las locales se convirtieron en campos.
- [Función larga](../función-larga/): el olor de código que normalmente provoca el cambio.
- [Combinar funciones en clase](../combinar-funciones-en-clase/): agrupa varias funciones alrededor de datos compartidos; esta refactorización convierte una función en un objeto.
- [Dividir fase](../dividir-fase/): una alternativa que mantiene explícito el flujo de datos pasando una estructura de datos intermedia entre las fases.
- [Reemplazar temporal con consulta](../reemplazar-temporal-con-consulta/): convierte las variables temporales en métodos, lo que funciona especialmente bien dentro de un comando.
- [Clausura](../clausura/): la forma funcional de compartir estado entre funciones internas sin una clase.

## Referencias y lecturas adicionales

- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, 2.ª edición, Addison-Wesley, 2018. El capítulo 11, «Refactoring APIs», presenta Replace Function with Command y su inversa, Replace Command with Function. <https://martinfowler.com/books/refactoring.html>
- Martin Fowler, «Replace Function with Command», catálogo de Refactoring, refactoring.com. <https://refactoring.com/catalog/replaceFunctionWithCommand.html>
- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, 1.ª edición (con Kent Beck, John Brant, William Opdyke y Don Roberts), Addison-Wesley, 1999. La original Replace Method with Method Object.
- Kent Beck, *Smalltalk Best Practice Patterns*, Prentice Hall, 1997. El patrón Method Object, la fuente de esta refactorización.
- Erich Gamma, Richard Helm, Ralph Johnson y John Vlissides, *Design Patterns: Elements of Reusable Object-Oriented Software*, Addison-Wesley, 1994. Los patrones Command y Template Method.
- Alexander Shvets, «Replace Method with Method Object», Refactoring.Guru. <https://refactoring.guru/replace-method-with-method-object>
- Wikipedia, «Command pattern». <https://en.wikipedia.org/wiki/Command_pattern>
- Wikipedia, «Function object». <https://en.wikipedia.org/wiki/Function_object>
