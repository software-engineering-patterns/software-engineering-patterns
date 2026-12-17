---
title: Intérprete
slug: intérprete
category: object-oriented-design
kind: pattern
summary: Representa la gramática de un lenguaje pequeño como una jerarquía de clases y evalúa oraciones de ese lenguaje recorriendo un árbol de esos objetos.
aliases:
  - Interpreter
tags:
  - gof
  - behavioral
  - domain-specific-language
  - abstract-syntax-tree
related:
  - compuesto
  - visitante
  - especificación
  - motor-de-reglas
  - combinador-de-analizadores
  - tipo-de-datos-algebraico
  - peso-ligero
  - objeto-de-consulta
---
# Intérprete

## Resumen

El Intérprete le da a cada regla de un lenguaje pequeño su propia clase, de modo que una oración de ese lenguaje se convierte en un árbol de objetos: un [árbol sintáctico abstracto](https://en.wikipedia.org/wiki/Abstract_syntax_tree). Cada nodo sabe evaluarse contra un contexto, y evaluar la raíz evalúa toda la oración. Conviene para lenguajes simples y estables como reglas de elegibilidad, filtros de búsqueda y fórmulas de precios, donde quieres que personas que no programan o la configuración expresen lógica que tu código luego ejecuta.

## Intención

Dado un lenguaje, definir una representación de su gramática junto con un intérprete que use esa representación para interpretar oraciones del lenguaje. Esa es la definición del libro [Design Patterns](https://en.wikipedia.org/wiki/Design_Patterns). En términos cotidianos: cuando un problema vuelve una y otra vez en forma de «combinaciones de las mismas pocas condiciones», escribe un lenguaje diminuto para esas combinaciones y deja que un árbol de objetos lo evalúe.

## Problema

Piensa en el motor de promociones de una tienda en línea. Marketing lanza varias campañas por semana, cada una con su propia regla de elegibilidad:

- Envío gratis cuando el subtotal es de al menos 50 $ y el destino no es Alaska ni Hawái.
- 15 % de descuento para clientes de nivel oro, o para cualquiera en su primer pedido.
- Un regalo con la compra cuando el carrito contiene un SKU específico y el pedido se hace desde la app móvil.

Las primeras reglas se escribieron como funciones de TypeScript. Cada campaña nueva implicaba un ticket a ingeniería, una revisión de código y un despliegue. Marketing pidió un formulario donde pudiera elegir condiciones, e ingeniería respondió con un conjunto creciente de banderas booleanas en la tabla de campañas: `requiresGoldTier`, `minSubtotalCents`, `excludeRegions`, `firstOrderOnly`. Cada combinación nueva («nivel oro *o* primer pedido») necesitaba otra bandera o un caso especial en el código, porque las banderas planas solo expresan «y». En un año, la verificación de elegibilidad era una función de 200 líneas que leía veinte columnas que podían ser nulas, y nadie podía decir qué requería realmente una campaña sin ejecutarla.

Lo que marketing necesita es una forma de escribir una condición como esta, guardarla con la campaña y que el sistema la evalúe:

```text
cart.subtotalCents >= 5000 and (customer.tier == "gold" or customer.firstOrder == true)
  and not shipping.region == "AK-HI"
```

Esa es una oración en un pequeño [lenguaje de dominio específico](https://en.wikipedia.org/wiki/Domain-specific_language). El patrón Intérprete es la forma más directa de ejecutarla.

## Contexto y fuerzas

- **Los mismos bloques se recombinan sin fin.** Las comparaciones unidas con «y», «o» y «no» cubren la mayoría de las reglas, pero las combinaciones no tienen límite.
- **Las reglas cambian más rápido que el código.** Deberían vivir en los datos y cambiar sin un despliegue.
- **Las reglas deben poder explicarse.** Soporte y marketing necesitan leer una regla y ver por qué un pedido cumplía los requisitos o no.
- **La gramática es pequeña y estable.** Un puñado de tipos de nodo, que difícilmente crecerá mucho.
- **El rendimiento no es la primera preocupación.** Las reglas se ejecutan una vez por checkout, no millones de veces por segundo.
- **Los lenguajes tienden a crecer.** Cada lenguaje pequeño está a una petición de funcionalidad de tener variables, funciones y bucles. Por ese camino se termina construyendo un lenguaje de programación por accidente.

## Solución

Escribe la gramática y luego crea una clase por regla gramatical. Las reglas terminales (las hojas, como un valor literal o una sola comparación) se convierten en clases de expresión terminal. Las reglas construidas a partir de otras reglas (como «y», «o», «no») se convierten en clases de expresión no terminal que guardan a sus hijos. Todas implementan una interfaz con un método `interpret(context)`. Una no terminal evalúa a sus hijos y combina los resultados; una terminal mira directamente el contexto.

Los participantes son:

- **Expresión abstracta**: la interfaz común, como `RuleExpression` con `interpret(facts)`.
- **Expresión terminal**: una hoja del árbol, como `Comparison`.
- **Expresión no terminal**: una por cada regla gramatical compuesta, como `And`, `Or` y `Not`.
- **Contexto**: la información que el intérprete necesita al evaluar, como los hechos sobre el carrito y el cliente actuales.
- **Cliente**: construye el árbol (directamente o con un analizador) y llama a `interpret` sobre su raíz.

Observa que el árbol de expresiones es un [Compuesto](../compuesto/). El Intérprete es el Compuesto aplicado a una gramática, con la evaluación como operación. Observa también lo que el patrón deja fuera: el libro del GoF dice claramente que no aborda el análisis sintáctico. Convertir texto en un árbol es un trabajo aparte, hecho por un [analizador de descenso recursivo](https://en.wikipedia.org/wiki/Recursive_descent_parser) escrito a mano, un generador de analizadores o [Combinadores de analizadores](../combinador-de-analizadores/). También puedes saltarte el texto por completo y construir árboles desde una interfaz o desde JSON.

## Estructura

```mermaid
classDiagram
    class Client
    class Facts {
        <<context>>
    }
    class RuleExpression {
        <<interface>>
        +interpret(facts) boolean
        +toString() string
    }
    class Comparison {
        +field: string
        +op: Operator
        +value: Value
    }
    class And {
        +left: RuleExpression
        +right: RuleExpression
    }
    class Or {
        +left: RuleExpression
        +right: RuleExpression
    }
    class Not {
        +operand: RuleExpression
    }
    Client --> RuleExpression : builds and evaluates
    Client ..> Facts : supplies
    RuleExpression <|.. Comparison
    RuleExpression <|.. And
    RuleExpression <|.. Or
    RuleExpression <|.. Not
    And o--> RuleExpression
    Or o--> RuleExpression
    Not o--> RuleExpression
```

El cliente construye un árbol cuyos nodos internos son `And`, `Or` y `Not` y cuyas hojas son nodos `Comparison`, y luego llama a `interpret` sobre la raíz con un conjunto de hechos. Cada nodo interno evalúa a sus hijos y combina sus respuestas; cada hoja lee un hecho y lo compara con un literal. La forma del árbol refleja la gramática.

## Ejemplo

La gramática, de manera informal:

```text
rule       := or
or         := and ("or" and)*
and        := unary ("and" unary)*
unary      := "not" unary | "(" rule ")" | comparison
comparison := field operator literal
operator   := "==" | "!=" | ">=" | "<=" | ">" | "<"
literal    := number | "quoted string" | true | false
```

Una clase por cada regla que importa al evaluar:

```typescript
type Value = number | string | boolean;
type Facts = Readonly<Record<string, Value>>;

const OPERATORS = ["==", "!=", ">=", "<=", ">", "<"] as const;
type Operator = (typeof OPERATORS)[number];
const isOperator = (s: string): s is Operator => (OPERATORS as readonly string[]).includes(s);

interface RuleExpression {
  interpret(facts: Facts): boolean;
  toString(): string;
}

function order(a: Value, b: Value): number {
  if (typeof a === "number" && typeof b === "number") return a - b;
  if (typeof a === "string" && typeof b === "string") return a.localeCompare(b);
  throw new TypeError(`cannot order ${typeof a} against ${typeof b}`);
}

class Comparison implements RuleExpression {
  constructor(readonly field: string, readonly op: Operator, readonly value: Value) {}

  interpret(facts: Facts): boolean {
    const actual = facts[this.field];
    if (actual === undefined) throw new Error(`unknown field: ${this.field}`);
    switch (this.op) {
      case "==": return actual === this.value;
      case "!=": return actual !== this.value;
      case ">=": return order(actual, this.value) >= 0;
      case "<=": return order(actual, this.value) <= 0;
      case ">":  return order(actual, this.value) > 0;
      case "<":  return order(actual, this.value) < 0;
    }
  }

  toString(): string {
    return `${this.field} ${this.op} ${JSON.stringify(this.value)}`;
  }
}

class And implements RuleExpression {
  constructor(readonly left: RuleExpression, readonly right: RuleExpression) {}
  interpret(facts: Facts): boolean { return this.left.interpret(facts) && this.right.interpret(facts); }
  toString(): string { return `(${this.left} and ${this.right})`; }
}

class Or implements RuleExpression {
  constructor(readonly left: RuleExpression, readonly right: RuleExpression) {}
  interpret(facts: Facts): boolean { return this.left.interpret(facts) || this.right.interpret(facts); }
  toString(): string { return `(${this.left} or ${this.right})`; }
}

class Not implements RuleExpression {
  constructor(readonly operand: RuleExpression) {}
  interpret(facts: Facts): boolean { return !this.operand.interpret(facts); }
  toString(): string { return `not ${this.operand}`; }
}
```

Ese es todo el patrón. Ya puedes construir y ejecutar una regla en código:

```typescript
const freeShipping = new And(
  new Comparison("cart.subtotalCents", ">=", 5_000),
  new Not(new Comparison("shipping.region", "==", "AK-HI")),
);

freeShipping.interpret({ "cart.subtotalCents": 6_400, "shipping.region": "CONTIGUOUS" }); // true
```

Para guardar las reglas como texto, agrega un analizador. No es parte del patrón, pero un pequeño analizador de descenso recursivo refleja la gramática línea por línea:

```typescript
type Token =
  | { kind: "number"; value: number }
  | { kind: "string"; value: string }
  | { kind: "word"; value: string }
  | { kind: "symbol"; value: string };

function tokenize(source: string): Token[] {
  const pattern = /\s*(?:(\d+(?:\.\d+)?)|"([^"]*)"|([A-Za-z_][\w.]*)|(==|!=|>=|<=|>|<|\(|\)))/y;
  const tokens: Token[] = [];
  while (pattern.lastIndex < source.length && /\S/.test(source.slice(pattern.lastIndex))) {
    const start = pattern.lastIndex;
    const m = pattern.exec(source);
    if (!m) throw new SyntaxError(`unexpected input at ${start}: "${source.slice(start, start + 12)}"`);
    if (m[1] !== undefined) tokens.push({ kind: "number", value: Number(m[1]) });
    else if (m[2] !== undefined) tokens.push({ kind: "string", value: m[2] });
    else if (m[3] !== undefined) tokens.push({ kind: "word", value: m[3] });
    else tokens.push({ kind: "symbol", value: m[4]! });
  }
  return tokens;
}

class RuleParser {
  private pos = 0;
  private constructor(private readonly tokens: Token[]) {}

  static parse(source: string): RuleExpression {
    const parser = new RuleParser(tokenize(source));
    const rule = parser.or();
    const extra = parser.tokens[parser.pos];
    if (extra) throw new SyntaxError(`unexpected "${extra.value}"`);
    return rule;
  }

  private next(): Token {
    const token = this.tokens[this.pos++];
    if (!token) throw new SyntaxError("unexpected end of rule");
    return token;
  }

  private accept(text: string): boolean {
    const token = this.tokens[this.pos];
    if (token && (token.kind === "word" || token.kind === "symbol") && token.value === text) {
      this.pos++;
      return true;
    }
    return false;
  }

  private or(): RuleExpression {
    let left = this.and();
    while (this.accept("or")) left = new Or(left, this.and());
    return left;
  }

  private and(): RuleExpression {
    let left = this.unary();
    while (this.accept("and")) left = new And(left, this.unary());
    return left;
  }

  private unary(): RuleExpression {
    if (this.accept("not")) return new Not(this.unary());
    if (this.accept("(")) {
      const inner = this.or();
      if (!this.accept(")")) throw new SyntaxError("expected )");
      return inner;
    }
    return this.comparison();
  }

  private comparison(): RuleExpression {
    const field = this.next();
    if (field.kind !== "word") throw new SyntaxError(`expected a field name, got "${field.value}"`);
    const op = this.next();
    if (op.kind !== "symbol" || !isOperator(op.value)) throw new SyntaxError(`expected an operator after ${field.value}`);
    const literal = this.next();
    if (literal.kind === "number" || literal.kind === "string") return new Comparison(field.value, op.value, literal.value);
    if (literal.kind === "word" && (literal.value === "true" || literal.value === "false")) {
      return new Comparison(field.value, op.value, literal.value === "true");
    }
    throw new SyntaxError(`expected a literal after ${field.value} ${op.value}`);
  }
}
```

El servicio de promociones ahora carga las reglas desde la base de datos, las analiza una vez y las evalúa en cada checkout:

```typescript
interface Campaign { id: string; name: string; rule: RuleExpression }

const campaigns: Campaign[] = [
  { id: "ship50", name: "Free shipping over $50",
    rule: RuleParser.parse('cart.subtotalCents >= 5000 and not shipping.region == "AK-HI"') },
  { id: "gold15", name: "15% off for gold or first order",
    rule: RuleParser.parse('customer.tier == "gold" or customer.firstOrder == true') },
];

const facts: Facts = {
  "cart.subtotalCents": 4_200,
  "customer.tier": "silver",
  "customer.firstOrder": true,
  "shipping.region": "CONTIGUOUS",
};

for (const c of campaigns) {
  console.log(`${c.name}: ${c.rule.interpret(facts)} because ${c.rule}`);
}
// Free shipping over $50: false because (cart.subtotalCents >= 5000 and not shipping.region == "AK-HI")
// 15% off for gold or first order: true because (customer.tier == "gold" or customer.firstOrder == true)
```

El árbol se imprime de vuelta en una forma normalizada, lo que le da al personal de soporte un enunciado exacto y legible de cada regla. Rechazar reglas mal formadas al guardarlas, en lugar de en el checkout, es una sola llamada a `RuleParser.parse` en el endpoint de administración.

## Cuándo usarlo

- Un problema recurrente se puede expresar como oraciones en un lenguaje simple: reglas de elegibilidad, condiciones de alerta, políticas de acceso, filtros de búsqueda, segmentación de banderas de funcionalidad, fórmulas de precios.
- La gramática es pequeña (una docena de tipos de nodo o menos) y esperas que se mantenga así.
- La lógica debe vivir en los datos para poder cambiar sin un despliegue, ser escrita por personas que no son desarrolladoras o variar por inquilino.
- Necesitas inspeccionar, explicar o transformar las reglas además de ejecutarlas, algo que un árbol de objetos permite y una función compilada no.
- La eficiencia es una preocupación secundaria, o las reglas se evalúan tan pocas veces que recorrer un árbol es lo bastante rápido.

## Cuándo no usarlo

- La gramática es grande o crece rápido. Una clase por regla se vuelve inmanejable; usa un generador de analizadores, un lenguaje de expresiones existente o un entorno de scripting embebido.
- El rendimiento importa en una ruta crítica. Recorrer un árbol es lento comparado con compilar a clausuras, bytecode o código nativo.
- El «lenguaje» en realidad son unas cuantas opciones booleanas. Las banderas o una [Especificación](../especificación/) compuesta en código son más simples.
- Necesitas muchas operaciones distintas sobre el árbol (evaluar, verificar tipos, optimizar, imprimir con formato, traducir a SQL). Poner cada operación en cada clase de nodo dispersa cada operación por la jerarquía; usa un [Visitante](../visitante/) o un [tipo de datos algebraico](../tipo-de-datos-algebraico/) con coincidencia de patrones exhaustiva.
- Ya encaja un motor maduro de reglas o de expresiones. Construir el tuyo tiende a derivar hacia un [Motor de reglas](../motor-de-reglas/) de propósito general o hacia un [Efecto de plataforma interna](../efecto-de-plataforma-interna/).

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Cada regla gramatical es una clase pequeña, fácil de leer y de probar | Las gramáticas grandes producen explosiones de clases difíciles de mantener |
| Los tipos de expresión nuevos se agregan escribiendo una clase nueva | Las operaciones nuevas requieren tocar cada clase (el problema de la expresión) |
| Las reglas viven en los datos, cambian sin despliegues y pueden escribirse fuera de ingeniería | La evaluación por recorrido de árbol es lenta comparada con el código compilado |
| Los árboles se pueden imprimir, inspeccionar, explicar y transformar | Ahora eres dueño de un lenguaje: mensajes de error, versionado, documentación y herramientas |
| Se combina de forma natural con Compuesto, Visitante y Peso ligero | Los usuarios pedirán más poder, y cada adición hace más difícil razonar sobre el lenguaje |

La tensión central está entre el poder expresivo y el coste de ser dueño del lenguaje. Un lenguaje diminuto con tres combinadores es un regalo: las reglas se vuelven datos, los datos se vuelven explicables y el evaluador cabe en una pantalla. Cada funcionalidad agregada después (variables, aritmética, funciones, bucles) hace el lenguaje más capaz y te acerca a mantener un lenguaje de programación sin ninguna de las herramientas que tienen los reales. Mantén la gramática deliberadamente pequeña, y cuando deje de serlo, cambia a un analizador y un evaluador de verdad, o a un lenguaje de expresiones establecido.

## Notas de implementación

- **Separa el análisis de la interpretación.** El patrón empieza una vez que tienes un árbol. Mantén el analizador en su propio módulo para que también puedas construir árboles desde JSON o desde una interfaz para construir reglas.
- **Analiza una vez, evalúa muchas.** Analiza y valida las reglas cuando se guardan o se cargan, y guarda el árbol en caché. Rechazar reglas malas al guardarlas te ahorra sorpresas en el checkout.
- **Haz el contexto explícito y tipado donde puedas.** Los campos faltantes deberían fallar ruidosamente, como hace `Comparison`, en lugar de compararse en silencio contra `undefined`. Valida al guardar los nombres de campo referenciados contra un esquema conocido.
- **Cortocircuita.** `And` y `Or` de arriba usan `&&` y `||` de JavaScript, así que el lado derecho solo se ejecuta cuando hace falta. Eso importa cuando las hojas son costosas.
- **Prevé más operaciones.** El [problema de la expresión](https://en.wikipedia.org/wiki/Expression_problem) muerde rápido: agregar `fields()`, `toSql()` o `explain()` implica editar cada clase. Si esperas varias operaciones, modela los nodos como una unión discriminada y escribe cada operación como una función con un `switch` exhaustivo, o usa un Visitante.
- **Comparte los nodos terminales.** Las hojas idénticas se pueden compartir entre árboles usando un [Peso ligero](../peso-ligero/), como sugiere el libro del GoF para los símbolos terminales.
- **Compila cuando el recorrido del árbol se vuelva lento.** Un paso siguiente común es convertir el árbol una vez en un árbol de clausuras y luego llamar a la clausura en cada solicitud. La estructura se mantiene; el despacho en cada llamada desaparece.
- **Protégete contra el abuso.** Si usuarios no confiables escriben reglas, limita la profundidad y el tamaño para evitar denegación de servicio por expresiones profundamente anidadas.

## Usos conocidos

- Spring Expression Language (SpEL) analiza expresiones en un árbol sintáctico abstracto de objetos nodo y las evalúa contra un contexto de evaluación.
- Los intérpretes que recorren árboles, como el intérprete jlox construido en *Crafting Interpreters* de Robert Nystrom, evalúan programas como árboles de objetos de expresiones y sentencias.
- `java.util.regex.Pattern` de Java compila una expresión regular en un grafo de objetos nodo internos que hacen coincidencias contra la entrada.
- JsonLogic representa reglas booleanas y aritméticas como objetos JSON anidados y las evalúa recursivamente, una forma solo de datos de la misma idea.
- El libro Design Patterns cita los compiladores de Smalltalk y la herramienta SPECTalk para interpretar descripciones de formatos de archivo.

## Patrones relacionados

- [Compuesto](../compuesto/): el árbol de expresiones es un compuesto; el Intérprete le agrega una gramática y una operación de evaluación.
- [Visitante](../visitante/): saca las operaciones de las clases de nodo, para que puedas agregar evaluación, impresión y verificación sin editar cada nodo.
- [Especificación](../especificación/): compone predicados de negocio con y, o y no en el código; el Intérprete agrega un lenguaje que puedes guardar y analizar.
- [Motor de reglas](../motor-de-reglas/): un sistema completo para administrar y ejecutar muchas reglas; el Intérprete suele ser su núcleo de evaluación.
- [Combinador de analizadores](../combinador-de-analizadores/): una forma de construir el analizador que produce el árbol que evalúa el Intérprete.
- [Tipo de datos algebraico](../tipo-de-datos-algebraico/): la representación funcional del mismo árbol, que facilita agregar operaciones y dificulta agregar tipos de nodo.
- [Peso ligero](../peso-ligero/): comparte nodos terminales idénticos entre árboles para ahorrar memoria.
- [Objeto de consulta](../objeto-de-consulta/): un árbol de objetos de criterios que se interpreta como SQL en lugar de evaluarse en memoria.

## Referencias y lecturas adicionales

- Erich Gamma, Richard Helm, Ralph Johnson y John Vlissides, *Design Patterns: Elements of Reusable Object-Oriented Software*, Addison-Wesley, 1994. La entrada original del catálogo para Interpreter.
- Martin Fowler con Rebecca Parsons, *Domain-Specific Languages*, Addison-Wesley, 2010. Trata los modelos semánticos, las estrategias de análisis y cuándo vale la pena un DSL interno o externo. <https://martinfowler.com/books/dsl.html>
- Robert Nystrom, *Crafting Interpreters*, Genever Benning, 2021. Un recorrido completo para construir un intérprete que recorre árboles y luego uno de bytecode. <https://craftinginterpreters.com/>
- Joshua Kerievsky, *Refactoring to Patterns*, Addison-Wesley, 2004. Ver «Replace Implicit Language with Interpreter».
- Eric Evans y Martin Fowler, «Specifications», un artículo sobre la composición de predicados de negocio, muy relacionado con los lenguajes de reglas pequeños.
- Alfred V. Aho, Monica S. Lam, Ravi Sethi y Jeffrey D. Ullman, *Compilers: Principles, Techniques, and Tools*, 2.ª edición, Addison-Wesley, 2006. El texto estándar sobre gramáticas, análisis sintáctico y árboles sintácticos.
- Eric Freeman y Elisabeth Robson, *Head First Design Patterns*, 2.ª edición, O'Reilly Media, 2020. Trata Interpreter en el apéndice de patrones restantes.
- Wikipedia, «Interpreter pattern». <https://en.wikipedia.org/wiki/Interpreter_pattern>
