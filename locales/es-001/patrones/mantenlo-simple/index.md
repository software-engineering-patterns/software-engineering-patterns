---
title: Mantenlo simple
slug: mantenlo-simple
category: principles
kind: principle
summary: Prefiere el diseño más simple que resuelva por completo el problema de hoy, porque cada pieza móvil extra cuesta comprensión, pruebas y mantenimiento durante el resto de la vida del sistema.
aliases:
  - KISS
  - Mantenlo simple
  - Keep It Simple
  - Keep It Simple
  - Stupid
  - Keep It Short and Simple
tags:
  - simplicity
  - design
  - maintainability
  - complexity
related:
  - no-vas-a-necesitarlo
  - peor-es-mejor
  - ley-de-gall
  - principio-de-la-mínima-sorpresa
  - generalidad-especulativa
  - efecto-de-plataforma-interna
  - efecto-del-segundo-sistema
  - regla-de-tres
---
# Mantenlo simple

## Resumen

Mantenlo simple (KISS, por sus siglas en inglés) dice que la simplicidad es una meta de diseño por derecho propio, y que hay que evitar la complejidad innecesaria. Entre dos diseños que cumplen los requisitos, elige el que tenga menos conceptos, menos capas y menos formas de salir mal. El código simple es más fácil de leer, más fácil de probar, más fácil de cambiar y más fácil de depurar a las tres de la mañana.

## Enunciado

La formulación habitual es el acrónimo mismo: "Keep it simple, stupid" ("Mantenlo simple, tonto"). En software, un enunciado de trabajo es:

> Entre los diseños que cumplen los requisitos reales, prefiere el que un colega competente pueda entender, verificar y cambiar con el menor esfuerzo.

Dos palabras de ese enunciado importan. "Reales" descarta los requisitos que imaginas que podrías tener después, que es el territorio de [No vas a necesitarlo](../no-vas-a-necesitarlo/). "Colega competente" fija el público: simple no significa ingenuo, y no significa escrito para alguien que nunca ha programado. Significa que nada en el diseño exige más conocimiento del que exige el problema mismo.

C. A. R. Hoare planteó lo que está en juego de forma memorable en su conferencia del Premio Turing de 1980, "The Emperor's Old Clothes":

> Hay dos formas de construir un diseño de software: una es hacerlo tan simple que obviamente no tenga deficiencias, y la otra es hacerlo tan complicado que no tenga deficiencias obvias.

## Origen

El [principio KISS](https://en.wikipedia.org/wiki/KISS_principle) viene de la ingeniería, no de la computación. La frase se asocia con Kelly Johnson, ingeniero principal de los Skunk Works de Lockheed, el grupo que construyó los aviones U-2 y SR-71. La historia que se cuenta es que Johnson les dio a sus diseñadores un pequeño conjunto de herramientas y exigió que el jet pudiera repararlo un mecánico promedio en el campo, en condiciones de combate, solo con esas herramientas. El "tonto" nunca fue un insulto a los ingenieros; describía la brecha entre lo sofisticado que es un sistema y lo sofisticadas que serán las personas y las herramientas que lo arreglen bajo presión. La Marina de Estados Unidos registró la frase hacia 1960, y era de uso común en los años setenta.

La idea es mucho más antigua que el acrónimo. La [navaja de Ockham](https://en.wikipedia.org/wiki/Occam%27s_razor) te pide no multiplicar los entes más allá de lo necesario, y Antoine de Saint-Exupéry escribió que la perfección se alcanza no cuando no queda nada que agregar, sino cuando no queda nada que quitar.

En el software, el tema recorre los textos clásicos del campo. Fred Brooks, en "No Silver Bullet" (1986), separó la complejidad esencial, que viene del problema, de la complejidad accidental, que agregamos con nuestras herramientas y decisiones. KISS es en gran medida una exigencia de dejar de agregar la del segundo tipo. El Extreme Programming de Kent Beck convirtió la idea en una práctica, "haz lo más simple que pudiera funcionar", y puso la simplicidad entre los valores centrales de XP. La charla de Rich Hickey "Simple Made Easy" (2011) afinó el vocabulario: "simple" significa tener un solo papel y no estar entrelazado con otras cosas, mientras que "fácil" significa familiar o a la mano. Los dos se confunden a menudo, y la confusión produce muchos diseños fáciles de empezar y difíciles de sobrellevar.

## Explicación

La complejidad es cara porque se acumula. Cada abstracción, opción de configuración, punto de extensión e indirección es algo que la siguiente persona que lea debe tener en la cabeza. Duplica las rutas que una prueba debe cubrir, amplía el espacio de estados donde un error puede esconderse y le da al siguiente cambio más lugares donde romperse. La complejidad de un sistema es aproximadamente el producto de las interacciones de sus partes, no su suma.

La simplicidad en el código se manifiesta como un puñado de propiedades concretas:

- **Pocos conceptos.** Quien lee aprende un número pequeño de ideas y luego puede predecir el resto.
- **Rutas directas.** Una solicitud pasa por tan pocas capas como requiere el problema. Puedes seguirla con "ir a la definición" en lugar de con un depurador.
- **Explícito por encima de ingenioso.** Los condicionales y los bucles simples le ganan a un registro guiado por reflexión que hace lo mismo de forma implícita.
- **Razonamiento local.** Puedes entender una función leyéndola a ella y a sus colaboradores directos, no todo el programa.
- **Modos de falla obvios.** Cuando se rompe, se rompe de una forma que apunta a la causa.

Nada de esto significa "corto". Una cadena de una línea de funciones de orden superior con tres ternarios anidados es compacta y complicada. Diez líneas de código directo con buenos nombres pueden ser más simples. Simple tampoco significa "lo primero que se me ocurrió". Encontrar el diseño simple a menudo es trabajo duro: tienes que entender el problema lo bastante bien para ver qué partes son esenciales. Como dice la frase que a menudo se atribuye a Blaise Pascal, la carta es larga porque no hubo tiempo de hacerla más corta.

KISS también trata del sistema completo, no de cada pieza por separado. Agregar una cola de mensajes para desacoplar dos servicios puede hacer más simple cada servicio y más difícil de operar el sistema. Juzga la simplicidad en el nivel en el que las personas tendrán que razonar sobre ella.

## Ejemplo

Una tienda en línea necesita calcular los costos de envío. Las reglas de hoy son: los pedidos de $75 o más se envían gratis dentro del país; si no, el envío estándar cuesta $5.99 más $0.50 por artículo, y el exprés cuesta $14.99 fijos. Los pedidos internacionales cuestan $24.99 fijos y nunca se envían gratis.

Aquí hay un diseño que anticipa un "motor de reglas flexible" que nadie pidió:

```typescript
// Over-engineered: a plugin registry, a priority system, and a rule DSL for four rules.
interface ShippingRule {
  readonly id: string;
  readonly priority: number;
  matches(ctx: ShippingContext): boolean;
  apply(ctx: ShippingContext, current: number): number;
}

interface ShippingContext {
  readonly order: Order;
  readonly metadata: Map<string, unknown>;
}

class ShippingRuleRegistry {
  private static instance?: ShippingRuleRegistry;
  private readonly rules = new Map<string, ShippingRule>();

  static get(): ShippingRuleRegistry {
    return (this.instance ??= new ShippingRuleRegistry());
  }

  register(rule: ShippingRule): void {
    this.rules.set(rule.id, rule);
  }

  evaluate(ctx: ShippingContext): number {
    return [...this.rules.values()]
      .sort((a, b) => b.priority - a.priority)
      .reduce((cost, rule) => (rule.matches(ctx) ? rule.apply(ctx, cost) : cost), 0);
  }
}

// Rules registered at import time from four separate files...
```

Para saber cuánto cuesta un pedido exprés internacional, tienes que encontrar cada archivo que registra una regla, ordenar las reglas por prioridad en tu cabeza y recordar que cada regla ve el total acumulado de las anteriores. El singleton oculta estado global, así que las pruebas se contaminan unas a otras. El mapa `metadata` es una salida de emergencia sin tipos esperando a que alguien abuse de ella.

Aquí está la versión simple:

```typescript
type ShippingMethod = "standard" | "express";

interface Order {
  readonly subtotalCents: number;
  readonly itemCount: number;
  readonly destinationCountry: string;
  readonly method: ShippingMethod;
}

const HOME_COUNTRY = "US";
const FREE_SHIPPING_THRESHOLD_CENTS = 75_00;

export function shippingCostCents(order: Order): number {
  if (order.destinationCountry !== HOME_COUNTRY) {
    return 24_99; // international flat rate, never free
  }
  if (order.subtotalCents >= FREE_SHIPPING_THRESHOLD_CENTS) {
    return 0;
  }
  switch (order.method) {
    case "standard":
      return 5_99 + 50 * order.itemCount;
    case "express":
      return 14_99;
  }
}

// Usage
const cost = shippingCostCents({
  subtotalCents: 42_50,
  itemCount: 3,
  destinationCountry: "US",
  method: "standard",
});
console.log(`Shipping: $${(cost / 100).toFixed(2)}`); // Shipping: $7.49
```

Toda la política cabe en una pantalla y se lee como la regla de negocio. El `switch` sobre un tipo unión es exhaustivo, así que si alguien agrega un método `"overnight"`, el compilador señala el caso faltante. Probar es una tabla de entradas y salidas esperadas. Si las reglas de verdad crecen hasta docenas de tarifas específicas por país que mantiene un equipo que no es de ingeniería, ese es el momento de introducir una tabla guiada por datos o una [Estrategia](../estrategia/), y la refactorización desde este punto de partida es pequeña.

Fíjate en que la versión simple no es descuidada. Usa centavos enteros para evitar el redondeo de punto flotante, nombra sus constantes y se apoya en el sistema de tipos. La simplicidad es la ausencia de partes innecesarias, no la ausencia de oficio.

## Cuándo usarlo

- Al elegir entre diseños que cumplen todos los requisitos reales y actuales.
- Al agregar una capa, un framework o una abstracción, como verificación de que se paga solo.
- Durante la revisión de código, cuando un cambio introduce conceptos nuevos que el problema no requería de forma obvia.
- Cuando el código lo mantendrán personas distintas de quien lo escribió, o quien lo escribió dentro de seis meses.
- En las rutas operativas (despliegue, respuesta a incidentes, recuperación) donde las personas involucradas están estresadas y con poco tiempo.
- Cuando depurar es difícil porque un sistema tiene más indirección que comportamiento.

## Cuándo no usarlo

- Como razón para ignorar la complejidad esencial. Las zonas horarias, las monedas, la concurrencia y la seguridad tienen una dificultad intrínseca, y un diseño "simple" que finge lo contrario está mal.
- Como veto a cualquier abstracción. Una abstracción bien elegida a menudo hace más simple todo el sistema aunque agregue un concepto.
- Cuando un requisito conocido y casi seguro hace que un diseño un poco más rico sea mucho más barato ahora que después, como una API pública o un formato de datos que será caro cambiar una vez que los clientes dependan de él.
- Como sinónimo de "familiar". Un equipo puede encontrar fácil una maraña de estado global porque la escribió; eso no la hace simple.
- Para justificar saltarse trabajo de calidad necesario como la validación, el manejo de errores o las pruebas.

## Cómo aplicar el principio

- **Parte del requisito, no de la solución.** Escribe lo que el código debe hacer hoy. Cualquier cosa que no esté en esa lista necesita una justificación aparte.
- **Cuenta los conceptos.** Para un diseño propuesto, lista los tipos, las capas y las opciones de configuración nuevos que alguien nuevo debe aprender. Compara las alternativas por ese conteo.
- **Prefiere la biblioteca estándar y la tecnología aburrida.** Cada dependencia y cada herramienta novedosa agregan cosas que aprender, actualizar y depurar.
- **Escribe en línea antes de abstraer.** Escribe primero el código concreto. Extrae una abstracción cuando veas que se repite la misma forma, como sugiere la [Regla de tres](../regla-de-tres/).
- **Borra sin miedo.** Elimina el código muerto, las opciones sin usar y los feature flags abandonados. Menos código es el código más simple.
- **Haz que la ruta simple sea la predeterminada.** Si se requiere configurabilidad, dale valores por defecto sensatos para que el caso común no necesite ninguna configuración.
- **Hazte la pregunta de "explícalo".** Si no puedes explicar cómo funciona un componente en unas cuantas frases, busca un diseño más simple antes de buscar una mejor documentación.

## Mal uso y límites

El mal uso más común es confundir lo simplista con lo simple. Quitar el manejo de errores hace el código más corto y el sistema más complicado, porque ahora las fallas aparecen en lugares confusos. Del mismo modo, colapsar cinco módulos bien separados en una sola función grande reduce el número de archivos y aumenta lo que quien lee debe tener en mente a la vez.

Otra trampa es optimizar la simplicidad de una parte a costa del todo. Empujar la complejidad fuera de tu servicio hacia sus llamadores, la base de datos o el equipo de operaciones no la elimina; la mueve a algún lugar menos visible. El ensayo de Richard Gabriel sobre [Peor es mejor](../peor-es-mejor/) describe bien esta tensión: el estilo de Nueva Jersey mantiene simple la implementación aunque la interfaz sufra, mientras que el estilo del MIT mantiene simple la interfaz aunque la implementación sufra. Ninguno es gratis.

Por último, la simplicidad es relativa al público y al dominio. Lo simple para quien hace compiladores no es lo simple para quien hace front-end. Escribe para las personas que de verdad mantendrán el código, y acepta que algunos dominios requieren conocimiento especializado.

La [Ley de Gall](../ley-de-gall/) agrega una nota histórica: los sistemas complejos que funcionan tienden a haber evolucionado a partir de sistemas simples que funcionaban. Una primera versión simple es más fácil de construir, y también es el camino más confiable hacia un sistema sofisticado que siquiera funcione. La falla opuesta es el [Efecto del segundo sistema](../efecto-del-segundo-sistema/), donde el segundo diseño de un equipo acumula cada funcionalidad que se guardó la primera vez.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Más fácil de leer, revisar e incorporar a personas nuevas | Puede necesitar reestructurarse cuando los requisitos de verdad crecen |
| Menos rutas que probar y menos lugares donde los errores se esconden | "Simple" es subjetivo y puede volverse un arma retórica en los debates de diseño |
| Más rápido de cambiar, porque los cambios tocan menos partes | Se puede confundir con diseños simplistas que ignoran la complejidad real |
| Más fácil de operar y depurar bajo presión | Encontrar el diseño simple toma tiempo y un entendimiento profundo |
| Menos dependencias que actualizar y asegurar | Puede parecer poco ambicioso a quienes disfrutan construir frameworks |

La tensión central está entre la simplicidad ahora y la flexibilidad después. Cada punto de extensión que te saltas es uno que podrías tener que agregar, y cada uno que agregas es uno que debes cargar. KISS apuesta a que, con buenas pruebas y el hábito de refactorizar, agregar estructura después es más barato que cargar estructura que no necesitas. Esa apuesta normalmente sale bien, pero no siempre: los formatos de datos, las API públicas y cualquier cosa de la que dependan otros equipos son caros de cambiar, y merecen más reflexión por adelantado que el código interno.

## Patrones relacionados

- [No vas a necesitarlo](../no-vas-a-necesitarlo/): la regla más estrecha sobre no construir funcionalidades por adelantado; KISS trata de cómo construyes las funcionalidades que sí necesitas.
- [Peor es mejor](../peor-es-mejor/): un argumento de que la simplicidad de la implementación puede ganarle en la práctica a la completitud de la interfaz.
- [Ley de Gall](../ley-de-gall/): los sistemas complejos que funcionan crecen a partir de sistemas simples que funcionan.
- [Principio de la mínima sorpresa](../principio-de-la-mínima-sorpresa/): los diseños simples se comportan como quien lee espera.
- [Regla de tres](../regla-de-tres/): espera a la repetición antes de abstraer, lo que mantiene simple el código temprano.
- [Generalidad especulativa](../generalidad-especulativa/): el code smell que queda cuando se ignora KISS.
- [Efecto de plataforma interna](../efecto-de-plataforma-interna/): el antipatrón de construir una miniplataforma configurable donde bastaría el código simple.
- [Efecto del segundo sistema](../efecto-del-segundo-sistema/): la tendencia a sobrecargar un sistema sucesor con funcionalidades.

## Referencias y lecturas adicionales

- C. A. R. Hoare, "The Emperor's Old Clothes", conferencia del Premio Turing de la ACM de 1980, *Communications of the ACM* 24(2), 1981.
- Frederick P. Brooks Jr., "No Silver Bullet: Essence and Accidents of Software Engineering", *IEEE Computer* 20(4), 1987; reimpreso en *The Mythical Man-Month*, edición de aniversario, Addison-Wesley, 1995. <https://en.wikipedia.org/wiki/No_Silver_Bullet>
- Kent Beck y Cynthia Andres, *Extreme Programming Explained: Embrace Change*, 2.ª edición, Addison-Wesley, 2004. <https://www.informit.com/store/extreme-programming-explained-embrace-change-9780321278654>
- Rich Hickey, "Simple Made Easy", Strange Loop, 2011. <https://www.infoq.com/presentations/Simple-Made-Easy/>
- John Ousterhout, *A Philosophy of Software Design*, Yaknyam Press, 2018. <https://web.stanford.edu/~ouster/cgi-bin/book.php>
- Andrew Hunt y David Thomas, *The Pragmatic Programmer*, edición del 20.º aniversario, Addison-Wesley, 2019. <https://pragprog.com/titles/tpp20/the-pragmatic-programmer-20th-anniversary-edition/>
- Martin Fowler, "Is Design Dead?", martinfowler.com, 2004. <https://martinfowler.com/articles/designDead.html>
- John Gall, *Systemantics: How Systems Work and Especially How They Fail*, Quadrangle/The New York Times Book Company, 1977.
- Wikipedia, "KISS principle". <https://en.wikipedia.org/wiki/KISS_principle>
