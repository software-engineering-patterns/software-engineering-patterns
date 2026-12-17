---
title: Motor de reglas
slug: motor-de-reglas
category: architecture
kind: pattern
summary: Mantén las reglas de negocio como datos que un motor pequeño y general evalúa contra un conjunto de hechos, en lugar de codificarlas de forma rígida como condicionales anidadas.
aliases:
  - Motor de reglas de negocio
  - Sistema de reglas de producción
  - Rules Engine
  - Business Rules Engine
  - Production Rule System
tags:
  - business-rules
  - configuration
  - decision-logic
  - domain-logic
related:
  - especificación
  - estrategia
  - intérprete
  - cadena-de-responsabilidad
  - políticas-como-código
  - codificación-rígida
  - efecto-de-plataforma-interna
  - modelo-de-dominio
---
# Motor de reglas

## Resumen

Un motor de reglas evalúa una colección de reglas independientes, cada una con una condición y una acción, contra un conjunto de hechos, y aplica las acciones cuyas condiciones se cumplen. Las reglas viven fuera del código que llama al motor, a menudo como datos, así que puedes agregarlas, cambiarlas y auditarlas sin reescribir el flujo de control. Encaja en dominios donde la lógica son muchas decisiones pequeñas que cambian con frecuencia, y no un algoritmo estable.

## También conocido como

Motor de reglas de negocio, sistema de reglas de producción. *Domain-Specific Languages* de Martin Fowler cataloga el mecanismo central como «Production Rule System».

## Intención

Separar *lo que decide el negocio* de *cómo se ejecuta el programa*, para que un cuerpo grande y volátil de lógica de decisión se pueda expresar como una lista de reglas declarativas, evaluadas por un solo motor genérico, y se pueda cambiar, probar y explicar regla por regla.

## Problema

Una tienda en línea revisa cada pedido en busca de fraude antes de enviarlo. La primera versión era una sola función: si el cliente es nuevo y el pedido es grande, retenlo. Luego el equipo antifraude pidió una regla sobre los reexpedidores de carga. Luego una sobre los clientes con contracargos pasados. Luego una excepción para las fiestas, un umbral por país, una regla temporal para una línea de productos de la que abusaban los revendedores y una excepción para las cuentas empresariales verificadas.

Dos años después, `screenOrder` mide 600 líneas de sentencias `if` anidadas. Nadie puede responder la pregunta que el equipo antifraude hace con más frecuencia: «¿Por qué se retuvo el pedido 81723?». Cada cambio necesita a alguien de desarrollo, una revisión de código y un despliegue, así que el equipo antifraude espera días para reaccionar a un ataque que está ocurriendo esta misma tarde. Peor aún, las condiciones interactúan de formas que nadie previó. Mover una verificación por encima de otra cambia qué pedidos se rechazan, y la única documentación de la política es el propio código.

El problema de fondo es que la lógica no es realmente un algoritmo. Es una pila creciente de enunciados pequeños y en su mayoría independientes de la forma «cuando se cumplan estos hechos, concluye esto». Codificar esa pila como flujo de control imperativo te obliga a decidir a mano un orden de evaluación, y esconde cada regla dentro del orden que elegiste.

## Contexto y fuerzas

- **Las reglas cambian más rápido de lo que se publica el código.** Quienes son dueños de las políticas quieren ajustar umbrales y agregar reglas según su propio calendario.
- **La explicabilidad importa.** Auditores, personal de soporte y clientes quieren saber qué regla produjo una decisión.
- **Las reglas interactúan.** La conclusión de una regla a menudo es la premisa de otra, así que el orden de evaluación y el encadenamiento son preocupaciones reales.
- **La generalidad cuesta claridad.** Un motor genérico es más difícil de leer que una función simple, y depurar cadenas de reglas es de verdad difícil.
- **Personas que no desarrollan podrían escribir reglas,** pero las reglas siguen siendo código disfrazado: necesitan revisión, versionado y pruebas.
- **El rendimiento puede importar.** Miles de reglas evaluadas contra conjuntos de hechos grandes necesitan un emparejamiento más inteligente que un bucle ingenuo.

## Solución

Modela cada pieza de la política como una *regla*: un conjunto de condiciones sobre hechos con nombre más una acción. Dale a un motor las reglas y un conjunto inicial de hechos. El motor encuentra una y otra vez las reglas cuyas condiciones se cumplen, elige una según una estrategia de resolución de conflictos (normalmente la prioridad, a veces llamada saliencia) y la dispara. Disparar puede agregar o cambiar hechos, lo que puede hacer que más reglas se cumplan. Este bucle se llama [encadenamiento hacia adelante](https://en.wikipedia.org/wiki/Forward_chaining); se detiene cuando ninguna regla sin disparar se cumple. El motor registra cada disparo, lo que te da la explicación gratis.

Los participantes son:

- **Hechos** (memoria de trabajo): los datos sobre los que razonan las reglas, como el total del pedido, la antigüedad del cliente y las conclusiones alcanzadas hasta el momento.
- **Reglas**: pares de condición y acción, cada uno con un identificador, una descripción y una prioridad.
- **Repositorio de reglas**: donde se guardan y versionan las reglas, que pueden ser archivos fuente, una base de datos o un servicio de decisiones.
- **Motor** (motor de inferencia): empareja las reglas con los hechos, resuelve los conflictos, dispara las acciones y protege contra los bucles infinitos.
- **Rastro**: el registro ordenado de qué reglas se dispararon y qué cambiaron.

La idea viene de los [sistemas de producción](https://en.wikipedia.org/wiki/Production_system_(computer_science)) de la investigación en inteligencia artificial de los años setenta y ochenta. Los motores comerciales usan el [algoritmo Rete](https://en.wikipedia.org/wiki/Rete_algorithm), publicado por Charles Forgy, para evitar volver a evaluar cada condición después de cada cambio. La mayoría de las aplicaciones de negocio no necesitan Rete; un bucle directo sobre unos cuantos cientos de reglas es lo bastante rápido.

La nota de 2009 de Fowler sobre los motores de reglas da la advertencia esencial: es fácil montar un motor de reglas y difícil mantener comprensible su comportamiento una vez que las reglas empiezan a encadenarse. Mantén cada motor en un dominio acotado, mantén pequeño el lenguaje de reglas y prueba las reglas con la misma seriedad que el código.

## Estructura

```mermaid
flowchart LR
    Caller -->|initial facts| Engine
    Repo[(Rule repository)] -->|versioned rules| Engine
    Engine --> Match{Any unfired rule matches?}
    Match -->|yes| Pick[Pick highest priority]
    Pick --> Fire[Fire action, update facts, record trace]
    Fire --> Match
    Match -->|no| Result[Final facts and trace]
    Result --> Caller
```

Quien llama provee los hechos y recibe las conclusiones más un rastro. El motor carga las reglas desde un repositorio que quienes son dueños de las políticas pueden cambiar con revisión. Dentro del motor, el bucle de emparejar, elegir y disparar se repite hasta que los hechos dejan de cambiar. Como cada regla disparada puede habilitar otras, el resultado final depende de todo el conjunto de reglas y no de una sola regla, lo que es la fuente tanto del poder del patrón como de su coste de depuración.

## Ejemplo

Este es un motor compacto de encadenamiento hacia adelante para la revisión de fraude. Las condiciones son datos simples, así que las mismas definiciones de reglas se podrían guardar como JSON y editarse mediante un flujo de trabajo con revisión. Cada regla se dispara como máximo una vez por ejecución, lo que evita que una regla se vuelva a disparar a sí misma.

```typescript
type Fact = string | number | boolean;
type Facts = Map<string, Fact>;

type Condition =
  | { fact: string; op: "eq" | "neq"; value: Fact }
  | { fact: string; op: "gt" | "gte" | "lt" | "lte"; value: number }
  | { fact: string; op: "in"; value: Fact[] }
  | { fact: string; op: "missing" };

export interface Rule {
  id: string;
  description: string;
  priority: number; // higher fires first
  when: Condition[]; // all conditions must hold
  then: { set: string; to: Fact };
}

export interface Firing {
  ruleId: string;
  set: string;
  to: Fact;
}

function matches(condition: Condition, facts: Facts): boolean {
  const actual = facts.get(condition.fact);
  if (condition.op === "missing") return actual === undefined;
  if (actual === undefined) return false;

  switch (condition.op) {
    case "eq":
      return actual === condition.value;
    case "neq":
      return actual !== condition.value;
    case "in":
      return condition.value.includes(actual);
    case "gt":
      return typeof actual === "number" && actual > condition.value;
    case "gte":
      return typeof actual === "number" && actual >= condition.value;
    case "lt":
      return typeof actual === "number" && actual < condition.value;
    case "lte":
      return typeof actual === "number" && actual <= condition.value;
  }
}

export class RulesEngine {
  private readonly rules: readonly Rule[];

  constructor(rules: readonly Rule[], readonly version: string) {
    const ids = new Set(rules.map((r) => r.id));
    if (ids.size !== rules.length) throw new Error("Duplicate rule ids");
    this.rules = [...rules].sort((a, b) => b.priority - a.priority);
  }

  run(initial: Record<string, Fact>): { facts: Facts; trace: Firing[]; version: string } {
    const facts: Facts = new Map(Object.entries(initial));
    const fired = new Set<string>();
    const trace: Firing[] = [];

    // Each rule fires at most once, so this loop ends after rules.length firings.
    for (;;) {
      const rule = this.rules.find(
        (r) => !fired.has(r.id) && r.when.every((c) => matches(c, facts)),
      );
      if (!rule) break;
      fired.add(rule.id);
      facts.set(rule.then.set, rule.then.to);
      trace.push({ ruleId: rule.id, set: rule.then.set, to: rule.then.to });
    }
    return { facts, trace, version: this.version };
  }
}
```

Las reglas mismas se leen como el documento de políticas del equipo antifraude. Dos reglas suben un nivel de riesgo, una regla convierte un nivel elevado en una revisión manual, y una regla por defecto aprueba todo lo que ninguna otra regla haya decidido. Fíjate en cómo las condiciones `"missing"` evitan que una regla de menor prioridad anule una decisión que una regla de mayor prioridad ya tomó.

```typescript
const fraudRules: Rule[] = [
  {
    id: "decline-repeat-chargebacks",
    description: "Two or more chargebacks in the past year: decline",
    priority: 100,
    when: [{ fact: "chargebacksLastYear", op: "gte", value: 2 }],
    then: { set: "decision", to: "decline" },
  },
  {
    id: "new-customer-large-order",
    description: "Account younger than 30 days ordering over $500",
    priority: 50,
    when: [
      { fact: "accountAgeDays", op: "lt", value: 30 },
      { fact: "orderTotalCents", op: "gt", value: 50_000 },
    ],
    then: { set: "riskTier", to: "elevated" },
  },
  {
    id: "freight-forwarder",
    description: "Shipping address belongs to a known freight forwarder",
    priority: 50,
    when: [{ fact: "shipsToFreightForwarder", op: "eq", value: true }],
    then: { set: "riskTier", to: "elevated" },
  },
  {
    id: "elevated-risk-review",
    description: "Elevated risk without a decision goes to manual review",
    priority: 10,
    when: [
      { fact: "riskTier", op: "eq", value: "elevated" },
      { fact: "accountType", op: "neq", value: "verified-business" },
      { fact: "decision", op: "missing" },
    ],
    then: { set: "decision", to: "manual-review" },
  },
  {
    id: "default-approve",
    description: "Approve anything no other rule decided",
    priority: 0,
    when: [{ fact: "decision", op: "missing" }],
    then: { set: "decision", to: "approve" },
  },
];

const engine = new RulesEngine(fraudRules, "fraud-rules-2026-12-01");

const { facts, trace, version } = engine.run({
  orderId: "81723",
  orderTotalCents: 72_500,
  accountAgeDays: 6,
  accountType: "consumer",
  chargebacksLastYear: 0,
  shipsToFreightForwarder: false,
});

console.log(facts.get("decision")); // "manual-review"
console.log(version, trace.map((f) => f.ruleId));
// fraud-rules-2026-12-01 [ "new-customer-large-order", "elevated-risk-review" ]
```

El rastro responde directamente «¿por qué se retuvo el pedido 81723?», y guardar la versión del conjunto de reglas con cada decisión te permite volver a responderla el año que viene, después de que las reglas hayan cambiado.

## Cuándo usarlo

- La lógica de decisión es un conjunto grande de condiciones pequeñas y en su mayoría independientes que cambian a menudo, como precios, elegibilidad, revisión de fraude, suscripción de seguros o promociones.
- Quienes son dueños de las políticas necesitan ajustar las reglas a su propio ritmo, mediante un flujo de trabajo con revisión, sin una publicación completa de la aplicación.
- Cada decisión debe poder explicarse y auditarse, con un registro de qué reglas se dispararon bajo qué versión del conjunto de reglas.
- Las mismas reglas deben ejecutarse en varios lugares (un pago web, un trabajo por lotes, una herramienta de back office), así que centralizarlas evita que se desalineen.
- Las conclusiones se construyen unas sobre otras, y de otro modo codificarías a mano un orden de evaluación frágil.

## Cuándo no usarlo

- La lógica es un algoritmo estable con un puñado de ramas. Una función con buen nombre o una [Estrategia](../estrategia/) es más clara y más fácil de depurar.
- Necesitas combinar unos cuantos predicados reutilizables en el código. El patrón [Especificación](../especificación/) te da condiciones componibles y con verificación de tipos sin un motor.
- La motivación principal es «las personas de negocio escribirán las reglas ellas mismas» y nadie planea revisarlas, versionarlas ni probarlas. Eso produce código sin probar en un lenguaje peor.
- Al lenguaje de reglas le están creciendo bucles, variables y llamadas a funciones. Estás construyendo un lenguaje de programación dentro de tu programa, el [Efecto de plataforma interna](../efecto-de-plataforma-interna/).
- Las decisiones son de autorización o de políticas de infraestructura. Un motor dedicado de [Políticas como código](../políticas-como-código/) encaja mejor que un motor general de reglas de negocio.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Las reglas son pequeñas, legibles y se pueden probar de forma individual | El comportamiento emerge de las interacciones entre reglas y es difícil de predecir a partir de una sola regla |
| La política puede cambiar sin editar el flujo de control | Un segundo «lenguaje» que aprender, versionar, revisar y desplegar |
| Explicación integrada mediante el rastro de disparos | Depurar cadenas de reglas necesita herramientas especiales y paciencia |
| Un conjunto de reglas puede servir a varias aplicaciones | Los mapas de hechos genéricos pierden la verificación de tipos del compilador |
| La resolución de conflictos y el encadenamiento se gestionan una sola vez, en el motor | Es fácil derivar hacia una plataforma interna imposible de mantener |

La tensión central es la flexibilidad frente a la comprensibilidad. Cada paso que hace más fácil cambiar las reglas de forma aislada (menos código, menos ceremonia, sin despliegue) hace más difícil ver el comportamiento general del sistema. La salida es tratar el conjunto de reglas como un artefacto de primera clase: mantenlo en control de versiones o en un almacén con historial, exige revisión para los cambios, ejecuta una suite de regresión de casos reales contra cada versión nueva, y mantén el alcance del motor lo bastante acotado para que alguien todavía pueda tener todas las reglas en la cabeza.

## Notas de implementación

- **Versiona el conjunto de reglas y registra la versión** con cada decisión. Sin eso, el rastro no se puede reproducir después de un cambio.
- **Prueba con casos dorados.** Mantén una biblioteca de entradas reales y anonimizadas con sus decisiones esperadas, y ejecútala contra cada cambio de reglas propuesto. Las diferencias sorprendentes son el objetivo del ejercicio.
- **Valida las reglas al cargarlas.** Verifica que cada nombre de hecho sea conocido, que los operadores coincidan con los tipos de los hechos y que los identificadores sean únicos. Las reglas JSON sin tipos son una fuente común de fallos silenciosos.
- **Protégete contra los bucles.** Disparar cada regla como máximo una vez (refracción) es la protección más simple. Si las reglas pueden dispararse varias veces, limita el número de iteraciones y falla de forma ruidosa.
- **Prefiere las tablas de decisión** para la lógica plana y sin encadenamiento. Una [tabla de decisión](https://en.wikipedia.org/wiki/Decision_table), tal como la estandariza la especificación Decision Model and Notation (DMN), es más fácil de leer para el negocio que un conjunto de reglas encadenadas.
- **Mantén los hechos inmutables desde fuera.** El motor debería ser dueño de la memoria de trabajo durante una ejecución; quienes llaman leen el resultado después.
- **Separa decidir de hacer.** Deja que las reglas produzcan conclusiones, y que el código de la aplicación actúe sobre ellas (envíe el correo, cobre la tarjeta). Las reglas con efectos secundarios son difíciles de probar e imposibles de reproducir.

## Usos conocidos

- Drools, un motor de reglas de código abierto para Java que implementa un algoritmo derivado de Rete y soporta tablas de decisión DMN.
- Jess, el Java Expert System Shell, descrito en *Jess in Action* de Ernest Friedman-Hill.
- json-rules-engine, una biblioteca de JavaScript que evalúa reglas expresadas como JSON, de espíritu similar al ejemplo de arriba.
- Las plataformas comerciales de gestión de decisiones como IBM Operational Decision Manager y FICO Blaze Advisor, muy usadas para la suscripción de seguros y las decisiones de crédito.

## Patrones relacionados

- [Especificación](../especificación/): predicados componibles en el código; una alternativa más ligera cuando necesitas condiciones reutilizables sin un motor.
- [Estrategia](../estrategia/): intercambia algoritmos completos; prefiérela cuando hay unos cuantos comportamientos distintos y no muchas reglas pequeñas.
- [Intérprete](../intérprete/): el patrón que usa un motor por dentro para evaluar un lenguaje de reglas.
- [Cadena de responsabilidad](../cadena-de-responsabilidad/): pasa una solicitud por manejadores en un orden fijo; un motor de reglas elige el orden de forma dinámica a partir de las prioridades y los hechos.
- [Políticas como código](../políticas-como-código/): reglas para la autorización y la infraestructura, normalmente con un motor y un lenguaje dedicados.
- [Codificación rígida](../codificación-rígida/): el extremo opuesto, con cada valor de la política metido en el código fuente.
- [Efecto de plataforma interna](../efecto-de-plataforma-interna/): en lo que se convierte un motor de reglas cuando su lenguaje crece hasta volverse un lenguaje de programación general.
- [Modelo de dominio](../modelo-de-dominio/): un hogar alternativo para la lógica de negocio, dentro de objetos ricos y no en reglas externas.

## Referencias y lecturas adicionales

- Martin Fowler, «RulesEngine», martinfowler.com, 2009. <https://martinfowler.com/bliki/RulesEngine.html>
- Martin Fowler con Rebecca Parsons, *Domain-Specific Languages*, Addison-Wesley, 2010. Incluye el patrón «Production Rule System». <https://martinfowler.com/dslCatalog/productionRule.html>
- Charles L. Forgy, «Rete: A Fast Algorithm for the Many Pattern/Many Object Pattern Match Problem», *Artificial Intelligence* 19(1), 1982. <https://doi.org/10.1016/0004-3702(82)90020-0>
- Ernest Friedman-Hill, *Jess in Action: Rule-Based Systems in Java*, Manning, 2003.
- Documentación de Drools. <https://docs.drools.org/>
- json-rules-engine, repositorio en GitHub. <https://github.com/CacheControl/json-rules-engine>
- Wikipedia, «Business rules engine». <https://en.wikipedia.org/wiki/Business_rules_engine>
- Wikipedia, «Decision Model and Notation». <https://en.wikipedia.org/wiki/Decision_Model_and_Notation>
