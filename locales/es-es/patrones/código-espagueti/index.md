---
title: Código espagueti
slug: código-espagueti
category: anti-patterns
kind: anti-pattern
summary: Código cuyo flujo de control está tan enredado con indicadores, saltos y estado compartido que no puedes seguir un camino a través de él sin rastrear cada línea.
aliases:
  - Spaghetti Code
tags:
  - control-flow
  - readability
  - maintainability
  - structured-programming
  - refactoring
related:
  - gran-bola-de-lodo
  - código-en-flecha
  - función-larga
  - complejidad-condicional
  - infierno-de-callbacks
  - descomponer-condicional
  - reemplazar-condicional-anidado-con-cláusulas-de-guarda
  - máquina-de-estados-finitos
---
# Código espagueti

## Resumen

El código espagueti es código cuyo [flujo de control](https://en.wikipedia.org/wiki/Control_flow) se tuerce sobre sí mismo tantas veces que extraer una hebra mueve todo el plato. La ejecución salta entre ramas, los indicadores que se fijan en un lugar cambian decisiones que se toman muy lejos, y las variables compartidas se modifican desde muchos caminos. Todavía puedes ejecutarlo, y hasta puede ser correcto, pero nadie lo puede leer de arriba abajo y predecir qué hace.

## También conocido como

No hay un nombre alternativo muy usado para el código espagueti en sí, pero tiene una familia de primas pastas en el folclore de los desarrolladores. El «código lasaña» describe demasiadas capas delgadas, y el «código ravioli» describe un enjambre de objetos diminutos cuyas interacciones son difíciles de seguir. Esos son problemas distintos, y solo el espagueti trata de un flujo enredado.

## Síntomas

- **Necesitas un depurador para entenderlo.** Leer el código no te dice qué camino se ejecuta para una entrada dada; tienes que recorrerlo paso a paso.
- **Indicadores que dirigen el código posterior.** Booleanos como `done`, `skip`, `retry` o `isSpecial` se fijan en una rama y se revisan varias ramas después, así que el significado de una línea depende de la historia.
- **Anidamiento profundo.** Condicionales dentro de bucles dentro de condicionales, la forma conocida como [Código en flecha](../código-en-flecha/).
- **Saltos desde la mitad.** `break` y `continue` con etiquetas, retornos tempranos enterrados a distintas profundidades, excepciones lanzadas para escapar de los bucles (ver [Excepciones como control de flujo](../excepciones-como-control-de-flujo/)). En los lenguajes más antiguos, `goto`.
- **Variables reutilizadas para propósitos distintos.** `result` guarda un recuento, después una cadena de estado, después un error.
- **Funciones muy largas.** El espagueti prospera en una [Función larga](../función-larga/), porque los enredos necesitan espacio.
- **Métricas de complejidad altas.** La [complejidad ciclomática](https://en.wikipedia.org/wiki/Cyclomatic_complexity), introducida por Thomas McCabe en 1976, cuenta los caminos independientes a través de una función. Los valores de varias decenas son comunes en el código espagueti.
- **En el código orientado a objetos, objetos que en realidad son procedimientos.** Brown y sus colegas describen el espagueti orientado a objetos como clases con nombres de procesos, con métodos largos, poco uso de la herencia o del [polimorfismo](https://en.wikipedia.org/wiki/Polymorphism_(computer_science)) y pocas relaciones entre objetos.
- **Enredos asíncronos.** Callbacks anidados y cadenas de promesas que se ramifican y se vuelven a unir, la variedad asíncrona conocida como [Infierno de callbacks](../infierno-de-callbacks/).

## Causas

- **Parchear en lugar de rediseñar.** Cada corrección de bug añade un `if` más en el punto donde apareció el síntoma. Después de unos años, la función codifica toda su historia de bugs.
- **Requisitos que crecieron de un caso a muchos.** El código se escribió para una empresa de mensajería, luego se le añadió una segunda con un indicador, después una tercera con otro indicador.
- **Ningún modelo de los estados involucrados.** Cuando el dominio tiene estados y transiciones (un pedido, un envío, un pago) pero el código no los representa de forma explícita, los estados terminan codificados como combinaciones de booleanos.
- **Miedo a cambiar la estructura.** Sin pruebas, reestructurar parece arriesgado, así que los desarrolladores añaden ramas.
- **Inexperiencia o hábitos del lenguaje.** Los desarrolladores que aprendieron con lenguajes con `goto` o variables globales, o a quienes nunca les explicaron la [programación estructurada](https://en.wikipedia.org/wiki/Structured_programming), pueden no reconocer el enredo como un problema.
- **Presión de tiempo.** Desenredar requiere tiempo para pensar; añadir una rama lleva un minuto.

## Consecuencias

- **Los bugs se esconden en las combinaciones de caminos.** Con una docena de indicadores, el número de caminos posibles explota. Muchos nunca se probaron, y algunos producen disparates.
- **Las correcciones causan regresiones.** Cambiar una rama altera un indicador del que depende otra rama, así que una corrección en un lugar rompe algo en otra parte de la misma función.
- **La revisión es ineficaz.** Quien revisa un diff no puede ver qué caminos afecta, así que las revisiones aprueban cambios que no entienden.
- **Las pruebas necesitan casos exhaustivos.** Como el comportamiento depende de la historia, las pruebas unitarias necesitan una preparación larga para llegar a un estado particular, y las cifras de cobertura pintan mejor la situación de lo que es.
- **Se forman silos de conocimiento.** La única persona que entiende la función se convierte en su dueña permanente.

El código espagueti es un problema a nivel de código. Cuando la misma falta de estructura aparece entre módulos, con dependencias yendo en todas direcciones, tienes una [Gran bola de lodo](../gran-bola-de-lodo/). Las dos suelen aparecer juntas, pero el espagueti lo puedes arreglar una función a la vez, lo que lo convierte en un buen lugar para empezar.

## Ejemplo

Un servicio de logística recibe eventos de seguimiento de las empresas de mensajería y actualiza los envíos. La función de abajo empezó pequeña y absorbió un caso especial por cada incidente.

```typescript
type CarrierEvent = {
  trackingNumber: string;
  carrier: "acme" | "rapid" | "postal";
  code: string;
  occurredAt: string;
};

type ShipmentStatus = "label-created" | "in-transit" | "out-for-delivery" | "delivered" | "exception" | "returned";

interface Shipment { id: string; status: ShipmentStatus; attempts: number; customerEmail: string }

declare const shipments: {
  find(trackingNumber: string): Promise<Shipment | undefined>;
  save(s: Shipment): Promise<void>;
};
declare function notify(email: string, message: string): Promise<void>;

export async function handleCarrierEvents(events: CarrierEvent[]): Promise<number> {
  let processed = 0;
  let notifyCustomer = false;
  let msg = "";
  outer: for (const e of events) {
    const s = await shipments.find(e.trackingNumber);
    if (s) {
      if (s.status !== "delivered" && s.status !== "returned") {
        let code = e.code;
        if (e.carrier === "rapid") {
          if (code === "D1" || code === "D2") code = "DL";
          else if (code === "OFD") code = "OD";
        } else if (e.carrier === "postal") {
          if (code.startsWith("9")) { code = "EX"; }
        }
        if (code === "DL") {
          s.status = "delivered";
          notifyCustomer = true;
          msg = "Your package was delivered";
        } else if (code === "OD") {
          if (s.status === "exception") {
            msg = "";
            continue outer; // ignore, exception wins until support clears it
          }
          s.status = "out-for-delivery";
          notifyCustomer = s.attempts === 0;
          msg = "Out for delivery today";
        } else if (code === "EX") {
          s.attempts++;
          if (s.attempts >= 3) {
            s.status = "returned";
            msg = "Your package is being returned";
            notifyCustomer = true;
          } else {
            s.status = "exception";
          }
        } else {
          if (s.status === "label-created") s.status = "in-transit";
          else { processed++; continue; }
        }
        await shipments.save(s);
        if (notifyCustomer && msg) await notify(s.customerEmail, msg);
        processed++;
      }
    }
  }
  return processed;
}
```

Intenta responder algunas preguntas solo con el código. Después de un evento «EX» con menos de tres intentos, ¿se le notifica al cliente? Depende de si un evento anterior del mismo lote puso `notifyCustomer` en true, porque el indicador nunca se reinicia. ¿Puede un envío devuelto volver a estar en tránsito? No, pero eso solo lo aprendes de una condición doce líneas más arriba. ¿Un evento desconocido para un envío en tránsito cuenta como procesado? Sí, mediante un `continue` que se salta el guardado. Cada una de estas respuestas requiere rastrear, y la primera es un bug que ha estado enviando correos obsoletos de «Sale a entrega hoy».

## Solución refactorizada

El enredo viene de tres preocupaciones trenzadas: traducir los códigos de las empresas de mensajería, decidir el siguiente estado del envío y ejecutar los efectos secundarios. Sepáralas, y haz explícitos los estados con una [Máquina de estados finitos](../máquina-de-estados-finitos/). Usa [Descomponer condicional](../descomponer-condicional/) y [Reemplazar condicional anidado con cláusulas de guarda](../reemplazar-condicional-anidado-con-cláusulas-de-guarda/) para aplanar lo que quede.

```typescript
type Signal = "delivered" | "out-for-delivery" | "exception" | "scan";

const carrierCodes: Record<CarrierEvent["carrier"], (code: string) => Signal> = {
  acme: (c) => (c === "DL" ? "delivered" : c === "OD" ? "out-for-delivery" : c === "EX" ? "exception" : "scan"),
  rapid: (c) => (c === "D1" || c === "D2" ? "delivered" : c === "OFD" ? "out-for-delivery" : "scan"),
  postal: (c) => (c.startsWith("9") ? "exception" : c === "DL" ? "delivered" : "scan"),
};

type Transition = { status: ShipmentStatus; attempts: number; notice?: string };

const MAX_ATTEMPTS = 3;

// Pure: given the current shipment and a signal, decide what happens next.
export function nextState(s: Shipment, signal: Signal): Transition | undefined {
  if (s.status === "delivered" || s.status === "returned") return undefined;

  switch (signal) {
    case "delivered":
      return { status: "delivered", attempts: s.attempts, notice: "Your package was delivered" };
    case "out-for-delivery":
      if (s.status === "exception") return undefined;
      return {
        status: "out-for-delivery",
        attempts: s.attempts,
        notice: s.attempts === 0 ? "Out for delivery today" : undefined,
      };
    case "exception": {
      const attempts = s.attempts + 1;
      return attempts >= MAX_ATTEMPTS
        ? { status: "returned", attempts, notice: "Your package is being returned" }
        : { status: "exception", attempts };
    }
    case "scan":
      return s.status === "label-created" ? { status: "in-transit", attempts: s.attempts } : undefined;
  }
}

// Imperative shell: load, decide, save, notify. One event at a time, no carried flags.
export async function handleCarrierEvents(events: CarrierEvent[]): Promise<number> {
  let applied = 0;
  for (const event of events) {
    const shipment = await shipments.find(event.trackingNumber);
    if (!shipment) continue;

    const transition = nextState(shipment, carrierCodes[event.carrier](event.code));
    if (!transition) continue;

    await shipments.save({ ...shipment, status: transition.status, attempts: transition.attempts });
    if (transition.notice) await notify(shipment.customerEmail, transition.notice);
    applied++;
  }
  return applied;
}

// Usage: the decision logic is now testable with plain values.
const sample: Shipment = { id: "s-1", status: "exception", attempts: 1, customerEmail: "a@example.com" };
console.assert(nextState(sample, "out-for-delivery") === undefined);
console.assert(nextState(sample, "exception")?.status === "exception");
console.assert(nextState({ ...sample, attempts: 2 }, "exception")?.status === "returned");
```

Cada pieza ahora responde una sola pregunta. La traducción de las empresas de mensajería es una tabla de consulta, así que añadir una empresa de mensajería es una entrada, no otra rama. `nextState` es una [función pura](https://en.wikipedia.org/wiki/Pure_function) cuyo comportamiento puedes leer caso por caso y probar sin mocks, y TypeScript verifica que cada señal se gestione. El cuerpo del bucle no tiene indicadores que sobrevivan entre iteraciones, lo que elimina por construcción el bug de las notificaciones obsoletas. El valor de retorno también cambió ligeramente de significado, de «eventos que tocamos» a «transiciones aplicadas»; toma ese tipo de decisión de forma consciente, con los llamadores, en lugar de preservar un accidente.

Cómo llegar ahí de forma segura en código real:

1. **Fija primero el comportamiento.** Escribe casos de [Prueba de caracterización](../prueba-de-caracterización/) que alimenten entradas grabadas y verifiquen las salidas y los efectos secundarios, bugs incluidos. Corrige los bugs como cambios separados y visibles.
2. **Separa las decisiones de los efectos.** Saca la lógica pura con [Extraer función](../extraer-función/) para poder probarla directamente. Esta es la idea de [Núcleo funcional, capa imperativa](../núcleo-funcional-capa-imperativa/) en miniatura.
3. **Reemplaza los indicadores con valores.** Devuelve un resultado que describa qué hacer en lugar de fijar booleanos que el código posterior revisa.
4. **Nombra los estados.** Si los booleanos se combinan para describir estados, reemplázalos con un tipo unión o una máquina de estados.
5. **Aplana con cláusulas de guarda.** Gestiona primero las salidas, y después deja que el camino principal discurra en un solo nivel de sangría.
6. **Considera el polimorfismo cuando las ramas acumulan comportamiento.** Si cada caso desarrolla su propia lógica, [Reemplazar condicional con polimorfismo](../reemplazar-condicional-con-polimorfismo/) o el patrón [Estado](../estado/) le dan a cada caso su propio hogar.

## Cuándo usarlo

El flujo de control enredado nunca es buen diseño, pero hay momentos en que dejarlo en paz es sensato:

- **Código generado.** Los parsers, los analizadores léxicos y las tablas de estados que producen las herramientas a menudo son una masa de saltos. Nadie los lee ni los edita, y la entrada del generador es la fuente real.
- **Caminos críticos ajustados a mano.** Un bucle interno medido con cuidado en un códec o un parser puede usar indicadores y saltos por velocidad. Mantenlo pequeño, aislado, muy probado y comentado con la razón.
- **Scripts de una sola vez.** Una migración de datos que se ejecuta una vez y se borra no necesita ser bonita.
- **Código programado para eliminarse.** Si el módulo se está reemplazando, desenredarlo puede ser trabajo desperdiciado. Contenlo y sigue adelante.

## Cuándo no usarlo

- **Reglas de negocio que cambian a menudo.** El código de precios, elegibilidad y flujos de trabajo se edita constantemente, y cada enredo multiplica el coste de cada edición.
- **Código que mantienen varias personas.** Si entenderlo requiere a su autor, es un riesgo para el equipo.
- **En cualquier lugar donde los bugs sean caros.** La lógica de pagos, de salud y relacionada con la seguridad física necesita caminos que alguien que revisa pueda verificar.
- **Cuando estás a punto de añadir otra rama.** Ese es el momento más barato para reestructurar, porque ya tienes el contexto cargado y una razón para probar la zona.
- **Flujos de trabajo asíncronos.** Los callbacks enredados esconden la gestión de errores y la cancelación; usa `async`/`await` y estados explícitos.

## Patrones relacionados

- [Gran bola de lodo](../gran-bola-de-lodo/): la misma falta de estructura a nivel de módulos y de sistema.
- [Código en flecha](../código-en-flecha/): condicionales profundamente anidados, una forma común del espagueti.
- [Función larga](../función-larga/): el olor que le da espacio al espagueti para crecer.
- [Complejidad condicional](../complejidad-condicional/): condicionales que se multiplican hasta que el comportamiento es difícil de predecir.
- [Infierno de callbacks](../infierno-de-callbacks/): la forma asíncrona del flujo enredado.
- [Descomponer condicional](../descomponer-condicional/) y [Reemplazar condicional anidado con cláusulas de guarda](../reemplazar-condicional-anidado-con-cláusulas-de-guarda/): las primeras refactorizaciones a las que recurrir.
- [Máquina de estados finitos](../máquina-de-estados-finitos/) y [Estado](../estado/): modelos explícitos que reemplazan las combinaciones de indicadores.
- [Objeto dios](../objeto-dios/): un problema de acaparamiento a nivel de clase; los objetos dios a menudo contienen métodos espagueti, pero los dos se arreglan de forma distinta.

## Referencias y lecturas adicionales

- Edsger W. Dijkstra, «Go To Statement Considered Harmful», *Communications of the ACM*, 11(3), 1968. La carta que inició el debate sobre la programación estructurada. <https://doi.org/10.1145/362929.362947>
- Corrado Böhm y Giuseppe Jacopini, «Flow Diagrams, Turing Machines and Languages with Only Two Formation Rules», *Communications of the ACM*, 9(5), 1966. El resultado de que la secuencia, la selección y la iteración bastan.
- Donald E. Knuth, «Structured Programming with go to Statements», *ACM Computing Surveys*, 6(4), 1974. Un contrapunto matizado sobre cuándo se justifican los saltos.
- Thomas J. McCabe, «A Complexity Measure», *IEEE Transactions on Software Engineering*, SE-2(4), 1976. La definición de la complejidad ciclomática.
- William J. Brown, Raphael C. Malveau, Hays W. McCormick III y Thomas J. Mowbray, *AntiPatterns: Refactoring Software, Architectures, and Projects in Crisis*, Wiley, 1998. Incluye Spaghetti Code como antipatrón de desarrollo de software.
- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, 2.ª edición, Addison-Wesley, 2018. Las refactorizaciones Decompose Conditional, cláusulas de guarda y polimorfismo. <https://refactoring.com/>
- Michael C. Feathers, *Working Effectively with Legacy Code*, Prentice Hall, 2004. Pruebas de caracterización y costuras para desenredar código sin pruebas.
- Wikipedia, «Spaghetti code». <https://en.wikipedia.org/wiki/Spaghetti_code>
