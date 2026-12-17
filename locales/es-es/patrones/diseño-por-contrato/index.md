---
title: Diseño por contrato
slug: diseño-por-contrato
category: principles
kind: principle
summary: Especifica las obligaciones y las garantías de cada rutina como precondiciones, postcondiciones e invariantes, para que quienes llaman y quienes implementan sepan exactamente quién es responsable de qué.
aliases:
  - DbC
  - Programación por contrato
  - Design by Contract
  - Contract programming
  - Programming by contract
tags:
  - correctness
  - assertions
  - api-design
  - object-oriented-design
related:
  - principio-de-sustitución-de-liskov
  - falla-rápido
  - introducir-aserción
  - separación-de-comandos-y-consultas
  - principio-de-robustez
  - contratos-dirigidos-por-el-consumidor
  - tipo-con-marca
  - estado-de-tipo
---
# Diseño por contrato

## Resumen

El Diseño por contrato (DbC, por sus siglas en inglés) trata la relación entre una rutina y quienes la llaman como un contrato de negocios. Quien llama promete satisfacer las precondiciones de la rutina; a cambio, la rutina promete sus postcondiciones, y cada objeto mantiene intacta su invariante de clase entre llamadas. Poner estas condiciones por escrito, y verificarlas en tiempo de ejecución, hace explícita la responsabilidad: cuando algo sale mal, el contrato te dice de quién es el error.

## Enunciado

Cada rutina tiene un contrato hecho de tres tipos de aserción:

- **[Precondición](https://en.wikipedia.org/wiki/Precondition)**: lo que debe ser cierto cuando se llama a la rutina. Es la obligación de quien llama y el beneficio de la rutina.
- **[Postcondición](https://en.wikipedia.org/wiki/Postcondition)**: lo que la rutina garantiza cuando devuelve normalmente. Es la obligación de la rutina y el beneficio de quien llama.
- **[Invariante de clase](https://en.wikipedia.org/wiki/Class_invariant)**: lo que es cierto de cada instancia siempre que no se esté ejecutando ninguna de sus rutinas. Cada rutina pública puede suponerla al entrar y debe restaurarla al salir.

De ahí se siguen dos reglas. Una rutina no debe verificar su propia precondición de forma defensiva y luego hacer otra cosa; si se viola la precondición, quien llama tiene un error y la respuesta correcta es notificarlo. Y cuando una subclase redefine una rutina, solo puede debilitar la precondición y fortalecer la postcondición, para que el código escrito contra el contrato del padre siga funcionando.

## Origen

Bertrand Meyer acuñó el término e incorporó el método al lenguaje de programación Eiffel a mediados de los ochenta. Lo describió en *Object-Oriented Software Construction* (1988; segunda edición de 1997) y en «Applying 'Design by Contract'», publicado en *IEEE Computer* en 1992. «Design by Contract» es una marca registrada de Eiffel Software, y por eso otros lenguajes y bibliotecas dicen «programación por contrato».

Las ideas descansan en trabajos anteriores sobre la corrección de los programas. Robert Floyd y Tony Hoare mostraron a finales de los sesenta cómo razonar sobre los programas con aserciones antes y después de cada sentencia; la [lógica de Hoare](https://en.wikipedia.org/wiki/Hoare_logic) lo escribe como `{P} C {Q}`: si P se cumple antes del comando C, Q se cumple después. La contribución de Meyer fue hacer de esas aserciones parte del diseño orientado a objetos cotidiano, ejecutables en tiempo de ejecución, heredadas a través de las jerarquías de clases y visibles en la documentación.

La regla de subcontratación anticipa el [Principio de sustitución de Liskov](../principio-de-sustitución-de-liskov/) tal como lo formalizaron Barbara Liskov y Jeannette Wing en 1994 con el nombre de [subtipado conductual](https://en.wikipedia.org/wiki/Behavioral_subtyping). Meyer también formuló la [Separación de comandos y consultas](../separación-de-comandos-y-consultas/), y las dos encajan: las consultas sin efectos secundarios son lo que usas para escribir los contratos.

## Explicación

Sin contratos, cada rutina enfrenta la misma pregunta: ¿y si mi entrada está mal? Los equipos la responden de forma inconsistente. Algunas rutinas verifican todo, otras no verifican nada, y muchas verifican algunas cosas en varias capas. El resultado es validación duplicada, gestión de errores contradictorio y, lo peor de todo, ningún entendimiento compartido de quién debe garantizar qué.

El DbC la responde con una división del trabajo. Toma un libro de existencias con una operación `reserve(sku, quantity)`:

| | Obligaciones | Beneficios |
| --- | --- | --- |
| **Quien llama** | Pasar un SKU conocido y una cantidad positiva no mayor que la disponible | Las existencias quedan reservadas y el recuento disponible baja exactamente esa cantidad |
| **El libro** | Reservar exactamente esa cantidad y mantener consistentes los recuentos | No necesita gestionar SKU desconocidos, cero ni cantidades negativas |

La precondición del libro es problema de quien llama. Si quien llama podría pasar una cantidad no disponible, verifica primero (con una consulta como `available(sku)`) o usa otra operación diseñada para ese caso (como `tryReserve`, cuyo contrato permite el fallo y lo comunica como un resultado). De cualquier forma, la decisión vive en un solo lugar.

Esto contrasta de forma tajante con la [programación defensiva](https://en.wikipedia.org/wiki/Defensive_programming), que dice que cada rutina debería protegerse contra cualquier entrada. Meyer sostuvo que las verificaciones defensivas redundantes añaden complejidad sin añadir corrección: si una precondición forma parte del contrato, verificarla dentro de la rutina y «gestionar» la violación esconde un error de quien llama en lugar de corregirlo. El DbC todavía verifica la precondición (al menos durante el desarrollo), pero trata una violación como un error que hay que notificar en voz alta, que es el principio [Falla rápido](../falla-rápido/) aplicado a los contratos.

También difiere del [Principio de robustez](../principio-de-robustez/) («sé liberal en lo que aceptas»). El principio de robustez es una postura para los protocolos en las fronteras de confianza, donde no puedes corregir al otro lado. El DbC es para el código cuyos llamadores forman parte del mismo programa y se pueden corregir. En una frontera de confianza (entrada de personas usuarias, solicitudes de red, archivos), validas y devuelves errores; detrás de ella, enuncias contratos y los afirmas.

El término «contrato» también aparece en los [Contratos dirigidos por el consumidor](../contratos-dirigidos-por-el-consumidor/), un patrón de pruebas donde los consumidores de un servicio publican sus expectativas de una API. Esa es una idea distinta en otro nivel: verifica la forma de los mensajes entre servicios desplegados, no las condiciones lógicas de las rutinas dentro de un programa.

Los contratos sirven para varios propósitos a la vez:

- **Especificación.** Dicen con precisión lo que hace una rutina, de forma más compacta que la prosa.
- **Documentación.** Las herramientas pueden extraerlos; quien lee los ve junto a la firma.
- **Ayuda para las pruebas.** Los contratos verificados en tiempo de ejecución convierten cada prueba, y cada ejecución manual, en una verificación de la especificación. Una postcondición que falla señala la rutina rota.
- **Ayuda para la depuración.** Una precondición violada culpa a quien llama; una postcondición o una invariante violada culpa a la rutina.

## Ejemplo

TypeScript no tiene una sintaxis integrada para contratos, pero las funciones de [aserción](https://en.wikipedia.org/wiki/Assertion_(software_development)) (el tipo de retorno `asserts`, añadido en TypeScript 3.7) te llevan casi todo el camino, y el compilador estrecha los tipos después de ellas. Aquí hay un pequeño módulo de contratos y un libro de existencias que lo usa.

```typescript
// contracts.ts
export class ContractViolation extends Error {
  constructor(public readonly kind: "precondition" | "postcondition" | "invariant", message: string) {
    super(`${kind} violated: ${message}`);
    this.name = "ContractViolation";
  }
}

// Cheap checks always run; expensive ones can be disabled in production builds.
export const checkExpensiveContracts = process.env.CONTRACTS !== "cheap";

export function precondition(condition: unknown, message: string): asserts condition {
  if (!condition) throw new ContractViolation("precondition", message);
}

export function postcondition(condition: unknown, message: string): asserts condition {
  if (!condition) throw new ContractViolation("postcondition", message);
}

export function invariant(condition: unknown, message: string): asserts condition {
  if (!condition) throw new ContractViolation("invariant", message);
}
```

```typescript
// stock-ledger.ts
import { checkExpensiveContracts, invariant, postcondition, precondition } from "./contracts.js";

interface StockLevel { onHand: number; reserved: number }

export class StockLedger {
  private readonly levels = new Map<string, StockLevel>();

  // Queries: no side effects, safe to use inside contracts.
  knows(sku: string): boolean {
    return this.levels.has(sku);
  }

  available(sku: string): number {
    const level = this.levels.get(sku);
    return level ? level.onHand - level.reserved : 0;
  }

  receive(sku: string, quantity: number): void {
    precondition(Number.isInteger(quantity) && quantity > 0, `quantity must be a positive integer, got ${quantity}`);
    const before = this.available(sku);

    const level = this.levels.get(sku) ?? { onHand: 0, reserved: 0 };
    this.levels.set(sku, { ...level, onHand: level.onHand + quantity });

    postcondition(this.available(sku) === before + quantity, "available stock grows by the received quantity");
    this.checkInvariant();
  }

  reserve(sku: string, quantity: number): void {
    precondition(this.knows(sku), `unknown SKU ${sku}`);
    precondition(Number.isInteger(quantity) && quantity > 0, `quantity must be a positive integer, got ${quantity}`);
    precondition(quantity <= this.available(sku), `only ${this.available(sku)} of ${sku} available, asked for ${quantity}`);
    const before = this.available(sku);

    const level = this.levels.get(sku)!;
    this.levels.set(sku, { ...level, reserved: level.reserved + quantity });

    postcondition(this.available(sku) === before - quantity, "available stock shrinks by the reserved quantity");
    this.checkInvariant();
  }

  // A second operation whose contract allows the "not enough stock" case.
  tryReserve(sku: string, quantity: number): { ok: true } | { ok: false; available: number } {
    precondition(Number.isInteger(quantity) && quantity > 0, `quantity must be a positive integer, got ${quantity}`);
    const available = this.available(sku);
    if (!this.knows(sku) || quantity > available) return { ok: false, available };
    this.reserve(sku, quantity);
    return { ok: true };
  }

  private checkInvariant(): void {
    if (!checkExpensiveContracts) return;
    for (const [sku, { onHand, reserved }] of this.levels) {
      invariant(onHand >= 0 && reserved >= 0, `${sku}: counts must not be negative`);
      invariant(reserved <= onHand, `${sku}: reserved ${reserved} exceeds on hand ${onHand}`);
    }
  }
}
```

En la frontera, un manejador HTTP valida la entrada no fiable y convierte los problemas en respuestas. Detrás de la frontera, el código se apoya en los contratos.

```typescript
// reserve-handler.ts
import { StockLedger } from "./stock-ledger.js";

const ledger = new StockLedger();
ledger.receive("MUG-001", 40);

export async function handleReserve(request: Request): Promise<Response> {
  const body = (await request.json()) as { sku?: unknown; quantity?: unknown };
  if (typeof body.sku !== "string" || typeof body.quantity !== "number" || !Number.isInteger(body.quantity) || body.quantity <= 0) {
    return Response.json({ error: "sku must be a string and quantity a positive integer" }, { status: 400 });
  }

  const result = ledger.tryReserve(body.sku, body.quantity);
  return result.ok
    ? Response.json({ reserved: body.quantity }, { status: 201 })
    : Response.json({ error: "insufficient stock", available: result.available }, { status: 409 });
}
```

El manejador nunca llama a `reserve` con una cantidad sin verificar, así que un `ContractViolation` que llega a producción significa un error de programación, y debería registrarse y generar una alerta, no mostrársele a un cliente como «existencias insuficientes». Fíjate también en que `tryReserve` tiene una precondición más débil que `reserve`: es la operación diseñada para quienes llaman sin poder saber la disponibilidad de antemano.

Puedes mover algunas precondiciones al sistema de tipos. Un [Tipo con marca](../tipo-con-marca/) como `PositiveInt`, creado solo por un constructor que valida, convierte «la cantidad debe ser un entero positivo» de una verificación en tiempo de ejecución en una en tiempo de compilación, y el patrón [Estado de tipo](../estado-de-tipo/) hace lo mismo con las precondiciones sobre el estado de un objeto.

## Cuándo usarlo

- En la lógica de dominio con reglas reales (niveles de existencias, saldos de cuentas, agendas) donde una regla violada en silencio corrompe los datos.
- En las API de bibliotecas y módulos que usan otras personas, donde las obligaciones precisas evitan el mal uso y el echarse la culpa.
- En las jerarquías de clases y las implementaciones de interfaces, para hacer explícitas y verificables las reglas de sustituibilidad.
- En las rutas de código difíciles de probar de forma exhaustiva, donde las postcondiciones y las invariantes verificadas en tiempo de ejecución detectan errores durante el uso y las pruebas ordinarias.
- Al refactorizar código heredado, donde añadir aserciones documenta lo que has aprendido (ver [Introducir aserción](../introducir-aserción/)).

## Cuándo no usarlo

- Como reemplazo de la validación de entradas en las fronteras de confianza. La entrada de personas usuarias, las cargas útiles de red y los archivos deben validarse y convertirse en respuestas de error, no afirmarse.
- Para condiciones que se espera que fallen en la operación normal, como «el artículo está en existencia». Modélalas como resultados o excepciones en el contrato, no como precondiciones.
- Para verificaciones tan caras que cambian la complejidad de la rutina (verificar un ordenamiento volviendo a ordenar) en rutas críticas de producción. Ejecútalas solo en las pruebas o en compilaciones de depuración.
- Para getters triviales y contenedores de datos simples, donde el contrato solo repetiría el código.
- Cuando el sistema de tipos puede expresar la condición directamente. Prefiere un tipo a una aserción en tiempo de ejecución donde puedas.

## Cómo aplicar el principio

1. **Empieza por las consultas.** Diseña consultas sin efectos secundarios (`available`, `knows`, `isEmpty`) para que los contratos se puedan expresar en términos de ellas. Aquí es donde la Separación de comandos y consultas se gana el sueldo.
2. **Escribe precondiciones que quien llama pueda verificar.** Una precondición debe ser algo que quien llama pueda establecer o probar usando consultas públicas. De otro modo, no puede ser honestamente una obligación de quien llama.
3. **Enuncia las postcondiciones en términos de cambios observables.** Captura los valores de «antes» que necesitas (como `before` en el ejemplo) y compara después.
4. **Verifica la invariante al final de cada rutina pública que modifica.** Mantenla barata o hazla desactivable.
5. **Decide qué se ejecuta en producción.** Muchos equipos mantienen siempre activas las precondiciones (suelen ser baratas y detectan errores de integración) y desactivan las postcondiciones y las invariantes caras fuera de las pruebas. Haz explícita la decisión, como lo hace la bandera `CONTRACTS`.
6. **Respeta la regla de subcontratación.** Una implementación de una interfaz o una subclase puede aceptar más y prometer más, nunca aceptar menos ni prometer menos.
7. **Haz ruidosas las violaciones.** Una violación de contrato es un error. Regístrala con contexto, haz fallar la solicitud o el trabajo y genera una alerta. Nunca captures `ContractViolation` para seguir adelante.

## Mal uso y límites

El mal uso más común es convertir en precondiciones las reglas de negocio que pueden fallar legítimamente, y luego capturar la violación para mostrar un mensaje a la persona usuaria. Eso hace que las excepciones lleven el flujo de control normal (ver [Excepciones como control de flujo](../excepciones-como-control-de-flujo/)) y borra la línea entre los errores y los resultados esperados.

Otro es poner efectos secundarios dentro de las aserciones. Si un contrato llama a algo que cambia el estado, desactivar los contratos cambia el comportamiento. Los contratos deben usar solo consultas puras.

Los contratos verificados en tiempo de ejecución son tan buenos como las rutas que ejercitas. Detectan las violaciones cuando ocurren, no antes. La verificación estática de contratos existe (herramientas alrededor de Eiffel, Ada SPARK, Dafny) pero es rara en el código de aplicaciones convencional.

En los lenguajes sin soporte nativo, los contratos son invisibles para las herramientas: no aparecen en la documentación generada y no se heredan automáticamente. En TypeScript, una subclase que sobrescribe un método no hereda las llamadas `precondition` del padre; tienes que estructurar el código (por ejemplo, un método público en la clase base que verifica el contrato y llama a un gancho abstracto protegido) para que los contratos se mantengan.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| División clara de la responsabilidad entre quien llama y la rutina | Código extra que escribir y mantener sincronizado con el comportamiento |
| Los errores salen a la luz cerca de su causa, con la culpa asignada | Coste en tiempo de ejecución, que obliga a decidir qué verificar en producción |
| Los contratos sirven a la vez como documentación precisa y ejecutable | Sin soporte del lenguaje, las herramientas no heredan ni extraen los contratos |
| Elimina las verificaciones defensivas redundantes entre capas | Mal usado para fallos esperados, empuja las excepciones al flujo normal |
| Hace explícitas las reglas de sustituibilidad para subclases e implementaciones | Solo verifica las rutas que ejecutas; no es una demostración |

La tensión central está entre la precisión y el coste. Cada contrato que escribes fija el comportamiento con más exactitud y detecta más errores, y cada contrato es código que debe mantenerse y, si se verifica en tiempo de ejecución, ejecutarse. Invierte en contratos donde las suposiciones violadas corromperían los datos o engañarían a quienes llaman, apóyate en el sistema de tipos donde pueda cargar la condición y deja en paz el código trivial.

## Patrones relacionados

- [Principio de sustitución de Liskov](../principio-de-sustitución-de-liskov/): la regla de subtipado que la regla de subcontratación del DbC hace concreta.
- [Falla rápido](../falla-rápido/): cómo responder a una violación de contrato: detente e informa, no sigas cojeando.
- [Introducir aserción](../introducir-aserción/): la refactorización que añade verificaciones de contrato al código existente.
- [Separación de comandos y consultas](../separación-de-comandos-y-consultas/): el principio compañero de Meyer; las consultas puras hacen posibles los contratos.
- [Principio de robustez](../principio-de-robustez/): la postura opuesta, apropiada en las fronteras de los protocolos y no dentro de un programa.
- [Contratos dirigidos por el consumidor](../contratos-dirigidos-por-el-consumidor/): un uso distinto de «contrato», para probar las API de servicios entre equipos.
- [Tipo con marca](../tipo-con-marca/): mueve las precondiciones simples de las verificaciones en tiempo de ejecución a los tipos.
- [Estado de tipo](../estado-de-tipo/): codifica en su tipo las precondiciones sobre el estado de un objeto.

## Referencias y lecturas adicionales

- Bertrand Meyer, *Object-Oriented Software Construction*, 2.ª edición, Prentice Hall, 1997. El tratamiento definitivo, incluidas las reglas de subcontratación.
- Bertrand Meyer, «Applying 'Design by Contract'», *IEEE Computer*, 25(10), 1992. <https://doi.org/10.1109/2.161279>
- C. A. R. Hoare, «An Axiomatic Basis for Computer Programming», *Communications of the ACM*, 12(10), 1969. <https://doi.org/10.1145/363235.363259>
- Barbara Liskov y Jeannette Wing, «A Behavioral Notion of Subtyping», *ACM Transactions on Programming Languages and Systems*, 16(6), 1994.
- Richard Mitchell y Jim McKim, *Design by Contract, by Example*, Addison-Wesley, 2002.
- Documentación de Eiffel, «ET: Design by Contract (tm), Assertions and Exceptions». <https://www.eiffel.org/doc/eiffel/ET-_Design_by_Contract_%28tm%29%2C_Assertions_and_Exceptions>
- Notas de la versión de TypeScript 3.7, «Assertion Functions». <https://www.typescriptlang.org/docs/handbook/release-notes/typescript-3-7.html>
- Wikipedia, «Design by contract». <https://en.wikipedia.org/wiki/Design_by_contract>
