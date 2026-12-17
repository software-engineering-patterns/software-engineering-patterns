---
title: Reemplazar código de tipo con subclases
slug: reemplazar-código-de-tipo-con-subclases
category: refactorings
kind: refactoring
summary: Convierte un campo que dice qué tipo de cosa es un objeto en un conjunto de subclases, para que el comportamiento que varía según el tipo pueda vivir en cada subclase en lugar de en condicionales.
aliases:
  - Reemplazar código de tipo con estado/estrategia
  - Extraer subclase
  - Replace Type Code with Subclasses
  - Replace Type Code with State/Strategy
  - Extract Subclass
tags:
  - refactoring
  - inheritance
  - polymorphism
  - conditionals
related:
  - eliminar-subclase
  - reemplazar-condicional-con-polimorfismo
  - reemplazar-primitivo-con-objeto
  - switches-repetidos
  - bajar-método
  - reemplazar-constructor-con-función-de-fábrica
  - reemplazar-subclase-con-delegado
  - obsesión-por-los-primitivos
---
# Reemplazar código de tipo con subclases

## Resumen

Reemplazar código de tipo con subclases toma un campo que clasifica un objeto (una cadena como `"engineer"`, un miembro de un enum, una constante entera) y convierte cada valor de ese campo en una subclase. En cuanto los tipos son tipos reales, el comportamiento que antes estaba en sentencias `switch` sobre el campo se puede mover a la subclase a la que pertenece. Aparece en el capítulo 12 de la segunda edición de *Refactoring* de Martin Fowler, y normalmente es el movimiento de preparación para [Reemplazar condicional con polimorfismo](../reemplazar-condicional-con-polimorfismo/).

## Motivación

Un código de tipo es una forma perfectamente razonable de empezar. Cuando un pedido puede ser «estándar», «exprés» o «nocturno», un campo que guarda uno de esos valores es lo más simple que funciona. Los problemas aparecen después, cuando el mismo campo se revisa en varios lugares:

- El coste de envío hace switch sobre el tipo.
- La estimación de entrega hace switch sobre el tipo.
- La impresora de etiquetas hace switch sobre el tipo.
- Una regla de validación se aplica solo cuando el tipo es «nocturno».

Ese es el olor [Switches repetidos](../switches-repetidos/). Cada tipo nuevo significa ir a buscar cada `switch` y añadirle una rama, y que se te pase uno es un bug silencioso. Las subclases lo corrigen poniendo todo el comportamiento de un tipo en un solo lugar. Añades un tipo, añades una clase, y el compilador (con un método abstracto) te dice lo que todavía tienes que implementar.

Hay una segunda razón, más discreta. A veces hay campos o métodos que solo tienen sentido para un tipo. Una cuota de ventas tiene sentido para un vendedor y no tiene sentido para una ingeniera, y sin embargo con un código de tipo cada empleado carga un campo `quotaCents` que admite nulos y cada persona que lee tiene que recordar cuándo se asigna. Una subclase puede guardar ese campo y nadie más tiene que verlo. Fowler lo señala explícitamente: las subclases te dejan expresar que una característica se aplica solo a algunos tipos, cosa que un campo de código de tipo no puede.

Fowler describe dos variantes de la refactorización:

- **Herencia directa.** La clase con el código de tipo (digamos `Employee`) obtiene subclases (`Engineer`, `Salesperson`). Esta es la opción más simple y funciona cuando el tipo nunca cambia después de la construcción y la clase no está usando ya la herencia para otra cosa.
- **Herencia indirecta.** El código de tipo se convierte en su propia clase pequeña (digamos `EmployeeRole`), y *esa* clase obtiene subclases. El objeto original guarda un rol. Necesitas esto cuando el tipo puede cambiar en tiempo de ejecución (un ingeniero asciende a responsable) o cuando la clase original ya tiene subclases sobre otro eje. La primera edición de *Refactoring* llamaba a esta variante Replace Type Code with State/Strategy (reemplazar código de tipo con estado/estrategia), porque el objeto rol es el patrón [Estado](../estado/) o el patrón [Estrategia](../estrategia/).

Si no sabes cuál necesitas, pregúntate «¿este objeto puede cambiar de tipo mientras está vivo?». Un sí significa indirecta.

## Mecánica

Estos pasos siguen la segunda edición de Fowler. Ejecuta las pruebas después de cada uno.

1. **Encapsula el código de tipo.** Asegúrate de que todo lea el tipo mediante un getter (`get type()`), no mediante el campo crudo. Si vas por la herencia indirecta, aplica primero [Reemplazar primitivo con objeto](../reemplazar-primitivo-con-objeto/) para que el código de tipo sea una clase de la que puedas heredar.
2. **Crea una subclase para un valor del código de tipo.** Sobrescribe el getter del tipo en la subclase para que devuelva ese valor literal.
3. **Crea la lógica de selección.** La construcción tiene que elegir la subclase correcta para un código de tipo dado, así que introduce una función de fábrica que haga switch sobre el código y llame al constructor correspondiente. Si los llamadores llaman directamente a `new Employee(...)`, usa primero [Reemplazar constructor con función de fábrica](../reemplazar-constructor-con-función-de-fábrica/). Este es el único `switch` que queda, y está bien: vive en exactamente un lugar.
4. **Prueba.**
5. **Repite los pasos 2 a 4 para cada valor del código de tipo.** Prueba después de cada subclase.
6. **Quita el campo del código de tipo** de la superclase. Conserva el getter abstracto si el código de fuera todavía pregunta por el tipo (para informes o serialización).
7. **Prueba.**
8. **Mueve el comportamiento.** Usa [Bajar método](../bajar-método/) y [Reemplazar condicional con polimorfismo](../reemplazar-condicional-con-polimorfismo/) en cada método que hacía switch sobre el tipo. Baja los campos que usa solo un tipo con [Bajar campo](../bajar-campo/).

El paso 8 es de donde viene la ganancia. Los pasos 1 a 7 solo crean la forma; hasta que muevas los condicionales, añadiste clases sin quitar nada de complejidad.

## Ejemplo

Un módulo de nómina guarda el tipo de empleado como una cadena y hace switch sobre ella en dos lugares.

```typescript
type EmployeeType = "engineer" | "salesperson" | "manager";

export class Employee {
  constructor(
    readonly name: string,
    readonly type: EmployeeType,
    readonly baseSalaryCents: number,
    readonly quarterlySalesCents = 0, // only meaningful for salespeople
    readonly reportCount = 0, // only meaningful for managers
  ) {}

  monthlyPayCents(): number {
    const base = Math.round(this.baseSalaryCents / 12);
    switch (this.type) {
      case "engineer":
        return base;
      case "salesperson":
        return base + Math.round(this.quarterlySalesCents * 0.05 / 3);
      case "manager":
        return base + this.reportCount * 10_000;
    }
  }

  onCallEligible(): boolean {
    switch (this.type) {
      case "engineer":
        return true;
      case "salesperson":
      case "manager":
        return false;
    }
  }
}

const staff = [
  new Employee("Ana", "engineer", 132_000_00),
  new Employee("Ben", "salesperson", 84_000_00, 450_000_00),
  new Employee("Chloe", "manager", 150_000_00, 0, 6),
];
```

Cada llamada al constructor tiene que saber qué argumentos opcionales aplican a qué tipo, y `new Employee("Dev", "engineer", 120_000_00, 900_000_00)` compila sin problema aunque una cifra de ventas en un ingeniero no tenga sentido.

**Pasos 1 a 5: subclases y una fábrica.** El getter del tipo pasa a ser abstracto, cada subclase devuelve su literal y una fábrica elige la subclase.

```typescript
export abstract class Employee {
  constructor(readonly name: string, readonly baseSalaryCents: number) {}

  abstract get type(): EmployeeType;
  abstract monthlyPayCents(): number;

  onCallEligible(): boolean {
    return false;
  }

  protected baseMonthlyCents(): number {
    return Math.round(this.baseSalaryCents / 12);
  }
}

export class Engineer extends Employee {
  get type(): EmployeeType {
    return "engineer";
  }
  monthlyPayCents(): number {
    return this.baseMonthlyCents();
  }
  override onCallEligible(): boolean {
    return true;
  }
}

export class Salesperson extends Employee {
  static readonly COMMISSION_RATE = 0.05;

  constructor(name: string, baseSalaryCents: number, readonly quarterlySalesCents: number) {
    super(name, baseSalaryCents);
  }
  get type(): EmployeeType {
    return "salesperson";
  }
  monthlyPayCents(): number {
    const commission = (this.quarterlySalesCents * Salesperson.COMMISSION_RATE) / 3;
    return this.baseMonthlyCents() + Math.round(commission);
  }
}

export class Manager extends Employee {
  static readonly PER_REPORT_CENTS = 10_000;

  constructor(name: string, baseSalaryCents: number, readonly reportCount: number) {
    super(name, baseSalaryCents);
  }
  get type(): EmployeeType {
    return "manager";
  }
  monthlyPayCents(): number {
    return this.baseMonthlyCents() + this.reportCount * Manager.PER_REPORT_CENTS;
  }
}
```

**El paso 3, en detalle.** Los datos que llegan de una base de datos o de una solicitud HTTP todavía traen la cadena. La fábrica es el único lugar donde esa cadena se convierte en un tipo.

```typescript
interface EmployeeRecord {
  name: string;
  type: EmployeeType;
  baseSalaryCents: number;
  quarterlySalesCents?: number;
  reportCount?: number;
}

export function createEmployee(record: EmployeeRecord): Employee {
  switch (record.type) {
    case "engineer":
      return new Engineer(record.name, record.baseSalaryCents);
    case "salesperson":
      return new Salesperson(record.name, record.baseSalaryCents, record.quarterlySalesCents ?? 0);
    case "manager":
      return new Manager(record.name, record.baseSalaryCents, record.reportCount ?? 0);
  }
}

const payroll = [
  createEmployee({ name: "Ana", type: "engineer", baseSalaryCents: 132_000_00 }),
  createEmployee({ name: "Ben", type: "salesperson", baseSalaryCents: 84_000_00, quarterlySalesCents: 450_000_00 }),
  createEmployee({ name: "Chloe", type: "manager", baseSalaryCents: 150_000_00, reportCount: 6 }),
];

for (const e of payroll) {
  console.log(e.name, e.type, e.monthlyPayCents(), e.onCallEligible());
}
```

Fíjate en lo que cambió. Las sentencias `switch` de `monthlyPayCents` y `onCallEligible` desaparecieron. `quarterlySalesCents` existe solo en `Salesperson`, así que ya no se le puede asignar por accidente a un ingeniero. Añadir un tipo `Contractor` significa añadir una clase y una rama de la fábrica; el `monthlyPayCents` abstracto hace que el compilador se niegue a compilar hasta que escribas la regla de pago. Como `EmployeeType` es una unión, TypeScript también verifica que el `switch` de la fábrica sea exhaustivo.

**La variante indirecta.** Supón que la gente asciende. Con subclases directas, un objeto `Engineer` no se puede convertir en un `Manager`; tendrías que crear un objeto nuevo y actualizar cada referencia a él. En su lugar, haz que el rol sea lo que tiene subclases:

```typescript
abstract class Role {
  abstract readonly type: EmployeeType;
  abstract monthlyPayCents(baseMonthlyCents: number): number;
}

class EngineerRole extends Role {
  readonly type = "engineer";
  monthlyPayCents(base: number): number {
    return base;
  }
}

class ManagerRole extends Role {
  readonly type = "manager";
  constructor(readonly reportCount: number) {
    super();
  }
  monthlyPayCents(base: number): number {
    return base + this.reportCount * 10_000;
  }
}

class StaffMember {
  constructor(readonly name: string, private baseSalaryCents: number, private role: Role) {}

  promote(newRole: Role): void {
    this.role = newRole;
  }
  monthlyPayCents(): number {
    return this.role.monthlyPayCents(Math.round(this.baseSalaryCents / 12));
  }
}

const ana = new StaffMember("Ana", 132_000_00, new EngineerRole());
ana.promote(new ManagerRole(4));
console.log(ana.monthlyPayCents());
```

Esto es composición en lugar de herencia en la clase principal, y es la misma forma a la que llegas con [Reemplazar subclase con delegado](../reemplazar-subclase-con-delegado/) cuando partes de una jerarquía que resultó demasiado rígida.

**Una alternativa específica de TypeScript.** En TypeScript a menudo puedes obtener la mayor parte del beneficio sin clases usando una [unión etiquetada](https://en.wikipedia.org/wiki/Tagged_union) (una unión discriminada): un tipo de objeto por cada tipo, cada uno con un campo `type` literal, y funciones que hacen `switch` sobre él con verificación de exhaustividad. Eso mantiene los campos específicos de cada tipo en la variante correcta. Sin embargo, no quita las sentencias `switch`. Elige clases cuando el comportamiento varía mucho según el tipo y lo quieres agrupado por tipo; elige una unión cuando los datos varían según el tipo y las operaciones son pocas y cambian juntas.

## Cuándo usarlo

- **Cuando varias funciones hacen switch sobre el mismo campo de tipo.** De lo contrario, cada tipo nuevo las tocaría a todas. Este es el detonante clásico.
- **Cuando algunos campos o métodos solo tienen sentido para algunos tipos.** Las subclases dejan que el sistema de tipos diga «solo los vendedores tienen una cuota» en lugar de un comentario.
- **Cuando estás a punto de aplicar Reemplazar condicional con polimorfismo.** Necesitas que las subclases tengan dónde poner las ramas.
- **Cuando el conjunto de tipos es abierto y crece.** Nuevos tipos de producto, nuevos métodos de pago, nuevos canales de notificación: añadir una clase es más barato y más seguro que editar cada `switch`.
- **Cuando los tipos pueden cambiar en tiempo de ejecución, en la forma indirecta.** Pon la variación en un objeto de rol o de estado para que el objeto principal conserve su identidad.

## Cuándo no usarlo

- **Cuando el código de tipo solo son datos.** Si nada se ramifica sobre él, o solo se muestra y se guarda, las subclases añaden ceremonia sin ganancia. Un tipo unión o un enum basta.
- **Cuando hay un solo `switch`, en un solo lugar.** Un condicional bien contenido es más fácil de leer que tres clases. Espera al segundo o tercer switch antes de recurrir a una jerarquía.
- **Cuando los tipos solo difieren en constantes.** Si `Engineer` y `Manager` solo difirieran en una tasa o una etiqueta, una tabla de búsqueda o un campo hace el trabajo. Esa situación es la que deshace [Eliminar subclase](../eliminar-subclase/).
- **Cuando el objeto puede cambiar de tipo e ibas a usar herencia directa.** Vas a terminar copiando objetos para «cambiarles la clase». Usa en su lugar la forma indirecta.
- **Cuando la clase ya tiene subclases sobre otro eje.** Heredar sobre dos ejes a la vez produce una explosión combinatoria (`ExpressDomesticOrder`, `ExpressInternationalOrder`, ...). Usa la forma indirecta, o la delegación.
- **Cuando los datos cruzan constantemente una frontera de serialización.** Si cada objeto viene de JSON y vuelve a JSON, una unión discriminada quizá encaje mejor que clases que tienes que rehidratar en cada solicitud.

## Refactorización inversa

[Eliminar subclase](../eliminar-subclase/) es la inversa. Úsala cuando las subclases dejaron de justificarse: solo difieren en una o dos constantes, o el comportamiento que las justificaba se movió a otro sitio.

## Patrones relacionados

- [Eliminar subclase](../eliminar-subclase/): la inversa, que vuelve a integrar las subclases en un campo de tipo.
- [Reemplazar condicional con polimorfismo](../reemplazar-condicional-con-polimorfismo/): el paso siguiente, que mueve cada rama del `switch` a su subclase.
- [Reemplazar primitivo con objeto](../reemplazar-primitivo-con-objeto/): el primer paso de la variante indirecta, que convierte el código en una clase de la que puedes heredar.
- [Switches repetidos](../switches-repetidos/): el olor que esta refactorización trata con más frecuencia.
- [Obsesión por los primitivos](../obsesión-por-los-primitivos/): un código de tipo es un primitivo que hace las veces de un concepto.
- [Reemplazar constructor con función de fábrica](../reemplazar-constructor-con-función-de-fábrica/): necesaria para que la construcción pueda elegir la subclase.
- [Bajar método](../bajar-método/): mueve el comportamiento específico de cada tipo a las subclases que acabas de crear.
- [Reemplazar subclase con delegado](../reemplazar-subclase-con-delegado/): la salida de emergencia cuando la jerarquía que construiste resulta demasiado rígida.
- [Estado](../estado/) y [Estrategia](../estrategia/): los patrones de diseño detrás de la variante indirecta.

## Referencias y lecturas adicionales

- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, 2.ª edición, Addison-Wesley, 2018. El capítulo 12, «Dealing with Inheritance», cubre Replace Type Code with Subclasses con sus variantes directa e indirecta. <https://martinfowler.com/books/refactoring.html>
- Martin Fowler, «Replace Type Code with Subclasses», catálogo de Refactoring, refactoring.com. <https://refactoring.com/catalog/replaceTypeCodeWithSubclasses.html>
- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, 1.ª edición (con Kent Beck, John Brant, William Opdyke y Don Roberts), Addison-Wesley, 1999. Incluye por separado las refactorizaciones Replace Type Code with Subclasses y Replace Type Code with State/Strategy.
- Erich Gamma, Richard Helm, Ralph Johnson y John Vlissides, *Design Patterns: Elements of Reusable Object-Oriented Software*, Addison-Wesley, 1994. Los patrones State y Strategy que usa la variante indirecta.
- Joshua Kerievsky, *Refactoring to Patterns*, Addison-Wesley, 2004. «Replace Conditional Logic with Strategy» y «Replace State-Altering Conditionals with State» extienden esta refactorización.
- Manual de TypeScript, «Narrowing», incluidas las uniones discriminadas y la verificación de exhaustividad. <https://www.typescriptlang.org/docs/handbook/2/narrowing.html>
- Manual de TypeScript, «Classes», incluidas las clases y los miembros abstractos. <https://www.typescriptlang.org/docs/handbook/2/classes.html>
- Wikipedia, «Inheritance (object-oriented programming)». <https://en.wikipedia.org/wiki/Inheritance_(object-oriented_programming)>
